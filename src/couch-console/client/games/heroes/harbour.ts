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
  // The warehouse, a tower of containers, the freighter with its low deck, more containers, and the customs house.
  house(0, -16.9, -11, 4.6, 4.5, 5, 1, [-19.4, -16]);
  house(2, -8.8, -12.2, 1.9, 3.3, 7.5, 1, [-8.8, -8.8, -8.8]);
  house(1, 14, -10.5, 7.5, 5, 4, 1, [17.5]);
  house(2, -19.2, 13, 2.3, 3, 5, -1, [-19.2, -19.2]);
  house(2, -12.9, 13.4, 2.2, 2.6, 2.5, -1, [-12.9]);
  house(3, 15.7, 12.8, 5.8, 3.2, 4, -1, [13]);

  plan.holes.push({ x: 0, z: -11.3, hx: 5.9, hz: 4.7, water: true }, { x: 0, z: 13.2, hx: 8.6, hz: 2.8, water: true });
  plan.blocks.push(platform('pier', 0, -11.3, 1.7, 4.7, 0), platform('pier', -4.6, 13.2, 1.5, 2.8, 0), platform('pier', 4.6, 13.2, 1.5, 2.8, 0));

  for (const x of [-19.5, -9.5, 9.2, 19.8]) lamp(x, -2.2);
  for (const x of [-19.5, -7.2, 7.2, 19.5]) lamp(x, 7.4);
  lamp(0, -14.8), lamp(-4.6, 14.9), lamp(4.6, 14.9);
  sign(-20, 5, -7.8), sign(-13.8, 5, -13.6), sign(-8.8, 7.5, -10.4);
  sign(20, 4, -6.8), sign(8, 4, -6.8), sign(14, 4, -13.6);
  sign(-19.2, 5, 11.6), sign(-12.9, 2.5, 14.4), sign(19.5, 4, 11.4), sign(11.5, 4, 14.2);

  prop('taxi', -13, 0, 5.4), prop('taxi', 13, 0, 0.4, Math.PI);
  prop('crate', -8.4, 0, -3.6), prop('crate', 6.6, 0, -4.4, 0.4), prop('crate', 16.5, 0, 5.6, 0.2), prop('crate', -17, 0, 0.6, -0.3), prop('crate', 10.2, 0, 8), prop('crate', -10.4, 0, 8.2, 0.5);
  prop('lamp', -4.8, 0, -5.4), prop('lamp', 5, 0, 9.2, Math.PI);
  prop('board', -16.5, 5, -7.3), prop('board', 16, 4, -6.3), prop('board', -18.6, 5, 14.6), prop('board', 15, 4, 14.6);
  prop('tank', -18.8, 5, -12), prop('tank', 11, 4, -11.5), prop('tank', 18.4, 4, 13.4);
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
