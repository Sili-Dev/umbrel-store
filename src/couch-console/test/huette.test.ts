import { describe, expect, test } from 'vitest';
import { awards, reviews } from '../client/games/huette/awards.ts';
import { cleanOrder, FOOD, isDrawn, isSauce, isSteak, LEVELS, MENUS, menuOf, partsOf, price, SOURCE, wrong, type Order } from '../client/games/huette/menu.ts';
import { PLACES, survey } from '../client/games/huette/places.ts';
import { order as think } from '../client/games/huette/guests.ts';
import { DISHES, assign, cleanStick, DT, partOf, REST, ROLES, Shift, SHIFT, state, type Input, type Player, type Role, type Station, staff, titleOf } from '../client/games/huette/sim.ts';
import { cookbook, next, recipe, shows } from '../client/games/huette/recipes.ts';
import { form, hint, news, rail, shopping } from '../client/games/huette/news.ts';
import { evening, seeded, who } from './huette.play.ts';

const press = (o: Partial<Input>): Input => ({ ...REST, ...o });
const shift = (place = 0, roles: Role[][] = [['prep'], ['cook'], ['service'], ['till']], seed = 3) => new Shift(PLACES[place]!, roles.map((r, i) => ({ who: { ...who(i), id: i + 1 }, roles: r })), seeded(seed));
const run = (t: Shift, s: number, inputs: Input[] = []) => {
  for (let i = 0; i < Math.round(s / DT); i++) t.step(DT, inputs);
};
/** Puts somebody next to a station, looking at it. */
function stand(t: Shift, p: Player, s: Station) {
  for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    if (!t.mayStand(p, s.x + a, s.z + b)) continue;
    Object.assign(p, { x: s.x + a, z: s.z + b, heading: Math.atan2(-b, -a), vx: 0, vz: 0 });
    return s;
  }
  throw new Error('nowhere to stand');
}
const find = (t: Shift, kind: Station['kind'], f: (s: Station) => boolean = () => true) => t.stations.find((s) => s.kind === kind && f(s))!;
const tap = (t: Shift, i: number, b: 'mainTap' | 'secondTap' = 'mainTap') => t.step(DT, t.players.map((_, k) => (k === i ? press({ [b]: true }) : REST)));
const hold = (t: Shift, i: number, s: number) => run(t, s, t.players.map((_, k) => (k === i ? press({ second: true }) : REST)));
/** One group that sits and wants this. */
function sit(t: Shift, orders: Order[], kind: 'normal' | 'oma' = 'normal') {
  run(t, 2);
  const g = t.groups[0]!;
  const table = t.tables[0]!;
  g.guests = orders.map((o) => ({ ...g.guests[0]!, order: o, plate: [], got: null }));
  Object.assign(g, { kind, table, state: 'order', t: 1, mood: 1 });
  return { g, table };
}

