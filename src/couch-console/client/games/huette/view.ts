import type { BotsView } from '../bots.ts';
import type { GuestKind } from './guests.ts';
import type { Food, MenuId, Part } from './menu.ts';
import type { Job, Offer, Split } from './sim.ts';

export interface Award { name: string; why: string }
export interface Review { name: string; kind: GuestKind; stars: number; text: string }
/** What each job sees at the top of its phone. */
export type News =
  | { k: 'buy'; list: { food: Food; n: number }[] }
  | { k: 'cook'; list: { table: number; dish: string; wish: string | null; parts: Part[]; late: boolean }[] }
  | { k: 'floor'; list: { table: number | null; what: string; hot: boolean }[] };
export type Form =
  | { k: 'order'; key: string; place: MenuId; table: number; who: string; text: string }
  | { k: 'cash'; key: string; who: string; text: string; due: number; given: number };
/** What a phone shows. */
export type HuetteView =
  | { phase: 'lobby'; char: number; split: Split; job: Job; place: number; crew: Partial<Record<Job, string[]>>; bots: BotsView }
  | { phase: 'play'; char: number; place: MenuId; job: string; offer: Offer; hands: string | null; hint: string; loud: boolean; news: News[]; form: Form | null }
  | { phase: 'results'; char: number; stars: number; money: number; award: Award | null };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
