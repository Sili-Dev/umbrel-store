import type { Look } from './looks.ts';
import type { Sheet } from './paintings.ts';
import type { Ending, Offer } from './sim.ts';

export type Role = 'thief' | 'guard' | 'ghost';
export interface Award { name: string; why: string }
/** What a phone shows. */
export type FuffView =
  | { phase: 'lobby'; n: number; guards: number; enough: boolean }
  | { phase: 'brief'; role: Role; look?: Look; mates: string[]; guards: string[]; goal: number }
  | Play
  | { phase: 'gallery' | 'results'; won: boolean; ending: Ending; award: Award | null };
export type Play =
  | { phase: 'play'; role: 'thief'; look: Look; offer: Offer; bar: number; hint: string; loud: boolean; map: MapView }
  /** In the WC. `page` changes with every new sheet. */
  | { phase: 'play'; role: 'easel'; motif: number | null; page: number; sheet: Sheet }
  | { phase: 'play'; role: 'guard'; offer: Offer; bar: number; hint: string; loud: boolean; target: Look | null; strikes: number; picture: { motif: number } | { sheet: Sheet } | null }
  | { phase: 'play'; role: 'ghost'; offer: Offer; hint: string };
export interface MapView {
  me: [number, number] | null;
  mates: { color: number; at: [number, number] }[];
  /** Places whose original is gone. */
  gone: number[];
  /** Where to go next. */
  to: [number, number][];
}
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
