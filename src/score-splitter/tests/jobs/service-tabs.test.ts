import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { memoryJobStore, type JobStore } from '@/lib/jobs/browser-store';
import { createJobService } from '@/lib/jobs/service';
import type { PageDetection } from '@/lib/types';
import { makeScanPdf } from '../helpers/makeScan';

let scan: Uint8Array;
beforeAll(async () => {
  scan = await makeScanPdf([{ left: 'Solo Cornet' }, { left: 'Timpani' }]);
}, 60_000);
afterEach(() => vi.unstubAllGlobals());

const D = (partName: string): PageDetection => ({ partName, confidence: 'high', rawText: '', key: null });

/** navigator.locks as browsers have it; `holdAll()` plays another tab holding every lock until released. */
function fakeLocks() {
  const held = new Set<string>();
  let blocked: Promise<void> | null = null;
  const waiters: (() => void)[] = [];
  const wake = () => waiters.splice(0).forEach((w) => w());
  const manager = {
    async request(
      name: string,
      optionsOrCb: { ifAvailable?: boolean } | ((lock: object | null) => Promise<unknown>),
      maybeCb?: (lock: object | null) => Promise<unknown>,
    ) {
      // Like the browser's: request(name, callback) or request(name, options, callback).
      const [options, cb] = typeof optionsOrCb === 'function' ? [{}, optionsOrCb] : [optionsOrCb, maybeCb!];
      if (options.ifAvailable && (held.has(name) || blocked)) return cb(null);
      while (held.has(name) || blocked) await new Promise<void>((ok) => waiters.push(ok));
      held.add(name);
      try {
        return await cb({ name });
      } finally {
        held.delete(name);
        wake();
      }
    },
  };
  return {
    manager,
    holdAll() {
      let release!: () => void;
      blocked = new Promise<void>((ok) => (release = ok));
      return () => {
        blocked = null;
        release();
        wake();
      };
    },
  };
}

function service(store: JobStore, count: { detections: number }) {
  return createJobService({
    store,
    concurrency: 1,
    async detectFile() {
      count.detections++;
      return [D('Solo Cornet'), D('Timpani')];
    },
  });
}

/** A screen showing the job: reloads it on every change, as useJob does. Stops counting at 200. */
function watch(s: ReturnType<typeof service>, id: string) {
  const seen = { loads: 0 };
  s.subscribe(id, () => {
    if (++seen.loads < 200) void s.load(id);
  });
  return seen;
}

const tick = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

it('waits quietly while another tab holds the job, then takes over when it lets go', async () => {
  const locks = fakeLocks();
  vi.stubGlobal('navigator', { locks: locks.manager, hardwareConcurrency: 2 });
  const release = locks.holdAll();
  const count = { detections: 0 };
  const s = service(memoryJobStore(), count);
  const id = await s.create([new File([scan as BlobPart], 'Alladale - Einzelstimmen.pdf')]);
  const seen = watch(s, id);
  await s.load(id);
  await tick(100);
  expect(seen.loads).toBeLessThan(10);
  expect(count.detections).toBe(0);

  // The other tab closed mid-read: this one picks the job up by itself.
  release();
  await s.idle(id);
  expect(count.detections).toBe(1);
  expect((await s.load(id))?.status).toBe('ready');
}, 60_000);

it('does not retry a job over and over when reading it fails outright', async () => {
  const inner = memoryJobStore();
  let broken = false;
  const store: JobStore = {
    ...inner,
    update: (id, fn) => (broken ? Promise.reject(new Error('disk gone')) : inner.update(id, fn)),
  };
  const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const count = { detections: 0 };
  const s = service(store, count);
  broken = true;
  const id = await s.create([new File([scan as BlobPart], 'Alladale - Einzelstimmen.pdf')]);
  const seen = watch(s, id);
  await s.idle(id);
  await tick(100);
  expect(seen.loads).toBeLessThan(10);
  errors.mockRestore();
}, 60_000);
