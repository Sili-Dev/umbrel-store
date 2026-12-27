import { helpers, obey } from '../client/games/huette/bots.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { DT, REST, Shift, SPLITS, staff, type Extras, type Job, type Split } from '../client/games/huette/sim.ts';

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const who = (i: number) => ({ id: -1 - i, name: `C${i + 1}`, color: i, char: i });
export const wants = (n: number, split: Split = 4): Job[] => Array.from({ length: n }, (_, i) => SPLITS[split][i % split]!);

/** Only computers, a whole evening. `idle` is somebody who only stands there. */
export function evening(place: number, n: number, seed = 5, each?: (t: Shift) => void, idle = -1, split: Split = 4, extras: Extras = {}) {
  const rng = seeded(seed);
  const t = new Shift(PLACES[place]!, staff(split, wants(n, split)).map((roles, i) => ({ who: who(i), roles, bot: i !== idle })), rng, extras);
  const minds = helpers(rng);
  while (!t.over) {
    const deeds = minds(t);
    for (const p of t.players) obey(t, p, deeds.get(p.who.id)?.form);
    t.step(DT, t.players.map((p) => deeds.get(p.who.id)?.input ?? REST));
    each?.(t);
    t.events.length = 0;
  }
  return t;
}
