import { describe, expect, test } from 'vitest';
import { awards, reviews } from '../client/games/huette/awards.ts';
import { ageOn, BRAWL, DOOR, flawOf, inBar, KLAUS, passFor, rule, slur, type Day, type Flaw } from '../client/games/huette/bar.ts';
import { GUESTS, order as think, type GuestKind } from '../client/games/huette/guests.ts';
import { partsOf } from '../client/games/huette/menu.ts';
import { form, hint, news } from '../client/games/huette/news.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { DT, nameOf, REST, SHIFT, Shift, type Input, type Player, type Role, type Station } from '../client/games/huette/sim.ts';
import { seeded, who } from './huette.play.ts';

const TODAY: Day = { y: 2026, m: 12, d: 27 };
const IX = PLACES.findIndex((p) => p.id === 'bar');
const bar = (roles: Role[][] = [['prep'], ['cook'], ['service'], ['till']], seed = 3, night: 'geburtstag' | null = null) => new Shift(PLACES[IX]!, roles.map((r, i) => ({ who: { ...who(i), id: i + 1 }, roles: r })), seeded(seed), { today: TODAY, night });
const press = (o: Partial<Input>): Input => ({ ...REST, ...o });
const run = (t: Shift, s: number, inputs: Input[] = []) => {
  for (let i = 0; i < Math.round(s / DT); i++) t.step(DT, inputs);
};
const tap = (t: Shift, p: Player, b: 'mainTap' | 'secondTap' = 'mainTap') => t.step(DT, t.players.map((x) => (x === p ? press({ [b]: true }) : REST)));
const hold = (t: Shift, p: Player, s: number) => run(t, s, t.players.map((x) => (x === p ? press({ second: true }) : REST)));
const find = (t: Shift, k: Station['kind']) => t.stations.find((s) => s.kind === k)!;
/** Next to it, on the side where this one works, looking at it. */
function stand(t: Shift, p: Player, s: Station, room: 1 | 2) {
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    if (t.floorAt(s.x + a, s.z + b) !== room) continue;
    Object.assign(p, { x: s.x + a, z: s.z + b, heading: Math.atan2(-b, -a), vx: 0, vz: 0 });
    return;
  }
  throw new Error('nowhere to stand');
}
/** The first group is at the door; with these papers. */
function atDoor(t: Shift, fakes: (Flaw | null)[]) {
  while (!t.groups.length) run(t, 0.5);
  const g = t.groups[0]!;
  const x = g.guests[0]!;
  g.guests = fakes.map((fake) => ({ ...x, pass: { ...x.pass!, fake } }));
  Object.assign(g, { kind: 'normal', t: 1, mood: 0.8, seen: 0 });
  const p = t.players.find((y) => y.roles.includes('till'))!;
  stand(t, p, t.door(), 2);
  tap(t, p);
  return { g, p };
}

describe('papers', () => {
  test('what is wrong with them can be seen, and the rest is in order', () => {
    const rng = seeded(1);
    const seen = new Set<Flaw | null>();
    for (const today of [TODAY, { y: 2027, m: 1, d: 1 }, { y: 2028, m: 2, d: 29 }]) for (const kind of Object.keys(GUESTS) as GuestKind[]) for (let i = 0; i < 300; i++) {
      const p = passFor(kind, today, rng);
      expect(flawOf(p, today), JSON.stringify(p)).toBe(p.fake);
      if (['paar', 'kritiker', 'eltern', 'oma'].includes(kind)) expect(p.fake).toBeNull();
      seen.add(p.fake);
    }
    expect(seen.size).toBe(6);
  });
  test('the wall says who may come in, to the day', () => {
    expect(rule(false, TODAY)).toContain('27.12.2008');
    expect(ageOn({ y: 2008, m: 12, d: 27 }, TODAY)).toBe(18);
    expect(ageOn({ y: 2008, m: 12, d: 28 }, TODAY)).toBe(17);
    expect(rule(true, TODAY)).toContain('27.12.2013');
    expect(ageOn({ y: 2013, m: 12, d: 28 }, TODAY)).toBe(12);
    expect(ageOn({ y: 2013, m: 12, d: 27 }, TODAY)).toBe(13);
  });
  test('only the bar asks for them', () => {
    const t = new Shift(PLACES[0]!, [], seeded(3));
    run(t, 20);
    expect(t.groups.length).toBeGreaterThan(0);
    expect(t.groups.every((g) => g.guests.every((x) => !x.pass))).toBe(true);
    expect([t.bouncer, t.klaus]).toEqual([null, null]);
  });
});

