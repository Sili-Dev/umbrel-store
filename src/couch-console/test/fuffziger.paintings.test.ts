import { describe, expect, it } from 'vitest';
import { blank, cleanSheet, copyOf, likeness, MOTIFS, type Sheet } from '../client/games/fuffziger/paintings.ts';

/** Three thick lines of any colour. */
const scrawl: Sheet = { bg: 12, strokes: [[100, 500, 700, 80], [80, 100, 720, 480], [60, 300, 740, 320]].map((p, i) => ({ c: [6, 9, 2][i]!, w: 1, p })) };

describe.each(MOTIFS.map((m, i) => [m.name, i] as const))('%s', (_, i) => {
  it('tells good copies from bad ones', () => {
    expect(likeness(i, copyOf(i))).toBeGreaterThan(0.99);
    const shaky = likeness(i, copyOf(i, 35));
    expect(shaky).toBeGreaterThan(0.7);
    expect(shaky).toBeLessThan(0.99);
    expect(likeness(i, scrawl)).toBeLessThan(0.5);
    expect(likeness(i, scrawl)).toBeLessThan(shaky);
    expect(likeness(i, { bg: MOTIFS[i]!.bg, strokes: [] })).toBeLessThan(0.45);
    expect(likeness(i, blank())).toBeLessThan(0.45);
  });
  it('is not mistaken for another painting', () => {
    for (let k = 0; k < MOTIFS.length; k++) if (k !== i) expect(likeness(i, copyOf(k))).toBeLessThan(0.75);
  });
});

it('takes no rubbish from a phone', () => {
  for (const x of [null, 4, {}, { bg: 99, strokes: [] }, { bg: 1, strokes: 'x' }, { bg: 1.5, strokes: [] }]) expect(cleanSheet(x)).toBeNull();
  expect(cleanSheet({ bg: 1, strokes: [{ c: 0, w: 9, p: [1, 1] }, { c: 0, w: 1, p: [-5, 900] }] })).toEqual({ bg: 1, strokes: [{ c: 0, w: 1, p: [0, 600] }] });
});
