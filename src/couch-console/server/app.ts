import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { REPLACED, type ToClient } from '../shared/protocol.ts';
import { Media } from './media.ts';
import { Room } from './room.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};
const BEAT_MS = 4000;
const MAX_MESSAGE = 1024 * 1024;

export async function startServer(port: number, dist: string, mediaDir = join(tmpdir(), `couch-console-${process.pid}`)) {
  const root = resolve(dist);
  // Missing if the pages were never built, as with `npm run dev`.
  const build = (await readFile(join(root, 'build.txt'), 'utf8').catch(() => '')).trim();
  const media = new Media(mediaDir);
  await media.tidy();
  const room = new Room(Date.now, media);
  const http = createServer(async (req, res) => {
    const end = (code: number, text: string) => res.writeHead(code, { 'content-type': 'text/plain' }).end(text);
    let path: string;
    try {
      path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    } catch {
      return end(404, 'Not found');
    }
    if (path === '/media' || path.startsWith('/media/')) return media.handle(req, res, path, (t) => room.seatOf(t));
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405, 'Method not allowed');
    if (path === '/health') return end(200, 'ok');
    if (path === '/') path = '/index.html';
    if (path === '/join' || path === '/join/') path = '/join.html';
    const file = resolve(join(root, path));
    if (!file.startsWith(root + sep) || path.includes('\0')) return end(404, 'Not found');
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) return end(404, 'Not found');
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'content-length': info.size,
      'x-content-type-options': 'nosniff',
      // File names under assets/ change with their content.
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MESSAGE });
  const alive = new WeakSet<WebSocket>();
  wss.on('connection', (ws) => {
    alive.add(ws);
    if (build) ws.send(JSON.stringify({ t: 'build', id: build } satisfies ToClient));
    const conn = room.connect(
      (m) => {
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
      },
      () => ws.close(REPLACED),
    );
    ws.on('pong', () => alive.add(ws));
    ws.on('message', (data, binary) => {
      if (!binary) conn.receive(String(data));
    });
    ws.on('close', conn.closed);
    ws.on('error', () => ws.terminate());
  });
  // A long video over a slow Wi-Fi.
  http.requestTimeout = 30 * 60_000;
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate();
        continue;
      }
      alive.delete(ws);
      ws.ping();
      if (ws.readyState === ws.OPEN) ws.send('{"t":"beat"}');
    }
    room.sweep();
  }, BEAT_MS);

  await new Promise<void>((ok, fail) => http.once('error', fail).listen(port, ok));
  return {
    port: (http.address() as AddressInfo).port,
    close: () => {
      clearInterval(beat);
      media.close();
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      http.close();
    },
  };
}
