import { describe, expect, test } from 'vitest';
import { awards, reviews } from '../client/games/huette/awards.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { helpers, obey } from '../client/games/huette/bots.ts';
import { DISHES, DT, REST, Shift, staff } from '../client/games/huette/sim.ts';
import { evening, seeded, wants } from './huette.play.ts';

describe.each(PLACES.flatMap((p, i) => ([1, 2, 4] as const).map((split) => [p.name, split, i] as const)))('computers in %s with %i jobs', (_, split, i) => {
  test.each([2, 3, 4, 8])('%i earn a star and lose no plate', (n) => {
    const t = evening(i, n, 5, (t) => {
      if (t.plates() !== DISHES) throw new Error(`plates: ${t.plates()} at ${t.time}`);
      for (const p of t.players) if (!t.mayStand(p, p.x, p.z)) throw new Error(`${p.who.name} is in a wall at ${t.time}`);
    }, -1, split);
    expect(t.stars()).toBeGreaterThan(0);
    expect(t.money).toBeGreaterThan(0);
    const names = [...awards(t.players).values()].map((a) => a.name).filter((x) => x !== 'Dekoration');
    expect(new Set(names).size).toBe(names.length);
    expect(reviews(t)).toHaveLength(3);
  });
});

test.each(PLACES.flatMap((p, i) => [101, 105, 109].map((seed) => [p.name, seed, i] as const)))('in %s four earn a star, evening %i', (_, seed, i) => {
  expect(evening(i, 4, seed).stars()).toBeGreaterThan(0);
  expect(evening(i, 4, seed, undefined, -1, 2).stars()).toBeGreaterThan(0);
});

test.each(PLACES.map((p, i) => [p.name, i] as const))('in %s nobody waits for a waiter who only stands there', (_, i) => {
  const t = evening(i, 8, 5, undefined, 2);
  expect(t.players[2]!.stats.orders).toBe(0);
  expect(t.past.filter((g) => g.log.paid).length).toBeGreaterThan(t.past.length / 3);
});

test('a computer that takes over with something in the hands gets rid of it', () => {
  for (const [who, k] of [[0, 'teller'], [2, 'teller'], [0, 'fleisch'], [2, 'fleisch']] as const) {
    const t = new Shift(PLACES[2]!, staff(2, wants(4, 2)).map((roles, i) => ({ who: { id: i + 1, name: `P${i}`, color: i, char: i }, roles, bot: true })), seeded(5));
    const p = t.players[who]!;
    p.item = { ...t.make(k), on: k === 'teller' ? ['salat'] : [] };
    const had = p.item;
    const minds = helpers(seeded(5));
    for (let i = 0; i < 60 * 60 && p.item === had; i++) {
      const deeds = minds(t);
      for (const x of t.players) obey(t, x, deeds.get(x.who.id)?.form);
      t.step(DT, t.players.map((x) => deeds.get(x.who.id)?.input ?? REST));
    }
    expect(p.item).not.toBe(had);
  }
});
