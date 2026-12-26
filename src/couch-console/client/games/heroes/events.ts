import { CRANE, D, DISC, inside, platform, W, type Block, type Hole, type House, type Prop } from './city.ts';
import { letGhosts, RAIL, RIDE, rideCoaster, ROLL, rollWheel, WHEEL } from './fair.ts';
import { breakPier, surge } from './harbour.ts';
import { collapse, smash } from './wreck.ts';
import type { PlaceId } from './villains.ts';
import { cap, type Battle, type Fighter } from './sim.ts';

// The city does not stay as it is: every now and then something happens, announced beforehand.

export type EventKind = 'subway' | 'tank' | 'crane' | 'roof' | 'cargo' | 'wave' | 'pier' | 'flood' | 'coaster' | 'wheel' | 'carousel' | 'ghosts';
export const EVENTS: Record<EventKind, string> = { subway: 'Die U-Bahn kommt!', tank: 'Der Wasserturm wackelt!', crane: 'Der Kran schwenkt!', roof: 'Das Dach bricht ein!', cargo: 'Ein Container schwenkt!', wave: 'Eine Riesenwelle kommt!', pier: 'Der Steg bricht!', flood: 'Das Wasser steigt!', coaster: 'Die Achterbahn kommt!', wheel: 'Das Riesenrad reißt sich los!', carousel: 'Das Karussell dreht durch!', ghosts: 'Die Geister sind los!' };
/** What can happen where. */
export const HAPPENS: Record<PlaceId, EventKind[]> = { broadway: ['subway', 'tank', 'crane', 'roof'], harbour: ['cargo', 'wave', 'pier', 'flood', 'tank', 'roof'], fair: ['coaster', 'wheel', 'carousel', 'ghosts', 'coaster', 'wheel', 'tank', 'roof'] };
/** The container on its rope: how far it swings to both sides, how long, and where. */
export const CARGO = { far: 15, long: 16, z: 2, high: 2.4 };
export const WARN = 3;
export const EVERY = 35;
const TRAIN = 26;

export interface CityEvent {
  kind: EventKind;
  /** Seconds until it happens, then how long it still lasts. */
  warn: number;
  left: number;
  x: number;
  z: number;
  hole?: Hole;
  /** Where the front of the train is, and where it goes. */
  train?: number;
  /** Where the coaster or the big wheel is, and how often it still comes by. */
  ride?: number;
  again?: number;
  dir: 1 | -1;
  hits: Set<Fighter>;
  block?: Block;
  house?: House;
  prop?: Prop;
}

/** Starts one that is possible right now. */
export function startEvent(b: Battle, only?: EventKind) {
  const towers = b.props.filter((p) => p.kind === 'tank' && p.state === 'stand');
  const roofs = b.houses.filter((h) => !h.broken);
  const can = HAPPENS[b.place].filter((k) => (k !== 'tank' || towers.length) && (k !== 'roof' || roofs.length) && (k !== 'subway' || !b.holes.some((h) => !h.slab)));
  const piers = b.blocks.filter((k) => k.kind === 'pier');
  const kind = only ?? b.pick(can.filter((k) => k !== 'pier' || piers.length));
  const dir = b.rng() < 0.5 ? 1 : -1;
  const e: CityEvent = { kind, warn: WARN, left: 0, x: 0, z: 0, dir, hits: new Set() };
  if (kind === 'subway') Object.assign(e, { x: -dir * (8 + b.rng() * 4), z: 2.6 });
  if (kind === 'crane') Object.assign(e, { x: CRANE.x, z: CRANE.z });
  if (kind === 'tank') {
    e.prop = b.pick(towers);
    if (!e.prop) return;
    Object.assign(e, { x: e.prop.x, z: e.prop.z });
  }
  if (kind === 'roof') {
    e.house = b.pick(roofs);
    if (!e.house) return;
    Object.assign(e, { x: e.house.x, z: e.house.z });
  }
  if (kind === 'cargo') Object.assign(e, { x: -dir * CARGO.far, z: CARGO.z });
  if (kind === 'wave') Object.assign(e, { x: -dir * (W - 1), z: 2 });
  if (kind === 'coaster') Object.assign(e, { x: -dir * (W - 1), z: RAIL.z });
  if (kind === 'wheel') Object.assign(e, { x: -dir * (W - 1), z: WHEEL.z });
  if (kind === 'carousel') Object.assign(e, { x: DISC.x, z: DISC.z });
  if (kind === 'ghosts') Object.assign(e, { x: -15.7, z: -7.6 });
  if (kind === 'flood') Object.assign(e, { x: 0, z: 9 });
  if (kind === 'pier') {
    // Rather one with somebody on it.
    e.block = piers.find((p) => b.fighters.some((f) => inside(p, f.x, f.z))) ?? b.pick(piers);
    if (!e.block) return;
    Object.assign(e, { x: e.block.x, z: e.block.z });
  }
  b.event = e;
  b.shout('warn', e.x, e.house?.top ?? e.prop?.y ?? 1, e.z, 1.8, { id: kind });
}

/** Who gets the blame. */
const culprit = (b: Battle) => b.fighters.find((f) => f.sort === 'villain') ?? b.city;

