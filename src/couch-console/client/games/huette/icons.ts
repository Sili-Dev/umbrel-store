import { svg } from '../../lib/dom.ts';
import type { Face, Pass } from './bar.ts';
import type { Food, MenuId, Part } from './menu.ts';

// Small drawings for tickets, bubbles and phones. Only fixed text goes in as markup.
const INK = '#13271f';
const TOP = '<path d="M16 9q-2-5 2-7M16 9q5-4 7-2M16 9q-5-3-7-1" fill="none" stroke="#3f8f3a"/>';
const steak = (c: string) => `<path d="M4 17C3 6 17 4 25 9c6 4 3 14-3 13-4-1-4 5-10 5-5 0-8-4-8-10z" fill="#f3d3b0"/><path d="M8 17c0-7 9-9 15-5 3 2 2 7-2 6-5-1-5 5-9 5-3 0-4-3-4-6z" fill="${c}"/>`;
const PICTURES: Record<Part | 'kartoffel' | 'fleisch' | 'holz', string> = {
  brot: '<path d="M3 20C3 10 29 10 29 20q0 5-5 5H8q-5 0-5-5z" fill="#e8ad5c"/><path d="M10 16l2 2M16 14l2 2M22 16l-2 2" stroke="#fff3cf"/>',
  doener: '<path d="M8 6h16l-4 20h-8z" fill="#a5622e"/><path d="M9 11h14M10 16h12M11 21h10" stroke="#d99a5c"/><path d="M16 2v4M16 26v4"/>',
  salat: '<path d="M16 28C4 28 2 18 5 13c0-6 7-9 11-8 4-1 11 2 11 8 3 5 1 15-11 15z" fill="#8fce4a"/><path d="M16 26V11M16 19l-6-4M16 19l6-4" stroke="#4f8f2a" fill="none"/>',
  zwiebel: '<path d="M16 3c1 6 12 7 12 15 0 7-6 10-12 10S4 25 4 18c0-8 11-9 12-15z" fill="#8f45b0"/><path d="M16 8c-4 5-5 12 0 19M16 8c4 5 5 12 0 19" fill="none" stroke="#ecd0fa"/>',
  tomate: `<circle cx="16" cy="18" r="11" fill="#e8392a"/>${TOP}`,
  kaese: '<path d="M3 20L24 7q5 3 5 9v9H3z" fill="#ffc93a"/><path d="M3 20h26" /><circle cx="11" cy="23" r="1.500" fill="#e3a21c"/><circle cx="21" cy="14" r="2" fill="#e3a21c"/>',
  salami: '<circle cx="16" cy="16" r="12" fill="#c23a34"/><g fill="#ffd9cc" stroke="none"><circle cx="11" cy="12" r="2"/><circle cx="20" cy="11" r="1.700"/><circle cx="21" cy="20" r="2.200"/><circle cx="12" cy="21" r="1.700"/><circle cx="16" cy="16" r="1.500"/></g>',
  pilze: '<path d="M12 17h8l1 10H11z" fill="#fff3e0"/><path d="M3 18C3 1 29 1 29 18z" fill="#c89a72"/>',
  ananas: '<ellipse cx="16" cy="20" rx="8" ry="10" fill="#ffc21f"/><path d="M10 15l12 10M22 15L10 25" stroke="#c67a12"/><path d="M16 11L10 3l6 3 1-5 2 5 5-2z" fill="#4f9f3a"/>',
  nudeln: '<path d="M3 15h26q-1 12-13 12T3 15z" fill="#fffaf0"/><path d="M5 15q3-9 6 0 2-11 5 0 3-11 5 0 3-9 6 0" fill="none" stroke="#e8b52e" stroke-width="3"/>',
  teig: '<path d="M4 8Q16 1 28 8L16 30z" fill="#ffd98a"/><path d="M4 8Q16 1 28 8l-2 4Q16 6 6 12z" fill="#d99a4c"/><circle cx="14" cy="15" r="2" fill="#e8392a"/><circle cx="18" cy="20" r="2" fill="#e8392a"/>',
  pommes: '<path d="M9 14V4h3v10M13 14V2h3v12M17 14V5h3v9M21 14V3h3v11" fill="#ffd23c"/><path d="M6 12q10 5 20 0l-3 17H9z" fill="#e8392a"/>',
  scharf: '<path d="M7 7c5-3 10 0 11 6 1 7 5 10 10 13C14 30 6 20 7 7z" fill="#e8200f"/><path d="M8 7Q6 3 9 1" fill="none" stroke="#3f8f3a" stroke-width="3"/>',
  wasabi: '<path d="M5 24q0-7 6-8-1-6 5-9 6 3 5 9 6 1 6 8-11 6-22 0z" fill="#9ad64a"/><path d="M11 20q4 3 9-1" fill="none"/>',
  curry: '<path d="M3 15h26q-1 12-13 12T3 15z" fill="#fffaf0"/><path d="M5 15q1-7 11-7t11 7z" fill="#c8381a"/><path d="M11 12h1M16 10.500h1M20 13h1" stroke="#ffc93a" stroke-width="2.500"/>',
  reis: '<path d="M3 16h26q-1 12-13 12T3 16z" fill="#3f7fd0"/><path d="M5 16q0-10 11-10t11 10z" fill="#ffffff"/><path d="M11 12l1 1M16 9l1 1M20 13l1-1" />',
  lachs: '<path d="M9 16q8-10 20 0-12 10-20 0L2 9q3 7 0 14z" fill="#ff8a5c"/><path d="M15 11q3 5 0 10M20 11q2 5 0 10" fill="none" stroke="#ffe3d4"/><circle cx="25" cy="15" r="1" fill="#13271f"/>',
  nori: '<path d="M6 5l21-1-1 23-21 1z" fill="#1f5a42"/><path d="M10 9l1 14M16 8v15M22 8l-1 14" stroke="#4f9a76"/>',
  gurke: '<path d="M3 23Q2 17 9 13L22 5q6-1 7 5 0 5-7 8L11 26q-6 2-8-3z" fill="#4f9f3a"/><path d="M9 19h1M15 15h1M21 11h1M13 21h1M19 17h1" stroke="#c9ef9a" stroke-width="2.500"/>',
  avocado: '<path d="M16 2c5 0 5 7 8 12 5 9-1 16-8 16S3 23 8 14c3-5 3-12 8-12z" fill="#3f6a2c"/><path d="M16 6c3 0 3 6 5 10 4 7-1 11-5 11S7 23 11 16c2-4 2-10 5-10z" fill="#e2ef8a" stroke="none"/><circle cx="16" cy="21" r="4" fill="#8a5a34"/>',
  garnele: '<path d="M7 8C18 1 30 9 27 19c-2 8-11 10-16 7l1-5c5 2 9-1 9-5 0-5-6-7-12-3z" fill="#ff9a7a"/><path d="M17 6l-2 5M24 10l-4 4M26 19l-5-1M20 26l-2-4" /><path d="M11 26L4 30l1-9 7 0z" fill="#e8392a"/><path d="M7 8Q3 6 2 2M8 12Q3 12 1 9" fill="none"/>',
  wurst: '<path d="M4 9q5-3 7 3 3 7 13 6 6 0 5 5-2 6-10 5C7 27 1 17 4 9z" fill="#c8502e"/><path d="M8 15l3-2M13 21l2-3M20 23v-3" stroke="#ffb38a"/>',
  hack: '<path d="M3 17q0-8 13-8t13 8q0 7-13 7T3 17z" fill="#8a4a2c"/><path d="M8 14l14 5M12 12l13 5M6 18l10 4" stroke="#4a2414"/>',
  spaetzle: '<path d="M3 16h26q-1 12-13 12T3 16z" fill="#3f7fd0"/><path d="M5 16q1-6 6-5 1-5 6-4 6 0 6 5 4 0 4 4z" fill="#ffd76a"/><path d="M10 13l3-1M16 10l3 1M20 14l3-1M14 15h2" stroke="#c9922a"/>',
  roesti: '<ellipse cx="16" cy="18" rx="13" ry="9" fill="#e0a03c"/><path d="M7 17l6-3M11 22l7-2M15 14l7 1M20 21l5-3M12 18l6-1" stroke="#fff0b8"/><path d="M4 21q3 7 12 7t12-7" fill="none"/>',
  speck: '<path d="M3 12q4-6 8-2t8-1 10-1v12q-6-3-10 1t-8 1-8 2z" fill="#c8483e"/><path d="M3 16q4-5 8-2t8-1 10-1M3 20q4-4 8-2t8-1 10-1" fill="none" stroke="#ffe3d4" stroke-width="2.500"/>',
  fondue: '<path d="M4 14h20q1 12-10 12T4 14z" fill="#d8432f"/><path d="M24 17l6-3" stroke-width="3"/><path d="M4 14q10-5 20 0-10 5-20 0z" fill="#ffc93a"/><path d="M14 14L21 2" /><path d="M10 11h7v5h-7z" fill="#e8ad5c"/>',
  schmarrn: '<path d="M3 19l7-6 6 4-4 8-8 1zM14 11l8-5 6 6-7 5zM17 19l9-2 3 7-9 4z" fill="#f4b84a"/><path d="M8 18h1M21 10h1M23 22h1M9 7h1M13 5h1M5 10h1" stroke="#fffdf6" stroke-width="3"/>',
  puder: '<path d="M9 12h14l3 17H6z" fill="#fffdf6"/><path d="M9 12q0-8 7-8t7 8z" fill="#b9c6cc"/><path d="M13 8h1M17 7h1M20 9h1" stroke-width="2.500"/><path d="M11 20h10M12 24h9" stroke="#b9c6cc"/>',
  keule: '<path d="M19 18l6 6q3-1 3 2 2 1 0 3t-4-1q-3 0-2-3l-6-5z" fill="#fff6e4"/><path d="M5 6c6-6 17-2 17 6 0 5-3 8-7 8-6 1-9 0-11-4S2 9 5 6z" fill="#a5582a"/><path d="M8 8q3-3 7-2" fill="none" stroke="#e8a56a"/>',
  ruebe: '<path d="M12 9Q8 4 9 1M16 9V2M20 9q4-4 3-8" fill="none" stroke="#3f8f3a" stroke-width="3"/><path d="M4 16q0-8 12-8t12 8c0 7-9 9-12 15C13 25 4 23 4 16z" fill="#fff0dc"/><path d="M4 16q0-8 12-8t12 8q-12 5-24 0z" fill="#c04a8a"/>',
  fladen: '<ellipse cx="16" cy="17" rx="14" ry="10" fill="#e8b868"/><path d="M9 14h2M16 11h2M22 16h1M13 20h2M20 22h1" stroke="#9a5a22" stroke-width="3"/>',
  holz: '<path d="M9 9h17q3 5 0 10H9z" fill="#a5682f"/><ellipse cx="9" cy="14" rx="4" ry="5" fill="#ecc890"/><path d="M6 18h17q3 5 0 10H6z" fill="#8a5a34"/><ellipse cx="6" cy="23" rx="4" ry="5" fill="#ecc890"/><path d="M14 13h7M12 23h8"/>',
  shake: '<path d="M10 12h12l-2 17h-8z" fill="#c3ced6"/><path d="M11 12l2-7h6l2 7z" fill="#eef4f7"/><path d="M10 12h12" stroke="#ffc928" stroke-width="3"/><path d="M14 20q0-3 2-3t2 2q0 1-2 2.500M16 25v.500M3 7l3 2M2 14h3M29 7l-3 2M30 14h-3" fill="none"/>',
  eis: '<path d="M4 13l9-5 6 6-3 10-10-1z" fill="#cfeefa"/><path d="M17 10l8-3 4 7-5 7-7-3z" fill="#eefaff"/><path d="M8 14l4-2M21 11l3-1" stroke="#ffffff" stroke-width="2.500"/>',
  zitrone: '<circle cx="16" cy="16" r="12.500" fill="#ffd91f"/><circle cx="16" cy="16" r="9" fill="#fff7a8" stroke="none"/><path d="M16 8v16M9 12l14 8M23 12L9 20" stroke="#ffd91f"/>',
  beere: '<circle cx="11" cy="20" r="7" fill="#7a2fa0"/><circle cx="21" cy="21" r="7" fill="#d6205a"/><circle cx="16" cy="12" r="7" fill="#ff4f94"/><path d="M16 6q0-4 5-4M12 5l4 1 4 1" fill="none" stroke="#3f8f3a" stroke-width="2.500"/>',
  kaffee: '<path d="M4 13h19v7q0 8-9 8t-10-8z" fill="#fffaf0"/><path d="M23 15q6-1 6 4t-7 5" fill="none"/><path d="M6 14h15v4H6z" fill="#6b3c20"/><path d="M10 9q-3-3 0-6M16 9q-3-3 0-6" fill="none"/>',
  sahne: '<path d="M4 26q-3-6 4-8-1-6 5-7-1-5 5-9 1 5 3 8 5 2 3 7 6 3 3 9z" fill="#ffffff"/><path d="M9 18q7 3 14-1M13 11q4 2 8 0" fill="none" stroke="#b9c6cc"/>',
  bier: '<path d="M6 10h16v19H6z" fill="#f2a31c"/><path d="M22 14h5q2 0 2 3v5q0 3-3 3h-4" fill="none" stroke-width="3"/><path d="M5 11q-3-5 3-6 3-4 7-1 6-2 8 3 1 4-2 4z" fill="#fff8e6"/><path d="M11 16v8M16 16v8" stroke="#ffe08a" stroke-width="2.500"/>',
  schirm: '<path d="M3 17Q4 5 16 4t13 13z" fill="#ff3f8a"/><path d="M16 4q-6 5-6 13M16 4q6 5 6 13" fill="none" stroke="#ffd3e6"/><path d="M16 17v13" stroke="#8a5a34" stroke-width="3"/>',
  kartoffel: '<path d="M6 21C1 13 10 5 19 6c9 0 11 9 7 15-4 7-16 7-20 0z" fill="#c99a55"/><path d="M12 13h1M19 11h1M17 19h1M22 17h1" stroke-width="2.500"/>',
  fleisch: steak('#d8434a'), 'steak-rare': steak('#c8343a'), 'steak-medium': steak('#c9707a'), 'steak-well': steak('#5a3522'),
};
export function icon(what: Part | Food, cls = '') {
  const el = svg('svg', { viewBox: '0 0 32 32', class: `icon ${cls}`, 'aria-hidden': 'true' });
  el.innerHTML = `<g stroke="${INK}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${PICTURES[what]}</g>`;
  return el;
}

