import { looks, shuffle, type Look } from './looks.ts';
import { D, EXITS, keepOut, PLACES, route, SHOP, W, WCS, type Spot } from './museum.ts';
import { blank, likeness, MOTIFS, type Sheet } from './paintings.ts';

// All the rules. No DOM, no clock, and with the same dice always the same round.

export const DT = 1 / 30;
export const ROUND = 300;
export const CROWD = 40;
export const ARRESTS = 3;
export const LOCKED = 12;
export const PANIC = 9;
/** After a false alarm a guard has to wait. */
export const DOUBT = 15;
export const FLICKER = 2.5;
export const FLICKER_WAIT = 14;
const WALK = 1.9;
const RUN = 3.4;
const GUARD = 2.8;
const GHOST = 4;
const HOLD = { photo: 0.8, swap: 2.2, poster: 1, arrest: 0.7 };
export type Holding = keyof typeof HOLD;
const OUTSIDE = 3;

export interface Who { id: number; name: string; color: number }
export interface Input { x: number; z: number; main: boolean; second: boolean; mainTap: boolean; secondTap: boolean }
export const REST: Input = { x: 0, z: 0, main: false, second: false, mainTap: false, secondTap: false };
export type Happening = 'flash' | 'swap' | 'out' | 'caught' | 'innocent' | 'forgery' | 'genuine' | 'flicker' | 'door' | 'poster' | 'whisper' | 'over';
export interface Event { kind: Happening; x: number; z: number; text?: string; who?: number }

interface Plan { what: 'look' | 'shop' | 'wc' | 'exit' | 'roam'; way: Spot[]; stay: number; place?: number; close?: boolean; began?: boolean; flash?: number }
export interface Guest {
  n: number;
  look: Look;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Where they look; 0 is to the right, a quarter turn is to the sofa. */
  heading: number;
  pace: number;
  /** Seen, in a WC, or outside. */
  at: 'hall' | 'wc' | 'outside' | 'cell';
  /** How long still, for those who are not seen. */
  away: number;
  /** A poster from the shop under the arm. */
  poster: boolean;
  /** 0 to 1, close to a painting. */
  lean: number;
  plan: Plan | null;
  /** Where they were `stuck` seconds ago, to notice if they get nowhere. */
  mark: Spot;
  stuck: number;
}
export interface Thief {
  who: Who;
  guest: Guest;
  /** Nobody has touched the stick yet, or the phone is away: the figure behaves like any guest. */
  auto: boolean;
  photo: number | null;
  sheet: Sheet;
  /** Counts the sheets, so that a phone knows a new one. */
  page: number;
  fake: { place: number; sheet: Sheet; like: number } | null;
  /** The original under the jacket. */
  loot: number | null;
  caught: boolean;
  hold: Hold | null;
  ran: number;
  delivered: number;
}
export interface Guard { who: Who; x: number; z: number; vx: number; vz: number; heading: number; hold: Hold | null; wait: number; target: Guest | null; arrests: number; wrong: number; finds: number; doubts: number }
export interface Ghost { who: Who; x: number; z: number; wait: number; flickers: number }
interface Hold { what: Holding; t: number; place?: number; guest?: Guest }
export interface Place { motif: number; fake: { sheet: Sheet; like: number; by: Who } | null; found: boolean }
export interface Forgery { motif: number; sheet: Sheet; like: number; by: Who }
export interface Offer { main: string; second: string; hold: boolean }
export interface Ending { winner: 'thieves' | 'guards'; why: string }

const near = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** The painting somebody stands in front of. */
export function placeAt(a: Spot, deep = 2, wide = 1.5): number {
  return PLACES.findIndex((p) => Math.abs(a.x - p.x) < wide && a.z > p.z && a.z - p.z < deep);
}
export const guardsFor = (n: number) => (n >= 6 ? 2 : 1);
export const goalFor = (thieves: number) => Math.min(6, thieves + 1);
/** Whoever has guarded least is next; the dice decide between equals. */
export function drawGuards(ids: number[], times: Map<number, number>, rnd: () => number) {
  return shuffle([...ids], rnd).sort((a, b) => (times.get(a) ?? 0) - (times.get(b) ?? 0)).slice(0, guardsFor(ids.length));
}
export function cleanStick(d: unknown) {
  const { x, z } = (d ?? {}) as { x?: unknown; z?: unknown };
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const l = Math.max(1, Math.hypot(x as number, z as number));
  return { x: (x as number) / l, z: (z as number) / l };
}

