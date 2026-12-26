import type { Block } from '../wrestle/arenas.ts';
import { sled } from './moves.ts';
import { athlete, clamp, COUNTDOWN, FLOOR, HELP, many, REST, type Athlete, type Board, type Game, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Two bobs side by side in one wide channel of ice, and a whole team in each. Whoever wins two runs has won.
// As in the race the world runs past: `s` is how far a bob is, `u` how far from the middle of the channel.

export const LONG = 700;
/** From the middle to the top of the wall. */
export const HALF = 5.2;
export const WINS = 2;
/** Until here they push, and from JUMP on they can get in. */
export const PUSH = 27;
export const JUMP = 15;
/** Seconds between two steps in time, and how far off still counts. */
export const BEAT = 0.55;
export const CLOSE = 0.15;
const PACE = 20;
const REACH = 17;
/** What the ice, the bends and the crew do sideways. */
const FALL = 1.5;
const LEAN = 6;
const TOGETHER = 0.4;
const SPILL = 2.3;
/** Presses until one who was dragged along is in. */
const CLIMB = 5;
const LAST = 5;
const PAUSE = 4;

const ICE = { ...FLOOR, hx: 400, hz: 400 } as Block;

export type Mishap = 'runner' | 'snowmen';

export interface Racer extends Athlete {
  bob: Bob;
  seat: number;
  where: 'push' | 'in' | 'drag' | 'spill';
  lean: number;
  duck: boolean;
  /** Seconds since the last shove. */
  pushT: number;
  /** The last beat that was used up. */
  beat: number;
  climb: number;
  /** Where one is, seen from the seat, after falling out. */
  off: { x: number; z: number; vx: number; vz: number };
  roll: number;
  deeds: { beats: number; hits: number; leans: number };
}
export interface Bob {
  team: 0 | 1;
  crew: Racer[];
  s: number;
  v: number;
  u: number;
  vu: number;
  /** How far it leans over, -1 to 1. Beyond that it falls. */
  tip: number;
  lean: number;
  heading: number;
  /** Seconds until it stands again. */
  spill: number;
  boost: number;
  slick: number;
  safe: number;
  dizzy: number;
  /** Without one runner it pulls to this side. */
  runner: { side: number; left: number } | null;
  /** What a special does with it. */
  trick: { kind: string; t: number; long: number; n: number } | null;
  y: number;
  hauruck: number;
  home: { time: number; place: number } | null;
  wins: number;
}
export interface Feat {
  kind: 'strip' | 'pile' | 'snowman';
  s: number;
  u: number;
  w: number;
}

/** The middle of the channel. It begins and ends straight. */
export function middle(s: number) {
  const k = clamp((s - 45) / 70, 0, 1) * clamp((LONG - 10 - s) / 70, 0, 1);
  return k * k * (3 - 2 * k) * (10 * Math.sin(s / 40) + 4 * Math.sin(s / 21 + 1));
}
/** How high the wall is here. */
export const wall = (u: number) => 0.075 * u * u;
/** How sharp the bend is; to the right is more than nothing. */
export const bend = (s: number) => (middle(s + 3) - 2 * middle(s) + middle(s - 3)) / 9;
export function course(rng: () => number): Feat[] {
  const out: Feat[] = [];
  for (let s = 75; s < LONG - 45; s += 26 + rng() * 14) {
    // On the inside of a bend one needs to lean well.
    const u = clamp(Math.sign(bend(s)) * rng() * 2 + (rng() - 0.5) * 2.5, -2.6, 2.6);
    out.push(rng() < 0.62 ? { kind: 'strip', s, u, w: 1.2 } : { kind: 'pile', s, u, w: 1 });
  }
  return out;
}

export class Bobsleigh implements Game {
  players: Racer[];
  bobs: [Bob, Bob];
  feats: Feat[];
  phase: 'ready' | 'play' | 'break' | 'over' = 'ready';
  t = 0;
  time = 0;
  clock = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  run = 0;
  cam = 0;
  camV = 0;
  clouds: { s: number; u: number; left: number; by: Bob }[] = [];
  private when: { run: number; s: number };
  private homes = 0;
  private ended = 0;
  private beats = 0;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.feats = course(rng);
    this.bobs = [0, 1].map((team) => ({ team, crew: [], wins: 0 }) as unknown as Bob) as [Bob, Bob];
    this.players = who.map((w) => {
      const bob = this.bobs[w.team];
      const p: Racer = {
        ...athlete(w), ground: ICE, bob, seat: bob.crew.length, where: 'push', lean: 0, duck: false, pushT: 9, beat: -1, climb: 0, off: { x: 0, z: 0, vx: 0, vz: 0 }, roll: 0,
        deeds: { beats: 0, hits: 0, leans: 0 },
      };
      bob.crew.push(p);
      return p;
    });
    this.when = mishaps ? { run: Math.floor(rng() * 2), s: 150 + rng() * 300 } : { run: -1, s: 0 };
    this.line();
    this.flesh(0);
  }

  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.7) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  /** Where a bob is in the picture. */
  at(b: Bob) {
    return { x: middle(b.s) + b.u, y: b.y + wall(b.u), z: this.cam - b.s };
  }
  private go(phase: Bobsleigh['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  private line() {
    for (const b of this.bobs) {
      // Every run on the other side
      const side = (b.team ? 1 : -1) * (this.run % 2 ? -1 : 1);
      Object.assign(b, { s: 0, v: 0, u: side * 2, vu: 0, tip: 0, lean: 0, heading: -Math.PI / 2, spill: 0, boost: 0, slick: 0, safe: 0, dizzy: 0, runner: null, trick: null, y: 0, hauruck: 0, home: null });
      for (const p of b.crew) {
        Object.assign(p, { where: 'push', state: 'free', t: 0, act: null, lock: 0, lean: 0, duck: false, pushT: 9, beat: -1, climb: 0, off: { x: 0, z: 0, vx: 0, vz: 0 }, roll: 0, glide: 0 });
        p.body.fresh = true;
      }
    }
    Object.assign(this, { clock: 0, homes: 0, ended: 0, beats: 0, clouds: [], cam: -2, camV: 0 });
    this.feats = this.feats.filter((f) => f.kind !== 'snowman');
    this.place(0);
  }
  /** From first to last. */
  order() {
    return [...this.bobs].sort((a, b) => (a.home?.place ?? 9) - (b.home?.place ?? 9) || b.s - a.s);
  }
  rival(b: Bob) {
    return this.bobs[b.team ? 0 : 1];
  }
  /** Close enough to touch. */
  beside(b: Bob) {
    const o = this.rival(b);
    return !b.home && !o.home && b.spill <= 0 && o.spill <= 0 && o.safe <= 0 && b.y < 0.6 && o.y < 0.6 && Math.abs(o.s - b.s) < this.long(b) && Math.abs(o.u - b.u) < 2.9 ? o : null;
  }
  long(b: Bob) {
    return 1.5 + b.crew.length * 0.78;
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    if (this.phase === 'ready' && this.t >= COUNTDOWN) this.start();
    if (this.phase === 'break' && this.t >= PAUSE) {
      this.run++;
      this.line();
      this.start();
    }
    const on = this.phase === 'play';
    if (on) {
      this.clock += dt;
      this.nature(dt);
    }
    this.players.forEach((p, i) => this.member(p, on ? (inputs[i] ?? REST) : REST, dt));
    for (const b of this.bobs) this.drive(b, dt);
    if (on) {
      this.touch();
      if (this.homes) this.ended += dt;
      if (this.homes === 2 || this.ended > LAST) this.finish();
    }
    this.follow(dt);
    this.place(dt);
    this.flesh(dt);
  }
  private start() {
    this.go('play');
    this.shout('whistle', { x: 0, z: 0 }, this.run ? `${this.run + 1}. Lauf!` : 'Schieben!', 1.5, 2.6);
  }
  private follow(dt: number) {
    const s = this.bobs.map((b) => b.s);
    const lead = Math.max(...s);
    const target = Math.min(LONG + 6, lead - clamp((lead - Math.min(...s)) / 2, 0.5, 8));
    if (this.phase === 'ready') return void (this.cam = target);
    const was = this.cam;
    const v = target >= LONG + 6 ? 0 : (this.bobs.find((b) => b.s === lead)?.v ?? 0);
    this.cam = Math.min(LONG + 6, this.cam + v * dt + (target - this.cam) * (1 - Math.exp(-dt * 3)));
    this.camV = dt ? (this.cam - was) / dt : 0;
  }
  private finish() {
    const [w, l] = this.order() as [Bob, Bob];
    if (!l.home) l.home = { time: this.clock, place: 2 };
    if (!w.home) w.home = { time: this.clock, place: 1 };
    w.wins++;
    const done = w.wins >= WINS;
    this.go(done ? 'over' : 'break');
    this.shout(done ? 'final' : 'point', { x: 0, z: 0 }, `${w.team ? 'Blau' : 'Rot'} gewinnt den Lauf!`, 1.6, 4);
  }

  trouble(m: Mishap) {
    this.mishap = m;
    const [first] = this.order() as [Bob, Bob];
    if (m === 'runner') first.runner = { side: this.rng() < 0.5 ? -1 : 1, left: 7 };
    else {
      // All across, with one way through
      const s = first.s + 62;
      const gap = -3 + Math.floor(this.rng() * 4) * 2;
      for (const u of [-3, -1, 1, 3]) if (u !== gap) this.feats.push({ kind: 'snowman', s, u, w: 0.75 });
    }
    const p = this.at(first);
    this.shout('mishap', p, m === 'runner' ? 'Kufe verloren!' : 'Schneemänner auf der Bahn!', 1.5, 3);
  }
  private nature(dt: number) {
    const lead = Math.max(...this.bobs.map((b) => b.s));
    if (!this.mishap && this.run === this.when.run && lead > this.when.s && lead < LONG - 110) this.trouble(this.rng() < 0.5 ? 'runner' : 'snowmen');
    this.clouds = this.clouds.filter((c) => (c.left -= dt) > 0);
    // Hau – ruck!
    if (this.players.every((p) => p.where !== 'push')) return;
    const n = Math.floor(this.clock / BEAT);
    if (n > this.beats) {
      this.beats = n;
      this.shout('beat', { x: 0, z: 0 }, n % 2 ? 'Hau' : 'ruck!', 1, 3);
    }
  }

  // ---- One of the crew ----

  private fill(p: Racer, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.2);
  }
  private member(p: Racer, q: Input, dt: number) {
    const { bob: b } = p;
    p.lock = Math.max(0, p.lock - dt);
    p.pushT += dt;
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (this.phase !== 'play' || b.home) {
      p.lean *= Math.exp(-dt * 5);
      p.duck = false;
      return;
    }
    this.fill(p, dt * (0.022 + (this.order()[0] === b ? 0 : 0.008)));
    p.idle = q.mx || q.mz ? 0 : p.idle + dt;
    switch (p.where) {
      case 'push': {
        if (b.s > PUSH) {
          p.where = 'drag';
          p.climb = 0;
          this.shout('slip', p, 'Halt, wartet!', 1.1);
          return;
        }
        if (!q.main || p.lock) return;
        if (b.s >= JUMP) return this.climbIn(p);
        const n = Math.round(this.clock / BEAT);
        const off = Math.abs(this.clock - n * BEAT);
        if (off < CLOSE && p.beat !== n && n > 0) {
          p.beat = n;
          p.deeds.beats++;
          b.v += 2.1 / b.crew.length;
          p.act = { move: 'heave', t: 0, long: 0.3 };
          this.fill(p, 0.03);
          this.shout('heave', p, off < 0.07 ? 'Zack!' : '', 0.8);
        } else {
          // Out of step one stumbles, and misses the next one too.
          p.lock = 0.4;
          p.beat = Math.ceil(this.clock / BEAT);
          p.act = { move: 'trip', t: 0, long: 0.35 };
        }
        return;
      }
      case 'drag':
        p.climb += dt * 0.35;
        if (q.main) {
          p.climb++;
          this.shout('wriggle', p, '', 0.7, 0.8);
        }
        if (p.climb >= CLIMB || b.spill > 0) this.climbIn(p);
        return;
      case 'spill':
        if (q.main && b.spill > 0) {
          b.spill = Math.max(0.001, b.spill - 0.16 / Math.sqrt(b.crew.length));
          this.shout('wriggle', p, '', 0.7, 0.8);
        }
        return;
    }
    // Sitting in it
    let mx = q.mx * (b.dizzy > 0 ? -1 : 1);
    if (q.help && p.idle > HELP.after) mx = clamp(this.need(b), -HELP.pace, HELP.pace);
    p.lean += (mx * (p.duck ? 0.45 : 1) - p.lean) * (1 - Math.exp(-dt * 9));
    if (q.second) p.duck = true;
    if (q.secondUp) p.duck = false;
    const sharp = bend(b.s) * b.v * b.v;
    if (Math.abs(sharp) > 2.5 && p.lean * sharp > 0) {
      p.deeds.leans += dt;
      this.fill(p, dt * 0.05 * Math.abs(p.lean));
    }
    if (q.extra) this.extra(p);
    if (!q.main || p.lock) return;
    Object.assign(p, { lock: 0.5, pushT: 0, duck: false, chain: (this.rival(b).u > b.u ? 0 : 1), act: { move: 'shove', t: 0, long: 0.34 } });
    this.shout('swish', p, '', 0.6);
    this.strike(p);
  }
  /** Which way to lean now, from -1 to 1. */
  need(b: Bob, to = 0) {
    const s = b.s + b.v * 0.22;
    return clamp((bend(s) * b.v * b.v) / LEAN + (to - b.u) * 0.12 - b.vu * 0.1, -1, 1);
  }
  private climbIn(p: Racer) {
    const late = p.where === 'drag';
    p.where = 'in';
    p.lock = 0.4;
    this.shout('hop', p, late ? 'Endlich drin!' : 'Drin!', 0.9);
  }
  private strike(p: Racer) {
    const { bob: b } = p;
    const o = this.beside(b);
    const all = b.crew.filter((m) => m.where === 'in' && m.pushT < TOGETHER).length;
    if (o) {
      const side = Math.sign(o.u - b.u) || 1;
      const soft = 1 - 0.55 * (o.crew.filter((m) => m.duck).length / o.crew.length);
      p.deeds.hits++;
      this.fill(p, 0.06);
      const might = ((0.8 + 0.2 * p.char.power) * 0.5 * soft) / Math.sqrt(b.crew.length);
      o.tip += side * might;
      o.vu += side * might * 3;
      const at = this.at(o);
      this.shout('hit', { x: at.x - side * 0.6, y: at.y, z: p.z }, '', 0.9, 1.1);
      for (const m of o.crew) if (Math.abs(m.z - p.z) < 1) m.body.jolt(side, 0, 5);
    }
    // Everyone at once
    if (all < b.crew.length || b.hauruck > 0) return;
    b.hauruck = 2.2;
    const at = this.at(b);
    this.shout('hauruck', at, 'Hauruck!', 1.4, 2.2);
    for (const m of b.crew) this.fill(m, 0.06);
    if (o) {
      const side = Math.sign(o.u - b.u) || 1;
      o.vu += side * 4;
      o.tip += side * 0.4;
      b.vu -= side * 1;
      this.shout('wham', { x: (at.x + this.at(o).x) / 2, y: at.y, z: at.z }, '', 1.2, 0.8);
    } else b.boost = Math.max(b.boost, 0.8);
  }

  // ---- A bob ----

  private drive(b: Bob, dt: number) {
    for (const k of ['boost', 'slick', 'safe', 'dizzy', 'hauruck'] as const) b[k] = Math.max(0, b[k] - dt);
    if (b.runner && (b.runner.left -= dt) <= 0) b.runner = null;
    if (this.phase === 'ready') return;
    if (b.home || this.phase !== 'play') {
      const stop = LONG + 9 + (b.home?.place === 2 ? 0 : 3);
      b.v += (clamp((stop - b.s) * 1.5, 0, 16) - b.v) * (1 - Math.exp(-dt * 4));
      b.s += b.v * dt;
      b.vu = (Math.sign(b.u || 1) * 2 - b.u) * 2;
      b.u += b.vu * dt;
      b.tip *= Math.exp(-dt * 4);
      b.y *= Math.exp(-dt * 6);
      b.spill = 0;
      this.settle(b);
      return;
    }
    const was = b.s;
    if (b.crew.every((p) => p.where === 'push')) {
      // Only as fast as they run
      b.v += (4.6 - b.v) * (1 - Math.exp(-dt * 0.35));
      if (b.s < 0.1) b.v = Math.max(b.v, 2);
      b.s += b.v * dt;
      return;
    }
    if (b.trick) this.tricking(b, dt);
    const lead = Math.max(...this.bobs.map((o) => o.s));
    const kind = b.trick?.kind;
    if (b.spill > 0) {
      b.v += (PACE * 0.42 - b.v) * (1 - Math.exp(-dt * 1.4));
      b.vu += (-b.u * 1.5 - b.vu * 2) * dt;
      b.u += b.vu * dt;
      if ((b.spill -= dt) <= 0) {
        Object.assign(b, { spill: 0, tip: 0, safe: 1.6, boost: 0.7, vu: 0 });
        for (const p of b.crew) Object.assign(p, { where: 'in', state: 'free', lock: 0.3 });
        this.shout('rise', this.at(b), 'Weiter!', 1);
      }
    } else {
      const inside = b.crew.filter((p) => p.where === 'in');
      b.lean = inside.reduce((n, p) => n + p.lean, 0) / b.crew.length;
      const out = -bend(b.s) * b.v * b.v;
      const own = b.lean * LEAN * (b.slick > 0 ? 0.35 : 1);
      const steady = kind === 'tauchen' || kind === 'flatter';
      if (steady) {
        b.vu += (-b.u * 1.2 - b.vu * 3) * dt;
        b.tip *= Math.exp(-dt * 6);
      } else {
        b.vu += (out + own - FALL * b.u - b.vu * 1.3 + (b.runner?.side ?? 0) * 2.6) * dt;
        const want = (out + own) / 8.2 + (b.runner?.side ?? 0) * 0.22;
        b.tip += (want - b.tip) * (1 - Math.exp(-dt * 2.3));
      }
      b.u += b.vu * dt;
      const ducks = b.crew.filter((p) => p.duck && p.where === 'in').length / b.crew.length;
      const gap = lead - b.s;
      let want = PACE * (1 + clamp(gap / REACH, 0, 1) * 0.14) * (1 + ducks * 0.07) * (1 - Math.min(0.14, Math.abs(b.tip) * 0.1) - Math.max(0, Math.abs(b.u) - 2.6) * 0.045);
      want *= 1 - (b.crew.filter((p) => p.where === 'drag').length / b.crew.length) * 0.2;
      if (b.boost > 0) want += 5;
      if (b.runner) want *= 0.95;
      if (kind === 'sturm' || kind === 'rutschen') want = PACE * 1.36;
      if (kind === 'flatter' || kind === 'tauchen') want = PACE * 1.18;
      b.v += (want - b.v) * (1 - Math.exp(-dt * (want > b.v ? 0.9 : 1.1)));
      if (Math.abs(b.u) > HALF - 0.5) {
        const side = Math.sign(b.u);
        b.u = side * (HALF - 0.5);
        if (b.vu * side > 2) {
          this.shout('fence', this.at(b), '', 1, 0.8);
          b.tip += side * 0.22;
          b.v *= 0.95;
        }
        b.vu = -side * 1.2;
      }
      if (Math.abs(b.tip) > 1 && b.safe <= 0) this.spill(b);
    }
    b.s += b.v * dt;
    if (b.s < lead - REACH) {
      b.s = lead - REACH;
      b.v = Math.max(b.v, PACE * 0.9);
    }
    this.settle(b);
    this.over(b, was);
    if (b.s < LONG) return;
    b.home = { time: this.clock, place: ++this.homes };
    if (b.home.place === 1 && LONG - this.rival(b).s < 2.5) this.drama = 0.4;
    Object.assign(b, { trick: null, runner: null, spill: 0 });
    for (const p of b.crew) Object.assign(p, { where: 'in', state: 'free', act: null, glide: 0 });
    this.shout(b.home.place === 1 ? 'goal' : 'home', this.at(b), b.home.place === 1 ? 'Im Ziel!' : '', 1.6, 2.6);
  }
  private settle(b: Bob) {
    const slope = (middle(b.s + 1) - middle(b.s - 1)) / 2;
    const want = -Math.PI / 2 + Math.atan(slope + b.vu / Math.max(8, b.v));
    b.heading += (want - b.heading) * 0.25;
  }
  private spill(b: Bob) {
    const side = Math.sign(b.tip);
    Object.assign(b, { spill: SPILL, tip: side, trick: null, boost: 0, v: b.v * 0.75, y: 0 });
    for (const p of b.crew) {
      Object.assign(p, { where: 'spill', state: 'down', duck: false, act: null, glide: 0, roll: 0, off: { x: 0, z: 0, vx: side * (1 + this.rng() * 2.5), vz: (this.rng() - 0.3) * 3 } });
      p.body.shove(side * 3, 5, -2);
      this.fill(p, 0.14);
    }
    const o = this.rival(b);
    if (Math.abs(o.s - b.s) < 7) for (const p of o.crew) this.fill(p, 0.12);
    this.shout('crash', this.at(b), 'Umgekippt!', 1.5, 2);
  }
  /** Everything between here and where it was a moment ago. */
  private over(b: Bob, was: number) {
    if (b.y > 0.6) return;
    const under = b.trick?.kind === 'tauchen';
    for (const f of this.feats) {
      if (f.s > b.s || f.s <= was || Math.abs(b.u - f.u) > f.w + 0.55) continue;
      const at = this.at(b);
      if (f.kind === 'strip') {
        if (b.spill > 0) continue;
        b.boost = Math.max(b.boost, 1.1);
        for (const p of b.crew) this.fill(p, 0.04);
        this.shout('gate', at, '', 1, 0.6);
      } else if (!under && b.spill <= 0 && b.safe <= 0 && b.trick?.kind !== 'sturm') {
        const hard = f.kind === 'snowman';
        b.v *= hard ? 0.7 : 0.8;
        b.tip += (Math.sign(b.u - f.u) || 1) * (hard ? 0.6 : 0.3);
        this.shout('poof', at, hard ? 'Schneemann!' : '', hard ? 1.4 : 1, 0.8);
      }
    }
    for (const c of this.clouds) if (c.by !== b && Math.abs(c.s - b.s) < 2.4 && Math.abs(c.u - b.u) < 2.4) b.dizzy = Math.max(b.dizzy, 1.2);
  }
  /** The two of them against each other */
  private touch() {
    const [a, b] = this.bobs;
    if ([a, b].some((o) => o.home || o.spill > 0 || o.y > 0.8 || o.crew.every((p) => p.where === 'push'))) return;
    if (Math.abs(a.s - b.s) > this.long(a) - 0.6) return;
    const d = b.u - a.u;
    if (Math.abs(d) > 1.65) return;
    const side = Math.sign(d) || 1;
    const k = (1.65 - Math.abs(d)) / 2;
    a.u -= side * k;
    b.u += side * k;
    for (const [o, x, to] of [[a, b, side], [b, a, -side]] as const) if (o.trick?.kind === 'sturm' && x.safe <= 0) {
      x.tip += to * 1.3;
      x.vu += to * 5;
      this.shout('bump', this.at(x), 'Weggerammt!', 1.3);
    }
    const v = (a.vu - b.vu) * side;
    if (v <= 0) return;
    a.vu -= side * v * 0.75;
    b.vu += side * v * 0.75;
    if (v < 1.6) return;
    // Whoever comes faster tips the other one.
    const push = Math.min(0.4, v * 0.07);
    if (a.vu * side + v * 0.75 > -b.vu * side + v * 0.75) b.tip += side * push;
    else a.tip -= side * push;
    this.shout('boards', { x: (this.at(a).x + this.at(b).x) / 2, y: 0.4, z: this.at(a).z }, '', 1, 0.4);
  }

  // ---- The specials ----

  private extra(p: Racer) {
    const { bob: b } = p;
    if (p.charge < 1 || b.trick || b.spill > 0) return;
    const kind = p.char.special;
    const o = this.rival(b);
    if (['zunge', 'dusche', 'list'].includes(kind) && (o.spill > 0 || o.home || Math.abs(o.s - b.s) > 20)) return;
    if (kind === 'list' && o.s < b.s) return;
    p.charge = 0;
    p.duck = false;
    this.shout(kind === 'dusche' ? 'spray' : kind === 'pups' ? 'cloud' : 'trick', p, `${EXTRAS[p.who.char]!.name.bob}!`, 1.2, 1.5);
    const long = { zunge: 0.5, sturm: 2, list: 0.3, tauchen: 2.6, pups: 0.5, dusche: 0.8, flatter: 2, rutschen: 1.9 }[kind];
    b.trick = { kind, t: 0, long, n: 0 };
    // The body stays in the bob, whatever it does elsewhere.
    p.act = { move: ['zunge', 'dusche', 'pups', 'flatter'].includes(kind) ? kind : 'heave', t: 0, long };
  }
  private tricking(b: Bob, dt: number) {
    const u = b.trick!;
    u.t += dt;
    const o = this.rival(b);
    const at = (t: number) => u.t >= t && !u.n && !!(u.n = 1);
    if (u.kind === 'zunge' && at(0.15)) {
      o.v *= 0.72;
      b.boost = 1.8;
      this.shout('hit', this.at(o));
    }
    if (u.kind === 'list' && at(0.08)) {
      [b.s, o.s, b.u, o.u] = [o.s, b.s, o.u, b.u];
      for (const p of this.players) p.body.fresh = true;
      b.boost = 1;
      this.shout('puffcloud', this.at(b), 'Getauscht!', 1.2, 1);
      this.shout('puffcloud', this.at(o), '', 1, 1);
    }
    if (u.kind === 'pups' && at(0.15)) {
      b.boost = 1.8;
      for (const k of [2, 5, 8]) this.clouds.push({ s: b.s - k, u: b.u, left: 5, by: b });
    }
    if (u.kind === 'dusche' && at(0.2)) {
      o.slick = 1.8;
      o.tip += (Math.sign(o.u - b.u) || 1) * 0.5;
      o.vu += (Math.sign(o.u - b.u) || 1) * 3;
      this.shout('hit', this.at(o));
    }
    if (u.kind === 'flatter') b.y += ((u.t < u.long - 0.35 ? 1.9 : 0) - b.y) * (1 - Math.exp(-dt * 6));
    if (u.t < u.long) return;
    b.trick = null;
    if (u.kind !== 'flatter') return;
    b.y = 0;
    this.shout('land', this.at(b), '', 1.2, 0.2);
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 3;
  }
  get wild() {
    return this.phase === 'play' && Math.max(...this.bobs.map((b) => b.s)) > LONG - 170;
  }
  tag(p: Racer) {
    return { bars: [clamp(1 - Math.abs(p.bob.tip), 0, 1), p.charge], full: p.charge >= 1, turn: false };
  }
  cheers(p: Racer) {
    return (this.phase === 'break' || this.phase === 'over') && p.bob.home?.place === 1 && p.bob.v < 3;
  }
  says(p: Racer): Says {
    const { bob: b } = p;
    const out: Says = { main: 'Rempeln', second: 'Ducken', hint: '', loud: false, glow: false };
    if (this.phase === 'ready') return { ...out, main: 'Schieben', hint: 'Drück im Takt: Hau – ruck!' };
    if (b.home || this.phase !== 'play') return { ...out, hint: b.home?.place === 1 ? 'Gewonnen! Schneller als die anderen!' : 'Die anderen waren schneller.' };
    if (p.where === 'push') {
      if (b.s >= JUMP - 1) return { ...out, main: 'Reinspringen!', hint: 'Jetzt rein in den Bob!', loud: true, glow: true };
      const off = Math.abs(this.clock - Math.round(this.clock / BEAT) * BEAT);
      return { ...out, main: 'Schieben', hint: 'Im Takt: Hau – ruck!', glow: off < CLOSE };
    }
    if (p.where === 'drag') return { ...out, main: 'Reinklettern!', hint: 'Schnell drücken!', loud: true, glow: true };
    if (b.spill > 0) return { ...out, main: 'Aufrichten!', hint: 'Umgekippt! Alle schnell drücken!', loud: true, glow: true };
    if (b.dizzy > 0) return { ...out, hint: 'Puh, alles verkehrt herum!' };
    const glow = !!this.beside(b);
    const sharp = bend(b.s + b.v * 0.45) * b.v * b.v;
    if (Math.abs(sharp) > 2.2) return { ...out, glow, hint: sharp > 0 ? 'Nach rechts lehnen! ➡' : '⬅ Nach links lehnen!', loud: true };
    return { ...out, glow, hint: glow ? 'Rempelt sie um!' : 'Gerade: Ducken macht schneller. Alle zusammen: Hauruck!' };
  }
  board(): Board {
    const left = Math.max(0, Math.ceil((LONG - Math.max(...this.bobs.map((b) => b.s))) / 20) * 20);
    return { score: [this.bobs[0].wins, this.bobs[1].wins], clock: null, note: this.phase === 'ready' ? 'Wer zuerst zwei Läufe gewinnt!' : this.phase === 'play' ? `${this.run + 1}. Lauf · Noch ${left} m` : '' };
  }
  result() {
    const score: [number, number] = [this.bobs[0].wins, this.bobs[1].wins];
    const people = this.players.filter((p) => p.who.id > 0);
    const n = (p: Racer) => p.deeds.beats * 0.5 + p.deeds.hits * 0.6 + p.deeds.leans * 0.4;
    const best = [...(people.length ? people : this.players)].sort((a, b) => n(b) - n(a))[0];
    const did = best && many([best.deeds.beats, 'Hauruck', 'Haurucks'], [best.deeds.hits, 'Rempler', 'Remplern'], [Math.round(best.deeds.leans), 'Sekunde Kurvenlage', 'Sekunden Kurvenlage']);
    return { winner: (score[0] > score[1] ? 0 : 1) as 0 | 1, score, ranks: null, star: best && did ? { id: best.who.id, name: best.who.name, did } : null };
  }

  // ---- The bodies ----

  /** Puts everyone where the bob is. */
  private place(dt: number) {
    for (const b of this.bobs) {
      const at = this.at(b);
      const [c, s] = [Math.cos(b.heading), Math.sin(b.heading)];
      const roll = this.roll(b);
      for (const p of b.crew) {
        let fore = ((b.crew.length - 1) / 2 - p.seat) * 0.78;
        let side = 0;
        let y = at.y + 0.12;
        p.roll = roll;
        if (p.where === 'push') {
          side = p.seat % 2 ? 1.05 : -1.05;
          fore = -0.2 - Math.floor(p.seat / 2) * 1;
          y = wall(b.u + side);
          p.roll = 0;
          p.body.walk += b.v * dt * 2.1;
        } else if (p.where === 'drag') {
          fore = -this.long(b) / 2 - 0.5 - p.seat * 0.12;
          side = (p.seat % 2 ? 0.45 : -0.45);
          p.roll = 0;
        }
        const f = p.off;
        if (p.where === 'spill') {
          f.vx *= Math.exp(-dt * 0.8);
          f.vz *= Math.exp(-dt * 1.2);
          f.x += f.vx * dt;
          f.z += f.vz * dt;
        } else {
          const k = Math.exp(-dt * 9);
          f.x *= k;
          f.z *= k;
        }
        // Not out of the channel
        if (Math.abs(b.u + f.x) > HALF - 0.6) f.x = Math.sign(b.u + f.x) * (HALF - 0.6) - b.u;
        const x = at.x + c * fore - s * side + f.x;
        const z = at.z + s * fore + c * side + f.z;
        p.vx = dt ? (x - p.x) / dt : 0;
        p.vz = dt ? (z - p.z) / dt : 0;
        Object.assign(p, { x, z, y: p.where === 'spill' ? wall(b.u + f.x) : y, heading: b.home && b.v < 2 && this.cheers(p) ? Math.PI / 2 : b.heading });
      }
    }
  }
  /** How the whole bob is turned about its length. */
  roll(b: Bob) {
    return b.y > 0.3 ? b.tip * 0.4 : Math.atan(0.15 * b.u) * -1 + b.tip * 0.5;
  }
  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.where === 'spill';
      const floor = { ...ICE, top: wall(p.bob.u + p.off.x) } as Block;
      p.body.step(dt, p, { aim: sled(p, this.time, this.cheers(p), p.bob.v), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: lying || p.where === 'push' ? [floor] : null, grip: lying ? 1.5 : 5 });
    }
  }
}
