import { ROAD, WALL, type Track } from './track.ts';

export const LAPS = 3;
export const TOP_SPEED = 30;
export const COUNTDOWN = 3.5;
/** The race ends this long after the first person is through. */
const LAST_CALL = 40;
const RADIUS = 1.35;

export type Item = 'turbo' | 'ball' | 'puddle' | 'shield';
export interface Input {
  /** -1 left … 1 right */
  steer: number;
  drift: boolean;
  brake: boolean;
  use: boolean;
}
export const IDLE: Input = { steer: 0, drift: false, brake: false, use: false };

export interface Racer {
  id: number;
  name: string;
  color: number;
  human: boolean;
}
export interface Kart {
  racer: Racer;
  x: number;
  z: number;
  heading: number;
  speed: number;
  /** On the track: metres from the line, and right of its middle. */
  s: number;
  lat: number;
  /** Total way since the start; laps come from this. */
  dist: number;
  drift: -1 | 0 | 1;
  charge: number;
  boost: number;
  spin: number;
  safe: number;
  shield: number;
  item: Item | null;
  time: number | null;
  /** For the bots: their line, their talent, and how long they hold an item. */
  bot: { lane: number; skill: number; wait: number };
}

/** What a phone sent, or null if it is no steering. */
export function cleanInput(raw: unknown): Input | null {
  const d = raw as { st?: unknown; dr?: unknown; br?: unknown } | null;
  if (!d || typeof d !== 'object' || typeof d.st !== 'number' || !Number.isFinite(d.st)) return null;
  return { steer: Math.max(-1, Math.min(1, d.st)), drift: !!d.dr, brake: !!d.br, use: false };
}

export class Race {
  karts: Kart[];
  boxes: { s: number; lat: number; x: number; z: number; back: number }[] = [];
  pads: { s: number; lat: number }[];
  balls: { s: number; lat: number; owner: Kart; life: number }[] = [];
  puddles: { x: number; z: number; owner: Kart; age: number }[] = [];
  countdown = COUNTDOWN;
  clock = 0;
  over = false;
  track: Track;
  private rng: () => number;
  private firstIn: number | null = null;

  constructor(track: Track, racers: Racer[], rng: () => number = Math.random) {
    this.track = track;
    this.rng = rng;
    this.karts = racers.map((racer, i) => {
      const dist = -5 - i * 4;
      const lat = i % 2 ? 3.2 : -3.2;
      return {
        racer, ...track.at(dist, lat), s: track.wrap(dist), lat, dist, speed: 0, drift: 0, charge: 0, boost: 0, spin: 0, safe: 0, shield: 0, item: null, time: null,
        bot: { lane: (rng() - 0.5) * 8, skill: 0.89 + rng() * 0.09, wait: 1 },
      };
    });
    for (const f of [0.14, 0.36, 0.6, 0.83]) {
      for (const lat of [-5.1, -1.7, 1.7, 5.1]) {
        const s = f * track.length;
        this.boxes.push({ s, lat, ...track.at(s, lat), back: 0 });
      }
    }
    this.pads = [[0.24, -3], [0.5, 3], [0.94, 0]].map(([f, lat]) => ({ s: f! * track.length, lat: lat! }));
  }

