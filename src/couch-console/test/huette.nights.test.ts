import { describe, expect, test } from 'vitest';
import { order, type GuestKind } from '../client/games/huette/guests.ts';
import { FOOD, partsOf, wrong } from '../client/games/huette/menu.ts';
import { hands, hint, rail } from '../client/games/huette/news.ts';
import { CHECK_IDS, CHECKS, goalOf, goalText, GOAL_IDS, NIGHT_IDS, nightOf, NIGHTS, PRIZE, score, type NightId } from '../client/games/huette/nights.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { DT, EXAM, KICK, PARTY, REST, Shift, THROW, type Extras, type Group, type Role, type Station } from '../client/games/huette/sim.ts';
import { evening, seeded, who } from './huette.play.ts';

const shift = (id: string, extras: Extras, seed = 3) => {
  const t = new Shift(PLACES.find((p) => p.id === id)!, ([['prep', 'cook'], ['service', 'till']] as Role[][]).map((roles, i) => ({ who: { ...who(i), id: i + 1 }, roles })), seeded(seed), extras);
  // Nobody comes by themselves, and nothing goes wrong.
  Object.assign(t, { next: 1e6, trouble: 1e6 });
  return t;
};
const run = (t: Shift, s: number, second = -1) => {
  for (let i = 0; i < Math.round(s / DT); i++) t.step(DT, t.players.map((_, k) => (k === second ? { ...REST, second: true } : REST)));
};
let ids = 1000;
function sit(t: Shift, kind: GuestKind, s: Station, state: Group['state'] = 'wait') {
  const g = { id: ids++, kind, guests: [{ x: s.x, z: s.z, heading: 0, moving: false, look: 0, order: { dish: 0, wish: null, level: null }, text: '', got: null, burnt: false }], state, t: 1, mood: 0.5, calm: 0, table: s, bill: 0, given: 0, log: { nearly: 0, refused: 0, calmed: 0, short: false, angry: false, paid: false, tip: 0, level: null } } as unknown as Group;
  t.groups.push(g);
  return g;
}
const said = (t: Shift, kind: string) => t.events.some((e) => e.kind === kind);

describe('which evening it is', () => {
  test('in a career the first two are quiet, then every third is special and all have their turn', () => {
    expect(Array.from({ length: 15 }, (_, i) => nightOf(i))).toEqual([null, null, 'hochzeit', null, null, 'strom', null, null, 'fussball', null, null, 'amt', null, null, 'geburtstag']);
    expect(new Set(Array.from({ length: 9 }, (_, i) => goalOf(i))).size).toBe(GOAL_IDS.length);
  });
  test('the fuse box takes the place of a wall that can be reached from the kitchen', () => {
    for (const p of PLACES) {
      const t = new Shift(p, [], seeded(1), { night: 'strom' });
      const g = t.ground;
      const s = t.stations.filter((x) => x.kind === 'fuse');
      expect(s, p.id).toHaveLength(1);
      expect([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g.floor[(s[0]!.z + b!) * g.w + s[0]!.x + a!] === 1), p.id).toBe(true);
      expect(new Shift(p, []).stations.some((x) => x.kind === 'fuse')).toBe(false);
    }
  });
});

describe('every evening in every place', () => {
  test.each(NIGHT_IDS.flatMap((n) => PLACES.map((p, i) => [n, p.id, i] as const)))('%s, %s: computers get through it', (night, _, place) => {
    const kinds = new Set<GuestKind>();
    const t = evening(place, 2, 11, (s) => s.groups.forEach((g) => kinds.add(g.kind)), -1, 2, { night });
    expect(t.stars()).toBeGreaterThan(0);
    expect(t.plates() + t.eaten).toBe(t.dishes);
    if (night === 'hochzeit') expect([kinds.has('paar'), kinds.has('feier'), !!t.dance]).toEqual([true, true, true]);
    if (night === 'fussball') expect([kinds.has('rot'), kinds.has('blau')]).toEqual([true, true]);
    if (night === 'geburtstag') expect([kinds.has('kind'), t.party!.end === null]).toEqual([true, false]);
    if (night === 'amt') expect(t.clerk!.all).toBeGreaterThan(5);
  });
});

