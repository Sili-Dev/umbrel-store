import { D, DISC, inside, ROOF_DROP, W, type Hole, type House } from './city.ts';
import { cap, gap, type Battle, type Fighter } from './sim.ts';

// Streets and houses go to pieces under hard blows. The street heals again, the houses do not.

/** The street in slabs of two by two metres. */
export const SLAB = 2;
/** Blows a slab and a house stand. */
const SLAB_HP = 40;
const HOUSE_HP = 210;
/** Seconds a slab stays away. */
export const MEND = 14;
/** With more of them there would be nowhere left to run. */
const MOST = 5;
/** What is left of a house at last. */
export const RUIN = 1.1;

export interface Slab {
  x: number;
  z: number;
  /** 0 is whole, 1 breaks. */
  worn: number;
  hole: Hole | null;
  t: number;
}
/** A piece torn out of a wall: `down` metres below the roof. */
export interface Dent {
  x: number;
  z: number;
  down: number;
  /** Which way the wall looks. */
  nx: number;
  nz: number;
  size: number;
}

const slabAt = (b: Battle, x: number, z: number) => {
  const [sx, sz] = [Math.floor(x / SLAB) * SLAB + 1, Math.floor(z / SLAB) * SLAB + 1];
  let s = b.slabs.find((s) => s.x === sx && s.z === sz);
  if (!s) b.slabs.push((s = { x: sx, z: sz, worn: 0, hole: null, t: 0 }));
  return s;
};

/** Something hits hard at (x, y, z). `reach` is how far it cracks the street; 0 only hurts walls. */
export function smash(b: Battle, x: number, y: number, z: number, force: number, reach = 0, by: Fighter | null = null) {
  for (const h of b.houses) if (y < h.top + 0.4 && inside(h, x, z, 1.5)) hitHouse(b, h, x, y, z, force);
  if (!reach || y > 1.2) return;
  for (let i = Math.floor((x - reach) / SLAB); i <= Math.floor((x + reach) / SLAB); i++)
    for (let k = Math.floor((z - reach) / SLAB); k <= Math.floor((z + reach) / SLAB); k++) {
      const at = { x: i * SLAB + 1, z: k * SLAB + 1 };
      const far = gap(at, { x, z });
      if (far > reach + 0.7) continue;
      // Nobody digs their own grave.
      const own = by && by.y < 1.2 && Math.abs(by.x - at.x) < 1.35 && Math.abs(by.z - at.z) < 1.35;
      wear(b, at.x, at.z, (force / SLAB_HP) * (1 - (far / (reach + 1)) * 0.6), !own);
    }
}
function wear(b: Battle, x: number, z: number, n: number, breaks: boolean) {
  if (Math.abs(x) > W || Math.abs(z) > D || b.houses.some((h) => inside(h, x, z, 0.9))) return;
  if (b.holes.some((h) => !h.slab && inside(h, x, z, 1))) return;
  if (b.place === 'fair' && gap({ x, z }, DISC) < DISC.r + 1.4) return;
  const s = slabAt(b, x, z);
  if (s.hole) return;
  s.worn = breaks ? s.worn + n : Math.min(0.9, s.worn + n);
  s.t = 30;
  if (s.worn < 1) return;
  if (b.slabs.filter((o) => o.hole).length >= MOST) {
    s.worn = 0.9;
    return;
  }
  s.worn = 1;
  s.t = MEND;
  s.hole = { x: s.x, z: s.z, hx: 1, hz: 1, slab: true };
  b.holes.push(s.hole);
  for (const p of [...b.props]) if (p.y < 1 && p.state === 'stand' && inside(s.hole, p.x, p.z, 0.3)) b.vanish(p);
  b.shout('pit', s.x, 0, s.z);
}

function hitHouse(b: Battle, h: House, x: number, y: number, z: number, force: number) {
  if (h.stage >= 2 || h.sink > 0) return;
  // The nearest wall.
  const [px, pz] = [h.hx - Math.abs(x - h.x), h.hz - Math.abs(z - h.z)];
  const wide = px > pz;
  const n = { nx: wide ? 0 : Math.sign(x - h.x) || 1, nz: wide ? Math.sign(z - h.z) || 1 : 0 };
  const at = { x: wide ? cap(x, h.x - h.hx + 0.7, h.x + h.hx - 0.7) : h.x + n.nx * h.hx, z: wide ? h.z + n.nz * h.hz : cap(z, h.z - h.hz + 0.7, h.z + h.hz - 0.7) };
  if (force >= 8) {
    const dent: Dent = { ...at, ...n, down: Math.max(0.5, h.top - Math.max(0.7, y)), size: cap(0.5 + force * 0.035, 0.6, 1.7) };
    const near = h.dents.find((d) => Math.hypot(d.x - dent.x, d.z - dent.z, d.down - dent.down) < 0.9);
    if (near) near.size = Math.min(2, near.size + 0.25);
    else h.dents.push(dent);
    if (h.dents.length > 14) h.dents.shift();
    b.shout('wall', at.x, h.top - dent.down, at.z, dent.size, { id: String(b.houses.indexOf(h)), way: [n.nx, n.nz] });
  }
  h.hp -= force;
  if (h.hp <= 0) collapse(b, h);
}

/** One storey less; the second time only rubble remains. */
export function collapse(b: Battle, h: House) {
  if (h.stage >= 2) return;
  h.stage++;
  h.broken = true;
  h.hp = HOUSE_HP;
  const low = h.stage === 2 ? RUIN : Math.max(RUIN + 0.4, h.top - ROOF_DROP);
  h.sink = h.top - low;
  // The upper awnings end in the air.
  b.blocks = b.blocks.filter((a) => a.house === undefined || b.houses[a.house] !== h || (h.stage < 2 && a.top < low));
  h.steps = h.steps.filter((s, i) => i === h.steps.length - 1 || (h.stage < 2 && s.top < low));
  b.shout('collapse', h.x, h.top, h.z, 2.2, { id: String(b.houses.indexOf(h)) });
  const by = b.fighters.find((f) => f.sort === 'villain') ?? b.city;
  for (const f of [...b.fighters]) if (f.sort !== 'villain' && inside(h, f.x, f.z) && f.y > h.top - 1) b.hurt(f, 10, by, { from: { x: h.x, z: h.z }, down: true });
  for (let k = 0; k < 3; k++) b.rubble(h.x + (k - 1) * h.hx * 0.6, h.top, h.z + (b.rng() - 0.5) * h.hz);
}

export function stepWrecks(b: Battle, dt: number) {
  for (const h of b.houses) {
    if (h.sink <= 0) continue;
    const s = Math.min(h.sink, 3.2 * dt);
    // What shines on the roof comes along.
    for (const l of b.lights) if (l.kind === 'sign' && inside(h, l.x, l.z)) l.y -= s;
    h.sink -= s;
    h.top -= s;
    h.dy = -s;
    h.steps.at(-1)!.top = h.top;
  }
  for (const s of [...b.slabs]) {
    if ((s.t -= dt) > 0) continue;
    if (s.hole) {
      b.holes.splice(b.holes.indexOf(s.hole), 1);
      b.shout('mend', s.x, 0, s.z);
    }
    b.slabs.splice(b.slabs.indexOf(s), 1);
  }
}
