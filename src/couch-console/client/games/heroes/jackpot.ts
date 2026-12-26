import { DISC, inside, W } from './city.ts';
import { loose } from './fair.ts';
import { smash } from './wreck.ts';
import { cap, gap, turnTo, type Battle, type Fighter } from './sim.ts';
import { lift, WHIP, type Rules, type Show } from './show.ts';

// Don Jackpot, who owns the fair. What he does next is up to his wheel of fortune; and that can be helped along.

export type Field = 'cards' | 'coins' | 'bombs' | 'drums' | 'seven' | 'blank';
/** The way round the wheel. */
export const FIELDS: Field[] = ['cards', 'coins', 'blank', 'bombs', 'drums', 'seven'];
/** Fields a second, seconds until it may be stopped, when it stops by itself, how long it runs out, and how long one sees what it is. */
export const REEL = { speed: 6.5, least: 0.45, most: 2.1, out: 0.6, look: 0.55 };
/** Blows it takes until it tips over to the blank. */
export const tips = (heroes: number) => 36 + 17 * heroes;
export const BOMB = { wait: 1.9, r: 3.1 };

export interface Reel {
  /** Which way it points, in fields. */
  a: number;
  t: number;
  /** When it stops without anybody pressing. */
  auto: number;
  stop: { from: number; to: number; t: number } | null;
  hp: number;
  field: Field | null;
  tipped: boolean;
}
const fieldAt = (a: number) => FIELDS[((Math.floor(a) % 6) + 6) % 6]!;

/** Pressed again: it runs on for one more field. */
export function stopReel(b: Battle) {
  const w = b.show?.reel;
  if (!w || w.stop || w.t < REEL.least) return;
  // In the middle of a field, so that everybody sees which.
  w.stop = { from: w.a, to: Math.floor(w.a + 1.5) + 0.5, t: 0 };
}
function tip(b: Battle, m: Fighter, w: Reel) {
  if (w.tipped || w.field) return;
  w.tipped = true;
  let to = Math.floor(w.a) + 0.5;
  while (fieldAt(to) !== 'blank') to++;
  w.stop = { from: w.a, to, t: REEL.out / 2 };
  b.shout('tilt', m.x, m.y + m.h + 1, m.z);
}
const places = (b: Battle, heroes: Fighter[], n: number, near: number, wide: number, put: (x: number, z: number, k: number) => void) => {
  for (let k = 0; k < n; k++) {
    const e = heroes[k % Math.max(1, heroes.length)] ?? { x: 0, z: 2 };
    const far = k < heroes.length ? near : wide;
    put(cap(e.x + (b.rng() - 0.5) * 2 * far, -21, 21), cap(e.z + (b.rng() - 0.5) * 2 * far, -15, 15), k);
  }
};
function cards(b: Battle, m: Fighter, n: number) {
  const heroes = b.foes(m).sort((p, q) => gap(p, m) - gap(q, m));
  for (let k = 0; k < n; k++) {
    const at = heroes[k % Math.max(1, heroes.length)] ?? null;
    const s = b.shoot('card', m, at, 13.5, { dmg: 10, r: 0.5, t: 1.8, steer: 1.3 });
    // They fan out, and then find somebody.
    const a = (at ? turnTo(m, at) : m.heading) + (k - (n - 1) / 2) * (n > 4 ? 0.3 : 0.2);
    const v = Math.hypot(s.vx, s.vz);
    Object.assign(s, { vx: Math.cos(a) * v, vz: Math.sin(a) * v });
  }
  b.shout('cards', m.x, m.y + m.h * 0.6, m.z);
}
function coins(b: Battle, m: Fighter, n: number, wait = 0.9) {
  places(b, b.foes(m), n, 0.8, 5, (x, z, k) => b.zones.push({ kind: 'coin', x, y: b.floor(x, z, 99, true)?.top ?? 0, z, r: 1.9, wait: wait + k * 0.17, long: 0.05, every: 9, next: 0, dmg: 15, by: m, power: null, down: true }));
}
function bomb(b: Battle, m: Fighter, x: number, z: number, y = b.floor(x, z, 99, true)?.top ?? 0, wait = BOMB.wait) {
  b.zones.push({ kind: 'bomb', x, y, z, r: BOMB.r, wait, long: 0.05, every: 9, next: 0, dmg: 21, by: m, power: null, down: true });
}
/** What the wheel says, happens. */
export function pay(b: Battle, m: Fighter, s: Show, f: Field) {
  const heroes = b.foes(m);
  if (f === 'cards') cards(b, m, 5 + s.act * 2);
  if (f === 'coins' || f === 'seven') coins(b, m, 4 + s.act + heroes.length);
  if (f === 'bombs') places(b, heroes, 2 + s.act + Math.floor(heroes.length / 3), 1.6, 6, (x, z, k) => bomb(b, m, x, z, undefined, BOMB.wait + k * 0.15));
  if (f === 'drums') for (let k = 0; k < 1 + s.act; k++) b.rings.push({ x: m.x, y: m.y, z: m.z, r: 1 - k * 6, max: 17, speed: 10, dmg: 13, by: m, hits: new Set() });
  if (f === 'seven') {
    cards(b, m, 6);
    m.ult = Math.min(100, m.ult + 35);
  }
  if (f !== 'blank') return b.shout(`pay-${f}`, m.x, m.y + m.h, m.z, 1.4);
  b.shout('blank', m.x, m.y + m.h, m.z, 1.6);
  m.steady = 0;
  b.stun(m, 3);
}

