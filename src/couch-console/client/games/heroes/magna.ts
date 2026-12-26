import { platform, type Block, type Hole } from './city.ts';
import { smash } from './wreck.ts';
import { startEvent } from './events.ts';
import { cap, gap, JUMP, newFighter, turnTo, type Battle, type Extra, type Fighter, type Input, type Who } from './sim.ts';

// Magna Carta, the magnetic diva. A fighter like the others, only larger, and with a show in three acts.

export const ACTS = ['Der Auftritt', 'Der Kostümwechsel', 'Die Zugabe'];
export const RING_WARN = 2;
export const RING = 9;
export const HOLD = 3;
export const PLATES = 5;
/** Seconds the whip lifts before it goes round, and then takes for it. */
export const WHIP = { warn: 1, round: 2.2, from: 2, to: 13 };

export interface Show {
  act: 1 | 2 | 3;
  /** Seconds of changing clothes; nothing hurts her then. */
  turn: number;
  /** Cars and tanks she wears. While there are any, little gets through. */
  plates: number;
  /** Seconds the core lies open. */
  open: number;
  /** The field that catches metal. */
  ring: { x: number; y: number; z: number; r: number; t: number } | null;
  ringWait: number;
  stolen: Fighter | null;
  whip: { a: number; t: number; hits: Set<Fighter> } | null;
  whipWait: number;
  leapWait: number;
  /** Seconds until she can do these again. */
  wait: Record<Extra, number>;
  /** Seconds to the next fan. */
  fan: number;
  fans: number;
  chunks: { block: Block; hole: Hole; x: number; top: number; t: number }[];
  heroes: number;
  /** Grows while somebody stays close to her; then she bristles, and it bursts. */
  crowd: number;
  pulse: number;
  touch: Map<Fighter, number>;
}
/** How far the burst reaches from her body, how long it is announced, and how long she puts up with company. */
export const AGAIN: Record<Extra, number> = { quake: 8, drag: 12, rain: 15 };
/** From how far the pull reaches, and how long it lasts. */
export const DRAG = { far: 12, long: 1.5 };
export const PULSE = { far: 2.6, warn: 0.75, after: 2.6 };

export const strength = (heroes: number) => Math.round(460 * heroes ** 1.27);

export function newShow(b: Battle, who: Who, heroes: number): Show {
  const m = newFighter(who, 1, 'magna', strength(heroes), 1.3, 4.4);
  Object.assign(m, { x: 0, z: -1.5, cool: 2 });
  b.fighters.push(m);
  return { act: 1, turn: 0, plates: 0, open: 0, ring: null, ringWait: 6, stolen: null, whip: null, whipWait: 3, leapWait: 0, wait: { quake: 5, drag: 8, rain: 12 }, fan: 9, fans: 0, chunks: [], heroes, crowd: 0, pulse: 0, touch: new Map() };
}
const diva = (b: Battle) => b.fighters.find((f) => f.sort === 'magna');
const limit = (m: Fighter, act: number) => m.max * [0.66, 0.33, 0][act - 1]!;

/** What gets through to her. She never skips an act. */
export function magnaHurt(b: Battle, m: Fighter, dmg: number) {
  const s = b.show!;
  if (s.turn > 0) return 0;
  if (s.plates > 0) dmg *= 0.45;
  else if (s.open > 0) dmg *= 1.5;
  return s.act < 3 ? Math.min(dmg, Math.max(0, m.hp - limit(m, s.act))) : dmg;
}
/** Every combination tears something off, and electricity frees what she holds. */
export function magnaCombo(b: Battle, m: Fighter, electric: boolean, size: number) {
  const s = b.show!;
  if (electric && s.stolen) release(b);
  if (electric && s.ring) s.ring = null;
  if (s.plates <= 0) return;
  s.plates = Math.max(0, s.plates - size);
  b.shout('plate', m.x, m.y + 4, m.z, 1.6);
  const p = b.rubble(cap(m.x + (b.rng() - 0.5) * 8, -20, 20), 0, cap(m.z + 3 + b.rng() * 2, -4, 8));
  p.y = b.floor(p.x, p.z, 0)?.top ?? 0;
  if (s.plates === 0) {
    s.open = 8;
    m.steady = 0;
    b.stun(m, 2.6);
    b.shout('open', m.x, m.y + 5, m.z, 2.2);
  }
}
function release(b: Battle) {
  const s = b.show!;
  if (!s.stolen) return;
  s.stolen.lost = 0;
  b.shout('free', s.stolen.x, s.stolen.y + 2, s.stolen.z);
  s.stolen = null;
}

