import { platform, type Block, type Hole } from './city.ts';
import { startEvent } from './events.ts';
import { smash } from './wreck.ts';
import { cap, gap, JUMP, newFighter, turnTo, type Act, type Battle, type Extra, type Fighter, type Input, type Who } from './sim.ts';
import { krakenRules } from './kraken.ts';
import { magnaRules } from './magna.ts';
import { jackpotRules, type Reel } from './jackpot.ts';
import { VILLAINS, type VillainId } from './villains.ts';

// What all villains have in common: a fighter like the others, only larger, and with a show in three acts.

export const PLATES = 5;
/** Seconds the whip lifts before it goes round, and then takes for it. */
export const WHIP = { warn: 1, round: 2.2, from: 2, to: 13 };

/** What only this one does. */
export interface Rules {
  /** For each act: metres per second, how quickly that changes, how fast it turns, its radius and height. */
  speed: [number, number, number];
  grip: [number, number, number];
  turn: [number, number, number];
  size: [[number, number], [number, number], [number, number]];
  /** How hard it hits compared to the others, found by letting computers play. */
  force: number;
  /** Where its helpers appear. */
  fans: [number, number][];
  /** What it does all the time. */
  step(b: Battle, m: Fighter, s: Show, dt: number): void;
  /** A move takes effect. */
  done(b: Battle, m: Fighter, s: Show, a: Act): void;
  extra(b: Battle, m: Fighter, s: Show, k: Extra, heroes: Fighter[]): void;
  power(b: Battle, m: Fighter, s: Show, heroes: Fighter[]): void;
  ult(b: Battle, m: Fighter, s: Show): void;
  /** Lets go of whatever it holds. */
  release(b: Battle, s: Show): void;
  act(b: Battle, m: Fighter, s: Show): void;
  /** How much of a blow counts. */
  weak?(b: Battle, m: Fighter, power: string | null): number;
  /** Something hit it; and a button was pressed while it was busy. */
  struck?(b: Battle, m: Fighter, s: Show, dmg: number): void;
  during?(b: Battle, m: Fighter, s: Show, i: Input): void;
  /** Whether a computer would do this now. */
  wise(b: Battle, m: Fighter, k: Extra, near: number): boolean;
}
export const rulesOf = (id: VillainId): Rules => ({ magna: magnaRules, kraken: krakenRules, jackpot: jackpotRules })[id];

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
  wait: Partial<Record<Extra, number>>;
  /** Seconds to the next fan. */
  fan: number;
  fans: number;
  /** Whom it holds up in the air, for how long, and how much it takes until it lets go. */
  held: { f: Fighter; t: number; hp: number } | null;
  /** The wheel of fortune while it turns. */
  reel: Reel | null;
  chunks: { block: Block; hole: Hole; x: number; top: number; t: number }[];
  heroes: number;
  /** Grows while somebody stays close to her; then she bristles, and it bursts. */
  crowd: number;
  pulse: number;
  touch: Map<Fighter, number>;
}
/** How far the burst reaches from the body, how long it is announced, and how much company is put up with. */
export const PULSE = { far: 2.6, warn: 0.75, after: 2.6 };
export const strength = (heroes: number) => Math.round(460 * heroes ** 1.27);

export function newShow(b: Battle, who: Who, heroes: number): Show {
  const m = newFighter(who, 1, 'villain', strength(heroes), 1.3, 4.4);
  Object.assign(m, { x: 0, z: -1.5, cool: 2 });
  b.fighters.push(m);
  const wait = Object.fromEntries(Object.entries(VILLAINS[b.villain].extras).map(([k, x]) => [k, x.first]));
  return { act: 1, turn: 0, plates: 0, open: 0, ring: null, ringWait: 6, stolen: null, whip: null, whipWait: 3, leapWait: 0, wait, fan: 9, fans: 0, held: null, reel: null, chunks: [], heroes, crowd: 0, pulse: 0, touch: new Map() };
}
export const villainOf = (b: Battle) => b.fighters.find((f) => f.sort === 'villain');
const limit = (m: Fighter, act: number) => m.max * [0.66, 0.33, 0][act - 1]!;

