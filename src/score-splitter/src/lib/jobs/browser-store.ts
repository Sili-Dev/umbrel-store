import { nanoid } from 'nanoid';
import { JOB_TTL_MS } from '@/lib/limits';
import type { Job } from '@/lib/types';

/** What the list of recent work shows for a job. */
export type JobSummary = { id: string; name: string; createdAt: string; pieces: number; status: Job['status'] };

/** Where this browser keeps jobs and their PDFs. Nothing here ever leaves the device. */
export interface JobStore {
  /** False when work is only kept in memory and is lost on reload. */
  readonly persistent: boolean;
  list(): Promise<JobSummary[]>;
  get(id: string): Promise<Job | null>;
  put(job: Job): Promise<void>;
  /** Reads a job, applies `fn` and writes the result; calls for the same job run one at a time. */
  update(id: string, fn: (job: Job) => Job): Promise<Job>;
  putFile(jobId: string, fileId: string, data: Uint8Array): Promise<void>;
  getFile(fileId: string): Promise<Uint8Array>;
  /** Removes a job and all its files. */
  delete(id: string): Promise<void>;
  /** Removes jobs older than JOB_TTL_MS; returns how many. */
  sweep(now?: number): Promise<number>;
}

export class JobNotFoundError extends Error {
  constructor() {
    super('This upload no longer exists.');
    this.name = 'JobNotFoundError';
  }
}

export class QuotaError extends Error {
  constructor() {
    super('This browser has no room left to keep the files.');
    this.name = 'QuotaError';
  }
}

export function newJob(name: string): Job {
  return { id: nanoid(12), name, createdAt: new Date().toISOString(), status: 'processing', pieces: [], ignored: [] };
}

/** The storage operations each backend provides; queueing and expiry are shared. */
type Backend = {
  getJob(id: string): Promise<Job | null>;
  putJob(job: Job): Promise<void>;
  /** Reads, changes and writes a job as one step, so other tabs' writes cannot slip in between. */
  updateJob(id: string, fn: (job: Job) => Job): Promise<Job | null>;
  allJobs(): Promise<Job[]>;
  deleteJob(id: string): Promise<void>;
  putFile(jobId: string, fileId: string, data: Uint8Array): Promise<void>;
  getFile(fileId: string): Promise<Uint8Array | null>;
};

function summary(job: Job): JobSummary {
  return { id: job.id, name: job.name, createdAt: job.createdAt, pieces: job.pieces.length, status: job.status };
}

function storeOn(backend: Backend, persistent: boolean): JobStore {
  const queues = new Map<string, Promise<unknown>>();

  return {
    persistent,
    async list() {
      const jobs = await backend.allJobs();
      return jobs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(summary);
    },
    get: (id) => backend.getJob(id),
    put: (job) => backend.putJob(job),
    update(id, fn) {
      const run = async () => {
        const next = await backend.updateJob(id, fn);
        if (!next) throw new JobNotFoundError();
        return next;
      };
      const result = (queues.get(id) ?? Promise.resolve()).then(run, run);
      const tail = result.catch(() => undefined);
      queues.set(id, tail);
      void tail.then(() => {
        if (queues.get(id) === tail) queues.delete(id);
      });
      return result;
    },
    putFile: (jobId, fileId, data) => backend.putFile(jobId, fileId, data),
    async getFile(fileId) {
      const data = await backend.getFile(fileId);
      if (!data) throw new JobNotFoundError();
      return data;
    },
    delete: (id) => backend.deleteJob(id),
    async sweep(now = Date.now()) {
      const expired = (await backend.allJobs()).filter((job) => now - Date.parse(job.createdAt) > JOB_TTL_MS);
      for (const job of expired) await backend.deleteJob(job.id);
      return expired.length;
    },
  };
}

/** Keeps work only for as long as the tab is open. */
export function memoryJobStore(): JobStore {
  const jobs = new Map<string, Job>();
  const files = new Map<string, { jobId: string; data: Uint8Array }>();
  return storeOn(
    {
      getJob: async (id) => structuredClone(jobs.get(id) ?? null),
      putJob: async (job) => void jobs.set(job.id, structuredClone(job)),
      async updateJob(id, fn) {
        const job = jobs.get(id);
        if (!job) return null;
        const next = fn(structuredClone(job));
        jobs.set(id, structuredClone(next));
        return next;
      },
      allJobs: async () => [...jobs.values()].map((job) => structuredClone(job)),
      async deleteJob(id) {
        jobs.delete(id);
        for (const [fileId, file] of files) if (file.jobId === id) files.delete(fileId);
      },
      putFile: async (jobId, fileId, data) => void files.set(fileId, { jobId, data }),
      getFile: async (fileId) => files.get(fileId)?.data ?? null,
    },
    false,
  );
}

