import { describe, expect, it } from 'vitest';
import { draw, lots, mix, open, Table, teamSize } from '../client/games/spiele/evening.ts';
import { HEARD, NOISES } from '../client/games/spiele/noises.ts';
import { EXTRAS, SPORTS } from '../client/games/spiele/sports.ts';
import { TUNES } from '../client/games/spiele/tunes.ts';
import { BOUTS, Boxing, COUNT, LOAD, pairs, PARRY, TIME, type Boxer } from '../client/games/spiele/box.ts';
import { Hockey } from '../client/games/spiele/hockey.ts';
import { athlete, DT, idle, REST, type Input, type Options } from '../client/games/spiele/play.ts';
import { CAP, Volley, WIN } from '../client/games/spiele/volley.ts';
import { chord, score, tune, type Song } from '../client/games/wrestle/songs.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { KEEP, Basketball, type Baller } from '../client/games/spiele/basket.ts';
import { BEAT, bend, Bobsleigh, JUMP as BOARD, LONG as DOWNHILL, PUSH, WINS, type Racer } from '../client/games/spiele/bob.ts';
import { FIRST, LOAD as SWING, ROUNDS as BASHOS, Sumo, type Rikishi } from '../client/games/spiele/sumo.ts';
import { Diving, JUMP, ROUNDS, type Diver } from '../client/games/spiele/dive.ts';
import { COURSE, Freestyle, LONG as PARK, RUNS } from '../client/games/spiele/freestyle.ts';
import { course, edge, fork, ground, LONG, MEET, on, ridge, steep, trail, TRAILS } from '../client/games/spiele/mountain.ts';
import { Race, REACH, type Rider } from '../client/games/spiele/race.ts';
import { COLD, FROZEN, HANDS, Snowfight, type Thrower } from '../client/games/spiele/snow.ts';
import { bob, box, crew, dive, free, hoops, ice, match, race, seeded, snow, sumo } from './spiele.play.ts';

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
    one.go(0.5, { main: true, mainUp: true });
    expect(one.a.points).toBe(1);
    const two = duel();
    two.go(PARRY + 0.3, {}, { second: true });
    two.go(0.5, { main: true, mainUp: true });
    expect(two.a.points).toBe(0);
    two.go(1, { main: true, mainUp: true, mx: 1 });
    expect(two.a.points).toBe(2);
  });
  it('a guard at the last moment parries, and the answer counts double', () => {
    const { a, b, go } = duel();
    go(0.08, { main: true, mainUp: true });
    go(0.3, {}, { second: true });
    expect(b.deeds.parries).toBe(1);
    expect(a.stun).toBeGreaterThan(0);
    go(0.5, {}, { main: true, mainUp: true, secondUp: true });
    expect(b.points).toBe(2);
  });
  it('a held punch gets stronger, breaks a guard, and is lost when hit', () => {
    const one = duel();
    one.go(LOAD + 0.2, { main: true });
    one.go(0.6, { mainUp: true });
    expect(one.a.points).toBe(3);
    expect(one.b.chin).toBeLessThan(92);
    const two = duel();
    two.go(LOAD + 0.2, { main: true }, { second: true });
    two.go(0.3, { mainUp: true });
    expect(two.b.guard).toBe(false);
    expect(two.b.stun).toBeGreaterThan(0.5);
    const three = duel();
    three.go(0.6, { main: true });
    expect(three.g.load(three.a)).toBeGreaterThan(0.4);
    three.go(0.2, {}, { main: true, mainUp: true });
    expect(three.a.punch?.held).toBe(true);
    three.go(0.3);
    three.go(0.5, {}, { main: true, mainUp: true, mz: 1 });
    expect(three.a.punch).toBe(null);
    expect(three.b.points).toBe(2);
  });
  it('the same punch again and again is no use, three different ones are a combination', () => {
    const one = duel();
    for (let k = 0; k < 4; k++) one.go(0.42, { main: true, mainUp: true });
    expect(one.a.points).toBe(2);
    const two = duel();
    for (const o of [{}, { mz: 1 }, { mx: 1 }]) {
      Object.assign(two.b, { x: two.a.x + 1.4, z: two.a.z });
      two.go(0.7, { main: true, mainUp: true, ...o });
    }
    expect(two.g.log.some((e) => e.kind === 'combo')).toBe(true);
    expect(two.a.points).toBe(1 + 1 + 2 + 3);
  });
  it('without breath nobody punches until it is back', () => {
    const { a, g, go } = duel();
    a.breath = 0.05;
    go(0.1, { main: true, mainUp: true });
    expect(a.punch).toBe(null);
    expect(g.says(a).main).toBe('Luft holen …');
    go(1.6);
    go(DT, { main: true, mainUp: true });
    expect(a.punch).toBeTruthy();
  });
  it('whoever presses in time with the count is up sooner', () => {
    const lie = (inTime: boolean) => {
      const { g, a, b, go } = duel();
      b.chin = 1;
      go(0.4, { main: true, mainUp: true });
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

describe('basketball', () => {
  it.each([1, 2, 3, 4])('teams of %i play to the end, in the cage', (n) => {
    const { g, t } = hoops(n, n * 31, [1, 1], (g) => {
      for (const p of g.players) {
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(g.long);
      }
      expect(Math.abs(g.ball.x)).toBeLessThanOrEqual(g.long);
      expect(g.ball.y).toBeGreaterThan(0);
    });
    expect(g.done).toBe(true);
    expect(t).toBeLessThan(300);
    expect(g.players.reduce((s, p) => s + p.deeds.points, 0)).toBe(g.score[0] + g.score[1]);
  });
  /** Someone with the ball, and nobody near. */
  function chance(from: number) {
    const g = new Basketball(crew(2), { rng: seeded(5), bodies: false, mishaps: false });
    for (let t = 0; t < 4; t += DT) g.step(DT, []);
    const [p, foe, mate, other] = g.players as [Baller, Baller, Baller, Baller];
    Object.assign(foe, { x: -g.long + 1, z: -3 });
    Object.assign(other, { x: -g.long + 1, z: 3 });
    Object.assign(mate, { x: 0, z: 3 });
    const [x, z] = g.ring(0);
    Object.assign(p, { x: x - from, z, vx: 0, vz: 0, state: 'free' });
    Object.assign(g, { phase: 'play', score: [0, 0], goal: null, held: { team: 0, t: 0 } });
    Object.assign(g.ball, { owner: p, last: p, before: null, to: null, shot: null, x: p.x, z: p.z });
    const go = (s: number, i: Partial<Input> = {}) => {
      g.step(DT, [{ ...REST, ...i }]);
      for (let t = DT; t < s - 1e-6; t += DT) g.step(DT, []);
    };
    /** Holds the button until the bar is that full. */
    const hold = (full: number) => {
      go(DT, { main: true });
      while (g.bar(p) < full) go(DT);
      go(DT, { mainUp: true });
    };
    return { g, p, mate, go, hold };
  }
  it('a shot at the right moment goes in: three from far away, two from nearer', () => {
    for (const [d, n] of [[8, 3], [5, 2]] as const) {
      const { g, go, hold } = chance(d);
      hold(0.9);
      go(1.6);
      expect(g.score).toEqual([n, 0]);
    }
  });
  it('under the ring it becomes a dunk', () => {
    const { g, p, go, hold } = chance(2.5);
    hold(0.9);
    go(0.8);
    expect(p.deeds.dunks).toBe(1);
    expect(g.score).toEqual([2, 0]);
  });
  it('a tap passes, a press when it arrives is an alley-oop', () => {
    const { g, p, mate, go } = chance(7);
    Object.assign(mate, { x: g.ring(0)[0] - 3, z: 2.5 });
    go(0.05, { main: true, mx: 0.8, mz: 0.5 });
    go(DT, { mainUp: true, mx: 0.8, mz: 0.5 });
    expect(g.ball.to).toBe(mate);
    for (let k = 0; k < 200 && !mate.slam; k++) {
      const s = g.due(mate);
      g.step(DT, g.players.map((x) => ({ ...REST, main: x === mate && s !== null && s < 0.1 })));
    }
    expect(mate.slam?.oop).toBe(true);
    go(0.9);
    expect(g.score).toEqual([2, 0]);
    expect(p.deeds.assists).toBe(1);
  });
  it('whoever keeps the ball too long has to give it away', () => {
    const { g, go } = chance(9);
    go(KEEP + 0.2);
    expect(g.ball.owner?.who.team).toBe(1);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 5; s++) if (hoops(2, s * 17, [2, 0]).g.result().winner === 0) won++;
    expect(won).toBeGreaterThanOrEqual(4);
  });
});

describe('snowball fight', () => {
  it.each([1, 2, 3, 4])('teams of %i play to the end, on the field', (n) => {
    const { g, t } = snow(n, n * 31, [1, 1], (g) => {
      for (const p of g.players) {
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(g.long);
        expect(p.balls).toBeGreaterThanOrEqual(0);
      }
    });
    expect(g.done).toBe(true);
    expect(t).toBeLessThan(160);
  });
  function duel() {
    const g = new Snowfight(crew(2), { rng: seeded(5), bodies: false, mishaps: false });
    for (let t = 0; t < 4; t += DT) g.step(DT, []);
    g.walls = [];
    const [p, foe, mate, other] = g.players as [Thrower, Thrower, Thrower, Thrower];
    Object.assign(p, { x: -3, z: 0 });
    Object.assign(foe, { x: 3, z: 0 });
    Object.assign(mate, { x: -g.long + 1, z: 4 });
    Object.assign(other, { x: g.long - 1, z: -4 });
    const go = (s: number, a: Partial<Input> = {}, b: Partial<Input> = {}) => {
      g.step(DT, [{ ...REST, ...a }, { ...REST, ...b }]);
      for (let t = DT; t < s - 1e-6; t += DT) g.step(DT, []);
    };
    const hard = () => {
      go(DT, { main: true });
      while (g.bar(p) < 0.9) go(DT);
      go(DT, { mainUp: true });
    };
    return { g, p, foe, mate, other, go, hard };
  }
  it('a full throw hits and counts two; three hits make a snowman, and friends thaw it', () => {
    const { g, p, foe, other, go, hard } = duel();
    hard();
    go(0.8);
    expect(g.score).toEqual([2, 0]);
    for (let k = 0; k < 2; k++) {
      hard();
      go(0.8);
    }
    expect(foe.frozen).toBeGreaterThan(0);
    expect(g.score).toEqual([8, 0]);
    expect(p.balls).toBe(0);
    Object.assign(other, { x: foe.x + 1.2, z: foe.z });
    go(1.1);
    expect(foe.frozen).toBe(0);
    expect(foe.cold).toBe(0);
    expect(other.deeds.thaws).toBe(1);
  });
  it('without help the sun does it', () => {
    const { foe, go } = duel();
    Object.assign(foe, { frozen: FROZEN, cold: COLD });
    go(FROZEN + 0.1);
    expect(foe.frozen).toBe(0);
  });
  it('down in the snow quick throws fly over, and new balls are made', () => {
    const { g, p, foe, go } = duel();
    foe.balls = 0;
    go(0.3, {}, { second: true });
    go(0.05, { main: true });
    go(0.8, { mainUp: true });
    expect(p.balls).toBe(HANDS - 1);
    expect(g.score).toEqual([0, 0]);
    expect(foe.balls).toBeGreaterThan(0);
  });
  it('ducking at the last moment catches it', () => {
    const { g, foe, go, hard } = duel();
    foe.balls = 1;
    hard();
    for (let k = 0; k < 100 && !foe.deeds.catches; k++) go(DT, {}, { second: (g.coming(foe)?.s ?? 9) < 0.1 });
    expect(foe.deeds.catches).toBe(1);
    expect(foe.balls).toBe(2);
    expect(g.score).toEqual([0, 0]);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 5; s++) if (snow(2, s * 17, [2, 0]).g.result().winner === 0) won++;
    expect(won).toBeGreaterThanOrEqual(4);
  });
});

describe('down the mountain', () => {
  it.each([3, 4])('teams of %i all arrive, on the mountain and in the picture', (n) => {
    const { g, t } = race(n, n * 31, [1, 1], (g) => {
      const lead = Math.max(...g.players.map((p) => p.s));
      for (const p of g.players) {
        expect(Number.isFinite(p.x + p.y + p.s)).toBe(true);
        expect(lead - p.s).toBeLessThan(REACH + 1);
        if (!p.home) expect(Math.abs(p.x - ridge(p.s))).toBeLessThan(edge(p.s) + 1.5);
        expect(p.y).toBeCloseTo(ground(p.x, p.s) + p.up, 5);
        expect(p.up).toBeGreaterThanOrEqual(0);
      }
    });
    expect(g.done).toBe(true);
    expect(t).toBeLessThan(110);
    expect(g.players.map((p) => p.home!.place).sort()).toEqual(Array.from({ length: n * 2 }, (_, i) => i + 1));
  });
  /** Two side by side on an empty course. */
  function pair() {
    const g = new Race(crew(1), { rng: seeded(5), bodies: false, mishaps: false });
    g.feats = [];
    for (let t = 0; t < 4; t += DT) g.step(DT, []);
    const [p, o] = g.players as [Rider, Rider];
    Object.assign(p, { x: 0, s: 20 });
    Object.assign(o, { x: 1.6, s: 20 });
    const go = (s: number, a: Partial<Input> = {}) => {
      g.step(DT, [{ ...REST, ...a }]);
      for (let t = DT; t < s - 1e-6; t += DT) g.step(DT, []);
    };
    return { g, p, o, go };
  }
  it('whoever touches is pushed aside, and nobody falls', () => {
    const { p, o, go } = pair();
    Object.assign(o, { x: 0.5 });
    go(0.6);
    expect(o.x - p.x).toBeGreaterThan(0.9);
    expect([p.state, o.state]).toEqual(['free', 'free']);
  });
  it('pedalling is faster, and takes the breath away', () => {
    const { p, o, go } = pair();
    Object.assign(o, { x: 4 });
    go(1.8, { main: true });
    expect(p.hard).toBe(true);
    expect(p.s).toBeGreaterThan(o.s + 1.5);
    go(1.2);
    expect(p.puffed).toBeGreaterThan(0);
    expect(p.hard).toBe(false);
    go(6, { mainUp: true });
    expect(p.breath).toBeGreaterThan(0.6);
  });
  it('three trails go apart and meet again, and one can ride everywhere between them', () => {
    for (const s of MEET) for (const i of [0, 1, 2]) expect(trail(i, s)).toBeCloseTo(ridge(s), 5);
    for (const [k, m] of MEET.slice(0, 3).entries()) {
      const s = (m + MEET[k + 1]!) / 2;
      expect(fork(s).wide).toBe(1);
      const x = [0, 1, 2].map((i) => trail(i, s)).sort((a, b) => a - b);
      expect(x[1]! - x[0]!).toBeGreaterThan(4);
      expect(x[2]! - x[1]!).toBeGreaterThan(4);
      for (const i of [0, 1, 2]) {
        expect(on(trail(i, s), s)).not.toBeNull();
        expect(Math.abs(trail(i, s) - ridge(s))).toBeLessThan(edge(s) - 3);
      }
      expect(on(ridge(s) + edge(s), s)).toBeNull();
    }
  });
  it('trees never stand on a trail', () => {
    const trees = course(seeded(3)).filter((f) => f.kind === 'tree');
    expect(trees.length).toBeGreaterThan(60);
    for (const f of trees) for (const [i, t] of TRAILS.entries()) expect(Math.abs(f.x - trail(i, f.s))).toBeGreaterThan(t.half + 1);
  });
  it('off the trails it is slower, and a tree in the way hurts', () => {
    const { g, p, o, go } = pair();
    const s = (MEET[1]! + MEET[2]!) / 2 - 12;
    const wild = () => ridge(p.s) + edge(p.s) - 1;
    Object.assign(p, { s, x: ridge(s) + edge(s) - 1, idle: 0 });
    Object.assign(o, { s, x: trail(1, s) });
    for (let t = 0; t < 1.5; t += DT) {
      p.x = wild();
      o.x = trail(1, o.s);
      go(DT);
    }
    expect([p.rough, o.rough]).toEqual([true, false]);
    expect(o.v).toBeGreaterThan(p.v + 1);
    g.feats = [{ kind: 'tree', s: p.s + 5, x: p.x, w: 0.6 }];
    go(0.5, { second: true });
    expect(p.state).toBe('down');
  });
  it('it is steep on the way, and flat at both ends', () => {
    expect(steep(0)).toBe(0);
    expect(steep(LONG)).toBe(0);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => steep(i * 11)))).toBeGreaterThan(0.9);
  });
  it('rocks knock over, unless one jumps', () => {
    for (const jump of [false, true]) {
      const { g, p, go } = pair();
      g.feats = [{ kind: 'rock', s: p.s + 14, x: p.x, w: 0.8 }];
      while (p.s < g.feats[0]!.s - 4) go(DT);
      go(0.5, { second: jump });
      expect(p.state).toBe(jump ? 'free' : 'down');
    }
  });
  it('a ramp, a somersault, and more speed', () => {
    const { g, p, go } = pair();
    g.feats = [{ kind: 'ramp', s: p.s + 8, x: p.x, w: 2 }];
    while (p.ground && p.s < 60) go(DT);
    go(DT, { main: true });
    go(1.4);
    expect(p.deeds.stunts).toBe(1);
    expect(p.state).toBe('free');
  });
  it('whoever is first wins, computers count but do not take a place', () => {
    const who = crew(3).map((w, i) => ({ ...w, id: i < 2 ? i + 1 : -i }));
    const g = new Race(who, { rng: seeded(9), bodies: false, mishaps: false });
    for (let t = 0; t < 4; t += DT) g.step(DT, []);
    g.players.forEach((p, i) => Object.assign(p, { s: LONG - 1 - [5, 2, 0, 9, 10, 11][i]!, v: 14 }));
    for (let t = 0; t < 30 && !g.done; t += DT) g.step(DT, []);
    expect(g.result().ranks).toMatchObject([{ id: 2, place: 1, text: '2. im Ziel' }, { id: 1, place: 2, text: '3. im Ziel' }]);
  });
  it('better computers are faster', () => {
    let sum = 0;
    for (let s = 1; s <= 5; s++) for (const p of race(3, s * 17, [2, 0]).g.players) sum += p.home!.place * (p.who.team ? 1 : -1);
    expect(sum).toBeGreaterThan(0);
  });
});

