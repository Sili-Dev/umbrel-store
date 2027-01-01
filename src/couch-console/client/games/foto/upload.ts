import { MEDIA_MAX, MEDIA_TYPES } from '../../../shared/protocol.ts';
import { h } from '../../lib/dom.ts';
import { local, token } from '../../lib/store.ts';
import type { Kind } from './logic.ts';

const SIDE = 1920;
/** Small pictures for the list: a hundred large ones are too much for a phone. */
const THUMB = 200;
const seat = () => token(local, 'cc-phone');

/** A reason to show to the person. */
export class Refused extends Error {}

export const kindOf = (f: File): Kind => (f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|avi|3gp)$/i.test(f.name) ? 'video' : 'photo');

function draw(from: CanvasImageSource, w: number, h0: number, f: number) {
  const canvas = h('canvas', { width: Math.max(1, Math.round(w * f)), height: Math.max(1, Math.round(h0 * f)) });
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(from, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const small = (from: CanvasImageSource, w: number, h0: number) => draw(from, w, h0, Math.min(1, THUMB / Math.min(w, h0))).toDataURL('image/jpeg', 0.7);

/** The first picture of a video, or null: some phones show none before it plays. */
async function still(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  const video = h('video', { playsinline: true, preload: 'auto' });
  video.muted = true;
  try {
    await new Promise<void>((ok, no) => {
      video.onloadeddata = () => ok();
      video.onerror = no;
      setTimeout(no, 3000);
      video.src = `${url}#t=0.1`;
      video.load();
    });
    return video.videoWidth ? small(video, video.videoWidth, video.videoHeight) : null;
  } catch {
    return null;
  } finally {
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Smaller, upright, and without the place where it was taken. */
async function shrink(file: File): Promise<{ blob: Blob; thumb: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = h('img', { src: url });
    await img.decode();
    const f = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = draw(img, img.naturalWidth, img.naturalHeight, f);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
    if (!blob) throw new Error('no picture');
    return { blob, thumb: small(canvas, canvas.width, canvas.height) };
  } catch {
    throw new Refused('Dieses Foto lässt sich nicht öffnen');
  } finally {
    URL.revokeObjectURL(url);
  }
}
function typeOf(f: File) {
  if (MEDIA_TYPES.has(f.type)) return f.type;
  const end = f.name.split('.').pop()!.toLowerCase();
  // Some phones name no type, or one of their own.
  return ({ mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' } as Record<string, string>)[end] ?? null;
}

/** Sends a file to the server and returns its name there. */
export async function upload(file: File, thumb: (url: string) => void, progress: (part: number) => void, stop: AbortSignal): Promise<string> {
  let body: Blob = file;
  let type: string | null = 'image/jpeg';
  if (kindOf(file) === 'photo') {
    const s = await shrink(file);
    body = s.blob;
    thumb(s.thumb);
  } else {
    type = typeOf(file);
    if (!type) throw new Refused('Dieses Videoformat geht nicht');
    if (file.size > MEDIA_MAX) throw new Refused('Zu lang: höchstens 200 MB');
  }
  if (body === file) {
    const url = await still(file);
    if (url) thumb(url);
  }
  for (let tries = 1; ; tries++) {
    stop.throwIfAborted();
    const { status, text } = await put(body, type, progress, stop);
    if (status === 200) return text;
    if (status === 413) throw new Refused('Zu groß: höchstens 200 MB');
    if (status === 507) throw new Refused('Kein Platz mehr. Nimm lieber ein Foto');
    // The phone was locked, or the Wi-Fi dropped.
    if (status || tries === 5) throw new Refused('Hat nicht geklappt');
    await new Promise((ok) => setTimeout(ok, tries * 1000));
  }
}
const put = (body: Blob, type: string, progress: (part: number) => void, stop: AbortSignal) => new Promise<{ status: number; text: string }>((ok) => {
  const x = new XMLHttpRequest();
  const abort = () => x.abort();
  stop.addEventListener('abort', abort);
  x.open('PUT', '/media');
  x.setRequestHeader('content-type', type);
  x.setRequestHeader('x-seat', seat());
  x.upload.onprogress = (e) => progress(e.loaded / (e.total || body.size));
  x.onloadend = () => {
    stop.removeEventListener('abort', abort);
    ok({ status: x.status, text: x.responseText });
  };
  x.send(body);
});

export const erase = (id: string) => void fetch(`/media/${id}`, { method: 'DELETE', headers: { 'x-seat': seat() } }).catch(() => {});
