import type { Block } from '../wrestle/arenas.ts';
import { freeride } from './moves.ts';
import { angle, athlete, clamp, COUNTDOWN, FLOOR, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Input, type Options, type Result, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Freestyle: one after another over kickers and rails, two runs each, and the better one counts.
// The others sit in the chairlift beside the course. They throw snowballs, and then they are the jury.
// How far someone is counts as `s`; `z` is only the way to the camera.

export const RUNS = 2;
/** From the middle of the course to its edge. It is straight. */
export const HALF = 6;
export const LONG = 292;
const PACE = 15;
/** Falling slowly leaves time for tricks. */
export const PULL = 9.5;
/** Turning over when held, and when stretched. */
export const FLIP = 6.4;
const CALM = 0.5;
/** Turning like a top with the stick. */
export const SPIN = 5.4;
/** Seconds of crouching until a jump is as high as it gets. */
export const LOAD = 0.55;
/** How long one sees the result, and who is next. */
export const VOTE = 6;
const [MARKS, NEXT] = [2.6, 1.9];

export type Mishap = 'moon' | 'ice' | 'yeti';
/** rail: thin. box: wide and easy. bow: a bent one, the hardest. */
export interface Feat {
  kind: 'kicker' | 'box' | 'rail' | 'bow';
  s: number;
  x: number;
  long: number;
  high: number;
  w: number;
  worth: number;
}
const kicker = (s: number, x: number, big: boolean): Feat => ({ kind: 'kicker', s, x, long: big ? 7 : 5.4, high: big ? 2.2 : 1.4, w: 2, worth: big ? 1.15 : 1 });
const slide = (kind: 'box' | 'rail' | 'bow', s: number, x: number, long: number): Feat => ({ kind, s, x, long, high: 0.8, w: kind === 'box' ? 1.3 : 1, worth: { box: 1, rail: 1.4, bow: 1.8 }[kind] });
/** Easy on the left, hard on the right, or the other way round. */
export const COURSE: Feat[] = [
  kicker(34, -2.6, false), kicker(34, 2.6, true),
  slide('box', 84, -3.8, 17), slide('rail', 84, 0, 17), slide('bow', 84, 3.8, 17),
  kicker(124, 2.6, false), kicker(124, -2.6, true),
  slide('bow', 176, -3.8, 18), slide('rail', 176, 0, 18), slide('box', 176, 3.8, 18),
  kicker(220, 0, true),
];
/** The yeti stands behind the last kicker. */
export const YETI = 236;
/** How high a feat is at this place. */
export function height(f: Feat, s: number) {
  const k = clamp((s - f.s) / f.long, 0, 1);
  return f.kind === 'kicker' ? f.high * k ** 1.5 : f.high + (f.kind === 'bow' ? Math.sin(k * Math.PI) * 1.1 : 0);
}

export interface Trick {
  name: string;
  points: number;
}
export interface Run {
  tricks: Trick[];
  /** From the tricks, and from the jury. */
  points: number;
  jury: number;
  falls: number;
}
export interface Skier extends Athlete {
  /** Rides, sits in the lift. */
  place: 'run' | 'lift';
  seat: number;
  s: number;
  v: number;
  steer: number;
  tuck: number;
  /** Seconds of crouching, or null. */
  crouch: number | null;
  on: Feat | null;
  /** Leaning over on a rail, -1 to 1. */
  tilt: number;
  /** Turned over and around since the start of the jump; yaw stays on the ground. */
  flip: number;
  spin: number;
  yaw: number;
  whirl: number;
  from: number;
  way: 1 | -1;
  small: boolean;
  grab: number;
  grabbing: boolean;
  ground: Block | null;
  /** How good the start of this jump was: 0, 1 or 2. */
  start: number;
  /** Turns on the rail, and the time on it. */
  turns: number;
  slid: number;
  duck: number;
  safe: number;
  trick: { kind: string; left: number } | null;
  balls: number;
  wet: number;
  mark: number | null;
  runs: Run[];
  deeds: { hits: number };
}
export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  by: Skier;
}
const SLOPE = { ...FLOOR, hx: 400, hz: 400 } as Block;
/** Where the chairs of the lift are, beside the course and a bit ahead. */
export const seatAt = (i: number) => ({ x: (i % 2 ? 1 : -1) * 8.4, y: 2.3, z: -1.5 - Math.floor(i / 2) * 3.4 });

