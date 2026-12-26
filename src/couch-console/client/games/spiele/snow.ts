import { aim, type Stance } from './moves.ts';
import { angle, athlete, clamp, COUNTDOWN, FLOOR, GRAVITY, many, REST, turnTo, type Athlete, type Board, type Game, type Grade, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// A snowball fight between two teams, with walls of snow. The rules lead, the bodies follow.

export const TIME = 90;
/** Snowballs someone can carry, and seconds to make one. */
export const HANDS = 3;
export const FORM = 0.45;
/** Hits until someone is a snowman, seconds as one, and how long friends take to help. */
export const COLD = 3;
export const FROZEN = 7;
export const THAW = 0.9;
/** Ducking this shortly before a snowball arrives catches it. */
export const CATCH = 0.2;
export const RADIUS = 0.2;
const FALL = 13;
const BODY = 0.5;
const TAP = 0.16;
/** Nobody stays down for longer. */
const DOWN = 2.4;
const LAST = 45;

export type Mishap = 'storm' | 'roller' | 'snowman';

export interface Thrower extends Athlete {
  side: -1 | 1;
  slot: number;
  balls: number;
  /** Hits so far. */
  cold: number;
  /** Seconds left as a snowman. */
  frozen: number;
  thaw: number;
  power: number | null;
  /** Down in the snow, since when. */
  duck: number | null;
  duckLock: number;
  form: number;
  safe: number;
  /** In a cloud: everything the wrong way round. */
  dizzy: number;
  trick: { kind: string; t: number; long: number; mx: number; mz: number; n: number } | null;
  stick: [number, number];
  deeds: { hits: number; catches: number; frozen: number; thaws: number };
}
export interface Snowball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  was: [number, number, number];
  /** Null: thrown by the snowman that nobody has built. */
  by: Thrower | null;
  grade: Grade;
  gone: boolean;
}
export interface Wall {
  x: number;
  z: number;
  hx: number;
  hz: number;
  /** What it still takes. */
  left: number;
}
export const FULL = 7;
/** How high a wall still is. */
export const high = (w: Wall) => (w.left <= 0 ? 0 : 0.45 + (0.65 * w.left) / FULL);

