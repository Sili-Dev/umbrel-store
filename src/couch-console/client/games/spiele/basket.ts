import { aim, type Stance } from './moves.ts';
import { angle, athlete, clamp, COUNTDOWN, FLOOR, GRAVITY, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Grade, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Basketball in a cage in the city. Team 0 plays from left to right. The rules lead, the bodies follow.

export const TIME = 120;
/** How high the ring is, its radius, and how far it is from the fence. */
export const HOOP = 3.3;
export const RIM = 0.42;
export const BEHIND = 1.7;
/** Everything from further away counts three points. */
export const ARC = 6.2;
/** So near a shot becomes a dunk. */
export const NEAR = 3.3;
export const RADIUS = 0.3;
const FALL = 15;
const BODY = 0.5;
const TAP = 0.18;
/** Seconds a team may keep the ball. */
export const KEEP = 14;
const LAST = 60;

export type Mishap = 'hoops' | 'bouncy' | 'puddle';

export interface Baller extends Athlete {
  side: -1 | 1;
  slot: number;
  /** Since when the shot is held, or null. */
  power: number | null;
  /** Presses while a pass is on its way. */
  want: { grade: Grade; left: number } | null;
  /** On the way to the ring with the ball in the hand. */
  slam: { t: number; long: number; from: [number, number]; grade: Grade; oop: boolean } | null;
  /** Cannot lose the ball. */
  sly: number;
  slyLock: number;
  safe: number;
  /** Has just slipped in the puddle, and is careful for a while. */
  wet: number;
  trick: { kind: string; t: number; long: number; mx: number; mz: number } | null;
  stick: [number, number];
  /** Baskets in a row without one of the others. From two on it is hot. */
  row: number;
  deeds: { points: number; assists: number; steals: number; blocks: number; dunks: number };
}
export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  was: [number, number, number];
  owner: Baller | null;
  last: Baller | null;
  before: Baller | null;
  to: Baller | null;
  /** Whoever had it last does not get it for a moment. */
  free: number;
  /** On its way to the ring: known from the start whether it goes in. */
  shot: { t: number; long: number; good: boolean; worth: 2 | 3; grade: Grade } | null;
}

