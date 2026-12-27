import { describe, expect, test } from 'vitest';
import { LEVELS, MENUS, menuOf, WISHES, type Level, type MenuId, type Order, type Wish, type WishId } from '../client/games/huette/menu.ts';
import { form } from '../client/games/huette/news.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { Shift, type Role } from '../client/games/huette/sim.ts';
import { seeded, who } from './huette.play.ts';

const IDS = Object.keys(MENUS) as MenuId[];
const ALL: Role[] = ['prep', 'cook', 'service', 'till'];
/** Somebody sits there and wants this, and the only player listens. */
function asked(place: MenuId, orders: Order[]) {
  const t = new Shift(PLACES.find((p) => p.id === place)!, [{ who: { ...who(0), id: 1 }, roles: ALL }], seeded(3), { today: { y: 2026, m: 12, d: 27 } });
  for (let i = 0; !t.groups.length; i++) {
    if (i > 1000) throw new Error('nobody comes');
    t.step(0.1, []);
  }
  const [g, p] = [t.groups[0]!, t.players[0]!];
  Object.assign(g, { state: 'order', table: t.tables[0]! });
  g.guests = orders.map((order) => ({ ...g.guests[0]!, order }));
  p.mode = { k: 'order', group: g, guest: 0 };
  return { t, g, p };
}
/** Everything that can be wanted in a place. */
const wanted = (place: MenuId): Order[] => menuOf(place).dishes.flatMap((d, dish) => (d.parts.includes('steak') ? LEVELS.map((l) => l.id) : [null]).flatMap((level: Level | null) => [null, ...d.wishes].map((wish) => ({ dish, wish, level }))));

describe.each(IDS)('ordering is one tap: %s', (place) => {
  const menu = menuOf(place);
  test('what they want is always said by name', () => {
    for (const d of menu.dishes) {
      for (const s of d.says) expect(s).toContain(d.name);
      for (const w of d.wishes) for (const s of (WISHES[w] as Wish).says) expect(s.toLowerCase()).toContain(WISHES[w].name.toLowerCase());
    }
    for (const l of LEVELS) for (const s of l.says) {
      expect(s.toLowerCase()).toContain(l.name);
      for (const other of LEVELS) if (other !== l) expect(s.toLowerCase()).not.toContain(other.name);
    }
  });
  test('who wants nothing special does not sound otherwise', () => {
    const names = (Object.keys(WISHES) as WishId[]).map((w) => WISHES[w].name.split(' ')[1]!.toLowerCase());
    for (const s of menu.plain) for (const n of names) expect(s.toLowerCase().split(/[^a-zäöüß]+/)).not.toContain(n);
  });
  test('it is highlighted in the order it is said, and readable however drunk they are', () => {
    const { t, g, p } = asked(place, [{ dish: 0, wish: null, level: null }]);
    for (const o of wanted(place)) for (const d of menu.dishes[o.dish]!.says) for (const drunk of [0, 1, 2, 3]) {
      for (const l of o.level ? LEVELS.find((x) => x.id === o.level)!.says : ['']) for (const w of o.wish ? (WISHES[o.wish] as Wish).says : ['']) {
        Object.assign(g.guests[0]!, { order: o, drunk, text: [d, l, w].filter(Boolean).join(' ') });
        const f = form(t, p) as Extract<ReturnType<typeof form>, { k: 'order' }>;
        expect(f.marks).toHaveLength(1 + (o.level ? 1 : 0) + (o.wish ? 1 : 0));
        let at = 0;
        for (const m of f.marks) {
          const here = f.text.indexOf(m, at);
          expect(here, f.text).toBeGreaterThanOrEqual(0);
          at = here + m.length;
        }
        expect(f.text).not.toMatch(/[\ue000-\ue0ff]/);
      }
    }
  });
  test('the right dish brings everything they said with it', () => {
    const { t, g, p } = asked(place, [{ dish: 0, wish: null, level: null }]);
    for (const o of wanted(place)) {
      g.guests[0]!.order = o;
      p.mode = { k: 'order', group: g, guest: 0 };
      expect(t.type(p, { dish: o.dish })).toBe(true);
      expect(t.ticketOf(g, 0)!.order).toEqual(o);
    }
    expect(p.stats.typos).toBe(0);
  });
});

test('the wrong dish stays wrong, takes only a wish that goes with it, and can be put right', () => {
  const { t, g, p } = asked('bar', [{ dish: 0, wish: 'mehrzitrone', level: null }]);
  expect(t.type(p, { dish: 3 })).toBe(true);
  expect(t.ticketOf(g, 0)!.order).toEqual({ dish: 3, wish: null, level: null });
  expect(p.stats.typos).toBe(1);
  p.mode = { k: 'order', group: g, guest: 0 };
  t.type(p, { dish: 0 });
  expect(t.ticketOf(g, 0)!.order.wish).toBe('mehrzitrone');
  expect(t.tickets).toHaveLength(1);
});
test('a steak nobody asked for is medium', () => {
  const { t, g, p } = asked('steak', [{ dish: 2, wish: 'ohnetomate', level: null }]);
  expect(t.type(p, { dish: 0 })).toBe(true);
  expect(t.ticketOf(g, 0)!.order).toEqual({ dish: 0, wish: null, level: 'medium' });
});
test('the next one of the group follows, with an own wish', () => {
  const { t, g, p } = asked('bar', [{ dish: 0, wish: 'schirm', level: null }, { dish: 4, wish: null, level: null }]);
  t.type(p, { dish: 0 });
  expect(p.mode).toMatchObject({ guest: 1 });
  t.type(p, { dish: 4 });
  expect(p.mode).toBeNull();
  expect(t.ticketOf(g, 1)!.order.wish).toBeNull();
  expect(g.state).toBe('wait');
});
test('nonsense orders nothing', () => {
  const { t, p } = asked('steak', [{ dish: 0, wish: null, level: 'rare' }]);
  for (const d of [null, 7, 'x', {}, { dish: 99 }, { dish: '0' }, { dish: 'length' }]) expect(t.type(p, d)).toBe(false);
  expect(p.mode).not.toBeNull();
});