export const jackpotRules: Rules = {
  speed: [5, 3.8, 5.9],
  grip: [7, 2.6, 9],
  turn: [8, 3, 11],
  force: 1.38,
  size: [[1.4, 4.6], [2.3, 8.2], [1.4, 4.6]],
  fans: [[-3.4, -5], [3.4, -5], [-6.5, 11], [6.5, 11]],
  // As long as he sees stars.
  weak: (_b, m) => (m.state === 'stun' ? 1.4 : 1),
  wise: (b, m, k, near) => (k === 'trick' ? near > 0 || b.show!.crowd > 1 : true),
  release() {},
  struck(b, m, s, dmg) {
    const w = s.reel;
    if (w && !w.field && (w.hp -= dmg) <= 0) tip(b, m, w);
  },
  during(b, _m, s, i) {
    if (s.reel && i.more === 'spin') stopReel(b);
  },
  step(b, m, s, dt) {
    const w = s.reel;
    if (!w) return;
    if (m.state !== 'free' || m.act?.move !== 'spin') return void (s.reel = null);
    w.t += dt;
    if (w.field) {
      if (w.t < REEL.look) return;
      s.reel = null;
      m.act = null;
      pay(b, m, s, w.field);
      // In the last act every spin pays twice.
      if (s.act === 3 && w.field !== 'blank') {
        const next = fieldAt(w.a + 1);
        pay(b, m, s, next === 'blank' ? 'cards' : next);
      }
      return;
    }
    const before = Math.floor(w.a);
    if (!w.stop) {
      w.a += REEL.speed * dt;
      if (w.t > w.auto) stopReel(b);
    } else {
      w.stop.t += dt;
      const k = Math.min(1, w.stop.t / REEL.out);
      w.a = w.stop.from + (w.stop.to - w.stop.from) * (1 - (1 - k) ** 2);
      if (k >= 1) {
        w.field = fieldAt(w.a);
        w.t = 0;
        b.shout('field', m.x, m.y + m.h + 1, m.z, 1, { id: w.field });
      }
    }
    if (Math.floor(w.a) !== before) b.shout('tock', m.x, m.y + m.h, m.z, 0.6);
  },
  done(b, m, s, a) {
    if (a.move === 'pull') cards(b, m, 3 + s.act);
    if (a.move === 'trick') vanishTrick(b, m);
    if (a.move === 'jackpot') {
      b.shout('payout', m.x, m.y + m.h, m.z, 2.4);
      coins(b, m, 12 + b.foes(m).length * 2, 0.5);
      for (let k = 0; k < 2; k++) b.rings.push({ x: m.x, y: m.y, z: m.z, r: -3 - k * 9, max: 22, speed: 9.5, dmg: 14, by: m, hits: new Set() });
      cards(b, m, 8);
    }
  },
  extra(b, m, s, more, heroes) {
    if (more === 'spin') {
      s.reel = { a: b.rng() * 6, t: 0, auto: m.who.human ? REEL.most : 1 + b.rng(), stop: null, hp: tips(s.heroes), field: null, tipped: false };
      b.begin(m, 'spin', 9, 8);
      b.shout('spin', m.x, m.y + m.h + 1, m.z, 1.4);
    }
    if (more === 'trick') {
      b.begin(m, 'trick', 1, 0.5);
      b.shout('drumroll', m.x, m.y + 2, m.z);
    }
    if (more === 'cars') {
      b.begin(m, 'cars', 1.1, 0.3);
      b.shout('cars', m.x, m.y + 3, m.z, 1.4);
      const most = 2 + s.act + Math.floor(heroes.length / 2);
      for (let k = 0; k < most; k++) {
        const at = heroes[k % Math.max(1, heroes.length)] ?? null;
        const a = m.heading + (k - (most - 1) / 2) * 0.6;
        const x = loose(b, 'bumper', m, { x: m.x + Math.cos(a) * (m.r + 1), y: m.y + 0.8, z: m.z + Math.sin(a) * (m.r + 1) }, a, 10.5, { dmg: 15, r: 0.85, t: 2.7, steer: 1.5, down: true });
        x.at = at;
      }
    }
  },
  power(b, m, s) {
    if (s.act > 1 && s.whipWait <= 0) {
      s.whipWait = 12;
      s.whip = { a: m.heading + Math.PI * 0.6, t: 0, hits: new Set() };
      b.shout('whip', m.x, m.y + 4, m.z, 1.7, { id: 'jackpot' });
      return b.begin(m, 'whip', WHIP.warn + WHIP.round, 0.1);
    }
    b.shout('shuffle', m.x, m.y + m.h * 0.6, m.z);
    b.begin(m, 'pull', 1.1, 0.6);
  },
  ult(b, m) {
    b.begin(m, 'jackpot', 2.6, 1.5);
    b.shout('jackpot', m.x, m.y + m.h, m.z, 2.2);
  },
  act(b, _m, s) {
    s.reel = null;
    if (s.act === 3) lift(b, 'gondola', [[-11, 2.6, 2.1], [11, 2.6, 2.3], [0, 11.4, 2], [0, 1, 2.6]], false);
  },
};

