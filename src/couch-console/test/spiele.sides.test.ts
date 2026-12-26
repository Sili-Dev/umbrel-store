import { describe, expect, it } from 'vitest';
import { sides } from '../client/games/spiele/evening.ts';
import { KITS } from '../client/games/spiele/kits.ts';
import { DT, type Brain, type Who } from '../client/games/spiele/play.ts';
import { SPORTS } from '../client/games/spiele/sports.ts';
import { seeded } from './spiele.play.ts';

const sport = (id: string) => SPORTS.find((s) => s.id === id)!;

describe('how many computers on each side', () => {
  it('nobody extra if people are enough', () => {
    for (const id of ['hockey', 'basket', 'snow', 'bob']) expect(sides([2, 1], 0, sport(id), false)).toEqual({ size: [2, 1], extra: 0 });
    for (const id of ['ski', 'bike', 'dive', 'sumo']) expect(sides([2, 1], 0, sport(id), false)).toEqual({ size: [2, 1], extra: 0 });
  });
  it('they go where fewer are', () => {
    expect(sides([1, 2], 1, sport('hockey'), false).size).toEqual([2, 2]);
    expect(sides([1, 1], 3, sport('hockey'), false).size).toEqual([3, 2]);
    expect(sides([1, 0], 3, sport('hockey'), true).size).toEqual([2, 2]);
    expect(sides([4, 0], 4, sport('hockey'), true).size).toEqual([4, 4]);
  });
  it('only as many more as the sport needs', () => {
    expect(sides([1, 1], 0, sport('volley'), false)).toEqual({ size: [2, 2], extra: 2 });
    expect(sides([2, 1], 0, sport('volley'), false)).toEqual({ size: [2, 2], extra: 1 });
    expect(sides([2, 1], 0, sport('boxen'), false)).toEqual({ size: [2, 2], extra: 1 });
    expect(sides([1, 1], 0, sport('boxen'), false)).toEqual({ size: [1, 1], extra: 0 });
    expect(sides([3, 0], 1, sport('boxen'), true)).toEqual({ size: [3, 3], extra: 2 });
    expect(sides([1, 0], 1, sport('ski'), true)).toEqual({ size: [1, 1], extra: 0 });
  });
  it('never more than eight, never more than four in a team', () => {
    for (const s of SPORTS) for (let n = 1; n <= 8; n++) for (const coop of n === 1 ? [true] : n <= 4 ? [true, false] : [false]) for (let b = coop ? 1 : 0; b <= 8 - n; b++) {
      const { size } = sides(coop ? [n, 0] : [Math.ceil(n / 2), Math.floor(n / 2)], b, s, coop);
      expect(size[0] + size[1]).toBeLessThanOrEqual(8);
      if (!s.single) expect(Math.max(...size)).toBeLessThanOrEqual(4);
    }
  });
});

describe('every sport ends with small and uneven sides', () => {
  const cases = SPORTS.flatMap((s) => ([[2, 0, false], [3, 0, false], [5, 0, false], [1, 1, true], [2, 1, true], [4, 1, true]] as const).map(([n, b, coop]) => [s.id, n, b, coop] as const));
  it.each(cases)('%s: %i people, %i computers, together: %s', (id, n, b, coop) => {
    const { size } = sides(coop ? [n, 0] : [Math.ceil(n / 2), Math.floor(n / 2)], b, sport(id), coop);
    const rng = seeded(7);
    const who = ([0, 1] as const).flatMap((team) => Array.from({ length: size[team] }, (_, i): Who => ({ id: team * 10 + i + 1, name: 'x', color: 0, human: false, char: i, team })));
    const g = KITS[id].make(who, { rng, bodies: false, together: coop } as never, 1);
    const minds = g.players.map(() => KITS[id].brain(rng, 1, false) as Brain);
    let t = 0;
    for (; !g.done && t < 330; t += DT) g.step(DT, g.players.map((p, i) => minds[i]!(g, p)));
    expect(g.done).toBe(true);
    const r = g.result();
    expect(r.score.every(Number.isFinite)).toBe(true);
    expect(r.ranks ? r.ranks.length : r.winner).not.toBeNull();
  });
});
