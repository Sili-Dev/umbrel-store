import { aim, type Stance } from './moves.ts';
import { angle, athlete, clamp, COUNTDOWN, FLOOR, GRAVITY, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Boxing, one against one, in up to four rings at the same time. The rules lead, the bodies follow.

export const BOUTS = 3;
export const TIME = 45;
/** Half a ring, and from the middle of one ring to the next. */
export const RING = 3.1;
export const GAP: [number, number] = [9.4, 9.2];
/** From chest to chest: closer than this nobody gets; and where the legs go by themselves. */
const CLOSE = 1.12;
const NEAR = 1.55;
/** Seconds from raising the guard in which a blow is parried. */
export const PARRY = 0.24;
/** Between two counts of the referee. */
export const COUNT = 0.62;
const BELL = 3.6;

export type Punch = 'jab' | 'hook' | 'upper';
/** wind: seconds until it hits. rest: until the next one. tired: what it costs. */
export const PUNCHES: Record<Punch, { wind: number; rest: number; reach: number; hurt: number; tired: number; points: number }> = {
  jab: { wind: 0.16, rest: 0.18, reach: 1.95, hurt: 5, tired: 0.12, points: 1 },
  hook: { wind: 0.34, rest: 0.26, reach: 1.8, hurt: 9, tired: 0.18, points: 1 },
  upper: { wind: 0.46, rest: 0.36, reach: 1.7, hurt: 13, tired: 0.24, points: 2 },
};
/** Held longer than this a punch is charged, for so many seconds until it is full. */
export const PULL = 0.09;
export const LOAD = 0.85;
/** From here on it breaks a guard. */
export const FULL = 0.95;
/** Whoever is out of breath cannot punch until they have this much again. */
export const AGAIN = 0.4;
/** Seconds in which punches belong together. */
const TOGETHER = 2.4;
export const DOWN_POINTS = 5;
export const OUT_POINTS = 5;
export type Mishap = 'banana' | 'dark' | 'glove';

export interface Boxer extends Athlete {
  bout: Bout | null;
  foe: Boxer | null;
  /** Points of all bouts. */
  points: number;
  chin: number;
  /** Breath, 0 to 1. Punches cost some. */
  breath: number;
  /** How much the guard still takes, 0 to 1. */
  shield: number;
  guard: boolean;
  /** Seconds since the guard went up or down. */
  guardT: number;
  /** The guard went up again too soon to parry. */
  hasty: boolean;
  punch: { kind: Punch; t: number; wind: number; rest: number; hit: boolean; far: number; held: boolean; load: number } | null;
  /** Out of breath: no punches for a moment. */
  winded: boolean;
  /** The same punch so many times in a row, and what has hit lately. */
  same: { kind: Punch; n: number; at: number };
  run: { kind: Punch; at: number }[];
  /** Seconds of not being able to do anything. */
  stun: number;
  /** Seconds in which the next hit counts double. */
  counter: number;
  dodge: number;
  dodgeLock: number;
  /** Since when the stick is out. */
  out: number;
  /** Cannot be hit. */
  safe: number;
  /** The special that is going on. */
  trick: { kind: string; t: number; n: number } | null;
  confused: number;
  giant: number;
  /** While lying: counted so far, and how far it is up. */
  count: number;
  up: number;
  beat: number;
  slip: boolean;
  deeds: { hits: number; parries: number; downs: number; wins: number };
}
export interface Bout {
  x: number;
  z: number;
  pair: [Boxer, Boxer];
  points: [number, number];
  banana: { x: number; z: number } | null;
}

/** Everyone against everyone else in turn. `n` is even. */
export function pairs(n: number, round: number): [number, number][] {
  const turn = [0, ...Array.from({ length: n - 1 }, (_, i) => 1 + ((i + round) % (n - 1)))];
  return Array.from({ length: n / 2 }, (_, i) => [turn[i]!, turn[n - 1 - i]!]);
}

export class Boxing implements Game {
  players: Boxer[];
  bouts: Bout[] = [];
  round = 0;
  phase: 'ready' | 'box' | 'bell' | 'over' = 'ready';
  t = 0;
  time = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  dark = 0;
  together: boolean;
  private mishaps: boolean;
  private when = 0;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, together = false }: Options = {}) {
    this.mishaps = mishaps;
    this.rng = rng;
    this.bodies = bodies;
    this.together = together;
    this.players = who.map((w) => ({
      ...athlete(w), bout: null, foe: null, points: 0, chin: 100, breath: 1, shield: 1, guard: false, guardT: 9, hasty: false, punch: null, winded: false, same: { kind: 'jab', n: 0, at: -9 }, run: [], stun: 0, counter: 0, dodge: 0, dodgeLock: 0, out: 9, safe: 0, trick: null,
      confused: 0, giant: 0, count: 0, up: 0, beat: 0, slip: false, deeds: { hits: 0, parries: 0, downs: 0, wins: 0 },
    }));
    this.start();
    this.flesh(0);
  }

  /** Who meets whom. Together: every person has a computer, and a new one each time. */
  private meet(): [Boxer, Boxer][] {
    const all = this.players;
    if (this.together) {
      const [us, them] = [all.filter((p) => p.who.team === 0), all.filter((p) => p.who.team === 1)];
      return us.map((p, i) => [p, them[(i + this.round) % them.length]!]);
    }
    return pairs(all.length, this.round).map(([a, b]) => [all[a]!, all[b]!]);
  }
  private start() {
    const list = this.meet();
    const cols = list.length === 1 ? 1 : 2;
    const rows = Math.ceil(list.length / cols);
    for (const p of this.players) Object.assign(p, { bout: null, foe: null });
    this.bouts = list.map((pair, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? list.length - row * cols : cols;
      const bout: Bout = { x: ((i % cols) - (inRow - 1) / 2) * GAP[0], z: (row - (rows - 1) / 2) * GAP[1], pair, points: [0, 0], banana: null };
      pair.forEach((p, k) => {
        Object.assign(p, {
          bout, foe: pair[k ? 0 : 1], x: bout.x + (k ? 1.9 : -1.9), z: bout.z, y: 0, vx: 0, vy: 0, vz: 0, heading: k ? Math.PI : 0, ground: FLOOR, air: 0, state: 'free', act: null,
          chin: 100, breath: 1, shield: 1, guard: false, guardT: 9, punch: null, winded: false, same: { kind: 'jab', n: 0, at: -9 }, run: [], stun: 0, counter: 0, dodge: 0, safe: 0, trick: null, confused: 0, giant: 0, slip: false, armed: null, glide: 0, idle: 9,
        });
        p.body.fresh = true;
      });
      return bout;
    });
    this.mishap = null;
    this.dark = 0;
    this.when = this.mishaps ? 10 + this.rng() * 18 : Infinity;
    this.go('ready');
  }
  private go(phase: Boxing['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.7) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  get left() {
    return this.phase === 'box' ? Math.max(0, TIME - this.t) : this.phase === 'ready' ? TIME : 0;
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('box');
      this.shout('bell', { x: 0, z: 0 });
    }
    if (this.phase === 'box') {
      if (!this.mishap && this.t > this.when) this.trouble((['banana', 'dark', 'glove'] as const)[Math.floor(this.rng() * 3)]!);
      this.dark = Math.max(0, this.dark - dt);
    }
    this.players.forEach((p, i) => p.bout && this.move(p, this.phase === 'box' ? (inputs[i] ?? REST) : REST, dt));
    // Only when everyone has moved: nobody is ahead because they come first.
    if (this.phase === 'box') for (const p of this.players) {
      if (p.punch) this.punching(p, dt);
      if (p.trick) this.tricking(p, dt);
    }
    if (this.phase === 'box' && this.t >= TIME) this.ring();
    else if (this.phase === 'bell' && this.t >= BELL) {
      if (this.round < BOUTS - 1) {
        this.round++;
        this.start();
      } else this.go('over');
    }
    this.flesh(dt);
  }
  private ring() {
    for (const { pair, points } of this.bouts) {
      if (points[0] !== points[1]) pair[points[0] > points[1] ? 0 : 1].deeds.wins++;
      for (const p of pair) Object.assign(p, { punch: null, trick: null, guard: false, dodge: 0, confused: 0, stun: 0, giant: 0, act: null, ...(p.state === 'down' && { state: 'free' }) });
    }
    this.dark = 0;
    this.go('bell');
    this.shout('final', { x: 0, z: 0 });
  }

  trouble(m: Mishap) {
    this.mishap = m;
    if (m === 'dark') this.dark = 5;
    for (const b of this.bouts) {
      if (m === 'banana') b.banana = { x: b.x + (this.rng() - 0.5) * 2.4, z: b.z + (this.rng() - 0.5) * 2.4 };
      // Whoever is behind gets the big glove.
      if (m === 'glove') b.pair[b.points[0] === b.points[1] ? Math.floor(this.rng() * 2) : b.points[0] < b.points[1] ? 0 : 1]!.giant = 8;
    }
    this.shout('mishap', { x: 0, z: 0 }, { banana: 'Bananenschale!', dark: 'Licht aus!', glove: 'Riesenhandschuh!' }[m], 1.4, 3.6);
  }

  // ---- One boxer ----

  speed(p: Boxer) {
    return 3.5 * (0.7 + 0.3 * p.char.speed) * (p.guard ? 0.5 : 1) * (p.breath < 0.12 ? 0.75 : 1);
  }
  /** How far a punch is charged, 0 to 1. */
  load(p: Boxer) {
    return p.punch ? Math.min(1, p.punch.load / LOAD) : 0;
  }
  /** Can do something. */
  able(p: Boxer) {
    return this.phase === 'box' && p.state === 'free' && p.stun <= 0 && !p.trick;
  }

  private move(p: Boxer, q: Input, dt: number) {
    const foe = p.foe!;
    for (const k of ['stun', 'counter', 'dodge', 'dodgeLock', 'safe', 'confused', 'giant', 'lock'] as const) p[k] = Math.max(0, p[k] - dt);
    p.guardT += dt;
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    const calm = !p.punch && !p.guard;
    p.breath = Math.min(1, p.breath + dt * (calm ? 0.27 : p.punch?.held ? 0 : 0.07));
    if (p.winded && p.breath >= AGAIN) p.winded = false;
    p.shield = Math.min(1, p.shield + dt * (p.guard ? 0.05 : 0.3));
    if (p.state === 'free') p.chin = Math.min(100, p.chin + dt * 1.5);
    let [mx, mz] = [q.mx, q.mz];
    if (p.confused > 0) [mx, mz] = [-mx, -mz];

    if (p.state === 'down') this.lying(p, q, dt);
    else if (this.able(p)) {
      const pull = Math.hypot(mx, mz);
      p.out = pull < 0.4 ? 0 : p.out + dt;
      p.idle = pull > 0.15 ? 0 : p.idle + dt;
      const to = Math.atan2(foe.z - p.z, foe.x - p.x);
      const side = pull > 0.4 ? angle(to, Math.atan2(mz, mx)) : 0;
      if (q.second && !p.guard) {
        p.hasty = p.guardT < 0.4;
        // Only pretended to punch.
        if (p.punch?.held) Object.assign(p, { punch: null, act: null });
        Object.assign(p, { guard: true, guardT: 0 });
      }
      if (q.secondUp && p.guard) Object.assign(p, { guard: false, guardT: 0 });
      // A quick flick to the side or back.
      if (pull > 0.8 && p.out > 0 && p.out < 0.13 && !p.dodgeLock && Math.abs(side) > 0.9 && !p.punch && !q.main) {
        Object.assign(p, { dodge: 0.3, dodgeLock: 0.85, out: 1, breath: Math.max(0, p.breath - 0.05), vx: (mx / pull) * 7.5, vz: (mz / pull) * 7.5, act: { move: 'dodge', t: 0, long: 0.3 } });
        this.shout('dodge', p);
      }
      if (q.extra) this.extra(p);
      const kind = pull < 0.45 ? 'jab' : Math.abs(side) < 0.7 ? 'upper' : Math.abs(side) < 2.4 ? 'hook' : 'jab';
      if (q.main && !p.punch && !p.trick) this.throw(p, kind);
      if (q.mainUp && p.punch?.held) this.release(p, kind);
      if (p.dodge <= 0 && !p.trick) {
        // Without the stick it keeps the right distance by itself.
        if (q.help && p.idle > HELP.after) {
          const d = Math.hypot(foe.x - p.x, foe.z - p.z);
          const k = foe.state === 'down' ? clamp(d - 2.6, -1, 0) : Math.abs(d - NEAR) < 0.15 ? 0 : clamp((d - NEAR) * 1.5, -HELP.pace, HELP.pace);
          [mx, mz] = [Math.cos(to) * k, Math.sin(to) * k];
        }
        const v = this.speed(p) * (p.punch?.held ? 0.7 : p.punch ? 0.45 : 1);
        const k = 1 - Math.exp(-dt * 12);
        p.vx += (mx * v - p.vx) * k;
        p.vz += (mz * v - p.vz) * k;
      }
    } else if (!p.trick) {
      const k = Math.exp(-dt * 5);
      p.vx *= k;
      p.vz *= k;
      if (q.secondUp || !this.able(p)) p.guard = false;
    }
    // It always looks at the other one.
    if (p.state === 'free' && !(p.stun > 0 && p.slip)) turnTo(p, Math.atan2(foe.z - p.z, foe.x - p.x), dt * (p.stun > 0 ? 3 : 11));
    if (!p.ground) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      p.air += dt;
      if (p.y <= 0) Object.assign(p, { y: 0, vy: 0, air: 0, ground: FLOOR });
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    this.apart(p, foe);
    // The ropes give a little and throw back.
    const b = p.bout!;
    for (const [n, v, m] of [['x', 'vx', b.x], ['z', 'vz', b.z]] as const) {
      const d = p[n] - m;
      if (Math.abs(d) < RING - 0.45) continue;
      if (Math.abs(p[v]) > 4) this.shout('ropes', p);
      p[n] = m + Math.sign(d) * (RING - 0.45);
      if (p[v] * d > 0) p[v] *= -0.45;
    }
    if (b.banana && this.phase === 'box' && p.state === 'free' && p.ground && p.act?.move !== 'tauchen' && Math.hypot(p.x - b.banana.x, p.z - b.banana.z) < 0.5) {
      b.banana = null;
      this.topple(p, 1.1);
      this.shout('slip', p, 'Hoppla!', 1.3);
    }
  }
  private apart(p: Boxer, foe: Boxer) {
    if (foe.act?.move === 'tauchen' || p.act?.move === 'tauchen' || p.trick?.kind === 'rutschen') return;
    const [dx, dz] = [p.x - foe.x, p.z - foe.z];
    const d = Math.hypot(dx, dz);
    const min = foe.state === 'down' || p.state === 'down' ? 0.9 : CLOSE;
    if (d >= min) return;
    const k = (min - d) * 0.5;
    const [ux, uz] = d > 0.01 ? [dx / d, dz / d] : [1, 0];
    if (p.state === 'free') [p.x, p.z] = [p.x + ux * k, p.z + uz * k];
    if (foe.state === 'free') [foe.x, foe.z] = [foe.x - ux * k, foe.z - uz * k];
  }

  private throw(p: Boxer, kind: Punch) {
    const n = PUNCHES[kind];
    if (p.winded || p.breath < n.tired) {
      p.winded = true;
      if (p.lock <= 0) this.shout('puff', p, 'Puh …', 0.8);
      p.lock = Math.max(p.lock, 0.8);
      return;
    }
    Object.assign(p, { guard: false, chain: p.chain + 1 });
    p.punch = { kind, t: 0, wind: n.wind, rest: n.rest, hit: false, far: n.reach + (p.giant ? 0.45 : 0), held: true, load: 0 };
    this.swing(p);
  }
  private swing(p: Boxer) {
    const { kind, wind, rest } = p.punch!;
    p.act = { move: kind === 'jab' ? 'punch' : kind === 'hook' ? 'hook' : 'upper', t: kind === 'jab' ? -0.06 : 0, long: wind + rest };
  }
  /** The button is let go: a tap is quick, a charged punch flies as the stick says now. */
  private release(p: Boxer, kind: Punch) {
    const u = p.punch!;
    u.held = false;
    if (u.load > 0) {
      const n = PUNCHES[kind];
      const k = this.load(p);
      // Long enough to be seen coming, and to miss.
      Object.assign(u, { kind, t: 0, wind: Math.max(0.24, n.wind), rest: n.rest + k * 0.22, far: n.reach + k * 0.2 + (p.giant ? 0.45 : 0) });
      this.swing(p);
      const to = Math.atan2(p.foe!.z - p.z, p.foe!.x - p.x);
      p.vx += Math.cos(to) * k * 4;
      p.vz += Math.sin(to) * k * 4;
    }
    p.breath = Math.max(0, p.breath - PUNCHES[u.kind].tired);
    p.same = { kind: u.kind, n: p.same.kind === u.kind && this.time - p.same.at < TOGETHER ? p.same.n + 1 : 1, at: this.time };
    this.shout('swish', p, '', 1 + this.load(p) * 0.6);
  }
  private punching(p: Boxer, dt: number) {
    const u = p.punch!;
    u.t += dt;
    if (u.held && u.t >= PULL) {
      // The fist waits behind the head, for as long as there is breath.
      u.t = PULL;
      p.act = null;
      const was = this.load(p);
      u.load += dt;
      if (was < FULL && this.load(p) >= FULL) this.shout('loaded', p, '', 1, 1.9);
      if (u.load > LOAD * 1.3) p.breath = Math.max(0, p.breath - dt * 0.45);
      if (p.breath <= 0) {
        Object.assign(p, { punch: null, winded: true });
        this.shout('puff', p, 'Puh …', 0.8);
      }
      return;
    }
    if (u.held) return;
    if (!u.hit && u.t >= u.wind) {
      u.hit = true;
      const n = PUNCHES[u.kind];
      const k = this.load(p);
      // Always the same is easy to read.
      const stale = p.same.n > 2 && k < 0.5;
      const got = this.blow(p, n.hurt * (stale ? 0.4 : 1) * (1 + k * 1.5) * (0.7 + 0.3 * p.char.power) * (p.giant ? 1.5 : 1), stale ? 0 : n.points + (k >= FULL ? 2 : k >= 0.5 ? 1 : 0), u.far, u.kind === 'upper', u.kind, k);
      if (got === 'hit') this.link(p, u.kind, stale);
    }
    if (u.t >= u.wind + u.rest) p.punch = null;
  }

  /** Three different punches that hit, one after the other, are a combination. */
  private link(p: Boxer, kind: Punch, stale: boolean) {
    if (stale) return this.shout('stale', p.foe!, 'Durchschaut!', 0.8, 2.2);
    p.run = [...p.run.filter((r) => this.time - r.at < TOGETHER && r.kind !== kind), { kind, at: this.time }];
    if (p.run.length < 3) return;
    p.run = [];
    this.score(p, 3);
    this.fill(p, 0.2);
    p.breath = Math.min(1, p.breath + 0.3);
    if (p.foe!.state === 'free') p.foe!.stun = Math.max(p.foe!.stun, 0.5);
    this.shout('combo', p.foe!, 'Kombo!', 1.6, 2.4);
  }

  /** A blow arrives, or does not. Says what became of it. */
  private blow(p: Boxer, hurt: number, points: number, far: number, through: boolean, kind: string, load = 0): 'hit' | 'parry' | 'block' | 'miss' {
    const f = p.foe!;
    const [dx, dz] = [f.x - p.x, f.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const facing = Math.abs(angle(p.heading, Math.atan2(dz, dx))) < 0.8;
    if (d > far || !facing || f.state === 'down' || f.safe > 0 || f.act?.move === 'tauchen') return 'miss';
    if (f.dodge > 0) {
      f.counter = Math.max(f.counter, 0.9);
      this.fill(f, 0.14);
      this.shout('whiff', f, 'Ausgewichen!', 0.8);
      return 'miss';
    }
    if (f.guard && f.guardT < PARRY && !f.hasty) {
      Object.assign(p, { stun: 0.75, punch: null, trick: null, act: null, slip: false });
      Object.assign(f, { counter: 1.3, breath: Math.min(1, f.breath + 0.2) });
      f.deeds.parries++;
      this.fill(f, 0.3);
      this.shout('parry', f, 'Parade!', 1.3);
      return 'parry';
    }
    const [ux, uz] = [dx / d, dz / d];
    if (f.guard && !through) {
      f.shield -= load >= FULL ? 9 : hurt * 0.03;
      f.vx += ux * 2.5;
      f.vz += uz * 2.5;
      if (f.shield > 0) {
        this.shout('guard', f);
        return 'block';
      }
      Object.assign(f, { guard: false, shield: 0.35, stun: 1, slip: false, act: null, punch: null });
      this.shout('crack', f, 'Deckung weg!', 1.2);
      return 'block';
    }
    const double = p.counter > 0;
    p.counter = 0;
    const k = double ? 2 : 1;
    f.chin -= hurt * k;
    f.shield = Math.max(0.2, f.shield - 0.1);
    this.score(p, points * k);
    p.deeds.hits++;
    this.fill(p, 0.08 + (double ? 0.1 : 0));
    this.fill(f, 0.03);
    const hard = hurt * k;
    f.vx += ux * (1.5 + hard * 0.16);
    f.vz += uz * (1.5 + hard * 0.16);
    f.body.jolt(ux, uz, 3 + hard * 0.35);
    f.body.tone = Math.min(f.body.tone, 0.65);
    // A hit interrupts, unless the other fist is already on its way.
    // A straight punch only takes something from a charged one.
    const shaken = !!f.punch?.held && f.punch.load > 0.15 && kind === 'jab' && hard < 9;
    if (shaken) f.punch!.load = Math.max(0.05, f.punch!.load - 0.25);
    else if (f.punch && !f.punch.hit && f.punch.t < f.punch.wind * 0.6) {
      if (this.load(f) > 0.4) this.shout('crack', f, 'Unterbrochen!', 1, 2.3);
      Object.assign(f, { punch: null, act: null });
    }
    if (!shaken) f.stun = Math.max(f.stun, load >= FULL ? 0.6 : hard > 10 ? 0.3 : 0.1);
    f.slip = false;
    this.shout(hard > 10 ? 'wham' : 'hit', f, double ? 'Konter!' : load >= FULL ? 'Wumms!' : kind === 'upper' ? 'Kinnhaken!' : '', double || load >= FULL ? 1.5 : 1.1);
    if (f.chin <= 0) this.knock(p, f, ux, uz);
    return 'hit';
  }
  private fill(p: Boxer, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }
  private score(p: Boxer, n: number) {
    p.points += n;
    p.bout!.points[p.bout!.pair[0] === p ? 0 : 1] += n;
  }
  private knock(p: Boxer, f: Boxer, ux: number, uz: number) {
    this.score(p, DOWN_POINTS);
    p.deeds.downs++;
    Object.assign(f, { state: 'down', count: 0, up: 0, beat: 0, t: 99, slip: false, punch: null, trick: null, guard: false, act: null, vx: ux * 4.5, vz: uz * 4.5, stun: 0, giant: 0 });
    f.body.shove(ux * 3, 4, uz * 3);
    if (this.bouts.length === 1) this.drama = 0.5;
    this.shout('down', f, 'Zu Boden!', 1.6);
  }
  /** Down without a count. */
  private topple(p: Boxer, t: number) {
    Object.assign(p, { state: 'down', slip: true, t, count: 0, up: 0, punch: null, trick: null, guard: false, act: null, stun: 0 });
    p.body.shove(0, 3, 0);
  }

  /** The referee counts to eight. Whoever presses in time with the count is up sooner. */
  private lying(p: Boxer, q: Input, dt: number) {
    const k = Math.exp(-dt * 5);
    p.vx *= k;
    p.vz *= k;
    const rise = (chin: number) => Object.assign(p, { state: 'free', chin, breath: Math.max(p.breath, 0.7), shield: 1, safe: 1, stun: 0, out: 1 });
    if (p.slip) {
      if ((p.t -= dt) <= 0) {
        rise(p.chin);
        p.safe = 0.2;
        p.slip = false;
      }
      return;
    }
    p.beat += dt;
    if (q.main) {
      const off = Math.abs(p.beat / COUNT - Math.round(p.beat / COUNT)) * COUNT;
      p.up += off < 0.14 ? 0.34 : 0.1;
    }
    if (p.up >= 1 && p.count >= 2) {
      rise(60);
      this.shout('rise', p, 'Weiter!', 1);
      return;
    }
    const n = Math.floor(p.beat / COUNT);
    if (n <= p.count) return;
    p.count = n;
    if (n <= 8) this.shout('count', p, String(n), 1 + n * 0.06, 1.5);
    if (n < 9) return;
    this.score(p.foe!, OUT_POINTS);
    rise(60);
    this.shout('out', p, 'K. o.!', 1.8);
  }

  // ---- The specials ----

  private extra(p: Boxer) {
    const f = p.foe!;
    if (p.charge < 1 || f.state === 'down' || (p.punch && !p.punch.held)) return;
    p.punch = null;
    p.charge = 0;
    p.guard = false;
    const kind = p.char.special;
    p.trick = { kind, t: 0, n: 0 };
    const long = { zunge: 0.5, sturm: 0.6, list: 0.3, tauchen: 1.3, pups: 0.5, dusche: 0.7, flatter: 0.95, rutschen: 0.6 }[kind];
    p.act = { move: kind, t: 0, long: kind === 'tauchen' ? 1.05 : long };
    this.shout(kind === 'dusche' ? 'spray' : kind === 'pups' ? 'cloud' : 'trick', p, `${EXTRAS[p.who.char]!.name.boxen}!`, 1.2);
  }
  private tricking(p: Boxer, dt: number) {
    const k = p.trick!;
    const f = p.foe!;
    k.t += dt;
    const [dx, dz] = [f.x - p.x, f.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / d, dz / d];
    /** Once, as soon as this much time is over. */
    const at = (t: number) => k.t >= t && !k.n && !!(k.n = 1);
    const end = (t: number) => k.t >= t && (p.trick = null);
    const hold = () => ([p.vx, p.vz] = [0, 0]);
    switch (k.kind) {
      case 'zunge':
        hold();
        if (at(0.16) && f.state === 'free') {
          Object.assign(f, { x: p.x + ux * 1.35, z: p.z + uz * 1.35, vx: 0, vz: 0, guard: false, stun: 0.7, dodge: 0 });
          p.counter = 1.4;
          this.blow(p, 6, 1, 9, true, 'trick');
          p.counter = 1.4;
        }
        end(0.45);
        break;
      case 'sturm':
        [p.vx, p.vz] = [ux * 9.5, uz * 9.5];
        if (d < 1.5 && !k.n) {
          k.n = 1;
          f.dodge = 0;
          if (this.blow(p, 24, 2, 9, true, 'trick') === 'hit') [f.vx, f.vz] = [ux * 11, uz * 11];
          p.trick = null;
          p.act = null;
        } else end(0.6);
        break;
      case 'list':
        if (at(0.08)) {
          const [cx, cz] = [p.bout!.x, p.bout!.z];
          p.x = clamp(f.x + ux * 1.35, cx - RING + 0.5, cx + RING - 0.5);
          p.z = clamp(f.z + uz * 1.35, cz - RING + 0.5, cz + RING - 0.5);
          p.heading = Math.atan2(-uz, -ux);
          Object.assign(f, { guard: false, stun: 0.65, slip: true, punch: null });
          p.counter = 1.3;
          this.shout('puffcloud', p);
        }
        end(0.2);
        break;
      case 'tauchen':
        [p.vx, p.vz] = [ux * Math.min(7, d * 6), uz * Math.min(7, d * 6)];
        if (k.t > 1.05) {
          hold();
          if (at(1.05)) {
            Object.assign(p, { x: f.x - ux * 1.25, z: f.z - uz * 1.25, act: { move: 'uppercut', t: 0, long: 0.5 } });
            f.dodge = 0;
            this.blow(p, 22, 3, 2.2, true, 'upper');
            this.shout('dig', p);
          }
          end(1.4);
        }
        break;
      case 'pups':
        hold();
        if (at(0.25)) {
          f.confused = 5;
          this.blow(p, 8, 2, 4, true, 'trick');
        }
        end(0.5);
        break;
      case 'dusche':
        hold();
        if (d < 6) {
          f.vx += ux * dt * 32;
          f.vz += uz * dt * 32;
          Object.assign(f, { guard: false, breath: Math.max(0, f.breath - dt * 1.5), stun: 0.35, slip: false });
        }
        if (at(0.4)) this.blow(p, 12, 2, 6, true, 'trick');
        end(0.7);
        break;
      case 'flatter':
        [p.vx, p.vz] = [ux * clamp((d - 1.3) * 8, -4, 7), uz * clamp((d - 1.3) * 8, -4, 7)];
        if (k.t > 0.15 + k.n * 0.19 && k.n < 4) {
          k.n++;
          f.dodge = 0;
          this.blow(p, 5, 1, 2, false, 'trick');
        }
        end(0.95);
        break;
      case 'rutschen':
        if (!k.n) [p.vx, p.vz] = [ux * 9, uz * 9];
        if (d < 1 && at(0)) {
          this.blow(p, 16, 3, 9, true, 'trick');
          if ((f.state as string) !== 'down') this.topple(f, 0.8);
          p.counter = 2;
        }
        end(0.6);
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 0.3;
  }
  get wild() {
    return this.phase === 'box' && (this.left < 10 || (this.bouts.length < 3 && this.players.some((p) => p.state === 'down' && !p.slip)));
  }
  tag(p: Boxer) {
    return { bars: [Math.max(0, p.chin / 100), p.breath, p.charge], full: p.charge >= 1, turn: false };
  }
  cheers(p: Boxer) {
    const b = p.bout;
    if (!b || (this.phase !== 'bell' && this.phase !== 'over')) return false;
    return b.points[b.pair[0] === p ? 0 : 1] > b.points[b.pair[0] === p ? 1 : 0];
  }
  says(p: Boxer): Says {
    const out: Says = { main: 'Schlag', second: 'Deckung', hint: '', loud: false, glow: false };
    if (!p.bout) return { ...out, hint: 'Diesen Kampf schaust du zu.' };
    if (this.phase === 'ready') return { ...out, hint: `Kampf ${this.round + 1} von ${BOUTS}: gegen ${p.foe!.who.name}` };
    if (this.phase !== 'box') return { ...out, hint: this.cheers(p) ? 'Kampf gewonnen!' : '' };
    if (p.state === 'down' && !p.slip) return { ...out, main: `Aufstehen! ${Math.max(1, p.count)}`, hint: 'Drück im Takt der Zahlen!', loud: true, glow: true };
    if (p.punch?.held && p.punch.load > 0) return { ...out, main: 'Loslassen!', second: 'Antäuschen', hint: this.load(p) >= FULL ? 'Voll! Der bricht jede Deckung.' : 'Du holst aus …', loud: this.load(p) >= FULL, glow: this.load(p) >= FULL };
    if (p.counter > 0) return { ...out, hint: 'Jetzt kontern!', loud: true, glow: true };
    if (p.confused > 0) return { ...out, hint: 'Puh, alles verkehrt herum!' };
    if (p.winded) return { ...out, main: 'Luft holen …', hint: 'Außer Puste! Weich aus oder deck dich.' };
    if (p.same.n > 1 && this.time - p.same.at < TOGETHER) return { ...out, hint: 'Wechsle ab: seitlich, nach vorn oder ohne Stick.' };
    return out;
  }
  board(): Board {
    return { score: null, clock: Math.ceil(this.left), note: this.phase === 'bell' || this.phase === 'over' ? (this.round < BOUTS - 1 ? 'Gong!' : 'Schlussgong!') : `Kampf ${this.round + 1} von ${BOUTS}` };
  }
  result() {
    const people = this.players.filter((p) => p.who.id > 0);
    const sum = (t: 0 | 1) => this.players.filter((p) => p.who.team === t).reduce((n, p) => n + p.points, 0);
    const score: [number, number] = [sum(0), sum(1)];
    const shine = (p: Boxer) => p.deeds.parries * 3 + p.deeds.downs * 4 + p.deeds.hits * 0.1;
    const best = [...(people.length ? people : this.players)].sort((a, b) => shine(b) - shine(a))[0];
    const star = best && shine(best) > 0 ? { id: best.who.id, name: best.who.name, did: many([best.deeds.downs, 'Niederschlag', 'Niederschlägen'], [best.deeds.parries, 'Parade', 'Paraden'], [best.deeds.hits, 'Treffer', 'Treffern']) } : null;
    const ranks = people.map((p) => ({ id: p.who.id, points: p.points, place: 1 + people.filter((o) => o.points > p.points).length })).sort((a, b) => a.place - b.place);
    return { winner: this.together ? ((score[0] >= score[1] ? 0 : 1) as 0 | 1) : null, score, ranks: this.together ? null : ranks, star };
  }

  // ---- The bodies ----

  private stance(p: Boxer): Stance {
    return p.stun > 0.25 ? 'dizzy' : p.guard ? 'guard' : p.punch?.held && p.punch.load > 0 ? 'load' : 'fists';
  }
  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      if (!p.bout) continue;
      p.body.walk += Math.min(Math.hypot(p.vx, p.vz), 5) * dt * 2.6;
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      p.body.step(dt, p, { aim: aim(p, this.time, this.cheers(p), false, this.stance(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [FLOOR], grip: 5 });
    }
  }
}