describe('freestyle', () => {
  it.each([1, 2, 4])('teams of %i: everyone rides twice, one after another, and it ends', (n) => {
    const seen: string[] = [];
    const { g, t } = free(n, n * 23, [1, 1], (g) => {
      const now = `${g.round}:${g.rider.who.id}`;
      if (seen.at(-1) !== now) seen.push(now);
      expect(g.players.filter((p) => p.place === 'run')).toEqual([g.rider]);
      for (const p of g.players) expect(Number.isFinite(p.x + p.y + p.z + p.s + p.flip + p.yaw + p.tilt)).toBe(true);
    });
    expect(g.done).toBe(true);
    expect(seen).toHaveLength(n * 2 * RUNS);
    expect(new Set(seen).size).toBe(n * 2 * RUNS);
    expect(t).toBeLessThan(n * 2 * 65);
    for (const p of g.players) {
      expect(p.runs).toHaveLength(RUNS);
      expect(g.best(p)).toBe(Math.max(...p.runs.map((r) => r.points + r.jury)));
      for (const r of p.runs) expect(r.jury).toBeLessThanOrEqual(20);
    }
  });
  /** The first one rides, the other one sits in the lift. */
  function slope(o: Options = {}) {
    const g = new Freestyle(crew(1), { rng: seeded(5), bodies: false, mishaps: false, ...o });
    const step = (a: Partial<Input> = {}, b: Partial<Input> = {}) => g.step(DT, g.players.map((p) => ({ ...REST, ...(p === g.rider ? a : b) })));
    while (g.phase !== 'play') step();
    const p = g.rider;
    const o2 = g.players.find((x) => x !== p)!;
    /** High in the air, with nothing below. */
    const up = (vy = 9) => Object.assign(p, { s: 60, v: 5, x: 0, y: 1.4, vy, ground: null });
    return { g, p, o: o2, step, up };
  }
  it('let go at the edge one flies higher', () => {
    const fly = (early: number | null) => {
      const { g, p, step } = slope();
      const f = COURSE.find((f) => f.kind === 'kicker' && f.worth === 1)!;
      Object.assign(p, { x: f.x, s: f.s - 6, v: 15 });
      step({ main: true });
      let gone = false;
      while (p.ground && p.s < 70) {
        const now: boolean = early !== null && !gone && f.s + f.long - p.s < early;
        gone ||= now;
        step(now ? { mainUp: true } : {});
      }
      expect(g.log.some((e) => e.kind === 'fly')).toBe(true);
      return p.vy;
    };
    expect(fly(1)).toBeGreaterThan(fly(null) + 1);
  });
  it('a whole somersault counts, half a one hurts', () => {
    for (const whole of [true, false]) {
      const { g, p, step, up } = slope();
      up();
      step({ main: true });
      while (p.flip < (whole ? 5.9 : 2.6)) step();
      step({ mainUp: true });
      while (!p.ground) step(whole ? {} : { mz: 0 });
      expect(p.state).toBe(whole ? 'free' : 'down');
      expect(g.now.tricks.map((x) => x.name)).toEqual(whole ? ['Salto'] : []);
    }
  });
  it('the same trick again counts half', () => {
    const { g, p } = slope();
    g.gain(p, 'Salto', 12);
    g.gain(p, 'Salto', 12);
    expect(g.now.tricks.map((x) => x.points)).toEqual([12, 6]);
  });
  it('on a rail one keeps the balance, or slips off', () => {
    for (const keep of [true, false]) {
      const { g, p, step } = slope();
      const f = COURSE.find((f) => f.kind === 'rail')!;
      Object.assign(p, { s: f.s + 0.5, x: f.x, y: 1, vy: -1, v: 14, ground: null });
      for (let k = 0; k < 20 && !p.on; k++) step();
      expect(p.on).toBe(f);
      while (p.on) step({ mx: keep ? Math.max(-1, Math.min(1, -p.tilt * 3)) : 1 });
      expect(p.state).toBe(keep ? 'free' : 'down');
      if (keep) expect(g.now.points).toBeGreaterThan(8);
      else expect(g.now.points).toBeLessThan(3);
    }
  });
  it('snowballs hit, and ducking helps', () => {
    let [stood, ducked] = [0, 0];
    for (const duck of [false, true]) {
      const { o, step } = slope();
      for (let i = 0; i < 4; i++) {
        step({ second: duck }, { main: true });
        for (let k = 0; k < 75; k++) step();
      }
      expect(o.balls).toBe(0);
      if (duck) ducked = o.deeds.hits;
      else stood = o.deeds.hits;
    }
    expect(stood).toBeGreaterThan(1);
    expect(ducked).toBeLessThan(stood);
  });
  it('team mates cheer instead of throwing', () => {
    const who = crew(2).map((w) => ({ ...w, team: 0 as const }));
    const g = new Freestyle(who, { rng: seeded(5), bodies: false, together: true });
    while (g.phase !== 'play') g.step(DT, []);
    const was = g.rider.charge;
    g.step(DT, g.players.map((p) => ({ ...REST, main: p !== g.rider })));
    expect(g.balls).toHaveLength(0);
    expect(g.rider.charge).toBeGreaterThan(was);
  });
  it('the jury gives marks, and the audience has a say', () => {
    const jury = (mark: number) => {
      const { g, p, o, step } = slope();
      p.s = PARK - 1;
      while (g.phase === 'play') step();
      expect(g.says(o).rate).toBe(0);
      expect(g.says(p).rate).toBeUndefined();
      step({ mark: 10 }, { mark });
      expect(g.says(o).rate).toBe(mark);
      while (g.phase === 'vote') step();
      expect(g.t).toBeLessThan(0.1);
      return g.now.jury;
    };
    // One mark, and that of the audience: 1 for a run without tricks
    expect(jury(1)).toBe(2);
    expect(jury(9)).toBe(10);
  });
  it('trouble is the same for everyone: it only comes with the second run', () => {
    free(2, 77, [1, 1], (g) => expect(g.mishap === null).toBe(g.round === 0));
  });
  it('the best one goes last in the second run', () => {
    let order: number[] = [];
    let last = -1;
    free(2, 41, [2, 0], (g) => {
      if (g.round === 1 && !order.length) order = g.order().map((p) => p.who.id);
      if (g.round === 1 && g.turn === 3) last = g.rider.who.id;
    });
    expect(last).toBe(order[0]);
  });
  it('better computers have more points', () => {
    let sum = 0;
    for (let s = 1; s <= 4; s++) {
      const { g } = free(2, s * 17, [2, 0]);
      for (const p of g.players) sum += g.best(p) * (p.who.team ? -1 : 1);
    }
    expect(sum).toBeGreaterThan(100);
  });
});

