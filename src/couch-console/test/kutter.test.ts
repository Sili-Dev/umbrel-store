import { describe, expect, test } from 'vitest';
import { awards } from '../client/games/kutter/awards.ts';
import { CHECKPOINT, ground } from '../client/games/kutter/land.ts';
import { TUNES } from '../client/games/kutter/noises.ts';
import { cleanStick, DT, REST, ROPE, Trip } from '../client/games/kutter/sim.ts';
import { score } from '../client/games/wrestle/songs.ts';
import { crew, press, quiet, seeded, travel } from './kutter.play.ts';

const trip = (n = 3) => new Trip(crew(n), seeded(3));
/** Puts the cutter somewhere, at rest. */
function at(t: Trip, x: number, z = 0) {
  Object.assign(t.boat, { x, z, y: ground(x, z) + 0.7, v: 0, parked: true });
  quiet(t, 1);
  t.events.length = 0;
}
const sit = (t: Trip, i: number, mode: 'helm' | 'winch' | 'deck', lx = 0) => Object.assign(t.birds[i]!, { mode, lx, lz: 0, t: 0, air: false });

describe('the dune', () => {
  test.each([1, 2, 3, 4, 6, 8])('%i can manage it', (n) => {
    const t = travel(n);
    expect(t.done).toBe(true);
    expect(t.flag).toBe(CHECKPOINT);
    expect(t.birds.every((b) => Number.isFinite(b.x + b.y + b.z))).toBe(true);
  });
  test('the engine alone does not', () => {
    const t = trip();
    sit(t, 0, 'helm');
    quiet(t, 120, [press({ main: true })]);
    expect(t.boat.x).toBeGreaterThan(38);
    expect(t.boat.x).toBeLessThan(CHECKPOINT);
    expect(t.tip()).not.toBe('');
  });
});

describe('on board', () => {
  test('a jump next to the cutter ends on deck', () => {
    for (const z of [2.2, -2.2]) {
      const t = trip(1);
      Object.assign(t.birds[0]!, { x: t.boat.x - 0.5, z, y: ground(t.boat.x, z) });
      quiet(t, 0.1);
      expect(t.offer(t.birds[0]!).second).toBe('Aufspringen');
      t.step(DT, [press({ secondTap: true })]);
      quiet(t, 1.5);
      expect(t.birds[0]!.mode).toBe('deck');
    }
  });
  test('without a driver it rolls down, for two the handbrake holds', () => {
    for (const [n, stays] of [[3, false], [2, true]] as const) {
      const t = trip(n);
      at(t, 66);
      sit(t, 0, 'helm');
      t.step(DT, [REST]);
      t.step(DT, [press({ exit: true })]);
      const x = t.boat.x;
      quiet(t, 3);
      expect(Math.abs(t.boat.x - x) < 0.3).toBe(stays);
    }
  });
});

describe('anchor and winch', () => {
  test('pulls up what the engine cannot, and holds while someone is there', () => {
    const t = trip(3);
    at(t, 64);
    sit(t, 0, 'helm');
    sit(t, 1, 'winch');
    const x = t.boat.x;
    t.step(DT, [press({ second: true }), press({ mainTap: true })]);
    for (let s = 0; s < 1.5; s += DT) t.step(DT, [press({ second: true }), REST]);
    expect(t.anchors[0]!.at).toBe('set');
    for (let i = 0; i < 240; i++) t.step(DT, [press({ main: true }), press({ mainTap: i % 24 === 0 })]);
    expect(t.boat.x).toBeGreaterThan(x + 3);
    const high = t.boat.x;
    quiet(t, 2, [REST, REST]);
    expect(t.boat.x).toBeGreaterThan(high - 0.3);
  });
  test('the rope has an end', () => {
    const t = trip(1);
    const [b, a] = [t.birds[0]!, t.anchors[0]!];
    Object.assign(b, { x: t.boat.x + 3.5, z: 0, y: ground(t.boat.x + 3.5, 0), carry: a });
    a.at = 'bird';
    quiet(t, 9, [press({ x: 1 })]);
    const bow = t.bow();
    expect(Math.hypot(b.x - bow.x, b.z - bow.z)).toBeLessThanOrEqual(ROPE + 0.01);
  });
  test('six get a second anchor', () => {
    expect(trip(5).anchors).toHaveLength(1);
    expect(trip(6).anchors).toHaveLength(2);
  });
});

