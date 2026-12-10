import type { PageDetection } from '@/lib/types';

export type DetectRequest = { id: number; data: Uint8Array; concurrency: number };
export type DetectResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'done'; detections: PageDetection[] }
  | { id: number; type: 'error'; message: string };

type Pending = { onPage?: (done: number, total: number) => void; ok(d: PageDetection[]): void; fail(e: Error): void };

let worker: Worker | undefined;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./detect.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<DetectResponse>) => {
    const message = event.data;
    const job = pending.get(message.id);
    if (!job) return;
    if (message.type === 'progress') return job.onPage?.(message.done, message.total);
    pending.delete(message.id);
    if (message.type === 'done') job.ok(message.detections);
    else job.fail(new Error(message.message));
  };
  worker.onerror = (event) => {
    // A crashed worker fails everything it was doing; the next request starts a fresh one.
    const error = new Error(event.message || 'The page reader stopped.');
    for (const job of pending.values()) job.fail(error);
    pending.clear();
    worker?.terminate();
    worker = undefined;
  };
  return worker;
}

/** Runs detection in a Web Worker. The bytes are copied in, so the caller keeps its own. */
export function detectInWorker(
  data: Uint8Array,
  onPage?: (done: number, total: number) => void,
  concurrency = 1,
): Promise<PageDetection[]> {
  return new Promise((ok, fail) => {
    const id = nextId++;
    pending.set(id, { onPage, ok, fail });
    const copy = data.slice();
    getWorker().postMessage({ id, data: copy, concurrency } satisfies DetectRequest, [copy.buffer]);
  });
}
