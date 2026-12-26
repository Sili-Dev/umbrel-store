import { DISC, kit, W, type Plan } from './city.ts';
import type { CityEvent } from './events.ts';
import { smash } from './wreck.ts';
import { cap, gap, turnTo, type Battle, type Fighter, type Shot } from './sim.ts';

// The haunted fair: rides that nobody switched on, and nobody can switch off.

/** Where the coaster crosses the ground, how fast, how long the train is, and how often it comes by. */
export const RAIL = { z: 6.1, speed: 24, long: 10.5, times: 3 };
/** The big wheel once it is loose. */
export const WHEEL = { z: 2, r: 6.5, speed: 8.5, from: W + 8 };
/** How fast the carousel turns: always, and when it has gone mad. */
export const TURN = { calm: 0.35, mad: 3.4, fling: 1.8 };

export function buildFair(): Plan {
  const { house, lamp, sign, prop, done } = kit();
  // The carousel in the middle, and everything around it: ghost train, hall of mirrors, tower, and booths wherever there was room.
  house(0, -15.75, -12.25, 5.75, 3.25, 6, 1, [-19.4, -16]);
  house(1, 0.5, -13.4, 6, 2.1, 4, 1, [0.5]);
  house(3, 12.2, -7, 1.9, 1.9, 2.5, 1, [12.2]);
  house(2, 19.1, -12, 2.4, 3.5, 5, 1, [20, 18]);
  house(3, -19.7, -4.7, 1.8, 1.8, 3, 1, [-19.7]);
  house(3, -12.5, 11.6, 2.5, 1.8, 4, -1, [-12.5]);
  house(0, 0.5, 13.9, 3, 1.6, 2.5, -1, [0.5]);
  house(2, 14.5, 11.7, 2.5, 1.7, 3, -1, [14.5]);

  for (const [x, z] of [[-7.8, -13.8], [9, -13.6], [14.6, -12.4], [-8.4, -6.4], [17.4, -4.6], [9.4, -3.6], [-14.6, -2.4], [-19.6, 9.4], [-7.4, 9.6], [-6, 14.4], [7.4, 12.6], [19.6, 9.2]] as const) lamp(x, z);
  sign(-20, 6, -10.4), sign(-11.6, 6, -10.4), sign(-15.75, 6, -14.2), sign(-3.4, 4, -12.6), sign(4.4, 4, -12.6);
  sign(12.2, 2.5, -7.6), sign(19.1, 5, -10), sign(-19.7, 3, -5.2), sign(-12.5, 4, 12.2), sign(0.5, 2.5, 14.3), sign(14.5, 3, 12.3);

  // Bumper cars, prizes, and the horses of the carousel.
  prop('taxi', -12, 0, 0.4), prop('taxi', 12, 0, 0.2, Math.PI), prop('taxi', 17.5, 0, 1.4, 2.4), prop('taxi', -17, 0, 11.8, 1);
  prop('crate', -8.6, 0, -9.6), prop('crate', 8.6, 0, -8.4, 0.4), prop('crate', 6, 0, 9.8, 0.2), prop('crate', -15.6, 0, -6.4, -0.3);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6;
    prop('horse', DISC.x + Math.cos(a) * 3, 0, DISC.z + Math.sin(a) * 3, -a - Math.PI / 2);
  }
  prop('lamp', -5.8, 0, -8.8), prop('lamp', 9.6, 0, 9.6, Math.PI);
  prop('board', -15.75, 6, -9.6), prop('board', 0.5, 4, -14.6);
  prop('tank', -18.4, 6, -13), prop('tank', 5, 4, -14.4), prop('tank', 19.1, 5, -13.6);
  return done();
}

const onDisc = (f: { x: number; y: number; z: number }) => f.y < 0.3 && gap(f, DISC) < DISC.r;

/** The carousel: carries everybody on it round, and throws them off when it goes mad. */
export function stepFair(b: Battle, dt: number, blame: Fighter) {
  if (b.place !== 'fair') return;
  const e = b.event;
  const mad = e?.kind === 'carousel' && e.warn <= 0;
  const want = mad ? TURN.mad : e?.kind === 'carousel' ? 0.9 : b.show?.act === 3 ? TURN.calm * 2.4 : TURN.calm;
  b.spin += (want - b.spin) * Math.min(1, dt * 1.5);
  const a = b.spin * dt;
  b.disc = (b.disc + a) % (Math.PI * 2);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const round = (o: { x: number; z: number }) => {
    const [x, z] = [o.x - DISC.x, o.z - DISC.z];
    Object.assign(o, { x: DISC.x + x * c - z * s, z: DISC.z + x * s + z * c });
  };
  for (const p of b.props) if (p.kind === 'horse') {
    if (p.state === 'stand') round(p), (p.turn -= a);
    round(p.home);
    p.home.turn -= a;
  }
  for (const f of b.fighters) {
    if (f.sort === 'villain' || f.air || f.state === 'out' || !onDisc(f)) {
      b.dizzy.delete(f);
      continue;
    }
    round(f);
    f.heading += a;
    if (b.spin < TURN.fling || f.state === 'ko') continue;
    const t = (b.dizzy.get(f) ?? 0) + dt;
    b.dizzy.set(f, t);
    if (t < 0.45) continue;
    b.dizzy.delete(f);
    b.shout('flung', f.x, f.y + 1, f.z);
    b.hurt(f, 13, blame, { from: { x: DISC.x + (f.x - DISC.x) * 0.5, z: DISC.z + (f.z - DISC.z) * 0.5 - 0.01 }, push: 21, up: 9, down: true });
    f.dash = 0.35;
  }
  // Its horses come loose.
  if (mad && b.spin > TURN.fling && (b.gallop -= dt) <= 0) {
    b.gallop = 0.55;
    const way = 0.25 + b.rng() * (Math.PI - 0.5);
    const from = { x: DISC.x + Math.cos(way) * DISC.r, y: 1, z: DISC.z + Math.sin(way) * DISC.r };
    loose(b, 'horse', blame, from, way, 13, { dmg: 13, r: 0.8, t: 1.7, down: true });
    b.shout('gallop', from.x, 1, from.z);
  }
}
/** Something that starts elsewhere than at its owner, straight ahead. */
export function loose(b: Battle, kind: Shot['kind'], by: Fighter, from: { x: number; y: number; z: number }, a: number, speed: number, more: Partial<Shot>) {
  const s = b.shoot(kind, by, null, speed, { steer: 0, ...more });
  return Object.assign(s, from, { vx: Math.cos(a) * speed, vy: 0, vz: Math.sin(a) * speed });
}

