import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { startServer } from '../server/app.ts';

let app: Awaited<ReturnType<typeof startServer>>;
let base = '';
beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'cc-'));
  const dist = join(root, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(root, 'secret.txt'), 'secret');
  writeFileSync(join(dist, 'index.html'), 'HOST');
  writeFileSync(join(dist, 'join.html'), 'PHONE');
  writeFileSync(join(dist, 'assets', 'a.js'), 'JS');
  app = await startServer(0, dist);
  base = `http://127.0.0.1:${app.port}`;
});
afterAll(() => app.close());

// fetch() tidies "..", so ask with a raw path.
const raw = (path: string) => new Promise<number>((ok, no) => {
  request(`${base}/`, { path }, (r) => { r.resume(); ok(r.statusCode!); }).on('error', no).end();
});

it('hands out the pages and files', async () => {
  expect(await (await fetch(`${base}/`)).text()).toBe('HOST');
  expect(await (await fetch(`${base}/join?x=1`)).text()).toBe('PHONE');
  const js = await fetch(`${base}/assets/a.js`);
  expect(js.headers.get('content-type')).toContain('javascript');
  expect(js.headers.get('cache-control')).toContain('immutable');
  expect((await fetch(`${base}/health`)).status).toBe(200);
});
it('hands out nothing else', async () => {
  for (const p of ['/nope', '/../secret.txt', '/assets/%2e%2e/%2e%2e/secret.txt', '/%', '/assets', '/%00'])
    expect(await raw(p), p).toBe(404);
  expect((await fetch(`${base}/`, { method: 'POST' })).status).toBe(405);
});
it('names the build first on every connection', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'cc-'));
  writeFileSync(join(dist, 'build.txt'), 'b1\n');
  const built = await startServer(0, dist);
  const ws = new WebSocket(`ws://127.0.0.1:${built.port}/ws`);
  const first = await new Promise<string>((r) => ws.once('message', (d) => r(String(d))));
  expect(JSON.parse(first)).toEqual({ t: 'build', id: 'b1' });
  built.close();
});
it('talks over a WebSocket and survives an oversized message', async () => {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws`);
  await new Promise((r) => ws.once('open', r));
  const closed = new Promise((r) => ws.once('close', r));
  ws.on('error', () => {});
  ws.send('x'.repeat(3_000_000));
  await closed;
  const b = new WebSocket(`${base.replace('http', 'ws')}/ws`);
  await new Promise((r) => b.once('open', r));
  const msg = new Promise<string>((r) => b.once('message', (d) => r(String(d))));
  b.send(JSON.stringify({ t: 'host', token: 'host-token-1' }));
  expect(await msg).toContain('host-ok');
  b.close();
});
