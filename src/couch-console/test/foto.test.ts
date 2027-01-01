import { beforeEach, describe, expect, it } from 'vitest';
import { FotoGame, GUESS_MS, MOST, TIPS_MS } from '../client/games/foto/logic.ts';
import { LIMITS } from '../server/media.ts';

const P = (id: number, connected = true) => ({ id, name: `P${id}`, color: id, connected });
const file = (who: number, n: number) => `${who}${String(n).padStart(2, '0')}`.padStart(32, '0');
let g: FotoGame;
const send = (id: number, m: unknown, now = 0) => g.input(id, m, id === 1, now, () => 0.5);
function pick(id: number, n = 3, ready = true) {
  for (let i = 0; i < n; i++) {
    send(id, { t: 'add', id: file(id, i), kind: i ? 'photo' : 'video' });
    g.checked(file(id, i), true);
  }
  if (ready) send(id, { t: 'ready', on: true });
}
beforeEach(() => {
  g = new FotoGame();
  g.sync([P(1), P(2), P(3)]);
});

describe('picking', () => {
  it('starts when everybody is ready, and nothing comes twice', () => {
    pick(1); pick(2);
    expect(g.phase).toBe('pick');
    pick(3);
    expect(g.phase).toBe('spin');
    expect(g.rounds).toBe(9);
    const seen = new Set<string>();
    while (g.phase !== 'end') { seen.add(g.card!.item.id); g.skip(); }
    expect(seen.size).toBe(9);
  });
  it('is ready only with at least three pictures, all tried on the big screen', () => {
    pick(1, 2);
    expect(g.waiting()).toHaveLength(3);
    send(1, { t: 'add', id: file(1, 7), kind: 'video' });
    expect(send(1, { t: 'ready', on: true })).toBe(false);
    g.checked(file(1, 7), false);
    expect(send(1, { t: 'ready', on: true })).toBe(false);
    pick(1, 4);
    expect(g.waiting().map((p) => p.id)).toEqual([2, 3]);
    send(1, { t: 'remove', id: file(1, 0) });
    expect(g.waiting()).toHaveLength(2);
    send(1, { t: 'remove', id: file(1, 1) });
    expect(g.waiting()).toHaveLength(3);
  });
  it('plays as many rounds as the leader chose, from as many pictures as anyone likes', () => {
    expect(send(2, { t: 'rounds', n: 10 })).toBe(false);
    expect(send(1, { t: 'rounds', n: 11 })).toBe(false);
    send(1, { t: 'rounds', n: 10 });
    pick(1, 50); pick(2, 20); pick(3, 3);
    expect([g.rounds, g.pool.length]).toEqual([10, 72]);
    let n = 0;
    while (g.phase !== 'end') { n++; g.skip(); }
    expect(n).toBe(10);
  });
  it('takes 100 pictures from everybody, and a few more that turn out to be broken', () => {
    expect(MOST).toBe(100);
    pick(1, 110);
    expect(g.good(g.person(1)!)).toHaveLength(110);
    // A file is on the server before the game knows of it.
    expect(LIMITS.perSeat).toBeGreaterThan(110);
  });
  it('draws everybody about equally often, however much they brought', () => {
    const came = [0, 0, 0, 0];
    for (let k = 0; k < 60; k++) {
      g = new FotoGame();
      g.sync([P(1), P(2), P(3)]);
      send(1, { t: 'rounds', n: 10 });
      pick(1, 50); pick(2, 10); pick(3, 10);
      while (g.phase !== 'end') { came[g.card!.owner]!++; g.skip(); }
    }
    for (const c of came.slice(1)) expect(c).toBeGreaterThan(140);
  });
  it('can go on without someone who dawdles', () => {
    pick(1);
    expect(send(1, { t: 'start' })).toBe(false);
    pick(2);
    expect(send(2, { t: 'start' })).toBe(false);
    expect(send(1, { t: 'start' })).toBe(true);
    g.show(0);
    expect(g.options(3).map((o) => o.id)).toEqual([1, 2]);
  });
  it('starts when the last one everybody waited for leaves, but never with two', () => {
    g.sync([P(1), P(2), P(3), P(4)]);
    pick(1); pick(2); pick(3);
    g.sync([P(1), P(2)]);
    expect(g.phase).toBe('pick');
    g.sync([P(1), P(2), P(3)]);
    pick(3);
    expect(g.phase).toBe('spin');
  });
  it('starts when a fourth one leaves', () => {
    g.sync([P(1), P(2), P(3), P(4)]);
    pick(1); pick(2); pick(3);
    expect(g.phase).toBe('pick');
    g.sync([P(1), P(2), P(3)]);
    expect(g.phase).toBe('spin');
  });
  it('ignores nonsense', () => {
    for (const m of [null, 1, {}, { t: 'add' }, { t: 'add', id: '../x', kind: 'photo' }, { t: 'add', id: file(1, 1), kind: 'x' }, { t: 'tip', on: 2, at: 0 }, { t: 'next', at: 0 }]) expect(send(1, m)).toBe(false);
    send(1, { t: 'add', id: file(1, 1), kind: 'photo' });
    expect(send(2, { t: 'add', id: file(1, 1), kind: 'photo' })).toBe(false);
  });
});

