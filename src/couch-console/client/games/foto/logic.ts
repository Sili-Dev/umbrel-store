import type { PlayerInfo } from '../../../shared/protocol.ts';

/** How many rounds the leader can choose. */
export const ROUNDS = [10, 15, 20, 30];
/** How many pictures everybody needs, and how many they can have: the more, the less anyone can guess what comes. */
export const LEAST = 3;
export const MOST = 100;
export const GUESS_MS = 20_000;
/** How long everybody looks at who tapped whom before the owner is shown. */
export const TIPS_MS = 2600;
export const VIDEO_MS = 15_000;
export const RIGHT = 100;
export const SPEED = 50;
export const BLUFF = 50;
/** Some may turn out to be unplayable and stay in the list until they are removed. */
const ITEMS_MAX = MOST + 10;

export type Kind = 'photo' | 'video';
export interface Item {
  /** Name of the file on the server. */
  id: string;
  kind: Kind;
  /** Whether the big screen can show it. */
  state: 'new' | 'ok' | 'bad';
  /** It had its turn, maybe in an earlier game with the same pictures. */
  seen?: boolean;
}
export interface Who { id: number; name: string; color: number }
interface Stats { right: number; speed: number; fooled: number; caught: number }
interface Person extends Who {
  items: Item[];
  ready: boolean;
  points: number;
  stats: Stats;
}
interface Card { item: Item; owner: number }
interface Tip { on: number; left: number }
export interface Award { name: string; why: string }

export type FotoView =
  | { phase: 'pick'; rounds: number; items: Item[]; ready: boolean; waiting: string[]; /** The leader may start without those in `waiting`. */ force: boolean }
  | { phase: 'look' }
  | { phase: 'guess'; at: number; mine: boolean; options: Who[]; tip: number | null }
  | { phase: 'reveal'; at: number; owner: Who; mine: boolean; /** Null without a tip. */ right: boolean | null; fooled: number; won: number; last: boolean }
  | { phase: 'end'; place: number; points: number; award: Award | null };

const who = ({ id, name, color }: Who): Who => ({ id, name, color });
const none = (): Stats => ({ right: 0, speed: 0, fooled: 0, caught: 0 });
const times = (n: number) => `${n} Mal`;

/** All rules of the game. Knows neither the screen nor the files. */
export class FotoGame {
  phase: 'pick' | 'spin' | 'guess' | 'tips' | 'reveal' | 'end' = 'pick';
  rounds = 15;
  people: Person[] = [];
  /** What was not shown yet. */
  pool: Card[] = [];
  card: Card | null = null;
  at = 0;
  deadline = 0;
  tips = new Map<number, Tip>();
  /** What the current round brought, by person. */
  won = new Map<number, number>();
  /** Everyone who had pictures when it started, as long as they are here. */
  private owners: number[] = [];
  private here = new Map<number, boolean>();

  /** Who is in the room now. Whoever gave up the seat is gone, and so are their pictures. */
  sync(players: PlayerInfo[], rnd = Math.random) {
    this.here = new Map(players.map((p) => [p.id, p.connected]));
    for (const p of players) if (!this.person(p.id)) this.people.push({ ...who(p), items: [], ready: false, points: 0, stats: none() });
    if (this.phase === 'end') return;
    // The picture on the screen stays until its round is over.
    const now = this.phase === 'pick' ? null : this.card;
    this.people = this.people.filter((p) => this.here.has(p.id) || p.id === now?.owner);
    this.pool = this.pool.filter((c) => this.here.has(c.owner));
    // The last one everybody waited for may have left.
    this.maybeStart(rnd);
  }
  person(id: number) {
    return this.people.find((p) => p.id === id);
  }
  get owner() {
    return this.card ? (this.person(this.card.owner) ?? null) : null;
  }
  get last() {
    return this.at + 1 >= this.rounds || !this.pool.length;
  }
  good = (p: Person) => p.items.filter((i) => i.state === 'ok');
  private full = (p: Person) => this.good(p).length >= LEAST && !p.items.some((i) => i.state === 'new');
  isReady = (p: Person) => p.ready && this.full(p);
  waiting() {
    return this.people.filter((p) => !this.isReady(p));
  }
  canForce() {
    return this.people.length >= 3 && this.people.filter(this.isReady).length >= 2;
  }

