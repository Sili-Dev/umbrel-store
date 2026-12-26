import type { Block } from '../wrestle/arenas.ts';
import { plunge } from './moves.ts';
import { athlete, clamp, COUNTDOWN, FLOOR, HELP, many, REST, type Athlete, type Board, type Game, type Input, type Options, type Result, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Diving: everyone at once, each from a board of their own. Three rounds, higher every time.
// The surface of the water is at 0.

export const ROUNDS = 3;
/** How high the boards are, and what the sign says. */
export const HIGH = [6, 9.5, 13];
export const METRES = ['5', '7,5', '10'];
/** From one board to the next. */
export const LANE = 2.3;
/** The higher boards stick out further, so nobody hits a lower one. */
export const tip = (round: number) => round * 0.8;
/** Seconds on the board until the jump, and from one count to the next. */
export const JUMP = 6;
export const BEAT = 0.75;
/** Who has not jumped by then falls off. */
const LATE = 0.45;
/** Falling slowly leaves time for tricks. */
const PULL = 8;
/** Turning when small, and when stretched. */
const FAST = 8.6;
const CALM = 1.3;
/** The hands touch the water at this height of the feet. */
const TOUCH = 0.5;
/** Seconds for one twist. */
export const TWIST = 0.5;
/** How long one sees: the pool after the last one is in, a replay, the marks. */
const [SETTLE, MARKS] = [1.2, 3.8];
const SLOW = 0.5;

export type Mishap = 'gulls' | 'ring' | 'bananas';
export interface Leap {
  points: number;
  marks: number[];
  /** How hard it was; the marks count so many times. */
  hard: number;
  /** Half turns, and twists. */
  half: number;
  twists: number;
  back: boolean;
  how: 'fine' | 'flop' | 'bomb';
  name: string;
}
interface Frame {
  x: number;
  y: number;
  z: number;
  heading: number;
  body: Float64Array;
}
export interface Diver extends Athlete {
  lane: number;
  place: 'board' | 'air' | 'water';
  /** Falling to the side, -1 to 1. On the board one is off at the end of it, in the air one gets in crooked. */
  tilt: number;
  /** What a shove still adds to it. */
  push: number;
  since: number;
  /** The button is held: small, and turning fast. */
  small: boolean;
  tuck: number;
  /** 1 forwards, -1 backwards. */
  way: 1 | -1;
  /** How far it has turned, and how fast. */
  turn: number;
  spin: number;
  /** How well it jumped, 0 to 2. */
  start: number;
  twist: number;
  twists: number;
  wanted: number;
  trick: { kind: string; t: number; long: number } | null;
  /** Of the specials: a dive that cannot fail, and a jury that sees double. */
  sure: boolean;
  fooled: boolean;
  /** Something sits or lies on the board. */
  pest: boolean;
  wet: number;
  leaps: Leap[];
  total: number;
  deeds: { shoves: number; twists: number };
  tape: Frame[];
  /** The frame in which it touched the water. */
  touch: number;
}

export class Diving implements Game {
  players: Diver[];
  phase: 'ready' | 'board' | 'fly' | 'replay' | 'marks' | 'over' = 'ready';
  t = 0;
  time = 0;
  round = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  together: boolean;
  /** How far the boards are bent, up or down. */
  bend = 0;
  /** What is shown once more, slowly. */
  reel: { p: Diver; at: number; kind: 'best' | 'worst'; splash: boolean } | null = null;
  private reels: { p: Diver; kind: 'best' | 'worst' }[] = [];
  /** A rubber ring on the water. */
  ring: { x: number; v: number } | null = null;
  private plank: Block;
  private when: number;
  private count = 0;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, together = false }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.together = together;
    this.plank = { ...FLOOR, top: HIGH[0]! } as Block;
    const lanes = who.map((_, i) => i).sort(() => rng() - 0.5);
    this.players = who.map((w, i) => ({
      ...athlete(w), lane: lanes[i]!, charge: 0.3, place: 'board', tilt: 0, push: 0, since: 9, small: false, tuck: 0, way: 1, turn: 0, spin: 0, start: 0, twist: 0, twists: 0, wanted: 0, trick: null, sure: false, fooled: false, pest: false, wet: 0, leaps: [], total: 0,
      deeds: { shoves: 0, twists: 0 }, tape: [], touch: 0,
    }));
    this.when = mishaps ? 1 + Math.floor(rng() * 2) : Infinity;
    this.climb();
    this.flesh(0);
  }

  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 2) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Diving['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  get high() {
    return HIGH[this.round]!;
  }
  /** Where this one stands, from left to right. */
  x(p: Diver) {
    return (p.lane - (this.players.length - 1) / 2) * LANE;
  }
  private climb() {
    this.plank.top = this.high;
    this.bend = 0;
    this.count = 0;
    for (const p of this.players) {
      Object.assign(p, { place: 'board', x: this.x(p), y: this.high, z: tip(this.round) - 0.35, vx: 0, vy: 0, vz: 0, heading: Math.PI / 2, ground: this.plank, air: 0, state: 'free', act: null, lock: 0, tilt: 0, push: 0, since: 9, small: false, tuck: 0, way: 1, turn: 0, spin: 0, start: 0, twist: 0, twists: 0, wanted: 0, trick: null, sure: false, fooled: false, pest: false, wet: 0, glide: 0, tape: [], touch: 0 });
      p.body.fresh = true;
    }
  }
  /** Seconds until this one touches the water. */
  left(p: Diver) {
    return (p.vy + Math.sqrt(Math.max(0, p.vy ** 2 + 2 * PULL * (p.y - TOUCH)))) / PULL;
  }
  /** How crooked it would get in when stretched from now on, 0 is upright. */
  crooked(p: Diver, left = this.left(p)) {
    const calm = left > 0 ? Math.max(0, p.spin - CALM) / 9 + CALM * left : 0;
    return Math.abs(p.turn + calm - Math.round((p.turn + calm) / Math.PI) * Math.PI);
  }
  /** From first to last. */
  order() {
    return [...this.players].sort((a, b) => b.total - a.total || a.who.id - b.who.id);
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('board');
      this.shout('whistle', { x: 0, y: this.high, z: 0 });
    }
    if (this.phase === 'board') this.bounce();
    if (this.phase === 'replay') this.rewind(dt);
    else this.players.forEach((p, i) => this.move(p, this.phase === 'board' || this.phase === 'fly' ? (inputs[i] ?? REST) : REST, dt));
    if (this.ring) {
      this.ring.x += this.ring.v * dt;
      if (Math.abs(this.ring.x) > (this.players.length * LANE) / 2) this.ring.v = -Math.sign(this.ring.x) * Math.abs(this.ring.v);
    }
    if (this.phase === 'fly' && this.players.every((p) => p.place === 'water' && p.wet > SETTLE)) this.pick();
    if (this.phase === 'marks' && this.t > MARKS) this.next();
    this.flesh(dt);
  }
  /** The board swings in time: three, two, one. */
  private bounce() {
    const to = this.t - JUMP;
    const k = clamp((to + BEAT * 3.5) / BEAT, 0, 1);
    this.bend = this.t > JUMP + 0.1 ? this.bend * 0.94 : -Math.cos((to / BEAT) * Math.PI * 2) * 0.16 * k;
    this.plank.top = this.high + this.bend;
    const n = Math.floor((to + 1e-6) / BEAT) + 4;
    if (n > this.count && n > 0 && n <= 4) {
      this.count = n;
      const at = { x: 0, y: this.high, z: tip(this.round) };
      if (n < 4) this.shout('beat', at, String(4 - n), 1.7, 3.4);
      else this.shout('hopp', at, 'Hopp!', 2.2, 3.4);
    }
    if (this.t > 0.6 && this.round >= this.when && !this.mishap) this.trouble((['gulls', 'ring', 'bananas'] as const)[Math.floor(this.rng() * 3)]!);
    if (to > LATE) this.go('fly');
  }
  trouble(m: Mishap) {
    this.mishap = m;
    if (m === 'ring') this.ring = { x: (this.rng() - 0.5) * this.players.length * LANE * 0.8, v: 0.7 };
    else for (const p of this.players) if (p.place === 'board') p.pest = true;
    this.shout('mishap', { x: 0, y: this.high, z: 0 }, { gulls: 'Möwen! Schubs sie weg!', ring: 'Ein Gummiring! Spring mitten rein!', bananas: 'Bananenschalen! Schubs sie weg!' }[m], 1.5, 3.2);
  }

  // ---- One diver ----

  private move(p: Diver, q: Input, dt: number) {
    p.lock = Math.max(0, p.lock - dt);
    p.since += dt;
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    p.idle = q.mx || q.mz ? 0 : p.idle + dt;
    if (p.place === 'water') return this.swim(p, dt);
    if (p.place === 'air') return this.fall(p, q, dt);
    p.y = this.plank.top;
    if (this.phase !== 'board') return;
    this.balance(p, q, dt);
    if (q.extra) this.extra(p);
    if (q.second) this.shove(p, q.mx);
    const to = this.t - JUMP;
    if (Math.abs(p.tilt) >= 1) {
      this.shout('topple', p, 'Runtergeschubst!', 1.2);
      return this.jump(p, q, -1);
    }
    // Before that it is still the count.
    if (q.main && to > -BEAT / 2) return this.jump(p, q, Math.abs(to - 0.03) < 0.1 ? 2 : Math.abs(to - 0.03) < 0.21 ? 1 : 0);
    if (to >= LATE - dt) {
      this.shout('stale', p, 'Verschlafen!', 0.9);
      this.jump(p, q, -1);
    }
  }
  private balance(p: Diver, q: Input, dt: number) {
    const shove = p.push * (1 - Math.exp(-dt * 7));
    p.push -= shove;
    let drift = p.tilt * 0.55 + q.mx * 1.9;
    // Alone it finds its balance, but only slowly.
    if (q.help && p.idle > HELP.after) drift = -p.tilt * 0.6;
    if (Math.abs(p.tilt) < 0.12 && !q.mx) drift = -p.tilt * 2;
    if (p.pest && this.mishap === 'gulls') drift += Math.sin(this.time * 2.1 + p.lane * 2) * 0.8;
    p.tilt = clamp(p.tilt + shove + drift * dt, -1, 1);
    if (Math.abs(p.tilt) > 0.92 && !p.push && Math.abs(shove) < 0.01) p.tilt = Math.sign(p.tilt) * Math.min(Math.abs(p.tilt), 0.92);
  }
  private foes(p: Diver) {
    return this.players.filter((o) => o !== p && !(this.together && o.who.team === p.who.team));
  }
  /** Who stands next to this one, on the side the stick points to. */
  near(p: Diver, mx = 0) {
    const list = this.foes(p).filter((o) => o.place === 'board' && Math.abs(o.lane - p.lane) === 1 && (Math.abs(mx) < 0.3 || (o.lane - p.lane) * mx > 0));
    return list.sort((a, b) => Math.abs(b.tilt) - Math.abs(a.tilt))[0] ?? null;
  }
  private shove(p: Diver, mx: number) {
    if (p.lock || this.t > JUMP - 0.3) return;
    if (p.pest) {
      p.pest = false;
      p.lock = 0.3;
      this.shout(this.mishap === 'gulls' ? 'gull' : 'swish', p, 'Weg da!', 0.9, 0.6);
      return;
    }
    const o = this.near(p, mx);
    const side = o ? Math.sign(o.lane - p.lane) : Math.sign(mx) || 1;
    Object.assign(p, { lock: 1.1, since: 0, chain: side < 0 ? 0 : 1, act: { move: 'shove', t: 0, long: 0.34 } });
    this.shout('swish', p);
    // Pushing at nothing makes one stumble.
    if (!o) return void (p.push += side * 0.35);
    if (o.since < 0.25) {
      p.push -= side * 0.4;
      o.push += side * 0.4;
      return this.shout('guard', { x: (p.x + o.x) / 2, y: p.y, z: p.z }, 'Dagegen!', 1);
    }
    p.push += side * 0.12;
    o.push += side * 0.6 * (1.15 - (o.char.weight - 1) * 0.3);
    o.body.jolt(side, 0, 4);
    p.deeds.shoves++;
    this.fill(p, 0.08);
    this.shout('hit', o, '', 1, 1.4);
  }
  private jump(p: Diver, q: Input, grade: number) {
    if (p.pest && this.mishap === 'bananas') {
      grade = -1;
      p.tilt += p.tilt < 0 ? -0.5 : 0.5;
      this.shout('slip', p, 'Ausgerutscht!', 1.1);
    }
    p.pest = false;
    Object.assign(p, { place: 'air', ground: null, air: 0, start: Math.max(0, grade), vy: [2.6, 3.6, 4.6, 5.4][grade + 1], vz: 1.7, vx: p.tilt * 0.35, tilt: p.tilt * 0.8, push: 0, way: q.mz > 0.35 ? -1 : 1, spin: CALM, turn: 0, small: q.main && !q.mainUp, act: null });
    this.shout('jump', p, ['', '', 'Gut!', 'Perfekt!'][grade + 1], 0.8 + Math.max(0, grade) * 0.2, 2.2);
  }

  private fall(p: Diver, q: Input, dt: number) {
    if (q.main) p.small = true;
    if (q.mainUp) p.small = false;
    // Which way round is only open at the very beginning.
    if (p.turn < 0.35 && Math.abs(q.mz) > 0.35) p.way = q.mz > 0 ? -1 : 1;
    if (q.extra) this.extra(p);
    if (q.second && p.wanted < 4) p.wanted++;
    if (p.trick) this.tricking(p, dt);
    if (!p.twist && p.wanted) {
      p.wanted--;
      p.twist = 0.001;
      this.shout('twist', p);
    }
    if (p.twist && (p.twist += (dt / TWIST) * (p.trick?.kind === 'rutschen' ? 2.6 : 1)) >= 1) {
      p.twist = 0;
      p.twists++;
    }
    const k = p.trick?.kind;
    p.tuck += ((p.small ? 1 : 0) - p.tuck) * (1 - Math.exp(-dt * 12));
    const want = (p.small ? FAST : CALM) * (p.twist && p.small ? 0.75 : 1) * (k === 'pups' ? 1.35 : 1);
    p.spin += (want - p.spin) * (1 - Math.exp(-dt * 9));
    p.turn += p.spin * dt;
    const left = this.left(p);
    if (p.sure && left < 0.4) p.small = false;
    // Stretched and almost right: the rest comes by itself.
    if (!p.small && (q.help || p.sure) && left < 0.8) {
      const now = p.turn + CALM * left;
      const off = Math.round(now / Math.PI) * Math.PI - now;
      if (Math.abs(off) < (p.sure ? 2 : 0.7)) p.turn += off * (1 - Math.exp(-dt * (p.sure ? 9 : 2.2)));
    }
    p.tilt = clamp(p.tilt + (q.mx * 1.7 - (q.help && p.idle > HELP.after ? p.tilt * 0.5 : 0)) * dt, -1, 1);
    if (p.sure) p.tilt *= Math.exp(-dt * 8);
    p.air += dt;
    p.vy -= PULL * dt * (k === 'flatter' ? 0.1 : 1);
    if (k === 'flatter') p.vy = Math.max(p.vy, -1.6);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.y <= TOUCH) this.enter(p);
  }
  /** Into the water, and what the jury thinks of it. */
  private enter(p: Diver) {
    const half = Math.round(p.turn / Math.PI);
    const off = Math.abs(p.turn - half * Math.PI) + p.twist * (1 - p.twist) * 2.4 + Math.abs(p.tilt) * 0.65;
    const bomb = p.tuck > 0.55 && !p.sure;
    const clean = p.sure ? 1 : clamp(1 - (off - 0.13) / 0.95, 0, 1);
    const how = bomb ? 'bomb' : clean < 0.12 ? 'flop' : 'fine';
    const twists = p.twists + (p.twist > 0.75 ? 1 : 0);
    const back = p.way < 0;
    const base = how === 'bomb' ? 3 : how === 'flop' ? 0.8 : p.start * 1 + clean * 7 + (half % 2 ? 1 : 0);
    let hard = 1 + (how === 'bomb' ? Math.floor(p.turn / Math.PI) : half) * 0.25 + twists * 0.3 + (back ? 0.1 : 0) + (p.fooled ? 0.6 : 0);
    const seen = how === 'fine' && p.leaps.some((l) => l.how === 'fine' && l.half === half && l.twists === twists && l.back === back);
    if (seen) hard = 1 + (hard - 1) * 0.4;
    const marks = [0, 1, 2].map(() => clamp(Math.round((base + (this.rng() - 0.5) * 1.1) * 2) / 2, 0, 10));
    let points = Math.round(marks.reduce((a, b) => a + b, 0) * hard);
    const salto = Math.floor(half / 2);
    const name = how === 'bomb' ? 'Arschbombe' : how === 'flop' ? 'Bauchklatscher' : `${half < 2 ? (half ? 'Kopfsprung' : 'Fußsprung') : `${half % 2 ? `${salto},5` : salto}-facher Salto`}${back ? ' rückwärts' : ''}${twists ? ` mit ${twists > 1 ? `${twists} Schrauben` : 'Schraube'}` : ''}`;
    if (this.ring && Math.abs(this.ring.x - p.x) < 0.95 && how !== 'flop') {
      points += 15;
      this.shout('stunt', p, 'Mitten in den Ring! +15', 1.3, 3);
    }
    p.leaps.push({ points, marks, hard, half, twists, back, how, name });
    p.total += points;
    p.deeds.twists += twists;
    p.touch = p.tape.length;
    this.fill(p, 0.2 + clean * 0.2);
    Object.assign(p, { place: 'water', wet: 0, trick: null, act: null, glide: 0, small: false, twist: 0, wanted: 0 });
    const big = how === 'fine' ? 0.6 + (1 - clean) * 0.7 : 1.6;
    this.shout(how === 'fine' ? 'splash' : how, { x: p.x, y: 0, z: p.z }, how === 'fine' ? (clean > 0.9 && half % 2 ? 'Kaum ein Spritzer!' : seen ? 'Schon gesehen!' : '') : how === 'bomb' ? 'Arschbombe!' : 'Bauchklatscher!', big, 1.2);
  }
  private swim(p: Diver, dt: number) {
    p.wet += dt;
    // Down, then up again with the head above the water.
    const flop = p.leaps.at(-1)?.how === 'flop';
    const deep = flop ? -0.9 : -2.7;
    const want = p.wet < 0.45 ? deep : -1.28 + Math.sin(this.time * 2.4 + p.lane) * 0.06;
    p.y += (want - p.y) * (1 - Math.exp(-dt * (p.wet < 0.45 ? 7 : 4)));
    p.x += (this.x(p) - p.x) * (1 - Math.exp(-dt * 1.5));
    p.z += (5 - p.z) * (1 - Math.exp(-dt * 1.5));
    p.tuck *= Math.exp(-dt * 6);
    p.tilt *= Math.exp(-dt * 4);
    p.vx = p.vy = p.vz = 0;
    if (p.wet > 0.4 && p.turn) Object.assign(p, { turn: 0, heading: Math.PI / 2 });
  }
  private fill(p: Diver, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  // ---- The specials ----

  /** The special does something here and now. */
  useful(p: Diver) {
    const kind = p.char.special;
    if (p.charge < 1 || p.trick || p.place === 'water') return false;
    if (kind === 'sturm') return p.place === 'board' && this.t < JUMP - 0.3;
    return kind === 'dusche' || kind === 'list' ? true : p.place === 'air';
  }
  private extra(p: Diver) {
    if (!this.useful(p)) return;
    const kind = p.char.special;
    const long = { zunge: 0.5, sturm: 0.5, list: 0.4, tauchen: 0.4, pups: 0.7, dusche: 0.6, flatter: 1.2, rutschen: 0.45 }[kind];
    p.charge = 0;
    p.trick = p.place === 'air' ? { kind, t: 0, long } : null;
    this.shout({ zunge: 'tongue', dusche: 'spray', flatter: 'flutter', pups: 'cloud' }[kind as string] ?? 'trick', p, `${EXTRAS[p.who.char]!.name.dive}!`, 1.3, 2.4);
    /** All others of whom `who` is true lose their balance. */
    const sway = (who: (o: Diver) => boolean, hard: number) => {
      for (const o of this.foes(p)) if (o.place !== 'water' && who(o)) {
        const side = Math.sign(o.x - p.x) || 1;
        if (o.place === 'board') o.push += side * hard;
        else o.tilt = clamp(o.tilt + side * hard, -1, 1);
        o.body.jolt(side, 0, 4);
        this.shout('hit', o, '', 0.8, 1.4);
      }
    };
    if (kind === 'zunge') p.vy = Math.max(p.vy, 0) + 4.4;
    if (kind === 'pups') p.vy = Math.max(p.vy, 0) + 3.2;
    if (kind === 'sturm') sway(() => true, 0.55);
    if (kind === 'dusche') sway((o) => Math.abs(o.lane - p.lane) <= 2, 0.6);
    if (kind === 'list') p.fooled = true;
    if (kind === 'tauchen') p.sure = true;
    if (kind === 'rutschen') p.wanted = 2;
    if (kind === 'flatter') p.glide = 1;
  }
  private tricking(p: Diver, dt: number) {
    if ((p.trick!.t += dt) < p.trick!.long) return;
    p.trick = null;
    p.glide = 0;
  }

  // ---- Once more, slowly ----

  private pick() {
    const last = (p: Diver) => p.leaps.at(-1)!;
    const list = [...this.players].sort((a, b) => last(b).points - last(a).points);
    this.reels = [{ p: list[0]!, kind: 'best' }];
    // Only if there is something to laugh about.
    const flop = list.filter((p) => last(p).how === 'flop').at(-1) ?? list.filter((p) => last(p).how === 'bomb').at(-1);
    if (flop && flop !== list[0]) this.reels.push({ p: flop, kind: 'worst' });
    this.reelOn();
  }
  private reelOn() {
    for (const p of this.players) {
      p.body.fresh = true;
      Object.assign(p, { x: this.x(p), z: 5, y: -1.28 });
    }
    const next = this.reels.shift();
    if (!next) {
      this.reel = null;
      this.go('marks');
      this.shout('marks', { x: 0, y: 1, z: 0 });
      return;
    }
    this.reel = { ...next, at: Math.max(0, next.p.touch - 78), splash: false };
    this.go('replay');
    this.shout('replay', next.p, '', 1);
  }
  private rewind(dt: number) {
    const r = this.reel!;
    const { p } = r;
    r.at += (dt * 60) * SLOW;
    const [a, b] = [p.tape[Math.floor(r.at)], p.tape[Math.floor(r.at) + 1]];
    if (!a || !b || r.at > p.touch + 26) return this.reelOn();
    const k = r.at % 1;
    const mix = (n: 'x' | 'y' | 'z') => a[n] + (b[n] - a[n]) * k;
    Object.assign(p, { x: mix('x'), y: mix('y'), z: mix('z'), heading: b.heading });
    if (this.bodies) {
      p.body.was.set(p.body.p);
      for (let i = 0; i < a.body.length; i++) p.body.p[i] = a.body[i]! + (b.body[i]! - a.body[i]!) * k;
      if (p.body.fresh) p.body.was.set(p.body.p);
      p.body.fresh = false;
    }
    if (!r.splash && r.at >= p.touch) {
      r.splash = true;
      const l = p.leaps.at(-1)!;
      this.shout(l.how === 'fine' ? 'splash' : l.how, { x: p.x, y: 0, z: p.z }, r.kind === 'worst' ? 'Autsch!' : '', l.how === 'fine' ? 0.8 : 1.7, 1.2);
    }
  }
  private next() {
    this.ring = null;
    if (this.round === ROUNDS - 1) {
      this.go('over');
      this.shout('final', { x: 0, z: 0 });
      return;
    }
    this.round++;
    this.go('board');
    this.climb();
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.4;
  }
  get wild() {
    return this.round === ROUNDS - 1 && this.phase !== 'over';
  }
  tag(p: Diver) {
    const first = p.place === 'board' ? 1 - Math.abs(p.tilt) : p.place === 'air' ? clamp(p.y / this.high, 0, 1) : (p.leaps.at(-1)?.marks ?? [0]).reduce((a, b) => a + b, 0) / 30;
    return { bars: [first, p.charge], full: p.charge >= 1, turn: p.total > 0 && this.order()[0] === p };
  }
  cheers(p: Diver) {
    return p.place === 'water' && (this.phase === 'marks' || this.phase === 'over') && this.order().indexOf(p) < (this.phase === 'over' ? 3 : 1);
  }
  says(p: Diver): Says {
    const board: Says = { main: 'Absprung', second: 'Schubsen', hint: '', loud: false, glow: false };
    if (this.phase === 'ready') return { ...board, hint: 'Drück bei „Hopp!“ und halte fest: Salto!' };
    if (p.place === 'board') {
      const to = this.t - JUMP;
      if (p.pest) return { ...board, second: 'Verscheuchen', hint: this.mishap === 'gulls' ? 'Eine Möwe auf deinem Brett!' : 'Eine Banane auf deinem Brett!', loud: true };
      if (Math.abs(p.tilt) > 0.35) return { ...board, hint: `Du kippst! Stick nach ${p.tilt > 0 ? 'links' : 'rechts'}!`, loud: true };
      if (to > -BEAT / 2) return { ...board, hint: 'Hopp!', loud: true, glow: true };
      return { ...board, hint: to > -BEAT * 3.2 ? 'Gleich: drücken und halten!' : 'Schubs die anderen, oder halte die Balance.' };
    }
    const air: Says = { ...board, main: p.small ? 'Loslassen: strecken' : 'Klein machen', second: 'Schraube' };
    if (p.place === 'air') {
      const left = this.left(p);
      if (!p.small) return { ...air, hint: left < 0.5 && !p.twist ? 'Gestreckt bleiben!' : p.way < 0 ? 'Salto rückwärts' : 'Halten dreht schneller.' };
      const now = left < 1 && this.crooked(p, left) < 0.45;
      return { ...air, glow: now, loud: now || left < 0.4, hint: now ? 'Jetzt loslassen!' : 'Du drehst dich …' };
    }
    const l = p.leaps.at(-1)!;
    return { ...board, hint: `${l.name}: ${l.points} Punkte` };
  }
  board(): Board {
    const top = this.order().slice(0, 3).map((p, i) => `${i + 1}. ${p.who.name} ${p.total}`).join(' · ');
    const score = this.together ? this.sums() : null;
    const r = this.reel;
    if (r) return { score, clock: null, note: `${r.kind === 'best' ? 'Bester Sprung' : 'Zeitlupe'}: ${r.p.who.name}, ${r.p.leaps.at(-1)!.name}` };
    const level = `Sprung ${this.round + 1} von ${ROUNDS} · ${METRES[this.round]} Meter`;
    return { score, clock: null, note: this.phase === 'ready' || (!this.round && this.phase !== 'marks') ? level : this.phase === 'marks' || this.phase === 'over' ? top : `${level} · ${top}` };
  }
  /** As many of each team count as the smaller one has. */
  private sums(): [number, number] {
    const team = (t: 0 | 1) => this.order().filter((p) => p.who.team === t).map((p) => p.total);
    const [a, b] = [team(0), team(1)];
    const few = Math.min(a.length, b.length);
    const sum = (l: number[]) => l.slice(0, few).reduce((x, y) => x + y, 0);
    return [sum(a), sum(b)];
  }
  result(): Result {
    const people = this.order().filter((p) => p.who.id > 0);
    const top = (p: Diver) => Math.max(0, ...p.leaps.map((l) => l.points));
    const best = [...(people.length ? people : this.players)].sort((a, b) => top(b) - top(a))[0];
    const shoves = best ? many([best.deeds.shoves, 'Schubser', 'Schubsern']) : '';
    const star = best && top(best) > 0 ? { id: best.who.id, name: best.who.name, did: `einem Sprung für ${top(best)} Punkte${shoves ? ` und ${shoves}` : ''}` } : null;
    const score = this.sums();
    const winner = score[0] === score[1] ? this.order()[0]!.who.team : score[0] > score[1] ? 0 : 1;
    const ranks = people.map((p) => ({ id: p.who.id, place: people.filter((o) => o.total > p.total).length + 1, points: p.total, text: `${p.total} Punkte` }));
    return { winner: this.together ? (winner as 0 | 1) : null, score, ranks: this.together ? null : ranks, star };
  }

  // ---- The bodies ----

  private flesh(dt: number) {
    this.time += dt;
    for (const p of this.players) {
      if (this.bodies && this.phase !== 'replay') {
        const flop = p.place === 'water' && p.wet < 1.5 && p.leaps.at(-1)?.how === 'flop';
        p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
        p.body.step(dt, p, { aim: plunge(p, this.time, this.cheers(p)), tone: flop ? 0.35 : p.body.tone, hold: flop ? 0.6 : 1, blocks: p.place === 'board' ? [this.plank] : null, grip: 5 });
      }
      if (this.phase !== 'replay' && dt && (p.place === 'air' || (p.place === 'water' && p.wet < 0.7 && p.tape.length))) p.tape.push({ x: p.x, y: p.y, z: p.z, heading: p.heading, body: this.bodies ? p.body.p.slice() : new Float64Array(0) });
    }
  }
}