describe('the door', () => {
  test('nobody sits before all of them are checked, and then they find their own seats', () => {
    const t = bar();
    const { g, p } = atDoor(t, [null, null]);
    const f = form(t, p);
    expect(f?.k === 'check' && f.today).toBe('27.12.2026');
    expect(f?.k === 'check' && f.who).toContain('noch 2');
    expect(t.check(p, true)).toBe(true);
    run(t, 1);
    expect(g.state).toBe('queue');
    expect(form(t, p)?.key).not.toBe(f!.key);
    t.check(p, true);
    expect(p.mode).toBeNull();
    run(t, 0.1);
    expect(g.state).not.toBe('queue');
    expect(g.table?.kind).toBe('table');
    expect(p.stats.checks).toBe(2);
    run(t, 8);
    for (const x of g.guests) expect(Math.hypot(x.x - g.table!.x, x.z - g.table!.z - 0.95)).toBeLessThan(1.1);
  });
  test('a fraud that is caught pays, one that is let in costs, and both walk out', () => {
    const t = bar();
    const { g, p } = atDoor(t, ['jung', 'karte', null]);
    t.money = 1000;
    t.check(p, false);
    expect(t.money).toBe(1000 + DOOR.caught);
    t.check(p, true);
    expect(t.money).toBe(1000 + DOOR.caught - DOOR.fooled);
    expect([p.stats.checks, p.stats.fooled, g.guests.length, t.outcast.length]).toEqual([1, 1, 1, 2]);
    t.check(p, true);
    run(t, 10);
    expect(t.outcast).toEqual([]);
    expect(g.state).not.toBe('queue');
  });
  test('nobody owes money because of it, and an empty group is gone', () => {
    const t = bar();
    const { g, p } = atDoor(t, ['foto']);
    t.check(p, true);
    expect(t.money).toBe(0);
    expect(t.groups).not.toContain(g);
    expect(p.mode).toBeNull();
    expect(t.past).not.toContain(g);
  });
  test('whoever is sent away with good papers is insulted', () => {
    const t = bar();
    const { g, p } = atDoor(t, [null, null]);
    t.check(p, false);
    expect(g.guests.length).toBe(1);
    expect(g.mood).toBeLessThan(0.6);
    t.check(p, false);
    expect(g.log.angry).toBe(true);
    expect(p.mode).toBeNull();
  });
  test('looking away keeps what was checked, and nonsense does nothing', () => {
    const t = bar();
    const { g, p } = atDoor(t, [null, null]);
    for (const x of [1, 'true', null, undefined, {}]) expect(t.check(p, x)).toBe(false);
    t.check(p, true);
    t.cancel(p);
    expect(p.mode).toBeNull();
    expect(t.check(p, true)).toBe(false);
    tap(t, p);
    expect(p.mode?.k).toBe('check');
    expect(g.seen).toBe(1);
  });
  test('only the one at the door may do it', () => {
    const t = bar();
    while (!t.groups.length) run(t, 0.5);
    run(t, 0.5);
    const waiter = t.players[2]!;
    stand(t, waiter, t.door(), 2);
    tap(t, waiter);
    expect(waiter.mode).toBeNull();
  });
});

