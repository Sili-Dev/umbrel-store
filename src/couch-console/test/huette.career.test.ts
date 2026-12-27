import { describe, expect, test } from 'vitest';
import { ahead, BONUS, buy, cleanCareer, crowd, earn, fresh, isOpen, mayBuy, offers, PATH, PERKS, rankOf, SHOP, tally, type Career, type Perk } from '../client/games/huette/career.ts';
import { MENUS } from '../client/games/huette/menu.ts';
import { fitted, PLACES } from '../client/games/huette/places.ts';
import { DISHES, DT, partOf, REST, Shift, type Extras, type Item, type Role, type Station } from '../client/games/huette/sim.ts';
import { hint, news } from '../client/games/huette/news.ts';
import { helpers, obey } from '../client/games/huette/bots.ts';
import { evening, seeded, who } from './huette.play.ts';

const at = (id: string) => PLACES.findIndex((p) => p.id === id);
const shift = (id: string, own: Perk[] = [], extras: Extras = {}, seed = 3) => new Shift(PLACES[at(id)]!, ([['prep', 'cook'], ['service', 'till']] as Role[][]).map((roles, i) => ({ who: { ...who(i), id: i + 1 }, roles })), seeded(seed), { own, ...extras });
const run = (t: Shift, s: number, second = -1) => {
  for (let i = 0; i < Math.round(s / DT); i++) t.step(DT, t.players.map((_, k) => (k === second ? { ...REST, second: true } : REST)));
};
const quiet = (t: Shift) => ((t as unknown as { trouble: number }).trouble = 1e6);
const upset = (t: Shift) => ((t as unknown as { trouble: number }).trouble = -1);
const full = (t: Shift, on: Item['on']): Item => {
  t.clean--;
  return { ...t.make('teller'), on };
};

describe('the career', () => {
  test('starts with one place, and stars open the next', () => {
    let c = fresh();
    expect(PATH.map((p) => isOpen(c, p.id))).toEqual(PATH.map((_, i) => !i));
    expect(PATH.map((p) => p.id).sort()).toEqual(PLACES.map((p) => p.id).sort());
    let e = earn(c, 'doener', 2, 20_000);
    expect(e.opened).toBeNull();
    e = earn(e.career, 'doener', 1, 12_345);
    expect(e.opened).toBe('pizza');
    c = e.career;
    expect(c).toMatchObject({ nights: 2, stars: 3, money: 32_345 + 3 * BONUS, at: { doener: { won: 2, best: 2 } } });
    expect(ahead(c)?.id).toBe('steak');
    expect(ahead({ ...c, stars: 30 })?.id).toBe('bar');
    expect(ahead({ ...c, stars: 38 })).toBeNull();
    expect(rankOf(c)).not.toBe(rankOf(fresh()));
  });
  test('guests come quicker after good evenings, but not after bad ones, and not without end', () => {
    let c = fresh();
    const slow = crowd(c, 'doener');
    c = earn(c, 'doener', 0, 0).career;
    expect(crowd(c, 'doener')).toBe(slow);
    c = earn(c, 'doener', 1, 0).career;
    expect(crowd(c, 'doener')).toBeLessThan(slow);
    expect(crowd(c, 'pizza')).toBe(slow);
    expect(crowd({ ...c, at: { doener: { won: 500, best: 3 } } }, 'doener')).toBeGreaterThan(0.7);
  });
  test('three offers stay the same until something is sold; nothing is bought without money or twice', () => {
    let c: Career = { ...fresh(), nights: 4, money: 1e6 };
    const first = offers(c);
    expect(new Set(first).size).toBe(3);
    expect(offers(c)).toEqual(first);
    c = buy(c, first[0]!);
    expect(c.money).toBe(1e6 - SHOP[first[0]!].price);
    expect(offers(c)).toEqual([first[1], first[2], expect.anything()]);
    expect(buy(c, first[0]!)).toBe(c);
    expect(mayBuy({ ...c, money: 0 }, first[1])).toBe(false);
    expect(mayBuy(c, 'sparen')).toBe(false);
    for (let i = 0; i < 20; i++) c = buy(c, offers(c)[0] ?? first[0]!);
    expect(c.own.length).toBe(PERKS.length);
    expect(offers(c)).toEqual([]);
  });
  test('the majority decides, then the lot, and nobody means saving', () => {
    expect(tally(['herd', 'sparen', 'herd'])).toEqual({ vote: 'herd', lot: false });
    expect(tally([])).toEqual({ vote: 'sparen', lot: false });
    expect([tally(['herd', 'uhr'], () => 0).vote, tally(['herd', 'uhr'], () => 0.99).vote]).toEqual(['herd', 'uhr']);
  });
  test('only sense is read from what was stored', () => {
    const c: Career = { nights: 3, stars: 8, money: 1234, own: ['teller'], at: { doener: { won: 2, best: 3 } } };
    expect(cleanCareer(JSON.stringify(c))).toEqual(c);
    for (const x of [null, '', '{', '7', '[]', '"x"', '{"at":{"doener":null},"own":5}']) expect(cleanCareer(x)).toEqual(fresh());
    expect(cleanCareer('{"stars":-4,"money":"viel","own":["teller","teller","palast"],"at":{"doener":{"won":2,"best":99},"mond":{"won":1}}}')).toEqual({ nights: 0, stars: 0, money: 0, own: ['teller'], at: { doener: { won: 2, best: 3 } } });
  });
});

