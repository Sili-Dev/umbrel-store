import { describe, expect, it } from 'vitest';
import { dice } from '../client/games/kutter/parts.ts';
import { awards } from '../client/games/fuffziger/awards.ts';
import { looks } from '../client/games/fuffziger/looks.ts';
import { D, EXITS, keepOut, PLACES, SHOP, W, WCS, type Spot } from '../client/games/fuffziger/museum.ts';
import { TUNES } from '../client/games/fuffziger/noises.ts';
import { blank, copyOf } from '../client/games/fuffziger/paintings.ts';
import { score, type Song } from '../client/games/wrestle/songs.ts';
import { ARRESTS, cleanStick, CROWD, drawGuards, DT, goalFor, guardsFor, Museum, placeAt, REST, ROUND, type Input } from '../client/games/fuffziger/sim.ts';

const P = (id: number) => ({ id, name: `P${id}`, color: id - 1 });
function game(n = 3, guards = [1], seed = 7) {
  const m = new Museum(Array.from({ length: n }, (_, i) => P(i + 1)), guards, dice(seed));
  m.waiting = false;
  return m;
}
const run = (m: Museum, s: number, inputs: Record<number, Partial<Input>> = {}) => {
  for (let t = 0; t < s; t += DT) {
    m.step(DT, new Map(Object.entries(inputs).map(([id, i]) => [Number(id), { ...REST, ...i }])));
    // A tap counts once.
    for (const i of Object.values(inputs)) i.mainTap = i.secondTap = false;
  }
};
/** Takes control of a thief and puts them somewhere, with nobody else around. */
function put(m: Museum, id: number, at: Spot) {
  const t = m.thief(id)!;
  t.auto = false;
  Object.assign(t.guest, { x: at.x, z: at.z, vx: 0, vz: 0, plan: null });
  return t;
}
const before = (i: number): Spot => ({ x: PLACES[i]!.x, z: PLACES[i]!.z + 1.2 });
function forge(m: Museum, id: number, place: number, good = true) {
  const t = put(m, id, before(place));
  run(m, 1, { [id]: { main: true } });
  expect(t.photo).toBe(place);
  put(m, id, WCS[0]!.door);
  run(m, DT, { [id]: { mainTap: true } });
  expect(t.guest.at).toBe('wc');
  const motif = m.places[place]!.motif;
  expect(m.finish(id, good ? copyOf(motif) : { bg: 9, strokes: [{ c: 6, w: 3, p: [10, 10] }] })).toBe(true);
  expect(t.guest.at).toBe('hall');
  return t;
}
function steal(m: Museum, id: number, place: number, good = true) {
  const t = forge(m, id, place, good);
  put(m, id, before(place));
  expect(m.offer(id).main).toBe('Tauschen');
  run(m, 2.5, { [id]: { main: true } });
  expect(t.loot).toBe(place);
  return t;
}
function deliver(m: Museum, id: number) {
  put(m, id, EXITS[0]!);
  run(m, DT, { [id]: { mainTap: true } });
}
function arrest(m: Museum, guard: number, who: { x: number; z: number; vx: number; vz: number }) {
  const g = m.guard(guard)!;
  // Alone in a corner, so that it is clear who is meant.
  Object.assign(who, { x: -15, z: 7.5 });
  Object.assign(g, { x: -14, z: 7.5, heading: Math.PI });
  for (const x of m.guests) if (x !== who && Math.hypot(x.x + 15, x.z - 7.5) < 3) Object.assign(x, { x: 5, z: 3 });
  run(m, 0.9, { [guard]: { main: true } });
}

describe('roles', () => {
  it('needs one guard up to five people and two from six on', () => {
    expect([3, 4, 5, 6, 7, 8].map(guardsFor)).toEqual([1, 1, 1, 2, 2, 2]);
    expect([2, 3, 4, 5, 6].map(goalFor)).toEqual([3, 4, 5, 6, 6]);
  });
  it('lets those guard who have guarded least', () => {
    const times = new Map([[1, 1], [2, 0], [3, 1]]);
    for (let s = 1; s < 20; s++) expect(drawGuards([1, 2, 3], times, dice(s * 999))).toEqual([2]);
  });
  it('makes everybody look different', () => {
    const all = looks(CROWD + 8, dice(3));
    expect(new Set(all.map((l) => `${l.wear} ${l.style} ${l.extra}`)).size).toBe(CROWD + 8);
  });
});