const HUH = ['Hä?', 'Hm …', 'Kunst?', 'Komisch!', 'Ist das nass?', 'Aha …'];

export class Museum {
  readonly places: Place[];
  readonly guests: Guest[] = [];
  readonly thieves: Thief[] = [];
  readonly guards: Guard[] = [];
  readonly ghosts: Ghost[] = [];
  /** Everything that ever hung, for the end. */
  readonly forgeries: Forgery[] = [];
  readonly events: Event[] = [];
  readonly goal: number;
  out = 0;
  time = ROUND;
  strikes = 0;
  panic = 0;
  locked = 0;
  dark = 0;
  ending: Ending | null = null;
  /** People only look at their phones yet. */
  waiting = true;
  private rnd: () => number;

  constructor(people: Who[], guards: number[], rnd: () => number = Math.random) {
    this.rnd = rnd;
    this.places = shuffle(MOTIFS.map((_, i) => i), rnd).map((motif) => ({ motif, fake: null, found: false }));
    const crowd = looks(CROWD + people.length, rnd);
    const thieves = people.filter((p) => !guards.includes(p.id));
    for (let n = 0; n < CROWD + thieves.length; n++) {
      const g: Guest = { n, look: crowd[n]!, x: 0, z: 0, vx: 0, vz: 0, heading: rnd() * 6, pace: WALK * (0.9 + rnd() * 0.15), at: 'hall', away: 0, poster: rnd() < 0.2, lean: 0, plan: null, mark: { x: 99, z: 99 }, stuck: 0 };
      do Object.assign(g, { x: (rnd() - 0.5) * (W - 2), z: (rnd() - 0.5) * (D - 2) });
      while ((({ x, z }) => (keepOut(g), g.x !== x || g.z !== z))({ x: g.x, z: g.z }));
      this.guests.push(g);
    }
    // The dice have made the order already; nobody can tell by it.
    thieves.forEach((who, i) => this.thieves.push({ who, guest: this.guests[CROWD + i]!, auto: true, photo: null, sheet: blank(), page: 0, fake: null, loot: null, caught: false, hold: null, ran: 0, delivered: 0 }));
    people.filter((p) => guards.includes(p.id)).forEach((who, i) => this.guards.push({ who, x: i ? 1.5 : -1.5, z: 3, vx: 0, vz: 0, heading: Math.PI / 2, hold: null, wait: 0, target: null, arrests: 0, wrong: 0, finds: 0, doubts: 0 }));
    this.goal = goalFor(thieves.length);
  }

  thief(id: number) { return this.thieves.find((t) => t.who.id === id && !t.caught); }
  guard(id: number) { return this.guards.find((g) => g.who.id === id); }
  ghost(id: number) { return this.ghosts.find((g) => g.who.id === id); }
  private tell(kind: Happening, at: Spot, more: Partial<Event> = {}) { this.events.push({ kind, x: at.x, z: at.z, ...more }); }

  // ---------- People come and go ----------
  haunt(who: Who, at: Spot = { x: 0, z: 2.5 }) {
    if (!this.guards.some((g) => g.who.id === who.id) && !this.ghost(who.id)) this.ghosts.push({ who, x: at.x, z: at.z, wait: 4, flickers: 0 });
  }
  /** The phone is away: the figure goes on by itself. */
  away(id: number) {
    const t = this.thief(id);
    if (!t) return;
    t.hold = null;
    t.auto = true;
  }
  /** Gone for good. */
  leave(id: number) {
    const t = this.thief(id);
    if (t) {
      this.restore(t);
      this.thieves.splice(this.thieves.indexOf(t), 1);
      if (t.guest.at === 'wc') t.guest.away = 2;
    }
    for (const list of [this.guards, this.ghosts] as { who: Who }[][]) {
      const i = list.findIndex((x) => x.who.id === id);
      if (i >= 0) list.splice(i, 1);
    }
    if (!this.guards.length) this.end('thieves', 'Die Wache hat gekündigt.');
    this.check();
  }

