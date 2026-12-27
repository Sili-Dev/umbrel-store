import { cleanOrder, FOOD, HEAT, isSteak, LEVELS, menuOf, partsOf, price, wrong, type Food, type Heat, type Level, type Menu, type Order, type Part } from './menu.ts';
import type { Perk } from './career.ts';
import type { Drill } from './lesson.ts';
import { BAR_JOBS, BRAWL, CAUGHT, CHEERS, dayOf, DOOR, drunkOf, FLIES, HICKS, INSULTED, KLAUS, PEACE, PUNCHES, ROUNDS, STARES, passFor, SINGS, type Day, type Pass } from './bar.ts';
import { fitted, survey, type Ground, type Place, type Spot } from './places.ts';
import { CHECK_IDS, CHECKS, GOALS, NIGHTS, PRIZE, type CheckId, type GoalId, type NightId } from './nights.ts';
import { order as think, type GuestKind, GUESTS } from './guests.ts';

// All rules of Volle Hütte. No DOM and no picture: scene.ts only looks at this.

export const DT = 1 / 60;
export const SHIFT = 240;
/** How long the last guests may stay after that. */
export const OVERTIME = 45;
/** The rush begins this long before the end. */
export const RUSH = 75;
const SPEED = 3.7;
const R = 0.3;
export const DISHES = 12;
const TOSS = { open: 0.6, late: 1.2, need: 2 };
const STACK = 4;
/** Seconds a plate needs from one part of the belt to the next; and when the belt has gone mad. */
const BELT = { calm: 0.8, mad: 0.17 };
/** A bend of the road: how long one is warned, when everything slides, and when it is over. */
const BEND = { warn: 3, slides: [3.3, 4.1, 4.9], end: 5.4, push: 2.1 };
const BENDS = [{ dx: 0, dz: 1, says: 'Linkskurve! Alles festhalten!' }, { dx: 0, dz: -1, says: 'Rechtskurve! Alles festhalten!' }, { dx: 1, dz: 0, says: 'Vollbremsung! Eine Ente!' }] as const;

/** Seconds of the bouquet in the air, and how near one has to be. */
export const THROW = { long: 2.8, near: 0.95 };
/** From the whistle to the shot, and how long they jump afterwards; whoever is so near goes down. */
export const KICK = { warn: 3.2, cheer: 2.6, near: 1.45 };
/** How long the light lasts, and how slowly everything cooks without it. */
const POWER = { first: 24, on: [30, 14], slow: 0.45 };
/** An avalanche: how long one is warned, how near to the entrance it hits, how long it takes to melt and one person to shovel. */
export const SNOW = { warn: 3, near: 2, melt: 45, dig: 4.5 };
/** Seconds a full fire lasts, and what a log or something to eat is worth. */
export const EMBER = { last: { firebox: 70, dragon: 80 }, log: 0.5, food: 0.3, coal: 0.45, low: 0.25 };
/** The dragon: how long it tickles, and where the fire comes down, seen from his mouth. */
export const SNEEZE = { warn: 2.8, spots: [{ z: 1.1, r: 0.95 }, { z: 2.4, r: 1.1 }], full: 0.7 };
/** A birthday: how fast children run, how near is too near, when somebody counts as running, how often they change their minds, and when the cake comes. */
export const PARTY = { speed: 2.3, near: 0.5, run: 1.6, whim: [11, 9], most: 2, cake: SHIFT - 58, carry: 0.6, reach: 0.95, goal: 1, money: 2000, weight: 3 };
export const EXAM = { first: 26, long: 15, gap: 13, money: 500, weight: 3 };

