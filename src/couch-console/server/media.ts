import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, rmSync } from 'node:fs';
import { mkdir, readdir, rm, statfs } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { MEDIA_MAX, MEDIA_TYPES } from '../shared/protocol.ts';

interface File {
  seat: number;
  type: string;
  size: number;
}
export interface Limits { file: number; all: number; perSeat: number; /** What must stay free on the disk. */ spare: number }
const GB = 1024 ** 3;
export const LIMITS: Limits = { file: MEDIA_MAX, all: 8 * GB, perSeat: 120, spare: GB };
const NAME = /^[0-9a-f]{32}$/;

/**
 * Photos and videos of the players, for one game and its repeats. Whoever knows the random name can fetch
 * a file. They are private, so they are deleted when the game is left, and at the latest
 * when the server starts again.
 */
export class Media {
  private files = new Map<string, File>();
  private taking = false;
  /** Changes whenever everything is deleted, so an upload still under way is not kept. */
  private round = 0;
  /** Bytes here and on their way. */
  private used = 0;
  private dir: string;
  private limits: Limits;

  constructor(dir: string, limits = LIMITS) {
    this.dir = dir;
    this.limits = limits;
  }

  /** Makes the folder, and deletes what a crash left behind. Touches nothing but files of this class. */
  async tidy() {
    try {
      await mkdir(this.dir, { recursive: true });
      for (const f of await readdir(this.dir)) if (NAME.test(f)) await rm(join(this.dir, f), { force: true });
    } catch (e) {
      console.error('No folder for photos and videos, Foto-Roulette will not work:', e);
    }
  }
  open() {
    this.taking = true;
  }
  /** Deletes everything and takes nothing until the next game. */
  close() {
    this.taking = false;
    this.round++;
    for (const id of [...this.files.keys()]) this.remove(id);
  }
  drop(seat: number) {
    for (const [id, f] of this.files) if (f.seat === seat) this.remove(id);
  }
  get count() {
    return this.files.size;
  }
  private remove(id: string) {
    this.used -= this.files.get(id)?.size ?? 0;
    this.files.delete(id);
    this.unlink(id);
  }
  private unlink(id: string) {
    try {
      rmSync(join(this.dir, id), { force: true });
    } catch (e) {
      console.error(e);
    }
  }

  /** `seatOf` is asked again at the end: the seat may be gone by then. */
  async handle(req: IncomingMessage, res: ServerResponse, path: string, seatOf: (token: string) => number | null) {
    const end = (code: number, body = '') => {
      if (!res.headersSent) res.writeHead(code, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(body);
    };
    const token = String(req.headers['x-seat'] ?? '');
    if (path === '/media') {
      if (req.method !== 'PUT') return end(405);
      return this.take(req, end, () => seatOf(token));
    }
    const id = path.slice('/media/'.length);
    const file = this.files.get(id);
    if (!file) return end(404);
    if (req.method === 'DELETE') {
      if (seatOf(token) !== file.seat) return end(403);
      this.remove(id);
      return end(204);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return end(405);
    this.give(req, res, id, file);
  }

  private async take(req: IncomingMessage, end: (code: number, body?: string) => void, seatOf: () => number | null) {
    // Lets the rest run into nothing, or the phone sees a broken connection and no answer.
    const refuse = (code: number) => {
      req.resume();
      end(code);
    };
    const { file, all, perSeat, spare } = this.limits;
    const seat = seatOf();
    const type = MEDIA_TYPES.get(String(req.headers['content-type'] ?? '').split(';')[0]!.trim().toLowerCase());
    const size = Number(req.headers['content-length']);
    if (seat === null) return refuse(403);
    if (!this.taking) return refuse(409);
    if (!type) return refuse(415);
    if (!Number.isSafeInteger(size) || size <= 0) return refuse(411);
    if (size > file) return refuse(413);
    if (this.used + size > all || [...this.files.values()].filter((f) => f.seat === seat).length >= perSeat) return refuse(507);

    const { round } = this;
    const id = randomBytes(16).toString('hex');
    // Booked before anything is awaited, so that many at once cannot go beyond the limit.
    this.used += size;
    let kept = false;
    try {
      const disk = await statfs(this.dir);
      if (disk.bavail * disk.bsize - size < spare) return refuse(507);
      await pipeline(req, createWriteStream(join(this.dir, id), { flags: 'wx' }));
      if (round !== this.round || seatOf() !== seat) return end(409);
      kept = true;
      this.files.set(id, { seat, type, size });
      end(200, id);
    } catch (e) {
      if (!req.destroyed || req.complete) console.error(e);
      end(500);
    } finally {
      if (!kept) {
        this.used -= size;
        this.unlink(id);
      }
    }
  }

  private give(req: IncomingMessage, res: ServerResponse, id: string, { type, size }: File) {
    const head = { 'content-type': type, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
    // Safari plays no video without ranges.
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    let from = 0;
    let to = size - 1;
    const part = !!m && !!(m[1] || m[2]);
    if (part) {
      if (m[1]) {
        from = Number(m[1]);
        if (m[2]) to = Math.min(to, Number(m[2]));
      } else from = Math.max(0, size - Number(m[2]));
      if (from > to) return void res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
    }
    res.writeHead(part ? 206 : 200, { ...head, 'content-length': to - from + 1, ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }) });
    if (req.method === 'HEAD') return void res.end();
    // `pipeline` also closes the file when the browser has seen enough.
    void pipeline(createReadStream(join(this.dir, id), { start: from, end: to }), res).catch(() => {});
  }
}