describe('diving', () => {
  it.each([3, 4])('teams of %i dive three times, and it ends', (n) => {
    const { g, t } = dive(n, n * 13, [1, 1], (g) => {
      for (const p of g.players) expect(Number.isFinite(p.x + p.y + p.z + p.tilt + p.turn)).toBe(true);
    });
    expect(g.done).toBe(true);
    expect(t).toBeLessThan(90);
    for (const p of g.players) {
      expect(p.leaps).toHaveLength(ROUNDS);
      expect(p.total).toBe(p.leaps.reduce((a, l) => a + l.points, 0));
    }
  });
  /** Everyone on the board, this many seconds before the jump. */
  function boards(before: number, round = 0) {
    const g = new Diving(crew(2), { rng: seeded(5), bodies: false, mishaps: false });
    while (g.phase !== 'board') g.step(DT, []);
    if (round) {
      g.round = round;
      (g as unknown as { climb(): void }).climb();
    }
    while (g.t < JUMP - before) g.step(DT, []);
    const at = (lane: number) => g.players.find((p) => p.lane === lane)!;
    const go = (p: Diver, a: Partial<Input>) => g.step(DT, g.players.map((o) => (o === p ? { ...REST, ...a } : REST)));
    return { g, at, go };
  }
  it('jumping right on the count goes highest', () => {
    const high = [-0.03, 0.15, 0.32].map((late) => {
      const { at, go } = boards(-late);
      go(at(0), { main: true, mainUp: true });
      expect(at(0).place).toBe('air');
      return at(0).start;
    });
    expect(high).toEqual([2, 1, 0]);
    // During the count nothing happens yet.
    const { at, go } = boards(1.5);
    go(at(0), { main: true });
    expect(at(0).place).toBe('board');
  });
  it('a shove makes the neighbour sway, two in a row throw off, and the stick holds against it', () => {
    const { g, at, go } = boards(5);
    go(at(1), { second: true, mx: 1 });
    for (let i = 0; i < 40; i++) go(at(1), {});
    expect(at(2).tilt).toBeGreaterThan(0.35);
    expect(at(0).tilt).toBe(0);
    for (let i = 0; i < 60; i++) go(at(2), { mx: at(2).tilt > 0.05 ? -1 : 0 });
    expect(Math.abs(at(2).tilt)).toBeLessThan(0.1);
    for (let n = 0; n < 3 && at(2).place === 'board'; n++) {
      go(at(1), { second: true, mx: 1 });
      for (let i = 0; i < 68; i++) go(at(1), {});
    }
    expect(at(2).place).not.toBe('board');
    expect(g.log.some((e) => e.kind === 'topple')).toBe(true);
  });
  /** Jumps in time, holds, and lets go once it would get in straight. */
  function leap(round: number, more: (g: Diving, p: Diver) => Partial<Input>, goal = 1) {
    const { g, at, go } = boards(0, round);
    const p = at(0);
    go(p, { main: true, ...more(g, p) });
    while (p.place === 'air') {
      const half = Math.round((p.turn + 0.8 + 1.3 * g.left(p)) / Math.PI);
      go(p, { mainUp: goal > 0 && p.small && half >= goal && g.crooked(p) < 0.1, ...more(g, p) });
    }
    return p.leaps[0]!;
  }
  it('held it turns, let go in time it gets in clean, held too long it is a bomb', () => {
    const good = leap(0, () => ({}), 3);
    expect(good).toMatchObject({ half: 3, how: 'fine', name: '1,5-facher Salto' });
    expect(Math.min(...good.marks)).toBeGreaterThan(8);
    const bomb = leap(0, () => ({}), 0);
    expect(bomb.how).toBe('bomb');
    expect(bomb.points).toBeLessThan(good.points / 2);
  });
  it('the harder the more points; backwards and twists are written down', () => {
    let done = false;
    const twist = leap(2, (_, p) => ({ mz: 1, second: p.air > 0.3 && !done && (done = true) }), 5);
    expect(twist).toMatchObject({ half: 5, back: true, twists: 1, name: '2,5-facher Salto rückwärts mit Schraube' });
    expect(twist.hard).toBeGreaterThan(leap(2, () => ({}), 5).hard);
  });
  it('the shark never belly-flops', () => {
    const g = new Diving(crew(2).map((w) => ({ ...w, char: 3 })), { rng: seeded(3), bodies: false, mishaps: false });
    while (g.phase !== 'board') g.step(DT, []);
    for (const p of g.players) p.charge = 1;
    while (g.players.some((p) => p.place !== 'water')) g.step(DT, g.players.map((p) => ({ ...REST, main: g.t > JUMP, extra: p.place === 'air' })));
    for (const p of g.players) expect(p.leaps[0]).toMatchObject({ how: 'fine' });
  });
  it('people are ranked by points, and equal ones share a place', () => {
    const g = new Diving(crew(3).map((w, i) => ({ ...w, id: i < 3 ? i + 1 : -i })), { rng: seeded(2), bodies: false });
    g.players.forEach((p, i) => (p.total = [120, 150, 120, 200, 10, 10][i]!));
    expect(g.result().ranks).toMatchObject([{ id: 2, place: 1, text: '150 Punkte' }, { id: 1, place: 2 }, { id: 3, place: 2 }]);
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 6; s++) won += dive(3, s * 19, [2, 0]).g.order()[0]!.who.team === 0 ? 1 : 0;
    expect(won).toBeGreaterThan(4);
  });
});

