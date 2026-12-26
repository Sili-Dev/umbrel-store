import { brain } from '../client/games/spiele/bots.ts';
import { DT, Volley, type Level, type Who } from '../client/games/spiele/volley.ts';

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const crew = (n: number): Who[] => Array.from({ length: n * 2 }, (_, i) => ({ id: -1 - i, name: `B${i}`, color: i, human: false, char: i % 8, team: (i % 2) as 0 | 1 }));

/** Computers play a whole match. */
export function match(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Volley) => void, who = crew(n)) {
  const rng = seeded(seed);
  const g = new Volley(who, { rng, bodies: false });
  const minds = g.players.map((p) => brain(rng, levels[p.who.team]));
  let t = 0;
  for (; g.phase !== 'over' && t < 900; t += DT) {
    g.step(DT, g.players.map((p, i) => minds[i]!(g, p)));
    each?.(g);
  }
  return { g, t };
}