describe('at the counter', () => {
  function seated() {
    const t = bar();
    const { g, p } = atDoor(t, [null]);
    t.check(p, true);
    run(t, 0.1);
    Object.assign(g, { state: 'order', t: 1, mood: 1 });
    g.guests[0]!.order = { dish: 0, wish: null, level: null };
    return { t, g, cook: t.players[1]!, waiter: t.players[2]! };
  }
  test('is ordered from behind it, and not from the front', () => {
    const { t, g, cook, waiter } = seated();
    stand(t, waiter, g.table!, 2);
    expect(t.offer(waiter).second).not.toBe('Bestellung');
    stand(t, cook, g.table!, 1);
    expect(t.offer(cook).second).toBe('Bestellung');
    expect(news(t, cook).some((n) => n.k === 'floor' && n.list.some((x) => x.what === 'will bestellen'))).toBe(true);
    tap(t, cook, 'secondTap');
    expect(form(t, cook)).toMatchObject({ k: 'order', place: 'bar' });
    expect(t.type(cook, { dish: 0, wish: null, level: null })).toBeTruthy();
    expect(t.tickets.length).toBe(1);
  });
  test('the tap fills a glass, but only once, and over the counter it goes', () => {
    const { t, g, cook } = seated();
    stand(t, cook, g.table!, 1);
    tap(t, cook, 'secondTap');
    t.type(cook, { dish: 0, wish: null, level: null });
    const want = partsOf(t.menu, { dish: 0, wish: null, level: null });
    expect(want).toContain('bier');
    stand(t, cook, find(t, 'tap'), 1);
    expect(t.offer(cook).second).not.toBe('Zapfen');
    stand(t, cook, find(t, 'plates'), 1);
    tap(t, cook);
    expect(nameOf(cook.item!)).toBe('leeres Glas');
    stand(t, cook, find(t, 'tap'), 1);
    expect(t.offer(cook).second).toBe('Zapfen');
    hold(t, cook, 1.2);
    expect(cook.item!.on).toEqual(['bier']);
    expect(t.offer(cook).second).not.toBe('Zapfen');
    cook.item!.on = [...want];
    expect(hint(t, cook).hint).toContain(`Platz ${g.table!.no}`);
    stand(t, cook, g.table!, 1);
    tap(t, cook);
    expect(cook.item).toBeNull();
    expect(cook.stats.served).toBe(1);
  });
});

describe('Klaus', () => {
  function here() {
    const t = bar([['prep', 'cook'], ['service', 'till']]);
    while (!t.klaus) run(t, 1);
    run(t, 4);
    return { t, k: t.klaus!, p: t.players[1]! };
  }
  const beside = (t: Shift, p: Player) => Object.assign(p, { x: t.klaus!.x + 0.9, z: t.klaus!.z, vx: 0, vz: 0, down: 0 });
  test('comes by himself, and leaves by himself in the end', () => {
    const { t, k } = here();
    expect(t.time).toBeLessThan(SHIFT / 2);
    expect(t.floorAt(k.x, k.z)).toBe(2);
    run(t, KLAUS.stays + 12);
    expect(t.klaus).not.toBe(k);
  });
  test('is led out by whoever talks to him long enough, with empty hands', () => {
    const { t, p } = here();
    beside(t, p);
    expect(t.offer(p).second).toBe('Rausbegleiten');
    expect(hint(t, p).hint).toContain('Klaus');
    for (let i = 0; i < 200 && !t.klaus?.out; i++) {
      beside(t, p);
      t.step(DT, [REST, press({ second: true })]);
    }
    expect(t.klaus?.out).toBe(true);
    expect(p.stats.thrown).toBe(1);
    run(t, 14);
    expect(t.klaus).toBeNull();
  });
  test('hugs whoever comes too near, but not whoever is talking to him', () => {
    const { t, k, p } = here();
    k.sober = 0;
    Object.assign(p, { x: k.x, z: k.z });
    t.step(DT, []);
    expect(p.down).toBeGreaterThan(0);
  });
  test('leaves those alone who are reading papers', () => {
    const t = bar();
    const { p } = atDoor(t, [null]);
    while (!t.klaus) t.step(DT, []);
    Object.assign(t.groups[0]!, { mood: 1 });
    p.mode = { k: 'check', group: t.groups[0]! };
    Object.assign(t.klaus, { x: p.x, z: p.z, sober: 0 });
    t.step(DT, []);
    expect([p.down > 0, p.mode?.k]).toEqual([false, 'check']);
  });
  test('spoils the mood where he stands', () => {
    const { t, k } = here();
    const g = t.groups[0]!;
    const far = { ...g, id: 999, guests: g.guests.map((x) => ({ ...x })) };
    Object.assign(g, { state: 'read', t: 0, mood: 0.9, table: t.tables[0]! });
    Object.assign(far, { state: 'read', t: 0, mood: 0.9, table: t.tables.at(-1)! });
    t.groups = [g, far];
    for (let i = 0; i < 120; i++) {
      Object.assign(k, { x: t.tables[0]!.x, z: t.tables[0]!.z + 1.6 });
      t.step(DT, []);
    }
    expect(g.mood).toBeLessThan(far.mood - 0.03);
  });
});