describe('the places', () => {
  test.each(PLACES.map((p, i) => [p.name, i] as const))('%s is closed, and everything can be reached', (_, i) => {
    const p = PLACES[i]!;
    const menu = MENUS[p.id];
    expect(new Set(p.rows.map((r) => r.length)).size).toBe(1);
    const g = survey(p, menu.food);
    // Nobody walks out.
    for (let x = 0; x < g.w; x++) for (const z of [0, g.d - 1]) expect(g.floor[z * g.w + x]).toBe(0);
    for (let z = 0; z < g.d; z++) for (const x of [0, g.w - 1]) expect(g.floor[z * g.w + x]).toBe(0);
    expect(new Set(g.spots.filter((s) => s.kind === 'crate').map((s) => s.food))).toEqual(new Set(menu.food));
    const t = shift(i);
    const near = (s: { x: number; z: number }, room: number, from: { x: number; z: number }) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => t.floorAt(s.x + a!, s.z + b!) === room && t.way(from, s.x + a!, s.z + b!, room === 2).left < 900);
    const [cook, waiter] = [t.players[0]!, t.players[2]!];
    for (const s of t.stations) {
      const out = ['table', 'till', 'door', 'chute', 'hatch'].includes(s.kind);
      if (out) expect(near(s, 2, waiter), `${s.kind} ${s.x},${s.z}`).toBe(true);
      // Of the belt some parts are in this room and some in that one, and one turns inside.
      if (s.kind === 'belt') continue;
      if (!out || s.kind === 'hatch' || (p.bar && s.kind === 'table')) expect(near(s, 1, cook), `${s.kind} ${s.x},${s.z}`).toBe(true);
    }
    for (const room of [1, 2] as const) if (t.belt.length) expect(t.belt.filter((s) => near(s, room, room === 1 ? cook : waiter)).length).toBeGreaterThan(5);
    for (const k of ['crate', 'counter', 'board', 'sink', 'plates', 'bin', 'heat', p.id === 'sushi' ? 'belt' : p.bar ? 'tap' : 'hatch', 'chute', 'table', 'till', 'door'] as const) expect(t.stations.some((s) => s.kind === k), k).toBe(true);
  });
  test('every order can be made with what is there', () => {
    for (const p of PLACES) {
      const m = menuOf(p.id);
      const t = new Shift(p, []);
      for (const [dish, d] of m.dishes.entries()) for (const wish of [null, ...d.wishes]) for (const level of isSteak(d) ? LEVELS.map((l) => l.id) : [null]) {
        const o = cleanOrder(m, { dish, wish, level });
        expect(o).not.toBeNull();
        const parts = partsOf(m, o!);
        expect(parts.length).toBeGreaterThan(0);
        expect(price(m, o!) % 50).toBe(0);
        if (wish) expect(wrong(parts, partsOf(m, { ...o!, wish: null })), `${d.name} ${wish}`).toBe(1);
        for (const x of parts) {
          const f = SOURCE(x);
          if (isSauce(x)) expect([!!find(t, 'sauce'), m.sauce]).toEqual([true, x]);
          else if (f === 'doener') expect(find(t, 'spit')).toBeTruthy();
          else if (isDrawn(f!)) expect(find(t, 'tap')).toBeTruthy();
          else {
            expect(m.food).toContain(f);
            if (FOOD[f!].heat) expect(find(t, 'heat', (s) => s.heat === FOOD[f!].heat)).toBeTruthy();
          }
        }
      }
    }
  });
});