/** What each place is known for. */
export const FACE = { doener: 'doener', pizza: 'teig', steak: 'fleisch', truck: 'wurst', sushi: 'lachs', alm: 'fondue', burg: 'keule', bar: 'bier' } as const satisfies Record<MenuId, Food>;

const SIGNS = {
  order: '<path d="M8 27V13l3-1v7M11 18V5l3-1v13M14 16V3l3 0v13M17 16V5l3 1v14l3-4 3 1-6 11H8z" fill="#ffd9b8"/>',
  wait: '<path d="M8 4h16M8 28h16M10 4c0 8 12 8 12 12S10 20 10 28M22 4c0 8-12 8-12 12s12 4 12 12" fill="#fffdf6"/><path d="M12 27q4-7 8 0z" fill="#ffc928"/>',
  queue: '<path d="M7 29V11h18v18z" fill="#c98a4e"/><path d="M7 17h18" /><path d="M7 11V3M25 17V3" />',
  pay: '<circle cx="16" cy="16" r="12" fill="#ffc928"/><path d="M21 11q-9-5-10 5 1 10 10 5M8 14h8M8 18h8" fill="none" stroke-width="2.500"/>',
  dirty: '<circle cx="16" cy="16" r="13" fill="#fffdf6"/><circle cx="16" cy="16" r="8" fill="#f3ead4"/><path d="M12 14q4-3 7 0 2 5-3 6-6-1-4-6z" fill="#b5562a"/>',
  read: '<path d="M5 5q6-2 11 2 5-4 11-2v21q-6-2-11 2-5-4-11-2z" fill="#fffdf6"/><path d="M16 7v21M8 11h5M8 16h5M19 11h5M19 16h5"/>',
  eat: '<path d="M9 3v8M6 3v6q0 3 3 3t3-3V3M9 12v17M23 3q-5 3-4 12h4zM23 15v14" fill="#fffdf6"/>',
  fire: '<path d="M16 2c2 7 11 9 9 18-1 6-5 9-9 9s-9-3-9-9c0-5 4-6 4-11 3 1 4 3 4 5 2-3 2-8 1-12z" fill="#ff7a1f"/><path d="M16 29c-4 0-5-6 0-11 5 5 4 11 0 11z" fill="#ffd23c"/>',
  cut: '<path d="M4 21L22 3q6 3 4 9L12 25z" fill="#eef4f7"/><path d="M4 21l8 4-4 5q-6-1-4-9z" fill="#a5682f"/>',
  bag: '<path d="M6 11h20l2 18H4z" fill="#ffc928"/><path d="M11 14V9q0-6 5-6t5 6v5" fill="none"/>',
  lock: '<path d="M10 14V9q0-6 6-6t6 6v5" fill="none" stroke-width="3"/><path d="M6 14h20v15H6z" fill="#ffc928"/><path d="M16 20v4" stroke-width="3"/>',
  faust: '<path d="M6 13q0-5 4-5 2-3 5-1 3-2 5 1 5-1 6 4v6q0 7-7 7v5H9v-6q-4-3-3-11z" fill="#ffd0a8"/><path d="M11 9v6M16 8v7M21 9v6M6 16h11q4 0 3 4" fill="none"/>',
  glas: '<path d="M7 6h18l-3 22H10z" fill="#d8f4ff"/><path d="M9 21h14l-1 7H10z" fill="#d98a3c"/><path d="M14 22l6-19" stroke="#ff5a47" stroke-width="3"/>',
  pass: '<rect x="3" y="6" width="26" height="20" rx="3" fill="#a8dcc8"/><circle cx="11" cy="14" r="3.500" fill="#fffdf6"/><path d="M6 22q5-6 10 0z" fill="#fffdf6"/><path d="M19 12h6M19 16h6M19 20h4"/>',
  star: '<path d="M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffc928"/>',
};
export type Sign = keyof typeof SIGNS;
export function signIcon(what: Sign, cls = '') {
  const el = svg('svg', { viewBox: '0 0 32 32', class: `icon ${cls}`, 'aria-hidden': 'true' });
  el.innerHTML = `<g stroke="${INK}" stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round">${SIGNS[what]}</g>`;
  return el;
}
/** How a guest looks at it: 2 pleased, 1 so-so, 0 about to burst. */
export const moodOf = (m: number) => (m > 0.55 ? 2 : m > 0.28 ? 1 : 0);
export function moodFace(m: 0 | 1 | 2) {
  const el = svg('svg', { viewBox: '0 0 32 32', class: 'icon', 'aria-hidden': 'true' });
  el.innerHTML = `<g stroke="${INK}" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="16" r="13" fill="${['#ff5a47', '#ffc928', '#8fd14a'][m]}"/><path d="${['M9 10l5 3M23 10l-5 3M10 24q6-7 12 0', 'M11 12v2M21 12v2M11 21h10', 'M11 11v3M21 11v3M9 18q7 9 14 0'][m]}" fill="none"/></g>`;
  return el;
}