export const ROLES = ['prep', 'cook', 'service', 'till'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE: Record<Role, { name: string; room: 1 | 2; about: string }> = {
  prep: { name: 'Vorbereitung', room: 1, about: 'Holt Zutaten, schneidet, wirft Teig und spült. Weint oft, liegt an den Zwiebeln.' },
  cook: { name: 'Herd', room: 1, about: 'Brät, backt, richtet an und stellt alles in die Durchreiche. Hat meistens Feuer unterm Hintern.' },
  service: { name: 'Service', room: 2, about: 'Nimmt Bestellungen auf, serviert und räumt ab. Hört als Einziger, was die Gäste wirklich wollen.' },
  till: { name: 'Kasse', room: 2, about: 'Bringt Gäste an den Tisch, gibt Wechselgeld heraus und beruhigt alle, die kurz vorm Platzen sind.' },
};

/**
 * Who does what. `want` is what they chose. Free jobs go to those in the same room with the fewest jobs;
 * if nobody is in that room, everybody does them.
 */
export function assign(want: Role[]): Role[][] {
  const out = want.map((r): Role[] => [r]);
  if (!want.length) return out;
  for (const r of ROLES) {
    if (want.includes(r)) continue;
    const near = out.filter((_, i) => ROLE[want[i]!].room === ROLE[r].room);
    if (near.length) near.reduce((a, b) => (b.length < a.length ? b : a)).push(r);
    else for (const o of out) o.push(r);
  }
  return out;
}

/** What somebody chooses before the shift: one of the four roles, or a whole side of the house. With `all` there is nothing to choose. */
export type Job = Role | 'kitchen' | 'front' | 'all';
export type Split = 1 | 2 | 4;
export const SPLITS: Record<Split, readonly Job[]> = { 1: ['all'], 2: ['kitchen', 'front'], 4: ROLES };
export const JOB: Record<Job, { name: string; about: string; roles: Role[] }> = {
  prep: { ...ROLE.prep, roles: ['prep'] },
  cook: { ...ROLE.cook, roles: ['cook'] },
  service: { ...ROLE.service, roles: ['service'] },
  till: { ...ROLE.till, roles: ['till'] },
  kitchen: { name: 'Küche', about: 'Schneidet, brät, richtet an und spült. Hat Feuer unterm Hintern und Zwiebeln in den Augen.', roles: ['cook', 'prep'] },
  front: { name: 'Service', about: 'Setzt Gäste hin, nimmt Bestellungen auf, serviert, kassiert und beruhigt. Lächelt dabei. Meistens.', roles: ['service', 'till'] },
  all: { name: 'Alles', about: 'Kocht, spült, serviert und kassiert, was gerade anfällt. Darf überall hin und ist nirgends rechtzeitig.', roles: ['cook', 'prep', 'service', 'till'] },
};
/** The roles of everybody, from the jobs they chose. A side without anybody is done by all. */
export function staff(split: Split, want: Job[]): Role[][] {
  if (split === 4) return assign(want as Role[]);
  const empty = SPLITS[split].filter((j) => !want.includes(j));
  return want.map((j) => [j, ...empty].flatMap((x) => JOB[x].roles));
}

/** What somebody does, in the words of the lobby. */
export const titleOf = (split: Split, roles: Role[], bar = false) => (split === 4 ? roles : SPLITS[split].filter((j) => roles.includes(JOB[j].roles[0]!))).map((j) => (bar ? BAR_JOBS : JOB)[j].name).join(' + ');

export interface Who { id: number; name: string; color: number; char: number }
export interface Input { x: number; z: number; main: boolean; second: boolean; mainTap: boolean; secondTap: boolean }
export const REST: Input = { x: 0, z: 0, main: false, second: false, mainTap: false, secondTap: false };
export function cleanStick(d: unknown) {
  const { x, z } = (d ?? {}) as { x?: unknown; z?: unknown };
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  const l = Math.max(1, Math.hypot(x, z));
  return { x: x / l, z: z / l };
}

export interface Item {
  id: number;
  k: Food | 'teller' | 'dreck';
  cut: boolean;
  heat: number;
  /** On a plate, or on a pizza. */
  on: Part[];
  /** Dirty plates in a stack. */
  n: number;
  /** Not a plate at all, but it goes by the same rules. */
  glass?: true;
}
export interface Station extends Spot {
  i: number;
  item: Item | null;
  /** 0 to 1, for boards, sinks and fires. */
  work: number;
  /** Seconds the dough is in the air, or null; and how often it was caught. */
  toss: number | null;
  caught: number;
  fire: boolean;
  /** Seconds the spit goes on being mad. */
  mad: number;
  /** Dirty plates on a table. */
  dirty: number;
  /** Number of a table, from 1. */
  no: number;
}
export type Mode = { k: 'order'; group: Group; guest: number } | { k: 'cash'; group: Group } | { k: 'check'; group: Group } | null;
export interface Stats { cuts: number; washed: number; plated: number; burnt: number; fires: number; orders: number; typos: number; served: number; cleared: number; seated: number; cashed: number; calmed: number; falls: number; caught: number; missed: number; tips: number; steps: number; /** Logs and bites for the fire, and avalanches cleared away. */ fed: number; dug: number; /** Cakes that arrived in one piece. */ cakes: number; /** Papers judged rightly, frauds let in, and Klaus led out. */ checks: number; fooled: number; thrown: number; /** Fights that were stopped, and blows landed. */ peace: number; punches: number }
export interface Player {
  who: Who;
  roles: Role[];
  bot: boolean;
  x: number; z: number; vx: number; vz: number; heading: number;
  item: Item | null;
  mode: Mode;
  /** Guests that walk behind. */
  lead: Group | null;
  down: number;
  dash: number;
  tired: number;
  /** What the hands do, for the picture. */
  busy: string | null;
  /** Seconds since the last blow in a fight. */
  punch: number;
  /** What was done at least once, and whether the form in front of them was just filled in wrongly; for the practice evening. */
  did: Set<Drill>;
  slip: boolean;
  stats: Stats;
}
export type Mood = 'queue' | 'follow' | 'read' | 'order' | 'wait' | 'eat' | 'pay' | 'leave';
export interface Guest { x: number; z: number; heading: number; order: Order; text: string; got: 'right' | 'nearly' | null; plate: Part[]; look: number; moving: boolean; /** How often a child has changed its mind. */ whims?: number; pass?: Pass; /** 0 to 3, and only in a bar. */ drunk?: number }
/** Runs around between the tables. */
export interface Kid { x: number; z: number; heading: number; moving: boolean; look: number; to: { x: number; z: number }; rest: number }
/** The cake is no plate and nobody can put it on a counter: it has rules of its own. */
export interface Party { x: number; z: number; kids: Kid[]; whim: number; cake: { x: number; z: number; by: Player | null; t: number } | null; end: 'heil' | 'platt' | null }
/** Two who do not like each other's face. Below 0 they only stare. */
export interface Brawl { x: number; z: number; to: { x: number; z: number }; t: number; /** Talked into peace, or beaten into it; whatever is full first. */ work: number; fists: number; held: boolean; kalle: number; next: number; chairs: number; sides: [Group, Group]; men: [Guest, Guest] }
export interface Group {
  id: number;
  kind: GuestKind;
  state: Mood;
  t: number;
  /** 1 happy, 0 gone. */
  mood: number;
  guests: Guest[];
  table: Station | null;
  /** How many of them have shown their papers. */
  seen: number;
  /** Drinks they have had, all of them together. */
  rounds: number;
  calm: number;
  bill: number;
  given: number;
  log: { nearly: number; refused: number; calmed: number; short: boolean; angry: boolean; paid: boolean; tip: number; level: boolean; /** Left through the air. */ flew?: true };
}
export interface Ticket { id: number; group: Group; guest: number; table: number; order: Order; parts: Part[]; t: number; /** When a child changed its mind. */ fresh?: number }
export type Happening = 'take' | 'put' | 'plate' | 'chop' | 'cut' | 'toss' | 'catch' | 'stick' | 'splat' | 'sizzle' | 'done' | 'burnt' | 'fire' | 'out' | 'washed' | 'bell' | 'seat' | 'raise' | 'order' | 'serve' | 'nearly' | 'refuse' | 'angry' | 'cash' | 'short' | 'toomuch' | 'calm' | 'clear' | 'smash' | 'fall' | 'mad' | 'meat' | 'tame' | 'warn' | 'bull' | 'rush' | 'last' | 'close' | 'slice' | 'dash' | 'bin' | 'sauce' | 'come' | 'curve' | 'burp' | 'grab' | 'dark' | 'light' | 'throw' | 'bouquet' | 'missed' | 'whistle' | 'goal' | 'wide' | 'heckle' | 'exam' | 'stamp' | 'fine' | 'snow' | 'dug' | 'stoke' | 'feed' | 'sneeze' | 'snatch' | 'cold' | 'oops' | 'whim' | 'cake' | 'hurra' | 'flop' | 'tap' | 'pass' | 'caught' | 'fooled' | 'insult' | 'klaus' | 'sing' | 'hug' | 'thrown' | 'prost' | 'hicks' | 'stare' | 'brawl' | 'punch' | 'hit' | 'flies' | 'klirr' | 'truce' | 'enough';
export interface Event { kind: Happening; x: number; z: number; text?: string; char?: number; money?: number; to?: { x: number; z: number } }

export interface Act { label: string; at: Station | null; tap?: () => void; hold?: (dt: number) => void; busy?: string; /** Only if nothing else is within reach. */ weak?: boolean }
export interface Offer { main: string; second: string; hold: boolean }

export const isPlate = (i: Item | null): i is Item & { k: 'teller' } => i?.k === 'teller';
export function levelOf(heat: number): Level | null {
  let l: Level | null = null;
  for (const x of LEVELS) if (heat >= x.from) l = x.id;
  return l;
}
export function state(i: Item): 'raw' | 'cut' | 'done' | 'black' {
  if (i.k === 'teller' || i.k === 'dreck') return 'done';
  const f = FOOD[i.k];
  if (f.heat) {
    if (i.heat >= HEAT[f.heat].black) return 'black';
    if (i.heat >= HEAT[f.heat].done) return 'done';
  }
  if (f.cut && !i.cut) return 'raw';
  return f.heat ? 'cut' : 'done';
}
/** What it is on a plate, or null if it cannot go there yet. */
export function partOf(i: Item): Part | null {
  if (i.k === 'teller' || i.k === 'dreck' || i.k === 'holz' || state(i) !== 'done') return null;
  if (i.k === 'fleisch') return `steak-${levelOf(i.heat) ?? 'rare'}`;
  return i.k === 'kartoffel' ? 'pommes' : i.k;
}
const TOPPINGS: Part[] = ['tomate', 'kaese', 'salami', 'pilze', 'ananas'];
/** Can go into the heat as it is. */
export const ready = (i: Item, h: Heat) => i.k !== 'teller' && i.k !== 'dreck' && FOOD[i.k].heat === h && (state(i) === 'cut' || state(i) === 'done') && (i.k !== 'teig' || i.on.length > 0);

export function nameOf(i: Item): string {
  if (i.glass) return i.k === 'dreck' ? (i.n > 1 ? `${i.n} leere Gläser` : 'dreckiges Glas') : i.on.length ? 'Glas mit Inhalt' : 'leeres Glas';
  if (i.k === 'dreck') return i.n > 1 ? `${i.n} dreckige Teller` : 'dreckiger Teller';
  if (i.k === 'teller') return i.on.length ? 'Teller mit Essen' : 'leerer Teller';
  const s = state(i);
  if (s === 'black') return 'Kohle';
  if (i.k === 'kartoffel' && s === 'done') return 'Pommes';
  if (i.k === 'teig' && i.cut) return s === 'done' ? 'Pizza' : 'Pizzaboden';
  if (i.k === 'fleisch' && s === 'done') return `Steak, ${LEVELS.find((l) => l.id === levelOf(i.heat))!.name}`;
  return FOOD[i.k].name;
}

/** Where the chairs stand, seen from the middle of the table: left, right, left, right. */
export const seatsOf = (t: { seats?: 2 | 4; row?: true }) => t.row ? Array.from({ length: t.seats ?? 2 }, (_, i) => ({ x: (i - ((t.seats ?? 2) - 1) / 2) * 0.66, z: 0.95 })) : Array.from({ length: t.seats ?? 2 }, (_, i) => ({ x: i % 2 ? 0.92 : -0.92, z: t.seats === 4 ? (i < 2 ? -0.36 : 0.36) : 0 }));

/** What the evening is like in a career: things that were bought, and how quickly guests come. */
export interface Extras { own?: readonly Perk[]; crowd?: number; night?: NightId | null; goal?: GoalId | null; /** No clock, no mishaps, and guests with the patience of angels. */ practice?: boolean; /** For looking at papers. */ today?: Day }
const LOOSE = ['counter', 'board', 'hatch'];

export class Shift {
  readonly place: Place;
  readonly menu: Menu;
  readonly ground: Ground;
  readonly stations: Station[];
  readonly tables: Station[];
  players: Player[] = [];
  groups: Group[] = [];
  /** Those who have left, for the reviews. */
  past: Group[] = [];
  tickets: Ticket[] = [];
  events: Event[] = [];
  time = 0;
  money = 0;
  readonly own: ReadonlySet<Perk>;
  readonly crowd: number;
  /** Plates when the evening begins, and those the washer has swallowed. */
  readonly dishes: number;
  eaten = 0;
  clean: number;
  dirty = 0;
  over = false;
  rush = false;
  /** Dough on the ceiling. */
  ceiling: { x: number; z: number; t: number }[] = [];
  /** The belt, one part after the other; `along` goes from 0 to 1 until everything moves on by one. */
  readonly belt: Station[] = [];
  along = 0;
  /** The bend the truck is in, or about to be. */
  bend: { dx: number; dz: number; t: number } | null = null;
  bull: { x: number; z: number; dir: 1 | -1; t: number; run: boolean } | null = null;
  /** Meat in the air. */
  meat: { x: number; z: number; tx: number; tz: number; t: number }[] = [];
  /** What is special about this evening, and what they want to manage on top. */
  readonly night: NightId | null;
  readonly goal: GoalId | null;
  readonly practice: boolean;
  /** How many began the shift: the goals go by that. */
  readonly size: number;
  readonly tally = { broken: 0, angry: 0, burnt: 0, wrong: 0, tips: 0, paid: 0, falls: 0, change: 0, critic: 0 };
  /** The dish of the wedding. */
  readonly feast: number | null;
  /** The birthday: the children that run around, and the spot for the cake. */
  party: Party | null = null;
  /** The two of them once they have eaten: they dance until the end. */
  dance: { guests: Guest[]; x: number; z: number; t: number } | null = null;
  bouquet: { x: number; z: number; tx: number; tz: number; t: number } | null = null;
  match: { rot: number; blau: number; side: 'rot' | 'blau'; /** Seconds since the whistle, or null. */ kick: number | null; cheer: number; next: number } | null = null;
  clerk: { x: number; z: number; heading: number; moving: boolean; to: { x: number; z: number }; check: CheckId | null; left: number; good: number; all: number; ran: boolean } | null = null;
  readonly fuse: Station | null;
  /** What keeps the stoves hot, where it is not electricity: 1 is full, 0 is out. */
  readonly hearth: Station | null;
  ember = 1;
  /** Seconds since the mountain rumbled, or since the dragon's nose began to tickle. */
  rumble: number | null = null;
  tickle: number | null = null;
  /** Groups that stand outside in the snow. */
  private frozen = 0;
  /** The bar: who was sent away and walks out, the bouncer, and Klaus. */
  readonly bar: boolean;
  readonly today: Day;
  outcast: Guest[] = [];
  bouncer: { x: number; z: number; heading: number; moving: boolean } | null = null;
  klaus: { x: number; z: number; heading: number; moving: boolean; to: { x: number; z: number }; t: number; work: number; held: boolean; sober: number; sung: number; out: boolean } | null = null;
  brawl: Brawl | null = null;
  private rage = BRAWL.first;
  private power = POWER.first;
  private tossed = 0;
  private critic = false;
  private rng: () => number;
  private ids = 1;
  private next = 1.5;
  private trouble: number;
  private fields = new Map<string, Int16Array>();
  private closing = false;
  private lastKind: GuestKind | null = null;

  constructor(place: Place, crew: { who: Who; roles: Role[]; bot?: boolean }[], rng: () => number = Math.random, extras: Extras = {}) {
    this.own = new Set(extras.own);
    this.crowd = extras.crowd ?? 1;
    this.clean = this.dishes = DISHES + (this.own.has('teller') ? 4 : 0);
    this.place = place;
    this.night = extras.night ?? null;
    this.goal = extras.goal ?? null;
    this.practice = !!extras.practice;
    this.size = crew.length;
    this.menu = menuOf(place.id);
    this.bar = !!place.bar;
    this.today = extras.today ?? dayOf(new Date());
    this.ground = survey(fitted(place, this.own, this.night), this.menu.food);
    this.rng = rng;
    let no = 0;
    this.stations = this.ground.spots.map((s, i) => ({ ...s, i, item: null, work: 0, toss: null, caught: 0, fire: false, mad: 0, dirty: 0, no: s.kind === 'table' ? ++no : 0 }));
    this.tables = this.stations.filter((s) => s.kind === 'table');
    for (let s = this.stations.find((x) => x.kind === 'belt'); s && !this.belt.includes(s); s = this.stations.find((x) => x.kind === 'belt' && x.x === s!.x + s!.to![0] && x.z === s!.z + s!.to![1])) this.belt.push(s);
    this.fuse = this.stations.find((s) => s.kind === 'fuse') ?? null;
    this.hearth = this.stations.find((s) => s.kind === 'firebox' || s.kind === 'dragon') ?? null;
    // Known before the shift begins, so that the lobby and the shift agree.
    this.feast = this.night === 'hochzeit' ? place.id.length % this.menu.dishes.length : null;
    if (this.night === 'fussball') this.match = { rot: 0, blau: 0, side: 'rot', kick: null, cheer: 0, next: 30 };
    if (this.night === 'amt') this.clerk = { ...this.door(), heading: 0, moving: false, to: this.spot(), check: null, left: EXAM.first, good: 0, all: 0, ran: false };
    if (this.night === 'geburtstag') this.party = { ...this.stage(), whim: PARTY.whim[0]!, cake: null, end: null, kids: Array.from({ length: crew.length < 3 ? 2 : 3 }, (_, i) => ({ ...this.spot(2), heading: 0, moving: false, look: i * 137 + 5, to: this.spot(2), rest: 4 + i * 2 })) };
    if (this.bar) this.bouncer = { ...this.post(), heading: 0, moving: false };
    // On a special evening the house itself behaves better.
    this.trouble = (38 + rng() * 12) * (this.night ? 1.7 : 1);
    if (this.practice) {
      this.trouble = Infinity;
      // Something to wash up while the first guest is still on the way.
      this.dirty = 4;
      this.clean -= 4;
    }
    for (const c of crew) this.join(c.who, c.roles, c.bot);
  }

  // ---- People

  join(who: Who, roles: Role[], bot = false) {
    const room = ROLE[roles[0]!].room;
    const free = [...this.ground.floor].flatMap((f, i) => (f === room ? [i] : [])).map((i) => ({ x: i % this.ground.w, z: Math.floor(i / this.ground.w) }));
    // Not on top of each other.
    const far = (c: { x: number; z: number }) => Math.min(2.5, ...this.players.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
    const at = free.reduce((a, b) => (far(b) > far(a) + 0.01 ? b : a), free[Math.floor(free.length / 2)]!);
    const p: Player = {
      who, roles, bot, x: at.x, z: at.z, vx: 0, vz: 0, heading: Math.PI / 2, item: null, mode: null, lead: null, down: 0, dash: 0, tired: 0, busy: null, punch: 9, did: new Set(), slip: false,
      stats: { cuts: 0, washed: 0, plated: 0, burnt: 0, fires: 0, orders: 0, typos: 0, served: 0, cleared: 0, seated: 0, cashed: 0, calmed: 0, falls: 0, caught: 0, missed: 0, tips: 0, steps: 0, fed: 0, dug: 0, cakes: 0, checks: 0, fooled: 0, thrown: 0, peace: 0, punches: 0 },
    };
    this.players.push(p);
    return p;
  }
  leave(id: number) {
    const p = this.players.find((x) => x.who.id === id);
    if (!p) return;
    // A phone that is gone is no reason to lose the cake.
    if (this.carries(p)) this.unload(p);
    this.lose(p);
    this.players = this.players.filter((x) => x !== p);
  }
  /** Anywhere one can walk; in one room only, if that is said. */
  private spot(room = 0) {
    const all = [...this.ground.floor].flatMap((f, i) => (f && f !== 3 && (!room || f === room) ? [i] : []));
    const i = all[Math.floor(this.rng() * all.length)]!;
    return { x: i % this.ground.w, z: Math.floor(i / this.ground.w) };
  }
  has = (p: Player, r: Role) => p.roles.includes(r);
  inKitchen = (p: Player) => this.floorAt(p.x, p.z) === 1;
  floorAt(x: number, z: number) {
    const { w, d, floor } = this.ground;
    const [a, b] = [Math.round(x), Math.round(z)];
    return a < 0 || b < 0 || a >= w || b >= d ? 0 : floor[b * w + a]!;
  }
  /** Jobs in both rooms. */
  both = (p: Player) => p.roles.some((r) => ROLE[r].room === 1) && p.roles.some((r) => ROLE[r].room === 2);
  mayStand(p: Player, x: number, z: number) {
    const f = this.floorAt(x, z);
    return f > 0 && (f === 3 ? this.both(p) : this.both(p) || f === ROLE[p.roles[0]!].room);
  }

  /** Steps from everywhere to a place on foot. */
  field(x: number, z: number, guest = true): Int16Array {
    const { w, d, floor } = this.ground;
    const [cx, cz] = [Math.round(x), Math.round(z)];
    const key = `${cx}/${cz}/${guest}`;
    const old = this.fields.get(key);
    if (old) return old;
    const f = new Int16Array(w * d).fill(9999);
    const queue = [cz * w + cx];
    f[queue[0]!] = 0;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [nx, nz] = [(i % w) + dx, Math.floor(i / w) + dz];
        const j = nz * w + nx;
        if (nx < 0 || nz < 0 || nx >= w || nz >= d || f[j] !== 9999 || !floor[j] || (guest && floor[j] !== 2)) continue;
        f[j] = f[i]! + 1;
        queue.push(j);
      }
    }
    this.fields.set(key, f);
    return f;
  }
  /** Which way to go from here; the length is 1, or 0 when there. */
  way(from: { x: number; z: number }, x: number, z: number, guest = true) {
    const { w } = this.ground;
    const f = this.field(x, z, guest);
    let [cx, cz] = [Math.round(from.x), Math.round(from.z)];
    const at = (a: number, b: number) => (a < 0 || a >= w ? 9999 : f[b * w + a] ?? 9999);
    let to = { x, z };
    if (at(cx, cz) >= 9999) {
      // Beside the way: to the nearest place that is on it.
      let best = 99;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = Math.hypot(cx + a - from.x, cz + b - from.z);
        if (at(cx + a, cz + b) < 9999 && l < best) [best, to] = [l, { x: cx + a, z: cz + b }];
      }
    } else if (at(cx, cz) > 0) {
      let best = at(cx, cz);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        if (a && b && (at(cx + a, cz) >= 9999 || at(cx, cz + b) >= 9999)) continue;
        const v = at(cx + a, cz + b) + (a && b ? -0.1 : 0);
        if (v < best) [best, to] = [v, { x: cx + a, z: cz + b }];
      }
    }
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const l = Math.hypot(dx, dz);
    return l < 0.02 ? { x: 0, z: 0, left: 0 } : { x: dx / l, z: dz / l, left: at(cx, cz) >= 9999 ? 99 : at(cx, cz) + l };
  }

  // ---- Small helpers

  say(kind: Happening, at: { x: number; z: number }, more: Partial<Event> = {}) {
    this.events.push({ kind, x: at.x, z: at.z, ...more });
  }
  make = (k: Item['k'], n = 1): Item => ({ id: this.ids++, k, cut: false, heat: 0, on: [], n, ...(this.bar && (k === 'teller' || k === 'dreck') && { glass: true as const }) });
  /** All plates there are, wherever they are. Always the same number, but for those the washer has eaten. */
  plates() {
    const of = (i: Item | null) => (i?.k === 'teller' ? 1 : i?.k === 'dreck' ? i.n : 0);
    return this.clean + this.dirty + this.stations.reduce((s, x) => s + of(x.item) + x.dirty, 0) + this.players.reduce((s, p) => s + of(p.item), 0)
      + this.groups.reduce((s, g) => s + (g.state === 'wait' || g.state === 'eat' ? g.guests.filter((x) => x.got).length : 0), 0);
  }
  /** Something falls down; its plate is found again in the sink. */
  private drop(i: Item, at: { x: number; z: number }) {
    if (i.k === 'teller') this.dirty++;
    if (i.k === 'teller' || i.k === 'dreck') this.tally.broken += i.n;
    if (i.k === 'dreck') this.dirty += i.n;
    this.say(i.k === 'teller' || i.k === 'dreck' ? 'smash' : 'splat', at);
  }
  /** Drops what they carry; plates break into the sink, as if by magic. */
  private lose(p: Player) {
    if (p.item) this.drop(p.item, p);
    p.item = null;
    if (this.carries(p)) this.flop();
    p.mode = null;
    if (p.lead) {
      // The guests go back and wait again.
      p.lead.state = 'queue';
      p.lead = null;
    }
  }
  fall(p: Player, long: number, from?: { x: number; z: number }) {
    if (p.down > 0) return;
    this.lose(p);
    p.down = long * (this.own.has('matten') ? 0.55 : 1);
    p.stats.falls++;
    this.tally.falls++;
    if (from) {
      const l = Math.hypot(p.x - from.x, p.z - from.z) || 1;
      p.vx = ((p.x - from.x) / l) * 5;
      p.vz = ((p.z - from.z) / l) * 5;
    }
    this.say('fall', p, { char: p.who.char });
  }
  /** Whoever sits here can reach the belt. */
  byBelt = (t: Station) => this.belt.some((s) => Math.abs(s.x - t.x) <= 1 && Math.abs(s.z - t.z) <= 1);
  mine = (s: Station) => this.groups.find((g) => g.table === s) ?? null;
  /** The smallest table that is free and clean and large enough. */
  tableFor = (g: Group) => this.tables.filter((s) => !s.dirty && !this.mine(s) && s.seats! >= g.guests.length).sort((a, b) => a.seats! - b.seats! || +this.rival(g, a) - +this.rival(g, b))[0] ?? null;
  /** Would sit next to the fans of the other club here. */
  rival = (g: Group, s: Station) => (g.kind === 'rot' || g.kind === 'blau') && this.groups.some((o) => o.table && o.table !== s && o.kind === (g.kind === 'rot' ? 'blau' : 'rot') && Math.hypot(o.table.x - s.x, o.table.z - s.z) < 3.1);
  queue = () => this.groups.filter((g) => g.state === 'queue');
  paying = () => this.groups.filter((g) => g.state === 'pay');
  desk = () => this.stations.find((s) => s.kind === 'till')!;
  door = () => this.stations.find((s) => s.kind === 'door')!;
  /** Where the n-th group waits. */
  private waitAt(what: 'door' | 'till', before: Group[]) {
    const s = what === 'door' ? this.door() : this.desk();
    const west = s.x > this.ground.w / 2 !== (this.floorAt(s.x + (s.x > this.ground.w / 2 ? -1 : 1), s.z) !== 2);
    const dir = west ? -1 : 1;
    let x = s.x + dir * (1 + before.reduce((l, g) => l + 0.65 + Math.ceil(g.guests.length / 2) * 0.6, 0));
    while (this.floorAt(x, s.z) !== 2 && Math.abs(x - s.x) > 1) x -= dir;
    return { x, z: s.z, dir };
  }

  /** Two and two, or one behind the other if there is a table in the way. */
  private beside(at: { x: number; z: number; dir: number }, i: number) {
    if (!i) return at;
    // Never into a wall: whoever cannot get there would hold up everybody.
    const back = (l: number, z: number) => {
      while (l > 0.05 && this.floorAt(at.x + at.dir * l, z) !== 2) l -= 0.1;
      return { x: at.x + at.dir * l, z };
    };
    const row = Math.floor(i / 2) * 0.6;
    if (i % 2 === 0) return back(row, at.z);
    for (const z of [at.z + 0.62, at.z - 0.62]) if (this.floorAt(at.x, z) === 2) return back(row + 0.1, z);
    return back(row + 0.4, at.z);
  }

  // ---- What can be done where somebody stands

  private near(p: Player) {
    const [ax, az] = [p.x + Math.cos(p.heading) * 0.55, p.z + Math.sin(p.heading) * 0.55];
    const out: { s: Station; d: number }[] = [];
    for (const s of this.stations) {
      const dist = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x - s.x) - 0.5), Math.max(0, Math.abs(z - s.z) - 0.5));
      const wide = s.kind === 'table' ? 1.15 : s.kind === 'till' || s.kind === 'door' ? 1.5 : 0.62;
      if (dist(p.x, p.z) > wide) continue;
      out.push({ s, d: Math.hypot(ax - s.x, az - s.z) + dist(p.x, p.z) * 0.3 });
    }
    return out.sort((a, b) => a.d - b.d).map((o) => o.s);
  }
  acts(p: Player): { main: Act | null; second: Act | null } {
    if (p.down > 0 || p.mode) return { main: null, second: null };
    if (this.carries(p)) return { main: this.cakeAt(p), second: null };
    const near = this.near(p);
    let [main, second]: (Act | null)[] = [null, null];
    let weak: Act | null = null;
    for (const s of near) {
      const a: Act | null = main ? null : this.mainAt(p, s);
      if (a?.weak) weak ??= a;
      else main ??= a;
      second ??= this.secondAt(p, s);
    }
    // Right at the cake it goes first, otherwise only if there is nothing else to do.
    if (!p.item) second = this.brawlAt(p) ?? this.klausAt(p) ?? second;
    if (!p.item && !p.lead) main = this.fistAt(p) ?? main;
    const cake = this.cakeAt(p);
    if (cake && (!main || Math.hypot(this.party!.cake!.x - p.x, this.party!.cake!.z - p.z) < 0.65)) main = cake;
    main ??= weak;
    return { main, second };
  }
  offer(p: Player): Offer {
    const { main, second } = this.acts(p);
    return { main: main?.label ?? '–', second: second?.label ?? (this.carries(p) ? 'Vorsichtig!' : 'Flitzen'), hold: !!second?.hold };
  }

  private mainAt(p: Player, s: Station): Act | null {
    const h = p.item;
    const act = (label: string, tap: () => void): Act => ({ label, at: s, tap });
    const kitchen = this.has(p, 'prep') || this.has(p, 'cook');
    const inside = this.inKitchen(p);
    const take = (label: string) => act(label, () => {
      p.item = s.item;
      s.item = null;
      s.work = s.caught = 0;
      this.say('take', s);
    });
    const put = (label: string) => act(label, () => {
      s.item = p.item;
      p.item = null;
      s.work = s.caught = 0;
      this.say(s.kind === 'heat' ? 'sizzle' : 'put', s);
      if (s.kind !== 'hatch' || !s.item?.on.length) return;
      if (inside) p.did.add('hatch');
      this.say('bell', s);
    });
    if (inside && kitchen) switch (s.kind) {
      case 'crate': {
        if (!this.has(p, 'prep')) return null;
        if (!h) return act(FOOD[s.food!].name, () => {
          p.item = this.make(s.food!);
          p.did.add('fetch');
          this.say('take', s);
        });
        return h.k === s.food && state(h) === 'raw' ? act('Zurücklegen', () => void (p.item = null)) : null;
      }
      case 'counter':
      case 'board':
      case 'hatch': {
        if (s.toss !== null) return null;
        if (!h) return s.item ? take('Nehmen') : null;
        if (!s.item) return s.kind === 'hatch' && !(isPlate(h) && h.on.length) ? null : put(s.kind === 'hatch' ? 'Service!' : 'Ablegen');
        return this.join2(p, s);
      }
      case 'belt':
        if (!h) return s.item ? take('Vom Band nehmen') : null;
        return !s.item && isPlate(h) && h.on.length ? put('Aufs Band!') : null;
      case 'heat': {
        if (!this.has(p, 'cook') || s.fire) return null;
        if (!h) return s.item ? take(state(s.item) === 'black' ? 'Kohle raus' : 'Rausnehmen') : null;
        if (!s.item) return ready(h, s.heat!) ? put(`In: ${HEAT[s.heat!].name}`) : null;
        return this.join2(p, s);
      }
      case 'plates':
        if (!this.has(p, 'cook')) return null;
        if (!h && this.clean > 0) return act(this.bar ? 'Glas' : 'Teller', () => {
          this.clean--;
          p.item = this.make('teller');
          this.say('take', s);
        });
        return isPlate(h) && !h.on.length ? act('Zurückstellen', () => {
          this.clean++;
          p.item = null;
        }) : null;
      case 'bin':
        if (!h || (isPlate(h) && !h.on.length)) return null;
        return act('Wegwerfen', () => {
          if (isPlate(h)) h.on = [];
          else p.item = null;
          this.say('bin', s);
        });
      case 'firebox':
        return h?.k === 'holz' && this.ember < 0.9 ? act('Nachlegen', () => {
          p.item = null;
          p.stats.fed++;
          this.ember = Math.min(1, this.ember + EMBER.log);
          this.say('stoke', s);
        }) : null;
      case 'dragon': {
        if (!h || h.k === 'teller' || h.k === 'dreck' || this.tickle !== null) return null;
        const coal = state(h) === 'black';
        const more = this.ember + (coal ? EMBER.coal : EMBER.food);
        return act(more > 1 ? 'Zu viel?' : 'Füttern', () => {
          p.item = null;
          p.stats.fed++;
          this.ember = Math.min(1, more);
          this.say('feed', s, { text: coal ? 'Kohle! Sein Leibgericht!' : 'Happs!' });
          if (more > 1) this.itch('Zu viel! Er muss niesen!');
        });
      }
      case 'sauce':
        return this.has(p, 'cook') && this.menu.sauce && isPlate(h) && !h.on.includes(this.menu.sauce) ? act({ schirm: 'Schirmchen rein', puder: 'Zuckern', scharf: 'Scharf machen', wasabi: 'Wasabi drauf', curry: 'Curry drauf' }[this.menu.sauce], () => {
          h.on.push(this.menu.sauce!);
          this.say('sauce', s);
        }) : null;
      case 'table': {
        const g = this.bar ? this.mine(s) : null;
        return g?.state === 'wait' && isPlate(h) && h.on.length ? act('Servieren', () => this.serve(p, g, h)) : null;
      }
    }
    if (inside) return null;
    if (this.has(p, 'service')) {
      if (s.kind === 'hatch' || s.kind === 'belt') {
        if (!h && s.item) return take('Teller nehmen');
        return isPlate(h) && !s.item ? put('Zurückstellen') : null;
      }
      if (s.kind === 'chute' && h) return act(h.k === 'dreck' ? (this.bar ? 'Ab in die Spüle' : 'Ab in die Küche') : 'Weg damit', () => {
        this.dirty += h.k === 'dreck' ? h.n : 1;
        if (h.k === 'dreck') p.did.add('clear');
        p.item = null;
        this.say('clear', s);
      });
      if (s.kind === 'table') {
        const g = this.mine(s);
        if (isPlate(h) && h.on.length && g?.state === 'wait') return act('Servieren', () => this.serve(p, g, h));
        if (s.dirty && (!h || (h.k === 'dreck' && h.n < STACK))) return act('Abräumen', () => {
          const n = Math.min(s.dirty, STACK - (h?.n ?? 0));
          p.item ??= this.make('dreck', 0);
          p.item.n += n;
          s.dirty -= n;
          p.stats.cleared += n;
          this.say('clear', s);
        });
      }
    }
    if (this.has(p, 'till') || (this.bar && this.has(p, 'service'))) {
      if (s.kind === 'table' && p.lead && !s.dirty && !this.mine(s)) return p.lead.guests.length > s.seats! ? { ...act('Zu klein!', () => {
        const g = p.lead!;
        g.mood = Math.max(0.05, g.mood - 0.05);
        this.say('refuse', g.guests[0]!, { text: ['Sollen wir uns stapeln?', 'Und Jürgen? Auf den Schoß?', 'Wir sind doch keine Sardinen!'][Math.floor(this.rng() * 3)]! });
      }), weak: true } : act('Hinsetzen', () => {
        const g = p.lead!;
        Object.assign(g, { table: s, state: 'read', t: 0, mood: Math.min(1, g.mood + 0.15) });
        p.lead = null;
        p.stats.seated++;
        p.did.add('seat');
        this.say('seat', s);
      });
      // Nowhere to put them: back in the line they go.
      if (s.kind === 'door' && p.lead) return act('Doch warten', () => {
        p.lead!.state = 'queue';
        p.lead = null;
        this.say('put', s);
      });
      if (s.kind === 'door' && this.bar) {
        const g = this.has(p, 'till') && !h && this.queue().find((x) => x.t > 0 && x.seen < x.guests.length && !this.players.some((y) => y.mode?.group === x));
        return g ? act(g.guests.length > g.seen + 1 ? 'Ausweise bitte!' : 'Ausweis bitte!', () => {
          p.mode = { k: 'check', group: g };
          this.say('come', s);
        }) : null;
      }
      if (s.kind === 'door') {
        // Whoever fits somewhere may pass the others.
        const here = this.queue().filter((x) => x.t > 0);
        const g = here.find((x) => this.tableFor(x)) ?? here[0];
        if (g) return act(g.guests.length > 1 ? `${g.guests.length} mitnehmen` : 'Mitnehmen', () => {
          g.state = 'follow';
          p.lead = g;
          this.say('come', s);
        });
      }
      if (s.kind === 'till' && !h && !p.lead) {
        const g = this.paying()[0];
        if (g && g.t > 0 && !this.players.some((x) => x.mode?.group === g)) return act('Kassieren', () => {
          p.mode = { k: 'cash', group: g };
          this.say('take', s);
        });
      }
    }
    return null;
  }

  /** Puts together what is in the hand and what lies there, if that makes sense. */
  private join2(p: Player, s: Station): Act | null {
    const [h, o] = [p.item!, s.item!];
    const onPlate = (plate: Item, x: Item) => {
      const part = partOf(x);
      return part && !plate.on.includes(part) && !x.on.some((y) => plate.on.includes(y)) ? [part, ...x.on] : null;
    };
    const topping = (base: Item, x: Item) => {
      const part = partOf(x);
      return base.k === 'teig' && base.cut && base.heat === 0 && part && TOPPINGS.includes(part) && !base.on.includes(part) ? [part] : null;
    };
    const [there, here] = isPlate(h) ? [null, onPlate(h, o)] : isPlate(o) ? [onPlate(o, h), null] : [topping(o, h), topping(h, o)];
    if (!there && !here) return null;
    return { label: this.bar ? 'Ins Glas' : isPlate(h) ? 'Auf den Teller' : isPlate(o) ? 'Anrichten' : 'Belegen', at: s, tap: () => {
      if (here) {
        h.on.push(...here);
        s.item = null;
        s.work = 0;
      } else {
        o.on.push(...there!);
        p.item = null;
      }
      p.stats.plated++;
      this.filled(p, isPlate(h) ? h : o);
      this.say('plate', s);
    } };
  }

  /** Is that a whole dish now? */
  private filled(p: Player, i: Item) {
    if (isPlate(i) && this.tickets.some((k) => !wrong(i.on, k.parts))) p.did.add('plate');
  }
  private secondAt(p: Player, s: Station): Act | null {
    const h = p.item;
    const kitchen = this.has(p, 'prep') || this.has(p, 'cook');
    /** Work that takes `long` seconds with the button held. */
    const work = (label: string, long: number, done: () => void, busy: string, tick?: Happening): Act => ({ label, at: s, busy, hold: (dt) => {
      const before = Math.floor(s.work * long * 4);
      s.work += dt / long;
      if (tick && Math.floor(s.work * long * 4) !== before) this.say(tick, s);
      if (s.work < 1) return;
      s.work = 0;
      done();
    } });
    if (kitchen && this.inKitchen(p)) {
      if (s.fire) return work('Löschen', this.own.has('loescher') ? 0.5 : 1.8, () => {
        s.fire = false;
        s.item = null;
        p.stats.fires++;
        this.say('out', s);
      }, 'spray');
      if (s.kind === 'fuse') return s.mad > 0 ? work('Sicherung rein!', 1.8, () => {
        s.mad = 0;
        this.power = POWER.on[0]! + this.rng() * POWER.on[1]!;
        this.say('light', s, { text: 'Es werde Licht!' });
      }, 'hold') : null;
      if (s.mad > 0) return work('Festhalten!', 1.6, () => {
        s.mad = 0;
        this.say('tame', s);
      }, 'hold');
      if (this.has(p, 'prep')) {
        const i = s.item;
        if (s.kind === 'board' && i && !h && i.k !== 'teller' && i.k !== 'dreck' && FOOD[i.k].cut && !i.cut) {
          if (FOOD[i.k].toss) {
            if (s.toss === null) return { label: s.caught ? 'Nochmal hoch' : 'Hochwerfen', at: s, busy: 'toss', tap: () => {
              s.toss = 0;
              this.say('toss', s);
            } };
            return { label: s.toss < TOSS.open ? 'Warten …' : 'Fangen!', at: s, busy: 'toss', tap: () => {
              if (s.toss === null || s.toss < TOSS.open) return;
              s.toss = null;
              s.caught++;
              p.stats.caught++;
              this.say('catch', s);
              if (s.caught < TOSS.need) return;
              s.caught = 0;
              i.cut = true;
              p.stats.cuts++;
              this.say('cut', s);
            } };
          }
          return work(FOOD[i.k].cut!, this.own.has('messer') ? 0.75 : 1.3, () => {
            i.cut = true;
            p.stats.cuts++;
            p.did.add('cut');
            this.say('cut', s);
          }, 'chop', 'chop');
        }
        if (s.kind === 'sink' && this.dirty > 0 && !h) return work('Spülen', 1.1, () => {
          this.dirty--;
          this.clean++;
          p.stats.washed++;
          p.did.add('wash');
          this.say('washed', s);
        }, 'wash');
      }
      if (this.has(p, 'cook') && s.kind === 'spit' && (!h || (isPlate(h) && !h.on.includes('doener')))) return work('Absäbeln', 0.8, () => {
        if (p.item) p.item.on.push('doener');
        else p.item = this.make('doener');
        p.did.add('meat');
        this.filled(p, p.item);
        this.say('slice', s);
      }, 'chop', 'chop');
      if (this.has(p, 'cook') && s.kind === 'tap' && isPlate(h) && !h.on.includes('bier')) return work('Zapfen', 0.9, () => {
        h.on.push('bier');
        this.say('tap', s);
      }, 'hold');
      return this.bar && s.kind === 'table' ? this.listen(p, s) : null;
    }
    if (this.inKitchen(p)) return null;
    // Everybody in the dining room can shovel, and several are quicker.
    if (s.kind === 'door' && s.mad > 0) return work('Schaufeln', SNOW.dig, () => {
      s.mad = 0;
      p.stats.dug++;
      this.next = Math.min(this.next, 0.6);
      this.say('dug', s, { text: 'Der Weg ist frei!' });
    }, 'hold', 'chop');
    if (s.kind === 'table') {
      const g = this.mine(s);
      if (!g) return null;
      // At a bar one orders across the counter.
      const ask = !this.bar && this.has(p, 'service') ? this.listen(p, s) : null;
      if (ask) return ask;
    }
    if ((this.has(p, 'till') || this.bar) && !p.lead) {
      const g = s.kind === 'table' ? this.mine(s) : s.kind === 'door' ? this.queue().find((x) => x.t > 0 && x.calm <= 0) : null;
      if (g && g.calm <= 0 && (this.fights(g) ? this.brawl!.t < 0 : g.mood < 0.75 && ['queue', 'order', 'wait'].includes(g.state))) return work('Beruhigen', 1.2, () => {
        g.mood = Math.min(1, g.mood + 0.35);
        g.calm = 22;
        g.log.calmed++;
        p.stats.calmed++;
        this.say('calm', g.guests[0]!);
      }, 'talk');
    }
    return null;
  }

  /** Somebody at this table wants to order, or has to be asked again. */
  private listen(p: Player, s: Station): Act | null {
    const g = this.mine(s);
    if (!g || (this.fights(g) && this.brawl!.t >= 0) || this.players.some((x) => x.mode?.group === g)) return null;
    const ask = (label: string, guest: number): Act => ({ label, at: s, tap: () => {
      p.mode = { k: 'order', group: g, guest };
      this.say('raise', s);
    } });
    if (g.state === 'order') return ask('Bestellung', g.guests.findIndex((_, i) => !this.ticketOf(g, i)));
    // Only asked when there is no better thing to do here.
    if (g.state === 'wait' && !p.item && !(this.has(p, 'till') && !this.bar && g.mood < 0.55 && g.calm <= 0)) return ask('Nachfragen', g.guests.findIndex((x) => !x.got));
    return null;
  }

  // ---- At the door of the bar

  /** Somebody has looked at the papers of the next one, and says yes or no. */
  check(p: Player, ok: unknown) {
    if (p.mode?.k !== 'check' || typeof ok !== 'boolean') return false;
    const g = p.mode.group;
    const x = g.guests[g.seen];
    if (!x?.pass) return false;
    const { fake } = x.pass;
    if (ok === !fake) p.stats.checks++;
    if (ok && !fake) {
      g.seen++;
      this.say('pass', x);
    } else {
      if (ok) {
        // Kalle is quicker than they are.
        p.stats.fooled++;
        this.money = Math.max(0, this.money - DOOR.fooled);
        this.say('fooled', x, { text: `${CAUGHT[fake!].fooled} −5 €` });
      } else if (fake) {
        this.money += DOOR.caught;
        this.say('caught', x, { text: `${CAUGHT[fake].caught} +2 €` });
      } else {
        this.say('insult', x, { text: INSULTED[x.look % INSULTED.length]! });
        if (g.guests.length === 1) {
          this.storm(g);
          return true;
        }
        g.mood = Math.max(0.05, g.mood - 0.3);
      }
      g.guests = g.guests.filter((y) => y !== x);
      this.outcast.push(x);
    }
    if (!g.guests.length) this.groups = this.groups.filter((y) => y !== g);
    if (g.seen >= g.guests.length) p.mode = null;
    return true;
  }
  /** Beside the entrance, arms folded. */
  private post() {
    const s = this.door();
    return { x: s.x + (s.x > this.ground.w / 2 ? -1 : 1) * 1.1, z: s.z - 1.25 };
  }
  private klausAt(p: Player): Act | null {
    const k = this.klaus;
    if (!k || k.out || this.floorAt(p.x, p.z) !== 2 || Math.hypot(p.x - k.x, p.z - k.z) > KLAUS.reach) return null;
    return { label: 'Rausbegleiten', at: null, busy: 'talk', hold: (dt) => {
      k.held = true;
      if ((k.work += dt / KLAUS.lead) < 1) return;
      k.out = true;
      p.stats.thrown++;
      this.say('thrown', k, { text: 'Ihr seid die Besten! Bis morgen!' });
    } };
  }
  private pub(dt: number) {
    const [b, door] = [this.bouncer, this.door()];
    if (!b) return;
    this.outcast = this.outcast.filter((x) => !this.exit(x, dt, 2.6));
    const k = this.klaus;
    if (!k) {
      if (this.trouble < 0 && this.time < SHIFT - 12 && !this.brawl) {
        this.klaus = { x: door.x + (door.x > this.ground.w / 2 ? 0.8 : -0.8), z: door.z, heading: 0, moving: true, to: this.spot(2), t: 0, work: 0, held: false, sober: 3, sung: 1, out: false };
        this.say('klaus', { x: door.x + 2.5, z: door.z }, { text: 'Klaus ist wieder da!' });
      }
    } else if (k.out) {
      if (this.exit(k, dt, 2.1)) {
        this.klaus = null;
        this.trouble = (44 + this.rng() * 18) * (this.night ? 1.6 : 1);
      }
    } else {
      k.t += dt;
      k.sober -= dt;
      if (!k.held) k.work = Math.max(0, k.work - dt * 0.4);
      const held = k.held;
      // Whoever talks to him has all his attention.
      if (k.held) k.moving = false;
      else if (this.walk(k, k.to.x, k.to.z, dt, 1.5)) k.to = this.spot(2);
      k.held = false;
      if ((k.sung -= dt) < 0) {
        k.sung = 4 + this.rng() * 3;
        this.say('sing', k, { text: SINGS[Math.floor(this.rng() * SINGS.length)]! });
      }
      for (const g of this.groups) if (g.table && (g.state === 'read' || g.state === 'order' || g.state === 'wait') && Math.hypot(g.table.x - k.x, g.table.z - k.z) < KLAUS.near) g.mood = Math.max(0.05, g.mood - dt / KLAUS.drain);
      // Nobody with a form before their eyes: it would be gone.
      const p = k.sober < 0 && !held ? this.players.find((x) => x.down <= 0 && !x.mode && this.floorAt(x.x, x.z) === 2 && Math.hypot(x.x - k.x, x.z - k.z) < KLAUS.hug) : null;
      if (p) {
        k.sober = 5;
        this.fall(p, 1, k);
        this.say('hug', k, { text: 'Lass dich drücken!' });
      }
      // Even he has to sleep at some time.
      if (k.t > KLAUS.stays || this.time > SHIFT) k.out = true;
    }
    this.quarrel(dt);
    const by = this.brawl && this.brawl.t > 0 ? this.brawl : k?.out ? k : this.outcast[0];
    const at = by && this.floorAt(by.x, by.z) === 2 ? { x: by.x + (by === this.brawl ? -1.35 : 0.7), z: by.z } : this.post();
    if (this.walk(b, ...(this.floorAt(at.x, at.z) === 2 ? [at.x, at.z] as const : [this.post().x, this.post().z] as const), dt, this.brawl ? 3.4 : 2.4)) b.heading = by === this.brawl && by ? 0 : by ? Math.PI : 0.35;
  }

  // ---- Fists

  fights = (g: Group) => !!this.brawl?.sides.includes(g);
  private brawlAt(p: Player): Act | null {
    const b = this.brawl;
    if (!b || b.t < 0 || this.floorAt(p.x, p.z) !== 2 || Math.hypot(p.x - b.x, p.z - b.z) > BRAWL.reach) return null;
    return { label: 'Dazwischengehen', at: null, busy: 'talk', hold: (dt) => {
      b.held = true;
      // Two are faster, and less afraid.
      if ((b.work += dt / BRAWL.stop) < 1) return;
      if (this.brawl !== b) return;
      this.brawl = null;
      this.rage = this.sulk();
      p.stats.peace++;
      for (const x of b.men) x.drunk = 1;
      for (const g of b.sides) Object.assign(g, { calm: 40, mood: Math.min(1, g.mood + 0.15) });
      this.say('truce', b, { text: PEACE[Math.floor(this.rng() * PEACE.length)]! });
    } };
  }
  /** Whoever works at the door may join in. */
  private fistAt(p: Player): Act | null {
    const b = this.brawl;
    if (!b || b.t < 0 || !this.has(p, 'till') || this.floorAt(p.x, p.z) !== 2 || Math.hypot(p.x - b.x, p.z - b.z) > BRAWL.reach) return null;
    return { label: 'Zuschlagen!', at: null, tap: () => {
      if (p.punch < BRAWL.pause) return;
      p.punch = 0;
      p.stats.punches++;
      this.hit(b, BRAWL.hit);
    } };
  }
  private hit(b: Brawl, hard: number) {
    if (this.brawl !== b) return;
    b.fists += hard;
    this.say('hit', b, { text: PUNCHES[Math.floor(this.rng() * PUNCHES.length)]! });
    if (b.fists < 1) return;
    this.brawl = null;
    this.rage = this.sulk();
    this.say('flies', b, { text: FLIES[Math.floor(this.rng() * FLIES.length)]! });
    // Out they fly, but first Kalle holds them upside down until the bill is paid. There is no tip.
    for (const g of b.sides) if (this.groups.includes(g) && g.state !== 'leave') {
      g.log.flew = true;
      if (g.table) g.table.dirty += g.guests.filter((x) => x.got).length;
      if (g.bill) {
        this.money += g.bill;
        g.log.paid = true;
        this.tally.paid++;
      }
      g.mood = Math.min(g.mood, 0.45);
      this.go(g);
    }
  }
  private sulk = () => (26 + this.rng() * 16) * (this.night ? 1.5 : 1);
  /** Stares, then fists, until somebody steps in or Kalle has had enough. */
  private quarrel(dt: number) {
    const b = this.brawl;
    if (!b) {
      if ((this.rage -= dt) > 0 || this.time > SHIFT || (this.klaus && !this.klaus.out) || this.night === 'geburtstag') return;
      const angry = this.groups.filter((g) => g.table && g.calm <= 0 && g.kind !== 'paar' && g.kind !== 'kind' && ['order', 'wait', 'eat'].includes(g.state) && g.guests.every((x) => !x.moving) && !this.players.some((p) => p.mode?.group === g));
      const wild = (g: Group) => Math.max(...g.guests.map(drunkOf));
      const a = angry.filter((g) => wild(g) > 1).sort((x, y) => wild(y) - wild(x) || x.mood - y.mood)[0];
      const far = (g: Group) => Math.hypot(g.table!.x - a!.table!.x, g.table!.z - a!.table!.z) - (this.rival(a!, g.table!) ? 9 : 0);
      const o = a && angry.filter((g) => g !== a).sort((x, y) => far(x) - far(y))[0];
      // Somebody has to be there for it, and it does not start at once.
      if (!a || !o || this.rng() > dt / 5) return;
      const men = [a, o].map((g) => [...g.guests].sort((x, y) => (y.drunk ?? 0) - (x.drunk ?? 0))[0]!) as [Guest, Guest];
      const at = { x: (a.table!.x + o.table!.x) / 2, z: a.table!.z + 2.6 };
      this.brawl = { ...at, to: at, kalle: 1, fists: 0, t: -(wild(a) > 2 || wild(o) > 2 || this.rng() < BRAWL.sudden ? BRAWL.short : BRAWL.stare), work: 0, held: false, next: 0.4, chairs: 0, sides: [a, o], men };
      this.say('stare', men[0], { text: STARES[Math.floor(this.rng() * STARES.length)]! });
      return;
    }
    const before = b.t;
    b.t += dt;
    if (b.t < 0) {
      // One of them has listened, or has gone.
      if (b.sides.some((g) => g.calm > 0 || !g.table || g.state === 'leave')) {
        this.brawl = null;
        this.rage = this.sulk();
      }
      return;
    }
    if (before < 0) this.say('brawl', b, { text: 'Schlägerei!' });
    if (!b.held) {
      b.work = Math.max(0, b.work - dt * 0.25);
      const l = Math.hypot(b.to.x - b.x, b.to.z - b.z) || 1;
      const [x, z] = [b.x + ((b.to.x - b.x) / l) * dt * 0.7, b.z + ((b.to.z - b.z) / l) * dt * 0.7];
      if (l < 0.3 || this.floorAt(x, z) !== 2) b.to = this.spot(2);
      else Object.assign(b, { x, z });
    }
    for (const p of this.players) if (!b.held && p.down <= 0 && !p.mode && p.punch > BRAWL.guard && this.floorAt(p.x, p.z) === 2 && Math.hypot(p.x - b.x, p.z - b.z) < BRAWL.near) this.fall(p, 1.2, b);
    // Kalle joins in, unless somebody is just talking sense into them.
    const kalle = this.bouncer!;
    if (!b.held && Math.hypot(kalle.x - b.x, kalle.z - b.z) < 1.8 && (b.kalle -= dt) < 0) {
      b.kalle = BRAWL.kalle;
      this.hit(b, BRAWL.tap);
      if (!this.brawl) return;
    }
    b.held = false;
    for (const g of this.groups) if (g.table && !b.sides.includes(g) && Math.hypot(g.table.x - b.x, g.table.z - b.z) < BRAWL.loud) g.mood = Math.max(0.05, g.mood - dt / 45);
    if ((b.next -= dt) < 0) {
      b.next = 0.75;
      this.say('punch', b, this.rng() < 0.5 ? { text: PUNCHES[Math.floor(this.rng() * PUNCHES.length)]! } : {});
    }
    if (b.t > (b.chairs + 1) * 5) {
      b.chairs++;
      this.money = Math.max(0, this.money - BRAWL.chair);
      this.say('klirr', b, { text: 'Klirr! −2 €' });
    }
    if (b.t < BRAWL.limit) return;
    this.brawl = null;
    this.rage = this.sulk();
    this.say('enough', b, { text: 'Kalle: „RAUS! ALLE!“' });
    for (const g of b.sides) if (this.groups.includes(g) && g.state !== 'leave') this.storm(g);
  }

  // ---- Service

  ticketOf = (g: Group, guest: number) => this.tickets.find((t) => t.group === g && t.guest === guest) ?? null;
  /** What was typed in for the guest the player stands at. Nonsense changes nothing. */
  type(p: Player, d: unknown) {
    if (p.mode?.k !== 'order') return false;
    const { group: g, guest } = p.mode;
    const x = g.guests[guest];
    if (!x || x.got || !g.table) return false;
    // Only the dish is tapped; what they want with it is noted by itself, if it goes with that dish.
    const dish = (d as { dish?: unknown } | null)?.dish;
    const m = typeof dish === 'number' ? this.menu.dishes[dish] : null;
    const level = m && isSteak(m) ? x.order.level ?? 'medium' : null;
    const o = cleanOrder(this.menu, { dish, level, wish: x.order.wish }) ?? cleanOrder(this.menu, { dish, level });
    if (!o) return false;
    const old = this.ticketOf(g, guest);
    const parts = partsOf(this.menu, o);
    // Otherwise the kitchen would cook it, and nobody would know why it comes back.
    p.slip = this.practice && wrong(parts, partsOf(this.menu, x.order)) > 0;
    if (p.slip) {
      this.say('refuse', x, { text: 'Äh, nein. Etwas anderes!' });
      return false;
    }
    if (old) Object.assign(old, { order: o, parts });
    else {
      this.tickets.push({ id: this.ids++, group: g, guest, table: g.table.no, order: o, parts, t: 0 });
      g.mood = Math.min(1, g.mood + 0.12);
    }
    p.stats.orders++;
    p.did.add('order');
    if (wrong(parts, partsOf(this.menu, x.order))) p.stats.typos++;
    this.say('order', g.table);
    const after = g.guests.findIndex((y, i) => i > guest && !y.got && (g.state === 'wait' || !this.ticketOf(g, i)));
    if (after >= 0) p.mode = { ...p.mode, guest: after };
    else p.mode = null;
    if (g.state === 'order' && g.guests.every((_, i) => this.ticketOf(g, i))) Object.assign(g, { state: 'wait', t: 0 });
    return true;
  }
  cancel(p: Player) {
    p.mode = null;
  }
  /** Somebody brings it, or the guests take it off the belt themselves. */
  private serve(p: Player | null, g: Group, plate: Item) {
    const open = g.guests.map((x, i) => ({ x, i, bad: x.got ? 99 : wrong(plate.on, partsOf(this.menu, x.order)) })).sort((a, b) => a.bad - b.bad)[0]!;
    if (open.bad > 1) {
      g.mood = Math.max(0.02, g.mood - 0.12);
      g.log.refused++;
      this.tally.wrong++;
      this.say('refuse', open.x, { text: 'Das habe ich nicht bestellt!' });
      return;
    }
    if (p) {
      p.item = null;
      p.stats.served++;
      p.did.add('serve');
    }
    open.x.got = open.bad ? 'nearly' : 'right';
    open.x.plate = plate.on;
    this.tickets = this.tickets.filter((t) => !(t.group === g && t.guest === open.i));
    g.bill += price(this.menu, open.x.order);
    if (open.bad) {
      g.log.nearly++;
      this.tally.wrong++;
      if (partsOf(this.menu, open.x.order).some((a) => a.startsWith('steak') && !plate.on.includes(a))) g.log.level = true;
      g.mood = Math.max(0.05, g.mood - 0.2);
      this.say('nearly', open.x, { text: 'Naja. Fast.' });
    } else {
      g.mood = Math.min(1, g.mood + 0.18);
      this.say('serve', open.x);
    }
    if (g.guests.every((x) => x.got)) Object.assign(g, { state: 'eat', t: 0 });
  }

  // ---- Paying

  change(p: Player, cents: unknown) {
    if (p.mode?.k !== 'cash' || !Number.isInteger(cents) || (cents as number) < 0 || (cents as number) > 100_000) return false;
    const g = p.mode.group;
    const right = g.given - g.bill;
    const back = cents as number;
    p.slip = this.practice && back !== right;
    if (p.slip) {
      this.say('short', g.guests[0]!, { text: back < right ? 'Da fehlt doch was!' : 'Das ist zu viel!' });
      return false;
    }
    if (back < right) {
      g.mood = Math.max(0.02, g.mood - 0.2);
      g.log.short = true;
      this.tally.change++;
      this.say('short', g.guests[0]!, { text: 'Da fehlt doch was!' });
      return true;
    }
    const tip = back > right || g.log.nearly || g.log.short ? 0 : Math.round((g.bill * 0.3 * g.mood * GUESTS[g.kind].tip * (this.own.has('geige') ? 1.5 : 1) * (1 + ROUNDS.tip * Math.max(...g.guests.map(drunkOf)))) / 50) * 50;
    const got = Math.max(0, g.bill - (back - right)) + tip;
    this.money += got;
    g.log.tip = tip;
    g.log.paid = true;
    if (back === right) g.mood = Math.min(1, g.mood + 0.1);
    p.stats.cashed++;
    p.did.add('cash');
    p.stats.tips += tip;
    this.tally.tips += tip;
    this.tally.paid++;
    if (back > right) this.tally.change++;
    p.mode = null;
    this.say(back > right ? 'toomuch' : 'cash', this.desk(), { money: got });
    this.go(g);
    return true;
  }
  private go(g: Group) {
    g.state = 'leave';
    g.t = 0;
    this.tickets = this.tickets.filter((t) => t.group !== g);
    for (const p of this.players) {
      if (p.mode?.group === g) p.mode = null;
      if (p.lead === g) p.lead = null;
    }
    this.past.push(g);
    if (g.kind === 'kritiker' && !g.log.angry && g.mood >= 0.75) this.tally.critic++;
    if (g.kind === 'paar' && !g.log.angry) {
      // They have no intention of going home.
      this.groups = this.groups.filter((x) => x !== g);
      this.dance = { guests: g.guests, ...this.stage(), t: 0 };
    }
  }
  private storm(g: Group) {
    this.tally.angry++;
    g.log.angry = true;
    g.mood = 0;
    if (g.table) g.table.dirty += g.guests.filter((x) => x.got).length;
    this.say('angry', g.guests[0]!, { text: ['Unverschämtheit!', 'Nie wieder!', 'Das gibt einen Stern!', 'Ich kenne Leute beim Fernsehen!'][Math.floor(this.rng() * 4)]! });
    this.go(g);
  }

  // ---- Guests

  /** One or two have to run a lot; everything waits a little longer for them. */
  few = () => this.players.length < 3;
  /** Hands in the crew; a phone that is away does not count. */
  private pace() {
    const n = Math.max(1, Math.min(8, this.players.length));
    return (n === 1 ? 55 : n === 2 ? 42 : 78 / (n + 0.4)) * this.place.slow * this.crowd * (this.rush ? this.place.rush.quick : 1);
  }
  /** For practising: alone, and a plain dish, so that everybody can look at the same thing. */
  private pupil() {
    const { x, z } = this.door();
    const out = x > this.ground.w / 2 ? 1 : -1;
    const says = ['Einmal Döner, bitte. Ganz normal.', 'Ein Döner! Mit allem, was dazugehört.', 'Döner, wie immer. Ich bin zum ersten Mal hier.'];
    this.groups.push({ id: this.ids++, kind: 'normal', state: 'queue', t: 0, mood: 1, guests: [{ x: x + out * 0.6, z, heading: out > 0 ? Math.PI : 0, order: { dish: 0, wish: null, level: null }, text: says[this.ids % says.length]!, got: null, plate: [], look: Math.floor(this.rng() * 1000), moving: true }], table: null, seen: 0, rounds: 0, calm: 0, bill: 0, given: 0, log: { nearly: 0, refused: 0, calmed: 0, short: false, angry: false, paid: false, tip: 0, level: false } });
  }
  private arrive() {
    // The two of them come first; and a critic there is to please has to come at all.
    const couple = this.night === 'hochzeit' && !this.lastKind;
    const class1b = this.night === 'geburtstag' && !this.lastKind;
    const judge = this.goal === 'kritiker' && !this.critic && this.time > 45;
    if (judge) this.critic = true;
    const kind = couple ? 'paar' : class1b ? 'kind' : judge ? 'kritiker' : think.kind(this.place.id, this.rush, this.lastKind, this.rng, this.night);
    this.lastKind = kind;
    const solo = this.few() && this.time < 60;
    // Never more large groups than large tables: if there is no room for them, somebody has put a small one there.
    const large = this.tables.filter((s) => s.seats === 4).length > this.groups.filter((g) => g.guests.length > 2 && g.state !== 'pay' && g.state !== 'leave').length;
    const most = !large || this.players.length < 2 ? 2 : this.few() ? 3 : 4;
    const r = this.rng();
    const size = couple ? 2 : class1b ? Math.max(1, Math.min(most, this.players.length + 1)) : GUESTS[kind].alone || solo ? 1 : Math.min(most, r < (kind === 'feier' ? 0.08 : 0.2) ? 1 : r < 0.5 ? 2 : r < 0.75 ? 3 : 4);
    const { x, z } = this.door();
    const out = x > this.ground.w / 2 ? 1 : -1;
    const guests = Array.from({ length: size }, (_, i): Guest => {
      const o = think.order(this.menu, this.rng, this.feast, kind === 'kind');
      return { x: x + out * (0.6 + i * 0.8), z, heading: out > 0 ? Math.PI : 0, ...o, got: null, plate: [], look: Math.floor(this.rng() * 1000), moving: true, ...(this.bar && { pass: passFor(kind, this.today, this.rng), drunk: this.before(kind) }) };
    });
    this.groups.push({ id: this.ids++, kind, state: 'queue', t: 0, mood: 1, guests, table: null, seen: 0, rounds: 0, calm: 0, bill: 0, given: 0, log: { nearly: 0, refused: 0, calmed: 0, short: false, angry: false, paid: false, tip: 0, level: false } });
    return size;
  }
  /** The later the evening, the more of them have already been somewhere else. */
  private before(kind: GuestKind) {
    if (this.night === 'geburtstag' || ['paar', 'kritiker', 'eilig', 'oma'].includes(kind)) return 0;
    const late = this.time / SHIFT;
    return this.rng() < late * 0.7 ? (this.rng() < late * 0.6 ? 2 : 1) : 0;
  }
  private walk(g: Pick<Guest, 'x' | 'z' | 'heading' | 'moving'>, x: number, z: number, dt: number, speed = 2.3) {
    // Through the door there is no floor to follow.
    const d = this.floorAt(x, z) === 2 ? this.way(g, x, z) : { x: Math.sign(x - g.x), z: 0, left: Math.abs(x - g.x) };
    const l = Math.hypot(x - g.x, z - g.z);
    g.moving = l > 0.12;
    if (!g.moving) return true;
    const s = Math.min(speed * dt, l);
    g.x += d.x * s;
    g.z += d.z * s;
    g.heading = Math.atan2(d.z, d.x);
    return false;
  }
  private seat = (t: Station, i: number) => { const s = seatsOf(t)[i]!; return { x: t.x + s.x, z: t.z + s.z }; };

  /** Out into the street; true once they are gone. */
  private exit(y: Pick<Guest, 'x' | 'z' | 'heading' | 'moving'>, dt: number, speed: number) {
    const { x, z, mad } = this.door();
    const out = x > this.ground.w / 2 ? 1 : -1;
    const past = (y.x - x) * out > -1.2 && Math.abs(y.z - z) < 0.3;
    // Nobody gets out through the snow either.
    if (mad > 0 && this.floorAt(y.x, y.z) === 2) return void this.walk(y, x + (y.x < x ? -1 : 1), z, dt, 2.6);
    this.walk(y, past || this.floorAt(y.x, y.z) !== 2 ? x + out * 1.5 : x - out, z, dt, speed);
    return (y.x - x) * out > 1.2;
  }
  private host(g: Group, dt: number) {
    const k = GUESTS[g.kind];
    const patience = { queue: 62, order: 55, wait: 115, pay: 60 }[g.state as 'queue'] ?? 0;
    // Fewer hands, more patience.
    // Many plates take longer, and they know it.
    if (this.practice) g.mood = Math.max(0.8, g.mood);
    else if (patience) g.mood -= dt / (patience * (g.state === 'wait' ? 1 + Math.max(0, g.guests.length - 2) * 0.25 : 1) * k.patience * (this.few() ? 1.6 : 1) * (this.own.has('kissen') ? 1.25 : 1));
    g.calm = Math.max(0, g.calm - dt);
    if (patience && g.table && g.state !== 'pay' && this.rival(g, g.table)) {
      g.mood -= (dt / patience) * 0.8;
      if (this.rng() < dt / 9) this.say('heckle', g.guests[0]!, { text: g.kind === 'rot' ? 'Senf gehört aufs Brot!' : 'Frikadelle, geh nach Hause!' });
    }
    if (this.fights(g) && this.brawl!.t >= 0) {
      const b = this.brawl!;
      // One goes to it, the others stay where the drinks are.
      for (const [i, x] of g.guests.entries()) {
        const s = b.men.includes(x) ? b : this.seat(g.table!, i);
        this.walk(x, s.x, s.z, dt, b.men.includes(x) ? 5 : 2.3);
      }
      g.mood = Math.max(0.05, g.mood);
      return;
    }
    if (g.mood <= 0 && patience) return this.storm(g);
    if (this.bar) for (const x of g.guests) if (drunkOf(x) > 1 && g.state !== 'leave' && this.rng() < dt / 26) this.say('hicks', x, { text: HICKS[Math.floor(this.rng() * HICKS.length)]! });
    if (g.state === 'queue') {
      const line = this.queue();
      const at = this.waitAt('door', line.slice(0, line.indexOf(g)));
      const there = g.guests.map((x, i) => this.walk(x, this.beside(at, i).x, this.beside(at, i).z, dt)).every(Boolean);
      if (there) {
        g.t += dt;
        for (const x of g.guests) x.heading = at.dir > 0 ? 0 : Math.PI;
      }
      // With good papers they find their way to the bar themselves.
      const s = this.bar && g.seen >= g.guests.length ? this.tableFor(g) : null;
      if (s) {
        Object.assign(g, { table: s, state: 'read', t: 0, mood: Math.min(1, g.mood + 0.15) });
        this.say('seat', s);
      }
    } else if (g.state === 'follow') {
      const p = this.players.find((x) => x.lead === g);
      if (!p) return void (g.state = 'queue');
      g.guests.forEach((x, i) => {
        const before = i ? g.guests[i - 1]! : p;
        if (Math.hypot(before.x - x.x, before.z - x.z) > 0.95) this.walk(x, before.x, before.z, dt, 3.6);
        else x.moving = false;
      });
    } else if (g.table && g.state !== 'pay' && g.state !== 'leave') {
      const there = g.guests.map((x, i) => {
        const s = this.seat(g.table!, i);
        const sat = this.walk(x, s.x, s.z, dt);
        if (sat) x.heading = g.table!.row ? -Math.PI / 2 : i % 2 ? Math.PI : 0;
        return sat;
      }).every(Boolean);
      if (there) g.t += dt;
      if (g.state === 'read' && g.t > 3.5) {
        Object.assign(g, { state: 'order', t: 0 });
        this.say('raise', g.table);
      }
      if (g.state === 'eat' && g.t > k.eats) {
        g.table.dirty += g.guests.length;
        if (this.bar && this.again(g)) return;
        Object.assign(g, { state: 'pay', t: 0, table: null, given: this.practice ? (Math.floor(g.bill / 1000) + 1) * 1000 : think.given(g.bill, g.kind, this.rng) });
      }
    } else if (g.state === 'pay') {
      const line = this.paying();
      const at = this.waitAt('till', line.slice(0, line.indexOf(g)));
      const there = g.guests.map((x, i) => this.walk(x, this.beside(at, i).x, this.beside(at, i).z, dt)).every(Boolean);
      if (there) {
        g.t += dt;
        for (const x of g.guests) x.heading = at.dir > 0 ? Math.PI : 0;
      }
    } else if (g.state === 'leave') {
      const shut = this.door().mad > 0;
      const gone = g.guests.map((y) => this.exit(y, dt, g.log.flew ? 5 : g.log.angry ? 4 : 2.6)).every(Boolean);
      if (gone || (!shut && (g.t += dt) > 16)) this.groups = this.groups.filter((x) => x !== g);
    }
  }

  /** They have finished. Does it stay at that? */
  private again(g: Group) {
    g.rounds++;
    if (this.night === 'geburtstag') return false;
    for (const x of g.guests) x.drunk = Math.max(0, Math.min(3.4, (x.drunk ?? 0) + (this.menu.dishes[x.order.dish]!.alk ?? -1)));
    const most = Math.max(...g.guests.map(drunkOf));
    if (!most || most > 2 || g.kind === 'paar' || g.kind === 'eilig' || g.rounds >= ROUNDS.most || this.time > SHIFT - 30 || this.rng() > ROUNDS.again) return false;
    for (const x of g.guests) Object.assign(x, think.order(this.menu, this.rng, this.feast), { got: null, plate: [] });
    Object.assign(g, { state: 'order', t: 0, mood: Math.min(1, g.mood + 0.1) });
    this.say('prost', g.guests[0]!, { text: CHEERS[Math.floor(this.rng() * CHEERS.length)]! });
    return true;
  }

  // ---- Special evenings

  /** Where there is the most room to dance. */
  private stage() {
    const { w, floor } = this.ground;
    const far = (i: number) => Math.min(...[...this.tables, this.desk(), this.door()].map((s) => Math.hypot(s.x - (i % w), s.z - Math.floor(i / w))));
    const best = [...floor].flatMap((f, i) => (f === 2 ? [i] : [])).reduce((a, b) => (far(b) > far(a) ? b : a));
    return { x: best % w, z: Math.floor(best / w) };
  }
  private special(dt: number) {
    if (this.fuse && !this.fuse.mad && (this.power -= dt) < 0) {
      this.fuse.mad = 1e9;
      this.fuse.work = 0;
      this.say('dark', this.fuse, { text: 'Klack!' });
    }
    if (this.night === 'hochzeit') this.wedding(dt);
    if (this.match) this.derby(this.match, dt);
    if (this.clerk) this.inspect(this.clerk, dt);
    if (this.party) this.birthday(this.party, dt);
  }
  private birthday(y: Party, dt: number) {
    y.kids.forEach((k, i) => this.romp(y, k, i, dt));
    if ((y.whim -= dt) < 0) y.whim = this.whim() ? PARTY.whim[0]! + this.rng() * PARTY.whim[1]! : 2;
    if (!y.cake && !y.end && this.time > PARTY.cake) {
      // As far away as possible. Of course.
      const f = this.field(y.x, y.z);
      const i = f.reduce((a, l, n) => (l < 9999 && l > f[a]! ? n : a), y.z * this.ground.w + y.x);
      y.cake = { x: i % this.ground.w, z: Math.floor(i / this.ground.w), by: null, t: 0 };
      this.say('cake', y.cake, { text: 'Die Torte ist da!' });
    }
    if (!y.cake) return;
    y.cake.t += dt;
    if (y.cake.by) Object.assign(y.cake, { x: y.cake.by.x, z: y.cake.by.z });
  }
  /** A child runs somewhere, stops, and runs somewhere else. Whoever stands still is no fun. */
  private romp(y: Party, k: Kid, i: number, dt: number) {
    if (y.end) {
      // Peace at last: they stand around the cake, or around what is left of it.
      const a = (i / y.kids.length) * 2 * Math.PI + 0.6;
      const at = { x: y.x + Math.cos(a) * 0.75, z: y.z + Math.sin(a) * 0.75 };
      if (this.walk(k, ...(this.floorAt(at.x, at.z) === 2 ? [at.x, at.z] as const : [y.x, y.z] as const), dt, PARTY.speed)) k.heading = a + Math.PI;
      return;
    }
    k.moving = false;
    if ((k.rest -= dt) > 0) return;
    const [hx, hz] = [Math.cos(k.heading), Math.sin(k.heading)];
    for (const p of this.players) {
      const [dx, dz] = [p.x - k.x, p.z - k.z];
      const l = Math.hypot(dx, dz);
      if (p.down > 0 || l > 0.85) continue;
      if (Math.hypot(p.vx, p.vz) < PARTY.run) {
        if (dx * hx + dz * hz <= 0) continue;
        k.to = this.spot(2);
        k.rest = 0.5;
        return;
      }
      // Nobody is knocked over from behind: only whoever runs into a child goes down.
      if (l > PARTY.near || p.vx * dx + p.vz * dz > 0) continue;
      this.fall(p, 0.8, k);
      this.say('oops', k, { text: ['Fang mich doch!', 'Hihihi!', 'Du bist!', 'Hoppla!'][Math.floor(this.rng() * 4)]! });
      k.to = this.spot(2);
      k.rest = 3;
      return;
    }
    if (this.walk(k, k.to.x, k.to.z, dt, PARTY.speed)) {
      k.to = this.spot(2);
      k.rest = 0.8 + this.rng() * 2.2;
    }
  }
  /** One of the children wants something else after all, unless its plate is ready. */
  private whim() {
    const made = [...this.stations, ...this.players].flatMap((x) => (isPlate(x.item) && x.item.on.length ? [x.item.on] : []));
    const all = this.tickets.filter((k) => k.group.kind === 'kind' && k.group.state === 'wait' && k.t > 4 && (k.group.guests[k.guest]!.whims ?? 0) < PARTY.most && !made.some((on) => !wrong(on, k.parts)));
    const k = all[Math.floor(this.rng() * all.length)];
    if (!k) return false;
    const x = k.group.guests[k.guest]!;
    let o = think.order(this.menu, this.rng, null, true);
    for (let i = 0; i < 20 && !wrong(partsOf(this.menu, o.order), partsOf(this.menu, x.order)); i++) o = think.order(this.menu, this.rng, null, true);
    Object.assign(x, o, { whims: (x.whims ?? 0) + 1 });
    Object.assign(k, { order: o.order, parts: partsOf(this.menu, o.order), fresh: this.time });
    // They know very well whose fault it is.
    k.group.mood = Math.min(1, k.group.mood + 0.12);
    this.say('whim', x, { text: `Nee, doch lieber ${this.menu.dishes[o.order.dish]!.name}!` });
    return true;
  }
  carries = (p: Player) => this.party?.cake?.by === p;
  private cakeAt(p: Player): Act | null {
    const y = this.party;
    const c = y?.cake;
    if (!c || this.floorAt(p.x, p.z) !== 2) return null;
    if (c.by === p) return Math.hypot(p.x - y.x, p.z - y.z) < PARTY.goal ? { label: 'Torte hinstellen', at: null, tap: () => this.present(p) } : { label: 'Abstellen', at: null, tap: () => this.unload(p) };
    if (c.by || p.item || p.lead || Math.hypot(p.x - c.x, p.z - c.z) > PARTY.reach) return null;
    return { label: 'Torte nehmen', at: null, tap: () => {
      c.by = p;
      this.say('take', c);
    } };
  }
  private unload(p: Player) {
    const c = this.party!.cake!;
    c.by = null;
    // In the kitchen only cooks would find it again.
    Object.assign(c, this.floorAt(p.x, p.z) === 2 ? { x: p.x, z: p.z } : this.spot(2));
    this.say('put', c);
  }
  private present(p: Player) {
    const y = this.party!;
    y.cake = null;
    y.end = 'heil';
    p.stats.cakes++;
    this.money += PARTY.money;
    for (const g of this.groups) if (g.state !== 'leave') g.mood = Math.min(1, g.mood + 0.3);
    this.say('hurra', y, { text: 'Hoch soll er leben! +20 €' });
  }
  private flop() {
    const y = this.party!;
    // They meet where it lies, if children get there.
    if (this.floorAt(y.cake!.x, y.cake!.z) === 2) Object.assign(y, { x: Math.round(y.cake!.x), z: Math.round(y.cake!.z) });
    Object.assign(y, { cake: null, end: 'platt' });
    this.say('flop', y, { text: 'Egal! Schmeckt auch vom Boden!' });
  }
  private wedding(dt: number) {
    const d = this.dance;
    const pair = this.groups.find((g) => g.kind === 'paar');
    if (d) {
      const there = d.guests.map((x, i) => (d.t > 0 ? true : this.walk(x, d.x + (i ? 0.3 : -0.3), d.z, dt))).every(Boolean);
      if (there) {
        d.t += dt;
        d.guests.forEach((x, i) => {
          const a = d.t * 1.5 + i * Math.PI;
          Object.assign(x, { x: d.x + Math.cos(a) * 0.3, z: d.z + Math.sin(a) * 0.3, heading: a + Math.PI, moving: false });
        });
      }
    }
    // Once at the table, and then again and again.
    const by = !this.bouquet && this.time < SHIFT - 5 && (pair?.state === 'eat' && pair.t > 5 && !this.tossed ? pair.guests[0]! : d && d.t > (this.tossed || 1) * 26 - 14 ? d.guests[0]! : null);
    if (by) {
      this.tossed++;
      const near = this.players.filter((p) => this.floorAt(p.x, p.z) === 2);
      const p = near[Math.floor(this.rng() * near.length)];
      let to = this.spot(2);
      // Far enough to have to run, near enough to get there.
      for (let i = 0; p && i < 30 && Math.abs(Math.hypot(to.x - p.x, to.z - p.z) - 3) > 1.5; i++) to = this.spot(2);
      this.bouquet = { x: by.x, z: by.z, tx: to.x, tz: to.z, t: 0 };
      this.say('throw', by, { text: 'Achtung, der Strauß!' });
    }
    const b = this.bouquet;
    if (!b || (b.t += dt / THROW.long) < 1) return;
    this.bouquet = null;
    const at = { x: b.tx, z: b.tz };
    const p = this.players.filter((x) => !x.item && x.down <= 0 && Math.hypot(x.x - b.tx, x.z - b.tz) < THROW.near)[0];
    if (!p) return this.say('missed', at, { text: 'Tante Gisela hat ihn!' });
    p.stats.caught++;
    this.money += 1000;
    for (const g of this.groups) if (g.state !== 'leave') g.mood = Math.min(1, g.mood + 0.25);
    this.say('bouquet', p, { text: 'Gefangen! 10 € vom Brautvater' });
  }
  private derby(m: NonNullable<Shift['match']>, dt: number) {
    m.cheer = Math.max(0, m.cheer - dt);
    if (m.kick === null) {
      if ((m.next -= dt) > 0 || this.time > SHIFT) return;
      // Most often those who are here.
      const here = (['rot', 'blau'] as const).filter((k) => this.groups.some((g) => g.kind === k && g.table));
      m.side = here.length === 1 ? here[0]! : this.rng() < 0.5 ? 'rot' : 'blau';
      m.kick = 0;
      return this.say('whistle', this.desk(), { text: `Elfmeter für ${m.side === 'rot' ? 'Rot' : 'Blau'}!` });
    }
    if ((m.kick += dt) < KICK.warn) return;
    m.kick = null;
    m.next = 27 + this.rng() * 12;
    if (this.rng() < 0.25) return this.say('wide', this.desk(), { text: 'Daneben! Drüber! Vorbei!' });
    m[m.side]++;
    m.cheer = KICK.cheer;
    this.say('goal', this.desk(), { text: 'TOOOOR!' });
    for (const g of this.groups) {
      if (g.state === 'leave' || (g.kind !== 'rot' && g.kind !== 'blau')) continue;
      g.mood = g.kind === m.side ? Math.min(1, g.mood + 0.3) : Math.max(0.05, g.mood - 0.07);
      if (g.kind === m.side && g.table) for (const p of this.players) if (Math.hypot(p.x - g.table.x, p.z - g.table.z) < KICK.near) this.fall(p, 0.9, g.table);
    }
  }
  private inspect(c: NonNullable<Shift['clerk']>, dt: number) {
    const way = this.way(c, c.to.x, c.to.z, false);
    c.moving = way.left > 0.1;
    if (c.moving) {
      const s = Math.min(1.5 * dt, Math.hypot(c.to.x - c.x, c.to.z - c.z));
      c.x += way.x * s;
      c.z += way.z * s;
      c.heading = Math.atan2(way.z, way.x);
    } else if (this.rng() < dt / 2.5) c.to = this.spot();
    if (c.check && this.players.some((p) => p.dash > 0)) c.ran = true;
    if (this.time > SHIFT && !c.check) return;
    if ((c.left -= dt) > 0) return;
    if (!c.check) {
      const list = CHECK_IDS.filter((x) => x !== this.lastCheck);
      c.check = this.lastCheck = list[Math.floor(this.rng() * list.length)]!;
      c.left = EXAM.long;
      c.ran = false;
      return this.say('exam', c, { text: `Ich prüfe: ${CHECKS[c.check].says}!` });
    }
    const ok = CHECKS[c.check].ok(this);
    c.check = null;
    c.left = EXAM.gap;
    c.all++;
    if (ok) c.good++;
    this.money = Math.max(0, this.money + (ok ? EXAM.money : -EXAM.money));
    this.say(ok ? 'stamp' : 'fine', c, { text: ok ? 'In Ordnung. Leider. +5 €' : 'Das kostet! −5 €' });
  }
  private lastCheck: CheckId | null = null;
  dark = () => !!this.fuse && this.fuse.mad > 0;
  /** How it stands: spoilt is final, but `most` is only reached at the end, and only by those who did some work. */
  aim() {
    if (!this.goal) return null;
    const g = GOALS[this.goal];
    const now = g.count(this);
    const of = (g.most ?? g.least!)(this.size);
    return { id: this.goal, now, of, state: g.most !== undefined ? (now > of ? 'lost' : !this.over ? 'open' : this.stars() ? 'won' : 'lost') : now >= of ? 'won' : this.over ? 'lost' : 'open' } as const;
  }

  // ---- Mishaps

  private mishap(dt: number) {
    this.trouble -= dt;
    if (this.place.mishap === 'spit') {
      for (const s of this.stations) if (s.kind === 'spit' && s.mad > 0) {
        const before = Math.floor(s.mad / 0.8);
        s.mad -= dt;
        if (s.mad <= 0) s.work = 0;
        else if (Math.floor(s.mad / 0.8) !== before) {
          const cooks = this.players.filter((p) => this.inKitchen(p));
          const p = cooks[Math.floor(this.rng() * cooks.length)];
          const [tx, tz] = p && this.rng() < 0.6 ? [p.x, p.z] : [s.x + (this.rng() - 0.5) * 7, s.z + (s.z > 4 ? -1 : 1) * (1 + this.rng() * 5)];
          this.meat.push({ x: s.x, z: s.z, tx, tz, t: 0 });
          this.say('meat', s, { to: { x: tx, z: tz } });
        }
      }
      if (this.trouble < 0) {
        const all = this.stations.filter((s) => s.kind === 'spit');
        const s = all[Math.floor(this.rng() * all.length)]!;
        s.mad = 13;
        s.work = 0;
        this.trouble = (48 + this.rng() * 18) * (this.night ? 1.6 : 1);
        this.say('mad', s);
      }
    }
    for (const m of this.meat) {
      m.t += dt / 0.75;
      if (m.t < 1) continue;
      this.say('splat', { x: m.tx, z: m.tz });
      // Whoever holds on to the spit is too close to be hit.
      for (const p of this.players) if (p.busy !== 'hold' && Math.hypot(p.x - m.tx, p.z - m.tz) < 0.55) this.fall(p, 1.1, m);
    }
    this.meat = this.meat.filter((m) => m.t < 1);
    for (const c of this.ceiling) {
      c.t -= dt;
      if (c.t > 0) continue;
      this.say('splat', c);
      for (const p of this.players) if (Math.hypot(p.x - c.x, p.z - c.z) < 0.85) this.fall(p, 1.6);
    }
    this.ceiling = this.ceiling.filter((c) => c.t > 0);
    if (this.place.mishap === 'bull') {
      const gate = this.ground.gate!;
      if (!this.bull && this.trouble < 0) {
        this.bull = { x: gate.x, z: gate.z, dir: 1, t: 0, run: false };
        this.say('warn', gate);
      }
      const b = this.bull;
      if (b) {
        b.t += dt;
        if (!b.run && b.t > 2.8) {
          b.run = true;
          this.say('bull', b);
        }
        if (b.run) {
          b.x += b.dir * 7.5 * dt;
          if (b.dir > 0 && this.floorAt(b.x + 0.7, b.z) !== 2 && b.x > gate.x + 1.5) {
            b.dir = -1;
            this.say('smash', b);
          }
          for (const p of this.players) if (Math.hypot(p.x - b.x, p.z - b.z) < 0.85) this.fall(p, 1.7, { x: b.x - b.dir * 0.3, z: b.z });
          if (b.dir < 0 && b.x < gate.x) {
            this.bull = null;
            this.trouble = (40 + this.rng() * 20) * (this.night ? 1.6 : 1);
          }
        }
      }
    }
  }

  /** The mountain coughs, and the entrance is gone. */
  private avalanche(dt: number) {
    if (this.place.mishap !== 'snow') return;
    const door = this.door();
    if (door.mad > 0 && (door.mad -= dt) <= 0) {
      door.mad = door.work = 0;
      this.say('dug', door, { text: 'Geschmolzen!' });
    }
    if (this.rumble === null) {
      // Not when the last ones want to go home.
      if (this.trouble > 0 || door.mad > 0 || this.time > SHIFT - 20) return;
      this.rumble = 0;
      return this.say('warn', { x: door.x + 2.5, z: door.z + 1 }, { text: 'Lawine! Weg vom Eingang!' });
    }
    if ((this.rumble += dt) < SNOW.warn) return;
    this.rumble = null;
    this.trouble = (48 + this.rng() * 18) * (this.night ? 1.6 : 1);
    door.mad = SNOW.melt;
    door.work = 0;
    // Somebody had almost made it.
    this.frozen = this.few() ? 1 : 2;
    this.say('snow', door);
    for (const p of this.players) if (Math.hypot(p.x - door.x, p.z - door.z) < SNOW.near) this.fall(p, 1.5, door);
  }
  private itch(text: string) {
    this.tickle = 0;
    this.say('warn', { x: this.hearth!.x, z: this.hearth!.z + 1 }, { text });
  }
  /** A fire that wants to be fed. The dragon has a will of his own on top. */
  private burn(dt: number) {
    const s = this.hearth;
    if (!s) return;
    const was = this.ember;
    this.ember = Math.max(0, was - dt / (EMBER.last[s.kind as 'dragon'] * (this.few() ? 1.5 : 1)));
    if (was >= EMBER.low && this.ember < EMBER.low) this.say('cold', s, { text: s.kind === 'dragon' ? 'Grummel …' : 'Der Ofen geht aus!' });
    if (s.kind !== 'dragon') return;
    if (this.tickle === null) {
      if (this.trouble > 0) return;
      this.trouble = (44 + this.rng() * 18) * (this.night ? 1.6 : 1);
      const lies = this.stations.filter((x) => (x.kind === 'counter' || x.kind === 'board') && x.item && !isPlate(x.item) && x.item.k !== 'dreck' && x.toss === null);
      if (this.ember > 0.4 || !lies.length) return this.itch('Haaa … haaaa …');
      const from = lies[Math.floor(this.rng() * lies.length)]!;
      from.item = null;
      from.work = from.caught = 0;
      this.ember = Math.min(1, this.ember + EMBER.food);
      return this.say('snatch', from, { text: 'Schmatz! Geklaut!', to: { x: s.x, z: s.z } });
    }
    if ((this.tickle += dt) < SNEEZE.warn) return;
    this.tickle = null;
    this.ember = Math.min(this.ember, SNEEZE.full);
    this.say('sneeze', s, { text: 'HATSCHI!' });
    for (const p of this.players) if (SNEEZE.spots.some((c) => Math.hypot(p.x - s.x, p.z - s.z - c.z) < c.r)) this.fall(p, 1.4, s);
    const pans = this.stations.filter((x) => x.kind === 'heat' && x.item && !x.fire);
    const pan = pans[Math.floor(this.rng() * pans.length)];
    if (!pan) return;
    pan.fire = true;
    pan.work = 0;
    this.say('fire', pan);
  }
  /** How quickly things get done with that fire. */
  warmth = () => (!this.hearth || this.ember >= EMBER.low ? 1 : this.ember > 0 ? 0.55 : 0.12);

  /** Plates ride past the guests, and whoever sees theirs takes it. */
  private ride(dt: number) {
    // Without power it stands still.
    if (!this.belt.length || this.dark()) return;
    const motor = this.stations.find((s) => s.kind === 'motor')!;
    if (this.trouble < 0) {
      motor.mad = 14;
      motor.work = 0;
      this.trouble = (50 + this.rng() * 18) * (this.night ? 1.6 : 1);
      this.say('mad', motor);
    }
    const mad = motor.mad > 0;
    if (mad) motor.mad = Math.max(0, motor.mad - dt);
    this.along += dt / (mad ? BELT.mad : BELT.calm);
    if (this.along >= 1) {
      this.along %= 1;
      const items = this.belt.map((s) => s.item);
      this.belt.forEach((s, i) => (s.item = items.at(i - 1)!));
      // Too quick for the corners.
      if (mad) for (const [i, s] of this.belt.entries()) if (s.item && this.belt.at(i - 1)!.to !== s.to && this.rng() < 0.3) {
        this.drop(s.item, s);
        s.item = null;
      }
    }
    if (mad || this.along < 0.35) return;
    for (const g of this.groups) if (g.state === 'wait' && g.table && g.guests.every((x) => !x.moving)) for (const s of this.belt) {
      const i = s.item;
      if (!i || Math.abs(s.x - g.table.x) > 1 || Math.abs(s.z - g.table.z) > 1) continue;
      // What they ordered; also when it was typed in a little wrong.
      const mine = g.guests.some((x, n) => {
        if (x.got) return false;
        const bad = wrong(i.on, partsOf(this.menu, x.order));
        return !bad || (bad === 1 && !wrong(i.on, this.ticketOf(g, n)?.parts ?? []));
      });
      if (!mine) continue;
      s.item = null;
      this.serve(null, g, i);
      this.say('grab', s);
      if ((g.state as Mood) !== 'wait') break;
    }
  }
  /** The truck never stops, but it bends. */
  private steer(dt: number) {
    if (this.place.mishap !== 'curve') return;
    if (!this.bend && this.trouble < 0) {
      const b = BENDS[Math.floor(this.rng() * BENDS.length)]!;
      this.bend = { dx: b.dx, dz: b.dz, t: 0 };
      this.say('warn', { x: this.ground.w / 2, z: this.ground.d / 2 }, { text: b.says });
    }
    const b = this.bend;
    if (!b) return;
    const was = b.t;
    b.t += dt;
    if (was < BEND.warn && b.t >= BEND.warn) this.say('curve', this.desk());
    if (b.t > BEND.warn) {
      const k = BEND.push * dt * (this.own.has('matten') ? 0.5 : 1);
      for (const p of this.players) [p.x, p.z] = [p.x + b.dx * k, p.z + b.dz * k];
    }
    if (!this.own.has('matten')) for (const at of BEND.slides) if (was < at && b.t >= at) this.slide(b.dx, b.dz);
    if (b.t > BEND.end) {
      this.bend = null;
      this.trouble = (26 + this.rng() * 14) * (this.night ? 1.6 : 1);
    }
  }
  /** Everything loose goes one square that way: onto what is next to it, into somebody's hands, or down. */
  private slide(dx: number, dz: number) {
    const list = this.stations.filter((s) => s.item && LOOSE.includes(s.kind)).sort((a, b) => (b.x - a.x) * dx + (b.z - a.z) * dz);
    for (const s of list) {
      const i = s.item!;
      const [x, z] = [s.x + dx, s.z + dz];
      const to = this.stations.find((o) => o.x === x && o.z === z);
      if (to) {
        if (to.item || !LOOSE.includes(to.kind) || (to.kind === 'hatch' && !(isPlate(i) && i.on.length))) continue;
        to.item = i;
      } else {
        if (!this.floorAt(x, z)) continue;
        const by = this.players.find((p) => !p.item && !this.carries(p) && !p.lead && !p.mode && p.down <= 0 && Math.hypot(p.x - x, p.z - z) < 0.95);
        if (by) {
          by.item = i;
          by.stats.caught++;
          this.say('catch', by, { text: 'Gefangen!' });
        } else this.drop(i, { x, z });
      }
      s.item = null;
      s.work = s.caught = 0;
      s.toss = null;
    }
  }
  private washing(dt: number) {
    if (this.dark()) return;
    for (const s of this.stations) if (s.kind === 'washer') {
      if (!this.dirty) s.work = 0;
      else if ((s.work += dt / 5) >= 1) {
        s.work = 0;
        this.dirty--;
        // She is hungry, too. But she leaves enough to go on.
        if (this.dishes - this.eaten > 9 && this.rng() < 0.1) {
          this.eaten++;
          this.say('burp', s, { text: `Rülps! Ein ${this.bar ? 'Glas' : 'Teller'} weniger.` });
        } else {
          this.clean++;
          this.say('washed', s);
        }
      }
    }
  }

  private heat(dt: number) {
    for (const s of this.stations) {
      if (s.toss !== null) {
        s.toss += dt;
        if (s.toss > TOSS.late) {
          s.toss = null;
          s.caught = 0;
          s.item = null;
          const by = this.players.filter((p) => this.has(p, 'prep')).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
          if (by) by.stats.missed++;
          // It comes down where somebody works.
          this.ceiling.push({ x: by?.x ?? s.x, z: by?.z ?? s.z, t: 5 + this.rng() * 7 });
          this.say('stick', s);
        }
      }
      if (s.kind !== 'heat' || !s.item || s.fire) continue;
      const h = HEAT[s.heat!];
      const before = s.item.heat;
      s.item.heat += dt * (this.dark() && s.heat !== 'oven' && !this.hearth ? POWER.slow : 1) * this.warmth() * (before >= h.done ? (this.few() ? 0.6 : 1) * (this.own.has('uhr') ? 0.6 : 1) : 1);
      if (this.practice) s.item.heat = Math.min(s.item.heat, h.black - 0.1);
      const past = (t: number) => before < t && s.item!.heat >= t;
      if (past(h.done)) this.say('done', s);
      if (past(h.black)) {
        this.say('burnt', s);
        this.tally.burnt++;
        for (const p of this.players) if (this.has(p, 'cook')) p.stats.burnt++;
      }
      if (past(h.black + (this.place.mishap === 'bull' ? 3 : 6))) {
        s.fire = true;
        s.work = 0;
        this.say('fire', s);
      }
    }
  }

  // ---- One step

  private move(p: Player, i: Input, dt: number) {
    p.busy = null;
    p.punch += dt;
    p.dash = Math.max(0, p.dash - dt);
    p.tired = Math.max(0, p.tired - dt);
    if (p.down > 0) {
      p.down -= dt;
      p.vx *= 1 - 5 * dt;
      p.vz *= 1 - 5 * dt;
    } else {
      const still = !!p.mode;
      const l = Math.hypot(i.x, i.z);
      const { main, second } = this.acts(p);
      if (!still) {
        if (i.mainTap) main?.tap?.();
        if (second?.tap && i.secondTap) second.tap();
        else if (second?.hold && i.second) {
          p.busy = second.busy ?? null;
          second.hold(dt);
        } else if (!second && i.secondTap && p.tired <= 0 && !this.carries(p)) {
          p.dash = 0.22;
          p.tired = 0.75;
          this.say('dash', p);
        }
        if (second?.busy === 'toss' && second.at?.toss !== null) p.busy = 'toss';
      }
      const speed = still || p.busy ? 0 : SPEED * (this.own.has('schuhe') ? 1.15 : 1) * (p.dash > 0 ? 2.3 : 1) * (p.item?.k === 'dreck' ? 0.92 : 1) * (this.carries(p) ? PARTY.carry : 1);
      const k = Math.min(1, 14 * dt);
      p.vx += (i.x * speed - p.vx) * k;
      p.vz += (i.z * speed - p.vz) * k;
      if (l > 0.15 && !still) {
        const want = Math.atan2(i.z, i.x);
        p.heading += Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)) * Math.min(1, 16 * dt);
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.stats.steps += Math.hypot(p.vx, p.vz) * dt;
  }
  private walls(p: Player) {
    for (let n = 0; n < 2; n++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const [cx, cz] = [Math.round(p.x) + a, Math.round(p.z) + b];
      if (this.mayStand(p, cx, cz)) continue;
      const [dx, dz] = [p.x - cx, p.z - cz];
      const [ox, oz] = [Math.max(0, Math.abs(dx) - 0.5), Math.max(0, Math.abs(dz) - 0.5)];
      const l = Math.hypot(ox, oz);
      if (l >= R) continue;
      if (l > 1e-6) {
        p.x += (Math.sign(dx) * ox * (R - l)) / l;
        p.z += (Math.sign(dz) * oz * (R - l)) / l;
      } else if (Math.abs(dx) > Math.abs(dz)) p.x = cx + (Math.sign(dx) || 1) * (0.5 + R);
      else p.z = cz + (Math.sign(dz) || 1) * (0.5 + R);
    }
  }

  step(dt: number, inputs: Input[]) {
    if (this.over) return;
    this.time += dt;
    this.players.forEach((p, i) => this.move(p, inputs[i] ?? REST, dt));
    for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) {
      const [a, b] = [this.players[i]!, this.players[j]!];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const l = Math.hypot(dx, dz) || 0.01;
      if (l >= 0.56) continue;
      const k = (0.56 - l) / 2 / l;
      a.x -= dx * k; a.z -= dz * k;
      b.x += dx * k; b.z += dz * k;
    }
    for (const p of this.players) this.walls(p);
    this.heat(dt);
    this.mishap(dt);
    this.ride(dt);
    this.steer(dt);
    this.avalanche(dt);
    this.burn(dt);
    this.pub(dt);
    this.washing(dt);
    this.special(dt);
    for (const g of [...this.groups]) this.host(g, dt);
    if (this.practice) {
      // One after the other; a few at once only if many want to practise.
      const inside = this.groups.filter((g) => g.state !== 'leave').length;
      const most = Math.max(1, Math.min(3, Math.ceil(this.players.filter((p) => !p.bot).length / 2)));
      if (inside < most && !this.queue().length && (this.next -= dt) < 0) {
        this.pupil();
        this.next = 3;
      }
      return;
    }
    for (const t of this.tickets) t.t += dt;
    if (!this.rush && this.time > SHIFT - RUSH) {
      this.rush = true;
      this.next = Math.min(this.next, 1);
      this.say('rush', this.door(), { text: this.night ? NIGHTS[this.night].rush : this.place.rush.says });
    }
    if (this.time < SHIFT) {
      this.next -= dt;
      if (this.next < 0) {
        const shut = this.door().mad > 0;
        // Nobody joins a queue that reaches the street.
        const size = !shut && this.queue().length < 4 ? this.arrive() : 1;
        // After many at once it takes longer until somebody else comes.
        this.next = this.pace() * (0.45 + size * 0.42) * (0.8 + this.rng() * 0.4);
        // Those who stood in the snow come in one after the other.
        if (shut) this.frozen = Math.min(3, this.frozen + 1);
        else if (this.frozen > 0 && --this.frozen) this.next = 1.4;
      }
    } else if (!this.closing) {
      this.closing = true;
      this.say('last', this.door(), { text: this.bar ? 'Letzte Runde! Nur noch die letzten Gäste.' : 'Küche zu! Nur noch die letzten Gäste.' });
    }
    if (this.closing && (!this.groups.length || this.time > SHIFT + OVERTIME)) {
      for (const g of this.groups) if (g.state !== 'leave') {
        g.mood = g.state === 'pay' || g.state === 'eat' ? g.mood * 0.5 : 0;
        this.past.push(g);
      }
      this.over = true;
      if (this.aim()?.state === 'won') this.money += PRIZE;
      this.say('close', this.door());
    }
  }

  /** How happy the guests were, 0 to 1. Critics count more. */
  rating() {
    let [sum, all] = [0, 0];
    for (const g of this.past) {
      const w = GUESTS[g.kind].weight;
      sum += w * g.mood;
      all += w;
    }
    if (this.clerk?.all) {
      sum += EXAM.weight * (this.clerk.good / this.clerk.all);
      all += EXAM.weight;
    }
    if (this.party?.end === 'heil') {
      sum += PARTY.weight;
      all += PARTY.weight;
    }
    return all ? sum / all : 0;
  }
  stars() {
    const r = this.rating();
    return r >= 0.78 ? 3 : r >= 0.55 ? 2 : r >= 0.3 ? 1 : 0;
  }
}
