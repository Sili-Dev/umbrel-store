import { buildExportZip, exportProblems } from '@/lib/export';
import { MAX_UNPACKED_BYTES } from '@/lib/limits';
import { UploadTooLargeError } from '@/lib/zip/unpack';
import { openJobStore, type JobStore, type JobSummary } from './browser-store';
import { applyEdit, type EditOp } from './edit';
import { hasUnfinished, ingestFiles, processJob, type ProcessDeps } from './process';
import { renderThumbUrl, revokeThumbs } from './thumbs';
import { toJobView, type JobView } from './view';

/** Some parts still need a name, or pages are still being read. */
export class ExportBlockedError extends Error {
  constructor() {
    super('Some parts still need attention.');
    this.name = 'ExportBlockedError';
  }
}

/** Runs `fn` while holding the named lock, waiting first while another tab holds it. */
export type LockFn = (name: string, fn: () => Promise<void>) => Promise<void>;

/** Tells other tabs of this app that a job changed. */
export type Channel = { postMessage(message: unknown): void; onmessage: ((event: MessageEvent) => void) | null };

export type ServiceDeps = ProcessDeps & { lock?: LockFn; channel?: Channel };

/** Everything the screens do with jobs. All of it happens in this browser. */
export type JobService = {
  readonly persistent: boolean;
  /** Reads the dropped files, stores them as a job and starts reading pages. Resolves to the job id. */
  create(files: File[]): Promise<string>;
  recent(): Promise<JobSummary[]>;
  /** The job, or null if this browser does not have it. Resumes reading if pages were left unread. */
  load(id: string): Promise<JobView | null>;
  /** Applies an edit and returns the job as it now stands. Throws EditError. */
  edit(id: string, op: EditOp): Promise<JobView>;
  /** Calls `listener` whenever the job changes, in this tab or another. Returns the unsubscribe function. */
  subscribe(id: string, listener: () => void): () => void;
  thumb(id: string, fileId: string, page: number, width: number): Promise<string>;
  exportZip(id: string): Promise<Blob>;
  delete(id: string): Promise<void>;
  /** Resolves once this tab is no longer reading the job's pages. */
  idle(id: string): Promise<void>;
};

/**
 * Holds the job's lock for as long as `fn` runs, if the browser has locks. While
 * another tab reads the job, this one waits; if that tab is closed mid-read, its
 * lock is let go and this tab carries on where it stopped.
 */
const browserLock: LockFn = async (name, fn) => {
  if (typeof navigator === 'undefined' || !navigator.locks) return fn();
  await navigator.locks.request(name, fn);
};

export function createJobService(deps: ServiceDeps): JobService {
  const listeners = new Map<string, Set<() => void>>();
  const running = new Map<string, Promise<void>>();
  // Jobs whose last run failed outright (not a single file: the storage itself).
  // They are not retried on every change, only after an edit or a reload.
  const failed = new Set<string>();
  const lock = deps.lock ?? browserLock;

  const notifyHere = (id: string) => listeners.get(id)?.forEach((listener) => listener());
  const notify = (id: string) => {
    notifyHere(id);
    deps.channel?.postMessage({ id });
  };
  if (deps.channel) {
    deps.channel.onmessage = (event) => {
      const id = (event.data as { id?: unknown })?.id;
      if (typeof id === 'string') notifyHere(id);
    };
  }

  // Every write to a job tells whoever is showing it.
  const store: JobStore = {
    ...deps.store,
    persistent: deps.store.persistent,
    async update(id, fn) {
      const job = await deps.store.update(id, fn);
      notify(id);
      return job;
    },
  };
  const processDeps: ProcessDeps = { ...deps, store };

  function start(id: string): void {
    if (running.has(id) || failed.has(id)) return;
    const run = lock(`job:${id}`, () => processJob(id, processDeps))
      .catch((cause) => {
        failed.add(id);
        console.error('Reading pages failed', cause);
      })
      .finally(() => {
        running.delete(id);
        notify(id);
      });
    running.set(id, run);
  }

  async function job(id: string) {
    const found = await store.get(id);
    if (!found) throw new Error('This upload no longer exists.');
    return found;
  }

  return {
    persistent: store.persistent,

    async create(files) {
      if (files.reduce((n, f) => n + f.size, 0) > MAX_UNPACKED_BYTES) throw new UploadTooLargeError();
      const incoming = await Promise.all(
        files.map(async (file) => ({ name: file.name, data: new Uint8Array(await file.arrayBuffer()) })),
      );
      const id = await ingestFiles(incoming, store);
      start(id);
      return id;
    },

    recent: () => store.list(),

    async load(id) {
      const found = await store.get(id);
      if (!found) return null;
      if (hasUnfinished(found)) start(id);
      return toJobView(found);
    },

    async edit(id, op) {
      const next = await store.update(id, (current) => applyEdit(current, op));
      // An edit can queue a file for reading, e.g. when a score turns out to be a set of parts.
      failed.delete(id);
      if (hasUnfinished(next)) start(id);
      return toJobView(next);
    },

    subscribe(id, listener) {
      const set = listeners.get(id) ?? new Set();
      set.add(listener);
      listeners.set(id, set);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(id);
      };
    },

    async thumb(id, fileId, page, width) {
      const file = (await job(id)).pieces.flatMap((p) => p.files).find((f) => f.id === fileId);
      if (!file) throw new Error('That file is not part of this upload.');
      return renderThumbUrl(store, fileId, page, width, file.rotations?.[page] ?? 0);
    },

    async exportZip(id) {
      const current = await job(id);
      if (exportProblems(current).blocking.length > 0) throw new ExportBlockedError();
      return buildExportZip(current, (fileId) => store.getFile(fileId));
    },

    async delete(id) {
      const found = await store.get(id);
      if (found) revokeThumbs(found.pieces.flatMap((p) => p.files.map((f) => f.id)));
      await store.delete(id);
      notify(id);
    },

    idle: (id) => running.get(id) ?? Promise.resolve(),
  };
}

let service: Promise<JobService> | undefined;

/** OCR workers for one file: half the cores, between 1 and 4. */
function ocrConcurrency(): number {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
  return Math.min(4, Math.max(1, Math.floor(cores / 2)));
}

/** The one service of this tab, on IndexedDB (or memory) with detection in a Web Worker. Clears out expired work. */
export function getJobService(): Promise<JobService> {
  service ??= (async () => {
    const [{ setPlatform }, { browserPlatform }, { detectInWorker }] = await Promise.all([
      import('@/lib/platform'),
      import('@/lib/platform/browser'),
      import('./detect-client'),
    ]);
    // Thumbnails and text are read on this thread; OCR runs in the worker.
    setPlatform(browserPlatform);
    const store = await openJobStore();
    await store.sweep().catch(() => 0);
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('score-splitter') : undefined;
    return createJobService({ store, detectFile: detectInWorker, concurrency: ocrConcurrency(), channel });
  })();
  return service;
}
