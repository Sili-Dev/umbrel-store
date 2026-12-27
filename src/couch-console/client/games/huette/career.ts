import type { MenuId } from './menu.ts';

// Many evenings in a row: what the crew has earned, and what it may buy for it. No DOM in here.

export type Perk = 'loescher' | 'teller' | 'matten' | 'messer' | 'uhr' | 'kissen' | 'geige' | 'schuhe' | 'spuel' | 'herd';
export const SHOP: Record<Perk, { name: string; price: number; about: string; does: string }> = {
  loescher: { name: 'Feuerlöscher', price: 9_000, about: 'Fast voll. Nur einmal auf einer Hochzeit benutzt.', does: 'Feuer ist viel schneller aus' },
  teller: { name: 'Omas Service', price: 12_000, about: 'Vier Teller mit Goldrand. Oma weiß von nichts.', does: 'Vier Teller mehr' },
  matten: { name: 'Rutschmatten', price: 14_000, about: 'Aus der Badewanne vom Chef. Bitte nicht dran riechen.', does: 'Ihr steht schneller wieder auf, und im Imbisswagen bleibt alles liegen' },
  messer: { name: 'Scharfe Messer', price: 16_000, about: 'So scharf, dass die Zwiebel weint.', does: 'Schneiden geht viel schneller' },
  uhr: { name: 'Eieruhr', price: 18_000, about: 'Klingelt nie, macht aber Eindruck auf das Essen.', does: 'Fertiges Essen verbrennt langsamer' },
  kissen: { name: 'Weiche Stühle', price: 22_000, about: 'Wer weich sitzt, schreit leiser.', does: 'Gäste warten geduldiger' },
  geige: { name: 'Stehgeiger', price: 26_000, about: 'Hört erst auf, wenn jemand zahlt.', does: 'Die Hälfte mehr Trinkgeld' },
  schuhe: { name: 'Schnelle Schuhe', price: 28_000, about: 'Mit Blinklicht. Die machen das Tempo.', does: 'Alle laufen schneller' },
  spuel: { name: 'Spülmaschine', price: 32_000, about: 'Gebraucht. Der Vorbesitzer nannte sie Brigitte.', does: 'Spült von allein, frisst aber manchmal einen Teller' },
  herd: { name: 'Noch ein Herd', price: 38_000, about: 'Vom Laster gefallen. Der Laster fährt noch.', does: 'Ein Platz mehr zum Braten oder Backen, in jedem Lokal' },
};
export const PERKS = Object.keys(SHOP) as Perk[];

/** In this order the places open, and with so many stars altogether. */
export const PATH: { id: MenuId; stars: number }[] = [
  { id: 'doener', stars: 0 }, { id: 'pizza', stars: 3 }, { id: 'steak', stars: 7 }, { id: 'truck', stars: 11 }, { id: 'sushi', stars: 16 }, { id: 'alm', stars: 22 }, { id: 'burg', stars: 30 }, { id: 'bar', stars: 38 },
];
const RANKS: [number, string][] = [[0, 'Tellerwäscher'], [3, 'Frittenfürsten'], [7, 'Pfannenprofis'], [11, 'Herdhelden'], [16, 'Küchenkönige'], [22, 'Gastro-Imperium'], [30, 'Legenden mit Schürze'], [38, 'Sperrstunde? Nie gehört']];

export interface Career {
  /** Evenings worked. */
  nights: number;
  stars: number;
  /** Cents. */
  money: number;
  own: Perk[];
  /** For each place: evenings with a star, and the most stars. */
  at: Partial<Record<MenuId, { won: number; best: number }>>;
}
export const fresh = (): Career => ({ nights: 0, stars: 0, money: 0, own: [], at: {} });
const count = (v: unknown, most: number) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, most) : 0);
/** Whatever was stored: only what makes sense stays. */
export function cleanCareer(text: string | null): Career {
  let d: Record<string, unknown> | null = null;
  try {
    d = JSON.parse(text ?? 'null');
  } catch { /* Then it starts anew. */ }
  if (!d || typeof d !== 'object') return fresh();
  const at = (d.at ?? {}) as Record<string, { won?: unknown; best?: unknown } | null>;
  return {
    nights: count(d.nights, 1e6), stars: count(d.stars, 1e6), money: count(d.money, 1e9),
    own: PERKS.filter((p) => Array.isArray(d.own) && d.own.includes(p)),
    at: Object.fromEntries(PATH.flatMap(({ id }) => (at[id] ? [[id, { won: count(at[id].won, 1e6), best: count(at[id].best, 3) }]] : []))),
  };
}
export const isOpen = (c: Career, id: MenuId) => c.stars >= PATH.find((p) => p.id === id)!.stars;
/** The next place, or null if all are open. */
export const ahead = (c: Career) => PATH.find((p) => p.stars > c.stars) ?? null;
export const rankOf = (c: Career) => RANKS.findLast(([n]) => c.stars >= n)![1];
/** Shorter than 1 means that guests come quicker: a little more with every evening that went well. */
export const crowd = (c: Career, id: MenuId) => Math.max(0.74, 1.1 - 0.06 * (c.at[id]?.won ?? 0));

/** For every star, so that a small crew gets on as well: few people serve few guests. */
export const BONUS = 2500;

/** After an evening. `opened` is a place that is new now. */
export function earn(c: Career, id: MenuId, stars: number, money: number): { career: Career; opened: MenuId | null } {
  const was = c.at[id] ?? { won: 0, best: 0 };
  const career = { ...c, nights: c.nights + 1, stars: c.stars + stars, money: c.money + Math.max(0, Math.round(money)) + stars * BONUS, at: { ...c.at, [id]: { won: was.won + (stars ? 1 : 0), best: Math.max(was.best, stars) } } };
  const next = ahead(c);
  return { career, opened: next && isOpen(career, next.id) ? next.id : null };
}

/** Three things at most, always the same ones between two evenings; what is sold makes room for the next. */
export function offers(c: Career): Perk[] {
  let seed = c.nights * 7919 + 17;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  rng();
  const list = [...PERKS];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list.filter((p) => !c.own.includes(p)).slice(0, 3);
}
export type Vote = Perk | 'sparen';
export const mayBuy = (c: Career, v: unknown): v is Perk => offers(c).includes(v as Perk) && SHOP[v as Perk].price <= c.money;
/** Most votes win; if several have the same, the lot decides. Nobody voted: nothing is bought. */
export function tally(votes: readonly Vote[], rng: () => number = Math.random): { vote: Vote; lot: boolean } {
  const n = new Map<Vote, number>();
  for (const v of votes) n.set(v, (n.get(v) ?? 0) + 1);
  const best = [...n].filter(([, x]) => x === Math.max(...n.values())).map(([v]) => v);
  return { vote: best[Math.floor(rng() * best.length)] ?? 'sparen', lot: best.length > 1 };
}
export const buy = (c: Career, p: Perk): Career => (mayBuy(c, p) ? { ...c, money: c.money - SHOP[p].price, own: [...c.own, p] } : c);