test('a wedding: the couple comes first, and most want the same', () => {
  const t = new Shift(PLACES[0]!, [], seeded(4), { night: 'hochzeit' });
  const seen: Group[] = [];
  for (let i = 0; i < 100 / DT; i++) {
    t.step(DT, []);
    for (const g of t.groups) if (!seen.includes(g)) seen.push(g);
  }
  expect([seen[0]!.kind, seen[0]!.guests.length]).toEqual(['paar', 2]);
  expect(seen.filter((g) => g.kind === 'paar')).toHaveLength(1);
  const all = seen.flatMap((g) => g.guests);
  expect(all.filter((x) => x.order.dish === t.feast).length / all.length).toBeGreaterThan(0.5);
});
test('empty hands in the pink circle catch the bouquet, full ones do not', () => {
  for (const full of [false, true]) {
    const t = shift('doener', { night: 'hochzeit' });
    const p = t.players[1]!;
    if (full) p.item = t.make('brot');
    t.bouquet = { x: p.x, z: p.z, tx: p.x, tz: p.z, t: 0 };
    if (!full) expect(hint(t, p).hint).toContain('rosa Kreis');
    run(t, THROW.long + 0.1);
    expect([t.bouquet, t.money]).toEqual([null, full ? 0 : 1000]);
    expect(said(t, full ? 'missed' : 'bouquet')).toBe(true);
  }
});

describe('no power', () => {
  const dark = () => {
    const t = shift('doener', { night: 'strom' });
    run(t, 25);
    return t;
  };
  test('the fuse blows, everything cooks slowly, and only someone at the box helps', () => {
    const t = dark();
    expect(t.dark()).toBe(true);
    expect(hint(t, t.players[0]!).hint).toContain('Sicherungskasten');
    const s = t.stations.find((x) => x.heat === FOOD.kartoffel.heat)!;
    s.item = { ...t.make('kartoffel'), cut: true };
    run(t, 2);
    const slow = s.item.heat;
    expect(slow).toBeGreaterThan(0);
    Object.assign(t.players[0]!, { x: t.fuse!.x + 1, z: t.fuse!.z, heading: Math.PI });
    run(t, 2.5, 0);
    expect(t.dark()).toBe(false);
    expect(said(t, 'light')).toBe(true);
    const was = s.item.heat;
    run(t, 2);
    expect(s.item.heat - was).toBeGreaterThan(slow * 1.8);
  });
  test('a wood oven does not notice', () => {
    const heat = (night: NightId | null) => {
      const t = shift('pizza', { night });
      run(t, 25);
      const s = t.stations.find((x) => x.heat === 'oven')!;
      s.item = { ...t.make('teig'), cut: true };
      run(t, 2);
      return s.item.heat;
    };
    expect(heat('strom')).toBeCloseTo(heat(null));
  });
});

describe('the derby', () => {
  test('a goal: its fans cheer and knock over whoever is near, the others are not amused', () => {
    const t = shift('doener', { night: 'fussball' });
    const [a, b] = [t.tables[0]!, t.tables.at(-1)!];
    const [red, blue] = [sit(t, 'rot', a), sit(t, 'blau', b)];
    Object.assign(t.players[1]!, { x: a.x, z: a.z + 1 });
    // The lot decides whether it goes in; here it does.
    Object.assign(t, { rng: () => 0.9 });
    Object.assign(t.match!, { side: 'rot', kick: KICK.warn - DT / 2 });
    expect(hint(t, t.players[1]!).loud).toBe(true);
    const was = [red.mood, blue.mood];
    run(t, DT);
    expect([t.match!.rot, t.match!.blau]).toEqual([1, 0]);
    expect(red.mood).toBeGreaterThan(was[0]!);
    expect(blue.mood).toBeLessThan(was[1]!);
    expect(t.players[1]!.down).toBeGreaterThan(0);
  });
  test('next to the other club nobody is happy for long, and there is a better table', () => {
    const t = shift('doener', { night: 'fussball' });
    const near = (s: Station) => t.tables.find((o) => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 3.1);
    const a = t.tables.find(near)!;
    const [red, blue] = [sit(t, 'rot', a), sit(t, 'blau', near(a)!)];
    const alone = sit(shift('doener', {}), 'rot', a);
    expect(t.rival(red, a)).toBe(true);
    const u = shift('doener', { night: 'fussball' });
    u.groups.push(alone);
    run(t, 5);
    run(u, 5);
    expect(red.mood).toBeLessThan(alone.mood);
    t.groups = [red];
    blue.table = null;
    expect(t.rival(blue, t.tableFor(blue)!)).toBe(false);
  });
});

