import { inside, kit, platform, W, type Block, type Plan } from './city.ts';
import { cap, type Battle, type Fighter } from './sim.ts';

// The harbour in a storm: water between the piers, waves over the quay, freight in the air.

/** How deep whoever is at home in the water stands in it. */
export const DEEP = 1.3;
/** Seconds until a pier is mended. */
export const PIER_BACK = 16;
/** Where waves roll along: between the houses. */
export const QUAY = { from: -6, to: 10 };

export function buildHarbour(): Plan {
  const { plan, house, lamp, sign, prop, done } = kit();
  // The freighter along the quay behind, a tower of containers next to the big basin, containers on the left and
  // in the middle of the quay, the warehouse on the right, and the customs house.
  house(1, -9.5, -12, 7.5, 3.5, 4, 1, [-6]);
  house(2, 3.8, -10, 1.8, 2, 7.5, 1, [3.8, 3.8, 3.8]);
  house(2, -19.3, -4.4, 2.2, 1.6, 5, 1, [-19.9, -18.7]);
  house(2, -1, 11.2, 3, 1.5, 2.5, -1, [-1]);
  house(0, 17.75, 11.25, 3.75, 4.25, 5, -1, [19.5, 16.2]);
  house(3, 8.5, 13.5, 2, 2, 4, -1, [8.5]);

  plan.holes.push({ x: 15.25, z: -11, hx: 6.75, hz: 5, water: true }, { x: -15, z: 13, hx: 7, hz: 3, water: true });
  plan.blocks.push(platform('pier', 12, -11, 1.6, 5, 0), platform('pier', 18.4, -11, 1.6, 5, 0), platform('pier', -15, 13, 1.6, 3, 0));

  for (const [x, z] of [[-19.6, -13], [0, -13.6], [6.9, -13.8], [-14.6, -5.6], [9.4, -3.6], [20, -3.6], [-19.5, 7.4], [-6.4, 14], [4.4, 14.2], [12, 8], [3.6, 8.4]] as const) lamp(x, z);
  lamp(12, -14.4), lamp(18.4, -14.4), lamp(-15, 14.4);
  sign(-15.4, 4, -9.8), sign(-3.6, 4, -9.8), sign(-9.5, 4, -14.2), sign(3.8, 7.5, -10.4), sign(-19.3, 5, -5);
  sign(-2.4, 2.5, 11.9), sign(20, 5, 9), sign(15.4, 5, 13.8), sign(8.5, 4, 14.4);

  prop('taxi', -13, 0, 5.4), prop('taxi', 13, 0, 0.4, Math.PI);
  prop('crate', -10.4, 0, -4.4), prop('crate', 6.8, 0, -4.8, 0.4), prop('crate', 11.6, 0, 5.4, 0.2), prop('crate', -16.4, 0, 0.6, -0.3), prop('crate', 5.2, 0, 11), prop('crate', -6.2, 0, 9.4, 0.5);
  prop('lamp', -1.2, 0, -6.6), prop('lamp', 11.8, 0, 10.4, Math.PI);
  prop('board', -9.5, 4, -9.2), prop('board', 17.6, 5, 14.6);
  prop('tank', -12.6, 4, -12.6), prop('tank', 18.4, 5, 11.4);
  return done();
}

/** A wave from one side to the other. Jump, or be somewhere higher. */
export interface Surge {
  x: number;
  dir: 1 | -1;
  dmg: number;
  by: Fighter;
  hits: Set<Fighter>;
}
export const SURGE = { speed: 10, high: 1.15 };
export function surge(b: Battle, dir: 1 | -1, by: Fighter, dmg: number, later = 0) {
  b.surges.push({ x: -dir * (W + 4 + later * SURGE.speed), dir, dmg, by, hits: new Set() });
  if (!later) b.shout('surge', -dir * W, 1, 2, 2);
}

export function breakPier(b: Battle, p: Block) {
  if (!b.blocks.includes(p)) return;
  b.blocks.splice(b.blocks.indexOf(p), 1);
  b.lostPiers.push({ p, t: PIER_BACK });
  for (const o of [...b.props]) if (o.y < 1 && o.state === 'stand' && inside(p, o.x, o.z)) b.vanish(o);
  b.shout('pier', p.x, 0, p.z, 1.8);
}

export function stepWater(b: Battle, dt: number) {
  if (b.place === 'harbour' && (b.nextFlash -= dt) <= 0) {
    b.nextFlash = 7 + b.rng() * 11;
    b.shout('thunder', (b.rng() - 0.5) * 70, 20, -46, 0.6 + b.rng() * 0.8);
  }
  b.flood = Math.max(0, b.flood - dt);
  b.tide = cap(b.tide + (b.flood > 0 ? 0.9 : -0.5) * dt, 0, 1);
  for (const l of [...b.lostPiers]) {
    if ((l.t -= dt) > 0) continue;
    b.lostPiers.splice(b.lostPiers.indexOf(l), 1);
    b.blocks.push(l.p);
    b.shout('mend', l.p.x, 0, l.p.z, 2);
  }
  for (const f of b.fighters) if (b.tide > 0.4 && f.y < 0.4) f.wet = Math.max(f.wet, 1);
  for (const s of [...b.surges]) {
    s.x += s.dir * SURGE.speed * dt;
    for (const f of b.foes(s.by)) {
      if (s.hits.has(f) || f.sort === 'villain' || Math.abs(f.x - s.x) > 0.6 + f.r || f.y > SURGE.high || f.z < QUAY.from || f.z > QUAY.to) continue;
      s.hits.add(f);
      f.wet = 6;
      b.shout('wash', f.x, f.y + 1, f.z);
      b.hurt(f, s.dmg, s.by, { from: { x: f.x - s.dir, z: f.z }, push: 13, up: 5, down: true });
    }
    if (s.x * s.dir > W + 5) b.surges.splice(b.surges.indexOf(s), 1);
  }
}
