import type { BotsView } from '../bots.ts';
import type { ItemKind, State } from './sim.ts';

/** What a phone shows. `map` is the index of a map, or -1 for a different one each round. */
export type WrestleView =
  | { phase: 'lobby'; char: number; map: number; bots: BotsView }
  | { phase: 'watch' }
  | { phase: 'fight'; char: number; state: State; holding: boolean; item: ItemKind | null; ready: boolean; round: number }
  | { phase: 'after'; won: boolean; winner: string | null; wins: number }
  | { phase: 'results'; place: number | null; wins: number; kos: number };

export const wonRounds = (n: number) => (n === 1 ? '1 Runde gewonnen' : `${n} Runden gewonnen`);
