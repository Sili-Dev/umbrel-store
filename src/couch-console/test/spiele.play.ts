import { brain as baller } from '../client/games/spiele/basket.bots.ts';
import { Basketball } from '../client/games/spiele/basket.ts';
import { brain as pilot } from '../client/games/spiele/bob.bots.ts';
import { Bobsleigh } from '../client/games/spiele/bob.ts';
import { brain as boxer } from '../client/games/spiele/box.bots.ts';
import { Boxing } from '../client/games/spiele/box.ts';
import { brain as freestyler } from '../client/games/spiele/freestyle.bots.ts';
import { Freestyle } from '../client/games/spiele/freestyle.ts';
import { brain as skater } from '../client/games/spiele/hockey.bots.ts';
import { Hockey } from '../client/games/spiele/hockey.ts';
import { brain as diver } from '../client/games/spiele/dive.bots.ts';
import { Diving } from '../client/games/spiele/dive.ts';
import { DT, type Brain, type Game, type Level, type Options, type Who } from '../client/games/spiele/play.ts';
import { brain as racer } from '../client/games/spiele/race.bots.ts';
import { Race } from '../client/games/spiele/race.ts';
import { brain as thrower } from '../client/games/spiele/snow.bots.ts';
import { Snowfight } from '../client/games/spiele/snow.ts';
import { brain as rikishi } from '../client/games/spiele/sumo.bots.ts';
import { Sumo } from '../client/games/spiele/sumo.ts';
import { brain as volleyer } from '../client/games/spiele/volley.bots.ts';
import { Volley } from '../client/games/spiele/volley.ts';

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const crew = (n: number): Who[] => Array.from({ length: n * 2 }, (_, i) => ({ id: -1 - i, name: `B${i}`, color: i, human: false, char: i % 8, team: (i % 2) as 0 | 1 }));

/** Computers play a whole match. */
function run<G extends Game>(g: G, rng: () => number, brain: (rng: () => number, level: Level) => unknown, levels: [Level, Level], each?: (g: G) => void) {
  const minds = g.players.map((p) => brain(rng, levels[p.who.team]) as Brain);
  let t = 0;
  for (; !g.done && t < 900; t += DT) {
    g.step(DT, g.players.map((p, i) => minds[i]!(g, p)));
    each?.(g);
  }
  return { g, t };
}
export function match(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Volley) => void) {
  const rng = seeded(seed);
  return run(new Volley(crew(n), { rng, bodies: false }), rng, volleyer, levels, each);
}
export function box(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Boxing) => void, o: Options = {}, who = crew(n)) {
  const rng = seeded(seed);
  return run(new Boxing(who, { rng, bodies: false, ...o }), rng, boxer, levels, each);
}
export function ice(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Hockey) => void) {
  const rng = seeded(seed);
  return run(new Hockey(crew(n), { rng, bodies: false, level: levels[0] }), rng, skater, levels, each);
}
export function hoops(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Basketball) => void) {
  const rng = seeded(seed);
  return run(new Basketball(crew(n), { rng, bodies: false }), rng, baller, levels, each);
}
export function snow(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Snowfight) => void) {
  const rng = seeded(seed);
  return run(new Snowfight(crew(n), { rng, bodies: false }), rng, thrower, levels, each);
}
export function race(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Race) => void, o: Options = {}) {
  const rng = seeded(seed);
  return run(new Race(crew(n), { rng, bodies: false, ...o }), rng, racer, levels, each);
}
export function free(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Freestyle) => void, o: Options = {}) {
  const rng = seeded(seed);
  return run(new Freestyle(crew(n), { rng, bodies: false, ...o }), rng, freestyler, levels, each);
}
export function dive(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Diving) => void, o: Options = {}) {
  const rng = seeded(seed);
  return run(new Diving(crew(n), { rng, bodies: false, ...o }), rng, diver, levels, each);
}
export function sumo(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Sumo) => void, o: Options = {}) {
  const rng = seeded(seed);
  return run(new Sumo(crew(n), { rng, bodies: false, ...o }), rng, rikishi, levels, each);
}
export function bob(n: number, seed: number, levels: [Level, Level] = [1, 1], each?: (g: Bobsleigh) => void, o: Options = {}) {
  const rng = seeded(seed);
  return run(new Bobsleigh(crew(n), { rng, bodies: false, ...o }), rng, pilot, levels, each);
}
