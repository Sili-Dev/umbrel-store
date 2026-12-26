// The dune: what it looks like from the side, where it is soft, and what lies around. No DOM, no picture.

export const LENGTH = 190;
/** The sand ends this far from the middle; whoever goes further falls off. */
export const EDGE = 7;
export const START = 8;
export const GOAL = 172;
export const CHECKPOINT = 82;
/** Half a plank along the way, and half of it across. */
export const PLANK = { long: 1.7, wide: 1.9 };

export const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

/** [from, to, up]. The engine alone manages the first one only. */
const HILLS: [number, number, number][] = [[16, 36, 3.2], [56, 74, 5.4], [104, 128, 6.5], [134, 152, -6.5]];
export const DITCH = 94;
/** Here the wheels dig themselves in. */
export const SOFT: [number, number][] = [[42, 50], [112, 116]];

export function ground(x: number, z: number) {
  let y = 0;
  for (const [a, b, up] of HILLS) y += up * sm(a, b, x);
  y -= 1.9 * Math.exp(-(((x - DITCH) / 1.3) ** 4));
  // Mounds at one side: slow down, or stay on the other side.
  y += 1.35 * bell(x, 142, 2.2) * sm(0.2, 2, z) + 0.8 * bell(x, 27, 2.5) * sm(0.5, 2.2, -z);
  return y + 0.05 * Math.sin(x * 0.9 + z * 0.5) + 0.3 * Math.sin(x * 0.35 + z * 0.6) * sm(4.4, 6.8, Math.abs(z));
}
export const softness = (x: number) => Math.max(...SOFT.map(([a, b]) => sm(a - 0.5, a + 0.5, x) * (1 - sm(b - 0.5, b + 0.5, x))));

export interface Rock { x: number; z: number; r: number }
export const ROCKS: Rock[] = [
  { x: 24, z: 3.6, r: 0.8 }, { x: 78, z: -3.8, r: 0.9 }, { x: 100, z: 3.9, r: 0.8 }, { x: 131, z: -3.7, r: 0.9 }, { x: 157, z: 1.8, r: 0.9 }, { x: 160, z: -2.6, r: 1 },
];
/** Planks that lie ready next to the way, besides those on board. */
export const SPARE = [{ x: 38.5, z: 3.6 }, { x: 88.5, z: -3.4 }];

// The hull, seen from above: `u` goes from the stern (0) to the bow (1).
export const HULL = { back: -2.5, front: 2.5, helm: -1.2, rack: 0.55, winch: 1.35 };
const u = (lx: number) => Math.min(1, Math.max(0, (lx - HULL.back) / 5));
export const halfWidth = (at: number) => 1.22 * (at < 0.5 ? 0.8 + 0.2 * sm(0, 0.5, at) : Math.max(0, 1 - ((at - 0.5) / 0.5) ** 2.5) ** 0.75);
export const rim = (at: number) => 1.32 + 2 * Math.max(0, at - 0.4) ** 2 + 0.7 * Math.max(0, 0.35 - at) ** 2;
export const beam = (lx: number) => halfWidth(u(lx));
export const deck = (lx: number) => rim(u(lx)) - 0.27;