export class Freestyle implements Game {
  players: Skier[];
  phase: 'ready' | 'next' | 'play' | 'vote' | 'marks' | 'over' = 'ready';
  t = 0;
  time = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  together: boolean;
  /** Which run, and who is on the way. */
  round = 0;
  turn = 0;
  cam = 0;
  camV = 0;
  balls: Ball[] = [];
  /** The yeti has been knocked over. */
  bowled = false;
  private line: Skier[];
  private on = false;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, together = false }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.together = together;
    this.on = mishaps;
    this.players = who.map((w) => ({
      ...athlete(w), charge: 0.45, place: 'lift', seat: 0, s: 0, v: 0, steer: 0, tuck: 0, crouch: null, on: null, tilt: 0, flip: 0, spin: 0, yaw: 0, whirl: 0, from: 0, way: 1, small: false, grab: 0, grabbing: false, start: 0, turns: 0, slid: 0, duck: 0, safe: 0, trick: null, balls: 0, wet: 0, mark: null, runs: [],
      deeds: { hits: 0 },
    }));
    this.line = [...this.players].sort(() => rng() - 0.5);
    this.seatAll();
    this.flesh(0);
  }

  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.9) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Freestyle['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  get rider() {
    return this.line[this.turn]!;
  }
  best(p: Skier) {
    return Math.max(0, ...p.runs.map((r) => r.points + r.jury));
  }
  /** From first to last. */
  order() {
    const sum = (p: Skier) => p.runs.reduce((n, r) => n + r.points + r.jury, 0);
    return [...this.players].sort((a, b) => this.best(b) - this.best(a) || sum(b) - sum(a) || a.who.id - b.who.id);
  }
  /** Those who sit in the lift and may annoy whoever rides. */
  foe(p: Skier) {
    return p !== this.rider && !(this.together && p.who.team === this.rider.who.team);
  }
  /** The run that goes on, or the last one. */
  get now(): Run {
    return this.rider.runs[this.round] ?? { tricks: [], points: 0, jury: 0, falls: 0 };
  }

  /** One goes to the start, all others into the lift. */
  private seatAll() {
    const r = this.rider;
    let seat = 0;
    const few = this.players.length <= 3 ? 4 : this.players.length <= 5 ? 3 : 2;
    for (const p of this.players) {
      Object.assign(p, { vx: 0, vy: 0, vz: 0, air: 0, state: 'free', t: 0, act: null, lock: 0, glide: 0, crouch: null, on: null, tilt: 0, flip: 0, spin: 0, yaw: 0, whirl: 0, from: 0, small: false, grab: 0, grabbing: false, duck: 0, safe: 0, trick: null, steer: 0, tuck: 0, wet: 0, mark: null, balls: few });
      p.body.fresh = true;
      if (p === r) Object.assign(p, { place: 'run', s: 0, v: 0, x: 0, y: 0, z: 0, heading: -Math.PI / 2, ground: SLOPE });
      else {
        const at = seatAt(seat);
        Object.assign(p, { place: 'lift', seat: seat++, ...at, heading: at.x < 0 ? -0.5 : Math.PI + 0.5, ground: null });
      }
    }
    this.cam = 0;
    this.camV = 0;
    this.balls = [];
    this.bowled = false;
    r.runs[this.round] = { tricks: [], points: 0, jury: 0, falls: 0 };
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    const play = this.phase === 'play';
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('play');
      this.shout('whistle', this.rider);
    }
    if (this.phase === 'next' && this.t >= NEXT) {
      this.go('play');
      this.shout('whistle', this.rider, 'Los!', 1.5);
    }
    this.players.forEach((p, i) => {
      const q = inputs[i] ?? REST;
      if (p.place === 'run') this.ride(p, play ? q : REST, dt);
      else this.sit(p, q, dt);
    });
    this.fly(dt);
    const r = this.rider;
    const was = this.cam;
    this.cam = Math.min(LONG + 3, r.s);
    this.camV = dt ? (this.cam - was) / dt : 0;
    r.z = this.cam - r.s;
    if (play && r.s >= LONG) {
      this.now.points = this.now.tricks.reduce((n, x) => n + x.points, 0);
      this.go('vote');
      this.shout('home', r, `${this.now.points} Punkte!`, 1.6, 2.6);
    }
    if (this.phase === 'vote' && (this.t > VOTE || (this.t > 1.2 && this.jurors().every((p) => p.mark !== null)))) this.count();
    if (this.phase === 'marks' && this.t > MARKS) this.forward();
    this.flesh(dt);
  }
  private jurors() {
    return this.players.filter((p) => p !== this.rider);
  }
  /** The jury can give up to twenty points, the course gives the rest. */
  private count() {
    const marks = this.jurors().filter((p) => p.mark !== null);
    // The audience is fair and has one vote as well, so nobody alone decides about a rival.
    const fair = clamp(Math.round(this.now.points / 13 + 1), 1, 10);
    const mean = (marks.reduce((n, p) => n + p.mark!, 0) + fair) / (marks.length + 1);
    this.now.jury = Math.round(mean * 2);
    for (const p of marks) this.shout('mark', p);
    this.shout('marks', this.rider, `Jury: +${this.now.jury}`, 1.7, 2.8);
    this.go('marks');
  }
  private forward() {
    if (++this.turn >= this.line.length) {
      if (++this.round >= RUNS) {
        this.round--;
        this.turn--;
        this.go('over');
        this.shout('final', { x: 0, z: 0 });
        return;
      }
      this.turn = 0;
      // The best one goes last.
      this.line = this.order().reverse();
      // The same for everyone: it stays for the whole second run.
      if (this.on) this.trouble((['moon', 'ice', 'yeti'] as const)[Math.floor(this.rng() * 3)]!);
    }
    this.seatAll();
    this.go('next');
    this.shout('next', this.rider, `${this.rider.who.name} ist dran!`, 1.5, 2.6);
  }
  trouble(m: Mishap) {
    this.mishap = m;
    this.shout('mishap', { x: 0, z: -4 }, { moon: 'Mondschnee! Alle fliegen höher!', ice: 'Die Schienen sind vereist!', yeti: 'Ein Yeti! Spring drüber!' }[m], 1.5, 3.6);
  }

  // ---- In the lift ----

  private sit(p: Skier, q: Input, dt: number) {
    p.lock = Math.max(0, p.lock - dt);
    p.wet = Math.max(0, p.wet - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (this.phase === 'vote' && q.mark) {
      if (p.mark === null) this.shout('vote', p);
      p.mark = clamp(Math.round(q.mark), 1, 10);
    }
    if (!q.main || p.lock || this.phase !== 'play') return;
    const r = this.rider;
    if (!this.foe(p)) {
      // In the same team one cheers instead.
      p.lock = 1.2;
      this.fill(r, 0.05);
      return this.shout('cheer', p, ['Hopp!', 'Weiter!', 'Super!'][Math.floor(this.rng() * 3)], 0.8);
    }
    if (!p.balls || p.wet > 0) return;
    p.balls--;
    Object.assign(p, { lock: 0.9, chain: p.x < 0 ? 0 : 1, act: { move: 'throw', t: 0, long: 0.4 } });
    // To where the rider is going to be; the stick moves the aim.
    const long = 0.75;
    const at = { x: r.x + r.vx * long * 0.6 + q.mx * 1.6, y: Math.max(0.2, r.y + (r.ground || r.on ? 0 : r.vy * long - 0.5 * PULL * long * long)) + 0.8, z: -0.2 };
    const from = { x: p.x * 0.93, y: p.y + 1.2, z: p.z };
    this.balls.push({ ...from, vx: (at.x - from.x) / long, vy: (at.y - from.y) / long + 6 * long, vz: (at.z - from.z) / long, t: 0, by: p });
    this.shout('throw', p);
  }
  private fly(dt: number) {
    const r = this.rider;
    this.balls = this.balls.filter((b) => {
      b.t += dt;
      b.vy -= 12 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const high = r.duck > 0.5 && (r.ground || r.on) ? 0.35 : 0.8;
      if (this.phase === 'play' && r.safe <= 0 && r.state === 'free' && Math.hypot(b.x - r.x, (b.y - r.y - high) * 0.8, b.z) < (high < 0.5 ? 0.28 : 0.85)) {
        this.struck(r, b);
        return false;
      }
      if (b.y > 0.05) return true;
      this.shout('snow', { ...b, y: 0 }, '', 0.6, 0.1);
      return false;
    });
  }
  /** A snowball hurts nobody, but it makes one wobble. */
  private struck(r: Skier, b: Ball) {
    this.shout('snow', b, 'Platsch!', 1, 0.2);
    b.by.deeds.hits++;
    if (r.trick?.kind === 'sturm') return;
    const side = Math.sign(b.vx) || 1;
    r.body.jolt(side, 0, 4);
    r.safe = 0.8;
    if (r.on) r.tilt = clamp(r.tilt + side * 0.42, -0.95, 0.95);
    else if (r.ground) Object.assign(r, { v: r.v * 0.86, vx: r.vx + side * 3, crouch: null });
    else {
      r.spin += side * 0.5;
      r.grabbing = false;
    }
  }

  // ---- The one who rides ----

  private ride(p: Skier, q: Input, dt: number) {
    p.lock = Math.max(0, p.lock - dt);
    p.safe = Math.max(0, p.safe - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (p.trick && (p.trick.left -= dt) <= 0) {
      p.trick = null;
      p.glide = 0;
    }
    if (this.phase !== 'play') return this.stop(p, dt);
    p.idle = q.mx || q.mz ? 0 : p.idle + dt;
    if (p.state === 'down') {
      p.v += (PACE * 0.4 - p.v) * (1 - Math.exp(-dt * 1.8));
      p.vx *= Math.exp(-dt * 3);
      this.drop(p, dt);
      p.x += p.vx * dt;
      p.s += p.v * dt;
      if ((p.t -= dt) <= 0 && p.ground) Object.assign(p, { state: 'free', safe: 1.2, flip: 0, yaw: 0, spin: 0, whirl: 0 });
      return;
    }
    if (q.extra) this.extra(p);
    if (p.on) this.grind(p, q, dt);
    else if (p.ground) this.slope(p, q, dt);
    else this.air(p, q, dt);
  }
  private stop(p: Skier, dt: number) {
    if (this.phase === 'ready' || this.phase === 'next') return;
    // Behind the finish one turns to the camera.
    if (!p.ground) this.drop(p, dt);
    const stop = LONG + 5;
    p.v += (clamp((stop - p.s) * 1.6, 0, 15) - p.v) * (1 - Math.exp(-dt * 5));
    p.s += p.v * dt;
    p.x += -p.x * Math.min(1, dt * 2);
    p.steer = p.tuck = p.duck = p.flip = p.tilt = 0;
    p.on = null;
    if (p.state === 'down' && (p.t -= dt) <= 0) p.state = 'free';
    p.yaw = 0;
    turnTo(p, p.v < 1.5 ? Math.PI / 2 : -Math.PI / 2, dt * 6);
  }
  private face(p: Skier, dt: number, more = 0) {
    turnTo(p, -Math.PI / 2 + p.yaw + more, dt * 22);
  }
  /** What comes next: the nearest feat of the next row. */
  ahead(p: Skier) {
    const row = COURSE.find((f) => f.s > p.s + 1)?.s;
    return COURSE.filter((f) => f.s === row).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0] ?? null;
  }

  private slope(p: Skier, q: Input, dt: number) {
    const next = this.ahead(p);
    let mx = q.mx;
    // Without the stick the legs find the next kicker or rail.
    if (q.help && p.idle > HELP.after && next && next.s - p.s < 34) mx = clamp((next.x - p.x) * 0.5 - p.vx * 0.1, -HELP.pace, HELP.pace);
    p.steer += (mx - p.steer) * (1 - Math.exp(-dt * 10));
    if (q.second) p.duck = 1;
    p.grabbing = q.second || (p.grabbing && !q.secondUp);
    p.duck = p.grabbing ? 1 : Math.max(0, p.duck - dt * 4);
    p.tuck += ((q.mz < -0.5 || p.duck > 0.5 ? 1 : 0) - p.tuck) * (1 - Math.exp(-dt * 8));
    const want = PACE * (0.95 + 0.05 * p.char.speed) * (1 + p.tuck * 0.1) * (q.mz > 0.5 ? 0.85 : 1);
    p.v += (want - p.v) * (1 - Math.exp(-dt * 1.6));
    p.vx += (mx * 7.5 - p.vx) * (1 - Math.exp(-dt * 6));
    // Forwards or backwards, but not sideways
    p.yaw += angle(p.yaw, Math.round(p.yaw / Math.PI) * Math.PI) * (1 - Math.exp(-dt * 10));
    const was = p.s;
    p.s += p.v * dt;
    p.x = clamp(p.x + p.vx * dt, -HALF, HALF);
    this.face(p, dt, clamp(p.vx / (p.v + 5), -0.6, 0.6));
    if (q.main) p.crouch = 0;
    if (p.crouch !== null) p.crouch += dt;
    const f = COURSE.find((f) => p.s >= f.s && was < f.s + f.long && Math.abs(p.x - f.x) < f.w + 0.2) ?? null;
    if (f?.kind === 'kicker') {
      p.y = height(f, p.s);
      p.x += clamp(f.x - p.x, -1, 1) * dt * 2;
      const left = f.s + f.long - p.s;
      // Off the edge: best when let go right before it.
      if (left <= 0 || (q.mainUp && left < p.v * 0.24)) return this.leap(p, f, p.crouch === null ? -1 : left <= 0 && !q.mainUp ? 0 : left < p.v * 0.13 ? 2 : 1);
    } else if (f && was < f.s) {
      if (f.kind === 'box') this.mount(p, f, 0.3);
      else {
        // Too low for the rail
        this.shout('boards', p, 'Hängen geblieben!', 1);
        Object.assign(p, { v: p.v * 0.55, vx: (p.x < f.x ? -1 : 1) * 5, crouch: null });
      }
      return;
    } else p.y = Math.max(0, p.y - dt * 8);
    if (q.mainUp && p.crouch !== null) this.hop(p);
    if (this.mishap === 'yeti' && !this.bowled && Math.abs(p.s - YETI) < 1) this.yeti(p);
  }
  private off(p: Skier) {
    Object.assign(p, { ground: null, on: null, air: 0, flip: 0, spin: 0, whirl: 0, from: p.yaw, small: false, grab: 0, crouch: null, duck: 0, grabbing: false, way: 1 });
  }
  /** A small jump, high enough for a rail. */
  private hop(p: Skier) {
    const k = clamp(p.crouch! / LOAD, 0, 1);
    this.off(p);
    p.start = 0;
    p.vy = 4 + k * 1.7;
    this.shout('hop', p);
  }
  private leap(p: Skier, f: Feat, grade: number) {
    this.off(p);
    p.start = Math.max(0, grade);
    const moon = this.mishap === 'moon' ? 1.28 : 1;
    p.vy = ([6.6, 7.6, 8.6, 9.6][grade + 1]! + (f.high - 1.4) * 1.3) * moon;
    this.shout('fly', p, ['', '', 'Gut!', 'Perfekt!'][grade + 1], 0.9 + p.start * 0.2);
  }
  /** Falls, and says when it is on the ground. */
  private drop(p: Skier, dt: number) {
    if (p.ground) return false;
    p.air += dt;
    p.vy -= PULL * dt * (p.trick?.kind === 'flatter' ? 0.35 : 1);
    p.y += p.vy * dt;
    if (p.y > 0) return false;
    Object.assign(p, { y: 0, vy: 0, ground: SLOPE, air: 0 });
    return true;
  }
  /** Seconds until this one is on the ground. */
  left(p: Skier) {
    return (p.vy + Math.sqrt(Math.max(0, p.vy ** 2 + 2 * PULL * p.y))) / PULL;
  }
  /** How crooked one would land when stretched from now on: over, and around. */
  crooked(p: Skier, left = this.left(p)) {
    const flip = p.flip + Math.max(0, p.whirl - CALM) / 9 + CALM * left * (p.flip > 0.3 ? 1 : 0);
    return { flip: Math.abs(flip - Math.round(flip / (2 * Math.PI)) * 2 * Math.PI), yaw: Math.abs(angle(p.yaw, Math.round(p.yaw / Math.PI) * Math.PI)) };
  }

  private air(p: Skier, q: Input, dt: number) {
    if (q.main) {
      p.small = true;
      if (p.flip < 0.2) p.way = q.mz > 0.35 ? -1 : 1;
    }
    if (q.mainUp) p.small = false;
    if (q.second) p.grabbing = true;
    if (q.secondUp) p.grabbing = false;
    if (p.grabbing) p.grab += dt;
    const left = this.left(p);
    const sure = p.trick?.kind === 'tauchen';
    if (sure && left < 0.5) Object.assign(p, { small: false, grabbing: false });
    const fast = p.trick?.kind === 'pups' ? 1.35 : 1;
    const want = p.small ? FLIP * fast : p.flip > 0.3 ? CALM : 0;
    p.whirl += (want - p.whirl) * (1 - Math.exp(-dt * 9));
    p.flip += p.whirl * dt;
    // Almost right: the rest comes by itself.
    if (!p.small && left < 0.7) {
      const over = Math.round(p.flip / (2 * Math.PI)) * 2 * Math.PI - p.flip;
      if (Math.abs(over) < (sure ? 4 : 1)) p.flip += over * (1 - Math.exp(-dt * (sure ? 12 : q.help ? 4 : 2.5)));
    }
    if (p.trick?.kind === 'rutschen') p.spin = 11.5;
    else p.spin += (q.mx * SPIN * (p.grabbing ? 0.85 : 1) - p.spin) * (1 - Math.exp(-dt * (q.mx ? 7 : 5)));
    p.yaw += p.spin * dt;
    if (Math.abs(q.mx) < 0.3 || sure) p.yaw += angle(p.yaw, Math.round(p.yaw / Math.PI) * Math.PI) * (1 - Math.exp(-dt * (sure ? 12 : 5)));
    p.vx *= Math.exp(-dt * 1.5);
    const was = p.s;
    p.s += p.v * dt;
    p.x = clamp(p.x + p.vx * dt, -HALF, HALF);
    p.steer *= Math.exp(-dt * 6);
    p.tuck *= Math.exp(-dt * 6);
    this.face(p, dt);
    if (this.mishap === 'yeti' && !this.bowled && was < YETI && p.s >= YETI) {
      if (p.y > 1.7) this.gain(p, 'Yeti-Sprung', 12);
      else this.yeti(p);
      if (p.state === 'down') return;
    }
    // Onto a rail from above
    const f = COURSE.find((f) => f.kind !== 'kicker' && p.s >= f.s && p.s < f.s + f.long - 3 && Math.abs(p.x - f.x) < f.w && p.y <= height(f, p.s) + 0.12 && p.y > height(f, p.s) - 0.45);
    if (f && p.vy < 2.5) {
      if (p.flip > 0.6 && this.crooked(p, 0).flip > 0.8) return this.fall(p, 'Autsch!');
      this.score(p, 1);
      return this.mount(p, f, (p.x - f.x) * 0.25);
    }
    if (this.drop(p, dt)) this.land(p);
  }
  private land(p: Skier) {
    const { flip, yaw } = this.crooked(p, 0);
    const sure = p.trick?.kind === 'tauchen' || p.trick?.kind === 'sturm';
    const off = Math.max(flip, yaw * 1.1, p.grabbing ? 0.62 : 0);
    if (off > 0.95 && !sure) return this.fall(p, 'Bruchlandung!');
    const clean = sure || off < 0.42;
    this.shout('land', p, '', clean ? 1 : 1.3, 0.1);
    this.score(p, clean ? 1 : 0.6);
    if (!clean) {
      p.v *= 0.75;
      this.shout('wobble', p, 'Wackelig!', 0.8);
    }
    Object.assign(p, { flip: 0, whirl: 0, spin: 0, grabbing: false, small: false });
    p.yaw = ((p.yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  }
  /** What this jump was worth. */
  private score(p: Skier, clean: number) {
    const over = Math.round(p.flip / (2 * Math.PI));
    const half = Math.round(Math.abs(p.yaw - p.from) / Math.PI);
    const grab = p.grab > 0.25 ? Math.min(1.2, p.grab) : 0;
    if (!over && !half && !grab) return;
    const spin = half ? ` ${half * 180}` : '';
    const name = `${over ? `${over > 1 ? 'Doppel' : ''}${p.way < 0 ? 'Backflip' : 'Salto'}` : half ? 'Dreher' : ''}${spin}${grab ? `${over || half ? ' mit ' : ''}Grab` : ''}`;
    const worth = (over * 11 + Math.max(0, over - 1) * 5 + half * 4.5 + Math.max(0, half - 2) * 1.5 + grab * 6) * (over && half ? 1.12 : 1) + p.start * 1.5;
    this.gain(p, name, worth * clean);
  }
  gain(p: Skier, name: string, worth: number) {
    const run = this.now;
    // The same thing again impresses nobody.
    if (run.tricks.some((x) => x.name === name)) worth *= 0.5;
    if (p.trick?.kind === 'list') {
      worth *= 2;
      p.trick = null;
    }
    const points = Math.max(1, Math.round(worth));
    run.tricks.push({ name, points });
    run.points += points;
    this.fill(p, points * 0.012);
    this.shout(points > 24 ? 'great' : 'stunt', p, `${name}! +${points}`, 0.9 + Math.min(0.7, points / 45), 2.2);
  }

  private mount(p: Skier, f: Feat, tilt: number) {
    Object.assign(p, { on: f, ground: null, vy: 0, air: 0, flip: 0, whirl: 0, spin: 0, small: false, grab: 0, grabbing: false, tilt, turns: 0, slid: 0, crouch: null, vx: 0, lock: 0, yaw: Math.round(p.yaw / Math.PI) * Math.PI });
    this.shout('grind', { ...p, y: height(f, p.s) }, '', 1, 0.1);
  }
  private grind(p: Skier, q: Input, dt: number) {
    const f = p.on!;
    const ease = p.trick?.kind === 'dusche' || p.trick?.kind === 'sturm' ? 0 : 1;
    const hard = { box: 0.7, rail: 1.15, bow: 1.45, kicker: 1 }[f.kind] * (this.mishap === 'ice' ? 1.5 : 1);
    p.slid += dt;
    // It wants to tip over, and always a bit from both sides.
    const push = (p.tilt * 1.7 + Math.sin(p.slid * 4.1 + p.s) * 0.55) * hard;
    const hand = q.help && p.idle > HELP.after ? -p.tilt * 1.3 : q.mx * 3.1;
    p.tilt = ease ? p.tilt + (push + hand) * dt : p.tilt * Math.exp(-dt * 6);
    p.v += (PACE * 0.92 - p.v) * (1 - Math.exp(-dt * 2));
    p.s += p.v * dt;
    p.x += (f.x - p.x) * (1 - Math.exp(-dt * 12));
    p.y = height(f, p.s);
    if (q.second && !p.lock) {
      // Half a turn on the rail
      p.lock = 0.42;
      p.turns++;
      p.yaw += Math.PI;
      p.tilt = clamp(p.tilt + (this.rng() - 0.5) * 0.4 * hard, -0.95, 0.95);
      this.shout('twist', p);
    }
    this.face(p, dt * 0.55, Math.PI / 2);
    if (Math.abs(p.tilt) >= 1) {
      this.slide(p, f, 0.5);
      p.vx = Math.sign(p.tilt) * 4;
      return this.fall(p, 'Abgerutscht!');
    }
    if (q.main) p.crouch = 0;
    const end = p.s >= f.s + f.long;
    if (!end && !(q.mainUp && p.crouch !== null)) return;
    this.slide(p, f, end ? 1 : 0.8);
    this.off(p);
    p.start = 0;
    p.vy = end && !q.mainUp ? 3.2 : 5.6;
    p.from = p.yaw;
    this.shout('hop', p);
  }
  private slide(p: Skier, f: Feat, k: number) {
    if (p.slid < 0.25) return;
    const name = `${{ box: 'Box', rail: 'Schiene', bow: 'Bogen', kicker: '' }[f.kind]}${p.turns ? ` mit ${p.turns > 1 ? `${p.turns} Drehungen` : 'Drehung'}` : ''}`;
    this.gain(p, name, (p.slid * 6.5 + Math.min(4, p.turns) * 3) * f.worth * k * (this.mishap === 'ice' ? 1.3 : 1));
  }
  private fall(p: Skier, text: string) {
    this.now.falls++;
    Object.assign(p, { state: 'down', t: 1.25, on: null, crouch: null, trick: null, glide: 0, act: null, grabbing: false, small: false, tuck: 0, steer: 0, duck: 0, tilt: 0, flip: 0, whirl: 0, spin: 0, v: p.v * 0.8 });
    if (p.y > 0) Object.assign(p, { ground: null, vy: Math.min(p.vy, 1.5) });
    p.body.shove(p.vx * 0.4, 4.5, -4);
    this.shout('down', p, text, 1.2, 0.4);
  }
  private yeti(p: Skier) {
    this.bowled = true;
    this.shout('bump', p, 'Yeti umgefahren!', 1.4);
    this.fall(p, '');
  }
  private fill(p: Skier, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  // ---- The specials ----

  /** The special does something here and now. */
  useful(p: Skier) {
    if (p.charge < 1 || p.trick || p.place !== 'run' || p.state !== 'free' || this.phase !== 'play') return false;
    const flying = !p.ground && !p.on;
    return ['zunge', 'pups', 'flatter', 'rutschen', 'tauchen'].includes(p.char.special) ? flying : true;
  }
  private extra(p: Skier) {
    if (!this.useful(p)) return;
    const kind = p.char.special;
    p.charge = 0;
    p.trick = { kind, left: { zunge: 0.5, sturm: 6, list: 12, tauchen: 4, pups: 1.2, dusche: 6, flatter: 1.7, rutschen: 0.75 }[kind] };
    this.shout({ zunge: 'tongue', dusche: 'spray', flatter: 'flutter', pups: 'cloud' }[kind as string] ?? 'trick', p, `${EXTRAS[p.who.char]!.name.ski}!`, 1.3, 2.4);
    if (kind === 'zunge') p.vy = Math.max(p.vy, 0) + 5;
    if (kind === 'pups') p.vy = Math.max(p.vy, 0) + 3.4;
    if (kind === 'flatter') Object.assign(p, { glide: 1, vy: Math.max(p.vy, 2.2) });
    if (kind === 'dusche') {
      for (const o of this.players) if (o.place === 'lift' && this.foe(o)) {
        o.wet = 5;
        o.body.jolt(Math.sign(o.x), 0, 4);
      }
      this.balls = [];
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.4;
  }
  get wild() {
    return this.round === RUNS - 1 && this.turn >= this.line.length - 2 && this.phase === 'play';
  }
  tag(p: Skier) {
    const first = p.place === 'lift' ? 0 : p.on ? 1 - Math.abs(p.tilt) : p.crouch !== null ? clamp(p.crouch / LOAD, 0, 1) : 1;
    return { bars: [first, p.charge], full: p.charge >= 1, turn: p === this.rider && this.phase !== 'over' };
  }
  cheers(p: Skier) {
    if (this.phase === 'over') return this.order().indexOf(p) < 3;
    return p === this.rider && p.v < 1.5 && (this.phase === 'vote' || this.phase === 'marks') && !this.now.falls;
  }
  says(p: Skier): Says {
    const out: Says = { main: 'Schwung holen', second: 'Ducken', hint: '', loud: false, glow: false };
    if (this.phase === 'over') return { ...out, hint: `Dein bester Lauf: ${this.best(p)} Punkte` };
    if (p !== this.rider) {
      out.second = '–';
      const name = this.rider.who.name;
      if (this.phase === 'vote') return { ...out, hint: p.mark === null ? `Wie war ${name}?` : `Du gibst ${name} ${p.mark}.`, loud: p.mark === null, rate: p.mark ?? 0 };
      const soon = this.line[this.turn + 1] === p ? ' Gleich bist du dran!' : '';
      if (!this.foe(p)) return { ...out, main: 'Anfeuern', hint: `${name} fährt für euer Team.${soon}` };
      const main = p.balls ? `Schneeball ${'●'.repeat(p.balls)}` : 'Keine mehr';
      if (p.wet > 0) return { ...out, main, hint: 'Pitschnass! Du kannst nicht werfen.' };
      return { ...out, main, hint: `${p.balls ? `Wirf auf ${name}!` : `${name} fährt.`}${soon}`, glow: this.phase === 'play' && p.balls > 0 && !p.lock };
    }
    if (this.phase === 'vote' || this.phase === 'marks') return { ...out, hint: `${this.now.points} Punkte${this.phase === 'marks' ? ` + ${this.now.jury} von der Jury` : ', und jetzt die Jury …'}` };
    if (this.phase !== 'play') return { ...out, hint: 'Du bist dran! Halten, und an der Kante loslassen.', loud: true };
    if (p.state === 'down') return { ...out, hint: 'Uff! Gleich geht es weiter.' };
    if (p.on) return { ...out, main: 'Abspringen', second: 'Drehen', hint: Math.abs(p.tilt) > 0.4 ? `Du kippst! Stick nach ${p.tilt > 0 ? 'links' : 'rechts'}!` : 'Balance halten!', loud: Math.abs(p.tilt) > 0.4 };
    if (!p.ground) {
      const left = this.left(p);
      const { flip } = this.crooked(p, left);
      const now = p.small && p.flip > 2 && flip < 0.6;
      return { ...out, main: p.small ? 'Loslassen: strecken' : 'Salto', second: p.grabbing ? 'Loslassen!' : 'Grab', hint: now ? 'Jetzt loslassen!' : left < 0.5 && p.grabbing ? 'Grab loslassen!' : p.small ? 'Du drehst dich …' : left > 0.9 ? 'Halten: Salto. Stick: drehen!' : 'Gerade landen!', loud: now || (left < 0.5 && p.grabbing), glow: now };
    }
    const next = this.ahead(p);
    const f = COURSE.find((f) => f.kind === 'kicker' && p.s >= f.s && p.s < f.s + f.long && Math.abs(p.x - f.x) < f.w + 0.2);
    if (f) return { ...out, main: p.crouch === null ? out.main : 'Loslassen!', hint: 'An der Kante loslassen!', loud: true, glow: f.s + f.long - p.s < p.v * 0.2 };
    if (!next) return { ...out, hint: 'Ab ins Ziel!' };
    const way = next.s - p.s;
    if (next.kind === 'kicker') return { ...out, hint: p.crouch === null ? 'Gleich die Schanze: halten!' : 'Halten bis zur Kante …', glow: p.crouch === null && way < 14 };
    return { ...out, main: p.crouch === null ? 'Sprung' : 'Loslassen!', hint: way < 12 ? 'Hüpf auf die Schiene!' : 'Such dir eine Schiene aus.', glow: way < 9 && way > 2, loud: way < 9 };
  }
  board(): Board {
    const r = this.rider;
    const score = this.together ? this.sums() : null;
    const top = this.order().filter((p) => this.best(p) > 0).slice(0, 3).map((p, i) => `${i + 1}. ${p.who.name} ${this.best(p)}`).join(' · ');
    const note = this.phase === 'ready' ? `Zwei Läufe, der bessere zählt. ${r.who.name} beginnt!`
      : this.phase === 'over' ? top
        : this.phase === 'vote' ? `${r.who.name}: ${this.now.points} Punkte. Jury, eure Noten!`
          : this.phase === 'marks' ? `${r.who.name}: ${this.now.points} + ${this.now.jury} = ${this.now.points + this.now.jury} Punkte`
            : `${this.round + 1}. Lauf · ${r.who.name}: ${this.now.points}${top ? ` · ${top}` : ''}`;
    return { score, clock: null, note };
  }
  /** As many of each team count as the smaller one has. */
  private sums(): [number, number] {
    const team = (t: 0 | 1) => this.order().filter((p) => p.who.team === t).map((p) => this.best(p));
    const [a, b] = [team(0), team(1)];
    const few = Math.min(a.length, b.length);
    const sum = (l: number[]) => l.slice(0, few).reduce((x, y) => x + y, 0);
    return [sum(a), sum(b)];
  }
  result(): Result {
    const people = this.order().filter((p) => p.who.id > 0);
    const top = (p: Skier) => p.runs.flatMap((r) => r.tricks).sort((a, b) => b.points - a.points)[0];
    const best = [...(people.length ? people : this.players)].sort((a, b) => (top(b)?.points ?? 0) - (top(a)?.points ?? 0))[0];
    const hits = best ? many([best.deeds.hits, 'Schneeballtreffer', 'Schneeballtreffern']) : '';
    const star = best && top(best) ? { id: best.who.id, name: best.who.name, did: `„${top(best)!.name}“ für ${top(best)!.points} Punkte${hits ? ` und ${hits}` : ''}` } : null;
    const score = this.sums();
    const winner = score[0] === score[1] ? this.order()[0]!.who.team : score[0] > score[1] ? 0 : 1;
    const ranks = people.map((p) => ({ id: p.who.id, place: people.filter((o) => this.best(o) > this.best(p)).length + 1, points: this.best(p), text: `${this.best(p)} Punkte` }));
    return { winner: this.together ? (winner as 0 | 1) : null, score, ranks: this.together ? null : ranks, star };
  }

  // ---- The bodies ----

  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      p.body.step(dt, p, { aim: freeride(p, this.time, this.cheers(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.place === 'run' && p.ground && !p.y ? [SLOPE] : null, grip: lying ? 1.5 : 5 });
    }
  }
}