describe('what was bought', () => {
  test.each(PLACES.map((p) => [p.name, p] as const))('%s has room for another stove and the washer', (_, p) => {
    const count = (own: Perk[], ...kinds: string[]) => shift(p.id, own).stations.filter((s) => kinds.includes(s.kind)).length;
    expect(count(['herd'], 'heat')).toBe(count([], 'heat') + 1);
    expect(count(['herd'], 'counter')).toBe(count([], 'counter') - 1);
    expect([count(['spuel'], 'washer'), count(['spuel'], 'sink')]).toEqual([1, count([], 'sink') - 1]);
    expect(fitted(p, new Set()).rows).toEqual(p.rows);
  });
  test('the washer washes alone and now and then eats a plate, but never too many', () => {
    const t = shift('doener', ['spuel', 'teller']);
    expect(t.plates()).toBe(DISHES + 4);
    const all = t.dishes;
    for (let i = 0; i < 60 * 1200; i++) {
      t.time = 0;
      t.dirty += t.clean;
      t.clean = 0;
      t.step(DT, []);
      if (t.plates() + t.eaten !== all) throw new Error('a plate is lost');
    }
    expect(t.eaten).toBeGreaterThan(0);
    expect(t.plates()).toBeGreaterThanOrEqual(9);
  });
  test('shoes, knives and the fire extinguisher are quicker', () => {
    const far = (own: Perk[]) => {
      const t = shift('doener', own);
      const p = t.players[0]!;
      Object.assign(p, { x: 1, z: 6 });
      for (let i = 0; i < 60; i++) t.step(DT, [{ ...REST, x: 1 }]);
      return p.x;
    };
    expect(far(['schuhe'])).toBeGreaterThan(far([]) + 0.3);
    const fire = (own: Perk[]) => {
      const t = shift('doener', own);
      const s = t.stations.find((x) => x.heat)!;
      Object.assign(s, { fire: true, item: t.make('kartoffel') });
      Object.assign(t.players[0]!, { x: s.x, z: s.z + 1, heading: -Math.PI / 2 });
      run(t, 0.8, 0);
      return s.fire;
    };
    expect([fire([]), fire(['loescher'])]).toEqual([true, false]);
  });
  test('all things together do not break an evening, however many guests come', () => {
    const t = evening(at('pizza'), 4, 11, (x) => {
      if (x.plates() + x.eaten !== x.dishes) throw new Error('a plate is lost');
    }, -1, 2, { own: PERKS, crowd: 0.74 });
    expect(t.stars()).toBeGreaterThan(0);
  });
});