describe('the clerk', () => {
  test('every rule can be broken and kept', () => {
    const t = shift('doener', { night: 'amt' });
    for (const id of CHECK_IDS) expect(CHECKS[id].ok(t), id).toBe(true);
    t.tables[0]!.dirty = 1;
    t.dirty = 5;
    for (const s of t.stations.filter((x) => x.kind === 'counter').slice(0, 3)) s.item = t.make('brot');
    sit(t, 'normal', t.tables[1]!).mood = 0.1;
    t.clerk!.ran = true;
    for (const id of CHECK_IDS) expect(CHECKS[id].ok(t), id).toBe(false);
  });
  test('says what is wanted, waits, and then counts', () => {
    const t = shift('doener', { night: 'amt' });
    run(t, EXAM.first + 0.1);
    expect(t.clerk!.check).not.toBeNull();
    run(t, EXAM.long);
    expect([t.clerk!.good, t.clerk!.all, t.money]).toEqual([1, 1, EXAM.money]);
    run(t, EXAM.gap);
    t.clerk!.check = 'abwasch';
    t.dirty = 6;
    expect(hint(t, t.players[0]!).hint).toContain('Kontrolle');
    run(t, EXAM.long);
    expect([t.clerk!.good, t.clerk!.all, t.money]).toEqual([1, 2, 0]);
  });
});

describe('the birthday', () => {
  const party = (seed = 3) => {
    const t = shift('doener', { night: 'geburtstag' }, seed);
    Object.assign(t.party!, { whim: 1e6 });
    // One child is enough here.
    t.party!.kids.length = 1;
    const p = t.players[1]!;
    const kid = Object.assign(t.party!.kids[0]!, { x: p.x + 0.7, z: p.z, heading: Math.PI, to: { x: p.x, z: p.z }, rest: 0 });
    return { t, p, kid };
  };
  test('the first guests are children', () => {
    const t = new Shift(PLACES[0]!, [], seeded(4), { night: 'geburtstag' });
    while (!t.groups.length) t.step(DT, []);
    expect(t.groups[0]!.kind).toBe('kind');
  });
  test('most guests are children, and the parents are there, too', () => {
    const rng = seeded(8);
    const all = Array.from({ length: 400 }, () => order.kind('pizza', false, null, rng, 'geburtstag'));
    const share = (k: GuestKind) => all.filter((x) => x === k).length / all.length;
    expect(share('kind')).toBeGreaterThan(0.5);
    expect(share('eltern')).toBeGreaterThan(0.2);
  });
  test('whoever runs into a child falls, whoever stands still does not', () => {
    const still = party();
    run(still.t, 3);
    expect(still.p.stats.falls).toBe(0);
    const { t, p } = party();
    p.vx = 3;
    for (let i = 0; i < 0.5 / DT; i++) t.step(DT, [REST, { ...REST, x: 1 }]);
    expect(p.stats.falls).toBe(1);
    expect(said(t, 'oops')).toBe(true);
  });
  test('nobody is knocked over from behind', () => {
    const { t, p } = party();
    p.vx = -2;
    for (let i = 0; i < 0.3 / DT; i++) t.step(DT, [REST, { ...REST, x: -0.55 }]);
    expect(p.stats.falls).toBe(0);
  });
  const hungry = () => {
    const { t, kid } = party();
    kid.rest = 1e6;
    const g = sit(t, 'kind', t.tables[0]!);
    const order = g.guests[0]!.order;
    const k = { id: 1, group: g, guest: 0, table: 1, order, parts: partsOf(t.menu, order), t: 10 };
    t.tickets.push(k);
    t.party!.whim = 0;
    return { t, g, k, was: k.parts };
  };
  test('children change their minds, the ticket follows, and not for ever', () => {
    const { t, g, k, was } = hungry();
    run(t, DT);
    expect(wrong(was, k.parts)).toBeGreaterThan(0);
    expect(k.order).toEqual(g.guests[0]!.order);
    expect(g.guests[0]!.text).not.toBe('');
    expect(rail(t)[0]!.fresh).toBe(true);
    expect(hint(t, t.players[0]!).hint).toContain('jetzt lieber');
    for (let i = 0; i < 5; i++) {
      t.party!.whim = 0;
      run(t, DT);
    }
    expect(g.guests[0]!.whims).toBe(PARTY.most);
  });
  test('a plate that is ready gets eaten', () => {
    const { t, k, was } = hungry();
    t.stations.find((s) => s.kind === 'hatch')!.item = { ...t.make('teller'), on: [...was] };
    run(t, DT);
    expect(k.parts).toEqual(was);
  });
  const served = () => {
    const { t, p, kid } = party();
    kid.rest = 1e6;
    t.time = PARTY.cake;
    run(t, DT);
    const c = t.party!.cake!;
    Object.assign(p, { x: c.x, z: c.z });
    expect(t.offer(p).main).toBe('Torte nehmen');
    t.step(DT, [REST, { ...REST, mainTap: true }]);
    expect([t.carries(p), hands(t, p)]).toEqual([true, 'Geburtstagstorte']);
    return { t, p };
  };
  test('the cake arrives in one piece', () => {
    const { t, p } = served();
    Object.assign(p, { x: t.party!.x, z: t.party!.z });
    expect(t.offer(p).main).toBe('Torte hinstellen');
    t.step(DT, [REST, { ...REST, mainTap: true }]);
    expect([t.party!.end, t.party!.cake, t.money, p.stats.cakes]).toEqual(['heil', null, PARTY.money, 1]);
  });
  test('it can be put down and picked up again, and nobody dashes with it', () => {
    const { t, p } = served();
    t.step(DT, [REST, { ...REST, secondTap: true }]);
    expect(p.dash).toBe(0);
    t.step(DT, [REST, { ...REST, mainTap: true }]);
    expect([t.carries(p), !!t.party!.cake]).toEqual([false, true]);
    t.step(DT, [REST, { ...REST, mainTap: true }]);
    expect(t.carries(p)).toBe(true);
  });
  test('whoever falls has carried it for the last time; whoever leaves puts it down', () => {
    const { t, p } = served();
    t.fall(p, 1);
    expect([t.party!.end, t.party!.cake, t.money]).toEqual(['platt', null, 0]);
    expect(said(t, 'flop')).toBe(true);
    const u = served();
    u.t.leave(u.p.who.id);
    expect([u.t.party!.end, u.t.party!.cake?.by]).toEqual([null, null]);
  });
  test.each(PLACES.map((p, i) => [p.id, i] as const))('%s: there is a way for the cake', (_, i) => {
    const t = shift(PLACES[i]!.id, { night: 'geburtstag' });
    t.time = PARTY.cake;
    run(t, DT);
    const { x, z, cake } = t.party!;
    const { left } = t.way(cake!, x, z);
    expect(left).toBeGreaterThan(4);
    expect(left).toBeLessThan(40);
  });
});

