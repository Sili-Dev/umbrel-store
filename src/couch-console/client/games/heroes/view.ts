import type { Award } from './awards.ts';
import type { Extra, State } from './sim.ts';

export type Mode = 'ffa' | 'boss';
/** What a phone shows. */
export type HeroesView =
  | { phase: 'lobby'; hero: number; taken: number[]; mode: Mode; villain: 'cpu' | 'human'; want: boolean }
  | { phase: 'watch' }
  | { phase: 'fight'; hero: number; state: State; ult: number; ready: boolean; carry: boolean; charge: 0 | 1 | 2; lost: string | null; light: boolean; combo: string | null; help: boolean; wait: number }
  | { phase: 'magna'; act: number; charge: 0 | 1 | 2; ult: number; ready: boolean; light: boolean; waits: Record<Extra, boolean> }
  | { phase: 'results'; title: string; text: string; award: Award | null; facts: [name: string, value: string][] };

export const kos = (n: number) => (n === 1 ? '1 K. o.' : `${n} K. o.`);
