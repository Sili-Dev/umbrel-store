import { openPdf, type OpenPdf } from '@/lib/pdf/render';
import type { Rotation } from '@/lib/types';
import type { JobStore } from './browser-store';

/** How long an opened PDF is kept after its last thumbnail, so a screenful of pages opens the file once. */
const IDLE_MS = 20_000;
export const MIN_THUMB_WIDTH = 80;
export const MAX_THUMB_WIDTH = 1600;

/** Rounds a requested width to a multiple of 40 inside the allowed range, so few variants are ever rendered. */
export function thumbWidth(requested: number): number {
  const w = Number.isFinite(requested) ? requested : 240;
  return Math.min(MAX_THUMB_WIDTH, Math.max(MIN_THUMB_WIDTH, Math.round(w / 40) * 40));
}

type Open = { pdf: Promise<OpenPdf>; queue: Promise<unknown>; timer?: ReturnType<typeof setTimeout> };
const open = new Map<string, Open>();
const urls = new Map<string, Promise<string>>();

function close(fileId: string): void {
  const entry = open.get(fileId);
  if (!entry) return;
  open.delete(fileId);
  clearTimeout(entry.timer);
  void entry.queue
    .catch(() => undefined)
    .then(() => entry.pdf)
    .then((pdf) => pdf.close())
    .catch(() => undefined);
}

/** An object URL of a JPEG of one page, rendered once per size and turn. Renders of one file run one at a time. */
export function renderThumbUrl(
  store: JobStore,
  fileId: string,
  page: number,
  width: number,
  rotation: Rotation = 0,
): Promise<string> {
  const w = thumbWidth(width);
  const key = `${fileId}/${page}/${w}/${rotation}`;
  const cached = urls.get(key);
  if (cached) return cached;

  let entry = open.get(fileId);
  if (!entry) {
    const created: Open = { pdf: store.getFile(fileId).then((data) => openPdf(data)), queue: Promise.resolve() };
    created.pdf.catch(() => open.delete(fileId));
    open.set(fileId, created);
    entry = created;
  }
  clearTimeout(entry.timer);
  const current = entry;
  const render = current.queue
    .catch(() => undefined)
    .then(async () => (await current.pdf).renderThumb(page, w, rotation));
  current.queue = render;
  const url = render
    .then((jpg) => URL.createObjectURL(new Blob([jpg as BlobPart], { type: 'image/jpeg' })))
    .finally(() => {
      if (open.get(fileId) !== current) return;
      current.timer = setTimeout(() => close(fileId), IDLE_MS);
      (current.timer as { unref?: () => void }).unref?.();
    });
  url.catch(() => urls.delete(key));
  urls.set(key, url);
  return url;
}

/** Frees the thumbnails and open PDFs of the given files. */
export function revokeThumbs(fileIds: string[]): void {
  for (const fileId of fileIds) {
    close(fileId);
    for (const [key, url] of urls) {
      if (!key.startsWith(`${fileId}/`)) continue;
      urls.delete(key);
      void url.then((u) => URL.revokeObjectURL(u)).catch(() => undefined);
    }
  }
}
