import { D, inside, platform, ROOF_DROP, W, type Block, type Hole, type House, type Prop } from './city.ts';
import { cap, type Battle, type Fighter } from './sim.ts';

// The city does not stay as it is: every now and then something happens, announced beforehand.

export type EventKind = 'subway' | 'tank' | 'crane' | 'roof';
export const EVENTS: Record<EventKind, string> = { subway: 'Die U-Bahn kommt!', tank: 'Der Wasserturm wackelt!', crane: 'Der Kran schwenkt!', roof: 'Das Dach bricht ein!' };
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
  const can = (Object.keys(EVENTS) as EventKind[]).filter((k) => (k !== 'tank' || towers.length) && (k !== 'roof' || roofs.length) && (k !== 'subway' || !b.holes.length));
  const kind = only ?? b.pick(can);
  const dir = b.rng() < 0.5 ? 1 : -1;
  const e: CityEvent = { kind, warn: WARN, left: 0, x: 0, z: 0, dir, hits: new Set() };
  if (kind === 'subway') Object.assign(e, { x: -dir * (8 + b.rng() * 4), z: 2.6 });
  if (kind === 'crane') Object.assign(e, { x: 0, z: -9 });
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
  b.event = e;
  b.shout('warn', e.x, e.house?.top ?? e.prop?.y ?? 1, e.z, EVENTS[kind], 1.8);
}

/** Who gets the blame. */
const culprit = (b: Battle) => b.fighters.find((f) => f.sort === 'magna') ?? b.city;

export function stepEvents(b: Battle, dt: number) {
  for (const h of b.houses) {
    if (h.sink <= 0) continue;
    const s = Math.min(h.sink, 3.2 * dt);
    h.sink -= s;
    h.top -= s;
    h.dy = -s;
    h.steps.at(-1)!.top = h.top;
  }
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
  if (e.block) {
    const a = ((20 - e.left) / 20) * Math.PI * 4;
    const x = -Math.cos(a) * 4.4;
    e.block.dx = x - e.block.x;
    e.block.x = x;
  }
  if (e.left <= 0) {
    if (e.hole) b.holes.splice(b.holes.indexOf(e.hole), 1);
    if (e.block) b.blocks.splice(b.blocks.indexOf(e.block), 1);
    b.event = null;
    b.nextEvent = EVERY;
  }
}

function happen(b: Battle, e: CityEvent) {
  if (e.kind === 'subway') {
    e.left = 22;
    e.hole = { x: e.x, z: e.z, hx: 3, hz: 1.7 };
    b.holes.push(e.hole);
    // What stood there is gone.
    for (const p of [...b.props]) if (p.y < 1 && p.state === 'stand' && inside(e.hole, p.x, p.z, 1)) b.vanish(p);
    e.train = e.x;
    b.shout('subway', e.x, 0, e.z, 'Tuuut!', 2);
    b.blast(culprit(b), e.x, 0, e.z, 3.4, 14, { push: 10, up: 10, down: true });
  }
  if (e.kind === 'crane') {
    e.left = 20;
    e.block = platform('crane', -4.4, e.z, 2.4, 1.9, 6.6);
    b.blocks.push(e.block);
    b.shout('crane', 0, 7, e.z);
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
    const h = e.house!;
    h.broken = true;
    h.sink = ROOF_DROP;
    // The upper awnings end in the air.
    b.blocks = b.blocks.filter((a) => a.house === undefined || b.houses[a.house] !== h || a.top < h.top - ROOF_DROP);
    h.steps = h.steps.filter((s, i) => i === h.steps.length - 1 || s.top < h.top - ROOF_DROP);
    b.shout('collapse', h.x, h.top, h.z, 'Krawumm!', 2.2);
    for (const f of [...b.fighters]) if (inside(h, f.x, f.z) && f.y > h.top - 1) b.hurt(f, 10, culprit(b), { from: { x: h.x, z: h.z }, down: true });
    for (let k = 0; k < 3; k++) b.rubble(h.x + (k - 1) * h.hx * 0.6, h.top, h.z + (b.rng() - 0.5) * h.hz);
  }
}