export function stepMagna(b: Battle, dt: number) {
  const s = b.show!;
  const m = diva(b);
  if (!m) return;
  const less = (v: number) => Math.max(0, v - dt);
  s.ringWait = less(s.ringWait);
  s.whipWait = less(s.whipWait);
  s.leapWait = less(s.leapWait);
  for (const k of ['quake', 'drag', 'rain'] as const) s.wait[k] = less(s.wait[k]);
  if (s.stolen && s.stolen.lost <= 0) s.stolen = null;
  [m.r, m.h] = s.act === 2 ? [2.2, 8] : [1.3, 4.4];

  for (const c of s.chunks) {
    c.t += dt;
    const x = c.x + Math.sin(c.t * 0.5) * 1.6;
    const top = Math.min(c.top, c.t * 1.4) + Math.sin(c.t * 1.1 + c.x) * 0.15;
    Object.assign(c.block, { dx: x - c.block.x, dy: top - c.block.top, x, top });
  }
  if (b.over || m.state === 'ko') return;
  if (s.turn > 0) {
    if ((s.turn -= dt) <= 0) {
      s.turn = 0;
      if (s.act === 2) s.plates = PLATES;
    }
    return;
  }
  if (s.act < 3 && m.hp <= limit(m, s.act) + 0.01) return nextAct(b, m);
  if (s.open > 0 && (s.open -= dt) <= 0) {
    s.open = 0;
    s.plates = 3;
    b.shout('plate', m.x, m.y + 4, m.z, 1.4);
  }
  if ((s.fan -= dt) <= 0) {
    s.fan = 13;
    const now = b.fighters.filter((f) => f.sort === 'fan').length;
    for (let k = now; k < Math.min(now + 1 + Math.floor(s.heroes / 3), 2 + Math.ceil(s.heroes / 2)); k++) {
      const f = newFighter({ id: -100 - s.fans++, name: 'Fan', color: 7, human: false, hero: -2 }, 1, 'fan', 18, 0.5, 1.5);
      Object.assign(f, { x: k % 2 ? 4 : -4, z: -14.5, safe: 0.5 });
      b.fighters.push(f);
      b.shout('warp', f.x, 1, f.z);
    }
  }

  // Nobody just stands next to her.
  const awake = m.state === 'free' && s.open <= 0;
  const close = b.fighters.filter((f) => f.sort === 'hero' && f.state === 'free' && f.y < m.y + m.h && f.y + f.h > m.y && gap(f, m) < m.r + 2.1);
  s.crowd = close.length && awake ? s.crowd + dt * (0.75 + 0.25 * close.length) : Math.max(0, s.crowd - dt * 1.5);
  if (!awake) s.pulse = 0;
  else if (s.pulse > 0) {
    if ((s.pulse -= dt) <= 0) {
      s.pulse = s.crowd = 0;
      b.shout('pulse', m.x, m.y, m.z, m.r + PULSE.far);
      b.blast(m, m.x, m.y, m.z, m.r + PULSE.far, 21, { push: 16, up: 6, down: true });
    }
  } else if (s.crowd > PULSE.after && !m.air) {
    s.pulse = PULSE.warn;
    b.shout('bristle', m.x, m.y, m.z, m.r + PULSE.far);
  }
  for (const f of b.fighters) {
    if (f.sort !== 'hero') continue;
    const at = awake && close.includes(f) && gap(f, m) < m.r + f.r + 0.12;
    const t = (s.touch.get(f) ?? 0) + (at ? dt : -dt);
    if (t > 0.8) {
      b.shout('zap', f.x, f.y + 1.2, f.z, 1, { to: [m.x, m.y + m.h * 0.45, m.z] });
      b.hurt(f, 9, m, { push: 11 });
    }
    s.touch.set(f, t > 0.8 ? 0 : Math.max(0, t));
  }

  // The magnetic field follows her until it snaps shut.
  if (s.ring) {
    Object.assign(s.ring, { x: m.x, y: m.y, z: m.z });
    if (m.state !== 'free') s.ring = null;
    else if ((s.ring.t -= dt) <= 0) {
      s.ring = null;
      const e = b.fighters.filter((f) => f.team === 0 && f.hero?.metal && f.state !== 'ko' && f.state !== 'out' && !f.safe && gap(f, m) < RING).sort((p, q) => gap(p, m) - gap(q, m))[0];
      if (e) {
        e.lost = HOLD;
        s.stolen = e;
        b.shots = b.shots.filter((x) => !(x.by === e && (x.kind === 'hammer' || x.kind === 'shield')));
        b.shout('steal', e.x, e.y + 2, e.z, 1.5, { to: [m.x, m.y + 3, m.z] });
      }
    }
  }
  if (s.whip) {
    const w = s.whip;
    w.t += dt;
    const before = w.a;
    if (w.t > WHIP.warn) w.a += ((Math.PI * 2) / WHIP.round) * dt;
    for (const f of [...b.fighters]) {
      if (f.team === 1 || w.hits.has(f) || f.y > m.y + 1.3) continue;
      const d = gap(f, m);
      const a = turnTo(m, f);
      const off = Math.atan2(Math.sin(a - before), Math.cos(a - before));
      if (d < WHIP.from || d > WHIP.to || off < -0.05 || off > w.a - before + 0.1 || w.a === before) continue;
      w.hits.add(f);
      b.hurt(f, 20, m, { push: 12, up: 6, down: true });
    }
    if (w.t > WHIP.warn + WHIP.round || m.state !== 'free') s.whip = null;
  }

  const a = m.act;
  if (a?.move === 'drag' && !a.done) {
    // Everybody slides towards her; whoever runs or is behind a wall gets away.
    for (const f of b.fighters) {
      const d = gap(f, m);
      if (f.sort !== 'hero' || f.state === 'ko' || f.state === 'out' || d > DRAG.far || d < m.r + f.r + 0.3) continue;
      const pull = (f.hero!.metal ? 7.4 : 5.6) * (1 - (d / DRAG.far) * 0.45) * dt;
      f.x -= ((f.x - m.x) / d) * pull;
      f.z -= ((f.z - m.z) / d) * pull;
    }
  }
  if (!a || !a.done || a.n) return;
  a.n = 1;
  if (a.move === 'drag') {
    b.shout('pulse', m.x, m.y, m.z, m.r + PULSE.far + 0.6);
    b.blast(m, m.x, m.y, m.z, m.r + PULSE.far + 0.6, 22, { push: 17, up: 7, down: true });
    s.crowd = s.pulse = 0;
  }
  if (a.move === 'quake') {
    b.shout('quake', m.x, m.y, m.z, s.act === 2 ? 2.4 : 1.8);
    smash(b, m.x, m.y, m.z, 30, 3.4, m);
    b.rings.push({ x: m.x, y: m.y, z: m.z, r: 1, max: 13, speed: 11, dmg: 15, by: m, hits: new Set() });
  }
  if (a.move === 'sweep') {
    const c = m.charge;
    m.charge = 0;
    const r = (s.act === 2 ? 6 : 4.2) * (1 + c * 0.3);
    smash(b, m.x + Math.cos(m.heading) * r * 0.7, m.y + 1.5, m.z + Math.sin(m.heading) * r * 0.7, 34);
    b.shout('sweep', m.x, m.y + 1.2, m.z, r / 4);
    for (const e of [...b.foes(m)]) if (gap(e, m) < r + e.r && e.y < m.y + m.h && e.y + e.h > m.y && Math.cos(turnTo(m, e) - m.heading) > -0.1) b.hurt(e, 19 * (1 + c * 0.8), m, { push: 13 + c * 6, up: 5, down: true });
  }
  if (a.move === 'pull') {
    // The nearest metal flies at somebody.
    const list = b.props.filter((p) => p.state === 'stand' && p.kind !== 'rubble').sort((p, q) => gap(p, m) - gap(q, m)).slice(0, s.act === 2 ? 3 : 2);
    const heroes = b.foes(m).sort((p, q) => gap(p, m) - gap(q, m));
    list.forEach((p, i) => {
      const x = b.throwProp(p, m, heroes[i % Math.max(1, heroes.length)] ?? null, null, 0.62);
      Object.assign(x, { x: p.x, z: p.z, y: Math.max(p.y + 1.5, m.y + 2), t: 2.2, ghost: true, steer: 1.7 });
      const e = x.at;
      if (e) {
        const l = Math.hypot(e.x - x.x, e.y + 1 - x.y, e.z - x.z) || 1;
        Object.assign(x, { vx: ((e.x - x.x) / l) * 15, vy: ((e.y + 1 - x.y) / l) * 15, vz: ((e.z - x.z) / l) * 15 });
      }
    });
    if (!list.length) b.shoot('scrap', m, heroes[0] ?? null, 15, { dmg: 11, r: 0.8, t: 1.8 });
    b.shout('fling', m.x, m.y + 3, m.z);
  }
}