export function stepEvents(b: Battle, dt: number) {
  const e = b.event;
  if (!e) {
    if ((b.nextEvent -= dt) <= 0) startEvent(b);
    return;
  }
  if (e.warn > 0) {
    if ((e.warn -= dt) <= 0) happen(b, e);
    return;
  }
  e.left -= dt;
  if (e.train !== undefined) {
    e.train += e.dir * TRAIN * dt;
    for (const f of [...b.fighters]) {
      const back = (e.train - f.x) * e.dir;
      if (e.hits.has(f) || f.y > 2.6 || Math.abs(f.z - e.z) > 1.5 + f.r || back < -0.5 || back > 13 || (f.x - e.x) * e.dir < -1) continue;
      e.hits.add(f);
      b.hurt(f, 20, culprit(b), { from: { x: f.x - e.dir * 2, z: e.z + (f.z > e.z ? -1 : 1) }, push: 15, up: 9, down: true });
    }
    if (Math.abs(e.train) > W + 16) delete e.train;
  }
  if (e.kind === 'coaster') rideCoaster(b, e, dt, culprit(b));
  if (e.kind === 'wheel') rollWheel(b, e, dt, culprit(b));
  if (e.kind === 'cargo' && e.block) swing(b, e, e.block);
  else if (e.kind === 'crane' && e.block) {
    const a = ((20 - e.left) / 20) * Math.PI * 4;
    const x = CRANE.x - Math.cos(a) * CRANE.far;
    e.block.dx = x - e.block.x;
    e.block.x = x;
  }
  if (e.left <= 0) {
    if (e.hole) b.holes.splice(b.holes.indexOf(e.hole), 1);
    if (e.kind === 'cargo' && e.block) {
      // The rope breaks.
      b.shout('crash', e.block.x, 1, e.block.z, 2);
      b.blast(culprit(b), e.block.x, 0, e.block.z, 3.4, 18, { push: 12, up: 6, down: true });
      smash(b, e.block.x, 0.5, e.block.z, 60, 2.6);
    }
    if (e.block && e.kind !== 'pier') b.blocks.splice(b.blocks.indexOf(e.block), 1);
    b.event = null;
    b.nextEvent = EVERY;
  }
}

function swing(b: Battle, e: CityEvent, c: Block) {
  const a = (1 - e.left / CARGO.long) * Math.PI * 4;
  const x = -e.dir * Math.cos(a) * CARGO.far;
  const before = Math.sign(c.dx);
  c.dx = x - c.x;
  c.x = x;
  // On the way back it counts again.
  if (before && Math.sign(c.dx) !== before) e.hits.clear();
  const speed = Math.abs(Math.sin(a));
  for (const f of [...b.fighters]) {
    if (f.sort === 'villain' || e.hits.has(f) || speed < 0.35 || f.y > c.top - 0.6 || f.y + f.h < c.top - CARGO.high || !inside(c, f.x, f.z, f.r)) continue;
    e.hits.add(f);
    b.hurt(f, 10 + 12 * speed, culprit(b), { from: { x: f.x - Math.sign(c.dx), z: f.z + (c.z - f.z) * 0.4 }, push: 9 + speed * 9, up: 7, down: true });
  }
}

function happen(b: Battle, e: CityEvent) {
  if (e.kind === 'cargo') {
    e.left = CARGO.long;
    e.block = platform('cargo', e.x, e.z, 2.6, 1.25, 3);
    b.blocks.push(e.block);
    b.shout('crane', e.x, 4, e.z);
  }
  if (e.kind === 'coaster') {
    Object.assign(e, { left: RIDE, ride: -e.dir * (W + 6), again: RAIL.times });
    b.shout('coaster', e.x, 1, e.z, 1.8);
  }
  if (e.kind === 'wheel') {
    Object.assign(e, { left: ROLL, ride: -e.dir * WHEEL.from, again: 2 });
    b.shout('rollout', e.x, 4, e.z, 2);
  }
  if (e.kind === 'carousel') {
    e.left = 7;
    b.gallop = 1.2;
    b.shout('whirl', DISC.x, 1, DISC.z, 2);
  }
  if (e.kind === 'ghosts') {
    e.left = 6;
    letGhosts(b, culprit(b));
    b.shout('ghosts', e.x, 2, e.z, 1.8);
  }
  if (e.kind === 'wave') {
    e.left = 5;
    surge(b, e.dir, culprit(b), 15);
  }
  if (e.kind === 'pier') {
    e.left = 1;
    breakPier(b, e.block!);
  }
  if (e.kind === 'flood') {
    e.left = 10;
    b.flood = 10;
    b.shout('flood', 0, 1, 10, 2);
  }
  if (e.kind === 'subway') {
    e.left = 22;
    e.hole = { x: e.x, z: e.z, hx: 3, hz: 1.7 };
    for (const x of b.slabs) if (x.hole && inside(e.hole, x.x, x.z, 1)) x.t = 0;
    b.holes.push(e.hole);
    // What stood there is gone.
    for (const p of [...b.props]) if (p.y < 1 && p.state === 'stand' && inside(e.hole, p.x, p.z, 1)) b.vanish(p);
    e.train = e.x;
    b.shout('subway', e.x, 0, e.z, 2);
    b.blast(culprit(b), e.x, 0, e.z, 3.4, 14, { push: 10, up: 10, down: true });
  }
  if (e.kind === 'crane') {
    e.left = 20;
    e.block = platform('crane', CRANE.x - CRANE.far, e.z, 2.4, 1.9, 6.6);
    b.blocks.push(e.block);
    b.shout('crane', CRANE.x, 7, e.z);
  }
  if (e.kind === 'tank') {
    e.left = 1;
    // Towards the middle of the crossing.
    if (e.prop!.state === 'stand') b.topple(e.prop!, Math.atan2(2 - e.z, -e.x), culprit(b));
    const f = e.prop!.fall;
    if (f) Object.assign(f, { x: cap(e.x * 0.4, -W, W), z: cap(2, -D, D) });
  }
  if (e.kind === 'roof') {
    e.left = 1.2;
    collapse(b, e.house!);
  }
}
