import { grow, type Arena, type Block, type Hazard, type Ropes } from './arenas.ts';
import { CHARS, type Char, type SpecialId } from './chars.ts';
import { aim } from './poses.ts';
import { LARGE, Ragdoll, type Drive } from './ragdoll.ts';

// Rules of the fight. +x is right and +z is towards the camera. Knows nothing of pictures.

export const COUNTDOWN = 3.2;
export const TALL = 1.75;
const GRAVITY = 24;
const JUMP = 9.2;
const SPEED = 6;
/** From here everything hits harder, and here it ends. */
const HEAT_AT = 60;
const END_AT = 150;

export type ItemKind = 'chicken' | 'chair' | 'bomb' | 'banana' | 'sausage' | 'soda';
export const ITEM_KINDS: ItemKind[] = ['chicken', 'chair', 'bomb', 'banana', 'sausage', 'soda'];
export const ITEM_NAMES: Record<ItemKind, string> = { chicken: 'Gummihuhn', chair: 'Klappstuhl', bomb: 'Bombe', banana: 'Bananenschale', sausage: 'Bockwurst', soda: 'Riesenbrause' };
const USES: Partial<Record<ItemKind, number>> = { chicken: 8, chair: 3, bomb: 1, banana: 1 };

export interface Input {
  mx: number;
  mz: number;
  punch: boolean;
  grab: boolean;
  jump: boolean;
  special: boolean;
}
export const REST: Input = { mx: 0, mz: 0, punch: false, grab: false, jump: false, special: false };

export interface Who {
  id: number;
  name: string;
  color: number;
  human: boolean;
  char: number;
}
export type State = 'free' | 'down' | 'ko' | 'held' | 'ledge' | 'out';
export type Move = 'punch' | 'uppercut' | 'suplex' | 'kick' | 'elbow' | 'dive' | 'grab' | 'throw' | 'butt' | 'slam' | 'swing' | 'smash' | SpecialId;

export interface Fighter {
  who: Who;
  char: Char;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  state: State;
  /** Seconds left in a state that ends by itself. */
  t: number;
  ground: Block | null;
  /** Seconds off the ground. Just after an edge, a jump still counts. */
  air: number;
  daze: number;
  /** Seconds without a hit; the daze goes down after a while. */
  calm: number;
  /** Cannot be hit. */
  safe: number;
  act: { move: Move; t: number; long: number; done: boolean; hit: Set<Fighter> } | null;
  /** Punches in a row that landed. */
  chain: number;
  chainT: number;
  holding: Fighter | null;
  heldBy: Fighter | null;
  item: { kind: ItemKind; uses: number } | null;
  cool: number;
  giant: number;
  stink: number;
  glide: number;
  ledge: { block: Block; ox: number; oz: number } | null;
  clings: number;
  want: { key: 'punch' | 'grab' | 'jump' | 'special'; t: number } | null;
  by: { who: Fighter; t: number } | null;
  kos: number;
  outAt: number | null;
  body: Ragdoll;
}
export interface Item {
  kind: ItemKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  uses: number;
  /** Comes down on a parachute. */
  chute: boolean;
  /** Thrown by, and since when. */
  from: Fighter | null;
  age: number;
  fuse: number | null;
  ground: Block | null;
}
/** What happened, for the picture: a word that pops up, or a bang. */
export interface Shout {
  kind: string;
  x: number;
  y: number;
  z: number;
  text: string;
  size: number;
}

/** A stick position from a phone, at most one long; null if it is none. */
export function cleanStick(raw: unknown): [number, number] | null {
  const d = raw as { x?: unknown; z?: unknown } | null;
  if (!d || typeof d !== 'object' || typeof d.x !== 'number' || typeof d.z !== 'number' || !Number.isFinite(d.x) || !Number.isFinite(d.z)) return null;
  const l = Math.max(1, Math.hypot(d.x, d.z));
  return [d.x / l, d.z / l];
}

/** Has no say in where its body goes. */
const slack = (f: Fighter) => f.state === 'down' || f.state === 'ko';
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const LONG: Record<Move, number> = {
  punch: 0.28, uppercut: 0.5, suplex: 0.6, kick: 0.6, elbow: 1.2, dive: 0.9, grab: 0.4, throw: 0.35, butt: 0.3, slam: 1.4, swing: 0.36, smash: 0.55,
  zunge: 0.55, sturm: 0.95, list: 0.45, tauchen: 1.7, pups: 0.5, dusche: 1.25, flatter: 0.4, rutschen: 1.4,
};

export class Fight {
  fighters: Fighter[];
  blocks: Block[];
  ropes: Ropes | undefined;
  hazards: Hazard[];
  items: Item[] = [];
  clouds: { x: number; y: number; z: number; t: number; by: Fighter }[] = [];
  /** Everything so far; the picture reads on from where it stopped. */
  log: Shout[] = [];
  countdown = COUNTDOWN;
  clock = 0;
  /** Runs before and after the fight too. */
  time = 0;
  nextItem = 5;
  over = false;
  winner: Fighter | null = null;
  arena: Arena;
  /** How much the map has grown for so many fighters. */
  grow: number;
  rng: () => number;

  constructor(arena: Arena, who: Who[], rng: () => number = Math.random) {
    this.arena = arena;
    this.rng = rng;
    Object.assign(this, { blocks: [], hazards: [] });
    this.grow = grow(who.length);
    const made = arena.make(this.grow, who.length);
    this.blocks = made.blocks;
    this.ropes = made.ropes;
    this.hazards = made.hazards;
    this.fighters = who.map((w, i) => {
      const [x, z] = arena.spawn(i, who.length, this.grow);
      const char = CHARS[w.char] ?? CHARS[0]!;
      return {
        who: w, char, body: new Ragdoll(char), x, y: this.floor(x, z, 9)?.top ?? 0, z, vx: 0, vy: 0, vz: 0, heading: Math.atan2(-z, -x), state: 'free', t: 0, ground: null, air: 0,
        daze: 0, calm: 9, safe: 1.5, act: null, chain: 0, chainT: 0, holding: null, heldBy: null, item: null, cool: 0, giant: 0, stink: 0, glide: 0, ledge: null, clings: 0, want: null, by: null, kos: 0, outAt: null,
      };
    });
    this.flesh(0);
  }

