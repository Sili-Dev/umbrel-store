import { h } from '../../lib/dom.ts';
import { CHARS } from './chars.ts';

// One strip per pawn colour with all characters in it, so a phone loads only its own.
const CREW = import.meta.glob<string>('./art/crew-*.webp', { eager: true, query: '?url', import: 'default' });

/** The portrait of a character in a suit of this colour. */
export const portrait = (color: number, char: number, cls = '') =>
  h(`i.face${cls}` as 'i', { style: { 'background-image': `url("${CREW[`./art/crew-${color}.webp`]}")`, '--n': String(char) }, role: 'img', 'aria-label': CHARS[char]!.animal });