  /** Something a phone sent. Returns whether anything changed. */
  input(id: number, raw: unknown, leader: boolean, now: number, rnd = Math.random): boolean {
    const p = this.person(id);
    const m = raw as Record<string, unknown> | null;
    if (!p || !m || typeof m !== 'object') return false;
    if (this.phase === 'pick') {
      switch (m.t) {
        case 'add':
          if (typeof m.id !== 'string' || !/^[0-9a-f]{32}$/.test(m.id) || (m.kind !== 'photo' && m.kind !== 'video')) return false;
          if (p.items.length >= ITEMS_MAX || this.people.some((o) => o.items.some((i) => i.id === m.id))) return false;
          p.items.push({ id: m.id, kind: m.kind, state: 'new' });
          return true;
        case 'remove': {
          const n = p.items.length;
          p.items = p.items.filter((i) => i.id !== m.id);
          if (!this.full(p)) p.ready = false;
          return p.items.length !== n;
        }
        case 'ready':
          if (!this.full(p) || p.ready === (m.on === true)) return false;
          p.ready = m.on === true;
          this.maybeStart(rnd);
          return true;
        case 'rounds':
          if (!leader || !ROUNDS.includes(m.n as number) || m.n === this.rounds) return false;
          this.rounds = m.n as number;
          return true;
        case 'start':
          if (!leader || !this.canForce()) return false;
          this.start(rnd);
          return true;
      }
      return false;
    }
    if (this.phase === 'guess' && m.t === 'tip' && m.at === this.at) {
      if (m.on === id || !this.options(id).some((o) => o.id === m.on) || this.tips.get(id)?.on === m.on) return false;
      this.tips.set(id, { on: m.on as number, left: Math.max(0, this.deadline - now) });
      return true;
    }
    // The phone names the round it saw, so a double tap does not skip one.
    if (this.phase === 'reveal' && m.t === 'next' && m.at === this.at && leader) {
      this.next(rnd);
      return true;
    }
    if (this.phase === 'end' && m.t === 'again' && leader) {
      this.again();
      return true;
    }
    return false;
  }
  /** The big screen tried the file. */
  checked(file: string, ok: boolean) {
    for (const p of this.people) {
      const i = p.items.find((x) => x.id === file);
      if (i) i.state = ok ? 'ok' : 'bad';
    }
  }

  /** Back to picking, with the pictures that are already there. */
  private again() {
    this.phase = 'pick';
    this.card = null;
    // With few pictures there were fewer rounds than chosen.
    this.rounds = ROUNDS.find((n) => n >= this.rounds)!;
    this.people = this.people.filter((p) => this.here.has(p.id));
    for (const p of this.people) Object.assign(p, { ready: false, points: 0, stats: none() });
  }
  private maybeStart(rnd: () => number) {
    if (this.phase === 'pick' && this.people.length >= 3 && !this.waiting().length) this.start(rnd);
  }
  private start(rnd: () => number) {
    const ready = this.people.filter(this.isReady);
    this.owners = ready.map((p) => p.id);
    this.pool = ready.flatMap((p) => this.good(p).map((item) => ({ item, owner: p.id })));
    this.rounds = Math.min(this.rounds, this.pool.length);
    this.at = 0;
    this.draw(rnd);
  }
  /**
   * First the person, then one of their pictures: otherwise whoever brought the most would come all the time.
   * What everybody knows from an earlier game only comes when nothing new is left.
   */
  private draw(rnd: () => number) {
    const one = <T>(from: T[]) => from[Math.floor(rnd() * from.length)]!;
    const fresh = this.pool.filter((c) => !c.item.seen);
    const from = fresh.length ? fresh : this.pool;
    const owner = one([...new Set(from.map((c) => c.owner))]);
    const card = one(from.filter((c) => c.owner === owner));
    // Looked up, because after a reload the cards are copies.
    const item = this.person(owner)?.items.find((i) => i.id === card.item.id);
    if (item) item.seen = true;
    this.card = card;
    this.pool = this.pool.filter((c) => c !== card);
    this.phase = 'spin';
  }
  /** The picture can be seen: the clock starts. */
  show(now: number) {
    if (this.phase !== 'spin') return;
    this.phase = 'guess';
    this.deadline = now + GUESS_MS;
  }
  /** The picture cannot be shown. */
  skip(rnd = Math.random) {
    if (this.phase === 'spin' || this.phase === 'guess') this.next(rnd);
  }
  private next(rnd: () => number) {
    this.tips.clear();
    this.won.clear();
    this.people = this.people.filter((p) => this.here.has(p.id));
    if (this.last) {
      this.phase = 'end';
      return;
    }
    this.at++;
    this.draw(rnd);
  }