  get heat() {
    return 1 + Math.max(0, this.clock - HEAT_AT) * 0.02;
  }
  get alive() {
    return this.fighters.filter((f) => f.state !== 'out');
  }
  shout(kind: string, x: number, y: number, z: number, text = '', size = 1) {
    this.log.push({ kind, x, y, z, text, size });
  }

  /** The highest floor at a place that is not above `y`. */
  floor(x: number, z: number, y: number, extra = 0): Block | null {
    let best: Block | null = null;
    for (const b of this.blocks) {
      if (b.gone || b.top > y || (best && best.top >= b.top)) continue;
      const inside = b.round ? Math.hypot(x - b.x, z - b.z) <= b.hx + extra : Math.abs(x - b.x) <= b.hx + extra && Math.abs(z - b.z) <= b.hz + extra;
      if (inside) best = b;
    }
    return best;
  }

  step(dt: number, inputs: Input[]) {
    if (this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      this.flesh(dt);
      return;
    }
    this.clock += dt;
    this.arena.update?.(this, dt);
    this.fighters.forEach((f, i) => {
      if (f.state === 'out') return;
      this.tick(f, dt);
      this.control(f, inputs[i] ?? REST, dt);
      this.act(f, dt);
    });
    for (const f of this.fighters) {
      if (slack(f)) this.tumble(f, dt);
      else if (f.state === 'free') this.move(f, dt);
    }
    this.apart();
    for (const f of this.fighters) if (f.state === 'held') this.carry(f);
    this.flesh(dt);
    this.stuff(dt);
    this.fog(dt);
    this.end();
  }

  // ---- One fighter

  private tick(f: Fighter, dt: number) {
    for (const k of ['safe', 'cool', 'giant', 'stink', 'chainT', 'glide'] as const) f[k] = Math.max(0, f[k] - dt);
    if (!f.chainT) f.chain = 0;
    f.calm += dt;
    if (f.calm > 2.5) f.daze = Math.max(0, f.daze - dt * 4);
    if (f.by && (f.by.t += dt) > 6) f.by = null;
    if (f.want && (f.want.t -= dt) <= 0) f.want = null;
    if (f.state === 'down' || f.state === 'ko' || f.state === 'ledge' || f.state === 'held') {
      f.t -= dt;
      if (f.t > 0) return;
      if (f.state === 'ko') Object.assign(f, { daze: 30, safe: 1.2 });
      if (f.state === 'held') this.letGo(f.heldBy!, true);
      if (f.state === 'ledge') this.unhook(f);
      f.state = 'free';
    }
  }

  private control(f: Fighter, input: Input, dt: number) {
    const key = input.punch ? 'punch' : input.grab ? 'grab' : input.jump ? 'jump' : input.special ? 'special' : null;
    if (key) {
      // Any button helps to wake up and to wriggle free.
      if (f.state === 'ko') f.t -= 0.14;
      if (f.state === 'held') f.t -= 0.2;
      f.want = { key, t: 0.22 };
    }
    const flip = f.stink ? -1 : 1;
    const mx = input.mx * flip;
    const mz = input.mz * flip;
    const push = Math.min(1, Math.hypot(mx, mz));

    if (f.state === 'ledge') {
      if (f.want?.key === 'jump') this.climb(f);
      else if (f.want?.key === 'special' && f.char.special === 'flatter' && !f.cool) {
        this.unhook(f);
        f.state = 'free';
        this.begin(f, 'flatter');
        f.want = null;
      }
      return;
    }
    if (f.state !== 'free') return;

    const act = f.act?.move;
    // Rooted in some moves, faster in the whirl.
    const pace = act === 'tauchen' ? 1.5 : act === 'dusche' ? 0.2 : act === 'suplex' || act === 'uppercut' ? 0.1 : act === 'dive' || act === 'elbow' || act === 'sturm' || act === 'rutschen' ? 0 : f.holding ? 0.62 : f.act && act !== 'flatter' ? 0.55 : 1;
    const top = SPEED * f.char.speed * pace;
    const grip = !f.ground ? 3.2 : f.ground.ice ? 1.5 : 12;
    if (pace > 0) {
      const k = Math.min(1, grip * dt * (push || f.ground ? 1 : 0.15));
      // What a hit gave is not lost at once.
      const fast = Math.hypot(f.vx, f.vz) > top * 1.3 ? 0.4 : 1;
      f.vx += (mx * top - f.vx) * k * fast;
      f.vz += (mz * top - f.vz) * k * fast;
    }
    if (act === 'rutschen' && push > 0.15) {
      // Steers a little on the belly.
      const by = Math.max(-1, Math.min(1, turn(Math.atan2(mz, mx) - Math.atan2(f.vz, f.vx)) * 2)) * 2.4 * dt;
      [f.vx, f.vz] = [f.vx * Math.cos(by) - f.vz * Math.sin(by), f.vx * Math.sin(by) + f.vz * Math.cos(by)];
    } else if (push > 0.15 && act !== 'suplex' && act !== 'dive' && act !== 'sturm') f.heading += turn(Math.atan2(mz, mx) - f.heading) * Math.min(1, dt * (act === 'dusche' ? 3 : act ? 6 : 14));
    if (f.want && this.press(f, f.want.key)) f.want = null;
  }

