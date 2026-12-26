import type { Block } from '../wrestle/arenas.ts';
import { CHARS, type Char } from '../wrestle/chars.ts';
import { Ragdoll } from '../wrestle/ragdoll.ts';
import { aim, type OldMove, type OwnMove } from './moves.ts';

// Beach volleyball. The rules lead, the bodies follow. No pictures in here.
// The net stands at x = 0; team 0 plays on the left, team 1 on the right.

export const DT = 1 / 60;
export const NET = 2.85;
export const RADIUS = 0.4;
/** Where the ball is taken from the ground: the ring closes when it is this high. */
export const TAKE = 1.35;
/** How far one reaches from the ground, and around the hands in the air. */
const REACH = 1.45;
const HANDS = 2.35;
const SWING = 1.2;
const DIVE = 4.3;
const GRAVITY = 21;
const JUMP = 8.3;
const BALL = 11;
export const WIN = 7;
export const CAP = 9;
/** From this touch on the ball gets faster. */
const HOT = 8;

export type Side = -1 | 1;
export const sideOf = (team: 0 | 1): Side => (team ? 1 : -1);
export type Level = 0 | 1 | 2;
/** 0 late or early, 1 good, 2 perfect. */
export type Grade = 0 | 1 | 2;
export type Mishap = 'wind' | 'gull' | 'melon';
export type Armed = 'ram' | 'fake' | 'stink';

export interface Who {
  id: number;
  name: string;
  color: number;
  human: boolean;
  char: number;
  team: 0 | 1;
}
export interface Input {
  mx: number;
  mz: number;
  /** Pressed and let go since the last step. */
  ball: boolean;
  up: boolean;
  jump: boolean;
  extra: boolean;
  /** Leave walking to the game when the stick is not touched. */
  help: boolean;
}
export const REST: Input = { mx: 0, mz: 0, ball: false, up: false, jump: false, extra: false, help: false };

