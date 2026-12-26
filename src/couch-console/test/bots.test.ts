import { expect, test } from 'vitest';
import { cleanBots, howMany } from '../client/games/bots.ts';

test('a phone can only ask for a sensible number', () => {
  for (const v of ['auto', 0, 3, 8]) expect(cleanBots(v)).toBe(v);
  for (const v of [-1, 1.5, 9, NaN, 'x', '2', null, undefined, {}]) expect(cleanBots(v)).toBeNull();
});
test('auto fills up, a number is a number', () => {
  const o = { auto: 2, min: 0, max: 6 };
  expect(howMany('auto', o)).toBe(2);
  expect(howMany(0, o)).toBe(0);
  expect(howMany(5, o)).toBe(5);
});
test('never more than there are places, and a rival where one is needed', () => {
  expect(howMany(5, { auto: 0, min: 0, max: 1 })).toBe(1);
  expect(howMany(0, { auto: 3, min: 1, max: 7 })).toBe(1);
  expect(howMany(3, { auto: 0, min: 1, max: 0 })).toBe(0);
});
