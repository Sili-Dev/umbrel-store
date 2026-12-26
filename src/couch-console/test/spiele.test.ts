import { describe, expect, it } from 'vitest';
import { draw, lots, mix, open, Table, teamSize } from '../client/games/spiele/evening.ts';
import { HEARD, NOISES } from '../client/games/spiele/noises.ts';
import { EXTRAS, SPORTS } from '../client/games/spiele/sports.ts';
import { TUNES } from '../client/games/spiele/tunes.ts';
import { BOUTS, Boxing, COUNT, pairs, PARRY, TIME, type Boxer } from '../client/games/spiele/box.ts';
import { Hockey } from '../client/games/spiele/hockey.ts';
import { athlete, DT, idle, REST, type Input } from '../client/games/spiele/play.ts';
import { CAP, Volley, WIN } from '../client/games/spiele/volley.ts';
import { chord, score, tune, type Song } from '../client/games/wrestle/songs.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { box, crew, ice, match, seeded } from './spiele.play.ts';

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
  it('ranks people who are on their own', () => {
    const t = new Table();
    t.single([{ id: 1, place: 1 }, { id: 2, place: 1 }, { id: 3, place: 3 }, { id: 4, place: 4 }], 4);
    expect([...t.points]).toEqual([[1, 3], [2, 3], [3, 1], [4, 2]]);
    expect(t.sorted().map((r) => r.wins)).toEqual([1, 1, 0, 0]);
  });
  it('has an extra for every animal, and something to play', () => {
    expect(EXTRAS).toHaveLength(CHARS.length);
    expect(SPORTS.some((s) => s.ready)).toBe(true);
    for (const s of SPORTS) for (const e of EXTRAS) expect(e.name[s.id] && e[s.id]).toBeTruthy();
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
  it('the legs wait, walk slowly, and only to the own ball', () => {
    const g = new Volley(crew(2), { rng: seeded(4), bodies: false, mishaps: false });
    const help = g.players.map((): Input => ({ ...REST, help: true }));
    let fast = 0;
    let served = 0;
    for (let k = 0; k < 40 / DT; k++) {
      const [turn, phase] = [g.turn, g.phase];
      g.step(DT, help);
      if (phase !== 'rally' || g.phase !== 'rally') continue;
      served++;
      for (const p of g.players) {
        const v = Math.hypot(p.vx, p.vz);
        if (p.idle < 0.9 || p === turn || p === g.turn) fast = Math.max(fast, v / g.speed(p));
        else expect(v).toBeLessThan(g.speed(p) * 0.6);
      }
    }
    expect(served).toBeGreaterThan(30);
    expect(fast).toBeLessThan(0.6);
  });
  it('an empty court does no harm', () => {
    expect(new Volley([], { mishaps: false }).players).toEqual([]);
    idle([], DT, 0);
  });
  it('those who only stand there stay on their feet', () => {
    const list = crew(4).map(athlete);
    for (let k = 0; k < 300; k++) idle(list, DT, k * DT, (p) => p.who.id === -1);
    for (const p of list) expect([...p.body.p].every(Number.isFinite)).toBe(true);
  });
});

