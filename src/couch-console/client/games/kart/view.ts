import type { BotsView } from '../bots.ts';
import type { Item } from './sim.ts';

export type KartView =
  | { phase: 'lobby'; drives: boolean; bots: BotsView }
  | { phase: 'watch' }
  | { phase: 'drive'; item: Item | null; spin: boolean }
  | { phase: 'finished'; place: number }
  /** `time`: only for one person alone on the track. */
  | { phase: 'results'; place: number | null; points: number; time: number | null };

export const tally = (n: number) => (n === 1 ? '1 Punkt' : `${n} Punkte`);
/** 83.42 → 1:23,4 */
export function stopwatch(seconds: number) {
  const n = Math.round(seconds * 10);
  return `${Math.floor(n / 600)}:${String(Math.floor(n / 10) % 60).padStart(2, '0')},${n % 10}`;
}
