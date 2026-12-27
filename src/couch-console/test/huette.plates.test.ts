import { Color } from 'three';
import { expect, test } from 'vitest';
import { GLAZE } from '../client/games/huette/food.ts';
import { STYLES } from '../client/games/huette/rooms.ts';

/** WCAG contrast of two colours, 1 to 21. */
const light = (c: string) => {
  const { r, g, b } = new Color(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
};
const contrast = (a: string, b: string) => Math.max(light(a), light(b)) / Math.min(light(a), light(b));

test('the rim of a plate stands out from every counter', () => {
  for (const [id, s] of Object.entries(STYLES)) expect(contrast(GLAZE.rim, s.top), id).toBeGreaterThan(3);
});
test('rice stands out from the plate, and the plate from its rim', () => {
  expect(contrast(GLAZE.well, '#ffffff')).toBeGreaterThan(1.8);
  expect(contrast(GLAZE.well, GLAZE.rim)).toBeGreaterThan(2.5);
});