const DB_NAME = 'score-splitter';
const DB_VERSION = 1;
const JOBS = 'jobs';
const FILES = 'files';

function isQuota(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'QuotaExceededError';
}

function requestDone<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore(JOBS, { keyPath: 'id' });
      db.createObjectStore(FILES, { keyPath: 'fileId' }).createIndex('jobId', 'jobId');
    };
    request.onsuccess = () => ok(request.result);
    request.onerror = () => fail(request.error);
    request.onblocked = () => fail(new Error('IndexedDB is blocked'));
  });
}

/**
 * Runs `work` in one transaction and resolves once it has committed. A full
 * disk surfaces as QuotaError, whether the browser throws it at once or
 * aborts the transaction later.
 */
function transact<T>(
  db: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return new Promise((ok, fail) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction(stores, mode);
    } catch (error) {
      return fail(isQuota(error) ? new QuotaError() : error);
    }
    let result: T;
    tx.oncomplete = () => ok(result);
    const failed = () => fail(isQuota(tx.error) ? new QuotaError() : (tx.error ?? new Error('Transaction failed')));
    tx.onerror = failed;
    tx.onabort = failed;
    Promise.resolve()
      .then(() => work(tx))
      .then(
        (value) => {
          result = value;
        },
        (error) => {
          try {
            tx.abort();
          } catch {
            // already finished
          }
          fail(isQuota(error) ? new QuotaError() : error);
        },
      );
  });
}

function indexedDbBackend(db: IDBDatabase): Backend {
  return {
    getJob: (id) =>
      transact(db, [JOBS], 'readonly', (tx) => requestDone(tx.objectStore(JOBS).get(id)).then((job) => job ?? null)),
    putJob: (job) => transact(db, [JOBS], 'readwrite', (tx) => void tx.objectStore(JOBS).put(job)),
    // One readwrite transaction: IndexedDB runs overlapping ones one after another, across tabs too.
    updateJob: (id, fn) =>
      transact(
        db,
        [JOBS],
        'readwrite',
        (tx) =>
          new Promise<Job | null>((ok, fail) => {
            const jobs = tx.objectStore(JOBS);
            const read = jobs.get(id);
            read.onerror = () => fail(read.error);
            read.onsuccess = () => {
              const job = read.result as Job | undefined;
              if (!job) return ok(null);
              try {
                const next = fn(job);
                // Written in the same event as the read, while the transaction is still open.
                jobs.put(next);
                ok(next);
              } catch (error) {
                fail(error);
              }
            };
          }),
      ),
    allJobs: () => transact(db, [JOBS], 'readonly', (tx) => requestDone(tx.objectStore(JOBS).getAll() as IDBRequest<Job[]>)),
    deleteJob: (id) =>
      transact(db, [JOBS, FILES], 'readwrite', async (tx) => {
        tx.objectStore(JOBS).delete(id);
        const files = tx.objectStore(FILES);
        const keys = await requestDone(files.index('jobId').getAllKeys(id));
        for (const key of keys) files.delete(key);
      }),
    putFile: (jobId, fileId, data) =>
      transact(db, [FILES], 'readwrite', (tx) => void tx.objectStore(FILES).put({ fileId, jobId, data })),
    getFile: (fileId) =>
      transact(db, [FILES], 'readonly', (tx) =>
        requestDone(tx.objectStore(FILES).get(fileId) as IDBRequest<{ data: Uint8Array } | undefined>).then(
          (file) => file?.data ?? null,
        ),
      ),
  };
}

/** The store this browser offers: IndexedDB if it can be opened, otherwise memory. */
export async function openJobStore(): Promise<JobStore> {
  if (typeof indexedDB === 'undefined' || !indexedDB) return memoryJobStore();
  try {
    return storeOn(indexedDbBackend(await openDb()), true);
  } catch {
    return memoryJobStore();
  }
}