const HAIRS = ['#3a2a22', '#d9a441', '#b8452a', '#4f97ff', '#c9c9d4'];
const SKINS = ['#ffd9b8', '#f0b98c', '#c98a5c', '#8f5c3c'];
const head = (f: Face) => `<path d="M6 60q3-14 26-14t26 14z" fill="#8a94a8"/><circle cx="32" cy="30" r="17" fill="${SKINS[f.skin]}"/><path d="M14 30q-2-20 18-20t18 20q-5-11-18-11T14 30z" fill="${HAIRS[f.hair]}"/>`
  + (f.beard ? `<path d="M17 34q15 8 30 0-1 16-15 16T17 34z" fill="${HAIRS[f.hair]}"/><path d="M27 41q5 3 10 0" fill="none" stroke="#fff3e0"/>` : '<path d="M26 39q6 5 12 0" fill="none"/>')
  + (f.glasses ? '<circle cx="25" cy="30" r="5.500" fill="#e6f6ff"/><circle cx="39" cy="30" r="5.500" fill="#e6f6ff"/><path d="M30.500 30h3M19.500 29l-4-2M44.500 29l4-2" fill="none"/>' : '')
  + '<path d="M25 30h.1M39 30h.1" stroke-width="4"/>'
  + (f.hat ? '<path d="M15 20q0-15 17-15t17 15z" fill="#35a37a"/><path d="M12 20h40" stroke-width="4"/>' : '');
