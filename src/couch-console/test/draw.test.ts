import { describe, expect, it } from 'vitest';
import { DrawGame, GRACE_MS, TIME } from '../client/games/draw/logic.ts';
import { cleanStrokes, MAX_POINTS } from '../client/games/draw/strokes.ts';

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 10, name: `P${i}`, color: i }));
const seats = (n: number, off: number[] = [], removed: number[] = []) =>
  new Map(people(n).filter((p) => !removed.includes(p.id)).map((p) => [p.id, !off.includes(p.id)]));
const line = [{ c: 1, w: 1, p: [0, 0, 10, 10] }];

function finishStep(g: DrawGame, n: number, now: number) {
  const step = g.step;
  for (const p of people(n)) g.input(p.id, { t: 'done', step, v: g.kind === 'text' ? `text ${p.id} ${step}` : line }, now);
  g.tick(now, seats(n));
}

describe('a round', () => {
  for (let n = 3; n <= 8; n++) {
    it(`with ${n} people: everyone adds once to every story`, () => {
      const g = new DrawGame(people(n), 0);
      for (let s = 0; s < n; s++) {
        expect(g.kind).toBe(s % 2 ? 'draw' : 'text');
        finishStep(g, n, s * 10);
      }
      expect(g.phase).toBe('reveal');
      for (const chain of g.chains) {
        expect(new Set(chain.map((e) => e.by)).size).toBe(n);
        expect(chain.map((e) => e.kind)).toEqual(chain.map((_, i) => (i % 2 ? 'draw' : 'text')));
      }
    });
  }
  it('shows each person what the one before them made', () => {
    const g = new DrawGame(people(3), 0);
    finishStep(g, 3, 5);
    expect(g.view(11, 5)).toMatchObject({ phase: 'play', kind: 'draw', step: 1, prompt: { kind: 'text', text: 'text 10 0' }, left: TIME.draw });
    finishStep(g, 3, 6);
    expect(g.view(12, 6)).toMatchObject({ kind: 'text', prompt: { kind: 'draw', strokes: line } });
  });
});

describe('time', () => {
  it('waits for the slow one, then uses the draft', () => {
    const g = new DrawGame(people(3), 0);
    g.input(10, { t: 'done', step: 0, v: 'Hund' }, 1);
    g.input(11, { t: 'draft', step: 0, v: 'halb fert' }, 1);
    g.tick(TIME.text - 1, seats(3));
    expect(g.step).toBe(0);
    g.tick(TIME.text, seats(3));
    expect(g.step).toBe(1);
    expect(g.chains[1]![0]).toMatchObject({ text: 'halb fert' });
    expect(g.chains[2]![0]!.text!.length).toBeGreaterThan(3); // made up for them
    expect(g.chains[2]![0]!.filler).toBe(true);
  });
  it('gives only a short grace when just unreachable people are missing', () => {
    const g = new DrawGame(people(3), 0);
    g.input(10, { t: 'done', step: 0, v: 'a' }, 1);
    g.input(11, { t: 'done', step: 0, v: 'b' }, 1);
    g.tick(100, seats(3, [12]));
    expect(g.step).toBe(0);
    g.tick(100 + GRACE_MS, seats(3, [12]));
    expect(g.step).toBe(1);
  });
  it('does not wait for someone who left', () => {
    const g = new DrawGame(people(3), 0);
    g.input(10, { t: 'done', step: 0, v: 'a' }, 1);
    g.input(11, { t: 'done', step: 0, v: 'b' }, 1);
    g.tick(2, seats(3, [], [12]));
    expect(g.step).toBe(1);
  });
  it('does not rush through the game while nobody is reachable', () => {
    const g = new DrawGame(people(3), 0);
    g.tick(1, seats(3, [10, 11, 12]));
    g.tick(1 + GRACE_MS, seats(3, [10, 11, 12]));
    expect(g.step).toBe(0);
  });
});

describe('phones', () => {
  it('get their draft and their done state back', () => {
    const g = new DrawGame(people(3), 0);
    g.input(10, { t: 'draft', step: 0, v: 'Ein Dr' }, 1);
    expect(g.view(10, 2)).toMatchObject({ draft: 'Ein Dr', done: false });
    g.input(10, { t: 'done', step: 0, v: 'Ein Drache' }, 3);
    expect(g.view(10, 4)).toMatchObject({ draft: 'Ein Drache', done: true });
    g.input(10, { t: 'edit', step: 0 }, 5);
    expect(g.view(10, 6)).toMatchObject({ done: false });
  });
  it('cannot write into another step, or break anything', () => {
    const g = new DrawGame(people(3), 0);
    for (const d of [null, 5, {}, { t: 'done' }, { t: 'done', step: 1, v: 'x' }, { t: 'draft', step: 0, v: 7 }, { t: 'draft', step: 0, v: line }]) g.input(10, d, 1);
    g.input(99, { t: 'done', step: 0, v: 'x' }, 1);
    expect(g.view(10, 1)).toMatchObject({ draft: null, done: false });
    g.input(10, { t: 'draft', step: 0, v: 'x'.repeat(5000) }, 1);
    expect((g.view(10, 1) as any).draft.length).toBeLessThanOrEqual(100);
  });
  it('who joined late watches', () => {
    expect(new DrawGame(people(3), 0).view(99, 0)).toMatchObject({ phase: 'watch' });
  });
});

it('survives a reload of the big screen', () => {
  const g = new DrawGame(people(3), 0);
  finishStep(g, 3, 1000);
  g.input(10, { t: 'draft', step: 1, v: line }, 2000);
  const r = DrawGame.restore(JSON.parse(JSON.stringify(g.snapshot(2000))), 50_000)!;
  expect(r.view(10, 50_000)).toEqual(g.view(10, 2000));
  expect(DrawGame.restore({ nonsense: true }, 0)).toBeNull();
});

it('reveals story by story', () => {
  const g = new DrawGame(people(3), 0);
  for (let i = 0; i < 3; i++) finishStep(g, 3, i);
  const seen: string[] = [];
  while (!g.over) { seen.push(`${g.reveal.chain}.${g.reveal.shown}`); g.next(); }
  expect(seen).toEqual(['0.1', '0.2', '0.3', '1.1', '1.2', '1.3', '2.1', '2.2', '2.3']);
});

describe('cleanStrokes', () => {
  it('keeps good lines and drops the rest', () => {
    expect(cleanStrokes(line)).toEqual(line);
    expect(cleanStrokes([null, {}, { c: 99, w: 1, p: [1, 1] }, { c: 1, w: 9, p: [1, 1] }, { c: 1, w: 1, p: [1] }, { c: 1, w: 1, p: ['a', 1] }, { c: 1, w: 1, p: [null, 1] }])).toEqual([]);
    expect(cleanStrokes('x')).toBeNull();
  });
  it('keeps points on the paper and the total in bounds', () => {
    expect(cleanStrokes([{ c: 0, w: 0, p: [-50, 99999.6] }])).toEqual([{ c: 0, w: 0, p: [0, 600] }]);
    const huge = Array.from({ length: 50 }, () => ({ c: 0, w: 0, p: Array(4000).fill(5) }));
    expect(cleanStrokes(huge)!.reduce((n, s) => n + s.p.length / 2, 0)).toBeLessThanOrEqual(MAX_POINTS);
  });
});