  // ---------- What a button would do ----------
  offer(id: number): Offer {
    const t = this.thief(id);
    if (t) {
      const a = this.act(t);
      return { main: a?.label ?? '–', second: t.guest.at === 'hall' ? 'Rennen' : '–', hold: !!a?.hold };
    }
    const g = this.guard(id);
    if (g) {
      const p = this.places[placeAt(g, 3, 1.9)];
      return { main: g.target ? 'Verhaften' : '–', second: g.wait > 0 ? `Warten: ${Math.ceil(g.wait)}` : p && !p.found ? 'Fälschung!' : '–', hold: true };
    }
    const s = this.ghost(id);
    return { main: !s ? '–' : s.wait > 0 ? `Warten: ${Math.ceil(s.wait)}` : 'Licht flackern', second: '–', hold: false };
  }
  private act(t: Thief): { label: string; hold?: Holding; place?: number; go?: () => void } | null {
    const g = t.guest;
    if (g.at === 'wc') return { label: 'Rausgehen', go: () => this.leaveWc(g) };
    if (g.at !== 'hall') return null;
    const i = placeAt(g);
    const p = this.places[i];
    if (p && t.fake?.place === i) {
      if (!p.fake) return { label: 'Tauschen', hold: 'swap', place: i };
      return { label: 'Kopie wegwerfen', go: () => (t.fake = null) };
    }
    if (p && !p.fake && t.photo !== i && !t.fake && t.loot === null) return { label: 'Foto machen', hold: 'photo', place: i };
    if (WCS.some((w) => near(w.door, g) < 1.2)) return { label: 'Aufs WC', go: () => this.enterWc(t) };
    if (EXITS.some((e) => near(e, g) < 1.3)) return this.locked > 0 ? null : { label: t.loot === null ? 'Hinausgehen' : 'Original rausbringen', go: () => this.carryOut(t) };
    if (near(SHOP.at, g) < 1.4 && !g.poster) return { label: 'Poster kaufen', hold: 'poster' };
    return null;
  }
  private enterWc(t: Thief) {
    Object.assign(t.guest, { at: 'wc', away: Infinity });
    this.tell('door', t.guest);
  }
  private leaveWc(g: Guest) {
    const w = WCS.reduce((a, b) => (near(a.door, g) < near(b.door, g) ? a : b));
    Object.assign(g, { at: 'hall', away: 0, x: w.door.x, z: w.door.z, vx: 0, vz: 0, heading: Math.PI / 2, plan: null });
    this.tell('door', g);
  }
  private carryOut(t: Thief) {
    const g = t.guest;
    if (t.loot !== null) {
      this.out++;
      t.delivered++;
      t.loot = null;
      this.tell('out', g);
    }
    Object.assign(g, { at: 'outside', away: OUTSIDE, poster: false });
    this.check();
  }
  /** A new drawing from the phone. */
  paint(id: number, s: Sheet) {
    const t = this.thief(id);
    if (t?.guest.at === 'wc' && t.photo !== null) t.sheet = s;
  }
  /** The copy is good enough, says the artist. */
  finish(id: number, s: Sheet) {
    const t = this.thief(id);
    if (!t || t.guest.at !== 'wc' || t.photo === null || !s.strokes.length) return false;
    t.fake = { place: t.photo, sheet: s, like: likeness(this.places[t.photo]!.motif, s) };
    Object.assign(t, { photo: null, sheet: blank(), page: t.page + 1 });
    this.leaveWc(t.guest);
    return true;
  }
  /** Does this figure have something rolled under its arm? */
  carries = (g: Guest) => g.poster || this.thieves.some((t) => t.guest === g && !t.caught && (t.fake !== null || t.loot !== null));

