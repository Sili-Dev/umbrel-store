/// <reference lib="webworker" />
import { detectFile } from '@/lib/detect';
import { setPlatform } from '@/lib/platform';
import { browserPlatform } from '@/lib/platform/browser';
import type { DetectRequest, DetectResponse } from './detect-client';

// Reads pages off the main thread: rendering and OCR keep the page responsive this way.
setPlatform(browserPlatform);

const post = (message: DetectResponse) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(message);

self.onmessage = async (event: MessageEvent<DetectRequest>) => {
  const { id, data, concurrency } = event.data;
  try {
    const detections = await detectFile(data, (done, total) => post({ id, type: 'progress', done, total }), concurrency);
    post({ id, type: 'done', detections });
  } catch (cause) {
    post({ id, type: 'error', message: cause instanceof Error ? cause.message : String(cause) });
  }
};