describe('the sushi bar', () => {
  const plate: Item['on'] = ['reis', 'lachs'];
  const guests = (t: Shift, table: Station) => {
    run(t, 2);
    const g = t.groups[0]!;
    t.groups = [g];
    g.guests = [{ ...g.guests[0]!, x: table.x - 0.92, z: table.z, order: { dish: 0, wish: null, level: null }, got: null, plate: [], moving: false }];
    Object.assign(g, { table, state: 'wait', t: 1, mood: 1 });
    t.tickets.push({ id: 999, group: g, guest: 0, table: table.no, order: { dish: 0, wish: null, level: null }, parts: ['lachs', 'reis'], t: 0 });
    return g;
  };
  test('the belt is one loop', () => {
    const { belt } = shift('sushi');
    expect(belt.length).toBe(PLACES[at('sushi')]!.rows.join('').match(/[<>v^]/g)!.length);
    belt.forEach((s, i) => expect([s.x + s.to![0], s.z + s.to![1]]).toEqual([belt[(i + 1) % belt.length]!.x, belt[(i + 1) % belt.length]!.z]));
  });
  test('a cook puts a plate on it, and the guests at the belt take only their own', () => {
    const t = shift('sushi');
    quiet(t);
    const table = t.tables.find((x) => t.byBelt(x))!;
    const g = guests(t, table);
    const p = t.players[0]!;
    Object.assign(p, { x: t.belt[1]!.x, z: t.belt[1]!.z - 1, heading: Math.PI / 2, item: full(t, ['reis', 'gurke', 'nori']) });
    expect(t.offer(p).main).toBe('Aufs Band!');
    t.step(DT, [{ ...REST, mainTap: true }]);
    run(t, 22);
    expect(g.guests[0]!.got).toBeNull();
    expect(t.belt.filter((s) => s.item).length).toBe(1);
    t.belt.find((s) => !s.item)!.item = full(t, [...plate]);
    run(t, 22);
    expect(g.guests[0]!.got).toBe('right');
    expect(t.belt.filter((s) => s.item).length).toBe(1);
    expect(t.plates()).toBe(DISHES);
  });
  test('to the other tables somebody has to carry it', () => {
    const t = shift('sushi');
    quiet(t);
    const g = guests(t, t.tables.find((x) => !t.byBelt(x))!);
    t.belt[5]!.item = full(t, [...plate]);
    run(t, 20);
    expect(g.guests[0]!.got).toBeNull();
    expect(JSON.stringify(news(t, t.players[1]!))).toContain('auf dem Band');
    const s = t.belt.find((x) => x.item)!;
    const [x, z] = [[s.x, s.z + 1], [s.x, s.z - 1]].find(([a, b]) => t.floorAt(a!, b!) === 2) ?? [];
    if (x !== undefined) {
      Object.assign(t.players[1]!, { x, z, heading: Math.atan2(s.z - z!, 0) });
      t.step(DT, [REST, { ...REST, mainTap: true }]);
      expect(t.players[1]!.item?.on).toEqual(plate);
    }
  });
  test('when it goes mad plates fly, until somebody holds the motor', () => {
    const t = shift('sushi');
    for (const i of [2, 5, 8, 11]) t.belt[i]!.item = full(t, [...plate]);
    upset(t);
    run(t, 6);
    expect(t.dirty).toBeGreaterThan(0);
    expect(t.plates()).toBe(DISHES);
    expect(hint(t, t.players[0]!).hint).toContain('Motor');
    const m = t.stations.find((s) => s.kind === 'motor')!;
    Object.assign(t.players[0]!, { x: m.x, z: m.z - 1, heading: Math.PI / 2 });
    run(t, 2, 0);
    expect(m.mad).toBe(0);
  });
});

describe('the truck', () => {
  /** Into a bend that way, until everything has slid. */
  const bend = (t: Shift, dx: number, dz: number, s = 3.5) => {
    t.bend = { dx, dz, t: 0 };
    run(t, s);
  };
  const top = (t: Shift) => t.stations.find((s) => s.kind === 'counter' && s.z === 1)!;
  test('what lies about slides down, and its plate turns up in the sink', () => {
    const t = shift('truck');
    quiet(t);
    const s = top(t);
    s.item = full(t, ['pommes']);
    const pan = t.stations.find((x) => x.heat)!;
    pan.item = t.make('wurst');
    Object.assign(t.players[0]!, { x: 12, z: 7 });
    bend(t, 0, 1, 2.9);
    expect(s.item).not.toBeNull();
    expect(hint(t, t.players[0]!).loud).toBe(true);
    run(t, 0.6);
    expect(s.item).toBeNull();
    expect(pan.item).not.toBeNull();
    expect([t.dirty, t.plates()]).toEqual([1, DISHES]);
  });
  test('along the counter it only moves on, and against the wall it stays', () => {
    const t = shift('truck');
    quiet(t);
    const row = t.stations.filter((s) => s.kind === 'counter' && s.z === 8).sort((a, b) => a.x - b.x);
    const last = row.at(-1)!;
    last.item = t.make('salat');
    bend(t, 1, 0);
    expect(last.item).not.toBeNull();
    bend(t, 0, 1);
    expect(last.item).not.toBeNull();
    const s = t.stations.find((a) => a.kind === 'counter' && t.stations.some((b) => b.kind === 'counter' && b.x === a.x + 1 && b.z === a.z) && !a.item)!;
    s.item = t.make('brot');
    bend(t, 1, 0);
    expect(s.item).toBeNull();
    expect(t.stations.find((b) => b.x === s.x + 1 && b.z === s.z)!.item?.k).toBe('brot');
  });
  test('empty hands below catch it, and mats hold everything', () => {
    const t = shift('truck');
    quiet(t);
    const s = top(t);
    s.item = t.make('brot');
    Object.assign(t.players[0]!, { x: s.x, z: 2 });
    t.bend = { dx: 0, dz: 1, t: 2.95 };
    run(t, 0.5);
    expect(t.players[0]!.item?.k).toBe('brot');
    const u = shift('truck', ['matten']);
    quiet(u);
    top(u).item = u.make('brot');
    bend(u, 0, 1, 5);
    expect(top(u).item?.k).toBe('brot');
  });
});