function nextAct(b: Battle, m: Fighter) {
  const s = b.show!;
  s.act++;
  Object.assign(s, { turn: 3, pulse: 0, crowd: 0, plates: 0, open: 0, ring: null, whip: null });
  release(b);
  Object.assign(m, { act: null, state: 'free', t: 0, mark: null, confuse: 0 });
  b.shout('act', m.x, m.y + 4, m.z, 2.6);
  b.blast(m, m.x, m.y, m.z, 7, 6, { push: 16, up: 7, down: true });
  // Everyone gets another chance.
  for (const f of b.fighters) {
    if (f.sort !== 'hero') continue;
    if (f.state === 'ko' || f.state === 'out') b.revive(f);
    else f.hp = Math.min(f.max, f.hp + f.max * 0.5);
  }
  if (s.act === 3) {
    for (const [x, z, top] of [[-11, 2.6, 2.2], [11, 2.6, 2.4], [0, 11, 2], [0, -10, 2.5]] as const) {
      const block = platform('chunk', x, z, 2.7, 1.8, 0);
      const hole = { x, z, hx: 2.5, hz: 1.6 };
      b.blocks.push(block);
      b.holes.push(hole);
      s.chunks.push({ block, hole, x, top, t: 0 });
      for (const p of [...b.props]) if (p.state === 'stand' && p.y < 1 && Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 3) b.vanish(p);
    }
  }
  if (!b.event) startEvent(b, s.act === 2 ? 'roof' : undefined);
}

