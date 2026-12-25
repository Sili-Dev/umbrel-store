import { describe, expect, it } from 'vitest';
import { ARENAS } from '../client/games/wrestle/arenas.ts';
import { brain } from '../client/games/wrestle/bots.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { sizes } from '../client/games/wrestle/rig.ts';
import { Fight, REST, type Fighter, type Input } from '../client/games/wrestle/sim.ts';

const DT = 1 / 60;
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Fighters a step apart on the bare roof. */
function setup(...chars: number[]) {
  const f = new Fight(ARENAS[0]!, chars.map((char, i) => ({ id: i + 1, name: '', color: i, human: true, char })), seeded());
  Object.assign(f, { countdown: 0, nextItem: 1e9, ropes: undefined, blocks: [f.blocks[0]!] });
  f.fighters.forEach((p, i) => Object.assign(p, { x: i * 1.2, y: 0, z: 0, heading: 0, safe: 0 }));
  run(f, 0.6);
  return f;
}
function run(f: Fight, seconds: number, input: Partial<Input> = {}, each?: () => void) {
  for (let t = 0; t < seconds; t += DT) {
    f.step(DT, f.fighters.map((_, i) => ({ ...REST, ...(i === 0 && input) })));
    each?.();
  }
}
const tap = (f: Fight, key: keyof Input) => f.step(DT, f.fighters.map((_, i) => ({ ...REST, ...(i === 0 && { [key]: true }) })));
const head = (p: Fighter) => p.body.at('head');
const upright = (p: Fighter) => p.body.frame().up[1];

describe('awake', () => {
  it.each(CHARS.map((c, i) => [c.animal, i] as const))('%s stands on its feet', (_, i) => {
    const p = setup(i).fighters[0]!;
    const s = sizes(p.char);
    expect(upright(p)).toBeGreaterThan(0.97);
    expect(Math.abs(head(p)[1] - s.crown * p.body.size)).toBeLessThan(0.15);
    for (const n of ['footL', 'footR'] as const) expect(Math.abs(p.body.at(n)[1] - 0.08 * p.body.size)).toBeLessThan(0.08);
  });
  it('a punch throws the head back, and it comes back', () => {
    const f = setup(0, 0);
    const o = f.fighters[1]!;
    let most = 0;
    tap(f, 'punch');
    run(f, 0.4, {}, () => (most = Math.max(most, head(o)[0] - o.x)));
    expect(o.state).toBe('free');
    expect(most).toBeGreaterThan(0.18);
    run(f, 1.5);
    expect(Math.abs(head(o)[0] - o.x)).toBeLessThan(0.12);
    expect(upright(o)).toBeGreaterThan(0.97);
  });
});

describe('knocked out', () => {
  const ko = (p: Fighter, t = 9) => Object.assign(p, { state: 'ko', t, daze: 100, act: null });
  it.each(CHARS.map((c, i) => [c.animal, i] as const))('%s falls over, lies still on the floor, and gets up', (_, i) => {
    const f = setup(i);
    const p = f.fighters[0]!;
    ko(p, 3);
    p.body.jolt(1, 0, 4);
    run(f, 2.4);
    expect(Math.abs(upright(p))).toBeLessThan(0.5);
    expect(head(p)[1]).toBeLessThan(0.9);
    expect(Math.hypot(...p.body.speed())).toBeLessThan(0.3);
    for (let n = 0; n < p.body.p.length; n += 3) expect(p.body.p[n + 1]).toBeGreaterThan(0);
    run(f, 2);
    expect(p.state).toBe('free');
    expect(upright(p)).toBeGreaterThan(0.97);
  });
  it('the fighter is where the body is', () => {
    const f = setup(0);
    const p = f.fighters[0]!;
    ko(p);
    Object.assign(p, { vx: 6, vy: 5, ground: null });
    run(f, 2);
    const [x, , z] = p.body.mid('hip');
    expect(p.x).toBeGreaterThan(1.5);
    expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01);
    expect(p.y).toBeCloseTo(0, 1);
  });
  it('slips off when most of it is over the edge', () => {
    const f = setup(0);
    const p = f.fighters[0]!;
    Object.assign(p, { x: f.blocks[0]!.hx - 0.1 });
    f.step(DT, [REST]);
    ko(p);
    p.vx = 2.5;
    run(f, 3);
    expect(p.state).toBe('out');
  });
  it('is pushed about by those who walk into it', () => {
    const f = setup(1, 0);
    const o = f.fighters[1]!;
    ko(o, 99);
    run(f, 1.5);
    const x = o.x;
    run(f, 1.5, { mx: 1 });
    expect(o.x).toBeGreaterThan(x + 1);
  });
});

