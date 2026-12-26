import { describe, expect, test } from 'vitest';
import { helpers } from '../client/games/kutter/bots.ts';
import { HULL } from '../client/games/kutter/land.ts';
import { DT, REST, Trip, type Input } from '../client/games/kutter/sim.ts';
import { mind, press, seeded } from './kutter.play.ts';

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i}`, color: i, char: i % 4 }));
const bots = (n: number) => Array.from({ length: n }, (_, i) => ({ id: -1 - i, name: `B${i}`, color: 7 - i, char: i % 4 }));
/** People press what `hand` says, computers what they want. */
function sail(t: Trip, limit: number, hand: (t: Trip) => Input = () => REST, until: () => boolean = () => t.done) {
  const minds = helpers();
  const end = t.time + limit;
  while (!until() && t.time < end) {
    const m = minds(t);
    t.step(DT, t.birds.map((b) => m.get(b.who.id) ?? hand(t)));
  }
  return t;
}
const pilot = (t: Trip) => t.birds.find((b) => b.mode === 'helm')?.who.id;

describe('computers in the crew', () => {
  test.each([1, 2, 3, 7])('one person who steers and %i computers get to the sea', (b) => {
    for (const seed of [5, 23]) {
      const t = new Trip([...people(1), ...bots(b)], seeded(seed));
      const me = mind();
      expect(sail(t, 900, (t) => me(t, t.birds[0]!, 0)).done).toBe(true);
      expect(t.birds[0]!.stats.drive).toBeGreaterThan(50);
    }
  });
  test.each([2, 3, 7])('one person who pushes and %i computers get to the sea', (b) => {
    for (const seed of [5, 23]) {
      const t = new Trip([...people(1), ...bots(b)], seeded(seed));
      const me = mind();
      expect(sail(t, 900, (t) => me(t, t.birds[0]!, 2)).done).toBe(true);
      expect(t.birds[0]!.stats.push).toBeGreaterThan(10);
    }
  });
  test.each([1, 3, 7])('even if the person only watches, %i computers manage', (b) => {
    expect(sail(new Trip([...people(1), ...bots(b)], seeded(5)), 900).done).toBe(true);
  });
  test('they leave the wheel to people', () => {
    const t = new Trip([...people(1), ...bots(3)], seeded(3));
    Object.assign(t.birds[0]!, { mode: 'helm' });
    sail(t, 60, () => press({ main: true }), () => pilot(t) !== 1);
    expect(pilot(t)).toBe(1);
  });
  test('a computer steers when nobody does, and gets up for whoever comes', () => {
    const t = new Trip([...people(1), ...bots(2)], seeded(3));
    sail(t, 60, undefined, () => pilot(t) !== undefined);
    expect(pilot(t)).toBeLessThan(0);
    Object.assign(t.birds[0]!, { mode: 'deck', lx: HULL.helm + 0.5, lz: 0, air: false });
    sail(t, 3, undefined, () => pilot(t) === undefined);
    expect(pilot(t)).toBeUndefined();
    expect(t.offer(t.birds[0]!).main).toMatch(/Ans Steuer|Flicken/);
  });
  test('a computer that makes room drops what it has', () => {
    const t = new Trip([...people(1), ...bots(1)], seeded(3));
    const [a, b] = t.birds;
    b!.carry = a!;
    a!.mode = 'held';
    t.leave(-1);
    expect(t.birds).toEqual([a]);
    expect(a!.mode).toBe('foot');
  });
});