  // ---------- One step ----------
  step(dt: number, inputs: Map<number, Input>) {
    if (this.ending) return;
    if (!this.waiting) this.time -= dt;
    this.panic = Math.max(0, this.panic - dt);
    this.locked = Math.max(0, this.locked - dt);
    this.dark = Math.max(0, this.dark - dt);
    for (const g of this.guests) {
      const t = this.thieves.find((x) => x.guest === g && !x.caught);
      const input = this.waiting ? REST : (t && inputs.get(t.who.id)) ?? REST;
      if (t?.auto && !this.waiting && (input.x || input.z || input.mainTap)) Object.assign(t, { auto: false }, { hold: null }), (g.plan = null);
      if (t && !t.auto) this.steal(t, input, dt);
      else this.stroll(g, dt, t);
    }
    for (const g of this.guards) this.watch(g, (!this.waiting && inputs.get(g.who.id)) || REST, dt);
    for (const s of this.ghosts) this.float(s, inputs.get(s.who.id) ?? REST, dt);
    this.apart();
    if (this.time <= 0) this.end('guards', 'Das Museum schließt. Zu wenige Originale sind draußen.');
  }
  private move(a: { x: number; z: number; vx: number; vz: number; heading: number }, dx: number, dz: number, pace: number, dt: number) {
    const k = Math.min(1, dt * 7);
    a.vx += (dx * pace - a.vx) * k;
    a.vz += (dz * pace - a.vz) * k;
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    keepOut(a);
    if (Math.hypot(a.vx, a.vz) > 0.25) this.turn(a, Math.atan2(a.vz, a.vx), dt);
  }
  private turn(a: { heading: number }, to: number, dt: number) {
    const d = Math.atan2(Math.sin(to - a.heading), Math.cos(to - a.heading));
    a.heading += d * Math.min(1, dt * 8);
  }
  /** Nobody stands in anybody else. */
  private apart() {
    const all = [...this.guests.filter((g) => g.at === 'hall'), ...this.guards];
    for (let i = 0; i < all.length; i++)
      for (let k = i + 1; k < all.length; k++) {
        const [a, b] = [all[i]!, all[k]!];
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const d = Math.hypot(dx, dz);
        if (d >= 0.56 || d < 0.001) continue;
        const push = (0.56 - d) * 0.15 / d;
        a.x -= dx * push;
        a.z -= dz * push;
        b.x += dx * push;
        b.z += dz * push;
        keepOut(a);
        keepOut(b);
      }
  }

  /** Counts while the button is held and nobody moves. True when it is done. */
  private holding(h: Hold | null, what: Holding, still: boolean, dt: number, more: Partial<Hold> = {}): [Hold | null, boolean] {
    if (!still) return [null, false];
    const now = h?.what === what && h.place === more.place && h.guest === more.guest ? h : { what, t: 0, ...more };
    now.t += dt;
    return now.t >= HOLD[what] ? [null, true] : [now, false];
  }
  progress(id: number) {
    const h = this.thief(id)?.hold ?? this.guard(id)?.hold;
    return h ? h.t / HOLD[h.what] : 0;
  }

  private steal(t: Thief, input: Input, dt: number) {
    const g = t.guest;
    if (g.at === 'outside') {
      g.away -= dt;
      if (g.away <= 0) this.comeBack(g);
      return;
    }
    const a = this.act(t);
    if (g.at === 'hall') {
      const hurry = input.second || this.panic > 0;
      const busy = !!a?.hold && input.main;
      if (hurry && !busy && !this.panic) t.ran += Math.hypot(input.x, input.z) * dt;
      this.move(g, busy ? 0 : input.x, busy ? 0 : input.z, hurry ? RUN : WALK, dt);
      if (busy || (!input.x && !input.z && placeAt(g) >= 0)) this.turn(g, a?.hold === 'poster' ? Math.PI / 2 : -Math.PI / 2, dt * 0.6);
    }
    g.lean += ((t.hold?.what === 'swap' ? 1 : 0) - g.lean) * Math.min(1, dt * 5);
    if (a?.hold) {
      let done;
      [t.hold, done] = this.holding(t.hold, a.hold, input.main, dt, { place: a.place });
      if (done) this.did(t, a.hold, a.place);
    } else {
      t.hold = null;
      if (input.mainTap) a?.go?.();
    }
  }
  private did(t: Thief, what: Holding, place?: number) {
    const g = t.guest;
    if (what === 'poster') {
      g.poster = true;
      this.tell('poster', g);
    }
    if (what === 'photo') {
      Object.assign(t, { photo: place!, sheet: blank(), page: t.page + 1 });
      this.tell('flash', g);
    }
    if (what === 'swap') {
      const p = this.places[place!]!;
      const { sheet, like } = t.fake!;
      p.fake = { sheet, like, by: t.who };
      this.forgeries.push({ motif: p.motif, sheet, like, by: t.who });
      Object.assign(t, { fake: null, loot: place });
      this.tell('swap', PLACES[place!]!);
    }
  }
  /** The original goes back to where it was. */
  private restore(t: Thief) {
    if (t.loot === null) return;
    Object.assign(this.places[t.loot]!, { fake: null, found: false });
    t.loot = null;
  }