/** Gone, and there again behind somebody. Where he was, a present stays behind. */
function vanishTrick(b: Battle, m: Fighter) {
  bomb(b, m, m.x, m.z, m.y, 1.3);
  b.shout('poof', m.x, m.y + 2, m.z, 1.5);
  const e = b.foes(m).filter((f) => f.sort === 'hero').sort((p, q) => gap(q, m) - gap(p, m))[0];
  for (let k = 0; e && k < 8; k++) {
    const a = e.heading + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.8;
    const [x, z] = [e.x + Math.cos(a) * (m.r + 2), e.z + Math.sin(a) * (m.r + 2)];
    if (Math.abs(x) > W - 2 || Math.abs(z) > 14 || b.houses.some((h) => inside(h, x, z, m.r)) || !b.floor(x, z, 0.2, true)) continue;
    Object.assign(m, { x, z, y: 0, vx: 0, vz: 0, on: null, heading: turnTo({ x, z }, e) });
    break;
  }
  b.show!.crowd = b.show!.pulse = 0;
  b.shout('poof', m.x, m.y + 2, m.z, 1.5);
  b.blast(m, m.x, m.y, m.z, m.r + 1.6, 9, { push: 9, up: 4 });
  smash(b, m.x, m.y, m.z, 14, 1.6, m);
}
export const onCarousel = (f: { x: number; z: number }) => gap(f, DISC) < DISC.r + 0.6;