  lap(k: Kart) {
    return Math.min(LAPS, Math.max(1, Math.floor(k.dist / this.track.length) + 1));
  }
  ranking() {
    return [...this.karts].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity) || b.dist - a.dist);
  }

  step(dt: number, inputs: Input[]) {
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      return;
    }
    this.clock += dt;
    for (const b of this.boxes) b.back = Math.max(0, b.back - dt);
    this.karts.forEach((k, i) => this.drive(k, inputs[i] ?? IDLE, dt));
    this.bump();
    for (const k of this.karts) this.settle(k);
    this.fly(dt);
    this.finish();
  }

  private drive(k: Kart, input: Input, dt: number) {
    for (const t of ['boost', 'spin', 'safe', 'shield'] as const) k[t] = Math.max(0, k[t] - dt);
    if (input.use && k.item && !k.spin) this.use(k);
    const steer = k.spin ? 0 : input.steer;

    if (!k.drift && input.drift && Math.abs(steer) > 0.25 && k.speed > 14) k.drift = steer > 0 ? 1 : -1;
    if (k.drift && (!input.drift || k.speed < 10 || k.spin)) {
      if (!k.spin && k.charge > 0.7) k.boost = Math.max(k.boost, k.charge > 1.7 ? 1.4 : 0.75);
      k.drift = 0;
      k.charge = 0;
    }
    if (k.drift) k.charge += dt;

    const grass = Math.abs(k.lat) > ROAD;
    let goal = TOP_SPEED * (grass && !k.boost ? 0.55 : 1) * (k.boost ? 1.35 : 1);
    if (!k.racer.human) goal *= k.bot.skill;
    if (input.brake) goal = -9;
    if (k.spin) goal = 3;
    const pull = k.spin ? 3 : input.brake ? 2.2 : goal < k.speed ? 1.8 : k.boost ? 4 : 0.9;
    k.speed += (goal - k.speed) * Math.min(1, pull * dt);

    // A drift always turns its way; the thumb makes it wider or tighter.
    const rate = k.drift ? k.drift * (1.35 + 0.95 * steer * k.drift) : steer * 1.75;
    k.heading += rate * dt * Math.max(-1, Math.min(1, k.speed / 11));
    k.x += Math.cos(k.heading) * k.speed * dt;
    k.z += Math.sin(k.heading) * k.speed * dt;
  }

  /** Karts push each other aside. */
  private bump() {
    for (let i = 0; i < this.karts.length; i++)
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i]!;
        const b = this.karts[j]!;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.01;
        const push = (RADIUS * 2 - d) / 2;
        if (push <= 0) continue;
        a.x -= (dx / d) * push;
        a.z -= (dz / d) * push;
        b.x += (dx / d) * push;
        b.z += (dz / d) * push;
      }
  }

  /** Walls, way driven, boxes and pads. */
  private settle(k: Kart) {
    let at = this.track.locate(k.x, k.z, k.s);
    if (Math.abs(at.lat) > WALL) {
      const lat = Math.sign(at.lat) * WALL;
      Object.assign(k, { ...this.track.at(at.s, lat), heading: k.heading });
      // Slide along the wall instead of sticking to it.
      const off = Math.atan2(Math.sin(at.heading - k.heading), Math.cos(at.heading - k.heading));
      if (Math.abs(off) < Math.PI / 2) k.heading += off * 0.12;
      k.speed *= 1 - 0.05 * Math.abs(Math.sin(off));
      at = { ...at, lat };
    }
    k.dist += this.track.delta(at.s, k.s);
    k.s = at.s;
    k.lat = at.lat;
    for (const b of this.boxes) {
      if (b.back || Math.hypot(b.x - k.x, b.z - k.z) > 2.2) continue;
      b.back = 4;
      if (!k.item) {
        k.item = this.roll(k);
        k.bot.wait = 0.8 + this.rng() * 3;
      }
    }
    for (const p of this.pads) if (Math.abs(this.track.delta(k.s, p.s)) < 2.5 && Math.abs(k.lat - p.lat) < 2.6) k.boost = Math.max(k.boost, 0.8);
  }

  /** The further back, the better the odds for a turbo. */
  private roll(k: Kart): Item {
    // Alone there is nobody to hit and nobody to fear.
    if (this.karts.length < 2) return 'turbo';
    const back = this.ranking().indexOf(k) / (this.karts.length - 1);
    const odds: [Item, number][] = [['turbo', 0.15 + back * 0.6], ['ball', back ? 0.35 : 0.1], ['puddle', 0.4 - back * 0.3], ['shield', 0.35 - back * 0.2]];
    let r = this.rng() * odds.reduce((n, [, w]) => n + w, 0);
    for (const [item, w] of odds) if ((r -= w) <= 0) return item;
    return 'turbo';
  }

  private use(k: Kart) {
    const item = k.item;
    k.item = null;
    if (item === 'turbo') k.boost = Math.max(k.boost, 1.6);
    if (item === 'shield') k.shield = 8;
    if (item === 'ball') this.balls.push({ s: k.s + 2.5, lat: k.lat, owner: k, life: 5 });
    if (item === 'puddle') this.puddles.push({ x: k.x - Math.cos(k.heading) * 3.4, z: k.z - Math.sin(k.heading) * 3.4, owner: k, age: 0 });
  }

  private hit(k: Kart) {
    if (k.shield) {
      k.shield = 0;
      k.safe = 1;
      return;
    }
    if (k.safe) return;
    k.spin = 1.1;
    k.safe = 2.6;
    k.boost = 0;
  }

  private fly(dt: number) {
    this.balls = this.balls.filter((b) => {
      b.life -= dt;
      b.s = this.track.wrap(b.s + 50 * dt);
      const target = this.karts.filter((k) => k !== b.owner && this.track.delta(k.s, b.s) > -2 && this.track.delta(k.s, b.s) < 30)
        .sort((x, y) => this.track.delta(x.s, b.s) - this.track.delta(y.s, b.s))[0];
      if (target) {
        b.lat += Math.max(-14 * dt, Math.min(14 * dt, target.lat - b.lat));
        if (Math.abs(this.track.delta(target.s, b.s)) < 2 && Math.abs(target.lat - b.lat) < 1.8) {
          this.hit(target);
          return false;
        }
      }
      return b.life > 0;
    });
    this.puddles = this.puddles.filter((p) => {
      p.age += dt;
      const k = this.karts.find((k) => (k !== p.owner || p.age > 1) && Math.hypot(k.x - p.x, k.z - p.z) < 2);
      if (k) this.hit(k);
      return !k && p.age < 40;
    });
  }

  private finish() {
    for (const k of this.karts) {
      if (k.time !== null || k.dist < LAPS * this.track.length) continue;
      k.time = this.clock;
      if (k.racer.human) this.firstIn ??= this.clock;
    }
    const people = this.karts.filter((k) => k.racer.human);
    const waiting = people.length ? people : this.karts;
    if (waiting.every((k) => k.time !== null) || (this.firstIn !== null && this.clock > this.firstIn + LAST_CALL)) this.over = true;
  }
}