it('a held one hangs in the hands above', () => {
  const f = setup(1, 0);
  const [p, o] = f.fighters as [Fighter, Fighter];
  tap(f, 'grab');
  run(f, 0.8);
  expect(o.state).toBe('held');
  expect(o.body.mid('hip')[1]).toBeGreaterThan(p.body.mid('shoulder')[1] + 0.3);
  const reach = (n: 'handL' | 'handR') => Math.min(...[o.body.mid('hip'), o.body.mid('shoulder')].map((q) => Math.hypot(...q.map((x, i) => x - p.body.at(n)[i]!))));
  expect(Math.max(reach('handL'), reach('handR'))).toBeLessThan(0.75);
});

it('hangs on the edge by the hands', () => {
  const f = setup(0);
  const p = f.fighters[0]!;
  const edge = f.blocks[0]!.hx;
  Object.assign(p, { x: edge + 0.4, y: -0.6 });
  run(f, 0.8);
  expect(p.state).toBe('ledge');
  expect(p.body.at('handL')[1]).toBeGreaterThan(-0.05);
  expect(p.body.mid('hip')[0]).toBeGreaterThan(edge);
  expect(p.body.mid('hip')[1]).toBeLessThan(-0.6);
});

it('a winner who is falling falls on, and still has won', () => {
  const f = setup(0, 0);
  const [p, o] = f.fighters as [Fighter, Fighter];
  Object.assign(p, { x: 99, y: -3, clings: 3 });
  Object.assign(o, { x: -99, y: -8.9, clings: 3 });
  run(f, 2);
  expect(f.winner).toBe(p);
  expect(p.state).toBe('out');
  expect(f.log.filter((e) => e.text.endsWith('raus'))).toHaveLength(1);
});

describe('no body ever breaks', () => {
  it.each(ARENAS.map((a) => [a.name, a] as const))('%s', (_, a) => {
    const rng = seeded(7);
    const f = new Fight(a, CHARS.map((_, i) => ({ id: -1 - i, name: '', color: i, human: false, char: i })), rng);
    const minds = f.fighters.map(() => brain(rng));
    let [apart, least, most, broken] = [0, 9, 0, 0];
    for (let t = 0; t < 40 && !f.over; t += DT) {
      f.step(DT, f.fighters.map((p, i) => minds[i]!(f, p, DT)));
      for (const p of f.fighters) {
        if (!p.body.p.every(Number.isFinite)) broken++;
        if (p.state === 'out') continue;
        const s = sizes(p.char);
        const spine = Math.hypot(...p.body.mid('hip').map((x, i) => x - p.body.mid('shoulder')[i]!)) / p.body.size / (s.chest + 0.06 - s.hip);
        [least, most] = [Math.min(least, spine), Math.max(most, spine)];
        apart = Math.max(apart, Math.hypot(p.x - p.body.mid('hip')[0], p.z - p.body.mid('hip')[2]));
      }
    }
    expect(broken).toBe(0);
    expect(least).toBeGreaterThan(0.55);
    expect(most).toBeLessThan(1.5);
    expect(apart).toBeLessThan(2);
  }, 60_000);
});
