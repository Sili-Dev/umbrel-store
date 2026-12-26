import type { Battle, Fighter } from './sim.ts';

// What is told at the end. Everybody gets something, and nobody gets the same.

export interface Award { title: string; text: string }
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

/** In the order in which they are given away; `least` is how much it takes. */
const ALL: { title: string; least: number; of: (f: Fighter) => number; text: (n: number) => string }[] = [
  { title: 'Rettungsdienst', least: 1, of: (f) => f.stat.saves, text: (n) => `${many(n, 'Mal', 'Mal')} jemandem aufgeholfen` },
  { title: 'Kombi-Profi', least: 2, of: (f) => f.stat.combos, text: (n) => many(n, 'Kombination', 'Kombinationen') },
  { title: 'Dampfhammer', least: 25, of: (f) => Math.round(f.stat.best), text: (n) => `Härtester Treffer: ${n} Schaden` },
  { title: 'Volle Ladung', least: 2, of: (f) => f.stat.full, text: (n) => `${many(n, 'Angriff', 'Angriffe')} voll aufgeladen` },
  { title: 'Abrissbirne', least: 2, of: (f) => f.stat.thrown, text: (n) => `${many(n, 'Ding', 'Dinge')} geworfen` },
  { title: 'Stromdieb', least: 2, of: (f) => f.stat.lights, text: (n) => `${many(n, 'Licht', 'Lichter')} leer gesaugt` },
  { title: 'Großes Kino', least: 1, of: (f) => f.stat.ults, text: (n) => many(n, 'Ultimate', 'Ultimates') },
  { title: 'Luftikus', least: 10, of: (f) => Math.round(f.stat.aloft), text: (n) => `${n} Sekunden in der Luft` },
  { title: 'Hart im Nehmen', least: 60, of: (f) => Math.round(f.stat.taken), text: (n) => `${n} Schaden eingesteckt` },
  { title: 'Treibende Kraft', least: 30, of: (f) => Math.round(f.dealt), text: (n) => `${n} Schaden ausgeteilt` },
];
const LAST: Award = { title: 'Dabei sein ist alles', text: 'Nächstes Mal wird es wilder' };

export function awards(list: Fighter[]) {
  const got = new Map<Fighter, Award>();
  const left = [...ALL];
  const give = (f: Fighter, a: (typeof ALL)[number]) => {
    got.set(f, { title: a.title, text: a.text(a.of(f)) });
    left.splice(left.indexOf(a), 1);
  };
  // First to whoever was best at it, then whatever suits the others most.
  for (const a of ALL) {
    const best = [...list].sort((p, q) => a.of(q) - a.of(p))[0];
    if (best && !got.has(best) && a.of(best) >= a.least) give(best, a);
  }
  for (const f of list) {
    if (got.has(f)) continue;
    const a = left.map((a) => ({ a, n: a.of(f) / a.least })).filter((o) => o.n >= 1).sort((p, q) => q.n - p.n)[0]?.a;
    if (a) give(f, a);
    else got.set(f, LAST);
  }
  return got;
}

export const ranking = (b: Battle) => b.fighters.filter((f) => f.sort === 'hero').sort((a, c) => Number(c === b.winner) - Number(a === b.winner) || (b.mode === 'boss' ? c.dealt - a.dealt : c.kos - a.kos || a.falls - c.falls || c.dealt - a.dealt));

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