export interface Player {
  who: Who;
  char: Char;
  side: Side;
  slot: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  ground: Block | null;
  air: number;
  state: 'free' | 'down';
  /** Seconds until it gets up. */
  t: number;
  act: { move: OwnMove | OldMove; t: number; long: number } | null;
  /** Up at the net, ready to block. */
  wall: boolean;
  /** Has pressed; hits as soon as the ball is there. */
  want: { grade: Grade; from: 'ground' | 'air' | 'dive' | 'special'; left: number } | null;
  /** On its way to the ball, by a dive or a special. */
  rush: { speed: number; left: number } | null;
  /** Pressing in vain costs a moment. */
  lock: number;
  idle: number;
  stick: [number, number];
  charge: number;
  armed: Armed | null;
  glide: number;
  jumpT: number;
  deeds: { kills: number; saves: number; blocks: number; aces: number };
  body: Ragdoll;
  // What poses of fighters ask for.
  item: null;
  holding: null;
  chain: number;
}
export interface Shout {
  kind: string;
  x: number;
  y: number;
  z: number;
  text: string;
  size: number;
}
interface Spot {
  x: number;
  z: number;
  /** Seconds until then. */
  t: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const DOWN = 0.95;
const COUNTDOWN = 3;

export class Volley {
  players: Player[];
  /** Half the length and half the width of the court. */
  long: number;
  wide: number;
  size: number;
  ball = {
    x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 0, g: BALL,
    /** Before the last step, for a smooth picture. */
    was: [0, 2, 0] as [number, number, number],
    look: 'ball' as 'ball' | 'melon',
    /** Whose turn it is not, whoever touched it last. */
    by: null as Player | null,
    last: null as Player | null,
    serve: false,
    /** Special things about this flight, for the team that receives it. */
    trick: null as { kind: Armed; t: number; x: number; z: number } | null,
    flight: 0,
    smashed: false,
  };
  phase: 'ready' | 'serve' | 'rally' | 'point' | 'over' = 'ready';
  /** Seconds in this phase. */
  t = 0;
  time = 0;
  score: [number, number] = [0, 0];
  touches = 0;
  /** Touches since the serve. */
  rally = 0;
  rallies = 0;
  longest = 0;
  wind = 0;
  gull: { state: 'wait' | 'carry' | 'gone'; t: number; to: [number, number]; from: [number, number, number] } | null = null;
  mishap: Mishap | null = null;
  server!: Player;
  /** Since when the server holds the button, or null. */
  power: number | null = null;
  /** Who should take the ball. */
  turn: Player | null = null;
  /** The last point: who won it and why. */
  point: { team: 0 | 1; why: string } | null = null;
  /** Seconds of slow motion that are due. */
  drama = 0;
  log: Shout[] = [];
  mishaps: boolean;
  /** Without bodies the rules run much faster, for tests. */
  private bodies: boolean;
  private next: [number, number] = [0, 0];
  private lastMishap = 0;
  private sand: Block;
  private rng: () => number;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true }: { mishaps?: boolean; rng?: () => number; bodies?: boolean } = {}) {
    this.rng = rng;
    this.bodies = bodies;
    this.mishaps = mishaps;
    this.size = Math.max(who.filter((w) => w.team === 0).length, who.filter((w) => w.team === 1).length);
    this.long = 6 + this.size * 0.75;
    this.wide = 3.4 + this.size * 0.5;
    this.sand = { x: 0, z: 0, top: 0, hx: 60, hz: 60, h: 5, look: 'sand', dx: 0, dz: 0 };
    const slots = [0, 0];
    this.players = who.map((w) => {
      const char = CHARS[w.char] ?? CHARS[0]!;
      const side = sideOf(w.team);
      return {
        who: w, char, side, slot: slots[w.team]!++, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: side < 0 ? 0 : Math.PI, ground: this.sand, air: 0, state: 'free', t: 0, act: null, wall: false,
        want: null, rush: null, lock: 0, idle: 9, stick: [0, 0], charge: 0, armed: null, glide: 0, jumpT: 0, deeds: { kills: 0, saves: 0, blocks: 0, aces: 0 }, body: new Ragdoll(char), item: null, holding: null, chain: 0,
      };
    });
    for (const p of this.players) [p.x, p.z] = this.home(p);
    this.toServe(this.rng() < 0.5 ? 0 : 1);
    this.phase = 'ready';
    this.flesh(0);
  }

  team(t: 0 | 1) {
    return this.players.filter((p) => p.who.team === t);
  }
  /** How fast the ball flies through time. */
  get pace() {
    return 1 + clamp((this.rally - HOT) * 0.06, 0, 0.8);
  }
  get hot() {
    return this.rally > HOT;
  }
  /** One more point and this team has won. */
  matchPoint(team: 0 | 1) {
    const [a, b] = [this.score[team]!, this.score[team ? 0 : 1]!];
    return a + 1 >= CAP || (a + 1 >= WIN && a - b >= 1);
  }
  get winner(): 0 | 1 | null {
    return this.phase === 'over' ? (this.score[0] > this.score[1] ? 0 : 1) : null;
  }
  /** Whoever did most, among people if there are any. Nobody, if nobody did anything. */
  star(): Player | null {
    const n = ({ deeds: d }: Player) => d.kills * 2 + d.blocks * 2 + d.aces * 2 + d.saves;
    const people = this.players.filter((p) => p.who.id > 0);
    const best = [...(people.length ? people : this.players)].sort((a, b) => n(b) - n(a))[0];
    return best && n(best) > 0 ? best : null;
  }
  shout(kind: string, x: number, y: number, z: number, text = '', size = 1) {
    this.log.push({ kind, x, y, z, text, size });
  }

  /** Where someone stands who has nothing to do. */
  home(p: Player): [number, number] {
    const { long: l, wide: w, size: n } = this;
    const list: [number, number][] = n === 2 ? [[0.42, -0.42], [0.58, 0.42]] : n === 3 ? [[0.28, 0], [0.68, -0.5], [0.68, 0.5]] : [[0.28, -0.5], [0.28, 0.5], [0.72, -0.5], [0.72, 0.5]];
    const [x, z] = list[p.slot] ?? [0.5, 0];
    return [p.side * l * x, w * z];
  }

  /** When and where the ball comes down to a height. Null while nobody can know. */
  spot(h = TAKE): Spot | null {
    const b = this.ball;
    if (this.phase !== 'rally' || this.gull?.state === 'carry') return null;
    const q = b.vy * b.vy - 2 * b.g * (h - b.y);
    if (q < 0) return null;
    const t = (b.vy + Math.sqrt(q)) / b.g;
    if (t < 0) return null;
    return { x: b.x + b.vx * t, z: b.z + b.vz * t + (this.wind * t * t) / 2, t: t / this.pace };
  }
  /** What the ring on the sand shows: the other team may be deceived. */
  ring(): (Spot & { hidden: boolean }) | null {
    const s = this.spot();
    if (!s) return null;
    const k = this.ball.trick;
    if (k?.kind === 'fake' && s.t > 0.45) return { ...s, x: k.x, z: k.z, hidden: false };
    return { ...s, hidden: k?.kind === 'stink' && s.t > 0.3 };
  }

  mayTouch(p: Player) {
    return this.phase === 'rally' && p.state === 'free' && p !== this.ball.by && this.touches < 3 && this.gull?.state !== 'carry';
  }

  // ---- The ball ----

  /** Sends the ball to a place on the ground so that it rises to `apex` on the way. */
  private lob(x: number, z: number, apex: number) {
    const b = this.ball;
    b.vy = Math.sqrt(2 * b.g * Math.max(0.3, apex - b.y));
    const t = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * b.g * (b.y - TAKE)))) / b.g;
    b.vx = (x - b.x) / t;
    b.vz = (z - b.z - (this.wind * t * t) / 2) / t;
    this.flight();
  }
  /** Sends it over the net in `t` seconds, or slower if it would not get over. */
  private over(x: number, z: number, t: number) {
    const b = this.ball;
    for (let i = 0; i < 80; i++, t *= 1.04) {
      b.vx = (x - b.x) / t;
      b.vy = (RADIUS - b.y + (b.g * t * t) / 2) / t;
      b.vz = (z - b.z - (this.wind * t * t) / 2) / t;
      const n = -b.x / b.vx;
      if (n <= 0 || b.y + b.vy * n - (b.g * n * n) / 2 > NET + RADIUS + 0.12) break;
    }
    this.flight();
  }
  private flight() {
    this.ball.flight++;
    this.ball.smashed = false;
    this.ball.trick = null;
    this.turn = null;
  }
  private scatter(grade: Grade) {
    const r = [1.5, 0.6, 0.12][grade]! * Math.sqrt(this.rng());
    const a = this.rng() * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }
  /** Where the stick points on the other side: forward is far, back is short. */
  private goal(p: Player, grade: Grade): [number, number] {
    const [sx, sz] = p.stick;
    const [dx, dz] = this.scatter(grade);
    const still = !sx && !sz;
    const deep = still ? 0.45 + this.rng() * 0.3 : 0.58 - sx * p.side * 0.33;
    const z = still ? (this.rng() - 0.5) * 1.1 : sz * 0.86;
    return [-p.side * Math.max(1.2, this.long * deep) + dx, this.wide * z + dz];
  }
  private load(p: Player, n: number) {
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p.x, p.y + 2.4, p.z);
  }

  /** Someone hits the ball. */
  private touch(p: Player, grade: Grade, from: 'ground' | 'air' | 'dive' | 'special') {
    const b = this.ball;
    // A ram knocks over whoever does not take it perfectly.
    const rammed = b.trick?.kind === 'ram' && grade < 2 && from !== 'special';
    this.touches++;
    this.rally++;
    b.by = b.last = p;
    b.serve = false;
    p.want = null;
    const wasSmash = b.smashed;
    if (from === 'air') this.smash(p, grade);
    else {
      if (rammed) grade = 0;
      // Taken from the floor, the ball leaves from the hands.
      b.y = Math.max(b.y, TAKE * 0.8);
      const [dx, dz] = this.scatter(grade);
      if (this.touches < 3) {
        const mates = this.team(p.who.team).filter((m) => m !== p && m.state === 'free');
        const mate = mates.sort((m, n) => Math.abs(m.x) - Math.abs(n.x))[0];
        const near = this.touches === 1 ? 2.3 : 1.55;
        const z = clamp((mate?.z ?? 0) * 0.65 + p.stick[1] * 2 + dz, -this.wide + 0.5, this.wide - 0.5);
        this.lob(p.side * Math.max(0.9, near + Math.abs(dx)), z, this.touches === 1 ? 4.7 : 5.3);
        p.act = { move: this.touches === 1 || from === 'dive' ? 'dig' : 'set', t: 0, long: 0.4 };
      } else {
        const [x, z] = this.goal(p, grade);
        this.over(x, z, [1.7, 1.45, 1.2][grade]!);
        this.arm(p);
        p.act = { move: 'set', t: 0, long: 0.4 };
      }
      if (from === 'dive' || wasSmash) {
        p.deeds.saves++;
        this.load(p, 0.15);
      }
    }
    if (from === 'special') this.shout('save', p.x, 1.6, p.z, 'Gerettet!', 1.2);
    else if (from === 'dive') this.shout('dive', p.x, 1, p.z, 'Hecht!', 1.1);
    else this.shout(from === 'air' ? 'smash' : 'touch', b.x, b.y, b.z, grade === 2 ? 'Perfekt!' : '', from === 'air' ? 1 + grade * 0.35 : 0.7 + grade * 0.15);
    if (rammed) this.topple(p, 1.5, b.vx || -p.side);
    this.load(p, [0.05, 0.14, 0.27][grade]!);
  }
  private smash(p: Player, grade: Grade) {
    const [x, z] = this.goal(p, grade);
    // Strong animals hit harder.
    this.over(x, z, [1.0, 0.8, 0.66][grade]! / Math.sqrt(p.char.power));
    this.ball.smashed = true;
    this.arm(p);
    p.act = { move: 'smash', t: 0, long: 0.35 };
    if (this.matchPoint(p.who.team)) this.drama = 0.9;
  }
  /** The special that was waiting goes with this ball. */
  private arm(p: Player) {
    const b = this.ball;
    if (!p.armed) return;
    const s = { x: b.x + b.vx, z: b.z };
    // The wrong place is well away from the right one, and inside.
    const real = this.spot() ?? { ...s, t: 1 };
    b.trick = { kind: p.armed, t: 0, x: clamp(-p.side * (this.long - Math.abs(real.x) + 0.6), -this.long + 0.8, this.long - 0.8), z: clamp(-real.z || 1.5, -this.wide + 0.6, this.wide - 0.6) };
    this.shout(p.armed, b.x, b.y, b.z, { ram: 'Rammball!', fake: 'Finte!', stink: 'Stinkball!' }[p.armed], 1.3);
    p.armed = null;
  }
  private topple(p: Player, long: number, dx = 0) {
    Object.assign(p, { state: 'down', t: long, want: null, rush: null, act: null, wall: false });
    p.body.jolt(Math.sign(dx), 0, 5);
    this.shout('topple', p.x, 0.6, p.z, 'Uff!', 1);
  }

  /** The ball passes over the net: someone may be in the way. */
  private atNet(from: Side, z: number) {
    const b = this.ball;
    const y = b.y;
    const p = this.players.filter((o) => o.side !== from && o.wall && !o.ground && Math.abs(o.z - z) < 1.05 && y > o.y + 1.2 && y < o.y + 3).sort((m, n) => Math.abs(m.z - z) - Math.abs(n.z - z))[0];
    if (y < NET - 0.1 && !p) {
      // Only a gust can do that.
      b.x = from * (RADIUS * 0.5);
      b.vx *= -0.15;
      b.vz *= 0.4;
      this.flight();
      this.shout('net', b.x, y, z);
      return;
    }
    this.touches = 0;
    b.by = null;
    if (!p) return;
    const clean = Math.abs(p.vy) < 4.2 && b.smashed;
    this.rally++;
    b.last = p;
    p.act = { move: 'block', t: 0, long: 0.35 };
    if (clean) {
      this.touches = 0;
      b.x = -from * -0.15;
      this.over(from * (1.6 + this.rng() * 2), clamp(z + (this.rng() - 0.5) * 3, -this.wide + 0.3, this.wide - 0.3), 0.62);
      b.x = from * 0.05;
      p.deeds.blocks++;
      this.load(p, 0.35);
      this.shout('block', 0, y, z, 'Geblockt!', 1.4);
    } else {
      b.x = -from * 0.1;
      this.lob(-from * (2 + this.rng() * 2), clamp(z * 0.7, -this.wide + 1, this.wide - 1), 4.6);
      this.load(p, 0.12);
      this.shout('touch', 0, y, z, 'Abgefälscht', 0.8);
    }
  }

  private fly(dt: number) {
    const b = this.ball;
    const g = this.gull;
    if (g?.state === 'carry') {
      g.t += dt;
      const k = Math.min(1, g.t / 1.3);
      b.x = g.from[0] + (g.to[0] - g.from[0]) * k;
      b.z = g.from[2] + (g.to[1] - g.from[2]) * k;
      b.y = g.from[1] + (5.6 - g.from[1]) * Math.min(1, k * 3);
      if (k >= 1) {
        g.state = 'gone';
        g.t = 0;
        Object.assign(b, { vx: 0, vy: 0, vz: 0, by: null });
        this.touches = Math.min(this.touches, 1);
        this.flight();
        this.shout('drop', b.x, b.y, b.z, 'Plumps!', 1);
      }
      return;
    }
    const d = dt * this.pace;
    const from = Math.sign(b.x) as Side;
    const up = b.vy;
    b.vy -= b.g * d;
    b.vz += this.wind * d;
    b.x += b.vx * d;
    b.y += ((up + b.vy) / 2) * d;
    b.z += b.vz * d;
    if (b.trick) b.trick.t += dt;
    if (g?.state === 'wait' && up > 0 && b.vy <= 0 && b.y > 4 && this.rally > 1) {
      const s = this.spot();
      if (s) {
        Object.assign(g, { state: 'carry', t: 0, from: [b.x, b.y, b.z], to: [Math.sign(s.x || 1) * this.long * (0.25 + this.rng() * 0.5), (this.rng() - 0.5) * this.wide * 1.3] });
        this.turn = null;
        this.shout('gull', b.x, b.y, b.z, 'Möwe!', 1.5);
        return;
      }
    }
    if (from && Math.sign(b.x) === -from) this.atNet(from, b.z);
    if (b.y <= RADIUS && b.vy < 0) this.landed();
  }

  private landed() {
    const b = this.ball;
    b.y = RADIUS;
    const inside = Math.abs(b.x) <= this.long + 0.25 && Math.abs(b.z) <= this.wide + 0.25;
    const last = b.last!;
    const team: 0 | 1 = inside ? (b.x < 0 ? 1 : 0) : last.who.team === 0 ? 1 : 0;
    const own = last.who.team === team;
    let why = inside ? 'Punkt!' : 'Aus!';
    if (inside && own) {
      if (b.serve) {
        why = 'Ass!';
        last.deeds.aces++;
      } else if (last.act?.move !== 'block') last.deeds.kills++;
      if (b.smashed) why = 'Was für ein Schmetterball!';
      this.load(last, 0.15);
    }
    this.score[team]++;
    this.point = { team, why };
    this.longest = Math.max(this.longest, this.rally);
    this.shout(b.look === 'melon' ? 'splat' : 'sand', b.x, 0, b.z, why === 'Aus!' || why === 'Ass!' ? why : '', 1.3);
    const [a, c] = this.score;
    const end = Math.max(a, c) >= CAP || (Math.max(a, c) >= WIN && Math.abs(a - c) >= 2);
    this.go(end ? 'over' : 'point');
    this.shout(end ? 'final' : 'point', 0, 0, 0);
    Object.assign(b, { vx: b.vx * 0.25, vz: b.vz * 0.25, vy: b.look === 'melon' ? 0 : 3, trick: null });
    this.turn = null;
    for (const p of this.players) Object.assign(p, { want: null, rush: null });
  }

  private go(phase: Volley['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  private toServe(team: 0 | 1) {
    const list = this.team(team);
    this.server = list[this.next[team]!++ % list.length]!;
    this.go('serve');
    this.power = null;
    this.touches = this.rally = 0;
    this.turn = null;
    this.wind = 0;
    this.gull = null;
    this.mishap = null;
    Object.assign(this.ball, { look: 'ball', g: BALL, by: null, last: null, trick: null, smashed: false, vx: 0, vy: 0, vz: 0 });
    this.rallies++;
    if (this.mishaps && this.rallies > 2 && this.rallies - this.lastMishap > 1 && this.rng() < 0.4) this.trouble((['wind', 'gull', 'melon'] as const)[Math.floor(this.rng() * 3)]!);
  }
  trouble(m: Mishap) {
    this.mishap = m;
    this.lastMishap = this.rallies;
    if (m === 'wind') this.wind = (this.rng() < 0.5 ? -1 : 1) * 1.7;
    if (m === 'gull') this.gull = { state: 'wait', t: 0, to: [0, 0], from: [0, 0, 0] };
    if (m === 'melon') Object.assign(this.ball, { look: 'melon', g: BALL * 1.3 });
    this.shout('mishap', 0, 4.4, 0, { wind: 'Windböe!', gull: 'Achtung, Möwe!', melon: 'Wer hat die Melone …?' }[m], 1.5);
  }
  private serve(p: Player, grade: Grade) {
    const [x, z] = this.goal(p, grade);
    this.power = null;
    this.go('rally');
    this.rally = 1;
    const b = this.ball;
    b.last = p;
    b.by = p;
    this.over(clamp(x, -this.long + 0.6, this.long - 0.6), clamp(z, -this.wide + 0.4, this.wide - 0.4), [1.75, 1.5, 1.2][grade]!);
    b.serve = true;
    this.arm(p);
    p.act = { move: 'smash', t: 0, long: 0.35 };
    this.load(p, [0, 0.08, 0.2][grade]!);
    this.shout('serve', b.x, b.y, b.z, grade === 2 ? 'Perfekt!' : '', 0.9);
  }
  /** How full the bar of the server is, up and down again. */
  get bar() {
    if (this.power === null) return 0;
    const k = (this.power / 0.85) % 2;
    return k > 1 ? 2 - k : k;
  }

  // ---- The players ----

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    this.ball.was = [this.ball.x, this.ball.y, this.ball.z];
    this.choose();
    this.players.forEach((p, i) => this.move(p, this.phase === 'ready' || this.phase === 'over' ? REST : (inputs[i] ?? REST), dt));
    switch (this.phase) {
      case 'ready':
        if (this.t >= COUNTDOWN) this.go('serve');
        break;
      case 'serve': {
        const p = this.server;
        const [c, s] = [Math.cos(p.heading), Math.sin(p.heading)];
        Object.assign(this.ball, { x: p.x + c * 0.55 + s * 0.2, y: 1.5, z: p.z + s * 0.55 - c * 0.2 });
        // Nobody waits forever for a sleeper.
        if (this.t > 8) this.serve(p, 1);
        break;
      }
      case 'rally':
        this.hits(dt);
        if (this.phase === 'rally') this.fly(dt);
        break;
      case 'point':
      case 'over': {
        const b = this.ball;
        b.vy -= GRAVITY * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        if (b.y < RADIUS) Object.assign(b, { y: RADIUS, vy: b.vy < -2 ? -b.vy * 0.35 : 0, vx: b.vx * 0.8, vz: b.vz * 0.8 });
        if (this.phase === 'point' && this.t > 2.3) this.toServe(this.point!.team);
      }
    }
    if (this.phase === 'ready' || this.phase === 'serve') this.queue();
    this.flesh(dt);
  }
  /** Before a serve the server stands behind the line. */
  private queue() {
    const p = this.server;
    const [x, z] = [p.side * (this.long + 0.7), clamp(p.z, -this.wide * 0.6, this.wide * 0.6)];
    const k = 0.12;
    Object.assign(p, { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, vx: (x - p.x) * k * 40, vz: 0 });
    if (Math.abs(p.x - x) < 0.3) {
      p.vx = 0;
      if (!p.act) p.act = { move: 'toss', t: 0, long: 9 };
    }
  }

  /** Who should take the ball. Does not jump back and forth between two. */
  private choose() {
    const s = this.spot();
    if (!s) return void (this.turn = null);
    const cost = (p: Player) => Math.hypot(p.x - s.x, p.z - s.z) / this.speed(p) + (p.who.human ? 0 : 0.3) - (p === this.turn ? 0.35 : 0);
    const able = this.players.filter((p) => p.side === (s.x < 0 ? -1 : 1) && p !== this.ball.by && p.state === 'free');
    const here = Math.sign(this.ball.x) === Math.sign(s.x);
    this.turn = this.touches >= 3 && here ? null : (able.sort((a, b) => cost(a) - cost(b))[0] ?? null);
  }
  speed(p: Player) {
    return 6.3 * (0.8 + 0.2 * p.char.speed);
  }

  /** Where the legs go by themselves. */
  private help(p: Player): [number, number] {
    const s = p === this.turn ? this.ring() : null;
    let to: [number, number] = this.home(p);
    if (s) to = [clamp(s.x, -this.long - 2.5, this.long + 2.5), s.z];
    const [dx, dz] = [to[0] - p.x, to[1] - p.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.12) return [0, 0];
    const k = Math.min(1, d / 0.7) / d;
    return [dx * k, dz * k];
  }

  private move(p: Player, q: Input, dt: number) {
    p.lock = Math.max(0, p.lock - dt);
    p.jumpT = q.jump ? 0.14 : Math.max(0, p.jumpT - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (p.want && (p.want.left -= dt) < 0) p.want = null;
    p.stick = [q.mx, q.mz];
    const serving = p === this.server && (this.phase === 'serve' || this.phase === 'ready');
    if (serving) return this.serving(p, q, dt);

    if (p.state === 'down') {
      p.vx *= 1 - Math.min(1, dt * 6);
      p.vz *= 1 - Math.min(1, dt * 6);
      if ((p.t -= dt) <= 0) p.state = 'free';
    } else if (p.rush) this.rushing(p, dt);
    else {
      let [mx, mz] = [q.mx, q.mz];
      p.idle = mx || mz ? 0 : p.idle + dt;
      if (q.help && p.idle > 0.22) [mx, mz] = this.help(p);
      const v = this.speed(p);
      const k = 1 - Math.exp(-dt * (p.ground ? 13 : 2.2));
      p.vx += (mx * v - p.vx) * k;
      p.vz += (mz * v - p.vz) * k;
      if (p.jumpT && p.ground) {
        Object.assign(p, { vy: JUMP, ground: null, jumpT: 0, act: null });
        p.wall = Math.abs(p.x) < 1.6;
        this.shout('hop', p.x, 0, p.z);
      }
      if (q.extra) this.extra(p);
      if (q.ball && !p.want && !p.lock) this.press(p);
    }
    // Through the air and down again.
    const s = p.glide > 0 && p.vy < 0 ? 0.06 : 1;
    p.glide = p.ground ? 0 : Math.max(0, p.glide - (p.vy < 0 ? dt : 0));
    if (!p.ground) {
      p.vy -= GRAVITY * s * dt;
      if (s < 1) p.vy = Math.max(p.vy, -0.5);
      p.air += dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        Object.assign(p, { y: 0, vy: 0, air: 0, ground: this.sand, wall: false });
        this.shout('land', p.x, 0, p.z);
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    // Everyone stays on their side.
    p.x = p.side * clamp(p.x * p.side, 0.62, this.long + 3);
    p.z = clamp(p.z, -this.wide - 2.4, this.wide + 2.4);
    for (const o of this.players) {
      const [dx, dz] = [p.x - o.x, p.z - o.z];
      const d = Math.hypot(dx, dz);
      if (o === p || d > 0.85 || p.state === 'down' || o.state === 'down') continue;
      p.x += ((dx || 0.01) / (d || 0.01)) * (0.85 - d) * 0.3;
      p.z += (dz / (d || 0.01)) * (0.85 - d) * 0.3;
    }
    const b = this.ball;
    const run = Math.hypot(p.vx, p.vz) > 3 && p.ground;
    const to = p.wall || p.act?.move === 'smash' ? (p.side < 0 ? 0 : Math.PI) : run ? Math.atan2(p.vz, p.vx) : Math.atan2(b.z - p.z, b.x - p.x);
    const d = Math.atan2(Math.sin(to - p.heading), Math.cos(to - p.heading));
    p.heading += d * (1 - Math.exp(-dt * 12));
  }

  private serving(p: Player, q: Input, dt: number) {
    const face = p.side < 0 ? 0 : Math.PI;
    p.heading += Math.atan2(Math.sin(face - p.heading), Math.cos(face - p.heading)) * Math.min(1, dt * 10);
    if (p.state === 'down') p.state = 'free';
    Object.assign(p, { y: 0, vy: 0, ground: this.sand, air: 0, rush: null, want: null });
    if (this.phase !== 'serve' || this.t < 0.7) return;
    if (q.extra) this.extra(p);
    if (this.power !== null) {
      this.power += dt;
      if (q.up || this.power > 5) this.serve(p, this.bar > 0.78 ? 2 : this.bar > 0.45 ? 1 : 0);
    } else if (q.ball) this.power = 0;
  }

  /** Someone presses the ball button. */
  private press(p: Player) {
    if (this.phase !== 'rally') return;
    const b = this.ball;
    const vain = () => {
      p.lock = 0.3;
      if (!p.act) p.act = { move: 'miss', t: 0, long: 0.22 };
    };
    if (!this.mayTouch(p)) return vain();
    if (!p.ground) {
      if (Math.sign(b.x) !== p.side) return p.wall ? undefined : vain();
      p.want = { grade: 0, from: 'air', left: 0.3 };
      p.wall = false;
      return;
    }
    const s = this.spot();
    if (!s) {
      // Late: it is below the hands already.
      if (b.y < TAKE && b.vy < 0 && Math.hypot(p.x - b.x, p.z - b.z) < REACH) p.want = { grade: 0, from: 'ground', left: 0.1 };
      else vain();
      return;
    }
    if (s.t > 0.55 || Math.sign(s.x) !== p.side) return vain();
    const off = Math.abs(s.t - 0.03);
    const grade: Grade = off < 0.1 ? 2 : off < 0.24 ? 1 : 0;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < REACH + this.speed(p) * s.t * 0.55) p.want = { grade, from: 'ground', left: s.t + 0.12 };
    else if (d < DIVE) {
      p.want = { grade: grade === 2 ? 1 : grade, from: 'dive', left: s.t + 0.12 };
      p.rush = { speed: 11, left: s.t + 0.12 };
      p.act = { move: 'dive', t: 0, long: 1 };
      this.shout('leap', p.x, 0.3, p.z);
    } else vain();
  }

  private rushing(p: Player, dt: number) {
    const r = p.rush!;
    const s = this.spot() ?? { x: this.ball.x, z: this.ball.z, t: 0.05 };
    const [dx, dz] = [s.x - p.x, s.z - p.z];
    const d = Math.hypot(dx, dz);
    const v = Math.min(r.speed, d / Math.max(s.t, 0.06));
    p.vx = d > 0.05 ? (dx / d) * v : 0;
    p.vz = d > 0.05 ? (dz / d) * v : 0;
    if ((r.left -= dt) > 0 && p.want) return;
    const dive = p.act?.move === 'dive' || p.act?.move === 'dig';
    p.rush = null;
    if (p.act?.move === 'tauchen') p.act = null;
    if (dive) Object.assign(p, { state: 'down', t: DOWN, act: null });
  }

  /** Those who have pressed hit when the ball is there. */
  private hits(dt: number) {
    const b = this.ball;
    for (const p of this.players) {
      const w = p.want;
      if (!w || !this.mayTouch(p)) continue;
      if (w.from === 'air') {
        if (Math.sign(b.x) !== p.side) continue;
        const d = Math.hypot(b.x - p.x + p.side * 0.25, b.y - p.y - HANDS, b.z - p.z);
        const later = Math.hypot(b.x + b.vx * dt - p.x - p.vx * dt + p.side * 0.25, b.y + b.vy * dt - p.y - p.vy * dt - HANDS, b.z + b.vz * dt - p.z - p.vz * dt);
        // As close as it gets.
        if (d > SWING || (later < d && d > 0.45 && w.left > dt * 2)) continue;
        const v = Math.abs(p.vy);
        this.touch(p, p.glide > 0 || v < 2.6 ? 2 : v < 5.2 ? 1 : 0, 'air');
        return;
      }
      if (b.vy > 0 || b.y > TAKE) continue;
      const far = w.from === 'ground' ? REACH : w.from === 'dive' ? 1.7 : 2.2;
      if (Math.hypot(b.x - p.x, b.z - p.z) > far) continue;
      this.touch(p, w.grade, w.from);
      if (w.from === 'dive') {
        p.rush = null;
        Object.assign(p, { state: 'down', t: DOWN, act: null });
      } else if (p.rush) {
        p.rush = null;
        p.act = { move: 'dig', t: 0, long: 0.4 };
      }
      return;
    }
  }

  /** The special of the animal, once it is charged. */
  private extra(p: Player) {
    if (p.charge < 1 || p.armed) return;
    const b = this.ball;
    const s = this.spot();
    const mine = !!s && this.mayTouch(p) && Math.sign(s.x) === p.side;
    const use = (kind: string) => {
      p.charge = 0;
      this.shout(kind, p.x, p.y + 1.6, p.z, p.char.specialName + '!', 1.2);
    };
    switch (p.char.special) {
      case 'sturm':
      case 'list':
      case 'pups':
        use('arm');
        p.armed = ({ sturm: 'ram', list: 'fake', pups: 'stink' } as const)[p.char.special];
        return;
      case 'flatter':
        if (this.phase !== 'rally') return;
        use('flutter');
        Object.assign(p, { vy: Math.max(p.vy, JUMP), glide: 1.4, ground: null, wall: false, act: null });
        return;
      case 'zunge':
        if (!mine || Math.hypot(b.x - p.x, b.z - p.z) > 8 || Math.sign(b.x) !== p.side) return;
        use('tongue');
        p.heading = Math.atan2(b.z - p.z, b.x - p.x);
        this.touch(p, 2, 'special');
        p.act = { move: 'zunge', t: 0, long: 0.5 };
        return;
      case 'dusche':
        if (!mine || Math.hypot(b.x - p.x, b.z - p.z) > 5.5 || Math.sign(b.x) !== p.side) return;
        use('trunk');
        Object.assign(b, { x: p.x - p.side * 0.7, y: 2, z: p.z });
        this.touches = 2;
        this.touch(p, 2, 'special');
        {
          const [x, z] = this.goal(p, 2);
          this.over(x, z, 0.8);
          b.smashed = true;
        }
        p.act = { move: 'dusche', t: 0, long: 0.6 };
        return;
      case 'tauchen':
      case 'rutschen':
        if (!mine || !p.ground) return;
        use('dig');
        p.want = { grade: 2, from: 'special', left: s.t + 0.2 };
        p.rush = { speed: 15, left: s.t + 0.2 };
        p.act = { move: p.char.special, t: 0, long: 1.29 };
    }
  }

  // ---- The bodies ----

  /** Nobody plays; they only stand there. Those who won cheer. */
  idle(dt: number, cheer: (p: Player) => boolean = () => false) {
    this.time += dt;
    for (const p of this.players) p.body.step(dt, p, { aim: aim(p, this.time, cheer(p), false), tone: 1, hold: 1, blocks: [this.sand], grip: 5 });
  }

  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    const won = this.phase === 'point' ? this.point!.team : this.phase === 'over' ? this.winner : null;
    for (const p of this.players) {
      if (p.ground) p.body.walk += Math.min(Math.hypot(p.vx, p.vz), 8) * dt * 2.1;
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down';
      const cheer = won === p.who.team && !lying && !!p.ground;
      p.body.step(dt, p, { aim: aim(p, this.time, cheer, p === this.turn), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [this.sand], grip: 5 });
    }
  }
}
