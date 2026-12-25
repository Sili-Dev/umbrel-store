type Child = Node | string | number | null | undefined | false;
type Props = Record<string, unknown>;

/** `h('button.big', { onclick }, 'Los')`. Text always goes in as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props?: Props | null, ...children: (Child | Child[])[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag!) as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'style') for (const [n, x] of Object.entries(v as Record<string, string>)) el.style.setProperty(n, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...children.flat().filter((c): c is Node | string | number => c !== null && c !== undefined && c !== false).map((c) => (c instanceof Node ? c : String(c))));
  return el;
}

export const PAWNS = [
  { name: 'Rot', hex: '#ff5a47' },
  { name: 'Blau', hex: '#4f97ff' },
  { name: 'Gelb', hex: '#ffc928' },
  { name: 'Limette', hex: '#a5d93f' },
  { name: 'Orange', hex: '#ff963a' },
  { name: 'Lila', hex: '#b086ff' },
  { name: 'Türkis', hex: '#35d0c8' },
  { name: 'Pink', hex: '#ff8cc0' },
];
export const pawnHex = (color: number) => PAWNS[color]?.hex ?? '#ccc';

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, props: Props, ...children: Node[]) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
}

/** A board-game pawn: everybody's face in this app. `null` is a free place. */
export function pawn(color: number | null, cls = '') {
  return svg(
    'svg',
    { viewBox: '0 0 40 56', class: `pawn ${color === null ? 'free' : ''} ${cls}`, 'aria-hidden': 'true', style: color === null ? '' : `--pawn:${pawnHex(color)}` },
    svg('path', { d: 'M3 53c0-5 4-7 7-11 4-6 5-12 5-17h10c0 5 1 11 5 17 3 4 7 6 7 11z' }),
    svg('circle', { cx: 20, cy: 14, r: 11.5 }),
  );
}
