import { describe, expect, test } from 'vitest';
import { helpers, obey } from '../client/games/huette/bots.ts';
import { drillsOf, finished, lesson } from '../client/games/huette/lesson.ts';
import { PLACES } from '../client/games/huette/places.ts';
import { DT, REST, Shift, SHIFT, SPLITS, staff, type Input, type Job, type Split } from '../client/games/huette/sim.ts';
import { seeded, who } from './huette.play.ts';

const school = (split: Split, people: Job[], bots: Job[] = [], seed = 3) => {
  const roles = staff(split, [...people, ...bots]);
  return new Shift(PLACES[0]!, roles.map((r, i) => ({ who: { ...who(i), id: i + 1, name: `P${i + 1}` }, roles: r, bot: i >= people.length })), seeded(seed), { practice: true });
};
/** People who do nothing but what their phone says; `slow` ones only begin later. */
function learn(t: Shift, most = 600, slow: number[] = []) {
  const minds = helpers(seeded(9));
  let think = 0;
  while (!finished(t) && t.time < most) {
    const deeds = minds(t);
    for (const p of t.players) obey(t, p, deeds.get(p.who.id)?.form);
    const inputs = t.players.map((p): Input => {
      if (p.bot) return deeds.get(p.who.id)!.input;
      if (slow.includes(p.who.id) && t.time < 40) return REST;
      if (p.mode) {
        if ((think += DT) < 1) return REST;
        think = 0;
        const g = p.mode.group;
        if (p.mode.k === 'order') t.type(p, { dish: 0, wish: null, level: null });
        else t.change(p, g.given - g.bill);
        return REST;
      }
      const l = lesson(t, p, minds);
      if (!l?.plan) return REST;
      // Once there, the button says what the text says.
      const act = t.acts(p)[l.plan.press];
      if (act?.at === l.plan.at) expect(l.how).toContain(`„${act.label}“`);
      return minds.follow(t, p, l.plan);
    });
    t.step(DT, inputs);
    t.events.length = 0;
  }
  return t;
}
const run = (t: Shift, s: number) => { for (let i = 0; i < s / DT; i++) t.step(DT, []); };

describe('practice evening', () => {
  test('everybody has the steps of their own job', () => {
    const t = school(2, ['kitchen', 'front']);
    expect(drillsOf(t.players[0]!)).toEqual(['fetch', 'cut', 'meat', 'plate', 'hatch', 'wash']);
    expect(drillsOf(t.players[1]!)).toEqual(['seat', 'order', 'serve', 'cash', 'clear']);
    expect(drillsOf(school(4, ['cook', 'till', 'prep', 'service']).players[0]!)).toEqual(['meat', 'plate', 'hatch']);
    expect(drillsOf(school(2, ['front']).players[0]!)).toEqual(['seat', 'order', 'fetch', 'cut', 'meat', 'plate', 'serve', 'cash', 'clear', 'wash']);
  });
  // Every crew from one to eight, and the jobs nobody wants done by computers or by the people.
  for (const split of [1, 2, 4] as const) for (let n = 1; n <= 8; n++) test(`${n} people with ${split} jobs get through it by doing what they read`, () => {
    const want = Array.from({ length: n }, (_, i) => SPLITS[split][i % split]!);
    const t = learn(school(split, want, SPLITS[split].filter((j) => !want.includes(j))));
    expect(t.players.filter((p) => !p.bot).map((p) => drillsOf(p).filter((d) => !p.did.has(d)))).toEqual(want.map(() => []));
  });
  for (const split of [1, 2, 4] as const) for (const job of SPLITS[split]) test(`alone as ${job} of ${split}, with computers and without`, () => {
    expect(finished(learn(school(split, [job], SPLITS[split].filter((j) => j !== job))))).toBe(true);
    expect(finished(learn(school(split, [job]), 900))).toBe(true);
  });
  test('all in the same job, and one who needs longer', () => {
    for (const job of ['kitchen', 'front'] as const) expect(finished(learn(school(2, [job, job, job, job], [job === 'front' ? 'kitchen' : 'front']), 900, [2])), job).toBe(true);
  });
  test('no clock, no mishaps, no anger, nothing burns', () => {
    const t = school(2, ['kitchen', 'front']);
    const pan = t.stations.find((s) => s.kind === 'heat')!;
    pan.item = { ...t.make('kartoffel'), cut: true };
    run(t, SHIFT * 2);
    expect(t.over).toBe(false);
    expect(t.rush).toBe(false);
    expect(t.events.filter((e) => ['mad', 'rush', 'last', 'angry', 'burnt', 'fire', 'close'].includes(e.kind))).toEqual([]);
    expect(t.groups).toHaveLength(1);
    expect(t.groups[0]!.mood).toBeGreaterThan(0.7);
    expect(finished(t)).toBe(false);
  });
  test('what is typed in or counted wrongly can be put right', () => {
    const t = school(2, ['front', 'kitchen']);
    const p = t.players[0]!;
    run(t, 6);
    const g = t.groups[0]!;
    Object.assign(g, { state: 'order', table: t.tables[0]! });
    p.mode = { k: 'order', group: g, guest: 0 };
    expect(t.type(p, { dish: 2, wish: null, level: null })).toBe(false);
    expect(t.tickets).toEqual([]);
    expect(p.mode).not.toBeNull();
    expect(lesson(t, p, helpers())!.how).toMatch(/^Nicht ganz/);
    expect(t.type(p, { dish: 0, wish: null, level: null })).toBe(true);
    expect(p.did.has('order')).toBe(true);
    Object.assign(g, { state: 'pay', bill: 750, given: 1000 });
    p.mode = { k: 'cash', group: g };
    t.change(p, 300);
    t.change(p, 200);
    expect([p.did.has('cash'), !!p.mode]).toEqual([false, true]);
    t.change(p, 250);
    expect([p.did.has('cash'), p.mode]).toEqual([true, null]);
  });
  test('whoever can do it leaves it to the others, and waiting says for what', () => {
    const t = school(2, ['front', 'front'], ['kitchen']);
    const [a, b] = [t.players[0]!, t.players[1]!];
    const minds = helpers();
    expect(lesson(t, a, minds)).toMatchObject({ drill: 'seat', plan: null });
    run(t, 8);
    expect(lesson(t, a, minds)!.plan!.at.kind).toBe('door');
    a.did.add('seat');
    expect(lesson(t, a, minds)).toMatchObject({ plan: null, how: expect.stringContaining('P2') });
    expect(lesson(t, b, minds)!.plan!.at.kind).toBe('door');
    // Somebody whose phone is gone holds up nobody.
    b.bot = true;
    expect(lesson(t, a, minds)!.plan!.at.kind).toBe('door');
  });
  test('nobody there is not finished, and a normal evening has no lesson', () => {
    const t = school(2, [], ['front', 'kitchen']);
    expect(finished(t)).toBe(false);
    const n = new Shift(PLACES[0]!, [{ who: who(0), roles: ['cook'] }]);
    expect(lesson(n, n.players[0]!, helpers())).toBeNull();
    // However much somebody has done there, the evening goes on.
    for (const d of drillsOf(n.players[0]!)) n.players[0]!.did.add(d);
    expect(finished(n)).toBe(false);
  });
});
