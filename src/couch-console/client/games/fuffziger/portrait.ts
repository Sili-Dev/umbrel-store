import { svg } from '../../lib/dom.ts';
import { CLOTHES, EXTRAS, HAIR, SKIN, STYLES, type Look } from './looks.ts';

/** A guest as a drawing, like the figure in `figure.ts`. */
export function portrait(l: Look) {
  const [skin, hair, wear] = [SKIN[l.skin]!, HAIR[l.hair]!, CLOTHES[l.wear]!];
  const [style, extra] = [STYLES[l.style]!, EXTRAS[l.extra]!];
  const p = (d: string, fill: string, more = {}) => svg('path', { d, fill, ...more });
  const c = (cx: number, cy: number, r: number, fill: string) => svg('circle', { cx, cy, r, fill });
  const line = { fill: 'none', 'stroke-linecap': 'round' };
  const behind = style === 'dutt' ? [c(50, 12, 11, hair)] : style === 'zoepfe' ? [svg('ellipse', { cx: 20, cy: 48, rx: 9, ry: 16, fill: hair }), svg('ellipse', { cx: 80, cy: 48, rx: 9, ry: 16, fill: hair })] : [];
  const top = style === 'glatze' ? [] : style === 'muetze'
    ? [p('M23 36c0-36 54-36 54 0z', wear), p('M20 34h60v9H20z', '#fffdf6'), c(50, 8, 7, '#fffdf6')]
    : [p('M24 42c-4-40 56-40 52 0-8-14-18-16-26-16s-18 2-26 16z', hair)];
  return svg('svg', { viewBox: '0 0 100 120', class: 'ff-portrait', 'aria-hidden': 'true' },
    svg('g', { stroke: '#13271f', 'stroke-width': 4, 'stroke-linejoin': 'round' },
      ...behind,
      p('M18 118c0-30 10-44 32-44s32 14 32 44z', wear),
      c(50, 44, 27, skin),
      ...top,
      ...(extra === 'schal' ? [p('M28 70c14 9 30 9 44 0l3 11c-16 9-34 9-50 0z', '#e0322a'), p('M60 78h12v26H60z', '#e0322a')] : []),
      ...(extra === 'tasche' ? [p('M28 82l42 26', '', { ...line, stroke: '#6b3d1e', 'stroke-width': 6 }), p('M60 96h24v18H60z', '#8a5228')] : []),
      ...(extra === 'bart' ? [p('M25 50c3 34 47 34 50 0-8 8-16 8-25 8s-17 0-25-8z', hair)] : [])),
    c(41, 46, 3.5, '#13271f'), c(59, 46, 3.5, '#13271f'),
    ...(extra === 'brille' ? [svg('g', { fill: '#ffffff66', stroke: '#13271f', 'stroke-width': 3.5 }, svg('circle', { cx: 39, cy: 46, r: 9 }), svg('circle', { cx: 61, cy: 46, r: 9 }))] : []),
    p('M44 59c4 4 8 4 12 0', '', { ...line, stroke: '#13271f', 'stroke-width': 3 }));
}