test('a plank carries the cutter over the ditch', () => {
  const run = (bridge: boolean) => {
    const t = trip(3);
    if (bridge) Object.assign(t.planks[0]!, { x: 94, z: 0, a: ground(92.3, 0), b: ground(95.7, 0) });
    at(t, 90);
    sit(t, 0, 'helm');
    quiet(t, 12, [press({ main: true })]);
    return t.boat.x;
  };
  expect(run(false)).toBeLessThan(97.5);
  expect(run(true)).toBeGreaterThan(99);
});

describe('mishaps', () => {
  test('on its side it comes up again when everybody helps, else it starts at the flag', () => {
    for (const help of [true, false]) {
      const t = trip(3);
      at(t, 90);
      t.flag = CHECKPOINT;
      Object.assign(t.boat, { roll: 0.9 });
      t.step(DT, []);
      expect(t.boat.tipped).toBe(1);
      quiet(t, 3);
      if (help) {
        t.birds.forEach((b, i) => Object.assign(b, { mode: 'push', lx: i - 1, lz: 1.6 }));
        quiet(t, 6, t.birds.map(() => press({ main: true })));
        expect(t.boat.x).toBeGreaterThan(CHECKPOINT + 3);
      } else {
        quiet(t, 24);
        expect(t.boat.x).toBeCloseTo(CHECKPOINT, 0);
      }
      expect(t.boat.tipped).toBe(0);
    }
  });
  test('a leak costs power until it is mended', () => {
    const t = trip(2);
    t.boat.leaks.push({ lx: 0, side: 1, fixed: 0 });
    sit(t, 0, 'deck');
    quiet(t, 0.1);
    expect(t.offer(t.birds[0]!).main).toBe('Flicken');
    t.step(DT, [press({ main: true, mainTap: true })]);
    quiet(t, 2, [press({ main: true })]);
    expect(t.boat.leaks).toHaveLength(0);
    expect(t.birds[0]!.stats.patches).toBe(1);
  });
  test('whoever falls off or stays behind comes back', () => {
    const t = trip(2);
    Object.assign(t.birds[0]!, { z: 9, air: true });
    at(t, 60);
    quiet(t, 12);
    for (const b of t.birds) expect(Math.abs(b.x - t.boat.x)).toBeLessThan(3);
  });
  test('a thrown friend flies', () => {
    const t = trip(2);
    const [a, b] = t.birds as [Trip['birds'][0], Trip['birds'][0]];
    Object.assign(a, { x: 14, z: 3, heading: 0 });
    Object.assign(b, { x: 14.8, z: 3 });
    t.step(DT, [press({ mainTap: true })]);
    expect(b.mode).toBe('held');
    t.step(DT, [press({ mainTap: true })]);
    quiet(t, 1.5);
    expect(b.mode).toBe('foot');
    expect(b.x).toBeGreaterThan(16);
  });
  test('whose phone is gone drops everything and sleeps on deck', () => {
    const t = trip(3);
    const b = t.birds[0]!;
    b.carry = t.anchors[0]!;
    t.anchors[0]!.at = 'bird';
    t.sleep(1, true);
    expect([b.mode, b.carry, t.anchors[0]!.at, t.crew]).toEqual(['deck', null, 'home', 2]);
  });
});

test('nonsense from the Wi-Fi is no stick', () => {
  for (const d of [null, 3, {}, { x: 'a', z: 0 }, { x: NaN, z: 0 }, { x: 0, z: Infinity }]) expect(cleanStick(d)).toBeNull();
  expect(cleanStick({ x: 30, z: 40 })).toEqual({ x: 0.6, z: 0.8 });
});
test('everybody gets an award, and nobody the same', () => {
  const t = travel(6);
  const all = [...awards(t.birds).values()].map((a) => a.name).filter((n) => n !== 'Moralische Unterstützung');
  expect(awards(t.birds).size).toBe(6);
  expect(new Set(all).size).toBe(all.length);
});
test('the tunes can be played', () => {
  for (const s of Object.values(TUNES)) {
    const steps = score(s);
    expect(steps.length % 16).toBe(0);
    expect(steps.flat().every((x) => Number.isFinite(x.long))).toBe(true);
  }
});
