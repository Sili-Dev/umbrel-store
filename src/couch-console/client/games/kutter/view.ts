import type { BotsView } from '../bots.ts';
import type { Offer } from './sim.ts';

/** What a phone shows. */
export type KutterView =
  | { phase: 'lobby'; char: number; bots: BotsView }
  | { phase: 'play'; char: number; mode: string; offer: Offer; hint: string; loud: boolean }
  | { phase: 'results'; char: number; time: string; award: Award };
export interface Award { name: string; why: string }
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