describe('sumo', () => {
  it.each([3, 4])('teams of %i fight all rounds, and only the last one stays in the ring', (n) => {
    let was = '';
    let rounds = 0;
    const { g, t } = sumo(n, n * 17, [1, 1], (g) => {
      for (const p of g.players) expect(Number.isFinite(p.x + p.y + p.z + p.vx + p.steady)).toBe(true);
      if (was === 'play' && g.phase !== 'play') {
        rounds++;
        expect(g.out).toHaveLength(n * 2 - 1);
        expect(g.winner!.where).toBe('ring');
      }
      was = g.phase;
    });
    expect(g.done).toBe(true);
    expect(rounds).toBe(BASHOS);
    expect(t).toBeLessThan(170);
  });
  /** Two of four in the middle, the others wait at the side. */
  function pair() {
    const g = new Sumo(crew(2), { rng: seeded(4), bodies: false, mishaps: false });
    while (g.phase !== 'play') g.step(DT, []);
    const [a, b, c, d] = g.players as [Rikishi, Rikishi, Rikishi, Rikishi];
    Object.assign(a, { x: -0.8, z: 0, heading: 0 });
    Object.assign(b, { x: 0.8, z: 0, heading: Math.PI });
    Object.assign(c, { x: 0, z: -4 });
    Object.assign(d, { x: 0, z: 4 });
    const go = (n: number, one: Partial<Input> = {}, two: Partial<Input> = {}) => {
      for (let i = 0; i < n; i++) g.step(DT, [{ ...REST, ...(i ? { mx: one.mx ?? 0 } : one) }, { ...REST, ...(i ? {} : two) }]);
    };
    return { g, a, b, go };
  }
  it('a charged bump pushes further than a tap, and holding out hardly moves', () => {
    const far = (load: number, brace: boolean) => {
      const { b, go } = pair();
      go(1, { main: true });
      go(Math.round(load * 60));
      // Too early for a counter, but in time to hold out
      if (brace) go(18, {}, { second: true });
      go(1, { mainUp: true });
      go(50);
      return b.x;
    };
    const [tap, full, held] = [far(0, false), far(SWING + 0.2, false), far(SWING + 0.2, true)];
    expect(tap).toBeGreaterThan(1.4);
    expect(full).toBeGreaterThan(tap + 0.8);
    expect(held).toBeLessThan(full - 1);
  });
  it('holding out in the right moment throws the other one back', () => {
    const { g, a, b, go } = pair();
    Object.assign(a, { x: -1.4 });
    go(1, { main: true });
    go(1, { mainUp: true }, { second: true });
    go(40);
    expect(b.deeds.parries).toBe(1);
    expect(a.x).toBeLessThan(-2);
    expect(g.log.some((e) => e.kind === 'parry')).toBe(true);
  });
  it('without balance one rolls over, and pressing gets up sooner', () => {
    const time = (press: boolean) => {
      const { b, go } = pair();
      b.steady = 0.05;
      go(1, { main: true });
      go(1, { mainUp: true });
      let n = 0;
      while (b.state !== 'down') go(1);
      while (b.state === 'down' && n < 400) go(1, {}, { main: press && n++ % 8 === 0 || !press && n++ < 0 });
      return n;
    };
    expect(time(true)).toBeLessThan(time(false) * 0.6);
  });
  it('whoever pushes someone out gets a point, and those who are out throw cushions', () => {
    const { g, a, b, go } = pair();
    Object.assign(a, { x: g.r - 2 });
    Object.assign(b, { x: g.r - 0.6 });
    go(1, { main: true });
    go(1, { mainUp: true, mx: 1 });
    go(30);
    expect(b.where).not.toBe('ring');
    expect(a.deeds.outs).toBe(1);
    expect(a.total).toBe(1);
    while (b.where !== 'mat') go(1);
    go(60);
    go(1, {}, { main: true });
    expect(g.pillows).toHaveLength(1);
    expect(g.pillows[0]!.by).toBe(b);
  });
  it('the ring gets smaller; the legs alone keep away from the edge', () => {
    const { g, a, go } = pair();
    const r = g.r;
    Object.assign(a, { x: -r + 0.5, z: 1 });
    for (let i = 0; i < 200; i++) g.step(DT, [{ ...REST, help: true }]);
    expect(a.where).toBe('ring');
    expect(Math.hypot(a.x, a.z)).toBeLessThan(r - 1.2);
    while (g.t < FIRST + 0.1 && g.phase === 'play') go(1);
    expect(g.r).toBeLessThan(r);
  });
  it('the hen saves itself while it falls', () => {
    const { g, a, go } = pair();
    Object.assign(a, { char: CHARS[6], charge: 1, x: -g.r - 0.3 });
    go(2);
    expect(a.where).toBe('fall');
    go(1, { extra: true });
    expect(a.where).toBe('ring');
    expect(g.out).toHaveLength(0);
    go(110);
    expect(a.where).toBe('ring');
  });
  it('people together do not push each other, but computers do', () => {
    const g = new Sumo(crew(3), { rng: seeded(4), bodies: false, together: true });
    const [a, b, c, d] = g.players as Rikishi[];
    expect(g.rivals(a!)).not.toContain(c);
    expect(g.rivals(a!)).toContain(b);
    expect(g.rivals(b!)).toContain(d);
    expect(g.result().ranks).toBeNull();
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 8; s++) {
      const team = (t: number) => g.players.filter((p) => p.who.team === t).reduce((n, p) => n + p.total, 0);
      const { g } = sumo(3, s * 23, [2, 0]);
      won += team(0) > team(1) ? 1 : 0;
    }
    expect(won).toBeGreaterThan(5);
  });
});

