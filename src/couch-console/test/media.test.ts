import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Media } from '../server/media.ts';

let media: Media;
let dir: string;
let http: Server;
let base = '';
let seats: Record<string, number>;
beforeEach(async () => {
  seats = { anna: 1, ben: 2 };
  dir = mkdtempSync(join(tmpdir(), 'cc-media-'));
  media = new Media(dir, { file: 100, all: 250, perSeat: 3, spare: 0 });
  http = createServer((req, res) => media.handle(req, res, req.url!, (t) => seats[t] ?? null));
  await new Promise<void>((ok) => http.listen(0, ok));
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  media.open();
});
afterEach(() => { http.closeAllConnections(); http.close(); });

const put = (seat: string, body: string, type = 'image/jpeg') => fetch(`${base}/media`, { method: 'PUT', headers: { 'x-seat': seat, 'content-type': type }, body });
const get = (id: string, range?: string) => fetch(`${base}/media/${id}`, { headers: range ? { range } : {} });

it('keeps a file under a random name', async () => {
  const id = await (await put('anna', 'photo')).text();
  expect(id).toMatch(/^[0-9a-f]{32}$/);
  const r = await get(id);
  expect([r.headers.get('content-type'), r.headers.get('cache-control'), await r.text()]).toEqual(['image/jpeg', 'no-store', 'photo']);
  expect((await get('nope')).status).toBe(404);
});
it('takes only known types, and only from a seat', async () => {
  expect((await put('nobody', 'x')).status).toBe(403);
  for (const t of ['text/html', 'image/svg+xml', 'constructor']) expect((await put('anna', 'x', t)).status, t).toBe(415);
  expect((await get(await (await put('anna', 'v', 'video/quicktime')).text())).headers.get('content-type')).toBe('video/mp4');
});
it('takes nothing outside of a game', async () => {
  const id = await (await put('anna', 'x')).text();
  expect(readdirSync(dir)).toEqual([id]);
  media.close();
  expect(readdirSync(dir)).toEqual([]);
  expect((await get(id)).status).toBe(404);
  expect((await put('anna', 'x')).status).toBe(409);
});
it('has limits, and deleting makes room again', async () => {
  expect((await put('anna', 'x'.repeat(101))).status).toBe(413);
  const ids = [await (await put('anna', 'x'.repeat(100))).text(), await (await put('ben', 'x'.repeat(100))).text()];
  expect((await put('ben', 'x'.repeat(51))).status).toBe(507);
  media.drop(1);
  expect((await get(ids[0]!)).status).toBe(404);
  expect((await put('ben', 'x'.repeat(51))).status).toBe(200);
  expect((await put('ben', 'x')).status).toBe(200);
  expect((await put('ben', 'x')).status).toBe(507);
});
it('lets only the owner delete', async () => {
  const id = await (await put('anna', 'x')).text();
  const del = (seat: string) => fetch(`${base}/media/${id}`, { method: 'DELETE', headers: { 'x-seat': seat } });
  expect((await del('ben')).status).toBe(403);
  expect((await del('anna')).status).toBe(204);
  expect(media.count).toBe(0);
});
it('hands out parts, as videos need them', async () => {
  const id = await (await put('anna', '0123456789', 'video/mp4')).text();
  for (const [range, body, where] of [['bytes=2-4', '234', '2-4'], ['bytes=7-', '789', '7-9'], ['bytes=-2', '89', '8-9'], ['bytes=5-99', '56789', '5-9']] as const) {
    const r = await get(id, range);
    expect([r.status, r.headers.get('content-range'), await r.text()]).toEqual([206, `bytes ${where}/10`, body]);
  }
  expect((await get(id, 'bytes=10-')).status).toBe(416);
});

const slow = (size: number) => {
  let code: Promise<number>;
  const req = request(`${base}/media`, { method: 'PUT', headers: { 'x-seat': 'anna', 'content-type': 'image/jpeg', 'content-length': size } });
  code = new Promise((ok) => { req.on('response', (r) => { r.resume(); ok(r.statusCode!); }); req.on('error', () => ok(0)); });
  return { req, code };
};
const pause = () => new Promise((ok) => setTimeout(ok, 50));
it('forgets what was still on its way when the game ended, or when the person left', async () => {
  for (const event of [() => { media.close(); media.open(); }, () => { delete seats.anna; }]) {
    const { req, code } = slow(4);
    req.write('ab');
    await pause();
    event();
    req.end('cd');
    expect(await code).toBe(409);
    expect(media.count).toBe(0);
  }
});
it('gives the room back when an upload breaks off', async () => {
  for (let i = 0; i < 4; i++) {
    const { req, code } = slow(100);
    req.write('ab');
    await pause();
    req.destroy();
    await code;
  }
  await pause();
  expect((await put('ben', 'x'.repeat(100))).status).toBe(200);
  expect(media.count).toBe(1);
  expect(readdirSync(dir)).toHaveLength(1);
});
it('deletes what a crash left behind, and nothing else', async () => {
  writeFileSync(join(dir, 'a'.repeat(32)), 'x');
  writeFileSync(join(dir, '.gitkeep'), '');
  await media.tidy();
  expect(readdirSync(dir)).toEqual(['.gitkeep']);
});
it('leaves room on the disk', async () => {
  media = new Media(dir, { file: 100, all: 250, perSeat: 3, spare: Number.MAX_SAFE_INTEGER });
  media.open();
  expect((await put('anna', 'x')).status).toBe(507);
  expect(readdirSync(dir)).toEqual([]);
});
