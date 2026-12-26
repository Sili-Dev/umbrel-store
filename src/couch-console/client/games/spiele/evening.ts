// The evening around the sports: votes, points and teams. Knows no sport.

export const VOTE_TIME = 20;
export type Rng = () => number;

/** How many lots each sport has. Without any vote all that can be played have one. */
export function lots(votes: ReadonlyMap<number, number>, open: readonly boolean[]) {
  const n = open.map(() => 0);
  for (const v of votes.values()) if (open[v]) n[v]!++;
  return n.some(Boolean) ? n : open.map(Number);
}
/** Draws one lot. `at` is where it lies among all of them, 0 to 1. */
export function draw(n: readonly number[], rng: Rng): { won: number; at: number } {
  const all = n.reduce((a, b) => a + b, 0);
  const at = rng();
  let x = at * all;
  for (let i = 0; i < n.length; i++) if ((x -= n[i]!) < 0) return { won: i, at };
  return { won: n.findLastIndex((k) => k > 0), at };
}
/** What was played last has to wait, as long as there is something else. */
export const open = (ready: readonly boolean[], last: number) => (ready.filter(Boolean).length > 1 ? ready.map((r, i) => r && i !== last) : [...ready]);

export const teamSize = (people: number) => Math.max(2, Math.ceil(people / 2));

/** Two teams of equal strength: best with worst. One of them may be a person larger, not always the same. */
export function mix(ids: readonly number[], points: ReadonlyMap<number, number>, rng: Rng): [number[], number[]] {
  const list = ids.map((id) => ({ id, p: points.get(id) ?? 0, r: rng() })).sort((a, b) => b.p - a.p || a.r - b.r);
  const teams: [number[], number[]] = [[], []];
  // 0 1 1 0 0 1 1 0
  list.forEach(({ id }, i) => teams[((i + 1) >> 1) % 2 === 0 ? 0 : 1]!.push(id));
  return rng() < 0.5 ? teams : [teams[1], teams[0]];
}

/**
 * How many are on each side. Each computer goes where fewer are; if people are all together, first to them.
 * If a sport needs more than `bots`, the missing ones come on top; `extra` says how many.
 */
export function sides([a, b]: readonly [number, number], bots: number, { single, least = 1, even = false }: { single: boolean; least?: number; even?: boolean }, coop: boolean): { size: [number, number]; extra: number } {
  const size: [number, number] = [a, b];
  if (single && coop) size[1] += bots;
  else for (let i = 0; i < bots; i++) size[size[1] < size[0] ? 1 : 0]++;
  // One against one: together everybody needs a computer, otherwise nobody may be left over.
  const need = even && coop ? a : single && !coop ? 0 : least;
  const all = size[0] + size[1];
  size[1] = Math.max(size[1], need);
  if (!single) size[0] = Math.max(size[0], need);
  if (even && !coop && (size[0] + size[1]) % 2) size[size[1] < size[0] ? 1 : 0]++;
  return { size, extra: size[0] + size[1] - all };
}

export interface Row {
  id: number;
  points: number;
  wins: number;
  stars: number;
}
/** The points of everyone over all rounds. */
export class Table {
  round = 0;
  private rows = new Map<number, Row>();
  private row(id: number) {
    let r = this.rows.get(id);
    if (!r) this.rows.set(id, (r = { id, points: 0, wins: 0, stars: 0 }));
    return r;
  }
  /** A team sport is over. Whoever shone gets one point more. */
  team(winners: number[], losers: number[], star: number | null) {
    this.round++;
    for (const id of winners) {
      const r = this.row(id);
      r.points += 3;
      r.wins++;
    }
    for (const id of losers) this.row(id).points++;
    this.shine(star);
  }
  /** Everyone was on their own: 3 points for the first, 2 for the second, 1 for everyone else. */
  single(ranks: { id: number; place: number }[], star: number | null) {
    this.round++;
    for (const { id, place } of ranks) {
      const r = this.row(id);
      r.points += Math.max(1, 4 - place);
      if (place === 1) r.wins++;
    }
    this.shine(star);
  }
  private shine(star: number | null) {
    if (star === null) return;
    const r = this.row(star);
    r.points++;
    r.stars++;
  }
  get points() {
    return new Map([...this.rows].map(([id, r]) => [id, r.points]));
  }
  /** For a reload of the big screen. */
  save() {
    return { round: this.round, rows: [...this.rows.values()] };
  }
  static load(raw: unknown): Table | null {
    const d = raw as { round?: unknown; rows?: unknown } | null;
    if (!d || typeof d.round !== 'number' || !Array.isArray(d.rows)) return null;
    const t = new Table();
    t.round = d.round;
    for (const r of d.rows as Partial<Row>[]) if ([r.id, r.points, r.wins, r.stars].every(Number.isInteger)) t.rows.set(r.id!, { id: r.id!, points: r.points!, wins: r.wins!, stars: r.stars! });
    return t;
  }
  sorted() {
    return [...this.rows.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || b.stars - a.stars);
  }
  /** Those with equal points share a place. */
  place(id: number) {
    const me = this.rows.get(id);
    return me ? 1 + [...this.rows.values()].filter((r) => r.points > me.points).length : null;
  }
}