describe('boxing', () => {
  const press = (o: Partial<Input>): Input => ({ ...REST, ...o });
  /** Two in the ring, right before each other. */
  const duel = () => {
    const g = new Boxing(crew(1), { rng: seeded(3), bodies: false, mishaps: false });
    while (g.phase === 'ready') g.step(DT, []);
    const [a, b] = g.players as [Boxer, Boxer];
    a.x = -0.7;
    b.x = 0.7;
    const go = (t: number, ia: Partial<Input> = {}, ib: Partial<Input> = {}) => {
      g.step(DT, [press(ia), press(ib)]);
      for (let k = DT; k < t; k += DT) g.step(DT, [REST, REST]);
    };
    return { g, a, b, go };
  };
  it('everyone meets someone else in each fight', () => {
    for (const n of [4, 6, 8]) {
      const met = new Set<string>();
      for (let r = 0; r < BOUTS; r++) {
        const list = pairs(n, r);
        expect(list.flat().sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        for (const [a, b] of list) met.add([a, b].sort().join());
      }
      expect(met.size).toBe((n / 2) * BOUTS);
    }
  });
  it.each([1, 2, 3, 4])('%i fights at once: computers finish by the rules', (n) => {
    const { g, t } = box(n, n * 5, [1, 1], (g) => {
      for (const p of g.players) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    });
    expect(g.done).toBe(true);
    expect(g.round).toBe(BOUTS - 1);
    expect(t).toBeLessThan(BOUTS * (TIME + 8) + 5);
    expect(g.players.every((p) => p.points > 0)).toBe(true);
  });
  it('alone against three computers, one after the other', () => {
    const who = crew(2).map((w, i) => ({ ...w, id: i ? -i : 1, team: (i ? 1 : 0) as 0 | 1 }));
    const foes = new Set<number>();
    const { g } = box(2, 8, [1, 1], (g) => {
      expect(g.bouts).toHaveLength(1);
      foes.add(g.bouts[0]!.pair[1].who.id);
    }, { together: true }, who);
    expect(foes.size).toBe(3);
    expect(g.result()).toMatchObject({ ranks: null, winner: g.result().score[0] >= g.result().score[1] ? 0 : 1 });
  });
  it('a straight punch counts, the guard stops it, an uppercut goes through', () => {
    const one = duel();
    one.go(0.5, { main: true });
    expect(one.a.points).toBe(1);
    const two = duel();
    two.go(PARRY + 0.3, {}, { second: true });
    two.go(0.5, { main: true });
    expect(two.a.points).toBe(0);
    two.go(1, { main: true, mx: 1 });
    expect(two.a.points).toBe(2);
  });
  it('a guard at the last moment parries, and the answer counts double', () => {
    const { a, b, go } = duel();
    go(0.08, { main: true });
    go(0.3, {}, { second: true });
    expect(b.deeds.parries).toBe(1);
    expect(a.stun).toBeGreaterThan(0);
    go(0.5, {}, { main: true, secondUp: true });
    expect(b.points).toBe(2);
  });
  it('whoever presses in time with the count is up sooner', () => {
    const lie = (inTime: boolean) => {
      const { g, a, b, go } = duel();
      b.chin = 1;
      go(0.4, { main: true });
      expect(b.state).toBe('down');
      let t = 0;
      let last = 0;
      for (; b.state === 'down' && t < 9; t += DT) {
        const main = inTime && b.count > last;
        last = b.count;
        g.step(DT, [REST, press({ main })]);
      }
      return { t, points: a.points };
    };
    expect(lie(true).t).toBeLessThan(COUNT * 5);
    expect(lie(false).t).toBeGreaterThan(COUNT * 8);
    expect(lie(false).points).toBeGreaterThan(lie(true).points);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 6; s++) {
      const [a, b] = box(1, s * 13, [2, 0]).g.players;
      if (a!.points > b!.points) won++;
    }
    expect(won).toBeGreaterThanOrEqual(5);
  });
});

