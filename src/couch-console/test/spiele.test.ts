import { describe, expect, it } from 'vitest';
import { draw, lots, mix, open, Table, teamSize } from '../client/games/spiele/evening.ts';
import { HEARD, NOISES } from '../client/games/spiele/noises.ts';
import { EXTRAS, SPORTS } from '../client/games/spiele/sports.ts';
import { TUNES } from '../client/games/spiele/tunes.ts';
import { CAP, DT, REST, Volley, WIN } from '../client/games/spiele/volley.ts';
import { chord, score, tune, type Song } from '../client/games/wrestle/songs.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { crew, match, seeded } from './spiele.play.ts';

describe('the evening', () => {
  it('each vote is a lot', () => {
    const n = lots(new Map([[1, 0], [2, 0], [3, 2], [4, 0]]), [true, true, true]);
    expect(n).toEqual([3, 0, 1]);
    const rng = seeded(9);
    const won = [0, 0, 0];
    for (let i = 0; i < 4000; i++) won[draw(n, rng).won]!++;
    expect(won[0]! / 4000).toBeCloseTo(0.75, 1);
    expect(won[1]).toBe(0);
  });
  it('the hand stops on the lot that won', () => {
    const n = [2, 0, 1, 5];
    for (let i = 0; i <= 100; i++) {
      const { won, at } = draw(n, () => i / 100);
      expect(n[won]).toBeGreaterThan(0);
      const from = n.slice(0, won).reduce((a, b) => a + b, 0) / 8;
      expect(at).toBeGreaterThanOrEqual(from);
      expect(at).toBeLessThanOrEqual(from + n[won]! / 8);
    }
  });
  it('without votes everything that can be played has one lot, closed sports never', () => {
    expect(lots(new Map(), [true, false, true])).toEqual([1, 0, 1]);
    expect(lots(new Map([[1, 1]]), [true, false, true])).toEqual([1, 0, 1]);
  });
  it('the last sport waits, unless it is the only one', () => {
    expect(open([true, true, false], 0)).toEqual([false, true, false]);
    expect(open([true, false, false], 0)).toEqual([true, false, false]);
  });
  it('mixes teams that differ by one person at most, best with worst', () => {
    for (let n = 1; n <= 8; n++) {
      const ids = Array.from({ length: n }, (_, i) => i + 1);
      const [a, b] = mix(ids, new Map(), seeded(n));
      expect([...a, ...b].sort()).toEqual(ids);
      expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1);
      expect(Math.max(a.length, b.length)).toBeLessThanOrEqual(teamSize(n));
    }
    const teams = mix([1, 2, 3, 4], new Map([[1, 9], [2, 6], [3, 4], [4, 1]]), seeded(1));
    expect(teams.find((t) => t.includes(1))).toContain(4);
  });
  it('counts points, shares places and survives a reload', () => {
    const t = new Table();
    t.team([1, 2], [3], 1);
    t.team([3], [2], null);
    expect([...t.points]).toEqual([[1, 4], [2, 4], [3, 4]]);
    t.team([1], [], null);
    expect([t.place(1), t.place(2), t.place(3), t.place(9)]).toEqual([1, 2, 2, null]);
    const again = Table.load(JSON.parse(JSON.stringify(t.save())))!;
    expect(again.round).toBe(3);
    expect(again.sorted()).toEqual(t.sorted());
    for (const bad of [null, 5, {}, { round: 1 }, { round: 'x', rows: [] }]) expect(Table.load(bad)).toBeNull();
  });
  it('has an extra for every animal, and something to play', () => {
    expect(EXTRAS).toHaveLength(CHARS.length);
    expect(SPORTS.some((s) => s.ready)).toBe(true);
  });
});

describe('volleyball', () => {
  const still = (g: Volley, t: number, i = g.players.map(() => REST)) => {
    for (let k = 0; k < t / DT; k++) g.step(DT, i);
  };
  it.each([[2, 3], [3, 4], [4, 5]])('%i against %i: computers finish by the rules', (n, seed) => {
    let points = 0;
    let was = [0, 0];
    const { g, t } = match(n, seed, [1, 1], (g) => {
      const plus = g.score[0] - was[0]! + g.score[1] - was[1]!;
      expect(plus === 0 || plus === 1).toBe(true);
      points += plus;
      was = [...g.score];
      expect(g.touches).toBeLessThanOrEqual(3);
      for (const p of g.players) {
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        // Nobody walks through the net.
        expect(p.who.team ? p.x : -p.x).toBeGreaterThan(-0.3);
      }
    });
    expect(g.phase).toBe('over');
    const [hi, lo] = [Math.max(...g.score), Math.min(...g.score)];
    expect(hi).toBeGreaterThanOrEqual(WIN);
    expect(hi - lo >= 2 || hi === CAP).toBe(true);
    expect(g.score[g.winner!]).toBe(hi);
    expect(points).toBe(hi + lo);
    expect(t).toBeLessThan(420);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 6; s++) if (match(2, s * 31, [2, 0]).g.winner === 0) won++;
    expect(won).toBeGreaterThanOrEqual(5);
  });
  it('a match without anyone at the buttons ends as well', () => {
    const g = new Volley(crew(2), { rng: seeded(2), bodies: false });
    still(g, 400);
    expect(g.phase).toBe('over');
  });
  it('without mishaps there are none, with them there are', () => {
    const kinds = (mishaps: boolean) => {
      let n = 0;
      for (let s = 1; s < 5; s++) {
        const g = new Volley(crew(2), { rng: seeded(s), bodies: false, mishaps });
        for (let k = 0; k < 200 / DT; k++) g.step(DT, g.players.map(() => REST));
        n += g.log.filter((e) => e.kind === 'mishap').length;
      }
      return n;
    };
    expect(kinds(false)).toBe(0);
    expect(kinds(true)).toBeGreaterThan(0);
  });
  it('an empty court does no harm', () => {
    const g = new Volley([], { mishaps: false });
    g.idle(DT);
    expect(g.players).toEqual([]);
  });
  it('those who only stand there stay on their feet', () => {
    const g = new Volley(crew(4), { mishaps: false });
    for (let k = 0; k < 300; k++) g.idle(DT, (p) => p.who.id === -1);
    for (const p of g.players) expect([...p.body.p].every(Number.isFinite)).toBe(true);
  });
});

describe('what is heard at the beach', () => {
  it.each(Object.entries(TUNES) as [string, Song][])('%s: all bars are full', (_, s) => {
    const bar = s.kick.length;
    for (const line of [s.snare, s.hat, s.compBar, s.lowBar]) expect(line).toHaveLength(bar);
    for (const part of [s.a, s.b]) {
      const bars = part.tune.split('|');
      expect(bars).toHaveLength(part.chords.split(' ').length);
      part.chords.split(' ').forEach(chord);
      for (const b of bars) expect(b.split(/\s+/).filter(Boolean).reduce((n, w) => n + Number(w.split('.')[1]), 0)).toBe(bar);
      expect(tune(part.tune).length).toBeGreaterThan(8);
    }
    expect(score(s).length).toBe(bar * 32);
  });
  it('knows a noise, or silence on purpose, for everything that happens', () => {
    for (const n of Object.values(HEARD)) if (n) expect(Object.keys(NOISES)).toContain(n);
    const kinds = new Set<string>();
    for (let s = 1; s < 7; s++) for (const e of match(4, s * 7, [2, 2]).g.log) kinds.add(e.kind);
    expect(kinds.size).toBeGreaterThan(15);
    expect([...kinds].filter((k) => !(k in HEARD))).toEqual([]);
  });
});