describe('a theft', () => {
  it('goes from the photo to the exit, and enough of them win', () => {
    const m = game();
    for (const [i, id] of [[0, 2], [5, 3], [7, 2]] as const) {
      steal(m, id, i);
      deliver(m, id);
      run(m, 3.2);
      expect(m.ending === null).toBe(m.out < 3);
    }
    expect(m.ending?.winner).toBe('thieves');
    expect(m.forgeries.map((f) => f.like > 0.99)).toEqual([true, true, true]);
  });
  it('comes back in after delivering, with empty hands', () => {
    const m = game();
    const t = steal(m, 2, 1);
    expect(m.carries(t.guest)).toBe(true);
    deliver(m, 2);
    expect([t.guest.at, m.out, m.carries(t.guest)]).toEqual(['outside', 1, false]);
    run(m, 3.2);
    expect(t.guest.at).toBe('hall');
  });
  it('needs a photo, and something on the sheet', () => {
    const m = game();
    put(m, 2, WCS[1]!.door);
    run(m, DT, { 2: { mainTap: true } });
    expect(m.finish(2, copyOf(0))).toBe(false);
    run(m, DT, { 2: { mainTap: true } });
    put(m, 2, before(3));
    run(m, 1, { 2: { main: true } });
    put(m, 2, WCS[1]!.door);
    run(m, DT, { 2: { mainTap: true } });
    expect(m.finish(2, blank())).toBe(false);
    expect(m.thief(2)!.guest.at).toBe('wc');
  });
  it('tells the second copyist of a painting, who can throw the copy away', () => {
    const m = game();
    forge(m, 3, 4);
    steal(m, 2, 4);
    put(m, 2, { x: 0, z: 3 });
    put(m, 3, before(4));
    expect(m.offer(3).main).toBe('Kopie wegwerfen');
    run(m, DT, { 3: { mainTap: true } });
    expect(m.thief(3)!.fake).toBeNull();
    expect(m.forgeries).toHaveLength(1);
  });
  it('stops when the button is let go', () => {
    const m = game();
    const t = put(m, 2, before(2));
    run(m, 0.5, { 2: { main: true } });
    expect(m.progress(2)).toBeGreaterThan(0.4);
    run(m, 0.1);
    run(m, 0.5, { 2: { main: true } });
    expect(t.photo).toBeNull();
  });
  it('can be hidden behind a poster from the shop', () => {
    const m = game();
    const t = put(m, 2, SHOP.at);
    t.guest.poster = false;
    run(m, 1.2, { 2: { main: true } });
    expect(m.carries(t.guest)).toBe(true);
  });
});

describe('the guards', () => {
  it('catch a thief, and the original goes back', () => {
    const m = game();
    const t = steal(m, 2, 0);
    arrest(m, 1, t.guest);
    expect([t.caught, t.guest.at, m.places[0]!.fake, m.strikes]).toEqual([true, 'cell', null, 0]);
    expect(m.ghost(2)).toBeDefined();
    expect(m.ending).toBeNull();
    arrest(m, 1, put(m, 3, { x: 0, z: 0 }).guest);
    expect(m.ending?.winner).toBe('guards');
  });
  it('cause a panic with an innocent one, and are fired after three', () => {
    const m = game();
    for (let i = 1; i <= ARRESTS; i++) {
      arrest(m, 1, m.guests.find((g) => g.at === 'hall' && g.n < CROWD)!);
      expect([m.strikes, m.panic > 0]).toEqual([i, true]);
    }
    expect(m.ending?.winner).toBe('thieves');
  });
  it('close the exits with a forgery, and wait after a false alarm', () => {
    const m = game();
    const t = steal(m, 2, 6);
    const g = m.guard(1)!;
    Object.assign(g, before(5));
    run(m, DT, { 1: { secondTap: true } });
    expect([m.locked, g.wait > 14]).toEqual([0, true]);
    g.wait = 0;
    Object.assign(g, before(6));
    run(m, DT, { 1: { secondTap: true } });
    expect(m.locked).toBeGreaterThan(11);
    deliver(m, 2);
    expect([t.guest.at, m.out]).toEqual(['hall', 0]);
    run(m, 12);
    deliver(m, 2);
    expect(m.out).toBe(1);
  });
  it('win when the time is over', () => {
    const m = game();
    run(m, ROUND + 1);
    expect(m.ending?.winner).toBe('guards');
  });
});

describe('ghosts', () => {
  it('make the lights flicker, but not all the time', () => {
    const m = game();
    m.haunt(P(9));
    run(m, 5);
    run(m, DT, { 9: { mainTap: true } });
    expect(m.dark).toBeGreaterThan(2);
    run(m, 3);
    run(m, DT, { 9: { mainTap: true } });
    expect(m.dark).toBe(0);
  });
});