  /** Starts what a button means right now. False: not yet. */
  private press(f: Fighter, key: NonNullable<Fighter['want']>['key']): boolean {
    const a = f.act;
    const stands = f.air < 0.1;
    if (f.holding) {
      if (a) return false;
      if (key === 'punch') this.begin(f, 'butt');
      else if (key === 'grab') this.begin(f, 'throw');
      else if (key === 'jump' && stands) {
        this.begin(f, 'slam');
        f.vy = JUMP * 0.95;
        f.ground = null;
      }
      return true;
    }
    if (key === 'special') {
      if (f.cool || (a && a.move !== 'punch')) return false;
      f.cool = f.char.cool;
      this.begin(f, f.char.special);
      return true;
    }
    // A punch gives way to the next button once it has landed.
    if (a && !(a.move === 'punch' && a.t > 0.13)) return false;
    const target = f.chain >= 2 ? this.ahead(f, 2.5, 1.1)[0] : undefined;
    if (target && stands) {
      f.chain = 0;
      if (key === 'punch') this.begin(f, 'uppercut');
      if (key === 'grab') this.begin(f, 'suplex');
      if (key === 'jump') this.begin(f, 'kick');
      return true;
    }
    if (key === 'jump') {
      if (!stands) return false;
      f.air = 1;
      f.vy = JUMP * (f.char.special === 'flatter' ? 1.12 : 1);
      f.ground = null;
      this.shout('hop', f.x, f.y, f.z);
      return true;
    }
    if (!stands) {
      if (key === 'punch') {
        this.begin(f, 'elbow');
        f.vy = Math.max(f.vy, 2.5);
      } else {
        this.begin(f, 'dive');
        f.vx = Math.cos(f.heading) * 10.5;
        f.vz = Math.sin(f.heading) * 10.5;
        f.vy = Math.max(f.vy, 3);
      }
      return true;
    }
    if (f.item) {
      const kind = f.item.kind;
      if (key === 'grab' || kind === 'bomb' || kind === 'banana') this.toss(f);
      else this.begin(f, kind === 'chair' ? 'smash' : 'swing');
      return true;
    }
    this.begin(f, key === 'punch' ? 'punch' : 'grab');
    return true;
  }

  private begin(f: Fighter, move: Move) {
    f.act = { move, t: 0, long: LONG[move], done: false, hit: new Set() };
  }

