import { h } from '../lib/dom.ts';

/** How many computers the leader wants; `auto` fills up as each game thinks best. */
export type Bots = 'auto' | number;
/** What the phone needs for the row. `n` is how many it will be now. */
export interface BotsView { want: Bots; n: number; min: number; max: number; note: string }

/** What a phone may say. Null for anything else. */
export const cleanBots = (v: unknown): Bots | null => (v === 'auto' || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 8) ? (v as Bots) : null);

/** `max` are the free places; they come before what a game would like to have. */
export const howMany = (want: Bots, o: { auto: number; min: number; max: number }) => Math.max(0, Math.min(o.max, Math.max(o.min, want === 'auto' ? o.auto : want)));

export const computers = (n: number, one: string, many: string) => (n === 0 ? 'Ohne Computer.' : n === 1 ? `1 Computer ${one}.` : `${n} Computer ${many}.`);

/** The row in the lobby, for the leader. */
export function botsRow(v: BotsView, send: (d: unknown) => void) {
  const button = (label: string, n: Bots, on: boolean, off = false) => h('button', { 'aria-pressed': String(on), disabled: off, onclick: () => send({ t: 'bots', n }) }, label);
  return [
    h('h2', null, 'Computer'),
    h('div.many', { role: 'group', 'aria-label': 'Computer' },
      button('Auto', 'auto', v.want === 'auto'),
      Array.from({ length: v.max + 1 }, (_, i) => button(i ? String(i) : 'Keine', i, v.want !== 'auto' && v.n === i, i < v.min))),
    h('p.note', null, v.note),
  ];
}