/** The coaster: along the ground, then once more the other way. */
export function rideCoaster(b: Battle, e: CityEvent, dt: number, blame: Fighter) {
  if (e.ride === undefined) return;
  e.ride += e.dir * RAIL.speed * dt;
  for (const f of [...b.fighters]) {
    const back = (e.ride - f.x) * e.dir;
    if (f.sort === 'villain' || e.hits.has(f) || f.y > 2.3 || Math.abs(f.z - RAIL.z) > 1.15 + f.r || back < -0.4 || back > RAIL.long) continue;
    e.hits.add(f);
    b.hurt(f, 21, blame, { from: { x: f.x - e.dir * 2, z: RAIL.z + (f.z > RAIL.z ? -1 : 1) }, push: 16, up: 9, down: true });
  }
  for (const p of [...b.props]) if (p.state === 'stand' && p.y < 1 && p.kind !== 'horse' && Math.abs(p.z - RAIL.z) < 1.4 && Math.abs(p.x - e.ride) < 1.5) {
    b.vanish(p);
    b.shout('crash', p.x, 1, p.z);
  }
  if (e.ride * e.dir < W + RAIL.long + 6) return;
  if (!--e.again!) return void delete e.ride;
  e.dir = e.dir === 1 ? -1 : 1;
  e.hits.clear();
  b.shout('coaster', -e.dir * W, 1, RAIL.z, 1.6);
}
/** Seconds the whole ride takes. */
export const RIDE = (RAIL.times * (2 * W + RAIL.long + 12 + 12)) / RAIL.speed;

/** The big wheel rolls through, and comes back. */
export function rollWheel(b: Battle, e: CityEvent, dt: number, blame: Fighter) {
  if (e.ride === undefined) return;
  const before = Math.floor(e.ride / 3);
  e.ride += e.dir * WHEEL.speed * dt;
  if (Math.floor(e.ride / 3) !== before && Math.abs(e.ride) < W - 1) {
    b.shout('trundle', e.ride, 0, WHEEL.z, 1.4);
    smash(b, e.ride, 0, WHEEL.z, 13, 1.2);
  }
  for (const p of [...b.props]) if (p.state === 'stand' && p.y < 1 && p.kind !== 'horse' && Math.abs(p.z - WHEEL.z) < 1.8 && Math.abs(p.x - e.ride) < 2) {
    b.vanish(p);
    b.shout('crash', p.x, 1, p.z);
  }
  for (const f of [...b.fighters]) {
    if (f.sort === 'villain' || e.hits.has(f) || f.y > WHEEL.r * 2 || Math.abs(f.z - WHEEL.z) > 1 + f.r) continue;
    // As wide as a circle is up there.
    const up = cap(f.y + 0.9, 0, WHEEL.r * 2);
    if (Math.abs(f.x - e.ride) > Math.sqrt(WHEEL.r ** 2 - (WHEEL.r - up) ** 2) * 0.9 + f.r) continue;
    e.hits.add(f);
    b.hurt(f, 24, blame, { from: { x: f.x - e.dir * 2, z: WHEEL.z + (f.z > WHEEL.z ? -1.4 : 1.4) }, push: 16, up: 9, down: true });
  }
  if (e.ride * e.dir < WHEEL.from) return;
  if (!--e.again!) return void delete e.ride;
  e.dir = e.dir === 1 ? -1 : 1;
  e.hits.clear();
  b.shout('rebound', -e.dir * W, 3, WHEEL.z, 1.6);
}
export const ROLL = (4 * WHEEL.from) / WHEEL.speed;

/** Out of the ghost train, and after whoever is there. */
export function letGhosts(b: Battle, blame: Fighter) {
  const all = b.fighters.filter((f) => f.sort === 'hero' && f.state !== 'ko' && f.state !== 'out');
  for (let k = 0; k < 4 + Math.min(4, Math.floor(all.length / 2)); k++) {
    const at = all[k % Math.max(1, all.length)] ?? null;
    const from = { x: -18 + (k % 4) * 1.5, y: 1.6 + (k % 2), z: -8 };
    const s = loose(b, 'spook', blame, from, at ? turnTo(from, at) : 1.5, 4.6 + (k % 3) * 0.7, { dmg: 9, r: 0.6, t: 7.5, steer: 1.5, ghost: true });
    s.at = at;
  }
}