test('there are glasses in the bar, and no plates', () => {
  const t = bar();
  expect(inBar('bar', 'Höchstens 1 Teller im Abwasch')).toBe('Höchstens 1 Glas im Abwasch');
  expect(inBar('bar', 'Höchstens 3 Teller fallen lassen')).toBe('Höchstens 3 Gläser fallen lassen');
  expect(inBar('pizza', '3 Teller')).toBe('3 Teller');
  t.players[0]!.stats.washed = 5;
  t.players[1]!.stats.served = 9;
  t.players[3]!.stats.checks = 12;
  const list = [...awards(t.players, 'bar').values()];
  expect(list.map((a) => a.name)).toContain('Adlerauge');
  expect(list.map((a) => a.why)).toEqual(expect.arrayContaining(['5 Gläser gespült', '9 Drinks serviert']));
});
test('children come to a birthday in the bar, and get in', () => {
  const t = bar(undefined, 5, 'geburtstag');
  while (!t.groups.some((g) => g.kind === 'kind')) run(t, 1);
  const x = t.groups.find((g) => g.kind === 'kind')!.guests[0]!;
  expect(x.pass?.child).toBe(true);
  expect(reviews(t)).toEqual([]);
});

describe('one more round', () => {
  /** Two groups at the counter who have had a few. */
  function pair(drunk = 2) {
    const t = bar([['prep', 'cook'], ['service', 'till']]);
    while (!t.groups.length) run(t, 0.5);
    const g = t.groups[0]!;
    const make = (id: number, no: number) => {
      const table = t.tables[no]!;
      const x = { ...g.guests[0]!, x: table.x - 0.33, z: table.z + 0.95, drunk, moving: false, got: null, plate: [] };
      return { ...g, id, kind: 'normal' as const, state: 'wait' as const, t: 1, mood: 0.9, calm: 0, table, guests: [x], seen: 1, log: { ...g.log } };
    };
    // No Klaus in between.
    (t as unknown as { trouble: number }).trouble = 1e9;
    const [a, b] = [make(900, 1), make(901, 3)];
    t.groups = [a, b];
    return { t, a, b, p: t.players[1]! };
  }
  /** Until fists fly; nobody else comes in meanwhile. */
  function row(drunk = 2) {
    const all = pair(drunk);
    const { t, a, b } = all;
    for (let i = 0; i < 60 * 200 && !(t.brawl && t.brawl.t >= 0); i++) {
      for (const g of [a, b]) Object.assign(g, { mood: 0.9 });
      t.groups = [a, b];
      t.step(DT, []);
    }
    expect(t.brawl).toBeTruthy();
    return all;
  }
  test('there are drinks with and without, and children get the ones without', () => {
    const t = bar();
    expect(t.menu.dishes.filter((d) => d.alk).length).toBeGreaterThan(2);
    expect(t.menu.dishes.filter((d) => !d.alk).length).toBeGreaterThan(2);
    const rng = seeded(4);
    let strong = 0;
    for (let i = 0; i < 400; i++) {
      const d = t.menu.dishes[think.order(t.menu, rng, 0, true).order.dish]!;
      expect([d.kids, d.alk]).toEqual([true, undefined]);
      if (t.menu.dishes[think.order(t.menu, rng).order.dish]!.alk) strong++;
    }
    expect(strong / 400).toBeGreaterThan(0.6);
    expect(strong / 400).toBeLessThan(0.9);
  });
  test('beer makes drunk, coffee does the opposite', () => {
    const { t, a } = pair(0);
    const x = a.guests[0]!;
    const drink = (name: string) => {
      const dish = t.menu.dishes.findIndex((d) => d.name === name);
      Object.assign(a, { state: 'eat', t: 99, table: t.tables[1]! });
      Object.assign(x, { order: { dish, wish: null, level: null }, got: 'right', x: a.table!.x - 0.33, z: a.table!.z + 0.95 });
      t.step(DT, []);
    };
    drink('Helles');
    expect(x.drunk).toBe(1);
    drink('Tropensturm');
    expect(x.drunk).toBe(2.5);
    drink('Wachmacher');
    expect(x.drunk).toBe(1.5);
  });
  test('a drunk is harder to understand, but says the same every time', () => {
    const text = 'Guten Tag. Ich nehme das Pinke mit dem Wodka. Rosa Nilpferd.';
    expect(slur(text, 0)).toBe(text);
    for (const l of [1, 2, 3]) {
      expect(slur(text, l)).not.toBe(text);
      expect(slur(text, l)).toBe(slur(text, l));
      expect(slur(text, l)).toContain('Rosa');
    }
    const { t, a, p } = pair(3);
    a.state = 'order' as never;
    p.mode = { k: 'order', group: a, guest: 0 };
    expect(form(t, p)).toMatchObject({ who: 'Gast, hackedicht' });
  });
  test('a word in time ends it before it begins', () => {
    const { t, a, b, p } = pair(2);
    for (let i = 0; i < 60 * 200 && !t.brawl; i++) {
      t.groups = [a, b];
      a.mood = b.mood = 0.9;
      t.step(DT, []);
    }
    expect(t.brawl!.t).toBeLessThan(0);
    stand(t, p, t.brawl!.sides[0].table!, 2);
    expect(t.offer(p).second).toBe('Beruhigen');
    hold(t, p, 1.5);
    expect(t.brawl).toBeNull();
    expect(p.stats.calmed).toBe(1);
  });
  test('stepping in makes friends of them', () => {
    const { t, a, b, p } = row();
    for (let i = 0; i < 400 && t.brawl; i++) {
      Object.assign(p, { x: t.brawl.x + 1.2, z: t.brawl.z, down: 0, vx: 0, vz: 0 });
      expect(t.offer(p).second).toBe('Dazwischengehen');
      t.step(DT, [REST, press({ second: true })]);
    }
    expect(t.brawl).toBeNull();
    expect(p.stats.peace).toBe(1);
    expect([a.state, b.state]).not.toContain('leave');
    expect(a.guests[0]!.drunk).toBe(1);
  });
  test('left alone it costs chairs and knocks people over, until Kalle throws both out', () => {
    const { t, a, b, p } = row(3);
    t.money = 5000;
    a.bill = 1200;
    Object.assign(p, { x: t.brawl!.x, z: t.brawl!.z });
    t.step(DT, []);
    expect(p.down).toBeGreaterThan(0);
    Object.assign(p, { x: 1, z: 9 });
    const loud = new Set<string>();
    for (let i = 0; i < 60 * BRAWL.limit && t.brawl; i++) {
      t.step(DT, []);
      for (const e of t.events.splice(0)) loud.add(e.kind);
    }
    expect(t.brawl).toBeNull();
    for (const k of ['klirr', 'hit', 'flies']) expect(loud).toContain(k);
    expect([a.log.flew, b.log.flew, a.log.paid, b.log.paid]).toEqual([true, true, true, false]);
    expect(t.money).toBeLessThan(5000 + 1200);
    expect(p.stats.punches).toBe(0);
  });
  test('security may hit, and is faster than Kalle; the others may only talk', () => {
    const { t, a, b, p } = row();
    const at = () => Object.assign(p, { x: t.brawl!.x + 1.2, z: t.brawl!.z, down: 0, vx: 0, vz: 0 });
    at();
    p.roles = ['service'];
    expect(t.offer(p).main).not.toBe('Zuschlagen!');
    p.roles = ['till'];
    expect(t.offer(p).main).toBe('Zuschlagen!');
    let n = 0;
    for (; n < 400 && t.brawl; n++) {
      at();
      t.step(DT, [REST, press({ mainTap: n % 4 === 0 })]);
      expect(p.down).toBeLessThanOrEqual(0);
    }
    expect(n).toBeLessThan(60 * 3);
    expect(p.stats.punches).toBeGreaterThan(3);
    expect([a.state, b.state]).toEqual(['leave', 'leave']);
    run(t, 12);
    expect(t.groups).not.toContain(a);
  });
  test('not at a birthday, and not in other places', () => {
    const t = bar(undefined, 5, 'geburtstag');
    const o = new Shift(PLACES[0]!, [], seeded(3));
    for (const s of [t, o]) for (let i = 0; i < 60 * 150; i++) {
      s.step(DT, []);
      expect(s.brawl).toBeNull();
      if (i % 60 === 0) expect(s.groups.every((g) => g.guests.every((x) => !x.drunk))).toBe(true);
    }
  });
});
