import { h } from '../../lib/dom.ts';
import strip from './art/crew.webp';
import { HEROES } from './cast.ts';

/** The portrait of a hero; all of them are in one strip. */
export const portrait = (hero: number, cls = '') =>
  h(`i.mug${cls}` as 'i', { style: { 'background-image': `url("${strip}")`, '--n': String(hero), '--hero': HEROES[hero]!.hex }, role: 'img', 'aria-label': HEROES[hero]!.name });