export class Basketball implements Game {
  players: Baller[];
  long: number;
  wide: number;
  size: number;
  ball: Ball;
  phase: 'ready' | 'face' | 'play' | 'goal' | 'over' = 'ready';
  t = 0;
  time = 0;
  clock = TIME;
  extraTime: number | null = null;
  score: [number, number] = [0, 0];
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  /** Sideways, for both rings: they wander while something is wrong with them. */
  shift = 0;
  puddle: { x: number; z: number } | null = null;
  cloud: { side: -1 | 1; left: number } | null = null;
  goal: { team: 0 | 1; by: Baller; with: Baller | null; worth: number; how: string } | null = null;
  /** How long one team has had the ball. */
  held: { team: 0 | 1; t: number } = { team: 0, t: 0 };
  chaser: [Baller | null, Baller | null] = [null, null];
  private when: number;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.size = Math.max(2, who.filter((w) => w.team === 0).length, who.filter((w) => w.team === 1).length);
    this.long = 9 + this.size * 1.1;
    this.wide = 5.2 + this.size * 0.55;
    const slots = [0, 0];
    this.players = who.map((w) => ({
      ...athlete(w), side: w.team ? 1 : -1, slot: slots[w.team]!++, power: null, want: null, slam: null, sly: 0, slyLock: 0, safe: 0, wet: 0, trick: null, stick: [0, 0], row: 0,
      deeds: { points: 0, assists: 0, steals: 0, blocks: 0, dunks: 0 },
    }));
    this.ball = { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, was: [0, 1, 0], owner: null, last: null, before: null, to: null, free: 0, shot: null };
    this.when = mishaps ? 20 + rng() * 30 : Infinity;
    this.line(null);
    this.flesh(0);
  }

  /** The ring a team shoots at. */
  ring(team: 0 | 1): [number, number] {
    return [(team ? -1 : 1) * (this.long - BEHIND), this.shift];
  }
  far(p: Baller) {
    const [x, z] = this.ring(p.who.team);
    return Math.hypot(x - p.x, z - p.z);
  }
  able(p: Baller) {
    return p.state === 'free' && !p.slam;
  }
  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.8) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Basketball['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  /** Everyone at their place. `team` has the ball; without one it is thrown up in the middle. */
  private line(team: 0 | 1 | null) {
    for (const p of this.players) {
      const ours = team === p.who.team;
      const spot = team === null ? [[1.2, 0], [4, -2.6], [4, 2.6], [6.5, 0]] : ours ? [[this.long - 4.5, 0], [2.5, -3], [2.5, 3], [-1.5, 0]] : [[1.5, 0], [3.5, -2.8], [3.5, 2.8], [6, 0]];
      const [x, z] = spot[p.slot]!;
      Object.assign(p, { x: p.side * x!, z, y: 0, vx: 0, vy: 0, vz: 0, heading: p.side < 0 ? 0 : Math.PI, ground: FLOOR, air: 0, state: 'free', act: null, power: null, want: null, slam: null, trick: null, sly: 0, safe: 0, glide: 0, idle: 9, lock: 0 });
      p.body.fresh = true;
    }
    const owner = team === null ? null : (this.players.find((p) => p.who.team === team) ?? null);
    Object.assign(this.ball, { x: owner?.x ?? 0, y: owner ? 1 : 2, z: 0, vx: 0, vy: 0, vz: 0, owner, last: owner, before: null, to: null, free: 0, shot: null });
    this.ball.was = [this.ball.x, this.ball.y, 0];
    this.held = { team: team ?? 0, t: 0 };
    this.cloud = null;
    this.goal = null;
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    const on = this.phase === 'play';
    if (on) {
      if (this.extraTime === null) this.clock = Math.max(0, this.clock - dt);
      else this.extraTime += dt;
      if (TIME - this.clock > this.when && !this.mishap) this.trouble((['hoops', 'bouncy', 'puddle'] as const)[Math.floor(this.rng() * 3)]!);
      if (this.cloud && (this.cloud.left -= dt) < 0) this.cloud = null;
      this.choose();
    }
    if (this.mishap === 'hoops') this.shift = Math.sin((TIME - this.clock + (this.extraTime ?? 0) - this.when) * 0.9) * this.wide * 0.45;
    this.players.forEach((p, i) => this.move(p, on ? (inputs[i] ?? REST) : REST, dt));
    this.bump();
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('play');
      Object.assign(this.ball, { vy: 7.5, free: 0.35 });
      this.shout('whistle', { x: 0, z: 0 });
    } else if (this.phase === 'face' && this.t >= 0.9) this.go('play');
    else if (this.phase !== 'ready') this.fly(dt);
    if (this.phase === 'play') this.clocked(dt);
    else if (this.phase === 'goal' && this.t > 1.9) {
      const next = this.goal!.team ? 0 : 1;
      this.line(next);
      this.go('face');
    }
    this.flesh(dt);
  }
  private clocked(dt: number) {
    const o = this.ball.owner;
    if (o) {
      if (o.who.team !== this.held.team) this.held = { team: o.who.team, t: 0 };
      this.held.t += dt;
      if (this.held.t > KEEP && !o.slam && o.power === null) {
        this.shout('whistle', o, 'Zu lange gewartet!', 1.2);
        this.line(o.who.team ? 0 : 1);
        return this.go('face');
      }
    }
    // A ball that is in the air may still go in.
    if (this.ball.shot || this.players.some((p) => p.slam)) return;
    if (this.extraTime === null) {
      if (this.clock > 0) return;
      if (this.score[0] !== this.score[1]) return this.end();
      this.extraTime = 0;
      this.shout('horn', { x: 0, z: 0 }, 'Der nächste Korb gewinnt!', 1.6, 3);
    } else if (this.extraTime > LAST) {
      this.score[this.ball.x > 0 ? 0 : 1]++;
      this.end();
    }
  }
  private end() {
    this.go('over');
    for (const p of this.players) Object.assign(p, { power: null, want: null, slam: null, trick: null });
    this.shout('final', { x: 0, z: 0 });
  }
  get winner(): 0 | 1 | null {
    return this.phase === 'over' ? (this.score[0] >= this.score[1] ? 0 : 1) : null;
  }

  trouble(m: Mishap) {
    this.mishap = m;
    if (m === 'hoops') this.when = TIME - this.clock + (this.extraTime ?? 0);
    if (m === 'puddle') this.puddle = { x: (this.rng() - 0.5) * 4, z: (this.rng() - 0.5) * 4 };
    this.shout('mishap', { x: 0, z: 0 }, { hoops: 'Die Körbe wandern!', bouncy: 'Flummi-Ball!', puddle: 'Pfütze! Rutschig!' }[m], 1.5, 3);
  }

  // ---- The players ----

  private choose() {
    const b = this.ball;
    for (const team of [0, 1] as const) {
      const cost = (p: Baller) => {
        if (b.owner === p) return -9;
        if (b.to === p) return -5;
        const [x, z] = b.shot ? this.ring(b.shot && b.last ? b.last.who.team : 0) : [b.x + b.vx * 0.4, b.z + b.vz * 0.4];
        return Math.hypot(x - p.x, z - p.z) - (this.chaser[team] === p ? 1.2 : 0);
      };
      const mine = this.players.filter((p) => p.who.team === team && this.able(p));
      this.chaser[team] = mine.length ? mine.reduce((a, o) => (cost(o) < cost(a) ? o : a)) : null;
    }
  }
  /** Where the ball can be had. */
  meet(p: Baller): [number, number] {
    const b = this.ball;
    if (b.shot) {
      const [x, z] = this.ring(b.last!.who.team);
      return [x - Math.sign(x) * 1.3, z];
    }
    let t = 0;
    for (let i = 0; i < 4; i++) t = Math.min(1.3, Math.hypot(b.x + b.vx * t - p.x, b.z + b.vz * t - p.z) / this.speed(p));
    return [clamp(b.x + b.vx * t, -this.long + 0.5, this.long - 0.5), clamp(b.z + b.vz * t, -this.wide + 0.5, this.wide - 0.5)];
  }
  /** A good place for someone who is not after the ball. */
  post(p: Baller): [number, number] {
    const b = this.ball;
    const team = p.who.team;
    const mates = this.players.filter((o) => o.who.team === team && o !== this.chaser[team]);
    const i = Math.max(0, mates.indexOf(p));
    const lead = b.owner ?? b.last;
    if (lead?.who.team === team) {
      // Spread out around the ring, away from the ball; now and then someone cuts to it.
      const [x] = this.ring(team);
      const other = b.z > 0 ? -1 : 1;
      const cut = Math.sin(this.time * 0.9 + p.slot * 2.1) > 0.45;
      const back = -Math.sign(x);
      return ([[x + back * (cut ? 1.6 : 4.4), other * (cut ? 0.7 : this.wide * 0.6)], [x + back * 5.8, b.z * -0.2 + other * 1.2], [x + back * (cut ? 5 : 2), -other * this.wide * 0.72]] as [number, number][])[i] ?? [0, 0];
    }
    // Between one of the others and the ring.
    const foes = this.players.filter((o) => o.who.team !== team && o !== b.owner);
    const foe = foes[i % Math.max(1, foes.length)];
    const [x, z] = this.ring(team ? 0 : 1);
    return foe ? [foe.x + (x - foe.x) * 0.3, foe.z + (z - foe.z) * 0.3] : [x * 0.7, 0];
  }
  private help(p: Baller): [number, number] {
    const to = this.ball.owner === p ? this.ring(p.who.team) : p === this.chaser[p.who.team] ? this.meet(p) : this.post(p);
    const [dx, dz] = [to[0] - p.x, to[1] - p.z];
    const d = Math.hypot(dx, dz);
    if (d < (this.ball.owner === p ? 2.6 : 0.4)) return [0, 0];
    const k = (Math.min(1, d) * HELP.pace) / d;
    return [dx * k, dz * k];
  }
  speed(p: Baller) {
    return 6.2 * (0.8 + 0.2 * p.char.speed) * (this.ball.owner === p ? 0.9 : 1) * (p.power !== null ? 0.35 : 1);
  }
  hot(p: Baller) {
    return p.row >= 2;
  }
  bar(p: Baller) {
    if (p.power === null || p.power < TAP) return 0;
    // From far away it goes faster.
    const k = ((p.power - TAP) / Math.max(0.42, 0.72 - this.far(p) * 0.02)) % 2;
    return k > 1 ? 2 - k : k;
  }

  private move(p: Baller, q: Input, dt: number) {
    for (const k of ['lock', 'sly', 'slyLock', 'safe', 'wet'] as const) p[k] = Math.max(0, p[k] - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (p.want && (p.want.left -= dt) < 0) p.want = null;
    if (this.phase === 'play') p.charge = Math.min(1, p.charge + dt * 0.014);
    p.stick = [q.mx, q.mz];
    if (p.slam) return this.slamming(p, dt);
    const mine = this.ball.owner === p;
    if (p.state === 'down') {
      const k = Math.exp(-dt * 4);
      [p.vx, p.vz] = [p.vx * k, p.vz * k];
      if ((p.t -= dt) <= 0) Object.assign(p, { state: 'free', safe: 0.8 });
    } else {
      let [mx, mz] = [q.mx, q.mz];
      p.idle = mx || mz ? 0 : p.idle + dt;
      if (q.help && p.idle > HELP.after) [mx, mz] = this.help(p);
      let v = this.speed(p);
      let grip = p.ground ? 11 : 1.5;
      const k = p.trick;
      if (k) {
        k.t += dt;
        if (k.kind === 'sturm' || k.kind === 'rutschen') [mx, mz, v, grip] = [k.mx, k.mz, 11.5, 12];
        else v *= 1.4;
        if (k.t > k.long) p.trick = null;
      }
      const s = 1 - Math.exp(-dt * grip);
      p.vx += (mx * v - p.vx) * s;
      p.vz += (mz * v - p.vz) * s;
      if (this.phase === 'play') this.buttons(p, q, mine, dt);
      if (p.slam) return;
      const u = this.puddle;
      if (u && p.ground && !p.trick && !p.wet && Math.hypot(p.vx, p.vz) > 3.4 && Math.hypot(p.x - u.x, p.z - u.z) < 1.1) {
        this.topple(p, p.vx, p.vz, 0.9);
        p.wet = 9;
        this.shout('slip', p, 'Platsch!', 1.1, 1.5);
      }
    }
    if (!p.ground) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      p.air += dt;
      if (p.y <= 0) {
        Object.assign(p, { y: 0, vy: 0, air: 0, ground: FLOOR });
        this.shout('land', p);
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.x = clamp(p.x, -this.long + BODY, this.long - BODY);
    p.z = clamp(p.z, -this.wide + BODY, this.wide - BODY);
    const run = Math.hypot(p.vx, p.vz);
    const [rx, rz] = this.ring(p.who.team);
    const to = p.power !== null ? Math.atan2(rz - p.z, rx - p.x) : run > 1.4 ? Math.atan2(p.vz, p.vx) : mine ? Math.atan2(rz - p.z, rx - p.x) : Math.atan2(this.ball.z - p.z, this.ball.x - p.x);
    if (p.state === 'free') turnTo(p, to, dt * 12);
  }

  private buttons(p: Baller, q: Input, mine: boolean, dt: number) {
    const b = this.ball;
    if (q.extra) this.extra(p, mine);
    if (p.slam) return;
    if (b.owner === p && mine) {
      if (q.main && p.power === null) p.power = 0;
      if (p.power !== null) {
        p.power += dt;
        if (!q.mainUp && p.power < 2.2) return;
        const bar = this.bar(p);
        const tap = p.power < TAP;
        p.power = null;
        if (tap) return this.pass(p);
        const hot = this.hot(p) ? 0.12 : 0;
        const grade: Grade = bar > 0.8 - hot ? 2 : bar > 0.45 - hot ? 1 : 0;
        if (this.far(p) < NEAR) this.jam(p, grade, false);
        else this.shoot(p, grade);
        return;
      }
      if (q.second && !p.slyLock) {
        const [ax, az] = [Math.cos(p.heading), Math.sin(p.heading)];
        const [mx, mz] = p.stick;
        const s = Math.sign(ax * mz - az * mx) || (this.rng() < 0.5 ? -1 : 1);
        Object.assign(p, { sly: 0.5, slyLock: 1.3, vx: p.vx * 0.6 - az * s * 7, vz: p.vz * 0.6 + ax * s * 7, act: { move: 'dodge', t: 0, long: 0.35 } });
        this.shout('dodge', p);
        // Whoever was about to grab it, trips over their own feet.
        for (const o of this.players) if (o.who.team !== p.who.team && o.act?.move === 'poke' && Math.hypot(o.x - p.x, o.z - p.z) < 2) {
          this.topple(o, 0, 0, 0.8);
          this.shout('trip', o, 'Ausgetrickst!', 1.1);
          this.fill(p, 0.15);
        }
      }
      return;
    }
    p.power = null;
    if (q.second && p.ground) {
      Object.assign(p, { vy: 7.8, ground: null, air: 0 });
      this.shout('hop', p);
    }
    if (!q.main || p.lock) return;
    const s = b.to === p && !b.owner ? this.due(p) : null;
    if (s !== null && s < 0.42) {
      p.want = { grade: s < 0.16 ? 2 : s < 0.3 ? 1 : 0, left: s + 0.2 };
      p.lock = 0.4;
    } else this.grab(p);
  }
  /** Seconds until a pass arrives. */
  due(p: Baller) {
    const b = this.ball;
    const [dx, dz] = [p.x - b.x, p.z - b.z];
    const d = Math.hypot(dx, dz);
    const v = ((b.vx - p.vx) * dx + (b.vz - p.vz) * dz) / (d || 1);
    return v > 1.5 ? Math.max(0, d - 0.7) / v : null;
  }
  /** A hand after the ball of someone else. */
  private grab(p: Baller) {
    Object.assign(p, { lock: 0.75, act: { move: 'poke', t: 0, long: 0.35 } });
    this.shout('swish', p);
    const o = this.ball.owner;
    if (!o || o.who.team === p.who.team || o.slam || o.trick || o.sly || Math.hypot(o.x - p.x, o.z - p.z) > 1.75) return;
    // Harder while it is held up for a shot.
    if (this.rng() > (o.power !== null ? 0.2 : 0.38)) return;
    o.lock = 0.6;
    p.deeds.steals++;
    this.fill(p, 0.18);
    this.shout('steal', p, 'Geklaut!', 1);
    this.take(p);
  }
  private take(p: Baller) {
    const b = this.ball;
    if (b.last !== p) b.before = b.last;
    if (b.owner) b.owner.power = null;
    if (b.last && b.last.who.team !== p.who.team) this.held.t = 0;
    Object.assign(b, { owner: p, last: p, to: null, shot: null, vx: 0, vy: 0, vz: 0 });
    const w = p.want;
    p.want = null;
    if (!w) return;
    if (this.far(p) < 4.6) this.jam(p, w.grade, true);
    else this.shoot(p, w.grade, true);
  }
  private fill(p: Baller, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  // ---- Passing and shooting ----

  private loose(p: Baller) {
    const b = this.ball;
    Object.assign(b, { owner: null, before: b.last === p ? b.before : b.last, last: p, to: null, shot: null, free: 0.3, x: p.x + Math.cos(p.heading) * 0.35, z: p.z + Math.sin(p.heading) * 0.35, y: p.y + 1.6 });
    return b;
  }
  private pass(p: Baller) {
    const [mx, mz] = p.stick;
    const pointed = Math.hypot(mx, mz) > 0.3;
    const way = pointed ? Math.atan2(mz, mx) : p.heading;
    const mate = this.players.filter((o) => o !== p && o.who.team === p.who.team && this.able(o)).map((o) => {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      return { o, d, cost: Math.abs(angle(way, Math.atan2(o.z - p.z, o.x - p.x))) * (pointed ? 4 : 1) + Math.abs(d - 5) * 0.15 };
    }).sort((a, b) => a.cost - b.cost)[0];
    const b = this.loose(p);
    p.act = { move: 'set', t: 0, long: 0.3 };
    this.shout('pass', p);
    if (!mate) {
      Object.assign(b, { vx: Math.cos(way) * 9, vz: Math.sin(way) * 9, vy: 3 });
      return;
    }
    const v = clamp(8 + mate.d * 0.45, 9, 14);
    const t = mate.d / v;
    const [x, z] = [mate.o.x + mate.o.vx * t * 0.8, mate.o.z + mate.o.vz * t * 0.8];
    Object.assign(b, { to: mate.o, vx: (x - b.x) / t, vz: (z - b.z) / t, vy: (1.5 - b.y) / t + (FALL * t) / 2 });
  }
  /** How much someone of the others is in the way, 0 to 1. */
  private pressed(p: Baller) {
    return Math.max(0, ...this.players.filter((o) => o.who.team !== p.who.team && o.state === 'free').map((o) => clamp(1.6 - Math.hypot(o.x - p.x, o.z - p.z) * 0.7, 0, 1)));
  }
  private shoot(p: Baller, grade: Grade, direct = false, sure = false) {
    const d = this.far(p);
    const fog = this.cloud && this.cloud.side === -p.side;
    const chance = [0.12, 0.68 - Math.max(0, d - 4) * 0.045, 1][grade]! * (fog ? 0.25 : 1) - (grade === 2 ? 0 : this.pressed(p) * 0.3);
    const b = this.loose(p);
    b.y = p.y + 2.3;
    const long = 0.62 + d * 0.055;
    b.shot = { t: 0, long, good: sure || this.rng() < chance, worth: d > ARC ? 3 : 2, grade };
    const [x, z] = this.ring(p.who.team);
    // What does not go in hits the ring.
    const a = this.rng() * 6.28;
    const off = b.shot.good ? 0 : RIM * (grade ? 1.05 : 1.7);
    // The ring may wander on meanwhile.
    Object.assign(b, { vx: (x + Math.cos(a) * off - b.x) / long, vz: (z + Math.sin(a) * off - b.z) / long, vy: (HOOP + 0.1 - b.y) / long + (FALL * long) / 2 });
    if (p.ground) Object.assign(p, { vy: 5, ground: null, air: 0 });
    p.act = { move: 'set', t: 0, long: 0.4 };
    this.fill(p, 0.03 + grade * 0.04 + (direct ? 0.1 : 0));
    this.shout('shoot', p, direct && grade === 2 ? 'Direktwurf!' : grade === 2 ? 'Perfekt!' : '', 0.8 + grade * 0.2, 2.6);
  }
  /** Up to the ring with the ball in the hand. */
  private jam(p: Baller, grade: Grade, oop: boolean) {
    Object.assign(p, { slam: { t: 0, long: 0.34 + this.far(p) * 0.06, from: [p.x, p.z], grade, oop }, power: null, trick: null, ground: null, act: null });
    this.shout('hop', p, oop ? 'Alley-Oop!' : '', 1.3, 2.4);
  }
  private slamming(p: Baller, dt: number) {
    const m = p.slam!;
    m.t += dt;
    const [x, z] = this.ring(p.who.team);
    const k = clamp(m.t / m.long, 0, 1);
    const [ex, ez] = [x + p.side * 0.75, z];
    [p.x, p.z] = [m.from[0] + (ex - m.from[0]) * k, m.from[1] + (ez - m.from[1]) * k];
    p.y = Math.sin(k * Math.PI * 0.6) * 1.75;
    turnTo(p, Math.atan2(z - p.z, x - p.x), dt * 16);
    if (k > 0.72 && p.act?.move !== 'smash') p.act = { move: 'smash', t: 0, long: 0.4 };
    if (k < 1) return;
    p.slam = null;
    Object.assign(p, { vx: p.side * 1.5, vz: 0, vy: 0, air: 0.4 });
    const wall = this.players.find((o) => o.who.team !== p.who.team && !o.ground && o.y > 0.35 && o.state === 'free' && Math.hypot(o.x - p.x, o.z - p.z) < 1.7);
    const b = this.loose(p);
    if (wall && !(m.oop && m.grade === 2)) return this.swat(wall, p);
    const fog = this.cloud && this.cloud.side === -p.side;
    if (this.rng() < [0.5, 0.85, 1][m.grade]! * (fog ? 0.4 : 1)) {
      p.deeds.dunks++;
      Object.assign(b, { x, z, y: HOOP, vx: 0, vz: 0, vy: -7 });
      this.shout('dunk', { x, z, y: HOOP - 1.8 }, m.oop ? 'Alley-Oop!' : 'Dunking!', 1.7);
      if (this.size < 4) this.drama = 0.35;
      this.basket(p, 2, m.oop ? 'Alley-Oop' : 'Dunking');
    } else {
      Object.assign(b, { x: x + p.side * 0.5, z, y: HOOP + 0.2, vx: p.side * (2 + this.rng() * 3), vz: (this.rng() - 0.5) * 6, vy: 4 });
      this.shout('rim', b, 'Abgerutscht!', 1, 0);
    }
  }
  private swat(o: Baller, p: Baller) {
    const b = this.ball;
    Object.assign(b, { shot: null, to: null, last: o, before: null, free: 0.25, vx: p.side * (4 + this.rng() * 4), vz: (this.rng() - 0.5) * 9, vy: 2 });
    o.deeds.blocks++;
    this.fill(o, 0.25);
    o.act = { move: 'block', t: 0, long: 0.3 };
    this.shout('block', o, 'Geblockt!', 1.4, 2.4);
  }
  private basket(p: Baller, worth: 2 | 3, how: string) {
    const { team } = p.who;
    const b = this.ball;
    this.score[team] += worth;
    p.deeds.points += worth;
    p.row++;
    for (const o of this.players) if (o.who.team !== team) o.row = 0;
    const help = b.before && b.before !== p && b.before.who.team === team ? b.before : null;
    if (help) {
      help.deeds.assists++;
      this.fill(help, 0.15);
    }
    this.fill(p, 0.12);
    this.goal = { team, by: p, with: help, worth, how };
    for (const o of this.players) Object.assign(o, { power: null, want: null, trick: null });
    this.shout('goal', { x: b.x, z: b.z }, how ? '' : worth === 3 ? 'Dreier!' : 'Korb!', 1.5, 3.6);
    if (p.row === 2) this.shout('hot', p, 'Läuft heiß!', 1.3, 2.6);
    if (this.extraTime !== null) this.end();
    else this.go('goal');
  }

  // ---- The ball ----

  private fly(dt: number) {
    const b = this.ball;
    b.was = [b.x, b.y, b.z];
    b.free = Math.max(0, b.free - dt);
    const o = b.owner;
    if (o) {
      const [c, s] = [Math.cos(o.heading), Math.sin(o.heading)];
      const up = o.slam || o.power !== null;
      const [ax, az] = up ? [0.3, 0.15] : [0.55, 0.42];
      const k = 1 - Math.exp(-dt * 28);
      // Never through the fence.
      const [mx, mz] = [this.long - RADIUS, this.wide - RADIUS];
      b.x += (clamp(o.x + c * ax - s * az, -mx, mx) - b.x) * k;
      b.z += (clamp(o.z + s * ax + c * az, -mz, mz) - b.z) * k;
      // Dribbling, without the ball ever being really away.
      const y = up ? o.y + (o.slam ? 2.4 : 2) : o.y + RADIUS + Math.abs(Math.sin(this.time * 8.5)) * 0.75;
      b.y += (y - b.y) * (up ? k : 1 - Math.exp(-dt * 60));
      return;
    }
    if (b.shot) this.guided(dt);
    else {
      b.vy -= FALL * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const lively = this.mishap === 'bouncy' ? 0.97 : 0.7;
      if (b.y < RADIUS) {
        b.y = RADIUS;
        if (b.vy < -1.5) this.shout('bounce', b, '', clamp(-b.vy / 9, 0.3, 1), 0);
        b.vy = b.vy < -1 ? -b.vy * lively : 0;
        b.vx *= 0.88;
        b.vz *= 0.88;
        // Whoever it was meant for has missed it.
        b.to = null;
      }
      // The fence throws it back.
      for (const [n, v, m] of [['x', 'vx', this.long - RADIUS], ['z', 'vz', this.wide - RADIUS]] as const) if (Math.abs(b[n]) > m) {
        b[n] = Math.sign(b[n]) * m;
        if (Math.abs(b[v]) > 3) this.shout('fence', b, '', 0.8, 0);
        b[v] *= -0.7;
      }
    }
    if (this.phase === 'play' && !b.owner) this.caught();
  }
  /** A shot flies as it was thrown, up to the ring. */
  private guided(dt: number) {
    const b = this.ball;
    const s = b.shot!;
    const p = b.last!;
    s.t += dt;
    b.vy -= FALL * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    // Only while it still rises can someone reach it.
    if (s.t < s.long * 0.5) {
      const o = this.players.find((o) => o.who.team !== p.who.team && !o.ground && o.y > 0.25 && o.state === 'free' && Math.hypot(o.x - b.x, o.z - b.z) < 0.85 && b.y < o.y + 2.7);
      if (o) return this.swat(o, p);
    }
    if (s.t < s.long) return;
    b.shot = null;
    const [x, z] = this.ring(p.who.team);
    // A ring that wanders is hit a little less easily.
    if (s.good && Math.hypot(b.x - x, b.z - z) < RIM * (s.grade === 2 ? 3 : 1.6)) {
      Object.assign(b, { x, z, vx: 0, vz: 0, vy: -5 });
      this.basket(p, s.worth, '');
      return;
    }
    const a = Math.atan2(b.z - z, b.x - x);
    const v = 2 + this.rng() * 2.6;
    Object.assign(b, { vx: Math.cos(a) * v + p.side * 1.6, vz: Math.sin(a) * v, vy: 4 + this.rng() * 2, free: 0 });
    this.shout('rim', b, '', 1, 0);
  }
  /** Whoever is at the ball has it. */
  private caught() {
    const b = this.ball;
    if (b.shot) return;
    let best: Baller | null = null;
    let near = 9;
    for (const p of this.players) {
      if (!this.able(p) || p.lock > 0.4 || (b.free > 0 && (b.last === p || !b.last)) || b.y > p.y + 2.35) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      const far = b.to === p ? 1.05 : b.to && b.to.who.team !== p.who.team ? 0.55 : 0.85;
      if (d < far && d < near) [best, near] = [p, d];
    }
    if (!best) return;
    if (b.to && b.to.who.team !== best.who.team) {
      best.deeds.steals++;
      this.fill(best, 0.15);
      this.shout('steal', best, 'Abgefangen!', 1);
    } else this.shout('catch', best);
    this.take(best);
  }

  // ---- Bodies against each other ----

  private topple(p: Baller, vx: number, vz: number, t = 1.1) {
    if (this.ball.owner === p) {
      const b = this.loose(p);
      Object.assign(b, { y: 1, vx: vx * 0.5 + (this.rng() - 0.5) * 3, vz: vz * 0.5 + (this.rng() - 0.5) * 3, vy: 3 });
    }
    Object.assign(p, { state: 'down', t, vx, vz, power: null, want: null, slam: null, trick: null, act: null, sly: 0 });
    p.body.shove(vx * 0.4, 3.2, vz * 0.4);
  }
  private bump() {
    const list = this.players;
    for (const p of list) for (const o of list) {
      if (p === o || p.slam || o.slam || p.state === 'down' || o.state === 'down' || p.trick?.kind === 'tauchen' || o.trick?.kind === 'tauchen') continue;
      const [dx, dz] = [o.x - p.x, o.z - p.z];
      const d = Math.hypot(dx, dz) || 0.01;
      const rush = p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen';
      if (rush && o.who.team !== p.who.team && d < 1.3 && !o.safe && !o.trick) {
        const had = this.ball.owner === o;
        this.topple(o, (dx / d) * 7, (dz / d) * 7);
        if (had) {
          p.deeds.steals++;
          this.take(p);
        }
        this.shout('bump', o, 'Weggefegt!', 1.3, 1.5);
        continue;
      }
      if (d >= BODY * 2) continue;
      const k = (BODY * 2 - d) * 0.5;
      [p.x, p.z, o.x, o.z] = [p.x - (dx / d) * k, p.z - (dz / d) * k, o.x + (dx / d) * k, o.z + (dz / d) * k];
    }
  }

  // ---- The specials ----

  private extra(p: Baller, mine: boolean) {
    if (p.charge < 1 || p.trick || !this.able(p)) return;
    const b = this.ball;
    const [sx, sz] = Math.hypot(...p.stick) > 0.3 ? p.stick : [Math.cos(p.heading), Math.sin(p.heading)];
    const l = Math.hypot(sx, sz) || 1;
    const use = (kind = 'trick') => {
      p.charge = 0;
      p.power = null;
      this.shout(kind, p, `${EXTRAS[p.who.char]!.name.basket}!`, 1.2, 1.9);
    };
    const long = (kind: string, t: number) => {
      p.trick = { kind, t: 0, long: t, mx: sx / l, mz: sz / l };
      p.act = { move: kind, t: 0, long: Math.min(t, kind === 'tauchen' ? 1.28 : 9) };
    };
    const theirs = !mine && b.owner?.who.team !== p.who.team && !b.owner?.slam;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    const steal = () => {
      p.want = null;
      if (b.owner) p.deeds.steals++;
      this.take(p);
      p.sly = 0.9;
    };
    switch (p.char.special) {
      case 'zunge':
        if (!theirs || d > 7) return;
        use();
        p.heading = Math.atan2(b.z - p.z, b.x - p.x);
        p.act = { move: 'zunge', t: 0, long: 0.5 };
        return steal();
      case 'sturm':
        use();
        return long('sturm', 0.7);
      case 'list': {
        // Gone, and there again: before the ring, or behind whoever has the ball.
        if (!mine && (!theirs || !b.owner)) return;
        use();
        this.shout('puffcloud', p, '', 1, 0.8);
        const [x, z] = this.ring(p.who.team);
        const o = b.owner!;
        if (mine) [p.x, p.z] = [x + p.side * 2.2, clamp(z + Math.sign(p.z || 1) * 0.8, -this.wide + 1, this.wide - 1)];
        else {
          [p.x, p.z] = [clamp(o.x - Math.cos(o.heading) * 0.9, -this.long + 1, this.long - 1), clamp(o.z - Math.sin(o.heading) * 0.9, -this.wide + 1, this.wide - 1)];
          steal();
        }
        [b.x, b.z] = [p.x, p.z];
        p.sly = 0.9;
        this.shout('puffcloud', p, '', 1, 0.8);
        return;
      }
      case 'tauchen':
        use();
        return long('tauchen', 1.7);
      case 'pups':
        use('cloud');
        this.cloud = { side: p.side, left: 8 };
        p.act = { move: 'pups', t: 0, long: 0.5 };
        return;
      case 'dusche':
        if (!mine && !(theirs && d < 5)) return;
        use('spray');
        if (!mine) steal();
        this.shoot(p, 2, false, true);
        p.act = { move: 'dusche', t: 0, long: 0.5 };
        return;
      case 'flatter':
        // A dunk from far away.
        if (!mine) return;
        use();
        this.jam(p, 2, true);
        p.slam!.long = 0.4 + this.far(p) * 0.07;
        return;
      case 'rutschen':
        use();
        long('rutschen', 0.8);
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.2;
  }
  get wild() {
    return this.phase !== 'over' && (this.clock < 20 || this.extraTime !== null);
  }
  tag(p: Baller) {
    return { bars: [p.charge], full: p.charge >= 1, turn: this.ball.owner === p };
  }
  cheers(p: Baller) {
    const won = this.phase === 'goal' ? this.goal!.team : this.phase === 'over' ? this.winner : null;
    return won === p.who.team && p.state !== 'down' && !!p.ground;
  }
  says(p: Baller): Says {
    const mine = this.ball.owner === p;
    const near = this.far(p) < NEAR;
    const out: Says = { main: mine ? (near ? 'Dunk' : 'Wurf') : 'Klauen', second: mine ? 'Haken' : 'Sprung', hint: '', loud: false, glow: false };
    if (this.phase === 'goal') return { ...out, hint: this.goal!.by === p ? 'Dein Korb!' : '' };
    if (this.phase !== 'play') return out;
    if (p.state === 'down') return { ...out, hint: 'Uff! Gleich stehst du wieder.' };
    if (p.power !== null && p.power >= TAP) return { ...out, hint: 'Loslassen, wenn der Balken fast voll ist!', loud: true, glow: true };
    if (mine) return { ...out, hint: near ? 'Halten und loslassen: Dunk!' : 'Tippen: Pass. Halten: Wurf.', loud: true, glow: true };
    if (this.ball.to === p) return { ...out, main: this.far(p) < 4.6 ? 'Alley-Oop' : 'Direktwurf', hint: 'Der Pass kommt zu dir!', loud: true, glow: true };
    if (this.hot(p)) return { ...out, hint: 'Du bist heiß! Der Balken verzeiht mehr.' };
    return out;
  }
  board(): Board {
    const g = this.goal;
    const left = Math.ceil(KEEP - this.held.t);
    const note = this.phase === 'goal' && g ? `${g.how || (g.worth === 3 ? 'Dreier' : 'Korb')} von ${g.by.who.name}${g.with ? `, Vorlage ${g.with.who.name}` : ''}`
      : this.phase === 'play' && this.ball.owner && left <= 5 ? `${['Rot', 'Blau'][this.held.team]} muss werfen: ${Math.max(0, left)}` : this.extraTime !== null && this.phase === 'play' ? 'Der nächste Korb gewinnt!' : '';
    return { score: [...this.score], clock: this.extraTime === null ? Math.ceil(this.clock) : null, note };
  }
  star(): Baller | null {
    const n = ({ deeds: d }: Baller) => d.points + d.assists * 1.5 + d.steals * 0.7 + d.blocks * 1.5;
    const people = this.players.filter((p) => p.who.id > 0);
    const best = [...(people.length ? people : this.players)].sort((a, b) => n(b) - n(a))[0];
    return best && n(best) > 0 ? best : null;
  }
  result() {
    const s = this.star();
    const d = s?.deeds;
    return { winner: this.winner!, score: this.score, ranks: null, star: s && d ? { id: s.who.id, name: s.who.name, did: many([d.points, 'Punkt', 'Punkten'], [d.dunks, 'Dunk', 'Dunks'], [d.assists, 'Vorlage', 'Vorlagen'], [d.steals, 'geklauten Ball', 'geklauten Bällen'], [d.blocks, 'Block', 'Blocks']) } : null };
  }

  // ---- The bodies ----

  private stance(p: Baller): Stance | null {
    if (p.slam || (p.power !== null && p.power > TAP)) return 'lift';
    return this.ball.owner === p ? 'dribble' : p.ground ? null : 'wall';
  }
  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      if (p.ground) p.body.walk += Math.min(Math.hypot(p.vx, p.vz), 8) * dt * 2.1;
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      const mark = this.phase === 'play' && this.ball.owner !== p && this.ball.owner?.who.team !== p.who.team;
      p.body.step(dt, p, { aim: aim(p, this.time, this.cheers(p), mark, this.stance(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [FLOOR], grip: 5 });
    }
  }
}
