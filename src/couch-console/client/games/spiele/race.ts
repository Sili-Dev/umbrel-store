import type { Block } from '../wrestle/arenas.ts';
import { course, edge, fork, ground, LONG, MEET, nearest, on, ramp, ridge, ROUGH, SIDE, steep, trail, TRAILS, type Feat } from './mountain.ts';
import { ride } from './moves.ts';
import { athlete, clamp, COUNTDOWN, FLOOR, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Everyone down the mountain at once, on bikes. It begins at the summit, and whoever is first in the village wins.
// There are trails, but nobody has to stay on them.
// How far someone is counts as `s`. The world runs past below them: `z` is only the way to the camera,
// so the bodies stay near the middle however long the course is.

/** Nobody falls back further: the picture is only so big. */
export const REACH = 19;
/** Seconds for one turn in the air. */
export const STUNT = 0.62;
const PULL = 17;
const PACE = 14.6;
const GRIP = 6.5;
/** Seconds one can pedal hard with full breath, and until it is back. */
const [HARD, BACK] = [2.6, 6];
/** After the first one the others have so long. */
const LAST = 14;
/** Points for the places, for teams. */
const WORTH = [10, 8, 6, 5, 4, 3, 2, 1];

const SLOPE = { ...FLOOR, hx: 400, hz: 400 } as Block;

export type Mishap = 'cow' | 'boulder' | 'gust';
export interface Rider extends Athlete {
  s: number;
  /** Height above the ground; `y` is that of the ground as well. */
  up: number;
  /** The trail this one is on or was on last, and whether it is really there. */
  line: number;
  rough: boolean;
  floor: Block;
  v: number;
  /** For pedalling hard, 0 to 1. */
  breath: number;
  /** The big button is held. */
  held: boolean;
  /** Pedalling hard right now. */
  hard: boolean;
  /** Out of breath, for so many seconds. */
  puffed: number;
  boost: number;
  slick: number;
  safe: number;
  ramp: Feat | null;
  /** In the air: how often it has turned, and when it was asked to. */
  stunt: { t: number; n: number } | null;
  trick: { kind: string; t: number; long: number; n: number } | null;
  dizzy: number;
  steer: number;
  tuck: number;
  /** Seconds at the finish, and the place. */
  home: { time: number; place: number } | null;
  deeds: { gates: number; stunts: number; wild: number };
}

export class Race implements Game {
  players: Rider[];
  feats: Feat[];
  phase: 'ready' | 'play' | 'over' = 'ready';
  t = 0;
  time = 0;
  clock = 0;
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  together: boolean;
  /** What the camera follows, and how fast it goes. */
  cam = 0;
  camV = 0;
  /** Where the camera looks across, how much it has to see, and how high the ground is there. */
  look = 0;
  wide = 6;
  high = 0;
  cows: { s: number; x: number; v: number }[] = [];
  boulder: { s: number; x: number; v: number } | null = null;
  gust = 0;
  clouds: { s: number; x: number; left: number; by: Rider }[] = [];
  private when: number;
  private close = false;
  private homes = 0;
  private ended = 0;
  private rng: () => number;
  private bodies: boolean;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, together = false }: Options = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.together = together;
    this.feats = course(rng);
    // Nobody has the better place because of the team.
    const grid = who.map((_, i) => i).sort(() => rng() - 0.5);
    const per = Math.ceil(who.length / 2);
    this.players = who.map((w, i) => {
      const at = grid[i]!;
      const row = Math.floor(at / per);
      return {
        ...athlete(w), ground: SLOPE, heading: -Math.PI / 2, x: ((at % per) - (per - 1) / 2) * 2.6 + row * 0.8, s: -row * 2.2, up: 0, line: 1, rough: false, floor: { ...SLOPE }, v: 0, breath: 1, held: false, hard: false, puffed: 0, boost: 0, slick: 0, safe: 0, ramp: null, stunt: null, trick: null, dizzy: 0, steer: 0, tuck: 0, home: null,
        deeds: { gates: 0, stunts: 0, wild: 0 },
      };
    });
    this.when = mishaps ? 180 + rng() * 480 : Infinity;
    for (const p of this.players) p.z = this.cam - p.s;
    this.settle(0);
    this.flesh(0);
  }

  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 1.7) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Race['phase']) {
    this.phase = phase;
    this.t = 0;
  }
  /** From first to last. */
  order() {
    return [...this.players].sort((a, b) => (a.home?.place ?? 99) - (b.home?.place ?? 99) || b.s - a.s);
  }
  place(p: Rider) {
    return this.order().indexOf(p) + 1;
  }
  /** Can do something. */
  able(p: Rider) {
    return p.state === 'free' && !p.home && !p.trick;
  }
  private rivals(p: Rider) {
    return this.players.filter((o) => o !== p && !o.home && !(this.together && o.who.team === p.who.team));
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    if (this.phase === 'ready' && this.t >= COUNTDOWN) {
      this.go('play');
      this.shout('whistle', { x: 0, z: 0 });
    }
    const on = this.phase === 'play';
    if (on) {
      this.clock += dt;
      this.nature(dt);
    }
    const lead = this.lead();
    this.players.forEach((p, i) => this.move(p, on ? (inputs[i] ?? REST) : REST, dt, lead));
    if (on) this.bump();
    if (on && !this.close && this.lead() > LONG - 7) {
      this.close = true;
      const [a, b] = this.order();
      if (b && a!.s - b.s < 3) this.drama = 0.45;
    }
    this.follow(dt);
    if (on) {
      if (this.homes) this.ended += dt;
      if (this.homes === this.players.length || this.ended > LAST) this.finish();
    }
    this.settle(dt);
    this.flesh(dt);
  }
  private lead() {
    return Math.max(...this.players.map((p) => p.s));
  }
  private follow(dt: number) {
    const s = this.players.map((p) => p.s);
    const lead = Math.max(...s);
    const target = Math.min(LONG + 3, lead - clamp((lead - Math.min(...s)) / 2, 2.5, 9.5));
    const was = this.cam;
    const speed = this.phase === 'ready' || target >= LONG + 3 ? 0 : (this.players.find((p) => p.s === lead)?.v ?? 0);
    if (this.phase === 'ready' && !this.t) this.cam = target;
    this.cam = Math.min(LONG + 3, this.cam + speed * dt + (target - this.cam) * (1 - Math.exp(-dt * 3)));
    this.camV = dt ? (this.cam - was) / dt : 0;
    for (const p of this.players) {
      p.z = this.cam - p.s;
      p.vz = this.camV - p.v;
    }
  }
  /** Onto the ground, wherever that is. */
  private settle(dt: number) {
    for (const p of this.players) p.y = p.floor.top = ground(p.x, p.s);
    for (const p of this.players) p.y += p.up;
    const x = this.players.map((p) => p.x);
    const [a, b] = [Math.min(...x), Math.max(...x)];
    const k = 1 - Math.exp(-dt * 2.2);
    this.look += ((a + b) / 2 - this.look) * k;
    this.wide += ((b - a) / 2 - this.wide) * k;
    this.high += (ground(this.look, this.cam) - this.high) * k;
  }
  private finish() {
    // Whoever is still on the way arrives as they are.
    for (const p of this.order()) if (!p.home) p.home = { time: this.clock, place: ++this.homes };
    for (const p of this.players) Object.assign(p, { trick: null, hard: false });
    this.go('over');
    this.shout('final', { x: 0, z: 0 });
  }

  trouble(m: Mishap) {
    this.mishap = m;
    const lead = this.lead();
    if (m === 'cow') this.cows = [0, 1, 2, 3].map((i) => {
      const s = lead + 42 + i * 13;
      const side = i % 2 ? 1 : -1;
      return { s, x: this.look + side * (2 + this.rng() * 6), v: -side * (0.9 + this.rng()) };
    });
    if (m === 'boulder') this.boulder = { s: this.cam - 22, x: this.look, v: 21 };
    if (m === 'gust') this.gust = 7;
    this.shout('mishap', { x: this.look, y: this.high, z: 0 }, { cow: 'Kühe auf dem Weg!', boulder: 'Achtung, Felsbrocken!', gust: 'Sturmböen!' }[m], 1.5, 3);
  }
  private nature(dt: number) {
    if (!this.mishap && this.lead() > this.when) this.trouble((['cow', 'boulder', 'gust'] as const)[Math.floor(this.rng() * 3)]!);
    this.gust = Math.max(0, this.gust - dt);
    this.clouds = this.clouds.filter((c) => (c.left -= dt) > 0 && c.s > this.cam - 25);
    for (const c of this.cows) {
      c.x += c.v * dt;
      if (Math.abs(c.x - ridge(c.s)) > SIDE - 5) c.v = -Math.sign(c.x - ridge(c.s)) * Math.abs(c.v);
      for (const p of this.players) if (this.solid(p) && Math.abs(p.s - c.s) < 1 && Math.abs(p.x - c.x) < 1.3 && p.up < 1.3) {
        this.fall(p, Math.sign(p.x - c.x) * 4);
        this.shout('moo', p, 'Muh!', 1.4);
      }
    }
    const b = this.boulder;
    if (!b) return;
    b.v = Math.max(b.v, this.camV + 5);
    b.s += b.v * dt;
    // It finds its way to where most of them are.
    const near = this.players.filter((p) => !p.home && p.s > b.s - 2);
    const to = near.length ? near.reduce((n, p) => n + p.x, 0) / near.length : trail(1, b.s + 6);
    b.x += (to - b.x) * (1 - Math.exp(-dt * 0.9));
    for (const p of this.players) if (this.solid(p) && Math.abs(p.s - b.s) < 1.7 && Math.abs(p.x - b.x) < 1.9 && p.up < 2.4) {
      this.fall(p, Math.sign(p.x - b.x || 1) * 9);
      this.shout('bump', p, 'Überrollt!', 1.3);
    }
    if (b.s > this.lead() + 60 || b.s > LONG) this.boulder = null;
  }
  /** Can be hit by what is in the way. */
  private solid(p: Rider) {
    return p.state === 'free' && !p.home && p.safe <= 0 && !['tauchen', 'flatter', 'sturm', 'rutschen'].includes(p.trick?.kind ?? '');
  }

  // ---- One rider ----

  private move(p: Rider, q: Input, dt: number, lead: number) {
    for (const k of ['lock', 'boost', 'slick', 'safe', 'dizzy', 'puffed'] as const) p[k] = Math.max(0, p[k] - dt);
    if (q.main) p.held = true;
    if (q.mainUp) p.held = false;
    p.hard = false;
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (this.phase === 'play' && !p.home) p.charge = Math.min(1, p.charge + dt * (0.022 + (this.place(p) - 1) * 0.004));
    if (this.phase === 'ready') return;
    if (p.home || this.phase === 'over') return this.coast(p, dt);

    const was = p.s;
    const pace = PACE * (0.94 + 0.06 * p.char.speed);
    if (p.state === 'down') {
      p.v += (pace * 0.42 - p.v) * (1 - Math.exp(-dt * 1.6));
      p.vx *= Math.exp(-dt * 2);
      if ((p.t -= dt) <= 0) Object.assign(p, { state: 'free', safe: 1.3, boost: 0.8, v: Math.max(p.v, pace * 0.6) });
    } else {
      const k = p.dizzy > 0 ? -1 : 1;
      let [mx, mz] = [q.mx * k, q.mz];
      p.idle = q.mx || q.mz ? 0 : p.idle + dt;
      // Without the stick it follows the trail, but nothing more.
      if (q.help && p.idle > HELP.after) mx = clamp((trail(p.line, p.s + 9) - p.x) * 0.3, -HELP.pace, HELP.pace);
      if (p.trick) this.tricking(p, dt);
      else this.buttons(p, q, dt);
      if (p.state !== 'free') return;
      const kind = p.trick?.kind;
      p.steer += (mx - p.steer) * (1 - Math.exp(-dt * 10));
      p.tuck += ((mz < -0.5 && !p.hard ? 1 : 0) - p.tuck) * (1 - Math.exp(-dt * 8));
      const way = on(p.x, p.s);
      p.rough = way === null;
      // At a fork it is the one that is nearest, and later the one that was chosen.
      if (way !== null && fork(p.s).wide > 0.3) p.line = way;
      else if (way === null) p.line = nearest(p.x, p.s);
      // Whoever is behind has the wind in their back; the first one breaks it.
      const gap = lead - p.s;
      let want = pace * (gap > 0.1 ? 1 + clamp(gap / REACH, 0, 1) * 0.15 : 0.97) * (0.95 + steep(p.s) * 0.16) * (1 + p.tuck * (0.03 + steep(p.s) * 0.08)) * (mz > 0.4 ? 0.62 : 1) * (1 - Math.abs(p.steer) * 0.05);
      if (p.rough && p.ground && kind !== 'tauchen') {
        want *= ROUGH;
        p.deeds.wild += p.v * dt;
      } else if (way !== null) want *= TRAILS[way]!.pace;
      // Up a hump and down again
      if (p.ground) want *= 1 - (ground(p.x, p.s + 1) - ground(p.x, p.s)) * 0.9;
      if (p.boost > 0) want += 5;
      // Hard pedalling is worth most where it is flat.
      if (p.hard) want += 4.6 - steep(p.s) * 2.6;
      if (p.puffed > 0) want *= 0.9;
      if (p.slick > 0) want *= 0.72;
      if (kind === 'sturm' || kind === 'rutschen') want = pace * 1.42;
      if (kind === 'tauchen') want = pace * 1.3;
      if (kind === 'flatter') want = pace * 1.25;
      p.v += (want - p.v) * (1 - Math.exp(-dt * (want > p.v ? 1.9 : 1.3)));
      const grip = (p.ground ? GRIP : 1.1) * (p.slick > 0 ? 0.25 : 1);
      p.vx += (mx * 8 * (1 - p.tuck * 0.35) - p.vx) * (1 - Math.exp(-dt * grip));
      if (this.gust) p.vx += Math.sin(this.time * 1.3) * 10 * dt;
      // Along with the bends, a bit.
      if (!p.rough && p.ground) p.x += (trail(p.line, p.s + p.v * dt) - trail(p.line, p.s)) * 0.45;
    }
    p.x += p.vx * dt;
    // Whoever rides across does not get down as fast.
    p.s += Math.sqrt(Math.max(p.v * p.v * 0.3, p.v * p.v - p.vx * p.vx)) * dt;
    // The picture ends here: a rope pulls them along.
    if (p.s < lead - REACH) {
      p.s = lead - REACH;
      p.v = Math.max(p.v, pace);
    }
    const c = ridge(p.s);
    const far = edge(p.s);
    if (Math.abs(p.x - c) > far) {
      // Too wild out there
      const side = Math.sign(p.x - c);
      if (p.vx * side > 3.5 && this.solid(p)) {
        this.shout('fence', p, '', 0.8, 0.5);
        p.v *= 0.85;
      }
      p.x = c + side * far;
      p.vx = -side * 4;
    }
    this.over(p, was);
    if (!p.ground && p.trick?.kind !== 'flatter') {
      p.air += dt;
      p.vy -= PULL * dt;
      p.up += p.vy * dt;
      if (p.up <= 0) this.land(p);
    }
    turnTo(p, -Math.PI / 2 + clamp(p.vx / (p.v + 5), -0.7, 0.7), dt * 12);
    if (p.s >= LONG) this.arrive(p);
  }
  private coast(p: Rider, dt: number) {
    const stop = p.home ? LONG + 5 + (p.home.place % 2) * 2.4 : p.s;
    p.v += (clamp((stop - p.s) * 1.6, 0, 14) - p.v) * (1 - Math.exp(-dt * 5));
    const want = p.home ? ((p.home.place % 4) - 1.5) * 2.5 : p.x;
    p.vx = clamp((want - p.x) * 2, -5, 5);
    p.s += p.v * dt;
    p.x += p.vx * dt;
    p.up = Math.max(0, p.up - dt * 6);
    if (!p.up) Object.assign(p, { ground: SLOPE, vy: 0, air: 0 });
    if (p.state === 'down' && (p.t -= dt) <= 0) p.state = 'free';
    p.steer = p.tuck = 0;
    // In the end they look at the sofa.
    turnTo(p, p.v < 1.5 ? Math.PI / 2 : -Math.PI / 2, dt * 6);
  }
  private arrive(p: Rider) {
    p.home = { time: this.clock, place: ++this.homes };
    Object.assign(p, { hard: false, trick: null, act: null, stunt: null, glide: 0 });
    this.shout(p.home.place === 1 ? 'goal' : 'home', p, `${p.home.place}. Platz!`, p.home.place === 1 ? 1.8 : 1.1, 2.4);
  }

  /** Everything between here and where it was a moment ago. */
  private over(p: Rider, was: number) {
    const air = !p.ground;
    if (p.ramp) {
      const size = ramp(p.ramp);
      const k = (p.s - p.ramp.s) / size.long;
      if (k < 1 && Math.abs(p.x - p.ramp.x) < p.ramp.w + 0.3) {
        p.up = Math.max(0, k * size.high);
        return;
      }
      p.ramp = null;
      Object.assign(p, { vy: k >= 1 ? size.up : 2, ground: null, air: 0, stunt: { t: 0, n: 0 } });
      if (k >= 1) this.shout('fly', p);
      return;
    }
    const low = p.trick?.kind !== 'tauchen' && p.trick?.kind !== 'flatter';
    for (const f of this.feats) {
      if (f.s > p.s + 1) break;
      if (f.s < was - 1) continue;
      const d = Math.abs(p.x - f.x);
      const cross = was < f.s && p.s >= f.s;
      if (f.kind === 'rock') {
        if (Math.abs(p.s - f.s) < 0.6 && d < f.w + 0.3 && p.up < 0.5 && this.solid(p)) {
          this.fall(p, Math.sign(p.x - f.x || 1) * 3);
          this.shout('crash', p, 'Rumms!', 1.2);
          return;
        }
      } else if (f.kind === 'tree') {
        if (Math.abs(p.s - f.s) < 0.6 && d < f.w + 0.3 && p.up < 4 && this.solid(p)) {
          this.fall(p, Math.sign(p.x - f.x || 1) * 4);
          this.shout('crash', p, 'Baum!', 1.2);
          return;
        }
      } else if (f.kind === 'bush') {
        if (cross && d < f.w + 0.2 && p.up < 0.6 && low) {
          p.v *= 0.72;
          this.shout('bush', p, '', 0.8, 0.4);
        }
      } else if (f.kind === 'gate') {
        if (cross && d < f.w && p.state === 'free') {
          p.boost = Math.max(p.boost, 1.1);
          this.fill(p, 0.07);
          p.breath = Math.min(1, p.breath + 0.15);
          p.deeds.gates++;
          this.shout('gate', p, '', 1, 1);
        }
      } else if (f.kind === 'slick') {
        if (d < f.w && Math.abs(p.s - f.s - 1.5) < 2 && !air && low) p.slick = 0.45;
      } else if (cross && !air && low && d < f.w && p.state === 'free') p.ramp = f;
    }
    for (const c of this.clouds) if (c.by !== p && Math.abs(c.s - p.s) < 2.2 && Math.abs(c.x - p.x) < 2.6 && !(this.together && c.by.who.team === p.who.team)) p.dizzy = Math.max(p.dizzy, 1.1);
  }
  private land(p: Rider) {
    const u = p.stunt;
    Object.assign(p, { up: 0, vy: 0, air: 0, ground: SLOPE, stunt: null });
    this.shout('land', p, '', 1, 0.2);
    if (!u?.t || p.state !== 'free') return;
    // Still turning: that hurts.
    if (u.t < STUNT * 0.8) return this.fall(p, 0);
    p.deeds.stunts += u.n;
    p.boost = Math.max(p.boost, 0.9 + u.n * 0.5);
    this.fill(p, 0.12 * u.n);
    this.shout('stunt', p, u.n > 1 ? 'Doppelsalto!' : 'Salto!', 1 + u.n * 0.2, 2.2);
  }

  private buttons(p: Rider, q: Input, dt: number) {
    if (q.extra) this.extra(p);
    if (p.trick) return;
    if (!p.ground) {
      const u = p.stunt;
      if (!u) return;
      if (u.t && u.t < STUNT) u.t += dt;
      if (q.main && (!u.t || u.t >= STUNT) && u.n < 2) Object.assign(u, { t: 0.001, n: u.n + 1 });
      return;
    }
    if (q.second && !p.ramp) {
      Object.assign(p, { vy: 6, ground: null, air: 0 });
      this.shout('hop', p);
      return;
    }
    // Right at the edge of the ramp it goes higher.
    if (q.second && p.ramp && p.s - p.ramp.s > ramp(p.ramp).long * 0.35) {
      Object.assign(p, { vy: ramp(p.ramp).up + 2.4, ground: null, air: 0, ramp: null, stunt: { t: 0, n: 0 } });
      this.shout('fly', p, 'Absprung!', 1.1);
      return;
    }
    if (p.held && !p.puffed && !p.ramp) {
      p.hard = true;
      p.breath -= dt / HARD;
      if (p.breath <= 0) {
        Object.assign(p, { breath: 0, puffed: 1.6, hard: false });
        this.shout('puff', p, 'Puh!', 0.8);
      }
    } else p.breath = Math.min(1, p.breath + dt / BACK);
  }
  private fall(p: Rider, vx: number) {
    if (p.state === 'down') return;
    Object.assign(p, { state: 'down', t: 1.05, v: p.v * 0.72, vx: p.vx + vx, hard: false, trick: null, act: null, stunt: null, ramp: null, boost: 0, glide: 0, tuck: 0, steer: 0 });
    if (p.up > 0 || !p.ground) Object.assign(p, { ground: null, vy: Math.min(p.vy, 2) });
    p.body.shove(p.vx * 0.4, 4.5, -3);
    this.fill(p, 0.12);
    this.shout('down', p, '', 1, 0.3);
  }
  private fill(p: Rider, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  /** Whoever is too near is pushed aside a bit. Nobody falls because of it. */
  private bump() {
    const list = this.players.filter((p) => !p.home);
    for (const p of list) for (const o of list) {
      if (p === o || Math.abs(p.up - o.up) > 1.1) continue;
      const [dx, ds] = [o.x - p.x, o.s - p.s];
      const rush = p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen';
      if (rush && this.solid(o) && Math.hypot(dx, ds) < 1.8 && !(this.together && o.who.team === p.who.team)) {
        Object.assign(o, { vx: o.vx + (Math.sign(dx) || 1) * 9, v: o.v * 0.75, safe: 0.7 });
        o.body.jolt(Math.sign(dx) || 1, 0, 6);
        this.shout('hit', o, 'Platz da!', 1.1);
        continue;
      }
      if (p.who.id > o.who.id || !this.solid(p) || !this.solid(o)) continue;
      const d = Math.hypot(dx, ds * 0.7) || 0.01;
      if (d > 1.05) continue;
      const k = (1.05 - d) * 0.5;
      const side = Math.sign(dx) || 1;
      p.x -= side * k;
      o.x += side * k;
      const v = p.vx - o.vx;
      if (v * side > 0) [p.vx, o.vx] = [p.vx - v * 0.6, o.vx + v * 0.6];
      if (Math.abs(v) > 5) this.shout('guard', p, '', 0.5, 0.8);
    }
  }

  // ---- The specials ----

  private ahead(p: Rider, far: number) {
    return this.rivals(p).filter((o) => o.state === 'free' && o.s > p.s && o.s - p.s < far).sort((a, b) => a.s - b.s)[0] ?? null;
  }
  private extra(p: Rider) {
    if (p.charge < 1) return;
    const kind = p.char.special;
    const foe = this.ahead(p, 18);
    if (!foe && ['zunge', 'list', 'dusche'].includes(kind)) return;
    p.charge = 0;
    p.ramp = null;
    if (!['flatter'].includes(kind) && p.up > 0) Object.assign(p, { ground: null });
    this.shout(kind === 'dusche' ? 'spray' : kind === 'pups' ? 'cloud' : 'trick', p, `${EXTRAS[p.who.char]!.name.bike}!`, 1.2, 1.9);
    const long = { zunge: 0.45, sturm: 1.7, list: 0.25, tauchen: 1.9, pups: 0.4, dusche: 0.7, flatter: 2.1, rutschen: 1.7 }[kind];
    p.trick = { kind, t: 0, long, n: 0 };
    p.act = { move: kind, t: 0, long: kind === 'tauchen' ? 1.8 : long };
  }
  private tricking(p: Rider, dt: number) {
    const u = p.trick!;
    u.t += dt;
    const at = (t: number) => u.t >= t && !u.n && !!(u.n = 1);
    const foe = this.ahead(p, 20);
    switch (u.kind) {
      case 'zunge':
        if (at(0.15) && foe) {
          // One pulls oneself forward, and the other one back.
          foe.v *= 0.6;
          p.boost = 2;
          p.v += 6;
          this.shout('hit', foe);
        }
        break;
      case 'list':
        if (at(0.08) && foe) {
          this.shout('puffcloud', p, '', 1, 0.8);
          this.shout('puffcloud', foe, 'Getauscht!', 1.1, 1.2);
          [p.s, foe.s, p.x, foe.x] = [Math.min(LONG - 1, foe.s), p.s, foe.x, p.x];
          p.body.fresh = foe.body.fresh = true;
          p.boost = 1.2;
          p.safe = 0.6;
          foe.safe = Math.max(foe.safe, 0.6);
          foe.ramp = null;
        }
        break;
      case 'pups':
        if (at(0.15)) {
          p.boost = 1.6;
          for (const k of [2, 6, 10]) this.clouds.push({ s: p.s - k * 0.4, x: p.x, left: 5, by: p });
        }
        break;
      case 'dusche':
        if (u.t > 0.2 && foe && !u.n) {
          u.n = 1;
          for (const o of this.rivals(p)) if (o.s > p.s - 1 && o.s - p.s < 16 && Math.abs(o.x - p.x) < 3.4 && this.solid(o)) {
            o.slick = 1.8;
            o.vx += (Math.sign(o.x - p.x) || 1) * 7;
            o.v *= 0.75;
          }
        }
        break;
      case 'flatter':
        Object.assign(p, { ground: null, vy: 0, air: 1, glide: 1, stunt: null });
        p.up += ((u.t < u.long - 0.3 ? 2.6 : 0.4) - p.up) * (1 - Math.exp(-dt * 6));
    }
    if (u.t < u.long) return;
    p.trick = null;
    p.glide = 0;
    if (u.kind === 'tauchen') this.shout('dig', p, '', 1, 0.3);
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.6;
  }
  get wild() {
    return this.phase === 'play' && this.lead() > LONG - 170;
  }
  tag(p: Rider) {
    return { bars: [Math.max(0, p.breath), p.charge], full: p.charge >= 1, turn: this.phase === 'play' && !this.homes && this.order()[0] === p };
  }
  cheers(p: Rider) {
    return !!p.home && p.home.place <= 3 && p.v < 1.5 && p.state !== 'down';
  }
  says(p: Rider): Says {
    const out: Says = { main: 'Treten', second: 'Sprung', hint: '', loud: false, glow: false };
    if (this.phase === 'ready') return { ...out, hint: 'Halt „Treten“, wo es flach ist. Bergab: Stick nach oben!' };
    if (p.home) return { ...out, hint: `Im Ziel: ${p.home.place}. Platz!` };
    if (p.state === 'down') return { ...out, hint: 'Uff! Gleich geht es weiter.' };
    if (!p.ground && p.stunt) return { ...out, main: 'Salto', hint: 'Drück für einen Salto!', loud: true, glow: true };
    if (p.ramp) return { ...out, hint: 'Jetzt abspringen!', loud: true };
    if (p.dizzy > 0) return { ...out, hint: 'Puh, alles verkehrt herum!' };
    const place = `Platz ${this.place(p)} von ${this.players.length}`;
    if (p.puffed > 0) return { ...out, hint: `Außer Puste! ${place}` };
    const level = steep(p.s) < 0.4;
    // Shortly before the trails go apart
    const next = MEET.slice(0, 3).find((m) => p.s > m - 35 && p.s < m + 30);
    if (next !== undefined) {
      const { flip } = fork(next + 1);
      return { ...out, hint: `Links ${flip > 0 ? 'Blau' : 'Schwarz'}, Mitte Rot, rechts ${flip > 0 ? 'Schwarz' : 'Blau'}`, loud: true };
    }
    if (p.rough) return { ...out, hint: `Querfeldein! ${place}` };
    return { ...out, glow: level && !p.hard && p.breath > 0.4, hint: `${level ? 'Flach: treten!' : 'Steil: klein machen!'} ${place}` };
  }
  board(): Board {
    const left = Math.max(0, Math.ceil((LONG - this.lead()) / 20) * 20);
    const top = this.order().slice(0, 3).map((p, i) => `${i + 1}. ${p.who.name}`).join(' · ');
    return { score: null, clock: null, way: this.players.map((p) => ({ color: p.who.color, at: Math.round(clamp(p.s / LONG, 0, 1) * 200) / 2, x: Math.round((p.x / SIDE) * 20) / 20 })), note: this.phase === 'ready' ? 'Wer zuerst im Dorf ist, gewinnt!' : this.homes ? `${top}` : `Noch ${left} m · ${top}` };
  }
  result() {
    const people = this.players.filter((p) => p.who.id > 0);
    const list = this.order();
    const n = (p: Rider) => p.deeds.stunts * 2 + p.deeds.gates * 0.6 + p.deeds.wild * 0.02;
    const best = [...(people.length ? people : list)].sort((a, b) => n(b) - n(a))[0];
    const star = best && n(best) > 0 ? { id: best.who.id, name: best.who.name, did: many([best.deeds.stunts, 'Salto', 'Salti'], [best.deeds.gates, 'Tor', 'Toren'], [Math.round(best.deeds.wild / 10) * 10, 'Meter querfeldein', 'Metern querfeldein']) } : null;
    // As many of each team count as the smaller one has.
    const team = (t: 0 | 1) => list.map((p, i) => ({ p, w: WORTH[i] ?? 1 })).filter(({ p }) => p.who.team === t).map(({ w }) => w);
    const [a, b] = [team(0), team(1)];
    const few = Math.min(a.length, b.length);
    const sum = (l: number[]) => l.slice(0, few).reduce((x, y) => x + y, 0);
    const score: [number, number] = [sum(a), sum(b)];
    const winner = score[0] === score[1] ? list[0]!.who.team : score[0] > score[1] ? 0 : 1;
    const ranks = list.filter((p) => p.who.id > 0).map((p, i) => ({ id: p.who.id, place: i + 1, points: list.indexOf(p) + 1, text: `${list.indexOf(p) + 1}. im Ziel` }));
    return { winner: this.together ? (winner as 0 | 1) : null, score, ranks: this.together ? null : ranks, star };
  }

  // ---- The bodies ----

  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      p.body.step(dt, p, { aim: ride(p, this.time, this.cheers(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [p.floor], grip: lying ? 1.5 : 5 });
    }
  }
}