  /** Runs the current move: when it strikes, and whom. */
  private act(f: Fighter, dt: number) {
    const a = f.act;
    if (!a) return;
    if (f.state !== 'free') {
      f.act = null;
      return;
    }
    a.t += dt;
    const fx = Math.cos(f.heading);
    const fz = Math.sin(f.heading);
    const once = (at: number) => a.t >= at && !a.done && (a.done = true);
    const big = f.giant ? 1.3 : 1;
    const word = (text: string, size = 1) => this.shout('word', f.x, f.y + 2, f.z, text, size);

    switch (a.move) {
      case 'punch':
        if (!once(0.08)) break;
        {
          const hit = this.ahead(f, 1.75 * big, 1.05).filter((o) => this.hurt(o, 6, fx, fz, 2.6, 0, 0, f));
          if (hit.length) {
            f.chain++;
            f.chainT = 0.95;
          } else f.chain = 0;
          this.shout(hit.length ? 'hit' : 'miss', f.x + fx, f.y + 1.2, f.z + fz);
        }
        break;
      case 'uppercut':
        if (once(0.12)) for (const o of this.ahead(f, 2.7 * big, 1.2)) if (this.hurt(o, 14, fx, fz, 6, 10, 0.7, f)) word('Kinnhaken', 1.3);
        break;
      case 'suplex':
        if (once(0.14)) {
          const o = this.ahead(f, 2.7 * big, 1.2)[0];
          if (o && this.hurt(o, 18, -fx, -fz, 8, 8, 0.8, f)) {
            // Over the head and down behind.
            Object.assign(o, { x: f.x - fx * 0.4, z: f.z - fz * 0.4, y: f.y + 1.9 });
            word('Suplex', 1.4);
          }
        }
        break;
      case 'kick':
        if (once(0.1)) {
          for (const o of this.ahead(f, 2.8 * big, 1.2)) if (this.hurt(o, 11, fx, fz, 11, 5, 0.6, f)) word('Salto-Kick', 1.3);
          f.vy = 6.5;
          f.vx = -fx * 3;
          f.vz = -fz * 3;
          f.ground = null;
        }
        break;
      case 'elbow':
        if (a.t > 0.12 && !a.done) f.vy = Math.min(f.vy, -17);
        if (f.ground && a.t > 0.1 && once(0)) {
          a.long = a.t + 0.3;
          this.shout('boom', f.x, f.y, f.z);
          const hit = this.around(f, 2.5 * big, 1.3).filter((o) => this.away(f, o, 12, 6, 5, 0.5));
          if (hit.length) word('Ellbogen-Bombe', 1.3);
        }
        break;
      case 'dive':
        for (const o of this.around(f, 1.5 * big, 1.6))
          if (!a.hit.has(o) && this.hurt(o, 9, fx, fz, 6, 4, 0.7, f)) {
            a.hit.add(o);
            word('Flugangriff', 1.2);
            f.vx *= 0.4;
            f.vz *= 0.4;
          }
        if (f.ground && a.t > 0.15) a.long = Math.min(a.long, a.t + 0.25);
        break;
      case 'grab':
        if (once(0.1)) {
          const o = this.ahead(f, 1.9 * big, 1.1, true).find((o) => !o.holding || o.state !== 'free');
          if (o) {
            this.release(o);
            f.holding = o;
            // A knocked-out one cannot wriggle, so it is the longer grip.
            const grip = o.state === 'ko' ? Math.max(o.t, 2.6) : 2.6;
            Object.assign(o, { state: 'held', heldBy: f, t: grip, act: null, ledge: null });
            o.by = { who: f, t: 0 };
            a.long = a.t;
            this.shout('grab', o.x, o.y + 1, o.z);
          } else this.shout('miss', f.x + fx, f.y + 1.2, f.z + fz);
        }
        break;
      case 'butt':
        if (once(0.1) && f.holding) {
          const o = f.holding;
          this.daze(o, 13, f);
          word('Kopfnuss');
          this.shout('hit', o.x, o.y + 1.4, o.z);
        }
        break;
      case 'throw':
        if (once(0.1) && f.holding) {
          const o = f.holding;
          this.letGo(f, false);
          const k = ((0.36 + o.daze / 130) * f.char.power * big) / Math.sqrt(o.char.weight * (o.giant ? 1.8 : 1));
          Object.assign(o, { x: f.x + fx * 0.6, z: f.z + fz * 0.6, y: f.y + 1.2, vx: fx * 12.5 * k, vz: fz * 12.5 * k, vy: 6.5, state: 'down', t: 0.45 + o.daze / 130, ground: null });
          this.daze(o, 7, f);
          word('Wurf');
        }
        break;
      case 'slam':
        if (!f.holding) a.long = 0;
        else if (a.t > 0.3 && !f.ground) f.vy = Math.min(f.vy, -14);
        if (f.ground && a.t > 0.2 && f.holding && once(0)) {
          const o = f.holding;
          this.letGo(f, false);
          Object.assign(o, { x: f.x + fx * 1.1, z: f.z + fz * 1.1, y: f.y + 0.1 });
          this.hurt(o, 40, fx, fz, 4, 4, 1.2, f, true);
          this.shout('boom', o.x, o.y, o.z);
          word('Rammbock', 1.5);
          for (const p of this.around(f, 2.2, 1)) if (p !== o) this.away(f, p, 8, 6, 3, 0.4);
          a.long = a.t + 0.35;
        }
        break;
      case 'swing':
      case 'smash':
        if (once(a.move === 'smash' ? 0.2 : 0.1) && f.item) {
          const heavy = a.move === 'smash';
          const hit = this.ahead(f, (heavy ? 2.5 : 2.8) * big, 1.25).filter((o) => this.hurt(o, heavy ? 30 : 13, fx, fz, heavy ? 10 : 6, heavy ? 4 : 2, heavy ? 0.9 : 0.25, f));
          this.shout(hit.length ? 'hit' : 'miss', f.x + fx * 1.6, f.y + 1.2, f.z + fz * 1.6);
          if (hit.length) {
            word(heavy ? 'Klonk' : 'Quietsch');
            if (--f.item.uses <= 0) {
              f.item = null;
              this.shout('break', f.x + fx, f.y + 1.2, f.z + fz);
            }
          }
        }
        break;

      case 'zunge':
        if (once(0.14)) {
          const o = this.ahead(f, 6.6 * big, 0.32)[0];
          if (o) {
            word('Schlapp!', 1.3);
            this.release(o);
            const d = Math.hypot(o.x - f.x, o.z - f.z);
            this.hurt(o, 9, 0, 0, 0, 0, 0, f);
            // Lands right in front of the frog.
            const v = Math.max(0, d - 1.1) / 0.32;
            Object.assign(o, { vx: ((f.x - o.x) / d) * v, vz: ((f.z - o.z) / d) * v, vy: 3.8 + Math.max(0, f.y - o.y) * 2.5, ground: null });
            if (o.state !== 'ko') Object.assign(o, { state: 'down', t: 0.6, act: null });
          } else {
            // No one there: then perhaps something to eat.
            const i = this.items.find((i) => i.fuse === null && Math.hypot(i.x - f.x, i.z - f.z) < 6.6 && Math.abs(turn(Math.atan2(i.z - f.z, i.x - f.x) - f.heading)) < 0.32);
            if (i) Object.assign(i, { x: f.x + fx * 0.5, z: f.z + fz * 0.5, y: f.y + 0.5, vx: 0, vz: 0, vy: 0, chute: false });
          }
        }
        break;
      case 'sturm':
      case 'rutschen': {
        const ram = a.move === 'sturm';
        const pace = ram ? 11.5 : 10;
        if (once(0)) {
          word(ram ? 'Rammstoß' : 'Wuuusch', 1.2);
          Object.assign(f, { vx: fx * pace, vz: fz * pace });
        }
        const v = Math.hypot(f.vx, f.vz);
        if (v < 4) {
          // Against a wall.
          f.act = null;
          Object.assign(f, { state: 'down', t: 0.7 });
          word('Bonk');
          this.shout('hit', f.x, f.y + 1, f.z);
          return;
        }
        Object.assign(f, { vx: (f.vx / v) * pace, vz: (f.vz / v) * pace, heading: Math.atan2(f.vz, f.vx) });
        for (const o of this.around(f, 1.35 * big, 1.4)) {
          if (a.hit.has(o)) continue;
          a.hit.add(o);
          if (ram) this.hurt(o, 18, fx, fz, 11, 7, 0.9, f);
          else this.away(f, o, 11, 5, 6, 0.9);
        }
        break;
      }
      case 'list':
        if (once(0.1)) {
          const o = this.around(f, 8, 2.5).sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z))[0];
          this.shout('puff', f.x, f.y + 1, f.z);
          if (!o) break;
          // Behind the back, or beside if there is no floor.
          const at = [Math.PI, Math.PI / 2, -Math.PI / 2, 0].map((w) => [o.x + Math.cos(o.heading + w) * 1.15, o.z + Math.sin(o.heading + w) * 1.15] as const).find(([x, z]) => {
            // The highest one, so as not to end up inside a wall or a post.
            const b = this.floor(x, z, Infinity);
            return b && b.top > o.y - 1 && b.top < o.y + 0.4;
          });
          if (!at) break;
          Object.assign(f, { x: at[0], z: at[1], y: o.y, heading: Math.atan2(o.z - at[1], o.x - at[0]), vx: 0, vz: 0 });
          this.shout('puff', f.x, f.y + 1, f.z);
          word('Fuchslist', 1.2);
          if (o.item && !f.item) [f.item, o.item] = [o.item, null];
          this.hurt(o, 13, Math.cos(f.heading), Math.sin(f.heading), 9, 3, 0.5, f);
        }
        break;
      case 'tauchen': {
        const up = 1.3;
        if (a.t < up) {
          if (a.t - dt <= 0) this.shout('dig', f.x, f.y, f.z);
          f.safe = Math.max(f.safe, 0.08);
          // Out with the punch button, or where the floor ends.
          if (a.t > 0.3 && (f.want?.key === 'punch' || f.air > 0.06)) a.t = up;
        }
        if (once(up)) {
          this.shout('dig', f.x, f.y, f.z);
          word('Haps!', 1.5);
          Object.assign(f, { vy: 8.5, ground: null, want: null });
          for (const o of this.around(f, 2.2 * big, 2)) this.away(f, o, 20, 5, 9, 0.9);
        }
        break;
      }
      case 'dusche':
        if (once(0.2)) word('Platsch', 1.2);
        if (a.t > 0.2)
          for (const o of this.ahead(f, 7.5 * big, 0.3)) {
            if (o.safe) continue;
            if (o.state === 'ledge') this.unhook(o);
            this.release(o);
            this.daze(o, dt * 13, f);
            const k = (dt * 46) / o.char.weight / (o.giant ? 1.8 : 1);
            if (Math.hypot(o.vx, o.vz) < 9) Object.assign(o, { vx: o.vx + fx * k, vz: o.vz + fz * k });
          }
        break;
      case 'pups':
        if (once(0.12)) {
          word('Pfffrrrt', 1.3);
          this.clouds.push({ x: f.x - fx * 1.4, y: f.y, z: f.z - fz * 1.4, t: 4.5, by: f });
          f.vx += fx * 9;
          f.vz += fz * 9;
        }
        break;
      case 'flatter':
        if (once(0)) {
          word('Gack-gack', 1.2);
          Object.assign(f, { vy: 11.5, ground: null, glide: 1.5 });
          for (const o of this.around(f, 2.3, 2)) this.away(f, o, 6, 6, 3, 0.3);
        }
        break;
    }
    if (a.t >= a.long) f.act = null;
  }

  /** Whom a strike to the front can reach, nearest first. */
  private ahead(f: Fighter, range: number, arc: number, lying = true): Fighter[] {
    return this.around(f, range, 1.5)
      .filter((o) => (lying || o.state !== 'down') && (Math.hypot(o.x - f.x, o.z - f.z) < 0.6 || Math.abs(turn(Math.atan2(o.z - f.z, o.x - f.x) - f.heading)) < arc))
      .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z));
  }
  private around(f: Fighter, range: number, high: number): Fighter[] {
    return this.fighters.filter((o) => o !== f && o.state !== 'out' && o.state !== 'held' && !(o.safe && o.state !== 'ko') && Math.abs(o.y - f.y) < high + (o.state === 'ledge' ? 1 : 0) && Math.hypot(o.x - f.x, o.z - f.z) < range + (o.giant ? 0.4 : 0));
  }
  private away(f: { x: number; z: number }, o: Fighter, dmg: number, push: number, lift: number, down: number, by: Fighter | null = f as Fighter) {
    const d = Math.hypot(o.x - f.x, o.z - f.z) || 1;
    return this.hurt(o, dmg, (o.x - f.x) / d, (o.z - f.z) / d, push, lift, down, by);
  }

  private daze(o: Fighter, dmg: number, by: Fighter | null) {
    o.daze = Math.min(100, o.daze + (dmg * (by ? by.char.power * (by.giant ? 1.35 : 1) : 1) * this.heat) / (o.giant ? 1.6 : 1));
    o.calm = 0;
    if (by) o.by = { who: by, t: 0 };
  }

  /** A hit. Returns whether it landed. */
  private hurt(o: Fighter, dmg: number, dx: number, dz: number, push: number, lift: number, down: number, by: Fighter | null, sure = false): boolean {
    if (o.state === 'out' || (o.safe && !sure)) return false;
    const asleep = o.state === 'ko';
    this.daze(o, dmg, by);
    const k = ((0.3 + o.daze / 80) * this.heat * (by?.giant ? 1.35 : 1)) / (o.char.weight * (o.giant ? 1.8 : 1));
    if (o.state === 'ledge') this.unhook(o);
    if (down || o.daze >= 100) this.letGo(o, true);
    o.vx = o.vx * 0.3 + dx * push * k;
    o.vz = o.vz * 0.3 + dz * push * k;
    if (lift) {
      o.vy = lift * Math.min(1.5, Math.sqrt(k));
      o.ground = null;
    }
    if (o.daze >= 100 && !asleep) {
      Object.assign(o, { state: 'ko', t: 3.6, act: null });
      this.shout('ko', o.x, o.y + 2, o.z, 'K. o.', 1.5);
    } else if (!asleep && down) Object.assign(o, { state: 'down', t: down, act: null });
    if ((o.state === 'ko' || down > 0.6) && o.item) this.lose(o);
    // The blow goes through the body, and the knees get weak.
    o.body.jolt(dx, dz, Math.min(8, 2.5 + dmg * 0.22));
    o.body.tone = Math.min(o.body.tone, Math.max(0.15, 0.8 - dmg * 0.035));
    this.shout('bang', o.x, o.y + 1.1, o.z, '', Math.min(2, dmg / 14));
    return true;
  }

  /** For the hazards of a map: hits everyone who stands where `where` says. */
  sweep(where: (f: Fighter) => boolean, dmg: number, dx: number, dz: number, push: number, lift: number, flat = false) {
    for (const f of this.fighters) {
      if (f.state === 'out' || f.state === 'held' || !where(f)) continue;
      if (this.hurt(f, dmg, dx, dz, push, lift, 0.8, null)) f.safe = Math.max(f.safe, 0.7);
      if (flat) this.shout('flat', f.x, f.y + 1.5, f.z, 'Platsch', 1.4);
    }
  }

  // ---- Holding, hanging

  private letGo(f: Fighter, drop: boolean) {
    const o = f.holding;
    if (!o) return;
    f.holding = null;
    o.heldBy = null;
    if (o.state === 'held') o.state = 'free';
    if (drop) Object.assign(o, { vx: Math.cos(f.heading) * 3, vz: Math.sin(f.heading) * 3, vy: 3, safe: 0.4, ground: null });
  }
  /** Frees someone from both sides of a grip. */
  private release(o: Fighter) {
    if (o.holding) this.letGo(o, true);
    if (o.heldBy) this.letGo(o.heldBy, false);
  }
  private carry(o: Fighter) {
    const f = o.heldBy;
    if (!f || f.state !== 'free') {
      if (f) this.letGo(f, true);
      return;
    }
    const s = f.giant ? 1.4 : 1;
    Object.assign(o, { x: f.x + Math.cos(f.heading) * 0.35, z: f.z + Math.sin(f.heading) * 0.35, y: f.y + 1.75 * s, vx: 0, vy: 0, vz: 0, heading: f.heading });
  }
  private unhook(f: Fighter) {
    f.ledge = null;
    f.state = 'free';
    f.vy = Math.min(f.vy, 0);
  }
  private climb(f: Fighter) {
    const b = f.ledge!.block;
    this.unhook(f);
    f.want = null;
    // Up and inwards.
    const [nx, nz] = this.normal(b, f.x, f.z);
    Object.assign(f, { vy: JUMP * 1.08, vx: -nx * 3.4, vz: -nz * 3.4, safe: 0.25 });
    this.shout('hop', f.x, f.y, f.z);
  }
  /** The way out from the nearest edge of a block. */
  private normal(b: Block, x: number, z: number): [number, number] {
    if (b.round) {
      const d = Math.hypot(x - b.x, z - b.z) || 1;
      return [(x - b.x) / d, (z - b.z) / d];
    }
    return Math.abs(x - b.x) - b.hx > Math.abs(z - b.z) - b.hz ? [Math.sign(x - b.x), 0] : [0, Math.sign(z - b.z)];
  }
  private hook(f: Fighter) {
    if (f.vy > 0 || (f.state !== 'free' && f.state !== 'down') || f.clings >= 3 || Math.hypot(f.vx, f.vz) > 9 || (f.act && f.act.move !== 'flatter')) return;
    const b = this.blocks.find((b) => {
      if (b.gone || f.y > b.top - 0.5 || f.y < b.top - 1.9) return false;
      const d = b.round ? Math.hypot(f.x - b.x, f.z - b.z) - b.hx : Math.max(Math.abs(f.x - b.x) - b.hx, Math.abs(f.z - b.z) - b.hz);
      return d > 0 && d < 1.8;
    });
    // Not where another floor lies right on top of this edge.
    if (!b || this.floor(f.x, f.z, b.top + 0.1, 0.1)) return;
    const [nx, nz] = this.normal(b, f.x, f.z);
    const edge = b.round ? { x: b.x + nx * (b.hx + 0.35), z: b.z + nz * (b.hx + 0.35) } : { x: nx ? b.x + nx * (b.hx + 0.35) : f.x, z: nz ? b.z + nz * (b.hz + 0.35) : f.z };
    f.clings++;
    Object.assign(f, { ...edge, y: b.top - 1.5, vx: 0, vy: 0, vz: 0, state: 'ledge', t: [2.6, 1.6, 0.9][Math.min(3, Math.ceil(f.clings)) - 1], act: null, heading: Math.atan2(-nz, -nx), ledge: { block: b, ox: edge.x - b.x, oz: edge.z - b.z } });
    if (f.item) this.lose(f);
  }

  // ---- Physics

  /** The floor takes along whoever is on it. */
  private ride(f: Fighter, dt: number) {
    const g = f.ground;
    if (!g) return;
    if (g.spin) {
      const a = g.spin * dt;
      const [x, z] = [f.x - g.x, f.z - g.z];
      f.x = g.x + x * Math.cos(a) - z * Math.sin(a);
      f.z = g.z + x * Math.sin(a) + z * Math.cos(a);
      f.heading += a;
    }
    f.x += g.dx + ((g.belt ?? 0) + (g.slide?.[0] ?? 0)) * dt;
    f.z += g.dz + (g.slide?.[1] ?? 0) * dt;
  }

  /** Knocked down: here the body decides where the fighter is, not the other way round. */
  private tumble(f: Fighter, dt: number) {
    const { body } = f;
    this.ride(f, dt);
    this.shoved(f);
    body.tone = f.state === 'ko' ? 0.03 : 0.1;
    body.step(dt, f, { aim: aim(f, this.time, false), tone: body.tone, hold: 0, blocks: this.blocks, grip: f.ground?.ice ? 0.7 : 5 });
    const at = body.read();
    const [vx, vy, vz] = body.speed();
    const under = this.floor(at.x, at.z, body.mid('hip')[1]);
    const lies = under && vy < 2 && at.y < under.top + 0.25 ? under : null;
    if (lies && !f.ground && f.vy < -9) this.shout('land', at.x, lies.top, at.z);
    Object.assign(f, { ...at, y: lies ? lies.top : at.y, vx, vy: lies ? 0 : vy, vz, ground: lies, air: lies ? 0 : f.air + dt });
    this.mirror(f, vx, f.vy, vz);
    this.fence(f);
    if (!lies) this.hook(f);
    if (f.y < this.arena.deep) this.out(f);
  }
  /** Whatever the rules did to a fighter since the last step happens to the body. */
  private shoved(f: Fighter) {
    const m = f.body.mirror;
    f.body.shift(f.x - m.x, f.y - m.y, f.z - m.z);
    f.body.shove(f.vx - m.vx, f.vy - m.vy, f.vz - m.vz);
  }
  private mirror(f: Fighter, vx: number, vy: number, vz: number) {
    Object.assign(f.body.mirror, { x: f.x, y: f.y, z: f.z, vx, vy, vz });
  }

  /** After the fight the rules rest, but bodies do not. */
  private still = false;
  idle(dt: number) {
    this.still = true;
    this.flesh(dt);
    this.still = false;
  }

  /** Moves the bodies of all who are not knocked down, and lets bodies touch. */
  private flesh(dt: number) {
    this.time += dt;
    for (const f of this.fighters) {
      const { body } = f;
      const size = f.giant ? 1.6 : LARGE;
      body.size += (size - body.size) * Math.min(1, dt * 8);
      if (slack(f)) {
        // `tumble` has moved it. After the fight only this runs.
        if (this.still || body.fresh) this.tumble(f, dt);
        continue;
      }
      if (f.state === 'out') {
        // Falls on, out of sight.
        if (body.at('hipL')[1] > this.arena.deep - 9) body.step(dt, f, { aim: aim(f, this.time, false), tone: 0.05, hold: 0, blocks: null, grip: 0 });
        continue;
      }
      if (f.ground) body.walk += Math.min(Math.hypot(f.vx, f.vz), 8) * dt * 2.1;
      const m = body.mirror;
      // Someone who vanishes takes the body along.
      if (Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) > 1) body.shift(f.x - m.x, f.y - m.y, f.z - m.z);
      body.tone = Math.min(1, body.tone + dt * 2.2);
      body.step(dt, f, this.drive(f));
      this.mirror(f, ...body.speed());
    }
    if (!dt) return;
    const solid = this.fighters.filter((f) => f.state !== 'out' && !this.under(f));
    for (let i = 0; i < solid.length; i++)
      for (let j = i + 1; j < solid.length; j++) {
        const [a, b] = [solid[i]!, solid[j]!];
        if (a.holding !== b && b.holding !== a) Ragdoll.bump(a.body, b.body, a.char.weight, b.char.weight);
      }
  }
  private drive(f: Fighter): Drive {
    const { tone } = f.body;
    const all = { aim: aim(f, this.time, this.over && this.winner === f), tone, hold: 1, blocks: this.under(f) ? null : this.blocks, grip: 0 };
    if (f.state === 'held') {
      // Hangs in the hands of the other; whoever is awake kicks about.
      return { ...all, tone: f.daze >= 100 ? 0.12 : 0.6, hold: 0.8, blocks: null };
    }
    if (f.state === 'ledge' && f.ledge) {
      const [c, s] = [Math.cos(f.heading), Math.sin(f.heading)];
      const hand = (k: number): [number, number, number] => [f.x + c * 0.5 - s * k, f.ledge!.block.top + 0.09, f.z + s * 0.5 + c * k];
      return { ...all, tone: 0.3, hold: 0.08, pins: [['handL', hand(-0.24)], ['handR', hand(0.24)]] };
    }
    if (f.holding) {
      const o = f.holding.body;
      const [hip, chest] = [o.mid('hip'), o.mid('shoulder')];
      const left = f.body.at('shoulderL');
      const near = (p: number[]) => Math.hypot(p[0]! - left[0], p[2]! - left[2]);
      const low = (p: [number, number, number]): [number, number, number] => [p[0], p[1] - 0.2, p[2]];
      return { ...all, reach: near(hip) < near(chest) ? [['handL', low(hip)], ['handR', low(chest)]] : [['handL', low(chest)], ['handR', low(hip)]] };
    }
    return all;
  }

  private move(f: Fighter, dt: number) {
    const g = f.ground;
    this.ride(f, dt);
    const was = f.y;
    f.vy -= GRAVITY * dt * (f.glide && f.vy < 0 ? 0.3 : 1);
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    f.y += f.vy * dt;
    this.walls(f, was);
    this.fence(f);
    const b = this.floor(f.x, f.z, was + 0.3);
    if (b && f.vy <= 0 && f.y <= b.top + (g ? 0.05 : 0)) {
      if (!g && f.vy < -9) {
        this.shout('land', f.x, b.top, f.z);
        f.body.tone = Math.min(f.body.tone, 0.5);
      }
      f.y = b.top;
      f.vy = 0;
      f.ground = b;
      f.air = 0;
      if (f.state === 'free' && f.clings && this.clock) f.clings = Math.max(0, f.clings - dt / 2);
    } else {
      f.ground = null;
      f.air += dt;
      this.hook(f);
    }
    if (f.y < this.arena.deep) this.out(f);
  }

  /** Blocks are solid from the side. */
  private walls(f: Fighter, was: number) {
    for (const b of this.blocks) {
      if (b.gone || was >= b.top - 0.3 || was + 1.4 < b.top - b.h) continue;
      const r = 0.35;
      if (b.round) {
        const d = Math.hypot(f.x - b.x, f.z - b.z);
        if (d >= b.hx + r || d < 0.01) continue;
        const [nx, nz] = [(f.x - b.x) / d, (f.z - b.z) / d];
        f.x = b.x + nx * (b.hx + r);
        f.z = b.z + nz * (b.hx + r);
        const v = Math.min(0, f.vx * nx + f.vz * nz);
        f.vx -= nx * v;
        f.vz -= nz * v;
        continue;
      }
      const ox = b.hx + r - Math.abs(f.x - b.x);
      const oz = b.hz + r - Math.abs(f.z - b.z);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) {
        f.x += Math.sign(f.x - b.x || 1) * ox;
        f.vx = 0;
      } else {
        f.z += Math.sign(f.z - b.z || 1) * oz;
        f.vz = 0;
      }
    }
  }

  /** The ropes throw back whoever is not above them. From outside one climbs through. */
  private fence(f: Fighter) {
    const r = this.ropes;
    if (!r || f.y < r.top - 0.1 || f.y > r.top + r.high) return;
    for (const [p, v, h] of [['x', 'vx', r.hx], ['z', 'vz', r.hz]] as const) {
      const other = p === 'x' ? Math.abs(f.z) < r.hz + 0.5 : Math.abs(f.x) < r.hx + 0.5;
      const side = Math.sign(f[p]);
      if (!other || Math.abs(f[p]) < h - 0.25 || Math.abs(f[p]) > h + 0.5 || f[v] * side <= 0) continue;
      if (Math.abs(f[v]) > 4.5) this.shout('rope', f.x, f.y + 1, f.z);
      f[p] = side * (h - 0.25);
      f[v] = -side * Math.max(3.5, Math.abs(f[v]) * 1.05);
    }
  }

  /** The shark, while only its fin can be seen. */
  under(f: Fighter) {
    return f.act?.move === 'tauchen' && f.act.t < 1.3;
  }

  private apart() {
    const list = this.fighters.filter((f) => f.state !== 'out' && f.state !== 'held' && f.state !== 'ledge' && !this.under(f));
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i]!, list[j]!];
        if (Math.abs(a.y - b.y) > 1.3) continue;
        const r = 0.42 * (a.giant ? 1.4 : 1) + 0.42 * (b.giant ? 1.4 : 1);
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const d = Math.hypot(dx, dz) || 0.01;
        if (d >= r) continue;
        const wa = a.char.weight * (a.giant ? 1.8 : 1);
        const wb = b.char.weight * (b.giant ? 1.8 : 1);
        const k = (r - d) / d / (wa + wb);
        a.x -= dx * k * wb;
        a.z -= dz * k * wb;
        b.x += dx * k * wa;
        b.z += dz * k * wa;
      }
  }

  private out(f: Fighter) {
    this.release(f);
    Object.assign(f, { state: 'out', outAt: this.clock, act: null, item: null, ledge: null });
    // Who has won already may fall as deep as they like.
    if (this.over && this.winner === f) return this.shout('out', f.x, this.arena.deep, f.z);
    if (f.by && f.by.who !== f) f.by.who.kos++;
    this.shout('out', f.x, this.arena.deep, f.z, `${f.who.name} ist raus`, 1.2);
  }

  // ---- Items

  drop(kind: ItemKind, x: number, z: number, y = 11): Item {
    const item: Item = { kind, x, y: y + (this.floor(x, z, 9)?.top ?? 0), z, vx: 0, vy: 0, vz: 0, uses: USES[kind] ?? 1, chute: y > 3, from: null, age: 0, fuse: null, ground: null };
    this.items.push(item);
    return item;
  }
  private toss(f: Fighter) {
    const { kind, uses } = f.item!;
    f.item = null;
    this.begin(f, 'throw');
    f.act!.done = true;
    const far = kind === 'banana' ? 5 : kind === 'bomb' ? 9.5 : 13;
    const [fx, fz] = [Math.cos(f.heading), Math.sin(f.heading)];
    this.items.push({ kind, uses, x: f.x + fx * 0.8, y: f.y + 1.4, z: f.z + fz * 0.8, vx: fx * far + f.vx * 0.3, vz: fz * far + f.vz * 0.3, vy: 4, chute: false, from: f, age: 0, fuse: kind === 'bomb' ? 1.5 : null, ground: null });
  }
  private lose(f: Fighter) {
    const { kind, uses } = f.item!;
    f.item = null;
    this.items.push({ kind, uses, x: f.x, y: f.y + 1, z: f.z, vx: (this.rng() - 0.5) * 5, vz: (this.rng() - 0.5) * 5, vy: 5, chute: false, from: f, age: 0, fuse: null, ground: null });
  }

  private stuff(dt: number) {
    this.nextItem -= dt;
    if (this.nextItem <= 0 && this.items.length < 5) {
      this.nextItem = 5 + this.rng() * 4;
      const firm = this.blocks.filter((b) => !b.gone && b.crack === undefined && !b.thin && b.hx > 2);
      const b = firm[Math.floor(this.rng() * firm.length)];
      if (b) {
        const a = this.rng() * Math.PI * 2;
        const r = Math.sqrt(this.rng()) * 0.75;
        this.drop(ITEM_KINDS[Math.floor(this.rng() * ITEM_KINDS.length)]!, b.x + Math.cos(a) * r * b.hx, b.z + Math.sin(a) * r * (b.round ? b.hx : b.hz));
      }
    }
    this.items = this.items.filter((i) => this.item(i, dt));
  }

  /** One step for one item. False: it is used up. */
  private item(i: Item, dt: number): boolean {
    i.age += dt;
    const was = i.y;
    if (i.ground) {
      const g = i.ground;
      if (g.spin) {
        const a = g.spin * dt;
        const [x, z] = [i.x - g.x, i.z - g.z];
        i.x = g.x + x * Math.cos(a) - z * Math.sin(a);
        i.z = g.z + x * Math.sin(a) + z * Math.cos(a);
      }
      i.x += g.dx + ((g.belt ?? 0) + (g.slide?.[0] ?? 0)) * dt;
      i.z += g.dz + (g.slide?.[1] ?? 0) * dt;
      const k = Math.max(0, 1 - dt * 6);
      i.vx *= k;
      i.vz *= k;
    }
    i.vy = i.chute ? -3.4 : i.vy - GRAVITY * 0.8 * dt;
    i.x += i.vx * dt;
    i.z += i.vz * dt;
    i.y += i.vy * dt;
    const b = this.floor(i.x, i.z, was + 0.3);
    i.ground = null;
    if (b && i.y <= b.top) {
      Object.assign(i, { y: b.top, vy: 0, ground: b, chute: false });
    }
    if (i.y < this.arena.deep) return false;

    if (i.fuse !== null && (i.fuse -= dt) <= 0) {
      this.shout('blast', i.x, i.y + 0.5, i.z, 'Kabumm', 1.6);
      for (const f of this.fighters) if (f.state !== 'held' && Math.hypot(f.x - i.x, f.z - i.z) < 3.6 && Math.abs(f.y - i.y) < 3) this.away(i, f, 36, 11, 8, 1, i.from);
      return false;
    }
    const speed = Math.hypot(i.vx, i.vz);
    for (const f of this.fighters) {
      if (f.state === 'out' || f.state === 'held' || (f === i.from && i.age < 0.6) || Math.hypot(f.x - i.x, f.z - i.z) > 0.95 * (f.giant ? 1.4 : 1) || i.y < f.y - 0.5 || i.y > f.y + 2) continue;
      if (i.kind === 'banana' && i.from) {
        if (!f.ground || f.safe || f.state !== 'free') continue;
        const v = Math.hypot(f.vx, f.vz);
        const [dx, dz] = v > 1 ? [f.vx / v, f.vz / v] : [Math.cos(f.heading), Math.sin(f.heading)];
        this.hurt(f, 9, dx, dz, 7.5, 3.5, 1, i.from);
        this.shout('slip', f.x, f.y + 2, f.z, 'Hoppla', 1.2);
        return false;
      }
      if ((i.kind === 'chair' || i.kind === 'chicken') && i.from && speed > 5) {
        if (!this.hurt(f, i.kind === 'chair' ? 22 : 12, i.vx / speed, i.vz / speed, 7, 3, 0.6, i.from)) continue;
        this.shout('hit', i.x, i.y, i.z);
        i.vx *= -0.2;
        i.vz *= -0.2;
        i.vy = 4;
        return --i.uses > 0;
      }
      if (i.fuse !== null || f.state !== 'free' || f.item || f.holding || speed > 5) continue;
      if (i.kind === 'sausage') {
        f.daze = 0;
        this.shout('yum', f.x, f.y + 2, f.z, 'Mampf');
        return false;
      }
      if (i.kind === 'soda') {
        f.giant = 7;
        this.shout('yum', f.x, f.y + 2, f.z, 'Riesig!', 1.4);
        return false;
      }
      f.item = { kind: i.kind, uses: i.uses };
      this.shout('take', f.x, f.y + 1, f.z);
      return false;
    }
    return true;
  }

  private fog(dt: number) {
    this.clouds = this.clouds.filter((c) => {
      c.t -= dt;
      for (const f of this.fighters) {
        if (f === c.by || f.state === 'out' || Math.hypot(f.x - c.x, f.z - c.z) > 2.9 || Math.abs(f.y - c.y) > 2.5) continue;
        f.stink = 0.35;
        // The smell alone does not knock anyone out.
        if (f.daze < 85) this.daze(f, dt * 11, null);
      }
      return c.t > 0;
    });
  }

  private end() {
    if (this.over) return;
    const left = this.alive;
    if (left.length > 1 && this.clock < END_AT) return;
    this.over = true;
    this.winner = left.sort((a, b) => a.daze - b.daze)[0] ?? null;
  }
}