/** A player right in front of a station, looking at it. */
const before = (t: Shift, i: number, s: Station, dz: number) => Object.assign(t.players[i]!, { x: s.x, z: s.z + dz, heading: Math.atan2(-dz, 0) });
const tap = (t: Shift, i: number) => t.step(DT, t.players.map((_, k) => (k === i ? { ...REST, mainTap: true } : REST)));

describe('the mountain hut', () => {
  test('the stove goes out, and then nothing gets done until somebody brings wood', () => {
    const t = shift('alm');
    quiet(t);
    const pot = t.stations.find((s) => s.heat === 'pot')!;
    const cooked = (ember: number) => {
      pot.item = t.make('spaetzle');
      t.ember = ember;
      run(t, 2);
      return pot.item.heat;
    };
    const well = cooked(1);
    expect(cooked(0.1)).toBeLessThan(well * 0.6);
    expect(cooked(0)).toBeLessThan(well * 0.2);
    pot.item = null;
    const p = before(t, 0, t.hearth!, 1);
    expect(hint(t, p)).toMatchObject({ hint: expect.stringContaining('Holz'), loud: true });
    p.item = t.make('salat');
    expect(t.offer(p).main).not.toBe('Nachlegen');
    p.item = t.make('holz');
    expect(partOf(p.item)).toBeNull();
    expect(t.offer(p).main).toBe('Nachlegen');
    tap(t, 0);
    expect(p.item).toBeNull();
    expect(t.ember).toBeCloseTo(0.5, 1);
    t.ember = 1;
    p.item = t.make('holz');
    expect(t.offer(p).main).not.toBe('Nachlegen');
  });
  test('after a warning an avalanche shuts the door; whoever waited comes in when it is shovelled away', () => {
    const t = shift('alm');
    quiet(t);
    const door = t.door();
    const p = t.players[1]!;
    Object.assign(p, { x: door.x + 1, z: door.z, heading: Math.PI });
    upset(t);
    run(t, 2.5);
    expect([door.mad > 0, p.down > 0]).toEqual([false, false]);
    expect(hint(t, p).loud).toBe(true);
    run(t, 0.6);
    expect([door.mad > 0, p.down > 0]).toEqual([true, true]);
    const count = () => t.groups.length;
    t.groups = [];
    (t as unknown as { next: number }).next = 1;
    run(t, 30);
    expect(count()).toBe(0);
    Object.assign(p, { x: door.x + 1, z: door.z, heading: Math.PI, down: 0, item: null });
    expect(t.offer(p).second).toBe('Schaufeln');
    run(t, 5, 1);
    expect([door.mad, p.stats.dug]).toEqual([0, 1]);
    run(t, 5);
    expect(count()).toBeGreaterThan(1);
  });
  test('if nobody shovels it melts, and those who want to go home wait inside', () => {
    const t = shift('alm');
    quiet(t);
    run(t, 6);
    const g = t.groups[0]!;
    t.groups = [g];
    Object.assign(g, { state: 'leave', t: 0 });
    (t as unknown as { next: number }).next = 1e6;
    for (const [i, x] of g.guests.entries()) Object.assign(x, { x: 6 + i * 0.4, z: t.door().z });
    t.door().mad = 25;
    run(t, 24);
    expect(t.groups).toContain(g);
    run(t, 12);
    expect(t.door().mad).toBe(0);
    expect(t.groups).not.toContain(g);
  });
});