  private watch(g: Guard, input: Input, dt: number) {
    g.wait = Math.max(0, g.wait - dt);
    // Whoever is nearly arrested stays the one.
    if (this.waiting) g.target = null;
    else if (!g.hold) {
      const [fx, fz] = [Math.cos(g.heading), Math.sin(g.heading)];
      const score = (x: Guest) => near(x, g) - (((x.x - g.x) * fx + (x.z - g.z) * fz) / (near(x, g) || 1)) * 0.5;
      g.target = this.guests.filter((x) => x.at === 'hall' && near(x, g) < 1.6).sort((a, b) => score(a) - score(b))[0] ?? null;
    } else if (g.target && (g.target.at !== 'hall' || near(g.target, g) > 2.1)) g.target = null;
    this.move(g, input.x, input.z, GUARD, dt);
    let done;
    [g.hold, done] = this.holding(g.hold, 'arrest', input.main && !!g.target, dt, { guest: g.target ?? undefined });
    if (done) return this.arrest(g, g.target!);
    const p = this.places[placeAt(g, 3, 1.9)];
    if (!input.secondTap || g.wait > 0 || !p || p.found) return;
    if (p.fake) {
      p.found = true;
      g.finds++;
      this.locked = LOCKED;
      this.tell('forgery', g);
    } else {
      g.wait = DOUBT;
      g.doubts++;
      this.tell('genuine', g);
    }
  }
  private arrest(g: Guard, x: Guest) {
    g.target = null;
    const t = this.thieves.find((y) => y.guest === x && !y.caught);
    if (t) {
      this.restore(t);
      Object.assign(t, { caught: true, hold: null, fake: null, photo: null });
      Object.assign(x, { at: 'cell', away: Infinity });
      g.arrests++;
      this.haunt(t.who, x);
      this.tell('caught', x, { who: t.who.id });
    } else {
      g.wrong++;
      this.strikes++;
      this.panic = PANIC;
      for (const y of this.guests) y.plan = null;
      // Has seen enough art for a while.
      x.plan = { what: 'exit', way: route(x, EXITS[x.x < 0 ? 0 : 1]!), stay: 60 };
      this.tell('innocent', x);
    }
    this.check();
  }
  private float(s: Ghost, input: Input, dt: number) {
    s.x = Math.max(-W / 2 + 0.5, Math.min(W / 2 - 0.5, s.x + input.x * GHOST * dt));
    s.z = Math.max(-D / 2 + 0.5, Math.min(D / 2 - 0.5, s.z + input.z * GHOST * dt));
    s.wait = Math.max(0, s.wait - dt);
    if (!input.mainTap || s.wait > 0) return;
    s.wait = FLICKER_WAIT;
    s.flickers++;
    this.dark = FLICKER;
    this.tell('flicker', s);
  }

