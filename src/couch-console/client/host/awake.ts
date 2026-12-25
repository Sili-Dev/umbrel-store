import { h } from '../lib/dom.ts';

let video: HTMLVideoElement | null = null;
let ticks = 0;

/**
 * Keeps the screen on, although nobody touches the big screen while the phones play.
 * The wake lock of the browser needs HTTPS, so a silent video has to do. It must be a
 * stream: browsers ignore other videos without sound. It lies behind the page, in full
 * size because Chrome also ignores small ones.
 */
export function keepAwake(on: boolean) {
  if (on === !!video) return;
  if (!on) {
    clearInterval(ticks);
    video!.remove();
    video!.srcObject = null;
    video = null;
    return;
  }
  const canvas = h('canvas', { width: 16, height: 16 });
  const paint = canvas.getContext('2d');
  if (!paint || !canvas.captureStream) return;
  const draw = () => paint.fillRect(0, 0, 16, 16);
  video = h('video.awake', { playsinline: true, 'aria-hidden': 'true' });
  video.muted = true; // Only silent videos may start without a click.
  video.srcObject = canvas.captureStream();
  document.body.append(video);
  draw();
  ticks = window.setInterval(draw, 1000);
  play();
}

const play = () => void video?.play().catch(() => {});
// Browsers may pause it in the background or want a click first.
document.addEventListener('visibilitychange', () => document.hidden || play());
addEventListener('pointerdown', play);
addEventListener('keydown', play);
