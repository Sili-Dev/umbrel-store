import { D, inside, W, type Block, type Hole, type House, type Light, type Prop } from './city.ts';
import { combo, HEROES, PLAIN, type ComboId, type Hero, type Kind } from './cast.ts';
import { stepFair } from './fair.ts';
import { DEEP, stepWater, type Surge } from './harbour.ts';
import { wriggle } from './kraken.ts';
import { buildPlace } from './places.ts';
import { smash, stepWrecks, type Slab } from './wreck.ts';
import { stepEvents, type CityEvent } from './events.ts';
import { control as controlVillain, newShow, rulesOf, stepVillain, villainHurt, type Show } from './show.ts';
import { PLACES, VILLAINS, type PlaceId, type VillainId } from './villains.ts';
import { airMove, finish, force, igniteCombo, ultimate, stepUlts } from './powers.ts';

// Rules of the fight. +x is right, +z is towards the camera, y is up. Knows nothing of pictures.

export interface Who {
  id: number;
  name: string;
  color: number;
  human: boolean;
  /** Index of the hero; -1 is the villain, -2 one of its helpers. */
  hero: number;
}
/** What only villains can do. */
export type Extra = 'quake' | 'drag' | 'rain' | 'grab' | 'arms' | 'flood' | 'spin' | 'trick' | 'cars';
export interface Input {
  mx: number;
  mz: number;
  punch: boolean;
  jump: boolean;
  power: boolean;
  ult: boolean;
  more?: Extra | null;
  /** Buttons that are still down. */
  held?: { punch?: boolean; power?: boolean; jump?: boolean };
}
export const REST: Input = { mx: 0, mz: 0, punch: false, jump: false, power: false, ult: false };

/** `ko` waits to come back or to be helped up, `out` no longer takes part for now. */
export type State = 'free' | 'stun' | 'down' | 'ko' | 'out';
export type Move = 'punch' | 'force' | 'finish' | 'ult' | 'throw' | 'sweep' | 'leap' | 'pull' | 'ring' | 'aria' | 'whip' | 'bite' | 'swirl' | 'jackpot' | Extra;
export interface Act {
  move: Move;
  t: number;
  long: number;
  /** Seconds until it takes effect, and whether it has. */
  hit: number;
  done: boolean;
  /** Which blow in a row, or which way of doing it. */
  n: number;
  /** While this button stays down it is being charged. */
  key?: 'punch' | 'power' | null;
  /** Seconds charged so far. */
  held?: number;
}

/** What is told about somebody at the end. */
export interface Stat {
  taken: number;
  /** The hardest single hit. */
  best: number;
  combos: number;
  /** Attacks let go fully charged. */
  full: number;
  lights: number;
  saves: number;
  thrown: number;
  ults: number;
  /** Seconds in the air. */
  aloft: number;
}
/** A thread, how long it is, and whom the feet have hit on the way. */
export interface Swing {
  x: number;
  y: number;
  z: number;
  long: number;
  t: number;
  hits: Set<Fighter>;
}
export interface Fighter {
  who: Who;
  team: number;
  sort: 'hero' | 'villain' | 'fan';
  hero: Hero | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0 looks right, π/2 towards the camera. */
  heading: number;
  r: number;
  h: number;
  hp: number;
  max: number;
  ult: number;
  cool: number;
  state: State;
  /** Seconds left in this state. */
  t: number;
  act: Act | null;
  combo: number;
  comboT: number;
  /** What it stands on; null is the street, or the air. */
  on: Block | null;
  air: boolean;
  /** Seconds since the feet left the ground. */
  aloft: number;
  airUsed: number;
  fly: number;
  /** Hangs on a thread from up there. */
  swing: Swing | null;
  dash: number;
  hidden: number;
  dive: boolean;
  climb: boolean;
  safe: number;
  steady: number;
  rage: number;
  calm: number;
  giant: number;
  confuse: number;
  wet: number;
  /** Lit up by a power: the next one of somebody else sets off the combination. */
  mark: { kind: Kind; by: Fighter; t: number } | null;
  /** Seconds until it can be lit up again after a combination. */
  numb: number;
  carry: Prop | null;
  /** Seconds the hammer, shield or armour stay stolen. */
  lost: number;
  /** Seconds until projectiles can be dodged again. */
  sense: number;
  warn: number;
  arrow: number;
  /** Seconds spent draining a light, and which. */
  drain: number;
  light: Light | null;
  /** Seconds somebody has been helping. */
  help: number;
  /** The long beam of an ultimate. */
  beam: number;
  kos: number;
  falls: number;
  dealt: number;
  stat: Stat;
  last: { by: Fighter; t: number } | null;
  /** How far the blow that is being dealt was charged, 0 to 1. */
  charge: number;
  /** A button pressed a moment too early counts as soon as it can. */
  early: { key: 'punch' | 'jump' | 'power'; t: number } | null;
}

export type ShotKind = 'shield' | 'hammer' | 'shock' | 'arrow' | 'rock' | 'web' | 'prop' | 'ghost' | 'scrap' | 'card' | 'bumper' | 'horse' | 'spook';
export interface Shot {
  kind: ShotKind;
  by: Fighter;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Seconds left. */
  t: number;
  r: number;
  dmg: number;
  /** Follows this one. */
  at: Fighter | null;
  /** How sharply it turns. */
  steer: number;
  bounces: number;
  back: boolean;
  hits: Set<Fighter>;
  power: Kind | null;
  prop?: Prop;
  /** For arrows: 0 explodes, 1 stuns, 2 pulls. */
  n: number;
  stun?: number;
  down?: boolean;
  /** Goes through walls. */
  ghost?: boolean;
}
export interface Zone {
  kind: 'storm' | 'arrows' | 'meteor' | 'net' | 'crash' | 'wet' | 'puppet' | 'rift' | 'scrapfall' | 'arm' | 'coin' | 'bomb';
  x: number;
  y: number;
  z: number;
  r: number;
  /** Seconds until it starts, then how long it lasts. */
  wait: number;
  long: number;
  every: number;
  next: number;
  dmg: number;
  by: Fighter;
  power: Kind | null;
  stun?: number;
  down?: boolean;
  /** Hits a random enemy instead of a place. */
  roam?: boolean;
}
/** A shock wave along the floor: jump over it. */
export interface Ring {
  x: number;
  y: number;
  z: number;
  r: number;
  max: number;
  speed: number;
  dmg: number;
  by: Fighter;
  hits: Set<Fighter>;
}
export interface Shout {
  kind: string;
  x: number;
  y: number;
  z: number;
  size: number;
  hex?: string;
  /** Whose power, or which event: it looks and sounds different. */
  id?: string;
  /** Which way a wall looks. */
  way?: [number, number];
  /** The other end of a flash. */
  to?: [number, number, number];
}
interface HurtOptions {
  push?: number;
  up?: number;
  down?: boolean;
  stun?: number;
  /** Counts for combinations. */
  power?: Kind | null;
  /** Something that flies, so it can be blocked and dodged. */
  shot?: boolean;
  /** Where it came from, if not from the attacker. */
  from?: { x: number; z: number };
  /** No sparks: many small hits. */
  soft?: boolean;
}

export const GRAVITY = 26;
export const JUMP = 12;
/** As fast as anybody gets on a thread. */
const SWING = 17;
export const DRAIN = 1.5;
export const LIGHT_OFF = 25;
export const LONG = 180;
export const BACK = 3;
export const HELP = 3;
export const WAIT_HELP = 15;
export const COUNT = 3.4;
const TAXI_BACK = 15;
/** So that each combination stays something special. */
export const numb = (heroes: number) => 1.6 + 0.4 * heroes;
/** Found by letting computers play: how much of the damage counts, for whom. */
const AMONG_HEROES = 0.72;
const fromVillain = (heroes: number) => 0.36 + 0.018 * heroes;