describe('a round', () => {
  let owner = 0;
  let others: number[] = [];
  const tip = (by: number, on: number, now = 0) => send(by, { t: 'tip', at: g.at, on }, now);
  beforeEach(() => {
    pick(1); pick(2); pick(3);
    g.show(0);
    owner = g.card!.owner;
    others = [1, 2, 3].filter((i) => i !== owner);
  });
  const points = (id: number) => g.person(id)!.points;

  it('gives 100 for the right name, up to 50 for speed, and 50 to the owner for each wrong tip', () => {
    tip(others[0]!, owner, GUESS_MS / 2);
    tip(others[1]!, others[0]!, 0);
    expect(g.tick(GUESS_MS / 2)).toBe(false);
    tip(owner, others[0]!, GUESS_MS / 2);
    expect(g.tick(GUESS_MS / 2)).toBe(true);
    expect(g.phase).toBe('tips');
    expect(points(others[0]!)).toBe(0);
    g.tick(GUESS_MS / 2 + TIPS_MS);
    expect([points(others[0]!), points(others[1]!), points(owner)]).toEqual([125, 0, 50]);
    expect(g.view(others[0]!, false)).toMatchObject({ phase: 'reveal', right: true, won: 125, mine: false });
    expect(g.view(owner, false)).toMatchObject({ mine: true, fooled: 1, won: 50 });
  });
  it('ends when the time is up; no tip is not a wrong tip', () => {
    expect(g.tick(GUESS_MS - 1)).toBe(false);
    g.tick(GUESS_MS);
    g.tick(GUESS_MS + TIPS_MS);
    expect([1, 2, 3].map(points)).toEqual([0, 0, 0]);
  });
  it('lets a tip be changed, but not to yourself or a stranger', () => {
    tip(others[0]!, others[1]!);
    expect(tip(others[0]!, others[0]!)).toBe(false);
    expect(tip(others[0]!, 99)).toBe(false);
    tip(others[0]!, owner);
    expect(g.tips.get(others[0]!)!.on).toBe(owner);
  });
  it('does not tell a guesser whose picture it is', () => {
    const seen = JSON.stringify(g.view(others[0]!, true));
    expect(seen).not.toContain(g.card!.item.id);
    expect(g.view(others[0]!, true)).toEqual({ phase: 'guess', at: 0, mine: false, tip: null, options: [1, 2, 3].filter((i) => i !== others[0]).map((id) => ({ id, name: `P${id}`, color: id })) });
    for (const i of [...others, owner]) tip(i, [1, 2, 3].find((x) => x !== i)!);
    g.tick(1);
    expect(g.view(others[0]!, true)).toEqual({ phase: 'look' });
  });
  it('does not wait for a phone that is away', () => {
    g.sync([1, 2, 3].map((i) => P(i, i !== owner)));
    others.forEach((i) => tip(i, owner));
    expect(g.tick(1)).toBe(true);
  });
  it('goes on only with the leader, once per round', () => {
    g.tick(GUESS_MS); g.tick(GUESS_MS + TIPS_MS);
    expect(send(2, { t: 'next', at: 0 })).toBe(false);
    expect(send(1, { t: 'next', at: 0 })).toBe(true);
    expect([g.phase, g.at]).toEqual(['spin', 1]);
    expect(send(1, { t: 'next', at: 0 })).toBe(false);
  });
  it('forgets the pictures of whoever leaves, but finishes the round', () => {
    g.sync(others.map((i) => P(i)));
    expect(g.pool.every((c) => c.owner !== owner)).toBe(true);
    others.forEach((i) => tip(i, owner));
    g.tick(0); g.tick(TIPS_MS);
    expect(g.view(others[0]!, false)).toMatchObject({ owner: { id: owner } });
    send(1, { t: 'next', at: 0 }) || g.input(others[0]!, { t: 'next', at: 0 }, true, 0);
    expect(g.people.map((p) => p.id)).toEqual(others);
    g.show(0);
    expect(g.options(others[0]!).map((o) => o.id)).toEqual([others[1]]);
  });
  it('lets someone who comes late guess', () => {
    g.sync([P(1), P(2), P(3), P(4)]);
    expect(tip(4, owner)).toBe(true);
    expect(g.options(1).map((o) => o.id)).toEqual([2, 3]);
  });
  it('skips a broken picture and gives prizes at the end', () => {
    others.forEach((i) => tip(i, owner));
    tip(owner, others[0]!);
    g.tick(0); g.tick(TIPS_MS);
    g.input(1, { t: 'next', at: 0 }, true, 0);
    while (g.phase !== 'end') g.skip();
    expect(g.ranking().map((r) => r.place)).toEqual([1, 1, 3]);
    expect(g.awards().get(owner)!.name).toBe('Offenes Buch');
    expect(g.view(owner, false)).toMatchObject({ phase: 'end', place: 3 });
  });
  it('comes back after a reload with the time that was left', () => {
    tip(others[0]!, owner, 5000);
    const back = FotoGame.restore(JSON.parse(JSON.stringify(g.snapshot(5000))), 90_000)!;
    back.sync([P(1), P(2), P(3)]);
    expect(back.deadline).toBe(90_000 + GUESS_MS - 5000);
    for (const i of [1, 2, 3]) expect(back.view(i, false)).toEqual(g.view(i, false));
    expect(FotoGame.restore({ v: 0 }, 0)).toBeNull();
  });
});