describe('jobs', () => {
  test('from one to eight people every job is done', () => {
    for (let a = 0; a < 4 ** 3; a++) for (let n = 1; n <= 3; n++) {
      const want = Array.from({ length: n }, (_, i) => ROLES[Math.floor(a / 4 ** i) % 4]!);
      const got = assign(want);
      expect(new Set(got.flat())).toEqual(new Set(ROLES));
      got.forEach((r, i) => expect(r[0]).toBe(want[i]));
    }
    expect(assign([])).toEqual([]);
    expect(assign([...ROLES, ...ROLES]).every((r) => r.length === 1)).toBe(true);
  });
  test('who has a job in one room only stays there', () => {
    const t = shift();
    const [cook, waiter] = [t.players[1]!, t.players[2]!];
    for (const dir of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (let k = 0; k < 8; k++) {
      run(t, 0.5, t.players.map(() => press({ x: dir[0]!, z: dir[1]!, secondTap: true })));
      expect(t.floorAt(cook.x, cook.z)).toBe(1);
      expect(t.floorAt(waiter.x, waiter.z)).toBe(2);
    }
    const solo = shift(0, assign(['cook']));
    expect(solo.both(solo.players[0]!)).toBe(true);
  });
  test('where everybody does everything, all of them fetch, take orders and go through the door', () => {
    const t = shift(0, staff(1, ['all', 'all', 'all']));
    while (!t.groups[0]?.t || t.groups[0].state !== 'queue') run(t, 0.5);
    for (const p of t.players) {
      expect(t.both(p)).toBe(true);
      stand(t, p, find(t, 'crate'));
      expect(t.offer(p).main).toBe('Brot');
      stand(t, p, t.door());
      expect(t.offer(p).main).toMatch(/itnehmen/);
      stand(t, p, find(t, 'crate'));
    }
  });
  test('the stove does not chop and the waiter does not touch the till', () => {
    const t = shift();
    const [prep, cook, waiter] = t.players as [Player, Player, Player, Player];
    stand(t, cook, find(t, 'crate'));
    expect(t.offer(cook).main).toBe('–');
    stand(t, prep, find(t, 'crate'));
    expect(t.offer(prep).main).toBe('Brot');
    run(t, 2);
    stand(t, waiter, t.door());
    expect(t.offer(waiter).main).toBe('–');
  });
});

describe('kitchen', () => {
  test('fetch, cut, fry, put on a plate, and out it goes', () => {
    const t = shift();
    const [prep, cook] = t.players as [Player, Player];
    stand(t, prep, find(t, 'crate', (s) => s.food === 'kartoffel'));
    tap(t, 0);
    expect(prep.item?.k).toBe('kartoffel');
    const board = stand(t, prep, find(t, 'board'));
    tap(t, 0);
    expect(board.item?.k).toBe('kartoffel');
    hold(t, 0, 1.5);
    expect(board.item!.cut).toBe(true);
    tap(t, 0);
    const potato = prep.item!;
    [cook.item, prep.item] = [potato, null];
    const pan = stand(t, cook, find(t, 'heat'));
    tap(t, 1);
    expect(pan.item).toBe(potato);
    run(t, 6.5);
    expect(partOf(potato)).toBe('pommes');
    stand(t, cook, find(t, 'plates'));
    tap(t, 1);
    stand(t, cook, pan);
    tap(t, 1);
    expect(cook.item!.on).toEqual(['pommes']);
    const hatch = stand(t, cook, find(t, 'hatch'));
    tap(t, 1);
    expect(hatch.item!.on).toEqual(['pommes']);
    expect(t.plates()).toBe(DISHES);
  });
  test('what stays on the heat turns black, then burns, and can be put out', () => {
    const t = shift();
    const pan = find(t, 'heat');
    pan.item = { ...t.make('kartoffel'), cut: true };
    run(t, 16);
    expect(state(pan.item)).toBe('black');
    run(t, 7);
    expect(pan.fire).toBe(true);
    stand(t, t.players[0]!, pan);
    hold(t, 0, 2);
    expect(pan.fire).toBe(false);
    expect(pan.item).toBeNull();
  });
  test('a pizza gets its toppings before the oven, not after', () => {
    const t = shift(1);
    const cook = t.players[1]!;
    const counter = stand(t, cook, find(t, 'counter'));
    counter.item = { ...t.make('teig'), cut: true };
    cook.item = { ...t.make('kaese'), cut: true };
    tap(t, 1);
    expect(counter.item.on).toEqual(['kaese']);
    counter.item.heat = 9;
    cook.item = { ...t.make('salami'), cut: true };
    expect(t.offer(cook).main).toBe('–');
    cook.item = t.make('teller');
    t.clean--;
    tap(t, 1);
    expect([...cook.item!.on].sort()).toEqual(['kaese', 'teig']);
  });
  test('dough: caught twice it is done, missed it comes back from the ceiling', () => {
    const t = shift(1);
    const p = t.players[0]!;
    const board = stand(t, p, find(t, 'board'));
    board.item = t.make('teig');
    for (let i = 0; i < 2; i++) {
      tap(t, 0, 'secondTap');
      // Too early does no harm.
      tap(t, 0, 'secondTap');
      run(t, 0.8);
      expect(t.offer(p).second).toBe('Fangen!');
      tap(t, 0, 'secondTap');
    }
    expect(board.item!.cut).toBe(true);
    board.item = t.make('teig');
    tap(t, 0, 'secondTap');
    run(t, 1.4);
    expect(board.item).toBeNull();
    expect(t.ceiling).toHaveLength(1);
    run(t, 12.5);
    expect(p.stats.falls).toBe(1);
    expect(t.ceiling).toHaveLength(0);
  });
  test('the mad spit throws meat until somebody holds it', () => {
    const t = shift();
    const spit = find(t, 'spit');
    spit.mad = 13;
    run(t, 2);
    expect(t.events.some((e) => e.kind === 'meat')).toBe(true);
    stand(t, t.players[1]!, spit);
    t.players[1]!.down = 0;
    for (let i = 0; i < 40 && spit.mad > 0; i++) hold(t, 1, 0.25);
    expect(spit.mad).toBe(0);
  });
});

describe('guests', () => {
  const doener: Order = { dish: 0, wish: 'scharf', level: null };
  test('come in, are seated, and raise their hand', () => {
    const t = shift();
    const till = t.players[3]!;
    run(t, 5);
    const g = t.groups[0]!;
    stand(t, till, t.door());
    tap(t, 3);
    expect(till.lead).toBe(g);
    const table = stand(t, till, t.tables[0]!);
    tap(t, 3);
    expect(g.table).toBe(table);
    run(t, 12);
    expect(g.state).toBe('order');
  });
  test('right, nearly and wrong', () => {
    for (const [on, got, holds] of [[['brot', 'doener', 'salat', 'scharf'], 'right', false], [['brot', 'doener', 'salat'], 'nearly', false], [['pommes'], null, true]] as const) {
      const t = shift();
      const { g, table } = sit(t, [doener]);
      const p = t.players[2]!;
      stand(t, p, table);
      tap(t, 2, 'secondTap');
      expect(p.mode?.k).toBe('order');
      // Nonsense changes nothing.
      for (const d of [null, 'x', {}, { dish: 9 }, { dish: 0, wish: 'ananas' }, { dish: 0, level: 'rare' }, { dish: 0.5 }]) expect(t.type(p, d)).toBe(false);
      expect(t.type(p, { dish: 0, wish: null, level: null })).toBe(true);
      expect(p.stats.typos).toBe(1);
      expect(g.state).toBe('wait');
      // Asked again and put right.
      tap(t, 2, 'secondTap');
      t.type(p, doener);
      expect(t.tickets).toHaveLength(1);
      expect(t.tickets[0]!.parts).toContain('scharf');
      t.clean--;
      p.item = { ...t.make('teller'), on: [...on] };
      tap(t, 2);
      expect(g.guests[0]!.got).toBe(got);
      expect(!!p.item).toBe(holds);
      expect(t.plates()).toBe(DISHES);
      if (!holds) expect(g.state).toBe('eat');
    }
  });
  test('change: right, too little, too much', () => {
    const t = shift();
    const p = t.players[3]!;
    const pay = (kind: 'normal' | 'oma' = 'normal') => {
      const { g } = sit(t, [doener], kind);
      Object.assign(g, { state: 'pay', table: null, t: 1, bill: 750, given: 1000 });
      Object.assign(p, { mode: { k: 'cash', group: g } });
      return g;
    };
    const g = pay();
    for (const c of [NaN, -5, '250', 2.5, 1e9, null]) expect(t.change(p, c)).toBe(false);
    expect(t.change(p, 200)).toBe(true);
    expect(p.mode).not.toBeNull();
    expect(g.mood).toBeLessThan(0.85);
    t.change(p, 250);
    // Cheated guests give no tip.
    expect(t.money).toBe(750);
    t.groups = [];
    t.money = 0;
    const h = shift(0, undefined, 9);
    const q = h.players[3]!;
    const { g: g2 } = sit(h, [doener]);
    Object.assign(g2, { state: 'pay', table: null, bill: 750, given: 2000 });
    q.mode = { k: 'cash', group: g2 };
    h.change(q, 1750);
    expect(h.money).toBe(250);
    expect(h.past).toContain(g2);
  });
  test('what they give is always more than the bill, granny gets round money back', () => {
    const rng = seeded(4);
    for (let bill = 350; bill < 5000; bill += 50) for (const k of ['normal', 'oma'] as const) {
      const given = think.given(bill, k, rng);
      expect(given).toBeGreaterThan(bill);
      if (k === 'oma') expect((given - bill) % 500).toBe(0);
    }
  });
  test('who waits too long leaves, and the forms close', () => {
    const t = shift();
    const { g, table } = sit(t, [doener]);
    const p = t.players[2]!;
    stand(t, p, table);
    tap(t, 2, 'secondTap');
    g.mood = 0.001;
    run(t, 0.2);
    expect(p.mode).toBeNull();
    expect(g.state).toBe('leave');
    expect(t.past.filter((x) => x === g)).toHaveLength(1);
    expect(t.type(p, doener)).toBe(false);
    run(t, 17);
    expect(t.groups).not.toContain(g);
  });
  test('who leads guests and goes away sends them back to the door', () => {
    const t = shift();
    run(t, 5);
    const g = t.groups[0]!;
    stand(t, t.players[3]!, t.door());
    tap(t, 3);
    expect(g.state).toBe('follow');
    t.leave(4);
    expect(g.state).toBe('queue');
    run(t, 3);
    expect(g.state).toBe('queue');
  });
});

test('the bull runs people over, and their plates go to the sink', () => {
  const t = shift(2);
  const p = t.players[2]!;
  const gate = t.ground.gate!;
  t.clean--;
  p.item = { ...t.make('teller'), on: ['salat'] };
  (t as unknown as { trouble: number }).trouble = 0;
  for (let i = 0; i < 60 * 7 && !p.stats.falls; i++) {
    Object.assign(p, { x: 4, z: gate.z });
    t.step(DT, []);
  }
  expect(p.stats.falls).toBe(1);
  expect(p.item).toBeNull();
  expect(t.plates()).toBe(DISHES);
  run(t, 6);
  expect(t.bull).toBeNull();
});
test('a shift without anybody doing anything ends, with no star', () => {
  const t = shift();
  run(t, SHIFT + 46);
  expect(t.over).toBe(true);
  expect(t.stars()).toBe(0);
  expect(reviews(t).length).toBeGreaterThan(0);
  expect(awards(t.players).size).toBe(4);
});
test('sticks are cleaned', () => {
  expect(cleanStick({ x: 3, z: 4 })).toEqual({ x: 0.6, z: 0.8 });
  for (const d of [null, {}, { x: 'a', z: 1 }, { x: NaN, z: 0 }]) expect(cleanStick(d)).toBeNull();
});

describe('phones', () => {
  test('only the waiter reads what the guest wants; the kitchen gets what was typed in', () => {
    const t = shift();
    const { table } = sit(t, [{ dish: 0, wish: 'scharf', level: null }]);
    t.groups[0]!.guests[0]!.text = 'GEHEIM';
    const p = t.players[2]!;
    stand(t, p, table);
    tap(t, 2, 'secondTap');
    expect(form(t, p)).toMatchObject({ k: 'order', table: 1, place: 'doener' });
    expect((form(t, p) as { text: string }).text).toContain('GEHEIM');
    for (const o of t.players) if (o !== p) expect(JSON.stringify([form(t, o), news(t, o), hint(t, o)])).not.toContain('GEHEIM');
    t.type(p, { dish: 2, wish: null, level: null });
    expect(rail(t)).toMatchObject([{ table: 1, parts: ['pommes'], wish: null }]);
    expect(shopping(t)).toEqual([{ food: 'kartoffel', n: 1 }]);
    t.players[0]!.item = t.make('kartoffel');
    expect(shopping(t)).toEqual([]);
  });
  test('the cash form tells the bill and the money, never the change', () => {
    const t = shift();
    const { g } = sit(t, [{ dish: 0, wish: null, level: null }]);
    Object.assign(g, { state: 'pay', table: null, bill: 750, given: 1000 });
    t.players[3]!.mode = { k: 'cash', group: g };
    expect(form(t, t.players[3]!)).toMatchObject({ k: 'cash', due: 750, given: 1000 });
    expect(JSON.stringify(form(t, t.players[3]!))).not.toContain('250');
  });
});

describe('two jobs', () => {
  const [KITCHEN, FRONT] = [['cook', 'prep'], ['service', 'till']];
  test('each side does everything on its side, and an empty side is done by all', () => {
    expect(staff(2, ['kitchen', 'front', 'kitchen'])).toEqual([KITCHEN, FRONT, KITCHEN]);
    expect(staff(2, ['kitchen'])).toEqual([[...KITCHEN!, ...FRONT!]]);
    expect(staff(2, ['front', 'front'])).toEqual([[...FRONT!, ...KITCHEN!], [...FRONT!, ...KITCHEN!]]);
    expect(staff(1, ['all', 'all'])).toEqual([[...KITCHEN!, ...FRONT!], [...KITCHEN!, ...FRONT!]]);
    expect(staff(4, ['prep', 'service'])).toEqual(assign(['prep', 'service']));
  });
  test('the phone calls them by the names from the lobby', () => {
    expect(titleOf(2, ['cook', 'prep'])).toBe('Küche');
    expect(titleOf(2, ['service', 'till', 'cook', 'prep'])).toBe('Küche + Service');
    expect(titleOf(1, staff(1, ['all'])[0]!)).toBe('Alles');
    expect(titleOf(4, ['cook', 'prep'])).toBe('Herd + Vorbereitung');
  });
});

describe('recipes', () => {
  test.each(PLACES)('every dish of $name has a step for everything on the plate, and nothing without words', (place) => {
    const book = cookbook(place.id);
    expect(book).toHaveLength(MENUS[place.id].dishes.length);
    for (const r of book) for (const s of r.steps) expect(`${s.name} ${s.how}`).not.toMatch(/undefined|null/);
  });
  test('follow what the guest wants', () => {
    const r = recipe('Pizza', ['ananas', 'kaese', 'salami', 'teig']);
    expect(r.steps[0]!.part).toBe('teig');
    expect(r.steps.find((s) => s.part === 'ananas')!.how).toContain('rohen Teig');
    expect(r.last).toContain('Ofen');
    expect(recipe('Steak', ['steak-rare']).steps[0]!.how).toContain('„blutig“');
    expect(recipe('Döner', ['scharf', 'brot', 'doener']).steps.at(-1)!.part).toBe('scharf');
  });
  test('the big screen shows what something is and what comes next', () => {
    const t = shift();
    const k = t.make('kartoffel');
    expect([shows(k), next(k)]).toEqual([['kartoffel'], 'cut']);
    k.cut = true;
    expect(next(k)).toBe('heat');
    k.heat = 7;
    expect([shows(k), next(k)]).toEqual([['pommes'], null]);
    expect(next(t.make('nudeln'))).toBe('heat');
    expect(next(t.make('doener'))).toBeNull();
    expect(shows({ ...t.make('teller'), on: ['salat', 'brot'] })).toEqual(['salat', 'brot']);
  });
  test('the phone names what is missing', () => {
    const t = shift();
    sit(t, [{ dish: 0, wish: null, level: null }]);
    const [g, p] = [t.groups[0]!, t.players[1]!];
    t.players[2]!.mode = { k: 'order', group: g, guest: 0 };
    t.type(t.players[2]!, { dish: 0, wish: null, level: null });
    p.item = { ...t.make('teller'), on: ['doener'] };
    expect(hint(t, p).hint).toBe('Da fehlt noch: Brot, Salat.');
    p.item.on = ['doener', 'pommes'];
    expect(hint(t, p).hint).toContain('niemand bestellt');
    p.item = t.make('kartoffel');
    expect(hint(t, p).hint).toBe('Erst aufs Brett: schneiden.');
    p.item.cut = true;
    expect(hint(t, p).hint).toContain('Fritteuse');
  });
});

describe('groups of up to four', () => {
  const small = (t: Shift) => t.tables.find((s) => s.seats === 2)!;
  const large = (t: Shift) => t.tables.find((s) => s.seats === 4)!;
  /** So many wait at the door, and the till has already gone there. */
  function crowd(t: Shift, sizes: number[]) {
    run(t, 2);
    const one = t.groups[0]!;
    t.groups = sizes.map((n, i) => ({ ...one, id: 100 + i, state: 'queue' as const, t: 0, mood: 1, log: { ...one.log }, guests: Array.from({ length: n }, () => ({ ...one.guests[0]!, plate: [] })) }));
    run(t, 8);
    stand(t, t.players[3]!, t.door());
    return t.groups;
  }
  test.each(PLACES.map((p, i) => [p.name, i] as const))('%s has tables of both kinds, and four find their chairs and the till', (_, i) => {
    const t = shift(i);
    expect(small(t) && large(t)).toBeTruthy();
    const [g] = crowd(t, [4]);
    expect(g!.t).toBeGreaterThan(0);
    Object.assign(g!, { state: 'read', table: large(t), t: 0, mood: 1 });
    run(t, 14);
    expect(g!.state).toBe('order');
    expect(new Set(g!.guests.map((x) => `${x.x.toFixed(1)}/${x.z.toFixed(1)}`)).size).toBe(4);
    Object.assign(g!, { state: 'pay', table: null, t: 0, mood: 1, bill: 100, given: 500 });
    run(t, 14);
    expect(g!.t).toBeGreaterThan(0);
  });
  test('three do not fit at a small table, two may take a large one', () => {
    const t = shift();
    const p = t.players[3]!;
    const [g] = crowd(t, [3]);
    expect(t.offer(p).main).toBe('3 mitnehmen');
    tap(t, 3);
    expect(p.lead).toBe(g);
    expect(hint(t, p).hint).toContain('großen Tisch');
    stand(t, p, small(t));
    expect(t.offer(p).main).toBe('Zu klein!');
    const mood = g!.mood;
    tap(t, 3);
    expect([p.lead, g!.table]).toEqual([g, null]);
    expect(g!.mood).toBeLessThan(mood);
    stand(t, p, large(t));
    tap(t, 3);
    expect(g!.table).toBe(large(t));

    const u = shift();
    const [two] = crowd(u, [2]);
    tap(u, 3);
    stand(u, u.players[3]!, large(u));
    tap(u, 3);
    expect(two!.table).toBe(large(u));
  });
  test('without a large table the small group may pass, and led ones can go back', () => {
    const t = shift();
    const p = t.players[3]!;
    const [four, two] = crowd(t, [4, 2]);
    for (const s of t.tables) if (s.seats === 4) s.dirty = 1;
    tap(t, 3);
    expect(p.lead).toBe(two);
    expect(t.offer(p).main).toBe('Doch warten');
    tap(t, 3);
    expect([p.lead, two!.state]).toEqual([null, 'queue']);
    for (const s of t.tables) s.dirty = 1;
    tap(t, 3);
    expect(p.lead).toBe(four);
    expect(hint(t, p).hint).toContain('Schnell abräumen');
  });
  test.each(PLACES.map((p, i) => [p.name, i] as const))('in %s one to four come, never more large groups than large tables', (_, i) => {
    const place = PLACES[i]!;
    const many = survey(place, MENUS[place.id].food).spots.filter((s) => s.seats === 4).length;
    const seen = new Set<number>();
    evening(i, 4, 7, (t) => {
      for (const g of t.groups) seen.add(g.guests.length);
      const now = t.groups.filter((g) => g.guests.length > 2 && g.state !== 'pay' && g.state !== 'leave').length;
      if (now > many) throw new Error(`${now} large groups for ${many} tables`);
    });
    // Which of them come on one evening is chance, but both kinds of tables are needed.
    expect([Math.min(...seen), Math.max(...seen) > 2]).toEqual([1, true]);
  });
});
