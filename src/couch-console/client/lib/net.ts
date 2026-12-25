import { REPLACED, type ToClient, type ToServer } from '../../shared/protocol.ts';

const SILENCE_MS = 12_000;

/** A connection that keeps coming back: phones lock, Wi-Fi drops, servers update. */
export function connect(on: { open(): void; message(m: ToClient): void; down(): void; replaced(): void }) {
  let ws: WebSocket | null = null;
  let heard = 0;
  let timer = 0;
  let tries = 0;
  let stopped = false;

  function open() {
    clearTimeout(timer);
    if (stopped) return;
    const url = new URL('/ws', location.href);
    url.protocol = url.protocol.replace('http', 'ws');
    const mine = (ws = new WebSocket(url));
    heard = Date.now();
    mine.onopen = () => {
      if (mine === ws) on.open();
    };
    mine.onmessage = (e) => {
      if (mine !== ws) return;
      heard = Date.now();
      tries = 0;
      const m = JSON.parse(e.data) as ToClient;
      if (m.t !== 'beat') on.message(m);
    };
    mine.onclose = (e) => {
      if (mine !== ws) return;
      ws = null;
      if (e.code === REPLACED) {
        stopped = true;
        on.replaced();
        return;
      }
      on.down();
      timer = window.setTimeout(open, Math.min(300 * 2 ** tries++, 4000));
    };
  }
  /** After waking up, a socket can look open and be dead. */
  function check(limit: number) {
    if (stopped) return;
    if (ws && Date.now() - heard > limit) {
      const dead = ws;
      ws = null;
      dead.close();
      on.down();
      open();
    } else if (!ws) open();
  }
  setInterval(() => ws && check(SILENCE_MS), 2000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check(5000));
  window.addEventListener('pageshow', () => check(5000));
  window.addEventListener('online', () => check(0));
  open();

  return {
    send(m: ToServer) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    },
    restart() {
      stopped = false;
      tries = 0;
      open();
    },
  };
}