export function control(b: Battle, m: Fighter, i: Input, dt: number) {
  const s = b.show!;
  void dt;
  if (b.over || s.turn > 0 || m.act) return;
  const face = (range: number) => {
    const e = b.aim(m, range, true);
    if (e) m.heading = turnTo(m, e);
    return e;
  };
  if (i.ult && m.ult >= 100) {
    m.ult = 0;
    b.begin(m, 'aria', 2.4, 0.5);
    b.shout('aria', m.x, m.y + 5, m.z, 2.2);
    // Three waves; whoever is in the air when one comes is safe.
    for (let k = 0; k < 3; k++) b.rings.push({ x: m.x, y: m.y, z: m.z, r: -5 - k * 6.5, max: 22, speed: 9.5, dmg: 13, by: m, hits: new Set() });
    return;
  }
  if (i.more && s.wait[i.more] <= 0 && !m.air) {
    s.wait[i.more] = AGAIN[i.more];
    s.pulse = 0;
    const heroes = b.foes(m).sort((p, q) => gap(p, m) - gap(q, m));
    if (i.more === 'quake') {
      face(12);
      b.begin(m, 'quake', 1.3, 0.75);
      b.shout('rumble', m.x, m.y, m.z);
      // The street opens where they stand now.
      for (const e of heroes.filter((e) => gap(e, m) < 14).slice(0, 4)) if (e.y < 0.6) b.zones.push({ kind: 'rift', x: Math.floor(e.x / 2) * 2 + 1, y: 0, z: Math.floor(e.z / 2) * 2 + 1, r: 1.5, wait: 1, long: 0.05, every: 9, next: 0, dmg: 12, by: m, power: null, down: true });
    }
    if (i.more === 'drag') {
      b.begin(m, 'drag', DRAG.long + 0.5, DRAG.long);
      b.shout('drag', m.x, m.y + 2, m.z, DRAG.far);
    }
    if (i.more === 'rain') {
      b.begin(m, 'rain', 1.3, 0.2);
      b.shout('rain', m.x, m.y + 4, m.z);
      for (let k = 0; k < 5 + Math.min(5, heroes.length); k++) {
        const e = heroes[k % Math.max(1, heroes.length)] ?? m;
        const far = k < heroes.length ? 0.8 : 4;
        const [x, z] = [cap(e.x + (b.rng() - 0.5) * 2 * far, -21, 21), cap(e.z + (b.rng() - 0.5) * 2 * far, -15, 15)];
        b.zones.push({ kind: 'scrapfall', x, y: b.floor(x, z, 99, true)?.top ?? 0, z, r: 2.1, wait: 1 + k * 0.22, long: 0.05, every: 9, next: 0, dmg: 17, by: m, power: null, down: true });
      }
    }
    return;
  }
  if (i.punch) {
    face(7);
    return b.begin(m, 'sweep', s.act === 2 ? 1.25 : 1.05, s.act === 2 ? 0.6 : 0.5, 0, 'punch');
  }
  if (i.jump && !m.air && s.leapWait <= 0) {
    s.leapWait = 4;
    const e = face(18);
    const d = e ? Math.min(14, gap(e, m)) : 5;
    const up = e && e.y > m.y + 2 ? JUMP * 1.85 : JUMP * 1.15;
    const long = (up / 26) * 2;
    b.begin(m, 'leap', long, long);
    Object.assign(m, { vy: up, air: true, on: null, vx: (Math.cos(m.heading) * d) / long, vz: (Math.sin(m.heading) * d) / long, dash: long, dive: true });
    b.shout('hop', m.x, m.y, m.z);
    return;
  }
  if (i.power && m.cool <= 0) {
    m.cool = 4.2;
    if (s.ringWait <= 0 && !s.stolen && b.fighters.some((f) => f.team === 0 && f.hero?.metal && f.state === 'free' && gap(f, m) < RING + 2)) {
      s.ringWait = 15;
      s.ring = { x: m.x, y: m.y, z: m.z, r: RING, t: RING_WARN };
      b.shout('ring', m.x, m.y + 4, m.z, 1.6);
      return b.begin(m, 'ring', 0.6, 0.3);
    }
    if (s.act === 3 && s.whipWait <= 0) {
      s.whipWait = 11;
      s.whip = { a: m.heading + Math.PI * 0.6, t: 0, hits: new Set() };
      b.shout('whip', m.x, m.y + 4, m.z, 1.7);
      return b.begin(m, 'whip', WHIP.warn + WHIP.round, 0.1);
    }
    b.shout('pull', m.x, m.y + 4, m.z);
    b.begin(m, 'pull', 1.2, 0.7);
  }
}