  // ---------- The guests ----------
  private comeBack(g: Guest) {
    const e = EXITS[this.rnd() < 0.5 ? 0 : 1]!;
    Object.assign(g, { at: 'hall', away: 0, x: e.x + this.rnd() - 0.5, z: e.z, vx: 0, vz: 0, heading: -Math.PI / 2, plan: null });
  }
  private plan(g: Guest): Plan {
    const r = this.rnd;
    const slip = (r() - 0.5) * 2;
    const go = (to: Spot) => route(g, to, slip);
    const dice = r();
    if (this.panic > 0) return { what: 'roam', way: go({ x: (r() - 0.5) * (W - 3), z: (r() - 0.5) * (D - 3) }), stay: 0 };
    if (dice < 0.62) {
      // A bad copy draws a crowd.
      const odd = this.places.flatMap((p, i) => (p.fake && r() > p.fake.like + 0.15 ? [i] : []));
      const place = odd.length && r() < 0.35 ? odd[Math.floor(r() * odd.length)]! : Math.floor(r() * PLACES.length);
      const close = r() < 0.35;
      const p = PLACES[place]!;
      const to = { x: p.x + (r() - 0.5) * (close ? 1.6 : 3), z: p.z + (close ? 0.9 + r() * 0.5 : 1.5 + r() * 1.5) };
      return { what: 'look', way: go(to), stay: 2.5 + r() * 7, place, close, flash: r() < 0.3 ? 0.8 + r() * 2 : undefined };
    }
    if (dice < 0.72) return { what: 'wc', way: go(WCS[r() < 0.5 ? 0 : 1]!.door), stay: 12 + r() * 25 };
    if (dice < 0.81 && !g.poster) return { what: 'shop', way: go({ x: SHOP.at.x + (r() - 0.5) * 1.6, z: SHOP.at.z - r() * 0.5 }), stay: 1.2 + r() * 2 };
    if (dice < 0.9 && !this.locked) return { what: 'exit', way: go(EXITS[g.x + slip * 4 < 0 ? 0 : 1]!), stay: 3 + r() * 6 };
    return { what: 'roam', way: go({ x: (r() - 0.5) * (W - 3), z: (r() - 0.5) * (D - 3) }), stay: r() * 3 };
  }
  private stroll(g: Guest, dt: number, t?: Thief) {
    if (g.at === 'cell') return;
    if (g.at !== 'hall') {
      // Whoever was painting when the phone went away stays where they are.
      g.away -= dt;
      if (g.away > 0) return;
      if (g.at === 'wc') this.leaveWc(g);
      else this.comeBack(g);
      return;
    }
    if (!g.plan) Object.assign(g, { plan: this.plan(g), stuck: 0, mark: { x: g.x, z: g.z } });
    const p = g.plan!;
    const to = p.way[0];
    if (to) {
      const d = near(to, g);
      if (d < (p.way.length > 1 ? 0.7 : 0.25)) {
        p.way.shift();
        return;
      }
      const pace = this.panic > 0 ? RUN * (0.85 + (g.n % 5) * 0.07) : g.pace;
      this.move(g, (to.x - g.x) / d, (to.z - g.z) / d, pace, dt);
      g.lean = Math.max(0, g.lean - dt * 4);
      // Looks back once a second. Somebody stands there already, or a corner is in the way.
      if ((g.stuck += dt) > 1) {
        const far = near(g, g.mark);
        Object.assign(g, { stuck: 0, mark: { x: g.x, z: g.z } });
        if (far < 0.45) {
          if (d < 1.2) p.way.shift();
          else g.plan = null;
        }
      }
      return;
    }
    this.move(g, 0, 0, 0, dt);
    if (p.what === 'wc' || p.what === 'exit') {
      // A thief whose phone is away must not carry anything out, nor get lost in a WC.
      if (t || (p.what === 'exit' && this.locked > 0)) return void (g.plan = null);
      if (p.what === 'wc') this.tell('door', g);
      Object.assign(g, { at: p.what === 'wc' ? 'wc' : 'outside', away: p.stay, plan: null });
      if (p.what === 'exit') g.poster = false;
      return;
    }
    if (!p.began) {
      p.began = true;
      const f = p.place !== undefined ? this.places[p.place]!.fake : null;
      if (p.place !== undefined && this.rnd() < (f ? (1 - f.like) * 0.9 : 0.02)) {
        p.stay += 2;
        this.tell('whisper', g, { text: HUH[Math.floor(this.rnd() * HUH.length)] });
      }
    }
    if (p.place !== undefined) this.turn(g, Math.atan2(PLACES[p.place]!.z - g.z, PLACES[p.place]!.x - g.x), dt * 0.6);
    if (p.what === 'shop') this.turn(g, Math.PI / 2, dt * 0.6);
    g.lean += ((p.close && p.stay > 1 ? 1 : 0) - g.lean) * Math.min(1, dt * 5);
    if (p.flash !== undefined && (p.flash -= dt) < 0) {
      p.flash = undefined;
      this.tell('flash', g);
    }
    if ((p.stay -= dt) > 0) return;
    if (p.what === 'shop' && !t) {
      g.poster = true;
      this.tell('poster', g);
    }
    g.plan = null;
  }

  // ---------- The end ----------
  private check() {
    if (this.out >= this.goal) this.end('thieves', `${this.out} Originale sind über alle Berge.`);
    else if (this.strikes >= ARRESTS) this.end('thieves', 'Drei Unschuldige verhaftet. Die Wache ist gefeuert.');
    else if (!this.thieves.some((t) => !t.caught)) this.end('guards', this.thieves.length ? 'Alle Diebe sind gefasst.' : 'Es ist kein Dieb mehr da.');
  }
  private end(winner: Ending['winner'], why: string) {
    if (this.ending) return;
    this.ending = { winner, why };
    this.tell('over', { x: 0, z: 0 });
  }
}
