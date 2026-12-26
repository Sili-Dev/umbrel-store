import { pawnHex, svg } from '../../lib/dom.ts';

const INK = '#12303a';
const LOOKS = [
  { b: '#2b3a4a', w: '#1d2936', f: '#fffaf0', beak: '<path d="M27-84q22-2 25 14q-12 10-26 7z" fill="#ff8a2b"/><path d="M35-83q4 9 0 20" fill="none"/>' },
  { b: '#fffaf0', w: '#9fb6c2', f: '#ffffff', beak: '<path d="M27-80q22 1 27 12q-14 5-28 1z" fill="#ffd23c"/>' },
  { b: '#ffe3dc', w: '#f3b9ae', f: '#fff6f2', beak: '<path d="M25-76L78-70Q58-34 27-60z" fill="#ffb43c"/><path d="M25-78L80-71L27-68z" fill="#ff8f4a"/>' },
  { b: '#2f6a63', w: '#1f4b47', f: '#ffe08a', beak: '<path d="M27-79L62-74L60-66L27-68z" fill="#e9b44a"/>' },
];
/** A drawn bird for the phone and the tables. Only fixed text and our own colours go in as markup. */
export function portrait(color: number, char: number, cls = '') {
  const d = LOOKS[char]!;
  const el = svg('svg', { viewBox: '-62 -136 150 142', class: `bird ${cls}`, 'aria-hidden': 'true' });
  el.innerHTML = `<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M-9-14V0h14M9-14V0h14" fill="none" stroke="#e8742a" stroke-width="6"/><path d="M-30-34L-50-24L-28-18z" fill="${d.w}"/><path d="M0-108C30-108 33-84 31-66C38-44 34-10 0-10C-36-10-38-44-31-66C-33-84-30-108 0-108z" fill="${d.b}"/><path d="M12-62C30-58 31-14 4-13C-8-24-4-56 12-62z" fill="#fffaf0" stroke="none"/><ellipse cx="14" cy="-79" rx="15" ry="14" fill="${d.f}" stroke="none"/>${d.beak}<circle cx="15" cy="-83" r="4.500" fill="${INK}" stroke="none"/><path d="M-42-90Q-34-98-29-98Q-28-128 2-127Q28-126 29-98Q38-98 43-91Q0-84-42-90z" fill="${pawnHex(color)}"/><path d="M-29-98Q0-92 29-98" fill="none"/><path d="M-19-60Q-6-68 0-54Q2-30-14-18Q-26-36-19-60z" fill="${d.w}"/></g>`;
  return el;
}