describe('coming and going', () => {
  it('keeps the sheet while the phone is away', () => {
    const m = game();
    const t = put(m, 2, before(0));
    run(m, 1, { 2: { main: true } });
    put(m, 2, WCS[0]!.door);
    run(m, DT, { 2: { mainTap: true } });
    m.paint(2, copyOf(3));
    m.away(2);
    run(m, 30);
    expect(t.guest.at).toBe('wc');
    expect(t.sheet).toEqual(copyOf(3));
  });
  it('moves like a guest until the stick is touched, and again when the phone is away', () => {
    const m = game();
    const t = m.thief(2)!;
    run(m, 20);
    expect(t.auto).toBe(true);
    run(m, DT, { 2: { x: 1 } });
    expect(t.auto).toBe(false);
    m.away(2);
    const { x, z } = t.guest;
    run(m, 30);
    expect(Math.hypot(t.guest.x - x, t.guest.z - z)).toBeGreaterThan(0.1);
  });
  it('gives back what a thief had who leaves, and ends without thieves or guards', () => {
    const m = game();
    steal(m, 2, 0);
    m.leave(2);
    expect([m.places[0]!.fake, m.ending]).toEqual([null, null]);
    m.leave(3);
    expect(m.ending?.winner).toBe('guards');
    const o = game();
    o.leave(1);
    expect(o.ending?.winner).toBe('thieves');
  });
});

describe('the crowd', () => {
  it('never gets stuck for long, and goes everywhere', () => {
    for (const seed of [1, 22, 333]) {
      const m = game(3, [1], seed);
      const last = m.guests.map((g) => ({ x: g.x, z: g.z, t: 0 }));
      const seen = new Set<string>();
      let worst = 0;
      for (let t = 0; t < 200; t += 0.5) {
        run(m, 0.5);
        m.guests.forEach((g, i) => {
          if (g.at !== 'hall') return void seen.add(g.at);
          const place = placeAt(g);
          if (place >= 0) seen.add(`p${place}`);
          expect(Math.abs(g.x) <= W / 2 && Math.abs(g.z) <= D / 2).toBe(true);
          const l = last[i]!;
          const moved = Math.hypot(g.x - l.x, g.z - l.z) > 0.25;
          // Whoever still has a way to go should be going.
          if (moved || !g.plan?.way.length) Object.assign(l, { x: g.x, z: g.z, t: 0 });
          else worst = Math.max(worst, (l.t += 0.5));
        });
      }
      expect(worst).toBeLessThan(3.5);
      expect(seen.size).toBe(10);
    }
  });
  it('whispers in front of bad forgeries, hardly in front of good ones', () => {
    const count = (good: boolean) => {
      const m = game(3, [1], 5);
      for (const i of [0, 3, 4, 7]) {
        steal(m, 2, i, good);
        m.thief(2)!.loot = null;
      }
      m.events.length = 0;
      run(m, 120);
      return m.events.filter((e) => e.kind === 'whisper').length;
    };
    expect(count(false)).toBeGreaterThan(count(true) * 3 + 5);
  });
  it('leaves everybody outside of walls', () => {
    for (let x = -W / 2; x < W / 2; x += 0.37) for (let z = -D / 2; z < D / 2; z += 0.37) {
      const a = { x, z };
      keepOut(a);
      const b = { ...a };
      keepOut(b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
    }
  });
});

it('takes only sticks that make sense', () => {
  expect(cleanStick({ x: 9, z: 0 })).toEqual({ x: 1, z: 0 });
  for (const d of [null, {}, { x: 'a', z: 1 }, { x: NaN, z: 0 }]) expect(cleanStick(d)).toBeNull();
});

describe('the tunes', () => {
  it.each(Object.entries(TUNES) as [string, Song][])('%s: all bars are full', (_, s) => {
    for (const line of [s.snare, s.hat, s.compBar, s.lowBar, s.kick]) expect(line).toHaveLength(16);
    for (const part of [s.a, s.b]) {
      expect(part.tune.split('|')).toHaveLength(part.chords.split(' ').length);
      for (const b of part.tune.split('|')) expect(b.split(/\s+/).filter(Boolean).reduce((n, w) => n + Number(w.split('.')[1]), 0)).toBe(16);
    }
    expect(score(s)).toHaveLength(16 * 32);
  });
});

it('has an award for everybody', () => {
  const m = game(6, [1, 2]);
  steal(m, 3, 0, false);
  steal(m, 4, 1);
  deliver(m, 4);
  arrest(m, 1, m.thief(5)!.guest);
  const all = awards(m);
  expect([...all.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  expect([all.get(1)!.name, all.get(3)!.name, all.get(4)!.name]).toEqual(['Langer Arm', 'Mut zur Lücke', 'Meisterfälscher']);
});