describe('once more', () => {
  const finish = () => { while (g.phase !== 'end') g.skip(); };
  const again = (id = 1) => send(id, { t: 'again' });
  it('keeps the pictures and the chosen rounds, and starts from zero', () => {
    send(1, { t: 'rounds', n: 10 });
    pick(1); pick(2); pick(3);
    expect(again()).toBe(false);
    g.show(0);
    const { owner } = g.card!;
    const guesser = [1, 2, 3].find((i) => i !== owner)!;
    send(guesser, { t: 'tip', at: 0, on: owner });
    g.tick(GUESS_MS); g.tick(GUESS_MS + TIPS_MS);
    expect(g.person(guesser)!.points).toBeGreaterThan(0);
    send(1, { t: 'next', at: 0 });
    finish();
    expect(again(2)).toBe(false);
    expect(again()).toBe(true);
    expect([g.phase, g.rounds]).toEqual(['pick', 10]);
    expect(g.ranking().map((r) => [r.points, r.award])).toEqual([[0, null], [0, null], [0, null]]);
    expect(g.waiting()).toHaveLength(3);
    expect(g.people.map((p) => g.good(p).length)).toEqual([3, 3, 3]);
    for (const i of [1, 2, 3]) send(i, { t: 'ready', on: true });
    expect([g.phase, g.at, g.pool.length]).toEqual(['spin', 0, 8]);
  });
  it('shows what nobody has seen first, also after a reload', () => {
    send(1, { t: 'rounds', n: 10 });
    pick(1, 7); pick(2, 7); pick(3, 7);
    g = FotoGame.restore(JSON.parse(JSON.stringify(g.snapshot(0))), 0)!;
    g.sync([P(1), P(2), P(3)]);
    const seen = new Set<string>();
    const play = () => { while (g.phase !== 'end') { seen.add(g.card!.item.id); g.skip(); } };
    play();
    again();
    for (const i of [1, 2, 3]) send(i, { t: 'ready', on: true });
    play();
    expect(seen.size).toBe(20);
  });
  it('goes on without whoever left after the end, and with whoever came', () => {
    pick(1); pick(2); pick(3);
    finish();
    g.sync([P(1), P(2), P(4)]);
    again();
    expect(g.people.map((p) => p.id)).toEqual([1, 2, 4]);
  });
});
