// The floor plan. x goes right, z towards the sofa. Everything hangs so that the sofa can see it.

export const W = 32;
export const D = 18;
/** Half the thickness of somebody. */
export const BODY = 0.32;
export interface Spot { x: number; z: number }
export interface Block { x0: number; x1: number; z0: number; z1: number }

/** The wall across the middle, in two pieces. Things stand behind it, or people would vanish there. */
export const WALL = { z: 0.6, thick: 0.4, behind: 1.3, pieces: [[-12.6, -2.4], [2.4, 12.6]] as [number, number][] };
/** The places where a painting hangs, left to right, back wall first. `z` is the front of the wall. */
export const PLACES: Spot[] = [
  ...[-9.3, -3.3, 3.3, 9.3].map((x) => ({ x, z: -D / 2 })),
  ...[-10.2, -5, 5, 10.2].map((x) => ({ x, z: WALL.z + WALL.thick / 2 })),
];
export const WCS: (Block & { door: Spot })[] = [
  { x0: -W / 2, x1: -12.8, z0: -D / 2, z1: -5.8, door: { x: -14.4, z: -5.1 } },
  { x0: 12.8, x1: W / 2, z0: -D / 2, z1: -5.8, door: { x: 14.4, z: -5.1 } },
];
export const EXITS: Spot[] = [{ x: -11, z: 8.5 }, { x: 11, z: 8.5 }];
export const SHOP: Block & { at: Spot } = { x0: -2, x1: 2, z0: 6.6, z1: 7.8, at: { x: 0, z: 5.9 } };
export const STATUE = { x: 0, z: -4.2, r: 1.15 };
export const BENCHES: Block[] = [-6, 6].map((x) => ({ x0: x - 1.2, x1: x + 1.2, z0: 5.1, z1: 5.8 }));

export const SOLID: Block[] = [...WALL.pieces.map(([x0, x1]) => ({ x0, x1, z0: WALL.z - WALL.behind, z1: WALL.z + WALL.thick / 2 })), ...WCS, SHOP, ...BENCHES];

/** Pushes somebody out of everything they cannot walk through. */
export function keepOut(a: Spot) {
  a.x = Math.max(-W / 2 + BODY, Math.min(W / 2 - BODY, a.x));
  a.z = Math.max(-D / 2 + BODY, Math.min(D / 2 - BODY, a.z));
  for (const b of SOLID) {
    const [l, r, t, u] = [a.x - b.x0 + BODY, b.x1 + BODY - a.x, a.z - b.z0 + BODY, b.z1 + BODY - a.z];
    if (Math.min(l, r, t, u) <= 0) continue;
    // Not through the wall of the house.
    const ways: [number, () => void][] = [[l, () => (a.x -= l)], [r, () => (a.x += r)], [t, () => (a.z -= t)], [u, () => (a.z += u)]];
    const open = ways.filter((_, i) => [b.x0 > -W / 2, b.x1 < W / 2, b.z0 > -D / 2, b.z1 < D / 2][i]);
    open.sort((p, q) => p[0] - q[0])[0]![1]();
  }
  const d = Math.hypot(a.x - STATUE.x, a.z - STATUE.z);
  const r = STATUE.r + BODY;
  if (d < r) {
    const [nx, nz] = d > 0.001 ? [(a.x - STATUE.x) / d, (a.z - STATUE.z) / d] : [1, 0];
    a.x = STATUE.x + nx * r;
    a.z = STATUE.z + nz * r;
  }
}

const GAPS = [-14.3, 0, 14.3];
const MID = WALL.z - WALL.behind / 2;
/** The corners on the way from one place to another. `slip` keeps guests from all walking on the same line. */
export function route(from: Spot, to: Spot, slip = 0): Spot[] {
  const way: Spot[] = [];
  const back = (p: Spot) => p.z < MID;
  if (back(from) !== back(to)) {
    const x = GAPS.map((g) => ({ g, far: Math.abs(from.x - g) + Math.abs(to.x - g) })).sort((p, q) => p.far - q.far)[0]!.g + slip;
    const ends = [{ x, z: WALL.z - WALL.behind - 0.6 }, { x, z: WALL.z + 0.9 }];
    way.push(...(back(from) ? ends : ends.reverse()));
  }
  way.push(to);
  // Round the statue and the benches: a corner beside them.
  const out: Spot[] = [];
  let a = from;
  for (const b of way) {
    for (const o of [{ x: STATUE.x, z: STATUE.z, r: STATUE.r + 0.7 }, ...BENCHES.map((k) => ({ x: (k.x0 + k.x1) / 2, z: (k.z0 + k.z1) / 2, r: 1.8 })), { x: 0, z: 7.3, r: 2.4 }]) {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(dx, dz) || 1;
      const k = ((o.x - a.x) * dx + (o.z - a.z) * dz) / long;
      if (k <= 0 || k >= long) continue;
      const side = ((o.x - a.x) * dz - (o.z - a.z) * dx) / long;
      if (Math.abs(side) >= o.r || Math.hypot(b.x - o.x, b.z - o.z) < o.r) continue;
      const s = side > 0 ? -1 : 1;
      out.push({ x: o.x + (s * dz / long) * (o.r + 0.2), z: Math.min(D / 2 - 0.5, o.z - (s * dx / long) * (o.r + 0.2)) });
    }
    out.push(b);
    a = b;
  }
  return out;
}
