import type { BotsView } from '../bots.ts';
import type { Award } from './awards.ts';
import type { Extra, State } from './sim.ts';
import type { Choice, VillainId } from './villains.ts';

export type Mode = 'ffa' | 'boss';
/** What a phone shows. */
export type HeroesView =
  | { phase: 'lobby'; hero: number; taken: number[]; mode: Mode; place: Choice; villain: 'cpu' | 'human'; want: boolean; bots: BotsView }
  | { phase: 'watch' }
  | { phase: 'fight'; hero: number; state: State; held: boolean; ult: number; ready: boolean; carry: boolean; charge: 0 | 1 | 2; lost: string | null; light: boolean; combo: string | null; help: boolean; wait: number }
  | { phase: 'villain'; id: VillainId; act: number; charge: 0 | 1 | 2; ult: number; ready: boolean; light: boolean; waits: Partial<Record<Extra, boolean>>; stop: Extra | null }
  | { phase: 'results'; title: string; text: string; award: Award | null; facts: [name: string, value: string][] };

export const kos = (n: number) => (n === 1 ? '1 K. o.' : `${n} K. o.`);
