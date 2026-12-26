import { describe, expect, test } from 'vitest';
import { awards, reviews } from '../client/games/huette/awards.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { evening } from './huette.play.ts';

describe.each(PLACES.map((p, i) => [p.name, i] as const))('computers in %s', (_, i) => {
  test.each([2, 3, 4, 8])('%i earn a star and lose no plate', (n) => {
    const t = evening(i, n, 5, (t) => {
      if (t.plates() !== 9) throw new Error(`plates: ${t.plates()} at ${t.time}`);
      for (const p of t.players) if (!t.mayStand(p, p.x, p.z)) throw new Error(`${p.who.name} is in a wall at ${t.time}`);
    });
    expect(t.stars()).toBeGreaterThan(0);
    expect(t.money).toBeGreaterThan(0);
    const names = [...awards(t.players).values()].map((a) => a.name).filter((x) => x !== 'Dekoration');
    expect(new Set(names).size).toBe(names.length);
    expect(reviews(t)).toHaveLength(3);
  });
});

test.each(PLACES.flatMap((p, i) => [17, 33, 71].map((seed) => [p.name, seed, i] as const)))('in %s four earn a star, evening %i', (_, seed, i) => {
  expect(evening(i, 4, seed).stars()).toBeGreaterThan(0);
});

test.each(PLACES.map((p, i) => [p.name, i] as const))('in %s nobody waits for a waiter who only stands there', (_, i) => {
  const t = evening(i, 8, 5, undefined, 2);
  expect(t.players[2]!.stats.orders).toBe(0);
  expect(t.past.filter((g) => g.log.paid).length).toBeGreaterThan(t.past.length / 3);
});
