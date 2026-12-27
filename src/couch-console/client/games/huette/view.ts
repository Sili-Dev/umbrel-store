import type { BotsView } from '../bots.ts';
import type { GuestKind } from './guests.ts';
import type { Pass } from './bar.ts';
import type { Food, MenuId, Part } from './menu.ts';
import type { Job, Offer, Split } from './sim.ts';
import type { NightId, Tonight } from './nights.ts';
import type { Perk, Vote } from './career.ts';

export interface Award { name: string; why: string }
export interface Review { name: string; kind: GuestKind; stars: number; text: string }
/** What each job sees at the top of its phone. */
export type News =
  | { k: 'buy'; list: { food: Food; n: number }[] }
  | { k: 'cook'; list: { table: number; dish: string; wish: string | null; parts: Part[]; late: boolean }[] }
  | { k: 'floor'; list: { table: number | null; what: string; hot: boolean }[] };
export type Form =
  | { k: 'order'; key: string; place: MenuId; table: number; who: string; text: string; /** What matters in it, as it stands in the text. */ marks: string[] }
  | { k: 'cash'; key: string; who: string; text: string; due: number; given: number }
  | { k: 'check'; key: string; who: string; text: string; card: Pick<Pass, 'title' | 'name' | 'photo'> & { born: string; until: string | null }; face: Pass['face']; rule: string; today: string };
/** How far the crew has come. `open` says for each place whether it may be chosen; `need` is what the next one costs. */
export interface Journey { nights: number; stars: number; money: number; rank: string; own: Perk[]; open: boolean[]; best: number[]; need: { stars: number; place: string } | null; more: boolean }
/** What a phone shows. */
export type HuetteView =
  | { phase: 'lobby'; char: number; split: Split; job: Job; place: number; crew: Partial<Record<Job, string[]>>; bots: BotsView; career: Journey | null; /** What is on tonight, as far as they may know. */ night: NightId | null; tonight: Tonight; goal: string; practice: boolean }
  | { phase: 'play'; char: number; place: MenuId; job: string; offer: Offer; hands: string | null; hint: string; loud: boolean; news: News[]; form: Form | null; /** Only when practising: the one thing to do now. */ lesson: { name: string; how: string; wait: boolean; done: number; of: number } | null }
  | { phase: 'ready'; char: number }
  | { phase: 'results'; char: number; stars: number; money: number; award: Award | null; goal: { text: string; won: boolean } | null; /** `shop`: something can be paid. */ career: { opened: string | null; shop: boolean } | null }
  | { phase: 'shop'; char: number; money: number; offers: { id: Perk; can: boolean; votes: number }[]; save: number; mine: Vote | null; open: number; bought: string | null };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