export class Snowfight implements Game {
  players: Thrower[];
  long: number;
  wide: number;
  size: number;
  balls: Snowball[] = [];
  walls: Wall[] = [];
  phase: 'ready' | 'play' | 'over' = 'ready';
  t = 0;
  time = 0;
  clock = TIME;
  extraTime: number | null = null;
  score: [number, number] = [0, 0];
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  /** Sideways push on everything that flies. */
  wind = 0;
  roller: { x: number; z: number; dir: number; size: number } | null = null;
  snowman: { x: number; z: number; left: number; next: number; heading: number } | null = null;
  cloud: { x: number; z: number; left: number; team: 0 | 1 } | null = null;
  private when: number;
  private gust = 0;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.size = Math.max(2, who.filter((w) => w.team === 0).length, who.filter((w) => w.team === 1).length);
    this.long = 8.6 + this.size * 0.9;
    this.wide = 5 + this.size * 0.6;
    const n = [0, 1].map((t) => who.filter((w) => w.team === t).length);
    const slots = [0, 0];
    this.players = who.map((w) => {
      const slot = slots[w.team]!++;
      const side = w.team ? 1 : -1;
      return {
        ...athlete(w), side: side as -1 | 1, slot, x: side * (this.long - 2), z: (slot - (n[w.team]! - 1) / 2) * 2.4, heading: side < 0 ? 0 : Math.PI,
        balls: HANDS, cold: 0, frozen: 0, thaw: 0, power: null, duck: null, duckLock: 0, form: 0, safe: 0, dizzy: 0, trick: null, stick: [0, 0] as [number, number], deeds: { hits: 0, catches: 0, frozen: 0, thaws: 0 },
      };
    });
    const w = this.wide;
    for (const s of [-1, 1]) for (const [x, z, long] of [[this.long * 0.55, -w * 0.5, 1.1], [this.long * 0.55, w * 0.5, 1.1], [this.long * 0.28, 0, 1.2]] as const) this.walls.push({ x: s * x, z, hx: 0.32, hz: long, left: FULL });
    for (const z of [-w * 0.72, w * 0.72]) this.walls.push({ x: 0, z, hx: 1, hz: 0.32, left: FULL });
    this.when = mishaps ? 14 + rng() * 25 : Infinity;
    this.flesh(0);
  }

  /** Neither a snowman nor on the ground. */
  able(p: Thrower) {
    return p.state === 'free' && p.frozen <= 0;
  }
  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.6) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Snowfight['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    const on = this.phase === 'play';
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('play');
      this.shout('whistle', { x: 0, z: 0 });
    }
    if (on) {
      if (this.extraTime === null) this.clock = Math.max(0, this.clock - dt);
      else this.extraTime += dt;
      if (TIME - this.clock > this.when && !this.mishap) this.trouble((['storm', 'roller', 'snowman'] as const)[Math.floor(this.rng() * 3)]!);
      this.weather(dt);
    }
    this.players.forEach((p, i) => this.move(p, on ? (inputs[i] ?? REST) : REST, dt));
    this.bump();
    for (const b of this.balls) this.fly(b, dt);
    this.balls = this.balls.filter((b) => !b.gone);
    if (this.phase === 'play') {
      if (this.extraTime === null) {
        if (this.clock <= 0) {
          if (this.score[0] !== this.score[1]) this.end();
          else {
            this.extraTime = 0;
            this.shout('horn', { x: 0, z: 0 }, 'Der nächste Treffer gewinnt!', 1.6, 3);
          }
        }
      } else if (this.score[0] !== this.score[1]) this.end();
      else if (this.extraTime > LAST) {
        this.score[this.rng() < 0.5 ? 0 : 1]++;
        this.end();
      }
    }
    this.flesh(dt);
  }
  private end() {
    this.go('over');
    for (const p of this.players) Object.assign(p, { power: null, trick: null, duck: null, frozen: 0, cold: 0, ...(p.state === 'down' && { t: Math.min(p.t, 0.4) }) });
    this.shout('final', { x: 0, z: 0 });
  }
  get winner(): 0 | 1 | null {
    return this.phase === 'over' ? (this.score[0] >= this.score[1] ? 0 : 1) : null;
  }

  trouble(m: Mishap) {
    this.mishap = m;
    const dir = this.rng() < 0.5 ? -1 : 1;
    if (m === 'storm') this.gust = 14;
    if (m === 'roller') this.roller = { x: (this.rng() - 0.5) * 7, z: -dir * (this.wide + 3), dir, size: 0.8 };
    if (m === 'snowman') this.snowman = { x: 0, z: 0, left: 13, next: 1.6, heading: 1.57 };
    this.shout('mishap', { x: 0, z: 0 }, { storm: 'Schneesturm!', roller: 'Achtung, Riesenkugel!', snowman: 'Der Schneemann lebt!' }[m], 1.5, 3);
  }
  private weather(dt: number) {
    this.gust = Math.max(0, this.gust - dt);
    this.wind = this.gust ? Math.sin(this.time * 0.8) * 7 * Math.min(1, this.gust) : 0;
    if (this.cloud && (this.cloud.left -= dt) < 0) this.cloud = null;
    const r = this.roller;
    if (r) {
      r.z += r.dir * dt * 3.4;
      r.size = Math.min(1.7, r.size + dt * 0.22);
      for (const p of this.players) if (this.able(p) && p.y < 1 && !p.safe && Math.hypot(p.x - r.x, p.z - r.z) < r.size + 0.4) {
        this.topple(p, Math.sign(p.x - r.x || 1) * 7, r.dir * 4);
        this.shout('bump', p, 'Überrollt!', 1.3);
      }
      for (const w of this.walls) if (w.left > 0 && Math.abs(w.x - r.x) < w.hx + r.size * 0.8 && Math.abs(w.z - r.z) < w.hz + r.size * 0.5) this.crumble(w, FULL);
      if (r.z * r.dir > this.wide + 4) this.roller = null;
    }
    const s = this.snowman;
    if (!s) return;
    if ((s.left -= dt) < 0) {
      this.shout('crumble', s, 'Pff …', 1.2);
      this.snowman = null;
      return;
    }
    const list = this.players.filter((p) => this.able(p));
    const foe = list.reduce<Thrower | null>((a, p) => (!a || Math.hypot(p.x, p.z) < Math.hypot(a.x, a.z) ? p : a), null);
    if (!foe) return;
    turnTo(s, Math.atan2(foe.z - s.z, foe.x - s.x), dt * 4);
    if ((s.next -= dt) > 0) return;
    s.next = 0.9;
    this.launch(null, { x: s.x, y: 1.5, z: s.z }, list[Math.floor(this.rng() * list.length)]!, 1, 13);
  }
  private crumble(w: Wall, n: number) {
    if (w.left <= 0) return;
    w.left = Math.max(0, w.left - n);
    this.shout('crumble', w, '', w.left ? 0.7 : 1.4, 0.5);
  }

  // ---- The players ----

  speed(p: Thrower) {
    return 5.4 * (0.8 + 0.2 * p.char.speed) * (p.power !== null ? 0.6 : 1) * (1 - p.cold * 0.1);
  }
  bar(p: Thrower) {
    if (p.power === null || p.power < TAP) return 0;
    const k = ((p.power - TAP) / 0.62) % 2;
    return k > 1 ? 2 - k : k;
  }

  private move(p: Thrower, q: Input, dt: number) {
    for (const k of ['lock', 'duckLock', 'safe', 'dizzy'] as const) p[k] = Math.max(0, p[k] - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (this.phase === 'play') p.charge = Math.min(1, p.charge + dt * 0.016);
    if (p.frozen > 0) return this.standing(p, dt);
    const c = this.cloud;
    if (c && c.team !== p.who.team && Math.hypot(p.x - c.x, p.z - c.z) < 2.3) p.dizzy = Math.max(p.dizzy, 1);
    const k = p.dizzy > 0 ? -1 : 1;
    p.stick = [q.mx * k, q.mz * k];
    let [mx, mz] = p.stick;
    if (p.state === 'down') {
      const s = Math.exp(-dt * 4);
      [p.vx, p.vz] = [p.vx * s, p.vz * s];
      if ((p.t -= dt) <= 0) Object.assign(p, { state: 'free', safe: 0.8 });
    } else {
      let v = this.speed(p);
      let grip = 9;
      const u = p.trick;
      if (u) {
        u.t += dt;
        if (u.kind === 'sturm' || u.kind === 'rutschen') [mx, mz, v, grip] = [u.mx, u.mz, 11, 12];
        this.tricking(p, dt);
      } else if (this.phase === 'play') this.buttons(p, q, dt);
      if (p.duck !== null) [mx, mz] = [mx * 0.18, mz * 0.18];
      const s = 1 - Math.exp(-dt * (p.ground ? grip : 4));
      p.vx += (mx * v - p.vx) * s;
      p.vz += (mz * v - p.vz) * s;
    }
    if (p.trick?.kind !== 'flatter' && !p.ground) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) Object.assign(p, { y: 0, vy: 0, air: 0, ground: FLOOR });
    }
    p.x = clamp(p.x + p.vx * dt, -this.long + BODY, this.long - BODY);
    p.z = clamp(p.z + p.vz * dt, -this.wide + BODY, this.wide - BODY);
    if (p.y < 1 && p.act?.move !== 'tauchen') this.outside(p, p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen');
    if (p.state !== 'free' || p.trick) return;
    const run = Math.hypot(p.vx, p.vz);
    const foe = this.target(p);
    if (p.power === null && run > 1.4) turnTo(p, Math.atan2(p.vz, p.vx), dt * 12);
    else if (foe) turnTo(p, Math.atan2(foe.z - p.z, foe.x - p.x), dt * 12);
  }
  /** Walls are in the way; a rush breaks them. */
  private outside(p: Thrower, rush: boolean) {
    for (const w of this.walls) {
      if (w.left <= 0) continue;
      const [dx, dz] = [p.x - w.x, p.z - w.z];
      const [ox, oz] = [w.hx + BODY * 0.8 - Math.abs(dx), w.hz + BODY * 0.8 - Math.abs(dz)];
      if (ox <= 0 || oz <= 0) continue;
      if (rush) this.crumble(w, FULL);
      else if (ox < oz) p.x += (Math.sign(dx) || 1) * ox;
      else p.z += (Math.sign(dz) || 1) * oz;
    }
  }
  /** A snowman waits, for friends or for the sun. */
  private standing(p: Thrower, dt: number) {
    [p.vx, p.vz] = [0, 0];
    Object.assign(p, { y: 0, vy: 0, ground: FLOOR, state: 'free' });
    p.frozen -= dt;
    const friend = this.players.find((o) => o !== p && o.who.team === p.who.team && this.able(o) && !o.trick && Math.hypot(o.x - p.x, o.z - p.z) < 1.7);
    p.thaw = friend ? p.thaw + dt / THAW : Math.max(0, p.thaw - dt);
    if (friend && p.thaw >= 1) {
      friend.deeds.thaws++;
      this.fill(friend, 0.2);
      this.shout('thaw', p, 'Aufgetaut!', 1.2);
      p.frozen = 0;
    }
    if (p.frozen > 0) return;
    if (p.thaw < 1) this.shout('thaw', p);
    Object.assign(p, { frozen: 0, thaw: 0, cold: 0, safe: 1.2, balls: HANDS });
  }

  /** At whom someone would throw: near, and where the stick points. */
  target(p: Thrower): Thrower | null {
    const [mx, mz] = p.stick;
    const pointed = Math.hypot(mx, mz) > 0.3;
    const way = Math.atan2(mz, mx);
    const list = this.players.filter((o) => o.who.team !== p.who.team && o.frozen <= 0 && o.act?.move !== 'tauchen').map((o) => {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      return { o, cost: d + (o.state === 'down' ? 4 : 0) + (pointed ? Math.abs(angle(way, Math.atan2(o.z - p.z, o.x - p.x))) * 7 : 0) };
    });
    return list.sort((a, b) => a.cost - b.cost)[0]?.o ?? null;
  }
  /** Seconds until a snowball is here, if one comes. */
  coming(p: Thrower): { b: Snowball; s: number } | null {
    let best: { b: Snowball; s: number } | null = null;
    for (const b of this.balls) {
      if (b.gone || b.by?.who.team === p.who.team) continue;
      const v = Math.hypot(b.vx, b.vz) || 1;
      const [dx, dz] = [p.x - b.x, p.z - b.z];
      const s = (dx * b.vx + dz * b.vz) / (v * v);
      if (s < 0 || s > 0.9 || Math.abs(dx * b.vz - dz * b.vx) / v > 0.8) continue;
      if (!best || s < best.s) best = { b, s };
    }
    return best;
  }

  private buttons(p: Thrower, q: Input, dt: number) {
    if (q.extra) this.extra(p);
    if (p.trick) return;
    if (q.second && !p.duckLock && p.duck === null) {
      Object.assign(p, { duck: 0, form: 0, power: null });
      const c = this.coming(p);
      if (c && c.s < CATCH) this.catching(p, c.b);
    }
    if (p.duck !== null) {
      p.duck += dt;
      // Hands in the snow: a new ball every moment.
      if (p.balls < HANDS && (p.form += dt / FORM) >= 1) {
        p.form = 0;
        p.balls++;
        this.shout('form', p, '', 0.6, 0.4);
      }
      if (q.secondUp || p.duck > DOWN) Object.assign(p, { duck: null, duckLock: p.duck > DOWN ? 0.7 : 0.25 });
      return;
    }
    if (q.main && p.power === null && !p.lock) {
      if (!p.balls) {
        p.lock = 0.4;
        this.shout('empty', p, 'Kein Schnee!', 0.8);
      } else if (p.dizzy <= 0) p.power = 0;
    }
    if (p.power === null) return;
    p.power += dt;
    if (!q.mainUp && p.power < 2.2) return;
    const bar = this.bar(p);
    const tap = p.power < TAP;
    p.power = null;
    p.balls--;
    p.lock = 0.28;
    p.act = { move: 'smash', t: 0, long: 0.32 };
    const grade: Grade = tap ? 0 : bar > 0.8 ? 2 : 1;
    const foe = this.target(p);
    const from = { x: p.x + Math.cos(p.heading) * 0.4, y: p.y + 1.75, z: p.z + Math.sin(p.heading) * 0.4 };
    this.launch(p, from, foe, grade, tap ? 12.5 : 13 + bar * 6);
    this.shout('throw', p, grade === 2 ? 'Volltreffer?' : '', 0.7 + grade * 0.25, 2.2);
  }
  /** Throws at someone, a bit ahead of them; hard throws are more exact. */
  private launch(p: Thrower | null, from: { x: number; y: number; z: number }, foe: Thrower | null, grade: Grade, speed: number, spread = 1) {
    let [x, y, z] = [from.x + Math.cos(p?.heading ?? 0) * 8, 0.3, from.z + Math.sin(p?.heading ?? 0) * 8];
    if (foe) {
      const t = Math.hypot(foe.x - from.x, foe.z - from.z) / speed;
      const lead = [0.35, 0.7, 0.95][grade]!;
      const off = [0.55, 0.32, 0.1][grade]! * spread;
      [x, z] = [foe.x + foe.vx * t * lead + (this.rng() - 0.5) * 2 * off, foe.z + foe.vz * t * lead + (this.rng() - 0.5) * 2 * off];
      // Only a perfect one also finds who is down in the snow.
      y = foe.duck !== null && grade === 2 ? 0.6 : 1.3 + foe.y;
    }
    const d = Math.hypot(x - from.x, z - from.z) || 1;
    const t = d / speed;
    this.balls.push({ ...from, vx: (x - from.x) / t, vy: (y - from.y) / t + (FALL * t) / 2, vz: (z - from.z) / t, was: [from.x, from.y, from.z], by: p, grade, gone: false });
  }
  private catching(p: Thrower, b: Snowball) {
    b.gone = true;
    p.balls = Math.min(HANDS, p.balls + 1);
    p.deeds.catches++;
    p.safe = 0.3;
    this.fill(p, 0.25);
    this.shout('catch', p, 'Gefangen!', 1.3);
  }
  private fill(p: Thrower, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  // ---- Snowballs ----

  private fly(b: Snowball, dt: number) {
    b.was = [b.x, b.y, b.z];
    b.vy -= FALL * dt;
    b.vz += this.wind * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < 0.05 || Math.abs(b.x) > this.long + 4 || Math.abs(b.z) > this.wide + 4) {
      b.gone = true;
      if (b.y < 0.05) this.shout('puff', { x: b.x, z: b.z }, '', 0.6, 0.1);
      return;
    }
    for (const w of this.walls) if (b.y < high(w) && Math.abs(b.x - w.x) < w.hx + RADIUS && Math.abs(b.z - w.z) < w.hz + RADIUS) {
      b.gone = true;
      return this.crumble(w, b.grade === 2 ? 2 : 1);
    }
    if (this.phase !== 'play') return;
    for (const p of this.players) {
      if (p.who.team === b.by?.who.team || p === b.by || p.safe || p.state === 'down' || p.act?.move === 'tauchen') continue;
      const top = p.y + (p.duck !== null ? 0.8 : 2);
      if (Math.hypot(b.x - p.x, b.z - p.z) > (p.frozen > 0 ? 0.7 : 0.58) || b.y > top || b.y < p.y) continue;
      b.gone = true;
      if (p.frozen > 0) this.shout('puff', b, '', 0.7, 0);
      else this.hit(p, b.by, b.grade === 2 ? 2 : 1, b.vx, b.vz);
      return;
    }
  }
  private hit(p: Thrower, by: Thrower | null, n: number, vx: number, vz: number) {
    const v = Math.hypot(vx, vz) || 1;
    const [ux, uz] = [vx / v, vz / v];
    p.vx += ux * 3 * n;
    p.vz += uz * 3 * n;
    p.body.jolt(ux, uz, 3 + n * 2);
    p.body.tone = Math.min(p.body.tone, 0.6);
    Object.assign(p, { power: null, duck: null, safe: 0.45 });
    p.cold = Math.min(COLD, p.cold + 1);
    this.shout(n > 1 ? 'wham' : 'snow', p, n > 1 ? 'Volltreffer!' : '', 0.8 + n * 0.25);
    if (by) {
      this.score[by.who.team] += n;
      by.deeds.hits++;
      this.fill(by, 0.08 + n * 0.05);
    }
    if (p.cold < COLD) return;
    Object.assign(p, { frozen: FROZEN, thaw: 0, trick: null, act: null, charge: Math.min(1, p.charge + 0.15) });
    if (by) {
      this.score[by.who.team] += 2;
      by.deeds.frozen++;
    }
    this.shout('freeze', p, 'Schneemann!', 1.5, 2);
  }
  private topple(p: Thrower, vx: number, vz: number, t = 1.1) {
    Object.assign(p, { state: 'down', t, vx, vz, power: null, duck: null, trick: null, act: null });
    p.body.shove(vx * 0.4, 3.2, vz * 0.4);
  }
  private bump() {
    const list = this.players;
    for (const p of list) for (const o of list) {
      if (p === o || p.state === 'down' || o.state === 'down' || p.y > 1 || o.y > 1 || p.act?.move === 'tauchen' || o.act?.move === 'tauchen') continue;
      const [dx, dz] = [o.x - p.x, o.z - p.z];
      const d = Math.hypot(dx, dz) || 0.01;
      if ((p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen') && o.who.team !== p.who.team && o.frozen <= 0 && !o.safe && d < 1.3) {
        this.hit(o, p, 2, dx, dz);
        if (o.frozen <= 0) this.topple(o, (dx / d) * 6, (dz / d) * 6);
        continue;
      }
      if (d >= BODY * 2) continue;
      const k = BODY * 2 - d;
      // A snowman does not budge.
      const [a, c] = p.frozen > 0 ? [0, 1] : o.frozen > 0 ? [1, 0] : [0.5, 0.5];
      [p.x, p.z, o.x, o.z] = [p.x - (dx / d) * k * a, p.z - (dz / d) * k * a, o.x + (dx / d) * k * c, o.z + (dz / d) * k * c];
    }
  }

  // ---- The specials ----

  private extra(p: Thrower) {
    if (p.charge < 1) return;
    const foe = this.target(p);
    const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99;
    const kind = p.char.special;
    if ((kind === 'zunge' && d > 8) || (!foe && ['list', 'tauchen', 'dusche', 'pups'].includes(kind))) return;
    p.charge = 0;
    Object.assign(p, { power: null, duck: null });
    this.shout(kind === 'dusche' ? 'spray' : kind === 'pups' ? 'cloud' : 'trick', p, `${EXTRAS[p.who.char]!.name.snow}!`, 1.2, 1.9);
    const [sx, sz] = Math.hypot(...p.stick) > 0.3 ? p.stick : [Math.cos(p.heading), Math.sin(p.heading)];
    const l = Math.hypot(sx, sz) || 1;
    if (foe) p.heading = Math.atan2(foe.z - p.z, foe.x - p.x);
    const long = { zunge: 0.45, sturm: 0.75, list: 0.35, tauchen: 1.4, pups: 0.5, dusche: 1, flatter: 1.7, rutschen: 0.85 }[kind];
    p.trick = { kind, t: 0, long, mx: sx / l, mz: sz / l, n: 0 };
    p.act = { move: kind, t: 0, long: kind === 'tauchen' ? 1.1 : long };
  }
  private tricking(p: Thrower, dt: number) {
    const u = p.trick!;
    const foe = this.target(p);
    const [dx, dz] = foe ? [foe.x - p.x, foe.z - p.z] : [1, 0];
    const d = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / d, dz / d];
    const at = (t: number) => u.t >= t && !u.n && !!(u.n = 1);
    /** Hits whoever is there, also those down in the snow. */
    const soap = (n: number) => foe && !foe.safe && foe.frozen <= 0 && this.hit(foe, p, n, ux, uz);
    switch (u.kind) {
      case 'zunge':
        if (at(0.15) && foe && d < 8.5) {
          Object.assign(foe, { x: p.x + ux * 1.3, z: p.z + uz * 1.3, vx: 0, vz: 0 });
          soap(2);
        }
        break;
      case 'list':
        if (at(0.08) && foe) {
          this.shout('puffcloud', p, '', 1, 0.8);
          [p.x, p.z] = [clamp(foe.x + ux * 1.4, -this.long + 0.6, this.long - 0.6), clamp(foe.z + uz * 1.4, -this.wide + 0.6, this.wide - 0.6)];
          p.heading = Math.atan2(-uz, -ux);
          this.shout('puffcloud', p, '', 1, 0.8);
          if (!foe.safe) this.hit(foe, p, 2, -ux, -uz);
        }
        break;
      case 'tauchen':
        if (u.t < 1.1) {
          const v = Math.min(9, d * 6);
          [p.vx, p.vz] = [ux * v, uz * v];
        } else if (at(1.1)) {
          this.shout('dig', p);
          if (d < 2.2 && foe) {
            soap(2);
            if (foe.frozen <= 0) this.topple(foe, ux * 3, uz * 3);
          }
        }
        break;
      case 'pups':
        if (at(0.25) && foe) this.cloud = { x: foe.x, z: foe.z, left: 6, team: p.who.team };
        break;
      case 'dusche':
        [p.vx, p.vz] = [0, 0];
        if (foe) turnTo(p, Math.atan2(dz, dx), dt * 6);
        if (u.t > 0.12 + u.n * 0.1 && u.n < 8) {
          u.n++;
          this.launch(p, { x: p.x + Math.cos(p.heading) * 0.8, y: 1.6, z: p.z + Math.sin(p.heading) * 0.8 }, foe, 1, 16, 2.6);
          this.shout('throw', p, '', 0.6);
        }
        break;
      case 'flatter':
        p.y += ((u.t < u.long - 0.35 ? 2.7 : 0) - p.y) * Math.min(1, dt * 7);
        Object.assign(p, { ground: null, vy: 0, air: 1, glide: 1 });
        if (u.t > 0.4 + u.n * 0.2 && u.n < 6) {
          u.n++;
          this.launch(p, { x: p.x, y: p.y + 0.4, z: p.z }, foe, 1, 11, 1.4);
          this.shout('throw', p, '', 0.6);
        }
    }
    if (u.t >= u.long) {
      p.trick = null;
      p.glide = 0;
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.2;
  }
  get wild() {
    return this.phase !== 'over' && (this.clock < 15 || this.extraTime !== null);
  }
  tag(p: Thrower) {
    return { bars: [1 - p.cold / COLD, p.balls / HANDS, p.charge], full: p.charge >= 1, turn: false };
  }
  cheers(p: Thrower) {
    return this.phase === 'over' && this.winner === p.who.team && p.state !== 'down';
  }
  says(p: Thrower): Says {
    const out: Says = { main: `Wurf ${'●'.repeat(p.balls)}${'○'.repeat(HANDS - p.balls)}`, second: 'Ducken', hint: '', loud: false, glow: false };
    if (this.phase !== 'play') return out;
    if (p.frozen > 0) return { ...out, hint: `Du bist ein Schneemann! Noch ${Math.ceil(p.frozen)} Sekunden, oder jemand taut dich auf.` };
    if (p.state === 'down') return { ...out, hint: 'Uff! Gleich stehst du wieder.' };
    if (p.power !== null && p.power >= TAP) return { ...out, hint: 'Loslassen, wenn der Balken fast voll ist!', loud: true, glow: true };
    if (p.dizzy > 0) return { ...out, hint: 'Puh, alles verkehrt herum!' };
    if (!p.balls) return { ...out, second: 'Schnee formen', hint: 'Keine Schneebälle mehr: Ducken halten!', loud: true };
    if (this.players.some((o) => o !== p && o.who.team === p.who.team && o.frozen > 0)) return { ...out, hint: 'Taut euren Schneemann auf!' };
    return out;
  }
  board(): Board {
    const note = this.extraTime !== null && this.phase === 'play' ? 'Der nächste Treffer gewinnt!' : '';
    return { score: [...this.score], clock: this.extraTime === null ? Math.ceil(this.clock) : null, note };
  }
  star(): Thrower | null {
    const n = ({ deeds: d }: Thrower) => d.hits + d.frozen * 2 + d.catches * 1.5 + d.thaws * 2;
    const people = this.players.filter((p) => p.who.id > 0);
    const best = [...(people.length ? people : this.players)].sort((a, b) => n(b) - n(a))[0];
    return best && n(best) > 0 ? best : null;
  }
  result() {
    const s = this.star();
    const d = s?.deeds;
    return { winner: this.winner!, score: this.score, ranks: null, star: s && d ? { id: s.who.id, name: s.who.name, did: many([d.hits, 'Treffer', 'Treffern'], [d.frozen, 'Schneemann', 'Schneemännern'], [d.catches, 'gefangenen Ball', 'gefangenen Bällen'], [d.thaws, 'Rettung', 'Rettungen']) } : null };
  }

  // ---- The bodies ----

  private stance(p: Thrower): Stance | null {
    if (p.frozen > 0 || p.dizzy > 0) return 'dizzy';
    return p.duck !== null ? 'duck' : p.power !== null ? 'cock' : p.ground ? null : 'wall';
  }
  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      if (p.ground) p.body.walk += Math.min(Math.hypot(p.vx, p.vz), 8) * dt * 2.1;
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      p.body.step(dt, p, { aim: aim(p, this.time, this.cheers(p), false, this.stance(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [FLOOR], grip: 5 });
    }
  }
}