  /** Returns whether the phase changed. */
  tick(now: number): boolean {
    if (this.phase === 'guess') {
      const there = this.people.filter((p) => this.here.get(p.id));
      if (now < this.deadline && !(there.length && there.every((p) => this.tips.has(p.id)))) return false;
      this.phase = 'tips';
      this.deadline = now + TIPS_MS;
      return true;
    }
    if (this.phase !== 'tips' || now < this.deadline) return false;
    this.score();
    this.phase = 'reveal';
    return true;
  }
  private score() {
    const owner = this.owner;
    if (!owner) return;
    for (const p of this.people) {
      const tip = this.tips.get(p.id);
      if (p === owner || !tip) continue;
      if (tip.on === owner.id) {
        const speed = Math.round((SPEED * Math.min(tip.left, GUESS_MS)) / GUESS_MS);
        p.stats.right++;
        p.stats.speed += speed;
        owner.stats.caught++;
        this.win(p, RIGHT + speed);
      } else {
        owner.stats.fooled++;
        this.win(owner, BLUFF);
      }
    }
  }
  private win(p: Person, n: number) {
    p.points += n;
    this.won.set(p.id, (this.won.get(p.id) ?? 0) + n);
  }

  /** Whom this person can choose. They know which pictures are their own, so they are not in it. */
  options(id: number): Who[] {
    return this.people.filter((p) => p.id !== id && this.owners.includes(p.id)).map(who);
  }
  ranking() {
    const sorted = [...this.people].sort((a, b) => b.points - a.points);
    return sorted.map((p) => ({ ...who(p), points: p.points, place: 1 + sorted.filter((o) => o.points > p.points).length, award: this.awards().get(p.id) ?? null }));
  }
  /** Each goes to one person, and nobody gets two. */
  awards(): Map<number, Award> {
    const out = new Map<number, Award>();
    const prizes: { of: (s: Stats) => number; name: string; why: (n: number) => string }[] = [
      { of: (s) => s.fooled, name: 'Bester Bluff', why: (n) => `${times(n)} andere getäuscht` },
      { of: (s) => s.right, name: 'Beste Spürnase', why: (n) => `${times(n)} richtig geraten` },
      { of: (s) => s.caught, name: 'Offenes Buch', why: (n) => `${times(n)} sofort erkannt` },
      { of: (s) => s.speed, name: 'Schnellster Daumen', why: (n) => `${n} Punkte nur für Tempo` },
    ];
    for (const z of prizes) {
      const best = this.people.filter((p) => !out.has(p.id) && z.of(p.stats) > 0).sort((a, b) => z.of(b.stats) - z.of(a.stats))[0];
      if (best) out.set(best.id, { name: z.name, why: z.why(z.of(best.stats)) });
    }
    return out;
  }

  view(id: number, leader: boolean): FotoView | null {
    const p = this.person(id);
    if (!p) return null;
    switch (this.phase) {
      case 'pick':
        return { phase: 'pick', rounds: this.rounds, items: p.items, ready: this.isReady(p), waiting: this.waiting().map((o) => o.name), force: leader && this.canForce() };
      case 'guess':
        return { phase: 'guess', at: this.at, mine: this.card!.owner === id, options: this.options(id), tip: this.tips.get(id)?.on ?? null };
      case 'reveal': {
        const owner = this.owner!;
        const tip = this.tips.get(id);
        const fooled = [...this.tips].filter(([by, t]) => by !== owner.id && t.on !== owner.id && this.person(by)).length;
        return { phase: 'reveal', at: this.at, owner: who(owner), mine: owner.id === id, right: tip ? tip.on === owner.id : null, fooled, won: this.won.get(id) ?? 0, last: this.last };
      }
      case 'end': {
        const r = this.ranking().find((x) => x.id === id)!;
        return { phase: 'end', place: r.place, points: r.points, award: r.award };
      }
      default:
        return { phase: 'look' };
    }
  }

  snapshot(now: number) {
    const { phase, rounds, people, pool, card, at, owners } = this;
    return { v: 1, phase, rounds, people, pool, card, at, owners, left: this.deadline - now, tips: [...this.tips], won: [...this.won] };
  }
  static restore(raw: unknown, now: number): FotoGame | null {
    const s = raw as ReturnType<FotoGame['snapshot']> | null;
    if (s?.v !== 1 || !Array.isArray(s.people)) return null;
    const g = new FotoGame();
    Object.assign(g, { phase: s.phase, rounds: s.rounds, people: s.people, pool: s.pool, card: s.card, at: s.at, owners: s.owners, deadline: now + s.left, tips: new Map(s.tips), won: new Map(s.won) });
    return g;
  }
}