const PETS = {
  hund: '<path d="M6 60q3-14 26-14t26 14z" fill="#8a94a8"/><path d="M15 14q17-9 34 0l2 18q-3 17-19 17T13 32z" fill="#c98a4e"/><path d="M15 14Q3 18 8 38q7 0 9-14zM49 14q12 4 7 24-7 0-9-14z" fill="#7a4a26"/><ellipse cx="32" cy="38" rx="9" ry="7" fill="#fff3e0"/><path d="M28 34h8l-4 4z" fill="#13271f"/><path d="M32 38v4M25 27h.1M39 27h.1" stroke-width="4"/><path d="M30 43h5v6q-3 2-5 0z" fill="#ff8aa0"/>',
  katze: '<path d="M6 60q3-14 26-14t26 14z" fill="#8a94a8"/><path d="M13 34L12 9l11 7q9-3 18 0l11-7-1 25q-3 14-19 14T13 34z" fill="#9aa0a6"/><path d="M29 35h6l-3 3zM32 38q-4 5-7 1M32 38q4 5 7 1" fill="#ff8aa0"/><path d="M4 32l12 3M4 40l12-1M60 32l-12 3M60 40l-12-1" fill="none"/><path d="M24 28h.1M40 28h.1" stroke-width="5"/>',
};
/** A passport photograph, or whoever stands at the door. */
export function mugshot(f: Pass['photo']) {
  const el = svg('svg', { viewBox: '0 0 64 60', class: 'mug', role: 'img', 'aria-label': f === 'hund' ? 'ein Hund' : f === 'katze' ? 'eine Katze' : [['dunkle', 'blonde', 'rote', 'blaue', 'graue'][f.hair] + ' Haare', f.glasses && 'Brille', f.beard && 'Bart', f.hat && 'Mütze'].filter(Boolean).join(', ') });
  el.innerHTML = `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${typeof f === 'string' ? PETS[f] : head(f)}</g>`;
  return el;
}