describe('ice hockey', () => {
  it.each([[2, 3], [3, 4], [4, 5]])('%i against %i: computers finish by the rules', (n, seed) => {
    const { g, t } = ice(n, seed, [1, 1], (g) => {
      for (const p of g.players) expect(Math.abs(p.x) <= g.long && (Math.abs(p.z) <= g.wide || p.bench > 0)).toBe(true);
      for (const k of g.pucks) expect(Math.abs(k.x) <= g.long + 0.3 && Math.abs(k.z) <= g.wide + 0.3).toBe(true);
    });
    expect(g.done).toBe(true);
    expect(g.score[0]).not.toBe(g.score[1]);
    expect(t).toBeLessThan(330);
    expect(g.skaters.reduce((n, p) => n + p.deeds.goals, 0)).toBeLessThanOrEqual(g.score[0] + g.score[1]);
  });
  /** One of the left team right before the other goal, with the puck. */
  const chance = (z = 0) => {
    const g = new Hockey(crew(2), { rng: seeded(3), bodies: false, mishaps: false });
    while (g.phase !== 'play') g.step(DT, []);
    const p = g.players[0]!;
    g.players.forEach((o, i) => i && !o.keeper && Object.assign(o, { x: -g.long + 2, z: i - 2 }));
    Object.assign(p, { x: g.gate - 5, z, heading: 0 });
    Object.assign(g.pucks[0]!, { owner: p, last: p, x: p.x + 1, z, y: 0.1, vx: 0, vz: 0, free: 0 });
    return { g, p, go: (t: number, q: Partial<Input> = {}) => {
      const all = (o: Partial<Input>) => g.players.map((x) => (x === p ? { ...REST, ...o } : REST));
      g.step(DT, all(q));
      for (let k = DT; k < t - 1e-9; k += DT) g.step(DT, all({ mx: q.mx ?? 0, mz: q.mz ?? 0 }));
    } };
  };
  it('a shot held to the right moment goes in, and counts', () => {
    const { g, p, go } = chance();
    Object.assign(g.keeper(1)!, { x: g.gate + 0.5, z: g.wide - 1 });
    go(0.78, { main: true });
    go(DT, { mainUp: true });
    expect(g.log.some((e) => e.kind === 'slap' && e.text === 'Perfekt!')).toBe(true);
    Object.assign(g.keeper(1)!, { z: g.wide - 1 });
    go(0.5);
    expect(g.score).toEqual([1, 0]);
    expect(p.deeds.goals).toBe(1);
    expect(g.board().note).toContain('Tor durch');
  });
  it('a tap passes to whoever is there', () => {
    const { g, p, go } = chance();
    const mate = g.players[2]!;
    Object.assign(mate, { x: p.x - 5, z: 3 });
    go(0.05, { main: true, mx: -0.8, mz: 0.6 });
    go(DT, { mainUp: true, mx: -0.8, mz: 0.6 });
    expect(g.pucks[0]!.to).toBe(mate);
    go(0.7);
    expect(g.pucks[0]!.owner).toBe(mate);
  });
  it('a rude word far from the puck, an answer, and the loser sits on the bench', () => {
    const { g, p, go } = chance();
    const foe = g.players[1]!;
    Object.assign(p, { x: 0, z: -2 });
    Object.assign(foe, { x: 1.5, z: -2 });
    Object.assign(g.pucks[0]!, { owner: null, x: 0, z: g.wide - 1 });
    expect(g.says(p).second).toBe('Pöbeln');
    go(DT, { second: true });
    expect(foe.dare?.by).toBe(p);
    expect(g.says(foe).second).toBe('Zurückpöbeln');
    g.step(DT, g.players.map((x) => ({ ...REST, second: x === foe })));
    expect(p.brawl).toBeTruthy();
    for (let k = 0; k < 4 / DT && p.brawl; k++) g.step(DT, g.players.map((x) => ({ ...REST, main: x === p })));
    expect(foe.bench).toBeGreaterThan(0);
    expect(p.deeds.brawls).toBe(1);
    for (let k = 0; k < 9 / DT && g.phase === 'play'; k++) g.step(DT, []);
    expect(foe.state).toBe('free');
  });
  it('a tie goes on until the next goal, and always ends', () => {
    const g = new Hockey(crew(2), { rng: seeded(3), bodies: false, mishaps: false });
    for (let t = 0; t < 260 && !g.done; t += DT) g.step(DT, []);
    expect(g.done).toBe(true);
    expect(g.score[0] + g.score[1]).toBe(1);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 4; s++) if (ice(2, s * 17, [2, 0]).g.result().winner === 0) won++;
    expect(won).toBeGreaterThanOrEqual(3);
  });
});

describe('what is heard', () => {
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
    for (let s = 1; s < 5; s++) for (const e of [...box(4, s * 7, [2, 1]).g.log, ...ice(3, s * 7, [2, 2]).g.log]) kinds.add(e.kind);
    expect(kinds.size).toBeGreaterThan(40);
    expect([...kinds].filter((k) => !(k in HEARD))).toEqual([]);
  });
});