test('two computers that meet at the stove get past each other', () => {
  const rng = seeded(3);
  const t = new Shift(PLACES[at('alm')]!, ([['prep'], ['cook'], ['service'], ['till']] as Role[][]).map((roles, i) => ({ who: who(i), roles, bot: true })), rng);
  const minds = helpers(rng);
  quiet(t);
  while (!t.tickets.length) {
    const deeds = minds(t);
    for (const p of t.players) obey(t, p, deeds.get(p.who.id)?.form);
    t.step(DT, t.players.map((p) => deeds.get(p.who.id)?.input ?? REST));
  }
  const k = t.tickets[0]!;
  t.tickets = [Object.assign(k, { order: { dish: 3, wish: null, level: null }, parts: ['schmarrn', 'puder'] })];
  k.group.guests[k.guest]!.order = k.order;
  for (const s of t.stations) if (s.item && s.item.k !== 'teller') s.item = null;
  // One brings wood and wants to the left, the other one wants sugar and to the right.
  Object.assign(t.players[0]!, { x: 11.5, z: 6.85, item: t.make('holz') });
  Object.assign(t.players[1]!, { x: 10.9, z: 6.85, item: full(t, ['schmarrn']) });
  t.ember = 0.3;
  for (let i = 0; i < 8 / DT; i++) t.step(DT, t.players.map((p) => minds(t).get(p.who.id)?.input ?? REST));
  expect(t.players[0]!.stats.fed).toBe(1);
  expect(t.players[1]!.x).not.toBeCloseTo(10.9, 0);
});

describe('the castle', () => {
  test('the dragon eats everything but plates, and burnt things fill him most', () => {
    const t = shift('burg');
    quiet(t);
    const p = before(t, 0, t.hearth!, 1);
    const fed = (burnt: boolean) => {
      t.ember = 0.2;
      p.item = t.make('keule');
      if (burnt) p.item.heat = 99;
      expect(t.offer(p).main).toBe('Füttern');
      tap(t, 0);
      expect(p.item).toBeNull();
      return t.ember;
    };
    expect(fed(true)).toBeGreaterThan(fed(false) + 0.1);
    expect(t.tickle).toBeNull();
    t.ember = 0.1;
    p.item = full(t, ['fladen']);
    expect(t.offer(p).main).not.toBe('Füttern');
    expect(t.plates()).toBe(DISHES);
  });
  test('too much and he sneezes: whoever stands in front falls, and a pan burns', () => {
    const t = shift('burg');
    quiet(t);
    const p = before(t, 0, t.hearth!, 1);
    Object.assign(t.players[1]!, { x: 2, z: 9 });
    const pan = t.stations.find((s) => s.heat === 'grill')!;
    pan.item = t.make('keule');
    p.item = t.make('kaese');
    expect(t.offer(p).main).toBe('Zu viel?');
    tap(t, 0);
    expect(hint(t, p)).toMatchObject({ hint: expect.stringContaining('niesen'), loud: true });
    run(t, 2.6);
    expect([p.down > 0, pan.fire]).toEqual([false, false]);
    run(t, 0.4);
    expect([p.down > 0, pan.fire, t.tickle, t.players[1]!.down > 0]).toEqual([true, true, null, false]);
  });
  test('hungry he helps himself, but never to a plate', () => {
    const t = shift('burg');
    quiet(t);
    const [a, b] = t.stations.filter((s) => s.kind === 'counter');
    a!.item = t.make('ruebe');
    b!.item = full(t, []);
    t.ember = 0.1;
    upset(t);
    t.step(DT, [REST, REST]);
    expect([a!.item, b!.item?.k, t.tickle]).toEqual([null, 'teller', null]);
    expect(t.ember).toBeGreaterThan(0.3);
  });
});

test('every new thing can become part of a dish', () => {
  const t = shift('sushi');
  for (const m of [MENUS.truck, MENUS.sushi, MENUS.alm, MENUS.burg]) for (const f of m.food.filter((x) => x !== 'holz')) {
    const i = t.make(f);
    i.cut = true;
    i.heat = 8;
    expect(partOf(i)).toBe(f === 'kartoffel' ? 'pommes' : f);
  }
});