describe('goals', () => {
  test('all say what they want, with the crew in mind', () => {
    for (const id of GOAL_IDS) expect(goalText(id, 3)).not.toMatch(/undefined|NaN/);
    expect(goalText('gruppen', 8)).not.toBe(goalText('gruppen', 1));
    expect(score(shift('doener', {}))).toBeNull();
  });
  test('what is spoilt stays spoilt, what is reached stays reached', () => {
    const t = shift('doener', { goal: 'ruhe' });
    expect(t.aim()!.state).toBe('open');
    t.tally.angry = 1;
    expect(score(t)!.state).toBe('lost');
    const u = shift('doener', { goal: 'gruppen' });
    u.tally.paid = u.aim()!.of;
    expect(u.aim()!.state).toBe('won');
  });
  test('pays at the end, but not for doing nothing', () => {
    const lazy = shift('doener', { goal: 'teller' });
    run(lazy, 290);
    expect([lazy.over, lazy.aim()!.state, lazy.money]).toEqual([true, 'lost', 0]);
    const [a, b] = [null, 'teller' as const].map((goal) => evening(0, 2, 5, undefined, -1, 2, { goal }));
    expect(b!.aim()!.state).toBe('won');
    expect(b!.money - a!.money).toBe(PRIZE);
  });
  test('the critic surely comes if everything depends on it', () => {
    let seen = false;
    evening(0, 2, 5, (t) => (seen ||= t.groups.some((g) => g.kind === 'kritiker')), -1, 2, { goal: 'kritiker' });
    expect(seen).toBe(true);
  });
});

test('every evening has its own words', () => {
  expect(new Set(NIGHT_IDS.flatMap((n) => [NIGHTS[n].title, NIGHTS[n].rush, ...NIGHTS[n].says])).size).toBe(NIGHT_IDS.length * 6);
});