describe('bobsleigh', () => {
  it.each([2, 3, 4])('crews of %i race until one has won twice', (n) => {
    const { g, t } = bob(n, n * 11, [1, 1], (g) => {
      for (const p of g.players) expect(Number.isFinite(p.x + p.y + p.z + p.bob.u + p.bob.tip)).toBe(true);
      expect(Math.abs(g.bobs[0].s - g.bobs[1].s)).toBeLessThan(22);
    });
    expect(g.done).toBe(true);
    const { score, winner } = g.result();
    expect(Math.max(...score)).toBe(WINS);
    expect(score[winner]).toBe(WINS);
    expect(t).toBeLessThan(160);
  });
  function start() {
    const g = new Bobsleigh(crew(2), { rng: seeded(6), bodies: false, mishaps: false });
    while (g.phase !== 'play') g.step(DT, []);
    const [red, blue] = g.bobs;
    const go = (f: (p: Racer) => Partial<Input>) => g.step(DT, g.players.map((p) => ({ ...REST, ...f(p) })));
    return { g, red, blue, go };
  }
  it('pushing in time is faster than pressing wildly', () => {
    const { g, red, blue, go } = start();
    let n = 0;
    while (red.s < BOARD - 1) {
      const off = Math.abs(g.clock + DT - Math.round((g.clock + DT) / BEAT) * BEAT);
      n++;
      go((p) => ({ main: p.bob === red ? off < DT / 2 + 0.001 : n % 7 === 0 }));
    }
    expect(red.v).toBeGreaterThan(blue.v + 1);
    expect(red.crew[0]!.deeds.beats).toBeGreaterThan(2);
  });
  it('whoever does not jump in is dragged along until they climb in', () => {
    const { red, go } = start();
    const [a, b] = red.crew as [Racer, Racer];
    while (red.s < PUSH + 1) go((p) => ({ main: p !== b && red.s > BOARD }));
    expect(a.where).toBe('in');
    expect(b.where).toBe('drag');
    for (let i = 0; i < 40; i++) go((p) => ({ main: p === b && i % 6 === 0 }));
    expect(b.where).toBe('in');
  });
  /** Both bobs with everyone in them, somewhere on the way. */
  function riding(s: number) {
    const all = start();
    for (const b of all.g.bobs) {
      Object.assign(b, { s, v: 20 });
      for (const p of b.crew) p.where = 'in';
    }
    return all;
  }
  it('leaning into the bend keeps it up, leaning out tips it over', () => {
    let s = 100;
    while (Math.abs(bend(s)) * 400 < 4.5) s++;
    const right = Math.sign(bend(s));
    const { g, red, blue, go } = riding(s - 14);
    blue.s -= 9;
    let tip = 0;
    for (let i = 0; i < 80 && !red.spill; i++) {
      go((p) => ({ mx: p.bob === red ? -right : g.need(blue) }));
      tip = Math.max(tip, Math.abs(blue.tip));
    }
    expect(red.spill).toBeGreaterThan(0);
    expect(red.crew[0]!.where).toBe('spill');
    expect(tip).toBeLessThan(0.6);
    // Together they get up again.
    let n = 0;
    while (red.spill > 0) go((p) => ({ main: n++ % 9 === 0 && p.bob === red, mx: g.need(p.bob) }));
    expect(n / 4).toBeLessThan(110);
    expect(red.crew.every((p) => p.where === 'in')).toBe(true);
  });
  it('hits tip the other bob, more so all at once, and ducking protects', () => {
    const hit = (who: number, duck: boolean) => {
      const { g, red, blue, go } = riding(66);
      Object.assign(red, { u: -1 });
      Object.assign(blue, { u: 1.2 });
      if (duck) go((p) => ({ second: p.bob === blue }));
      const was = blue.tip;
      go((p) => ({ main: p.bob === red && p.seat < who }));
      expect(g.log.some((e) => e.kind === 'hauruck')).toBe(who === 2);
      return blue.tip - was;
    };
    expect(hit(1, false)).toBeGreaterThan(0.2);
    expect(hit(2, false)).toBeGreaterThan(hit(1, false) * 2);
    expect(hit(1, true)).toBeLessThan(hit(1, false) * 0.7);
  });
  it('the first one down wins the run, and the next one starts from the top', () => {
    const { g, red, blue, go } = riding(DOWNHILL - 6);
    blue.s -= 8;
    while (g.phase === 'play') go(() => ({}));
    expect([red.wins, blue.wins]).toEqual([1, 0]);
    while (g.phase === 'break') go(() => ({}));
    expect(g.run).toBe(1);
    expect(red.s).toBeLessThan(1);
    expect(red.crew[0]!.where).toBe('push');
  });
  it('better computers win', () => {
    let won = 0;
    for (let s = 1; s <= 8; s++) won += bob(2, s * 29, [2, 0]).g.result().winner === 0 ? 1 : 0;
    expect(won).toBeGreaterThan(5);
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
  // More than thirty whole matches
  it('knows a noise, or silence on purpose, for everything that happens', { timeout: 30_000 }, () => {
    for (const n of Object.values(HEARD)) if (n) expect(Object.keys(NOISES)).toContain(n);
    const kinds = new Set<string>();
    for (let s = 1; s < 7; s++) for (const e of match(4, s * 7, [2, 2]).g.log) kinds.add(e.kind);
    for (let s = 1; s < 5; s++) for (const e of [...box(4, s * 7, [2, 1]).g.log, ...ice(3, s * 7, [2, 2]).g.log, ...hoops(3, s * 7, [2, 2]).g.log, ...snow(3, s * 7, [2, 2]).g.log, ...race(4, s * 7, [2, 2]).g.log, ...free(3, s * 7, [2, 1]).g.log, ...dive(4, s * 7, [2, 0]).g.log, ...sumo(4, s * 7, [2, 1]).g.log, ...bob(3, s * 7, [2, 0]).g.log]) kinds.add(e.kind);
    expect(kinds.size).toBeGreaterThan(88);
    expect([...kinds].filter((k) => !(k in HEARD))).toEqual([]);
  });
});
