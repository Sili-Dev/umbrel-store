import type { Block } from '../wrestle/arenas.ts';
import { squat } from './moves.ts';
import { angle, athlete, COUNTDOWN, FLOOR, GRAVITY, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Sumo in fat suits, everyone at once. The ring gets smaller, and the last one in it wins the round.

export const ROUNDS = 4;
/** The ring is made of bands this wide; the outer one falls off again and again. */
export const BAND = 0.62;
export const LOW = 1.1;
/** Seconds until the first band falls, between two of them, and how long one is warned. */
export const FIRST = 9;
export const NEXT = 3.3;
export const WARN = 1.6;
const SMALL = 1.1;
/** Seconds until a belly bump is fully charged. */
export const LOAD = 0.8;
const TAP = 0.16;
/** Holding out this shortly before a bump throws the other one back. */
export const PARRY = 0.24;
const BRACE = 0.7;
const BODY = 1.24;
const DOWN = 1.9;
const PAUSE = 4;
const FAR = 1.6;

export type Mishap = 'soap' | 'tilt' | 'pillows';

export interface Rikishi extends Athlete {
  /** Out of the ring: falling, then sitting beside it. */
  where: 'ring' | 'fall' | 'mat';
  /** Balance, 0 to 1. At nothing one falls over. */
  steady: number;
  power: number | null;
  /** Rushing forward with the belly. */
  dash: { t: number; k: number; mx: number; mz: number } | null;
  /** Since when someone holds out, or null. */
  brace: number | null;
  /** Seconds without much control after a bump. */
  slide: number;
  roll: number;
  safe: number;
  dizzy: number;
  by: { who: Rikishi; left: number } | null;
  trick: { kind: string; t: number; long: number; mx: number; mz: number; n: number } | null;
  pillow: number;
  total: number;
  deeds: { outs: number; bumps: number; parries: number };
}
export interface Pillow {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  by: Rikishi | null;
}

export class Sumo implements Game {
  players: Rikishi[];
  phase: 'ready' | 'play' | 'break' | 'over' = 'ready';
  t = 0;
  time = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  round = 0;
  /** How large the ring is in the beginning, and how many bands are gone. */
  readonly size: number;
  gone = 0;
  /** Who is out in this round, the first one first. */
  out: Rikishi[] = [];
  winner: Rikishi | null = null;
  pillows: Pillow[] = [];
  soap: { x: number; z: number; r: number }[] = [];
  clouds: { x: number; z: number; left: number; by: Rikishi }[] = [];
  /** Which way the ring leans, and how much. */
  lean = { x: 0, z: 0 };
  together: boolean;
  private storm = 0;
  private when: number;
  private rng: () => number;
  private bodies: boolean;
  private ring: Block;
  private mat = { ...FLOOR, top: -LOW } as Block;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, together = false }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.together = together;
    this.size = 4.3 + who.length * 0.3;
    this.ring = { ...FLOOR, hx: this.size, hz: this.size, h: LOW, round: true } as Block;
    this.players = who.map((w) => ({
      ...athlete(w), where: 'ring', steady: 1, power: null, dash: null, brace: null, slide: 0, roll: 0, safe: 0, dizzy: 0, by: null, trick: null, pillow: 0, total: 0,
      deeds: { outs: 0, bumps: 0, parries: 0 },
    }));
    this.when = mishaps ? Math.floor(rng() * ROUNDS) * 100 + 5 + rng() * 6 : Infinity;
    this.line();
    this.flesh(0);
  }

  /** The edge of what is left of the ring. */
  get r() {
    return Math.max(SMALL, this.size - this.gone * BAND);
  }
  /** Seconds until the next band falls. */
  get left() {
    return this.phase === 'play' && this.r > SMALL ? FIRST + this.gone * NEXT - this.t : Infinity;
  }
  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.7) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Sumo['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  /** Everyone in a circle, looking at the middle; who stands where changes. */
  private line() {
    const from = this.rng() * 6.3;
    const place = this.players.map((_, i) => i).sort(() => this.rng() - 0.5);
    this.players.forEach((p, i) => {
      const a = from + (place[i]! / this.players.length) * Math.PI * 2;
      const r = this.size * 0.62;
      Object.assign(p, { x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, vx: 0, vy: 0, vz: 0, heading: a + Math.PI, where: 'ring', state: 'free', ground: FLOOR, air: 0, t: 0, act: null, lock: 0, steady: 1, power: null, dash: null, brace: null, slide: 0, roll: 0, safe: 0, dizzy: 0, by: null, trick: null, glide: 0, pillow: 1 });
      p.body.fresh = true;
    });
    Object.assign(this, { gone: 0, out: [], winner: null, pillows: [], soap: [], clouds: [], lean: { x: 0, z: 0 }, storm: 0 });
  }
  inside() {
    return this.players.filter((p) => p.where === 'ring');
  }
  /** People who play together spare each other. Computers do not. */
  ally(p: Rikishi, o: Rikishi) {
    return this.together && p.who.team === 0 && o.who.team === 0;
  }
  rivals(p: Rikishi) {
    return this.players.filter((o) => o !== p && o.where === 'ring' && !this.ally(p, o));
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    if (this.phase === 'ready' && this.t >= COUNTDOWN) this.start();
    if (this.phase === 'break' && this.t >= PAUSE) {
      this.round++;
      this.line();
      this.start();
    }
    if (this.phase === 'play') {
      if (this.left <= 0) {
        this.gone++;
        this.shout('rubble', { x: 0, z: this.r }, '', 1.3, 0);
      }
      this.nature(dt);
    }
    const on = this.phase === 'play';
    this.players.forEach((p, i) => this.move(p, on ? (inputs[i] ?? REST) : REST, dt));
    if (on) {
      this.bump();
      for (const p of this.inside()) if (Math.hypot(p.x, p.z) > this.r + 0.15 && p.trick?.kind !== 'flatter') this.drop(p);
      this.judge();
    }
    this.fly(dt);
    this.flesh(dt);
  }
  private start() {
    this.go('play');
    this.shout('gong', { x: 0, z: 0 }, 'Hakkeyoi!', 1.6, 2);
  }
  private judge() {
    // The one who is left cannot lose anymore. Friends do not push each other: they win together.
    const inside = this.inside();
    if (inside.length > 1 && !inside.every((p) => this.ally(p, inside[0]!))) return;
    const w = (this.winner = inside[0] ?? this.out.at(-1)!);
    this.out.forEach((p, i) => (p.total += p === w ? 0 : i));
    w.total += this.players.length;
    for (const p of inside) if (p !== w) p.total += this.players.length - 1;
    Object.assign(w, { power: null, dash: null, brace: null, trick: null, glide: 0, state: 'free' });
    this.drama = 0.5;
    const last = this.round === ROUNDS - 1;
    this.go(last ? 'over' : 'break');
    this.shout(last ? 'final' : 'point', w, `${w.who.name || 'Sieg'}!`, 1.7, 2.4);
  }

  trouble(m: Mishap) {
    this.mishap = m;
    this.storm = m === 'soap' ? 99 : 8;
    if (m === 'soap') this.soap = [0, 1, 2, 3].map((i) => {
      const a = i * 1.57 + this.rng();
      const r = this.size * (0.15 + this.rng() * 0.4);
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, r: 0.85 + this.rng() * 0.35 };
    });
    this.shout('mishap', { x: 0, z: 0 }, { soap: 'Vorsicht, Schmierseife!', tilt: 'Der Ring kippt!', pillows: 'Kissenregen!' }[m], 1.5, 3);
  }
  private nature(dt: number) {
    if (!this.mishap && this.round * 100 + this.t > this.when) this.trouble((['soap', 'tilt', 'pillows'] as const)[Math.floor(this.rng() * 3)]!);
    this.clouds = this.clouds.filter((c) => (c.left -= dt) > 0);
    const was = this.storm;
    this.storm = Math.max(0, was - dt);
    const tilt = this.mishap === 'tilt' && this.storm > 0 ? Math.min(1, this.storm, 8 - this.storm) : 0;
    const a = this.time * 0.9;
    this.lean = { x: Math.cos(a) * tilt, z: Math.sin(a) * tilt };
    if (this.mishap === 'pillows' && this.storm > 0 && Math.floor(was * 7) !== Math.floor(this.storm * 7)) {
      const b = this.rng() * 6.3;
      const [c, r] = [this.rng() * 6.3, Math.sqrt(this.rng()) * this.r];
      this.toss({ x: Math.cos(b) * (this.size + 4), y: 1, z: Math.sin(b) * (this.size + 4) }, { x: Math.cos(c) * r, z: Math.sin(c) * r }, null);
    }
  }

  // ---- One of them ----

  load(p: Rikishi) {
    return p.power === null || p.power < TAP ? 0 : Math.min(1, (p.power - TAP) / LOAD);
  }
  private wet(p: Rikishi) {
    return this.soap.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.r);
  }
  private move(p: Rikishi, q: Input, dt: number) {
    for (const k of ['lock', 'slide', 'safe', 'dizzy', 'pillow'] as const) p[k] = Math.max(0, p[k] - dt);
    if (p.by && (p.by.left -= dt) < 0) p.by = null;
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (this.phase === 'ready') return;
    if (p.where !== 'ring') return this.beside(p, q, dt);
    p.steady = Math.min(1, p.steady + dt * 0.09);
    if (this.phase === 'play') this.fill(p, dt * 0.024);
    const slip = this.wet(p);
    if (p.state === 'down') {
      const k = Math.exp(-dt * (slip ? 0.4 : 1.5));
      p.vx *= k;
      p.vz *= k;
      p.roll += (Math.hypot(p.vx, p.vz) / 0.62) * dt;
      if (q.main) {
        p.t -= 0.2;
        this.shout('wriggle', p, '', 0.7, 0.8);
      }
      if ((p.t -= dt) <= 0) {
        Object.assign(p, { state: 'free', steady: 0.65, safe: 0.7, roll: 0, lock: 0.15 });
        this.shout('rise', p, '', 0.8);
      }
    } else {
      const k = p.dizzy > 0 ? -1 : 1;
      let [mx, mz] = [q.mx * k, q.mz * k];
      p.idle = q.mx || q.mz ? 0 : p.idle + dt;
      const d = Math.hypot(p.x, p.z);
      // Without the stick the legs only walk away from the edge.
      if (q.help && p.idle > HELP.after && d > this.r * 0.5) [mx, mz] = [(-p.x / d) * HELP.pace, (-p.z / d) * HELP.pace];
      if (p.trick) this.tricking(p, mx, mz, dt);
      else if (this.phase === 'play') this.buttons(p, q, mx, mz, dt);
      if (p.state !== 'free') return;
      if (p.dash) {
        const { mx: x, mz: z, k: hard } = p.dash;
        const v = 5.4 + hard * 5.6;
        [p.vx, p.vz] = [x * v, z * v];
        if ((p.dash.t -= dt) <= 0) p.dash = null;
      } else {
        const still = p.brace !== null || p.slide > 0;
        const v = 3.7 * (0.75 + 0.25 * p.char.speed) * (still ? 0 : p.power !== null ? 0.42 : 1) * (p.trick?.kind === 'flatter' ? 1.3 : 1);
        const grip = (p.slide > 0 ? (p.brace !== null ? 5 : 2.4) : p.brace !== null ? 9 : 6) * (slip ? 0.16 : 1);
        const f = 1 - Math.exp(-dt * grip);
        p.vx += (mx * v - p.vx) * f;
        p.vz += (mz * v - p.vz) * f;
        if (mx || mz) turnTo(p, Math.atan2(mz, mx), dt * 9);
        else {
          const foe = this.nearest(p);
          if (foe) turnTo(p, Math.atan2(foe.z - p.z, foe.x - p.x), dt * 5);
        }
      }
      p.body.walk += Math.hypot(p.vx, p.vz) * dt * 2.6;
    }
    // Downhill
    const hold = p.brace !== null || p.trick?.kind === 'flatter' ? 0.15 : 1;
    p.vx += this.lean.x * 9 * hold * dt;
    p.vz += this.lean.z * 9 * hold * dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    for (const c of this.clouds) if (c.by !== p && !this.ally(c.by, p) && Math.hypot(c.x - p.x, c.z - p.z) < 1.7) p.dizzy = Math.max(p.dizzy, 0.8);
  }
  private buttons(p: Rikishi, q: Input, mx: number, mz: number, dt: number) {
    if (q.extra) this.extra(p);
    if (p.trick) return;
    if (p.brace !== null) {
      p.brace += dt;
      if (p.brace > BRACE || (q.secondUp && p.brace > 0.3)) Object.assign(p, { brace: null, lock: 0.35 });
      return;
    }
    if (q.second && !p.lock && !p.dash) {
      Object.assign(p, { brace: 0, power: null });
      this.shout('brace', p, '', 0.8);
      return;
    }
    if (q.main && p.power === null && !p.lock && !p.dash) p.power = 0;
    if (p.power === null) return;
    p.power += dt;
    if (!q.mainUp && p.power < 2.6) return;
    const k = this.load(p);
    p.power = null;
    // With the stick it goes there, otherwise straight ahead; close by it finds the other one.
    let a = Math.hypot(mx, mz) > 0.25 ? Math.atan2(mz, mx) : p.heading;
    const foe = this.nearest(p);
    if (foe && Math.hypot(foe.x - p.x, foe.z - p.z) < 3.4) {
      const to = Math.atan2(foe.z - p.z, foe.x - p.x);
      if (Math.abs(angle(a, to)) < 0.7) a += angle(a, to) * 0.75;
    }
    p.heading = a;
    p.dash = { t: 0.2 + k * 0.13, k, mx: Math.cos(a), mz: Math.sin(a) };
    Object.assign(p, { lock: 0.5 + k * 0.25, act: { move: 'belly', t: 0, long: 0.42 + k * 0.13 } });
    this.shout('swish', p, '', 0.8 + k * 0.6);
  }
  nearest(p: Rikishi) {
    const d = (o: Rikishi) => Math.hypot(o.x - p.x, o.z - p.z);
    return this.rivals(p).sort((a, b) => d(a) - d(b))[0] ?? null;
  }
  /** Can be pushed. */
  private solid(p: Rikishi) {
    return p.where === 'ring' && p.safe <= 0 && !['tauchen', 'flatter'].includes(p.trick?.kind ?? '');
  }

  /** Belly on belly. */
  private hit(p: Rikishi, o: Rikishi, k: number, sure = false): void {
    let [x, z] = [o.x - p.x, o.z - p.z];
    const d = Math.hypot(x, z) || 1;
    const own = p.dash ?? { mx: x / d, mz: z / d };
    [x, z] = [(x / d) * 0.6 + own.mx * 0.4, (z / d) * 0.6 + own.mz * 0.4];
    const l = Math.hypot(x, z) || 1;
    [x, z] = [x / l, z / l];
    const mid = { x: (p.x + o.x) / 2, z: (p.z + o.z) / 2 };
    p.dash = null;
    if (!sure && o.brace !== null && o.brace < PARRY) {
      // Thrown back by one's own weight.
      o.deeds.parries++;
      this.fill(o, 0.2);
      o.lock = 0;
      o.brace = null;
      this.shout('parry', mid, 'Abgeprallt!', 1.3);
      return this.push(p, o, -x, -z, 6.4 + k * 2.6, 0.34 + k * 0.2);
    }
    if (o.dash && !sure) {
      const other = o.dash.k;
      o.dash = null;
      if (Math.abs(other - k) < 0.3) {
        this.shout('clash', mid, 'Rumms!', 1.3);
        this.push(o, p, x, z, 4.6, 0.16);
        return this.push(p, o, -x, -z, 4.6, 0.16);
      }
      if (other > k) return this.hit(o, p, other, true);
    }
    const firm = !sure && o.brace !== null ? 0.32 : 1;
    p.vx *= 0.2;
    p.vz *= 0.2;
    p.deeds.bumps++;
    this.fill(p, 0.07 + k * 0.08);
    this.shout(firm < 1 ? 'guard' : k > 0.6 ? 'wham' : 'clash', mid, firm < 1 ? 'Gehalten!' : k >= 1 ? 'Volle Wampe!' : '', 0.9 + k * 0.5);
    this.push(o, p, x, z, (4 + k * 4.6) * firm, (0.18 + k * 0.4) * firm);
  }
  private push(o: Rikishi, by: Rikishi | null, x: number, z: number, v: number, n: number) {
    // The less balance is left, the further one flies.
    const might = (by ? 0.78 + 0.22 * by.char.power : 1) - (o.char.weight - 1) * 0.35;
    const go = v * might * (1 + (1 - o.steady) * 0.35);
    [o.vx, o.vz] = [x * go, z * go];
    Object.assign(o, { slide: 0.3 + v * 0.03, power: null, dash: null });
    if (by && !this.ally(by, o)) o.by = { who: by, left: 3 };
    o.body.jolt(x, z, 3 + v * 0.5);
    if (o.state === 'down') return;
    o.steady -= n * might;
    if (o.steady <= 0) this.fall(o);
  }
  private fall(o: Rikishi) {
    const l = Math.hypot(o.vx, o.vz);
    Object.assign(o, { state: 'down', t: DOWN, steady: 0, roll: 0.4, power: null, dash: null, brace: null, trick: null, act: null, glide: 0, y: 0 });
    if (l > 0.5) o.heading = Math.atan2(o.vz, o.vx);
    this.fill(o, 0.1);
    this.shout('topple', o, 'Umgekugelt!', 1.1);
  }
  private fill(p: Rikishi, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }
  /** Over the edge. */
  private drop(p: Rikishi) {
    const by = p.by?.who;
    if (by && by !== p) {
      by.deeds.outs++;
      by.total++;
      this.fill(by, 0.25);
    }
    this.out.push(p);
    const d = Math.hypot(p.x, p.z) || 1;
    const v = Math.max(3.4, Math.hypot(p.vx, p.vz) * 0.7);
    Object.assign(p, { where: 'fall', state: 'down', t: 1.1, vx: (p.x / d) * v, vz: (p.z / d) * v, vy: 3, ground: null, air: 0, power: null, dash: null, brace: null, trick: null, act: null, glide: 0, dizzy: 0, slide: 0 });
    this.shout('ringout', p, by && by !== p ? 'Raus!' : 'Hoppla!', 1.4, 2);
  }

  private bump() {
    const list = this.inside();
    for (const p of list) for (const o of list) {
      if (p === o || p.where !== 'ring' || o.where !== 'ring') continue;
      const [x, z] = [o.x - p.x, o.z - p.z];
      const d = Math.hypot(x, z) || 0.01;
      const wild = p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen';
      if (wild && d < 1.5 && this.solid(o) && !this.ally(p, o)) {
        o.safe = 0.5;
        this.hit(p, o, p.trick!.kind === 'sturm' ? 0.85 : 0.45, true);
        if (p.trick!.kind === 'rutschen' && o.state === 'free') this.fall(o);
        continue;
      }
      if (p.dash && d < BODY + 0.12 && this.solid(o) && !this.ally(p, o) && x * p.dash.mx + z * p.dash.mz > 0) {
        this.hit(p, o, p.dash.k);
        continue;
      }
      if (p.who.id > o.who.id || d >= BODY || p.y > 0.6 || o.y > 0.6 || [p, o].some((a) => a.trick?.kind === 'tauchen')) continue;
      // Bellies are soft: they push, and the heavier one pushes more.
      const [wp, wo] = [p, o].map((a) => a.char.weight * (a.brace !== null ? 3 : a.state === 'down' ? 0.6 : 1)) as [number, number];
      const deep = Math.min(BODY - d, 0.12);
      const [nx, nz] = [x / d, z / d];
      p.x -= nx * deep * (wo / (wp + wo));
      p.z -= nz * deep * (wo / (wp + wo));
      o.x += nx * deep * (wp / (wp + wo));
      o.z += nz * deep * (wp / (wp + wo));
      const v = (p.vx - o.vx) * nx + (p.vz - o.vz) * nz;
      if (v <= 0) continue;
      if (!this.ally(p, o)) {
        // Whoever comes rolling pushes too.
        if (!o.by) o.by = { who: p, left: 1 };
        if (!p.by) p.by = { who: o, left: 1 };
      }
      const j = (v * 1.1) / (1 / wp + 1 / wo);
      p.vx -= (nx * j) / wp;
      p.vz -= (nz * j) / wp;
      o.vx += (nx * j) / wo;
      o.vz += (nz * j) / wo;
    }
  }

  // ---- Out of the ring ----

  private beside(p: Rikishi, q: Input, dt: number) {
    if (p.where === 'fall') {
      // The hen can still save itself.
      if (q.extra && p.char.special === 'flatter' && p.charge >= 1 && this.phase === 'play' && p.air < 1) {
        this.out = this.out.filter((o) => o !== p);
        Object.assign(p, { where: 'ring', state: 'free', y: Math.max(0, p.y), by: null, steady: 0.7 });
        return this.extra(p);
      }
      p.air += dt;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      p.roll += dt * 9;
      const d = Math.hypot(p.x, p.z);
      if (d > this.size + FAR) p.vx = p.vz = 0;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.y > -LOW) return;
      if (p.vy < -2) {
        this.shout('land', { ...p, y: -LOW }, '', 1.2, 0.2);
      }
      p.vy = 0;
      p.y = -LOW;
      p.vx = p.vz = 0;
      if ((p.t -= dt) > 0) return;
      Object.assign(p, { where: 'mat', state: 'free', ground: this.mat, air: 0, roll: 0, vy: 0, pillow: 0.6 });
      return;
    }
    // They walk around the ring and throw cushions.
    const a = Math.atan2(p.z, p.x);
    const side = q.mx * -Math.sin(a) + q.mz * Math.cos(a);
    const d = Math.hypot(p.x, p.z);
    const want = this.size + FAR;
    const v = side * 3.4;
    const near = this.players.find((o) => o !== p && o.where === 'mat' && Math.hypot(o.x - p.x, o.z - p.z) < 1.2);
    const apart = near ? Math.sign(angle(Math.atan2(near.z, near.x), a) || 1) * 1.6 : 0;
    p.vx = -Math.sin(a) * (v + apart) + (Math.cos(a) * (want - d)) * 3;
    p.vz = Math.cos(a) * (v + apart) + (Math.sin(a) * (want - d)) * 3;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.body.walk += Math.hypot(p.vx, p.vz) * dt * 2.6;
    turnTo(p, a + Math.PI, dt * 8);
    if (!q.main || p.pillow > 0 || this.phase !== 'play') return;
    const foe = this.aimed(p);
    if (!foe) return;
    p.pillow = 1.9;
    p.act = { move: 'throw', t: 0, long: 0.35 };
    this.toss({ x: p.x, y: p.y + 1.7, z: p.z }, { x: foe.x + foe.vx * 0.35, z: foe.z + foe.vz * 0.35 }, p);
    this.shout('throw', p);
  }
  /** Whom a cushion would hit: whoever is closest. */
  private aimed(p: Rikishi) {
    return this.nearest(p);
  }
  private toss(from: { x: number; y: number; z: number }, to: { x: number; z: number }, by: Rikishi | null) {
    const t = 0.35 + Math.hypot(to.x - from.x, to.z - from.z) * 0.045;
    this.pillows.push({ ...from, vx: (to.x - from.x) / t, vy: (1 - from.y) / t + 7 * t, vz: (to.z - from.z) / t, by });
  }
  private fly(dt: number) {
    this.pillows = this.pillows.filter((b) => {
      b.vy -= 14 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      for (const p of this.players) {
        if (p === b.by || !this.solid(p) || (b.by && this.ally(b.by, p)) || Math.hypot(p.x - b.x, p.z - b.z) > 0.85 || b.y > 1.9) continue;
        const l = Math.hypot(b.vx, b.vz) || 1;
        const k = p.brace !== null ? 0.2 : 1;
        p.vx += (b.vx / l) * 4 * k;
        p.vz += (b.vz / l) * 4 * k;
        p.slide = Math.max(p.slide, 0.22 * k);
        p.body.jolt(b.vx / l, b.vz / l, 4);
        if (b.by) p.by = { who: b.by, left: 1.6 };
        if (p.state === 'free' && (p.steady -= 0.1 * k) <= 0) this.fall(p);
        this.shout('pillow', b, '', 1, 0);
        return false;
      }
      return b.y > (Math.hypot(b.x, b.z) < this.r ? 0.1 : -LOW);
    });
  }

  // ---- The specials ----

  private extra(p: Rikishi) {
    if (p.charge < 1) return;
    const kind = p.char.special;
    const foe = this.nearest(p);
    if (!foe && kind !== 'flatter') return;
    const a = foe ? Math.atan2(foe.z - p.z, foe.x - p.x) : p.heading;
    p.heading = a;
    Object.assign(p, { charge: 0, power: null, dash: null, brace: null, slide: 0 });
    this.shout(kind === 'dusche' ? 'spray' : kind === 'pups' ? 'cloud' : 'trick', p, `${EXTRAS[p.who.char]!.name.sumo}!`, 1.2, 1.9);
    const long = { zunge: 0.5, sturm: 0.75, list: 0.3, tauchen: 1.25, pups: 0.5, dusche: 0.9, flatter: 1.7, rutschen: 0.7 }[kind];
    p.trick = { kind, t: 0, long, mx: Math.cos(a), mz: Math.sin(a), n: 0 };
    p.act = { move: kind, t: 0, long };
  }
  private tricking(p: Rikishi, mx: number, mz: number, dt: number) {
    const u = p.trick!;
    u.t += dt;
    const at = (t: number) => u.t >= t && !u.n && !!(u.n = 1);
    const foe = this.nearest(p);
    const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) || 1 : 1;
    switch (u.kind) {
      case 'zunge':
        // Pulled past, and out on the other side.
        if (at(0.15) && foe && d < 7) {
          this.push(foe, p, (p.x - foe.x) / d, (p.z - foe.z) / d, 11, 0.4);
          p.safe = 0.5;
          this.shout('hit', foe);
        }
        break;
      case 'sturm':
      case 'rutschen':
        // It stops at the edge, as long as there is one.
        if (Math.hypot(p.x + u.mx * 0.9, p.z + u.mz * 0.9) > this.r) {
          p.vx = p.vz = 0;
          u.t = u.long;
        } else [p.vx, p.vz] = [u.mx * 9, u.mz * 9];
        break;
      case 'list':
        if (at(0.1)) {
          // With whoever stands best.
          const o = this.rivals(p).filter((x) => x.state === 'free').sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
          if (!o) break;
          [p.x, o.x, p.z, o.z] = [o.x, p.x, o.z, p.z];
          p.body.fresh = o.body.fresh = true;
          this.shout('puffcloud', p, '', 1, 0.8);
          this.shout('puffcloud', o, 'Getauscht!', 1.1, 1.2);
          const l = Math.hypot(o.x, o.z) || 1;
          this.push(o, p, o.x / l, o.z / l, 3.6, 0.2);
        }
        break;
      case 'tauchen':
        if (foe && u.t < 0.95) {
          p.vx = ((foe.x - p.x) / d) * Math.min(7, d * 9);
          p.vz = ((foe.z - p.z) / d) * Math.min(7, d * 9);
        }
        if (at(0.95)) {
          p.vx = p.vz = 0;
          this.shout('dig', p, '', 1.2, 0.3);
          const l = Math.hypot(p.x, p.z) || 1;
          for (const o of this.rivals(p)) if (Math.hypot(o.x - p.x, o.z - p.z) < 1.7 && o.safe <= 0) this.push(o, p, o.x / l, o.z / l, 8, 0.8);
        }
        break;
      case 'pups':
        if (at(0.2)) {
          this.clouds.push({ x: p.x, z: p.z, left: 5, by: p });
          for (const o of this.rivals(p)) {
            const far = Math.hypot(o.x - p.x, o.z - p.z) || 1;
            if (far < 3.2 && this.solid(o)) this.push(o, p, (o.x - p.x) / far, (o.z - p.z) / far, 6.5, 0.25);
          }
        }
        break;
      case 'dusche':
        if (u.t > 0.2) for (const o of this.rivals(p)) {
          const [x, z] = [o.x - p.x, o.z - p.z];
          const far = Math.hypot(x, z) || 1;
          if (far > 6 || !this.solid(o) || (x * u.mx + z * u.mz) / far < 0.8) continue;
          o.vx += u.mx * 26 * dt;
          o.vz += u.mz * 26 * dt;
          Object.assign(o, { slide: 0.15, power: null, dash: null, by: { who: p, left: 3 } });
          if (o.state === 'free' && (o.steady -= dt * 0.35) <= 0) this.fall(o);
        }
        break;
      case 'flatter':
        Object.assign(p, { glide: 1, ground: null, air: 1 });
        p.y += ((u.t < u.long - 0.25 ? 2.3 : 0) - p.y) * (1 - Math.exp(-dt * (u.t < u.long - 0.25 ? 6 : 14)));
        // Nobody flies away from the ring.
        if (Math.hypot(p.x, p.z) > this.r - 0.4) {
          p.x *= 1 - dt * 3;
          p.z *= 1 - dt * 3;
        }
    }
    if (u.t < u.long) return;
    p.trick = null;
    if (u.kind !== 'flatter') return;
    Object.assign(p, { glide: 0, y: 0, ground: FLOOR, air: 0 });
    this.shout('stomp', p, 'Plumps!', 1.3, 0.4);
    for (const o of this.rivals(p)) {
      const far = Math.hypot(o.x - p.x, o.z - p.z) || 1;
      if (far < 2.7 && this.solid(o)) this.push(o, p, (o.x - p.x) / far, (o.z - p.z) / far, 8, 0.45);
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 3;
  }
  get wild() {
    return this.phase === 'play' && this.inside().length <= 2;
  }
  tag(p: Rikishi) {
    return { bars: [p.where === 'ring' ? Math.max(0, p.steady) : 0, p.charge], full: p.charge >= 1, turn: (this.round > 0 || this.phase === 'over') && this.order()[0] === p };
  }
  cheers(p: Rikishi) {
    return (this.phase === 'break' || this.phase === 'over') && this.winner === p && p.state !== 'down';
  }
  order() {
    return [...this.players].sort((a, b) => b.total - a.total || b.deeds.outs - a.deeds.outs);
  }
  /** Someone is about to run into this one. */
  threat(p: Rikishi) {
    return this.rivals(p).find((o) => {
      const [x, z] = [p.x - o.x, p.z - o.z];
      const d = Math.hypot(x, z) || 1;
      if (o.dash) return d < 3.6 && (x * o.dash.mx + z * o.dash.mz) / d > 0.8;
      return this.load(o) > 0.5 && d < 3 && (x * Math.cos(o.heading) + z * Math.sin(o.heading)) / d > 0.85;
    }) ?? null;
  }
  says(p: Rikishi): Says {
    const out: Says = { main: 'Bauchstoß', second: 'Dagegenhalten', hint: '', loud: false, glow: false };
    if (this.phase === 'ready') return { ...out, hint: 'Halten holt Schwung. Schieb die anderen aus dem Ring!' };
    if (this.phase !== 'play') return { ...out, hint: this.winner === p ? 'Du bist als Letzter im Ring!' : `${this.winner?.who.name ?? ''} gewinnt die Runde.` };
    if (p.where === 'fall') return { ...out, hint: 'Raus!', loud: true };
    if (p.where === 'mat') return { ...out, main: 'Kissen werfen', hint: 'Wirf Kissen in den Ring!', glow: p.pillow <= 0 };
    if (p.state === 'down') return { ...out, main: 'Zappeln!', hint: 'Schnell drücken zum Aufstehen!', loud: true, glow: true };
    if (p.dizzy > 0) return { ...out, hint: 'Puh, alles verkehrt herum!' };
    if (this.threat(p)) return { ...out, hint: 'Halt dagegen!', loud: true };
    if (Math.hypot(p.x, p.z) > this.r - (this.left < WARN ? BAND : 0) - 0.7) return { ...out, hint: 'Vorsicht, der Rand!', loud: true };
    const k = this.load(p);
    if (k > 0) return { ...out, main: 'Loslassen!', hint: k >= 1 ? 'Volle Wampe! Loslassen!' : 'Du holst Schwung …', glow: k >= 1 };
    return { ...out, hint: `Noch ${this.inside().length} im Ring` };
  }
  board(): Board {
    const top = this.order().slice(0, 3).map((p, i) => `${i + 1}. ${p.who.name} ${p.total}`).join(' · ');
    const n = this.inside().length;
    return { score: null, clock: null, note: this.phase === 'ready' ? 'Wer zuletzt im Ring steht, gewinnt!' : this.phase === 'play' ? `Runde ${this.round + 1} von ${ROUNDS} · Noch ${n} im Ring` : top };
  }
  result() {
    const list = this.order();
    const people = list.filter((p) => p.who.id > 0);
    const n = (p: Rikishi) => p.deeds.outs * 3 + p.deeds.parries * 1.5 + p.deeds.bumps * 0.3;
    const best = [...(people.length ? people : list)].sort((a, b) => n(b) - n(a))[0];
    const star = best && n(best) > 0 ? { id: best.who.id, name: best.who.name, did: many([best.deeds.outs, 'Rauswurf', 'Rauswürfen'], [best.deeds.parries, 'Abpraller', 'Abprallern'], [best.deeds.bumps, 'Bauchstoß', 'Bauchstößen']) } : null;
    // As many of each team count as the smaller one has.
    const team = (t: 0 | 1) => list.filter((p) => p.who.team === t).map((p) => p.total);
    const [a, b] = [team(0), team(1)];
    const few = Math.min(a.length, b.length);
    const sum = (l: number[]) => l.slice(0, few).reduce((x, y) => x + y, 0);
    const score: [number, number] = [sum(a), sum(b)];
    const winner = score[0] === score[1] ? list[0]!.who.team : score[0] > score[1] ? 0 : 1;
    const ranks = people.map((p) => ({ id: p.who.id, place: 1 + people.filter((o) => o.total > p.total).length, points: p.total, text: p.total === 1 ? '1 Punkt' : `${p.total} Punkte` }));
    return { winner: this.together ? (winner as 0 | 1) : null, score, ranks: this.together ? null : ranks, star };
  }

  // ---- The bodies ----

  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    this.ring.hx = this.ring.hz = this.r;
    for (const p of this.players) {
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const under = p.trick?.kind === 'tauchen';
      p.body.step(dt, p, { aim: squat(p, this.time, this.cheers(p), this.load(p)), tone: p.body.tone, hold: 1, blocks: under ? null : [this.ring, this.mat], grip: p.state === 'down' ? 1 : 5 });
    }
  }
}