export const cap = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const turnTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.z - a.z, b.x - a.x);
export const mid = (f: Fighter) => f.y + f.h * 0.55;

export function newFighter(who: Who, team: number, sort: Fighter['sort'], hp: number, r = 0.55, h = 2): Fighter {
  return {
    who, team, sort, hero: sort === 'hero' ? HEROES[who.hero]! : null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, heading: Math.PI / 2, r, h, hp, max: hp, ult: 0, cool: 0,
    state: 'free', t: 0, act: null, combo: 0, comboT: 0, on: null, air: false, aloft: 0, airUsed: 0, fly: 0, swing: null, dash: 0, hidden: 0, dive: false, climb: false, safe: 0, steady: 0,
    rage: 0, calm: 0, giant: 0, confuse: 0, wet: 0, mark: null, numb: 0, carry: null, lost: 0, sense: 0, warn: 0, arrow: 0, drain: 0, light: null, help: 0, beam: 0, kos: 0, falls: 0, dealt: 0, stat: { taken: 0, best: 0, combos: 0, full: 0, lights: 0, saves: 0, thrown: 0, ults: 0, aloft: 0 }, last: null, charge: 0, early: null,
  };
}
export const bodyOf = (f: Fighter) => f.hero?.body ?? PLAIN;
/** Whoever only taps never waits for this. */
const TAP = 0.12;
/** Nobody lurks with a charged fist for ever. */
const HELD = 2.6;
/** 0 to 1: heavy ones take longer. */
export const charged = (f: Fighter, a: Act | null = f.act) => cap(((a?.held ?? 0) - TAP) / (0.65 + bodyOf(f).swing * 0.35), 0, 1);

export interface Setup {
  mode: 'ffa' | 'boss';
  heroes: Who[];
  place?: PlaceId;
  /** Who plays the villain; without one it is the computer. */
  villain?: Who | null;
}

