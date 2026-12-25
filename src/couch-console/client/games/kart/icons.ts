import { svg } from '../../lib/dom.ts';
import type { Item } from './sim.ts';

export const ITEM_NAMES: Record<Item, string> = { turbo: 'Turbo', ball: 'Rollkugel', puddle: 'Matschpfütze', shield: 'Schutzblase' };
const INK = { stroke: '#13271f', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };

export function itemIcon(item: Item) {
  const parts = {
    turbo: [svg('path', { d: 'M23 4L8 23h9l-3 13 17-20H21z', fill: '#ffc928', ...INK })],
    ball: [svg('circle', { cx: 20, cy: 20, r: 14, fill: '#ff5a47', ...INK }), svg('path', { d: 'M8 13c8 5 16 5 24 0M8 27c8-5 16-5 24 0', fill: 'none', ...INK })],
    puddle: [svg('path', { d: 'M5 26c0-6 6-5 8-9s8-6 12-3 3 4 7 5 5 9-2 11-9 3-14 3S5 32 5 26z', fill: '#8b5230', ...INK }), svg('path', { d: 'M14 24c2-3 5-4 8-4', fill: 'none', stroke: '#c98a5c', 'stroke-width': 3, 'stroke-linecap': 'round' })],
    shield: [svg('circle', { cx: 20, cy: 20, r: 15, fill: '#bfeaff', ...INK }), svg('path', { d: 'M11 18c1-5 4-7 8-8', fill: 'none', stroke: '#fff', 'stroke-width': 3.5, 'stroke-linecap': 'round' })],
  }[item];
  return svg('svg', { viewBox: '0 0 40 40', class: 'item-icon', role: 'img', 'aria-label': ITEM_NAMES[item] }, ...parts);
}