/** What gets through. No act is ever skipped. */
export function villainHurt(b: Battle, m: Fighter, dmg: number, power: string | null) {
  const s = b.show!;
  if (s.turn > 0) return 0;
  dmg *= rulesOf(b.villain).weak?.(b, m, power) ?? 1;
  // The wheel stands out above the armour.
  rulesOf(b.villain).struck?.(b, m, s, dmg);
  if (s.plates > 0) dmg *= 0.45;
  else if (s.open > 0) dmg *= 1.5;
  if (s.act < 3) dmg = Math.min(dmg, Math.max(0, m.hp - limit(m, s.act)));
  if (s.held && (s.held.hp -= dmg) <= 0) rulesOf(b.villain).release(b, s);
  return dmg;
}
/** Every combination tears something off, and electricity frees who or what is held. */
export function villainCombo(b: Battle, m: Fighter, electric: boolean, size: number) {
  const s = b.show!;
  if (electric) rulesOf(b.villain).release(b, s);
  rulesOf(b.villain).struck?.(b, m, s, 999);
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
export function stepVillain(b: Battle, dt: number) {
  const s = b.show!;
  const m = villainOf(b);
  const rules = rulesOf(b.villain);
  if (!m) return;
  const less = (v: number) => Math.max(0, v - dt);
  s.ringWait = less(s.ringWait);
  s.whipWait = less(s.whipWait);
  s.leapWait = less(s.leapWait);
  for (const k of Object.keys(s.wait) as Extra[]) s.wait[k] = less(s.wait[k]!);
  [m.r, m.h] = rules.size[s.act - 1]!;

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
      const [x, z] = rules.fans[k % rules.fans.length]!;
      Object.assign(f, { x, z, safe: 0.5 });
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

  rules.step(b, m, s, dt);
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
  if (!a || !a.done || a.n) return;
  a.n = 1;
  if (a.move === 'sweep') {
    const c = m.charge;
    m.charge = 0;
    const r = (s.act === 2 ? 6 : 4.2) * (1 + c * 0.3);
    smash(b, m.x + Math.cos(m.heading) * r * 0.7, m.y + 1.5, m.z + Math.sin(m.heading) * r * 0.7, 34);
    b.shout('sweep', m.x, m.y + 1.2, m.z, r / 4, { id: b.villain });
    for (const e of [...b.foes(m)]) if (gap(e, m) < r + e.r && e.y < m.y + m.h && e.y + e.h > m.y && Math.cos(turnTo(m, e) - m.heading) > -0.1) b.hurt(e, 19 * (1 + c * 0.8), m, { push: 13 + c * 6, up: 5, down: true });
  }
  rules.done(b, m, s, a);
}

/** Everybody around slides towards it; whoever runs or is behind a wall gets away. */
export function drawIn(b: Battle, m: Fighter, far: number, pull: (f: Fighter) => number, dt: number) {
  for (const f of b.fighters) {
    const d = gap(f, m);
    if (f.sort !== 'hero' || f.state === 'ko' || f.state === 'out' || d > far || d < m.r + f.r + 0.3) continue;
    const s = pull(f) * (1 - (d / far) * 0.45) * dt;
    f.x -= ((f.x - m.x) / d) * s;
    f.z -= ((f.z - m.z) / d) * s;
  }
}
/** The nearest things fly at somebody. */
export function hurl(b: Battle, m: Fighter, most: number) {
  const list = b.props.filter((p) => p.state === 'stand' && p.kind !== 'rubble').sort((p, q) => gap(p, m) - gap(q, m)).slice(0, most);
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

function nextAct(b: Battle, m: Fighter) {
  const s = b.show!;
  s.act++;
  Object.assign(s, { turn: 3, pulse: 0, crowd: 0, plates: 0, open: 0, ring: null, whip: null });
  rulesOf(b.villain).release(b, s);
  Object.assign(m, { act: null, state: 'free', t: 0, mark: null, confuse: 0 });
  b.shout('act', m.x, m.y + 4, m.z, 2.6, { id: b.villain });
  b.blast(m, m.x, m.y, m.z, 7, 6, { push: 16, up: 7, down: true });
  // Everyone gets another chance.
  for (const f of b.fighters) {
    if (f.sort !== 'hero') continue;
    if (f.state === 'ko' || f.state === 'out') b.revive(f);
    else f.hp = Math.min(f.max, f.hp + f.max * 0.5);
  }
  rulesOf(b.villain).act(b, m, s);
  if (!b.event) startEvent(b, s.act === 2 ? 'roof' : undefined);
}
/** Pieces of the floor rise into the air and drift. */
export function lift(b: Battle, kind: Block['kind'], at: readonly (readonly [number, number, number])[], hollow = true) {
  const s = b.show!;
  for (const [x, z, top] of at) {
    const block = platform(kind, x, z, 2.7, 1.8, 0);
    const hole = { x, z, hx: 2.5, hz: 1.6 };
    b.blocks.push(block);
    if (hollow) b.holes.push(hole);
    s.chunks.push({ block, hole, x, top, t: 0 });
    for (const p of [...b.props]) if (p.state === 'stand' && p.y < 1 && Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 3) b.vanish(p);
  }
}

export function control(b: Battle, m: Fighter, i: Input) {
  const s = b.show!;
  if (b.over || s.turn > 0) return;
  if (m.act) return rulesOf(b.villain).during?.(b, m, s, i);
  const face = (range: number) => {
    const e = b.aim(m, range, true);
    if (e) m.heading = turnTo(m, e);
    return e;
  };
  const heroes = b.foes(m).sort((p, q) => gap(p, m) - gap(q, m));
  const rules = rulesOf(b.villain);
  if (i.ult && m.ult >= 100) {
    m.ult = 0;
    return rules.ult(b, m, s);
  }
  const extra = i.more && VILLAINS[b.villain].extras[i.more];
  if (i.more && extra && s.wait[i.more]! <= 0 && !m.air) {
    s.wait[i.more] = extra.cool;
    s.pulse = 0;
    face(12);
    return rules.extra(b, m, s, i.more, heroes);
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
    face(20);
    rules.power(b, m, s, heroes);
  }
}
