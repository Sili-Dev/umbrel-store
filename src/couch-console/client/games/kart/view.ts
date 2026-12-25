import type { Item } from './sim.ts';

export type KartView =
  | { phase: 'watch' }
  | { phase: 'drive'; item: Item | null; spin: boolean }
  | { phase: 'finished'; place: number }
  | { phase: 'results'; place: number | null; points: number };

export const tally = (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`);