export class Battle {
  readonly mode: 'ffa' | 'boss';
  readonly rng: () => number;
  readonly place: PlaceId;
  readonly villain: VillainId;
  houses: House[];
  blocks: Block[];
  lights: Light[];
  props: Prop[];
  holes: Hole[];
  slabs: Slab[] = [];
  fighters: Fighter[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  rings: Ring[] = [];
  log: Shout[] = [];
  countdown = COUNT;
  clock = 0;
  /** Seconds the whole city stays dark. */
  dark = 0;
  /** A draw: the next knockout decides. */
  sudden = false;
  /** Seconds the water still stays, and how high it is, 0 to 1. */
  flood = 0;
  tide = 0;
  nextFlash = 5;
  surges: Surge[] = [];
  lostPiers: { p: Block; t: number }[] = [];
  /** The carousel: how fast it turns, how far it has, who is about to be thrown off, and when the next horse goes. */
  spin = 0.35;
  disc = 0;
  dizzy = new Map<Fighter, number>();
  gallop = 0;
  over = false;
  winner: Fighter | 'heroes' | 'villain' | null = null;
  event: CityEvent | null = null;
  nextEvent = 22;
  show: Show | null = null;
  /** Whoever gets hit by a train or the like was hit by the city. */
  readonly city = newFighter({ id: -50, name: 'Die Stadt', color: 0, human: false, hero: -3 }, -1, 'fan', 1);
  lastUlt: { by: Fighter; t: number } | null = null;

  constructor(setup: Setup, rng: () => number = Math.random) {
    this.mode = setup.mode;
    this.rng = rng;
    this.place = setup.place ?? 'broadway';
    this.villain = PLACES[this.place].villain;
    const city = buildPlace(this.place);
    this.houses = city.houses;
    this.blocks = city.blocks;
    this.lights = city.lights;
    this.props = city.props;
    this.holes = city.holes;
    const boss = setup.mode === 'boss';
    setup.heroes.forEach((who, i) => {
      const f = newFighter(who, boss ? 0 : i, 'hero', HEROES[who.hero]!.hp);
      const n = setup.heroes.length;
      if (boss) Object.assign(f, { x: (i - (n - 1) / 2) * 2.4, z: 7.6, heading: -Math.PI / 2 });
      else {
        const a = (i / n) * Math.PI * 2 + 0.4;
        Object.assign(f, { x: Math.cos(a) * (n > 4 ? 13 : 9), z: 2 + Math.sin(a) * 4.6, heading: a + Math.PI });
      }
      this.fighters.push(f);
    });
    if (boss) this.show = newShow(this, setup.villain ?? { id: -99, name: VILLAINS[this.villain].name, color: 7, human: false, hero: -1 }, setup.heroes.length);
  }

  shout(kind: string, x: number, y: number, z: number, size = 1, more: Partial<Shout> = {}) {
    this.log.push({ kind, x, y, z, size, ...more });
  }
  pick<T>(list: T[]): T {
    return list[Math.floor(this.rng() * list.length)]!;
  }

  foes(f: Fighter) {
    // Who sees ghosts, hits friends as well.
    return this.fighters.filter((e) => e !== f && (e.team !== f.team || (f.confuse > 0 && f.sort !== 'hero')) && e.state !== 'ko' && e.state !== 'out');
  }
  /** The enemy a move goes to: near, and rather in front. */
  aim(f: Fighter, range: number, seeHidden = false): Fighter | null {
    let best: Fighter | null = null;
    let least = Infinity;
    for (const e of this.foes(f)) {
      const d = gap(f, e) - e.r;
      if (d > range || e.safe > 1 || (e.hidden > 0 && !seeHidden && d > 2.2)) continue;
      const dot = d < 0.6 ? 1 : Math.cos(turnTo(f, e) - f.heading);
      const s = (d + 1) * (1.7 - dot) + Math.abs(e.y - f.y) * 0.4 + (e.sort === 'fan' ? 2 : 0);
      if (s < least) [best, least] = [e, s];
    }
    return best;
  }

  /** The highest thing under (x, z) that is not above y; null over a hole. */
  floor(x: number, z: number, y: number, floats = false): { top: number; on: Block | null } | null {
    let top = -Infinity;
    let on: Block | null = null;
    for (const b of this.blocks) if (b.top <= y + 0.35 && b.top > top && inside(b, x, z)) [top, on] = [b.top, b];
    if (on) return { top, on };
    const h = this.holes.find((h) => !(floats && h.slab) && inside(h, x, z));
    return !h ? { top: 0, on: null } : floats && h.water ? { top: -DEEP, on: null } : null;
  }

  hurt(e: Fighter, n: number, by: Fighter, o: HurtOptions = {}): boolean {
    if (this.over || e.state === 'ko' || e.state === 'out' || e.safe > 0) return false;
    const from = o.from ?? by;
    if (o.shot && e.state === 'free') {
      const front = Math.cos(turnTo(e, from) - e.heading);
      if (e.hero?.id === 'vanguard' && !e.air && !e.act && e.lost <= 0 && front > 0.35) {
        this.shout('block', e.x + Math.cos(e.heading) * 0.7, mid(e), e.z + Math.sin(e.heading) * 0.7);
        return false;
      }
      if (e.hero?.id === 'web' && e.sense <= 0) {
        e.sense = 6;
        e.warn = 0;
        const a = turnTo(e, from) + (this.rng() < 0.5 ? 1 : -1) * 1.4;
        Object.assign(e, { vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, dash: 0.16 });
        this.shout('dodge', e.x, e.y + 2, e.z);
        return false;
      }
    }
    let dmg = n * (by.sort === 'hero' ? (e.sort === 'hero' ? AMONG_HEROES : 1) : this.show ? fromVillain(this.show.heroes) * (by === this.city ? 1 : rulesOf(this.villain).force) : 0.62);
    if (by.hero?.id === 'gamma') dmg *= 1 + by.rage / 100;
    if (by.giant > 0) dmg *= 1.5;
    if (by.hero?.id === 'titan' && (e.state !== 'free' || e.confuse > 0)) dmg *= 1.4;
    if (e.state === 'down') dmg *= 0.6;
    if (e.sort === 'villain') dmg = villainHurt(this, e, dmg, o.power ?? null);
    const at = { x: e.x - Math.cos(turnTo(from, e)) * e.r * 0.6, y: Math.min(mid(e), Math.max(e.y + 0.6, by.y + 1.4)), z: e.z - Math.sin(turnTo(from, e)) * e.r * 0.6 };
    if (!o.soft) this.shout(dmg >= 14 || o.down ? 'bang' : 'hit', at.x, at.y, at.z, cap(dmg / 14, 0.5, 2.2));
    e.hp -= dmg;
    e.calm = 0;
    by.dealt += dmg;
    e.stat.taken += dmg;
    by.stat.best = Math.max(by.stat.best, dmg);
    by.ult = Math.min(100, by.ult + Math.min(6, 1 + n * 0.13) * (this.dark > 0 ? 3 : 1) * (by.sort === 'villain' ? 0.5 : 1));
    if (e.hero?.id === 'gamma') e.rage += dmg * 0.4;
    if (by.hero?.id === 'gamma') Object.assign(by, { rage: by.rage + n * 0.12, calm: 0 });
    if (by.team !== e.team) e.last = { by, t: 6 };
    e.hidden = 0;

    const heavy = e.sort === 'villain' || e.giant > 0;
    if (o.push && !heavy) {
      const a = turnTo(from, e);
      const far = o.push / Math.sqrt(bodyOf(e).mass);
      e.vx = Math.cos(a) * far;
      e.vz = Math.sin(a) * far;
      e.dash = Math.max(e.dash, 0.12);
    }
    if (o.up && !heavy) [e.vy, e.air] = [o.up, true];
    if (e.hp <= 0) {
      this.knockout(e);
      return true;
    }
    if (o.stun) this.stun(e, o.stun);
    else if (o.down && !heavy && e.state !== 'down') this.fell(e);
    else if (!heavy && e.act && e.act.move !== 'ult' && !e.act.done && dmg > 7 * bodyOf(e).mass && e.sort !== 'fan') e.act = null;

    if (o.power && by.sort === 'hero' && this.mode === 'boss' && e.team !== by.team && this.fighters.includes(e) && !e.numb) {
      const m = e.mark;
      if (m && m.by !== by) {
        e.mark = null;
        e.numb = numb(this.show?.heroes ?? 4);
        this.setOff(combo(m.kind, o.power), e, m.by, by, 1);
      } else e.mark = { kind: o.power, by, t: 3 };
    }
    return true;
  }
  /** Two powers together. `size` 3 is what two ultimates make. */
  setOff(id: ComboId, e: Fighter, a: Fighter, b: Fighter, size: number) {
    igniteCombo(this, id, e, a, b, size);
  }

  stun(e: Fighter, long: number) {
    if (e.steady > 0 || e.state === 'ko' || e.state === 'out') return;
    this.drop(e);
    if (e.sort === 'villain') long = Math.min(2, long * 0.6);
    if (e.giant > 0) long *= 0.4;
    Object.assign(e, { state: 'stun', t: long, act: null, fly: 0, dive: false, beam: 0, steady: long + (e.sort === 'villain' ? 5 : 1.6) });
    this.shout('stun', e.x, e.y + e.h, e.z);
  }
  fell(e: Fighter) {
    this.drop(e);
    Object.assign(e, { state: 'down', t: 0.9, act: null, fly: 0, dive: false, beam: 0 });
  }
  knockout(e: Fighter) {
    this.drop(e);
    const by = e.last?.by;
    Object.assign(e, { hp: 0, state: 'ko', t: this.mode === 'ffa' ? BACK : WAIT_HELP, act: null, fly: 0, dive: false, beam: 0, giant: 0, hidden: 0, confuse: 0, mark: null, lost: 0, help: 0, rage: 0, drain: 0, light: null });
    e.falls++;
    if (by && by.team !== e.team) by.kos++;
    this.shout('ko', e.x, e.y + 1, e.z, e.sort === 'fan' ? 0.7 : 1.6);
    if (e.sort === 'fan') this.fighters.splice(this.fighters.indexOf(e), 1);
    if (this.sudden && by?.sort === 'hero' && this.mode === 'ffa') this.finishFight(by);
  }
  finishFight(w: Fighter | 'heroes' | 'villain') {
    this.over = true;
    this.winner = w;
  }

  // Parts of the city

  drop(f: Fighter) {
    const p = f.carry;
    if (!p) return;
    f.carry = null;
    this.vanish(p);
    this.shout('break', p.x, p.y, p.z);
  }
  vanish(p: Prop) {
    if (p.kind === 'rubble') this.props.splice(this.props.indexOf(p), 1);
    else Object.assign(p, { state: 'gone', t: TAXI_BACK + (p.kind === 'tank' ? 10 : p.kind === 'crate' || p.kind === 'horse' ? -4 : 0) });
  }
  rubble(x: number, y: number, z: number): Prop {
    const p: Prop = { kind: 'rubble', x, y, z, turn: this.rng() * 6, home: { x, y, z, turn: 0 }, state: 'stand', t: 0 };
    this.props.push(p);
    return p;
  }
  /** Tips a water tower, a board or a lamp over, into the direction `a`. */
  topple(p: Prop, a: number, by: Fighter) {
    if (p.state !== 'stand') return;
    const far = p.kind === 'tank' ? 7 : 3.5;
    p.fall = { x: cap(p.x + Math.cos(a) * far, -W + 1, W - 1), z: cap(p.z + Math.sin(a) * far, -D + 1, D - 1), by };
    p.turn = -a;
    Object.assign(p, { state: 'fall', t: 0.75 });
    this.shout('creak', p.x, p.y + 2, p.z);
  }
  throwProp(p: Prop, by: Fighter, at: Fighter | null, power: Kind | null, scale = 1) {
    const dmg = { taxi: 26, tank: 28, lamp: 15, board: 19, rubble: 14, crate: 22, horse: 22 }[p.kind] * scale;
    const s = this.shoot('prop', by, at, 19, { dmg, power, r: p.kind === 'taxi' || p.kind === 'tank' || p.kind === 'crate' || p.kind === 'horse' ? 1.3 : 0.8, steer: 2.4, down: true, t: 1.7 });
    Object.assign(s, { prop: p, y: Math.max(p.y, by.y + 1.4) });
    p.state = 'fly';
    by.stat.thrown++;
    return s;
  }

  shoot(kind: ShotKind, by: Fighter, at: Fighter | null, speed: number, more: Partial<Shot> = {}): Shot {
    const y = by.y + Math.min(by.h * 0.65, 3.4);
    const c = by.charge;
    speed *= 1 + c * 0.3;
    const s: Shot = { kind, by, x: by.x + Math.cos(by.heading) * (by.r + 0.3), y, z: by.z + Math.sin(by.heading) * (by.r + 0.3), vx: 0, vy: 0, vz: 0, t: 1.4, r: 0.45, dmg: 8, at, steer: 3, bounces: 0, back: false, hits: new Set(), power: null, n: 0, ...more };
    const [dx, dy, dz] = at ? [at.x - s.x, mid(at) - s.y, at.z - s.z] : [Math.cos(by.heading), 0, Math.sin(by.heading)];
    const l = Math.hypot(dx, dy, dz) || 1;
    [s.vx, s.vy, s.vz] = [(dx / l) * speed, (dy / l) * speed, (dz / l) * speed];
    s.dmg *= 1 + c;
    s.r *= 1 + c * 0.5;
    this.shots.push(s);
    if (at?.hero?.id === 'web') at.warn = 0.8;
    return s;
  }
  /** Hurts everyone around. */
  blast(by: Fighter, x: number, y: number, z: number, r: number, dmg: number, o: HurtOptions = {}) {
    let n = 0;
    for (const e of [...this.foes(by)]) if (gap(e, { x, z }) < r + e.r && e.y < y + 3 && e.y + e.h > y - 1.5 && this.hurt(e, dmg, by, { from: { x, z }, ...o })) n++;
    return n;
  }

  /** From a hole, or from wherever else nobody can stand, onto the next roof. */
  rescue(f: Fighter) {
    const h = [...this.houses].sort((a, b) => gap(a, f) - gap(b, f))[0]!;
    this.drop(f);
    Object.assign(f, { x: h.x + (this.rng() - 0.5) * h.hx, z: h.z + (this.rng() - 0.5) * h.hz, y: h.top, vx: 0, vy: 0, vz: 0, air: false, on: h, fly: 0, dive: false, act: null, safe: 1 });
    this.shout('warp', f.x, f.y + 1, f.z);
  }

  // One step

  step(dt: number, inputs: Map<number, Input>) {
    if (this.countdown > 0) {
      this.countdown -= dt;
      return;
    }
    if (!this.over) this.clock += dt;
    this.power(dt);
    for (const b of this.blocks) b.dx = b.dy = b.dz = 0;
    stepWrecks(this, dt);
    if (!this.over) stepEvents(this, dt);
    stepWater(this, dt);
    stepFair(this, dt, this.fighters.find((f) => f.sort === 'villain') ?? this.city);
    if (this.show) stepVillain(this, dt);
    for (const f of [...this.fighters]) this.live(f, this.over ? REST : (inputs.get(f.who.id) ?? REST), dt);
    stepUlts(this, dt);
    this.stepProps(dt);
    this.stepShots(dt);
    this.stepZones(dt);
    if (!this.over) this.judge();
  }
  /** The fight has not started or is over: people only stand and fall. */
  idle(dt: number) {
    for (const f of this.fighters) if (f.state !== 'out') this.move(f, REST, dt);
  }

  private power(dt: number) {
    for (const l of this.lights) if (l.off > 0 && !this.dark) l.off = Math.max(0, l.off - dt);
    if (this.dark > 0) {
      this.dark -= dt;
      if (this.dark <= 0 && this.sudden) this.dark = 1;
      if (this.dark <= 0) {
        this.dark = 0;
        for (const l of this.lights) l.off = 0;
        this.shout('dawn', 0, 5, 0, 2);
      }
    } else if (this.lights.filter((l) => !l.off).length < this.lights.length / 5) this.blackout();
  }
  blackout(long = 10) {
    this.dark = long;
    this.shout('dark', 0, 5, 0, 2.2);
  }

  private judge() {
    if (this.mode === 'ffa') {
      if (this.clock < LONG || this.sudden) return;
      const best = Math.max(...this.fighters.map((f) => f.kos));
      const top = this.fighters.filter((f) => f.kos === best);
      if (top.length === 1) return this.finishFight(top[0]!);
      this.sudden = true;
      this.blackout();
      return;
    }
    const m = this.fighters.find((f) => f.sort === 'villain');
    if (!m || m.state === 'ko') this.finishFight('heroes');
    else if (!this.fighters.some((f) => f.sort === 'hero' && f.state !== 'ko' && f.state !== 'out')) this.finishFight('villain');
  }

  private live(f: Fighter, input: Input, dt: number) {
    const less = (v: number) => Math.max(0, v - dt);
    f.cool = less(f.cool);
    f.safe = less(f.safe);
    f.steady = less(f.steady);
    f.hidden = less(f.hidden);
    f.confuse = less(f.confuse);
    f.wet = less(f.wet);
    f.sense = less(f.sense);
    f.warn = less(f.warn);
    f.giant = less(f.giant);
    f.lost = less(f.lost);
    f.dash = less(f.dash);
    f.numb = less(f.numb);
    if (!(f.comboT = less(f.comboT)) && !f.act) f.combo = 0;
    if (f.mark && (f.mark.t -= dt) <= 0) f.mark = null;
    if (f.last && (f.last.t -= dt) <= 0) f.last = null;
    if ((f.calm += dt) > 3) f.rage = Math.max(0, f.rage - dt * 5);
    if (f.sort === 'hero') [f.r, f.h] = f.giant > 0 ? [1, 3.6] : [f.hero!.id === 'gamma' ? 0.75 : 0.55, 2];

    // Against a villain it is a long evening: whoever stays out of trouble recovers.
    if (this.mode === 'boss' && f.sort === 'hero' && f.state === 'free' && f.calm > 4) f.hp = Math.min(f.max, f.hp + 4 * dt);

    if (f.state !== 'free' || this.over) f.swing = null;
    if (f.state === 'out') return;
    if (f.state === 'ko') {
      this.lie(f, dt);
      this.move(f, REST, dt);
      return;
    }
    if (f.state !== 'free') {
      if (input.punch || input.jump || input.power) wriggle(this, f);
      f.t -= dt;
      if (f.t <= 0) {
        if (f.state === 'down') f.safe = Math.max(f.safe, 0.5);
        f.state = 'free';
      }
      this.move(f, REST, dt);
      return;
    }
    const i = f.confuse > 0 ? { ...input, mx: -input.mx, mz: -input.mz } : input;
    if (f.sort === 'villain') controlVillain(this, f, i);
    else if (!this.over) this.control(f, i, dt);
    if (f.act) this.act(f, i, dt);
    this.move(f, i, dt);
    if (f.sort !== 'fan') this.suck(f, dt);
  }

  private lie(f: Fighter, dt: number) {
    if (this.over) return;
    if (this.mode === 'ffa') {
      if ((f.t -= dt) > 0) return;
      // Where the others are not.
      const spots = this.houses.map((h) => ({ h, d: Math.min(...this.foes(f).map((e) => gap(e, h)), 99) })).sort((a, b) => b.d - a.d);
      const h = spots[Math.floor(this.rng() * 2)]!.h;
      Object.assign(f, { state: 'free', hp: f.max, x: h.x, z: h.z, y: h.top + 4, vx: 0, vy: 0, vz: 0, air: true, safe: 2, last: null, cool: 0 });
      this.shout('warp', f.x, f.y, f.z);
      return;
    }
    if (f.sort !== 'hero') return;
    const helper = this.fighters.find((e) => e.sort === 'hero' && e.state === 'free' && gap(e, f) < 2.2 && Math.abs(e.y - f.y) < 1.5);
    f.help = helper ? f.help + dt : Math.max(0, f.help - dt);
    if (f.help >= HELP) {
      if (helper) helper.stat.saves++;
      this.revive(f);
    }
    else if (!helper && (f.t -= dt) <= 0) f.state = 'out';
  }
  revive(f: Fighter) {
    Object.assign(f, { state: 'free', hp: f.max * 0.5, safe: 2, help: 0, t: 0, last: null });
    this.shout('warp', f.x, f.y + 1, f.z);
  }

  private suck(f: Fighter, dt: number) {
    const l = this.lights.find((l) => !l.off && gap(l, f) < 1.9 + (f.sort === 'villain' ? 1 : 0) && Math.abs(l.y - f.y) < 1.4);
    if (!l || this.dark || f.ult >= 100 || f.air) {
      f.drain = 0;
      f.light = null;
      return;
    }
    if (f.light !== l) [f.light, f.drain] = [l, 0];
    if ((f.drain += dt) < DRAIN) return;
    l.off = LIGHT_OFF;
    f.stat.lights++;
    f.ult = Math.min(100, f.ult + 12);
    f.light = null;
    f.drain = 0;
    this.shout('sap', l.x, l.y + 2.5, l.z, 1, { to: [f.x, mid(f), f.z] });
  }

  begin(f: Fighter, move: Move, long: number, hit: number, n = 0, key: Act['key'] = null) {
    f.act = { move, t: 0, long, hit, done: false, n, key, held: 0 };
  }

  private control(f: Fighter, i: Input, dt: number) {
    if (i.ult && f.ult >= 100 && f.hero && !(f.act?.move === 'ult')) {
      this.drop(f);
      f.ult = 0;
      f.stat.ults++;
      ultimate(this, f);
      return;
    }
    const { swing, fall } = bodyOf(f);
    // The next blow of a row comes sooner than anything else, but heavy fists have to come back first.
    const recovering = f.act && f.act.done && f.act.move === 'punch' && (!i.punch && f.early?.key !== 'punch' ? true : f.act.t > f.act.hit + 0.11 * swing);
    if (f.early && (f.early.t -= dt) <= 0) f.early = null;
    const key = i.jump ? 'jump' : i.punch ? 'punch' : i.power ? 'power' : null;
    if (f.act && !recovering) {
      if (key) f.early = { key, t: 0.3 };
      return;
    }
    if (!key && f.early) i = { ...i, [f.early.key]: true };
    f.early = null;
    if (i.jump) {
      if (!f.air) {
        Object.assign(f, { vy: JUMP * Math.sqrt(fall), air: true, aloft: 0, on: null });
        // Even heavy ones push off in the direction they want to go.
        const l = Math.hypot(i.mx, i.mz);
        const push = (f.hero?.speed ?? 0) * 0.6;
        if (l > 0.2 && (f.vx * i.mx + f.vz * i.mz) / l < push) Object.assign(f, { vx: (i.mx / l) * push, vz: (i.mz / l) * push });
        this.shout('hop', f.x, f.y, f.z);
      } else if (f.hero && !f.dive) airMove(this, f, i);
      f.act = null;
      return;
    }
    if (i.punch) {
      f.swing = null;
      if (f.carry) return this.begin(f, 'throw', 0.35, 0.12, 0, 'punch');
      if (f.air && f.aloft > 0.12 && !f.fly && f.sort === 'hero' && f.y - (this.floor(f.x, f.z, f.y)?.top ?? 0) > 0.8) {
        Object.assign(f, { dive: true, vy: -17, act: null });
        const e = this.aim(f, 5);
        if (e) f.heading = turnTo(f, e);
        const s = e ? Math.min(9, gap(f, e) * 3) : 4;
        Object.assign(f, { vx: Math.cos(f.heading) * s, vz: Math.sin(f.heading) * s, dash: 0.6 });
        return;
      }
      if (f.sort === 'fan') return this.begin(f, 'bite', 0.6, 0.3);
      const e = this.aim(f, 3.2, true);
      if (e) f.heading = turnTo(f, e);
      const n = (f.combo % 3) + 1;
      f.combo = n;
      f.comboT = 0.75;
      return this.begin(f, 'punch', (n === 3 ? 0.42 : 0.3) * swing, 0.09 * swing ** 1.5, n, 'punch');
    }
    if (i.power && f.hero) {
      if (f.carry) return this.begin(f, 'throw', 0.35, 0.12, 0, 'power');
      if (f.combo === 2 && f.comboT > 0) {
        f.combo = 0;
        const e = this.aim(f, 6);
        if (e) f.heading = turnTo(f, e);
        return this.begin(f, 'finish', 0.55 * swing, 0.16 * swing, 0, 'power');
      }
      if (f.cool > 0) return;
      const e = this.aim(f, 18);
      if (e) f.heading = turnTo(f, e);
      return this.begin(f, 'force', 0.4 * swing, 0.14 * swing, 0, f.hero.id === 'gamma' || f.lost > 0 ? null : 'power');
    }
  }

  private act(f: Fighter, i: Input, dt: number) {
    const a = f.act!;
    a.t += dt;
    if (!a.done && a.t >= a.hit) {
      if (a.key && i.held?.[a.key] && a.held! < HELD) {
        // Drawn back and waiting for the button to be let go.
        const before = charged(f);
        a.t = a.hit;
        a.held! += dt;
        const now = charged(f);
        if (!before && now) this.shout('charge', f.x, f.y + 1, f.z, 1, { hex: f.hero?.hex, id: f.hero?.id });
        if (before < 1 && now >= 1) this.shout('full', f.x, f.y + 1, f.z, 1, { hex: f.hero?.hex, id: f.hero?.id });
        if (a.move === 'punch') f.comboT = Math.max(f.comboT, 0.75 * bodyOf(f).swing);
        return;
      }
      f.charge = charged(f);
      if (f.charge >= 1) f.stat.full++;
      if (f.charge > 0) {
        const e = this.aim(f, a.move === 'punch' ? 4 : a.move === 'finish' ? 6 : 20, a.move === 'punch');
        if (e) f.heading = turnTo(f, e);
        this.shout('release', f.x + Math.cos(f.heading), f.y + 1.2, f.z + Math.sin(f.heading), 0.7 + f.charge, { hex: f.hero?.hex, id: f.hero?.id });
      }
      a.done = true;
      if (a.move === 'punch') this.blow(f, a.n);
      else if (a.move === 'force') {
        f.cool = f.hero!.cool;
        this.shout('force', f.x + Math.cos(f.heading), f.y + 1.3, f.z + Math.sin(f.heading), 1 + f.charge, { hex: f.hero!.hex, id: f.hero!.id });
        force(this, f);
      } else if (a.move === 'finish') finish(this, f);
      else if (a.move === 'throw' && f.carry) {
        const p = f.carry;
        f.carry = null;
        const at = this.aim(f, 24);
        if (at) f.heading = turnTo(f, at);
        this.throwProp(p, f, at, f.hero?.kind ?? null);
        this.shout('fling', f.x, f.y + 2, f.z);
        f.cool = f.hero?.cool ?? 2;
      } else if (a.move === 'bite') {
        const e = this.aim(f, 1.4, true);
        if (e && Math.abs(e.y - f.y) < 1.8) this.hurt(e, 4, f, { push: 4 });
      }
      // The villain's blow lands later in this step; it is needed until then.
      if (f.sort !== 'villain') f.charge = 0;
    }
    if (a.t >= a.long && f.act === a) f.act = null;
  }
  private blow(f: Fighter, n: number) {
    const c = f.charge;
    const heavy = n === 3 || c > 0.4;
    if (c > 0.4) f.combo = 3;
    const reach = 1.35 * (f.giant > 0 ? 1.7 : 1) + f.r + c * 0.5;
    let some = false;
    // A little step forward, so blows do not end in the air.
    const step = 3.2 + c * 11;
    Object.assign(f, { vx: Math.cos(f.heading) * step, vz: Math.sin(f.heading) * step, dash: 0.08 + c * 0.06 });
    for (const e of [...this.foes(f)]) {
      const d = gap(f, e) - e.r;
      if (d > reach || e.y > f.y + f.h || e.y + e.h < f.y || (d > 0.3 && Math.cos(turnTo(f, e) - f.heading) < 0.3)) continue;
      some = this.hurt(e, ((n === 3 ? 9 : 5) + c * 15) * (f.hero?.power ?? 1), f, heavy ? { push: 9 + c * 9, up: 5 + c * 3, down: true } : { push: 2.5 }) || some;
    }
    // Bare walls and, from heavy fists, the street give way, too.
    if (heavy) smash(this, f.x + Math.cos(f.heading) * 1.4, f.y + 1.2, f.z + Math.sin(f.heading) * 1.4, ((n === 3 ? 9 : 5) + c * 22) * bodyOf(f).mass, bodyOf(f).mass > 1.35 ? 0.6 + c * 1.6 : 0, f);
    if (!some) this.shout('miss', f.x + Math.cos(f.heading), f.y + 1.3, f.z + Math.sin(f.heading));
  }

  /** Swinging: a weight on a thread that also steers. */
  private sway(f: Fighter, i: Input, dt: number) {
    const s = f.swing!;
    s.t += dt;
    f.vy -= GRAVITY * dt;
    f.vx += i.mx * 15 * dt;
    f.vz += i.mz * 15 * dt;
    // The thread is drawn in until the feet clear the ground.
    const low = this.floor(f.x, f.z, f.y)?.top ?? 0;
    s.long = Math.max(3, Math.min(s.long, Math.max(s.y - low - 1.1, s.long - 11 * dt)));
    const next = { x: f.x + f.vx * dt - s.x, y: f.y + f.vy * dt - s.y, z: f.z + f.vz * dt - s.z };
    const d = Math.hypot(next.x, next.y, next.z);
    if (d > s.long) {
      const [nx, ny, nz] = [next.x / d, next.y / d, next.z / d];
      const out = f.vx * nx + f.vy * ny + f.vz * nz;
      const back = Math.min(9, (d - s.long) / dt);
      const k = Math.max(0, out) + back * 0.35;
      f.vx -= nx * k;
      f.vy -= ny * k;
      f.vz -= nz * k;
    }
    const v = Math.hypot(f.vx, f.vy, f.vz);
    if (v > SWING) [f.vx, f.vy, f.vz] = [(f.vx / v) * SWING, (f.vy / v) * SWING, (f.vz / v) * SWING];
    if (Math.hypot(f.vx, f.vz) > 1) f.heading = Math.atan2(f.vz, f.vx);
    // Feet first through whoever is in the way.
    if (v > 7) for (const e of [...this.foes(f)]) {
      if (s.hits.has(e) || gap(e, f) > e.r + f.r + 0.5 || e.y > f.y + f.h || e.y + e.h < f.y - 0.3) continue;
      s.hits.add(e);
      this.hurt(e, 9, f, { push: 12, up: 5, down: true });
    }
    // Lets go with the button, or on its own high up on the other side.
    const held = i.held?.jump || s.t < 0.3;
    const up = f.vy > 0 && f.y > s.y - s.long * 0.45 && s.t > 0.5;
    if (held && !up && s.t < 3) return;
    f.swing = null;
    f.vy = Math.max(f.vy, 0) + 5;
    f.dash = 0.4;
    this.shout('letgo', f.x, f.y + 1, f.z, 1, { hex: f.hero?.hex });
  }

  private move(f: Fighter, i: Input, dt: number) {
    const free = f.state === 'free' && !this.over;
    const l = Math.hypot(i.mx, i.mz);
    const m = l > 1 ? 1 / l : 1;
    const rules = f.sort === 'villain' ? rulesOf(this.villain) : null;
    const act = (this.show?.act ?? 1) - 1;
    let speed = f.hero?.speed ?? (f.sort === 'fan' ? 4.6 : 5);
    const body = bodyOf(f);
    let grip = body.grip;
    if (f.sort === 'villain') [speed, grip] = [rules!.speed[act]!, rules!.grip[act]!];
    // Charging one can still creep up on somebody.
    if (f.act?.held && !f.act.done) speed *= f.sort === 'villain' ? 0.5 : 0.4;
    else if (f.act) speed *= f.act.move === 'ult' ? 0.12 : f.sort === 'villain' ? 0.35 : f.act.done ? 0.6 : 0.4;
    if (f.carry) speed *= 0.8;
    // Knee-deep in water nobody runs, except for those who come from there.
    if (this.tide > 0.4 && f.y < 0.5 && !f.air) speed *= f.sort === 'hero' ? 0.74 : 1.2;
    if (f.fly > 0) speed = 11;
    if (f.lost > 0 && f.hero?.id === 'titan') speed *= 0.75;
    if (this.show?.ring && f.team === 0 && f.hero?.metal && gap(f, this.show.ring) < this.show.ring.r) speed *= 0.8;
    if (f.swing) this.sway(f, i, dt);
    else if (free && !f.dash) {
      // In the air there is less grip.
      const k = 1 - Math.exp(-dt * (f.fly > 0 ? 10 : f.air ? cap(grip * 0.5, 3, 4) : grip));
      f.vx += (i.mx * m * speed - f.vx) * k;
      f.vz += (i.mz * m * speed - f.vz) * k;
      if (l > 0.2 && (!f.act || f.act.done || f.act.held) && f.act?.move !== 'ult') {
        const d = Math.atan2(i.mz, i.mx) - f.heading;
        const most = (rules ? rules.turn[act]! : body.turn) * dt;
        f.heading += cap(Math.atan2(Math.sin(d), Math.cos(d)), -most, most);
      }
    } else if (!f.dash) {
      const k = Math.exp(-dt * (f.air ? 1.2 : Math.min(7, grip)));
      f.vx *= k;
      f.vz *= k;
    }
    const oldY = f.y;
    f.climb = false;
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    if (f.on && !f.air) {
      f.x += f.on.dx;
      f.z += f.on.dz;
    }
    // The villain is as solid as a wall.
    const big = this.show && f.sort !== 'villain' && f.state !== 'ko' ? this.fighters.find((e) => e.sort === 'villain' && e.state !== 'ko') : null;
    if (big && f.y < big.y + big.h && f.y + f.h > big.y && gap(big, f) < big.r + f.r) {
      const a = gap(big, f) > 0.01 ? turnTo(big, f) : f.heading + Math.PI;
      f.x = big.x + Math.cos(a) * (big.r + f.r);
      f.z = big.z + Math.sin(a) * (big.r + f.r);
    }
    // Walls
    for (const b of this.houses) {
      if (f.y >= b.top - 0.35 || !inside(b, f.x, f.z, Math.min(f.r, 0.9))) continue;
      const r = Math.min(f.r, 0.9);
      const [px, pz] = [b.hx + r - Math.abs(f.x - b.x), b.hz + r - Math.abs(f.z - b.z)];
      // Thrown against it.
      const speed = Math.hypot(f.vx, f.vz);
      if (f.dash > 0 && speed > 10 && !f.swing && (f.state === 'down' || (f.last && f.last.t > 5.6))) {
        smash(this, f.x, f.y + 1, f.z, speed * 1.6);
        this.shout('slam', f.x, f.y + 1, f.z);
        f.dash = 0;
      }
      let into = 0;
      if (px < pz) {
        const s = Math.sign(f.x - b.x) || 1;
        f.x = b.x + s * (b.hx + r);
        into = -i.mx * s;
      } else {
        const s = Math.sign(f.z - b.z) || 1;
        f.z = b.z + s * (b.hz + r);
        into = -i.mz * s;
      }
      if (free && into > 0.4 && f.hero?.id === 'web') {
        Object.assign(f, { climb: true, swing: null, vy: 7.5, air: true, dive: false });
        // Over the edge at the top.
        if (f.y > b.top - 0.7) f.vy = 9;
      }
    }
    for (const p of this.props) {
      if ((p.kind !== 'taxi' && p.kind !== 'tank' && p.kind !== 'crate' && p.kind !== 'horse') || (p.state !== 'stand' && p.state !== 'drive') || f.sort === 'villain') continue;
      const r = (p.kind === 'taxi' ? 1.25 : 1) + f.r;
      const d = gap(p, f);
      if (d >= r || f.y > p.y + 1.5 || f.y + f.h < p.y) continue;
      const a = d > 0.01 ? turnTo(p, f) : 0;
      f.x = p.x + Math.cos(a) * r;
      f.z = p.z + Math.sin(a) * r;
    }
    f.x = cap(f.x, -W + 0.5, W - 0.5);
    f.z = cap(f.z, -D + 0.5, D - 0.5);

    // Up and down
    if (f.fly > 0) {
      f.fly = Math.max(0, f.fly - dt);
      f.air = true;
      if (f.hero?.id === 'hex') f.vy = 0.6;
      else if (f.sort === 'hero') f.vy = f.fly > 1.4 ? 5.5 : 0;
    } else if (!f.climb && !f.swing) f.vy -= GRAVITY * dt * (f.dive ? 1.6 : body.fall);
    f.y += f.vy * dt;
    const g = this.floor(f.x, f.z, Math.max(oldY, f.y) + (f.air ? 0 : 0.1), f.sort === 'villain');
    if (g && f.y <= g.top && f.vy <= 0) {
      const hard = f.air && f.vy < -9;
      if (f.air) this.land(f, hard);
      f.y = g.top;
      f.swing = null;
      f.vy = 0;
      f.air = false;
      f.on = g.on;
      f.aloft = 0;
      f.airUsed = 0;
    } else if (!f.air && (!g || f.y > g.top + 0.05)) {
      // The floor sinks or ends.
      if (g && f.on && g.on === f.on && f.y - g.top < 0.4) f.y = g.top;
      else {
        f.air = true;
        f.on = null;
        f.vy = Math.min(0, f.vy);
      }
    }
    if (f.air) {
      f.aloft += dt;
      if (free) f.stat.aloft += dt;
    }
    const sea = f.sort !== 'villain' && f.y < -1.4 && f.y > -4 && this.holes.some((h) => h.water && inside(h, f.x, f.z));
    if (sea) this.shout('plunge', f.x, -0.2, f.z);
    if (f.y < -4 || sea) {
      if (f.sort !== 'hero') return this.rescue(f);
      f.safe = 0;
      const by = f.last?.by ?? f;
      this.rescue(f);
      if (f.state === 'ko') return;
      f.safe = 0;
      f.hp -= 15;
      this.shout('fall', f.x, f.y + 1.5, f.z);
      if (f.hp <= 0) {
        if (by === f) f.last = null;
        this.knockout(f);
      } else f.safe = 1;
    }
    if (!Number.isFinite(f.x + f.y + f.z)) this.rescue(f);
  }
  private land(f: Fighter, hard: boolean) {
    if (f.dive) {
      f.dive = false;
      f.dash = 0;
      const large = f.sort === 'villain';
      this.shout('boom', f.x, f.y, f.z, large ? 2 : 0.8);
      this.blast(f, f.x, f.y, f.z, large ? 3.6 : 1.9, large ? 13 : 10 * (f.hero?.power ?? 1), { push: 7, down: true });
      smash(this, f.x, f.y, f.z, large ? 60 : 15 * bodyOf(f).mass * (f.giant > 0 ? 2 : 1), large ? 3.2 : 1.4, f);
      this.begin(f, 'punch', 0.3, 9, 0);
    } else if (f.hero?.id === 'gamma' && f.airUsed && f.state === 'free') {
      this.shout('boom', f.x, f.y, f.z, 1.2);
      this.blast(f, f.x, f.y, f.z, 2.8, 10, { push: 8, down: true });
      smash(this, f.x, f.y, f.z, f.giant > 0 ? 50 : 26, 2, f);
    } else if (hard) this.shout('land', f.x, f.y, f.z, bodyOf(f).mass);
  }

  private stepProps(dt: number) {
    for (const p of [...this.props]) {
      if (p.state === 'held') {
        const f = this.fighters.find((f) => f.carry === p);
        if (!f) this.vanish(p);
        else Object.assign(p, { x: f.x, y: f.y + f.h + 0.1, z: f.z, turn: -f.heading });
      } else if (p.state === 'stand') {
        // Roofs sink under what stands on them.
        const g = this.floor(p.x, p.z, p.y + 0.2);
        if (g && p.kind !== 'taxi' && p.y > g.top) p.y = Math.max(g.top, p.y - 6 * dt);
      } else if (p.state === 'fall') {
        if ((p.t -= dt) > 0) continue;
        const { x, z, by } = p.fall!;
        const g = this.floor(x, z, p.y + 0.5);
        const y = g?.top ?? 0;
        const f = by as Fighter;
        if (p.kind === 'tank') {
          this.shout('splash', x, y, z, 2);
          this.blast(f, x, y, z, 3.2, 24, { push: 12, down: true, power: f.hero?.kind ?? null });
          this.zones.push({ kind: 'wet', x, y, z, r: 5.5, wait: 0, long: 15, every: 0.4, next: 0, dmg: 0, by: f, power: null });
        } else {
          this.shout('crash', x, y, z, 1.4);
          this.blast(f, x, y, z, 2.3, 16, { push: 7, down: true, power: f.hero?.kind ?? null });
        }
        this.vanish(p);
      } else if (p.state === 'gone') {
        if ((p.t -= dt) > 0) continue;
        const h = p.home;
        Object.assign(p, h, { state: 'stand', t: 0 });
        if (p.kind === 'taxi') Object.assign(p, Math.abs(h.x) > 5 ? { x: Math.sign(h.x) * (W + 5), state: 'drive' } : { z: -D - 5, state: 'drive' });
        else p.y = this.floor(h.x, h.z, h.y + 0.2)?.top ?? 0;
      } else if (p.state === 'drive') {
        const d = gap(p, p.home);
        const s = Math.min(d, Math.min(9, 1 + d * 2) * dt);
        const a = turnTo(p, p.home);
        p.x += Math.cos(a) * s;
        p.z += Math.sin(a) * s;
        if (d < 0.05) p.state = 'stand';
      }
    }
  }

  private stepShots(dt: number) {
    for (const s of [...this.shots]) {
      s.t -= dt;
      const goal = s.back ? s.by : s.at;
      const speed = Math.hypot(s.vx, s.vy, s.vz);
      // Some run along the ground: those one can jump over.
      const runs = s.kind === 'bumper' || s.kind === 'horse';
      if (goal && goal.state !== 'out' && (s.back || goal.state !== 'ko')) {
        const [dx, dy, dz] = [goal.x - s.x, runs ? 0 : mid(goal) - s.y, goal.z - s.z];
        const l = Math.hypot(dx, dy, dz) || 1;
        const k = s.back ? 1 : Math.min(1, s.steer * dt);
        s.vx += ((dx / l) * speed - s.vx) * k;
        s.vy += ((dy / l) * speed - s.vy) * k;
        s.vz += ((dz / l) * speed - s.vz) * k;
        const n = speed / (Math.hypot(s.vx, s.vy, s.vz) || 1);
        s.vx *= n;
        s.vy *= n;
        s.vz *= n;
        if (s.back && l < 1) s.t = -1;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.prop) Object.assign(s.prop, { x: s.x, y: s.y - 0.6, z: s.z, turn: s.prop.turn + dt * 6 });
      if (s.kind === 'hammer') for (const p of this.props) if ((p.kind === 'tank' || p.kind === 'board') && p.state === 'stand' && gap(p, s) < 1.5 && s.y > p.y - 0.5 && s.y < p.y + 4) this.topple(p, Math.atan2(s.vz, s.vx), s.by);

      const end = (why: string) => {
        if (s.kind === 'hammer' && !s.back) {
          s.back = true;
          s.hits.clear();
          s.t = 3;
          return;
        }
        this.endShot(s, why);
      };
      if (!s.ghost && !s.back && this.houses.some((b) => s.y < b.top - 0.1 && inside(b, s.x, s.z))) {
        end('wall');
        continue;
      }
      if (s.t <= 0 || Math.abs(s.x) > W + 6 || Math.abs(s.z) > D + 6 || s.y < -1) {
        if (s.t > -0.5 || s.kind !== 'hammer') end('far');
        else this.endShot(s, 'far');
        continue;
      }
      for (const e of this.foes(s.by)) {
        if (s.hits.has(e) || gap(e, s) > e.r + s.r || s.y < e.y - (runs ? 0 : s.r) || s.y > e.y + e.h + s.r) continue;
        s.hits.add(e);
        const hit = this.hurt(e, s.dmg, s.by, { shot: true, power: s.power, from: { x: s.x - s.vx, z: s.z - s.vz }, push: s.prop ? 11 : 4, down: s.down ?? false, ...(s.stun && { stun: s.stun }) });
        if (s.kind === 'arrow') this.arrowHit(s, e, hit);
        if (hit && s.kind === 'spook' && e.sort === 'hero') {
          e.confuse = Math.max(e.confuse, 2.2);
          this.shout('spook', e.x, e.y + 1.4, e.z);
        }
        // What a fully charged one does on top.
        if (hit && s.n && s.kind === 'hammer') {
          s.n = 0;
          this.shout('bolt', e.x, e.y, e.z);
          this.blast(s.by, e.x, e.y, e.z, 2.6, 12, { push: 8, down: true });
        }
        if (hit && s.n && s.kind === 'web') {
          this.shout('net', e.x, e.y, e.z, 0.5);
          this.blast(s.by, e.x, e.y, e.z, 3.5, 7, { stun: 1.9 });
        }
        if (s.bounces > 0) {
          s.bounces--;
          // On to the next one.
          const next = this.foes(s.by).filter((o) => !s.hits.has(o) && gap(o, s) < 12).sort((a, b) => gap(a, s) - gap(b, s))[0];
          s.at = next ?? null;
          s.t = Math.max(s.t, 0.9);
          if (!next) s.back = true;
          else s.steer = 30;
        } else if (s.kind !== 'hammer') this.endShot(s, 'hit');
        break;
      }
    }
  }
  private arrowHit(s: Shot, e: Fighter, hit: boolean) {
    if (s.n === 0) {
      this.shout('blast', s.x, s.y, s.z, 0.9);
      this.blast(s.by, s.x, e.y, s.z, 2.4, 8, { push: 8, down: true });
    } else if (s.n === 2 && hit && e.sort !== 'villain' && e.state !== 'ko') {
      const a = turnTo(e, s.by);
      const d = Math.min(22, gap(e, s.by) * 2.2);
      Object.assign(e, { vx: Math.cos(a) * d, vz: Math.sin(a) * d, vy: 4, air: true, dash: 0.4 });
    }
  }
  private endShot(s: Shot, why: string) {
    const i = this.shots.indexOf(s);
    if (i >= 0) this.shots.splice(i, 1);
    if (s.prop) {
      smash(this, s.x, s.y, s.z, 30, 1);
      this.shout('crash', s.x, s.y, s.z, 1.2);
      this.vanish(s.prop);
    } else if (s.kind === 'arrow' && s.n === 0 && why !== 'hit') {
      this.shout('blast', s.x, s.y, s.z, 0.8);
      this.blast(s.by, s.x, s.y - 1, s.z, 2.2, 8, { push: 7 });
    } else if (why !== 'far') {
      if (why === 'wall') smash(this, s.x, s.y, s.z, s.dmg);
      this.shout('spark', s.x, s.y, s.z);
    }
  }

  private stepZones(dt: number) {
    for (const z of [...this.zones]) {
      if (z.wait > 0) {
        z.wait -= dt;
        continue;
      }
      z.long -= dt;
      if ((z.next -= dt) <= 0) {
        z.next += z.every;
        if (z.kind === 'wet') {
          for (const f of this.fighters) if (gap(f, z) < z.r && Math.abs(f.y - z.y) < 1.2) f.wet = 1;
        } else if (z.roam) {
          const e = this.pick(this.foes(z.by).filter((e) => e.state !== 'ko'));
          if (e) {
            this.shout('bolt', e.x, e.y, e.z, 1.2);
            this.hurt(e, z.dmg, z.by, { power: z.power, push: 3 });
          }
        } else {
          this.shout(z.kind, z.x, z.y, z.z, z.r / 3);
          this.blast(z.by, z.x, z.y, z.z, z.r, z.dmg, { power: z.power, soft: z.kind === 'arrows', down: z.down ?? false, ...(z.stun && { stun: z.stun }), ...(z.kind === 'bomb' && { push: 13, up: 8 }), ...((z.kind === 'meteor' || z.kind === 'scrapfall' || z.kind === 'coin' || z.kind === 'rift') && { push: 6, up: 6 }) });
          if (z.kind === 'meteor' || z.kind === 'scrapfall') smash(this, z.x, z.y, z.z, 26, 1);
          if (z.kind === 'rift') smash(this, z.x, z.y, z.z, 60, 0.6);
          if (z.kind === 'bomb') smash(this, z.x, z.y, z.z, 34, 1.6);
        }
      }
      if (z.long <= 0) this.zones.splice(this.zones.indexOf(z), 1);
    }
    for (const r of [...this.rings]) {
      r.r += r.speed * dt;
      for (const e of this.foes(r.by)) {
        if (r.hits.has(e) || e.air || Math.abs(gap(e, r) - r.r) > 0.5 + e.r * 0.5) continue;
        r.hits.add(e);
        this.hurt(e, r.dmg, r.by, { from: r, push: 7, down: true });
      }
      if (r.r > r.max) this.rings.splice(this.rings.indexOf(r), 1);
    }
  }
}

/** What a phone sent as a stick, or null if that is none. */
export function cleanStick(d: unknown): [number, number] | null {
  const { x, z } = (d ?? {}) as { x?: unknown; z?: unknown };
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  const l = Math.max(1, Math.hypot(x, z));
  return [x / l, z / l];
}
