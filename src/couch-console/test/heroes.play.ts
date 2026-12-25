import { brainFor, type Brain } from '../client/games/heroes/bots.ts';
import type { Battle, Fighter } from '../client/games/heroes/sim.ts';

export const DT = 1 / 60;
export const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Computers play until it is over. */
export function play(b: Battle, seed: number, most = 900, each?: () => void) {
  const rng = seeded(seed);
  const minds = new Map<Fighter, Brain>();
  b.countdown = 0;
  while (!b.over && b.clock < most) {
    const inputs = new Map(b.fighters.map((f) => {
      if (!minds.has(f)) minds.set(f, brainFor(f, rng));
      return [f.who.id, minds.get(f)!(b, f, DT)];
    }));
    b.step(DT, inputs);
    for (const f of b.fighters) if (!Number.isFinite(f.x + f.y + f.z + f.hp)) throw new Error(`${f.who.name} is nowhere`);
    each?.();
  }
}
