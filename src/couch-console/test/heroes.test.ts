import { describe, expect, it } from 'vitest';
import { combo, COMBOS, HEROES, type HeroId } from '../client/games/heroes/cast.ts';
import { awards, ranking } from '../client/games/heroes/awards.ts';
import { DISC, D, inside, W, type Block } from '../client/games/heroes/city.ts';
import { CARGO, EVENTS, HAPPENS, startEvent, type EventKind } from '../client/games/heroes/events.ts';
import { heroBrain } from '../client/games/heroes/bots.ts';
import { AMBUSH } from '../client/games/heroes/strikes.ts';
import { HOLD } from '../client/games/heroes/magna.ts';
import { PULSE } from '../client/games/heroes/show.ts';
import { RAIL, RIDE, ROLL, WHEEL } from '../client/games/heroes/fair.ts';
import { FIELDS, pay, REEL, tips } from '../client/games/heroes/jackpot.ts';
import { PLACE_IDS, VILLAINS, type PlaceId } from '../client/games/heroes/villains.ts';
import { MEND, RUIN, smash } from '../client/games/heroes/wreck.ts';
import { Battle, cleanStick, gap, LONG, REST, type Fighter, type Input, type Who } from '../client/games/heroes/sim.ts';
import { DT, play, seeded } from './heroes.play.ts';

const index = (id: HeroId) => HEROES.findIndex((h) => h.id === id);
const people = (...ids: HeroId[]): Who[] => ids.map((h, i) => ({ id: i + 1, name: h, color: i, human: true, hero: index(h) }));

function setup(ids: HeroId[], mode: 'ffa' | 'boss' = 'ffa', place: PlaceId = 'broadway') {
  const b = new Battle({ mode, place, heroes: people(...ids) }, seeded());
  b.countdown = 0;
  b.nextEvent = 1e9;
  if (b.show) Object.assign(b.show, { fan: 1e9 });
  // On the empty crossing, looking right.
  b.fighters.forEach((f, i) => put(f, i * 1.5 - 2, 2.6));
  b.props = b.props.filter((p) => p.y > 0 || Math.abs(p.x) > 10);
  return b;
}
const put = (f: Fighter, x: number, z: number, y = 0, heading = 0) => Object.assign(f, { x, y, z, heading, vx: 0, vy: 0, vz: 0, air: false });
function run(b: Battle, seconds: number, input: (f: Fighter) => Partial<Input> = () => ({}), each?: () => void) {
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    b.step(DT, new Map(b.fighters.map((f) => [f.who.id, { ...REST, ...input(f) }])));
    each?.();
  }
}
/** The first one presses: p punch, j jump, k power, u ultimate. */
function press(b: Battle, keys: string, pause = 0.22) {
  for (const k of keys) {
    b.step(DT, new Map([[1, { ...REST, punch: k === 'p', jump: k === 'j', power: k === 'k', ult: k === 'u' }]]));
    run(b, pause);
  }
}
const said = (b: Battle) => b.log.map((s) => s.kind);

describe('the city', () => {
  it('is crossed in six to eight seconds and has an end', () => {
    const b = setup(['titan']);
    const f = put(b.fighters[0]!, -W + 0.5, -3.4);
    let t = 0;
    while (f.x < W - 1 && t < 20) {
      run(b, DT, () => ({ mx: 1 }));
      t += DT;
    }
    expect(t).toBeGreaterThan(6);
    expect(t).toBeLessThan(8);
    run(b, 2, () => ({ mx: 1, mz: 1 }));
    expect(f.x).toBeLessThanOrEqual(W);
    expect(f.z).toBeLessThanOrEqual(D);
  });
  it('walls hold, only Webstrike walks up', () => {
    for (const id of ['titan', 'web'] as const) {
      const b = setup([id]);
      const f = put(b.fighters[0]!, -4.4, -6.5);
      run(b, 1.6, () => ({ mz: -1 }));
      expect(f.y > 5).toBe(id === 'web');
      if (id === 'titan') expect(f.z).toBeGreaterThan(-8.5);
    }
  });
  it.each(HEROES.map((h) => h.id))('%s gets onto every roof by the awnings, without a power', (id) => {
    const b = setup([id]);
    const f = b.fighters[0]!;
    for (const h of b.houses) {
      put(f, h.steps[0]!.x, h.steps[0]!.z + (h.z < 0 ? 2.5 : -2.5));
      for (const s of h.steps) {
        let jumped = false;
        run(b, 1.1, () => {
          const d = gap(f, s);
          const j = !jumped;
          jumped = true;
          return { mx: d > 0.3 ? (s.x - f.x) / d : 0, mz: d > 0.3 ? (s.z - f.z) / d : 0, jump: j };
        });
        expect(f.y).toBeCloseTo(s.top, 1);
      }
    }
  });
  it('a hole costs 15 and ends on a roof', () => {
    const b = setup(['titan', 'gamma']);
    const f = b.fighters[0]!;
    b.holes.push({ x: 0, z: 2.6, hx: 3, hz: 1.7 });
    put(b.fighters[1]!, 15, 2.6);
    put(f, 0, 2.6);
    run(b, 1.5);
    expect(f.hp).toBe(f.max - 15);
    expect(f.y).toBeGreaterThan(2);
  });
  describe.each(PLACE_IDS)('%s', (place) => {
    const b = setup(['titan'], 'ffa', place);
    it('has houses that do not overlap and keep out of what rolls, swings and starts there', () => {
      const lanes = { broadway: [{ x: 0, z: 2.6, hx: W, hz: 1.5 }], harbour: [{ x: 0, z: CARGO.z, hx: W, hz: 1.25 }], fair: [{ x: 0, z: RAIL.z, hx: W, hz: 1.4 }, { x: 0, z: WHEEL.z, hx: W, hz: 1 }, { ...DISC, hx: DISC.r, hz: DISC.r }] }[place];
      const apart = (h: Block, o: { x: number; z: number; hx: number; hz: number }) => Math.abs(h.x - o.x) >= h.hx + o.hx - 0.01 || Math.abs(h.z - o.z) >= h.hz + o.hz - 0.01;
      const starts = (['ffa', 'boss'] as const).flatMap((m) => [2, 8].flatMap((n) => setup(HEROES.slice(0, n).map((h) => h.id), m, place).fighters));
      b.houses.forEach((h, i) => {
        // Two metres are the least anybody gets through.
        for (const o of b.houses.slice(i + 1)) expect(apart(h, { ...o, hx: o.hx + 2, hz: o.hz + 2 }), `${i}`).toBe(true);
        for (const l of [...lanes, ...b.holes]) expect(apart(h, l), `${i}`).toBe(true);
        for (const f of starts) expect(inside(h, f.x, f.z, f.r), `${i}`).toBe(false);
        for (const s of h.steps.slice(0, -1)) for (const o of b.houses) if (o !== h) expect(inside(o, s.x, s.z, 1.5)).toBe(false);
        // Behind it there is a wall or room to walk, never a gap somebody gets stuck in.
        for (const gone of [W - 0.5 - (Math.abs(h.x) + h.hx), D - 0.5 - (Math.abs(h.z) + h.hz)]) expect(gone <= 0.001 || gone > 1.6, `${i} ${gone}`).toBe(true);
        expect(Math.min(...h.steps.map((s) => s.top))).toBeLessThanOrEqual(2);
      });
    });
    it('has every light and prop on its roof or in the open', () => {
      for (const l of [...b.lights, ...b.props]) {
        const h = b.houses.find((h) => inside(h, l.x, l.z));
        expect(l.y, `${l.kind} ${l.x} ${l.z}`).toBe(h?.top ?? 0);
      }
    });
    it('computers get to every place, also into the alleys and onto the roofs', () => {
      const spots = [...b.houses.map((h) => ({ x: h.steps.at(-1)!.x, y: h.top, z: h.z })), ...b.lights.filter((l) => l.y === 0)];
      for (const s of spots) {
        const w = setup(['titan', 'vanguard'], 'ffa', place);
        const [f, e] = w.fighters as [Fighter, Fighter];
        put(f, 0, 2.6);
        const mind = heroBrain(seeded(4));
        w.lights.forEach((l) => (l.off = 99));
        w.dark = 99;
        let near = false;
        for (let t = 0; t < 30 && !near; t += DT) {
          Object.assign(e, { x: s.x, y: s.y, z: s.z, vx: 0, vz: 0, hp: e.max });
          f.hp = f.max;
          w.step(DT, new Map([[1, mind(w, f, DT)]]));
          near = gap(f, e) < 4 && Math.abs(f.y - s.y) < 2.3;
        }
        expect(near, `${s.x} ${s.y} ${s.z}`).toBe(true);
      }
    });
  });
  it('no two places have the same houses', () => {
    const plans = PLACE_IDS.map((p) => setup(['titan'], 'ffa', p).houses.map((h) => [h.x, h.z, h.hx, h.hz, h.top].join()));
    plans.forEach((a, i) => plans.slice(i + 1).forEach((c) => expect(a.filter((h) => c.includes(h))).toEqual([])));
    for (const a of plans) expect(new Set(a.map((h) => h.split(',').slice(2).join())).size).toBeGreaterThan(4);
  });
});

describe('the first button', () => {
  /** One blow of `id` against somebody `far` away; what it does to them. */
  const blow = (id: HeroId, far: number, prepare: (b: Battle, f: Fighter, e: Fighter) => void = () => {}, keys = 'p') => {
    const b = setup([id, 'gamma', 'titan']);
    const [f, e, o] = b.fighters as [Fighter, Fighter, Fighter];
    put(f, 0, 2.6), put(e, far, 2.6, 0, Math.PI), put(o, -15, -3);
    prepare(b, f, e);
    press(b, keys, 0.3);
    return { b, f, e, o, lost: e.max - e.hp };
  };
  it('has another name for each hero', () => {
    expect(new Set(HEROES.map((h) => h.strike.name)).size).toBe(HEROES.length);
  });
  it.each(HEROES.map((h) => [h.id, h.strike.reach] as const))('%s reaches %f metres', (id, reach) => {
    expect(blow(id, 1.5).lost).toBeGreaterThan(0);
    // Both of them are half a metre wide and more.
    expect(blow(id, reach + 1).lost).toBeGreaterThan(0);
    expect(blow(id, reach + 3).lost).toBe(0);
  });
  it('Titan Zero shoots up to them, Webstrike pulls them over', () => {
    expect(blow('titan', 3.6).f.x).toBeGreaterThan(1);
    expect(blow('web', 3.6).e.x).toBeLessThan(3.2);
  });
  it('Vanguard blocks projectiles while he strikes', () => {
    const b = setup(['vanguard', 'titan']);
    const [f, e] = b.fighters as [Fighter, Fighter];
    b.begin(f, 'punch', 0.4, 0.1, 1);
    expect(b.hurt(f, 10, e, { shot: true })).toBe(false);
    b.begin(f, 'force', 0.4, 0.1);
    expect(b.hurt(f, 10, e, { shot: true })).toBe(true);
  });
  it('Gammageddon also hits whoever stands behind him, Titan Zero does not', () => {
    const behind = (id: HeroId) => {
      const { o } = blow(id, 1.4, (b) => put(b.fighters[2]!, -1.4, 2.6));
      return o.max - o.hp;
    };
    expect(behind('gamma')).toBeGreaterThan(0);
    expect(behind('titan')).toBe(0);
  });
  it('Black Venom hits harder from behind, and slips through', () => {
    const front = blow('venom', 1.4);
    const back = blow('venom', 1.4, (_b, _f, e) => (e.heading = 0));
    expect(back.lost).toBeCloseTo(front.lost * AMBUSH);
    expect(front.f.x).toBeGreaterThan(front.e.x);
  });
  it('the third swing of the hammer passes a spark on', () => {
    const { o } = blow('thunder', 1.4, (b) => put(b.fighters[2]!, 6, 5.5), 'ppp');
    expect(o.hp).toBeLessThan(o.max);
  });
  it('nobody strikes through a house', () => {
    for (const id of ['hex', 'web', 'deadeye'] as const) {
      const b = setup([id, 'gamma']);
      const [f, e] = b.fighters as [Fighter, Fighter];
      // The narrow end of a house between them.
      Object.assign(b.houses[0]!, { x: 0, z: 2.6, hx: 0.7, hz: 3, top: 6 });
      put(f, -1.6, 2.6), put(e, 1.6, 2.6, 0, Math.PI);
      press(b, 'p', 0.4);
      expect(e.hp).toBe(e.max);
    }
  });
});

describe('fighting', () => {
  it('the third blow knocks over', () => {
    const b = setup(['titan', 'venom']);
    press(b, 'pp', 0.32);
    expect(b.fighters[1]!.state).toBe('free');
    press(b, 'p', 0.15);
    expect(b.fighters[1]!.state).toBe('down');
  });
  it.each(HEROES.map((h) => h.id))('%s: power, finish and ultimate hurt', (id) => {
    for (const how of ['k', 'ppk', 'u']) {
      const b = setup([id, 'gamma']);
      const [f, e] = b.fighters as [Fighter, Fighter];
      f.ult = how === 'u' ? 100 : 0;
      if (how !== 'ppk') put(e, 5, 2.6);
      const before = how === 'ppk' ? 8 : 0;
      press(b, how, 0.3);
      // Lifting comes first, then throwing.
      if (how === 'k' && id === 'gamma') press(b, 'k');
      run(b, 2.5);
      if (how === 'u' && id === 'gamma') press(b, 'p');
      expect(e.max - e.hp + (e.falls ? 999 : 0), how).toBeGreaterThan(how === 'u' && id === 'gamma' ? -1 : before);
      if (how === 'ppk') expect(said(b)).toContain('finish');
    }
  });
  it.each(HEROES.map((h) => h.id))('%s: everything also works with nobody there', (id) => {
    const b = setup([id]);
    b.fighters[0]!.ult = 100;
    press(b, 'kkjjuppkjp', 0.5);
    run(b, 4);
    expect(Number.isFinite(b.fighters[0]!.x + b.fighters[0]!.y)).toBe(true);
    expect(b.shots).toEqual([]);
  });
  it('a held blow waits, then hits much harder', () => {
    const hurt = (hold: number) => {
      const b = setup(['titan', 'gamma']);
      const e = b.fighters[1]!;
      b.step(DT, new Map([[1, { ...REST, punch: true, held: { punch: hold > 0 } }]]));
      if (hold) run(b, hold, (f) => (f.who.id === 1 ? { held: { punch: true } } : {}));
      if (hold) expect(e.hp).toBe(e.max);
      run(b, 0.3);
      return e.max - e.hp;
    };
    const tap = hurt(0);
    const half = hurt(0.6);
    expect(tap).toBeGreaterThan(0);
    expect(half).toBeGreaterThan(tap * 1.5);
    expect(hurt(1.4)).toBeGreaterThan(half * 1.3);
  });
  it('a charge is lost to a good hit, and nobody holds it for ever', () => {
    const b = setup(['web', 'vanguard']);
    const [f, e] = b.fighters as [Fighter, Fighter];
    const hold = (who: Fighter) => (who === f ? { held: { punch: true } } : {});
    b.step(DT, new Map([[1, { ...REST, punch: true, held: { punch: true } }]]));
    run(b, 0.5, hold);
    expect(f.act?.held).toBeGreaterThan(0.3);
    b.hurt(f, 12, e);
    expect(f.act).toBeNull();
    b.step(DT, new Map([[1, { ...REST, punch: true, held: { punch: true } }]]));
    run(b, 4, hold);
    expect(f.act).toBeNull();
  });
  it.each(HEROES.filter((h) => h.id !== 'gamma').map((h) => h.id))('%s: a fully charged power is stronger than a tap', (id) => {
    const hurt = (held: boolean) => {
      const b = setup([id, 'gamma']);
      const e = put(b.fighters[1]!, 5, 2.6);
      e.hp = e.max = 1000;
      b.step(DT, new Map([[1, { ...REST, power: true, held: { power: held } }]]));
      if (held) run(b, 1.5, (f) => (f.who.id === 1 ? { held: { power: true } } : {}));
      run(b, 2.5);
      return e.max - e.hp;
    };
    expect(hurt(true)).toBeGreaterThan(hurt(false) * 1.4);
  });
  it('heavy ones start, turn and stop slowly and are not pushed far', () => {
    const drive = (id: HeroId) => {
      const b = setup([id, 'titan']);
      const [f, e] = b.fighters as [Fighter, Fighter];
      put(f, -15, 2.6);
      put(e, 15, -6);
      run(b, 0.2, (x) => (x === f ? { mx: 1 } : {}));
      const start = f.vx / f.hero!.speed;
      run(b, 1.5, (x) => (x === f ? { mx: 1 } : {}));
      const x = f.x;
      run(b, 1);
      const slide = f.x - x;
      put(f, 0, 2.6);
      run(b, 0.1, (q) => (q === f ? { mz: 1 } : {}));
      const turned = f.heading;
      put(f, 0, 2.6);
      b.hurt(f, 5, e, { push: 12, from: { x: -5, z: 2.6 } });
      return { start, slide, turned, pushed: Math.abs(f.vx) };
    };
    const [heavy, quick] = [drive('gamma'), drive('venom')];
    expect(quick.start).toBeGreaterThan(heavy.start * 1.5);
    expect(heavy.slide).toBeGreaterThan(quick.slide);
    expect(quick.turned).toBeGreaterThan(heavy.turned * 2);
    expect(quick.pushed).toBeGreaterThan(heavy.pushed * 1.4);
  });
  it('Webstrike swings on a thread, lets go with speed and can go on', () => {
    const b = setup(['web', 'gamma']);
    const [f, e] = b.fighters as [Fighter, Fighter];
    put(f, -14, 2.6);
    put(e, 15, -6);
    const right = { mx: 1 };
    b.step(DT, new Map([[1, { ...REST, ...right, jump: true }]]));
    run(b, 0.25, () => right);
    let threads = 0;
    let fast = 0;
    let least = 9;
    for (let k = 0; k < 3; k++) {
      b.step(DT, new Map([[1, { ...REST, ...right, jump: true, held: { jump: true } }]]));
      if (f.swing) threads++;
      run(b, 1.6, (x) => (x === f ? { ...right, held: { jump: !!f.swing } } : {}), () => {
        fast = Math.max(fast, Math.hypot(f.vx, f.vy));
        if (f.swing) least = Math.min(least, f.y);
      });
    }
    expect(threads).toBeGreaterThan(1);
    expect(fast).toBeGreaterThan(11);
    expect(least).toBeGreaterThan(0);
    expect(f.x).toBeGreaterThan(-2);
    run(b, 3);
    expect(f.air).toBe(false);
  });
  it('swinging kicks whoever is in the way, and a hit cuts the thread', () => {
    const b = setup(['web', 'titan']);
    const [f, e] = b.fighters as [Fighter, Fighter];
    put(f, -6, 2.6);
    put(e, -0.5, 2.6);
    b.step(DT, new Map([[1, { ...REST, mx: 1, jump: true }]]));
    run(b, 0.2, (x) => (x === f ? { mx: 1 } : {}));
    b.step(DT, new Map([[1, { ...REST, mx: 1, jump: true, held: { jump: true } }]]));
    run(b, 1, (x) => (x === f ? { mx: 1, held: { jump: true } } : {}));
    expect(e.hp).toBeLessThan(e.max);
    f.swing = { x: f.x, y: f.y + 6, z: f.z, long: 6, t: 0, hits: new Set() };
    f.safe = 0;
    b.hurt(f, 5, e, { down: true });
    run(b, DT);
    expect(f.swing).toBeNull();
  });
  it('a slab of the street breaks, slows people down, swallows nobody, and is mended', () => {
    const b = setup(['titan', 'gamma']);
    const [f, g] = b.fighters as [Fighter, Fighter];
    put(f, -3, -1), put(g, -15, 5);
    smash(b, 5, 0, 3, 30, 0.6);
    expect(b.holes).toEqual([]);
    smash(b, 5, 0, 3, 30, 0.6);
    expect(b.holes).toHaveLength(1);
    expect(b.floor(5, 3, 0)?.top).toBe(0);
    put(f, 5, 3);
    run(b, 0.6);
    expect(f.y).toBe(0);
    expect(f.hp).toBe(f.max);
    const far = (x: number, z: number) => {
      put(f, x, z);
      run(b, 0.12, () => ({ mx: 1 }));
      return f.x - x;
    };
    expect(far(4.2, 3)).toBeLessThan(far(4.2, 0) * 0.75);
    run(b, MEND + 0.1);
    expect(b.holes).toEqual([]);
    for (let k = 0; k < 400; k++) smash(b, b.rng() * 40 - 20, 0, b.rng() * 30 - 15, 60, 2);
    expect(b.holes.length).toBeLessThan(6);
  });
  it('a house loses pieces, then storeys, and in the end is a ruin one can still climb', () => {
    const b = setup(['web', 'gamma']);
    const h = b.houses[0]!;
    const sign = b.lights.find((l) => l.kind === 'sign' && l.y === 8)!;
    smash(b, h.x, 2, h.z + h.hz + 0.5, 20);
    expect(h.dents).toHaveLength(1);
    expect(h.top).toBe(8);
    const wear = () => {
      for (let k = 0; k < 12; k++) smash(b, h.x + k - 5, 1, h.z + h.hz + 0.5, 25);
      run(b, 3);
    };
    wear();
    expect(h.top).toBeCloseTo(5.5);
    expect(sign.y).toBeCloseTo(5.5);
    wear();
    wear();
    expect(h.top).toBeCloseTo(RUIN);
    const f = put(b.fighters[1]!, h.x, h.z + h.hz + 2);
    run(b, 1.2, (x) => (x === f ? { mz: -1, jump: !f.air && f.y < 0.5 } : {}));
    expect(f.y).toBeCloseTo(RUIN);
  });
  it('Vanguard blocks from the front, not from behind', () => {
    for (const heading of [Math.PI, 0]) {
      const b = setup(['titan', 'vanguard']);
      put(b.fighters[1]!, 4, 2.6, 0, heading);
      press(b, 'k', 0.4);
      expect(b.fighters[1]!.hp < 110).toBe(heading === 0);
    }
  });
  it('Gammageddon hits harder the angrier he is, without a limit', () => {
    const lost = (rage: number) => {
      const b = setup(['gamma', 'thunder']);
      b.fighters[0]!.rage = rage;
      press(b, 'p');
      return 110 - b.fighters[1]!.hp;
    };
    expect(lost(300)).toBeGreaterThan(lost(0) * 3);
  });
  it('a taxi flies, breaks and drives up again after 15 seconds', () => {
    const b = setup(['gamma', 'titan']);
    const taxi = b.props.find((p) => p.kind === 'taxi' && p.x > 11 && p.y === 0)!;
    put(b.fighters[0]!, taxi.x - 2.3, taxi.z);
    put(b.fighters[1]!, taxi.x - 9, taxi.z);
    press(b, 'kk', 0.35);
    expect(['fly', 'gone']).toContain(taxi.state);
    run(b, 1.5);
    expect(b.fighters[1]!.hp).toBeLessThan(90);
    run(b, 12);
    expect(taxi.state).toBe('gone');
    run(b, 5);
    expect(taxi).toMatchObject({ state: 'stand', y: 0 });
    expect(taxi.x).toBeCloseTo(taxi.home.x, 0);
  });
  it('the hammer fells a water tower', () => {
    const b = setup(['thunder']);
    const tank = b.props.find((p) => p.kind === 'tank')!;
    put(b.fighters[0]!, tank.x + 5, tank.z, tank.y, Math.PI);
    press(b, 'k', 1.5);
    expect(tank.state).toBe('gone');
    expect(b.zones.some((z) => z.kind === 'wet')).toBe(true);
  });
});

describe('electricity', () => {
  it('a drained light gives 12 and stays dark for 25 seconds', () => {
    const b = setup(['titan']);
    const f = b.fighters[0]!;
    const l = b.lights[0]!;
    put(f, l.x, l.z + 1);
    run(b, 1.4);
    expect(f.ult).toBe(0);
    run(b, 0.2);
    expect(f.ult).toBe(12);
    put(f, 0, 2.6);
    run(b, 24.5);
    expect(l.off).toBeGreaterThan(0);
    run(b, 0.6);
    expect(l.off).toBe(0);
  });
  it('under a fifth the city goes dark for 10 seconds, then everything burns', () => {
    const b = setup(['titan']);
    expect(b.lights.length).toBeGreaterThan(20);
    b.lights.slice(4).forEach((l) => (l.off = 20));
    run(b, 0.1);
    expect(b.dark).toBeGreaterThan(9);
    run(b, 10);
    expect(b.dark).toBe(0);
    expect(b.lights.every((l) => !l.off)).toBe(true);
  });
});

describe('everyone against everyone', () => {
  it('most knockouts after three minutes', () => {
    const b = setup(['titan', 'web']);
    b.fighters[1]!.kos = 1;
    b.clock = LONG - 0.05;
    run(b, 0.1);
    expect(b.winner).toBe(b.fighters[1]);
  });
  it('after a draw the next knockout decides', () => {
    const b = setup(['titan', 'web']);
    b.clock = LONG;
    run(b, 0.1);
    expect(b).toMatchObject({ over: false, sudden: true });
    b.fighters[1]!.hp = 1;
    press(b, 'p');
    expect(b.winner).toBe(b.fighters[0]);
  });
  it('whoever is knocked out is back after three seconds', () => {
    const b = setup(['titan', 'web']);
    const e = b.fighters[1]!;
    e.hp = 1;
    press(b, 'p');
    expect(e.state).toBe('ko');
    expect(b.fighters[0]!.kos).toBe(1);
    run(b, 2.6);
    expect(e.state).toBe('ko');
    run(b, 0.6);
    expect(e).toMatchObject({ state: 'free', hp: e.max });
  });
  it.each(Object.keys(EVENTS) as EventKind[])('%s: three seconds of warning, then it ends', (kind) => {
    const b = setup(['titan', 'web'], 'ffa', PLACE_IDS.find((p) => HAPPENS[p].includes(kind))!);
    const same = b.holes.length;
    startEvent(b, kind);
    run(b, 2.9);
    expect(b.event!.warn).toBeGreaterThan(0);
    run(b, 25);
    expect(b.event).toBeNull();
    expect(b.holes.filter((h) => !h.slab)).toHaveLength(same);
    expect(b.blocks.some((x) => x.kind === 'crane' || x.kind === 'cargo')).toBe(false);
    expect(b.blocks.filter((x) => x.kind === 'pier')).toHaveLength(b.place === 'harbour' ? 3 : 0);
  });
  it('in the dark no computer waits at a light', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const b = new Battle({ mode: 'ffa', heroes: people('titan', 'vanguard') }, seeded(seed));
      b.clock = LONG - 3;
      play(b, seed, LONG + 90);
      expect(b.over).toBe(true);
    }
  });
  it.each([2, 4, 8])('%i computers fight to the end', (n) => {
    const b = new Battle({ mode: 'ffa', heroes: people(...HEROES.slice(0, n).map((h) => h.id)) }, seeded(n + 3));
    play(b, 3, LONG + 120);
    expect(b.over).toBe(true);
    for (const f of b.fighters) expect(f.dealt).toBeGreaterThan(40);
  });
});

describe('Magna Carta', () => {
  const pairs = HEROES.flatMap((a, i) => HEROES.slice(i + 1).map((c) => [a.id, c.id] as const));
  it.each(pairs)('%s and %s combine', (x, y) => {
    const b = setup([x, y], 'boss');
    const m = b.fighters[2]!;
    const [a, c] = b.fighters as [Fighter, Fighter];
    const id = combo(a.hero!.kind, c.hero!.kind);
    expect(new Set(COMBOS[id].of)).toEqual(new Set([a.hero!.kind, c.hero!.kind]));
    b.hurt(m, 5, a, { power: a.hero!.kind });
    b.hurt(m, 5, a, { power: a.hero!.kind });
    expect(said(b)).not.toContain(`combo-${id}`);
    b.hurt(m, 5, c, { power: c.hero!.kind });
    expect(said(b)).toContain(`combo-${id}`);
    run(b, 4);
    expect(m.max - m.hp).toBeGreaterThan(40);
  });
  it('the light goes out after three seconds', () => {
    const b = setup(['titan', 'web'], 'boss');
    const m = b.fighters[2]!;
    b.hurt(m, 5, b.fighters[0]!, { power: 'energie' });
    run(b, 3.1);
    expect(m.mark).toBeNull();
  });
  it('holds metal for three seconds at most, and electricity frees it', () => {
    for (const free of [false, true]) {
      const b = setup(['thunder', 'titan', 'web'], 'boss');
      const m = put(b.fighters[3]!, 0, -1);
      b.fighters.slice(0, 3).forEach((f, i) => put(f, i * 2 - 2, 3));
      b.show!.ring = { x: 0, y: 0, z: 0, r: 9, t: 0.05 };
      run(b, 0.1);
      expect(b.fighters.filter((f) => f.lost > 0)).toHaveLength(1);
      if (free) {
        b.hurt(m, 1, b.fighters[2]!, { power: 'fessel' });
        b.hurt(m, 1, b.fighters[1]!, { power: 'energie' });
        expect(b.fighters.every((f) => !f.lost)).toBe(true);
      } else {
        run(b, HOLD + 0.1);
        expect(b.fighters.every((f) => !f.lost)).toBe(true);
      }
    }
  });
  it('three acts, none skipped, and combinations tear off the armour', () => {
    const b = setup(['titan', 'web'], 'boss');
    const m = b.fighters[2]!;
    b.hurt(m, 1e5, b.fighters[0]!);
    expect(m.hp / m.max).toBeCloseTo(0.66);
    run(b, 3.2);
    expect(b.show).toMatchObject({ act: 2, plates: 5 });
    m.hp = m.max * 0.6;
    b.hurt(m, 1, b.fighters[0]!, { power: 'energie' });
    b.hurt(m, 1, b.fighters[1]!, { power: 'fessel' });
    expect(b.show!.plates).toBe(4);
    b.show!.plates = 0;
    b.hurt(m, 1e5, b.fighters[0]!);
    run(b, 3.2);
    expect(b.show!.act).toBe(3);
    expect(b.show!.chunks).toHaveLength(4);
    b.hurt(m, 1e5, b.fighters[0]!);
    run(b, 0.1);
    expect(b.winner).toBe('heroes');
    expect(said(b)).toSatisfy((k: string[]) => k.filter((x) => x === 'act').length === 2);
  });
  it('nobody can stand in her or stay next to her', () => {
    const b = setup(['titan', 'venom'], 'boss');
    const m = b.fighters.find((f) => f.sort === 'villain')!;
    const [f, far] = b.fighters as [Fighter, Fighter];
    put(m, 0, 2.6);
    put(f, 0.3, 2.6);
    put(far, 15, 2.6);
    run(b, DT);
    expect(gap(f, m)).toBeGreaterThan(m.r + f.r - 0.05);
    // Close by, but not touching: it is announced, then it bursts.
    put(f, m.r + 1.4, 2.6);
    let warned = 0;
    run(b, 5, () => ({}), () => {
      if (b.show!.pulse > 0) warned += DT;
    });
    expect(warned).toBeGreaterThan(PULSE.warn - 0.1);
    expect(said(b)).toContain('pulse');
    expect(f.hp).toBeLessThan(f.max - 6);
    expect(far.hp).toBe(far.max);
  });
  it('whoever leans against her gets a shock, but not while her core lies open', () => {
    for (const open of [0, 5]) {
      const b = setup(['titan'], 'boss');
      const [f, m] = [b.fighters[0]!, b.fighters.find((x) => x.sort === 'villain')!];
      put(m, 0, 2.6);
      b.show!.open = open;
      put(f, 2.2, 2.6);
      run(b, 1.4, (x) => (x === f ? { mx: -1 } : {}));
      expect(f.hp < f.max).toBe(!open);
    }
  });
  it.each(['quake', 'drag', 'rain'] as const)('she can also %s, and then has to wait', (more) => {
    const b = setup(['titan', 'venom'], 'boss');
    const m = b.fighters.find((f) => f.sort === 'villain')!;
    const [f] = b.fighters as [Fighter];
    Object.assign(b.show!.wait, { quake: 0, drag: 0, rain: 0 });
    put(m, 0, 2.6);
    put(f, 7, 3);
    run(b, DT, (x) => (x === m ? { more } : {}));
    expect(b.show!.wait[more]).toBe(VILLAINS.magna.extras[more]!.cool);
    expect(m.act?.move).toBe(more);
    let least = 99;
    run(b, 3.5, () => ({}), () => (least = Math.min(least, gap(f, m))));
    expect(f.hp).toBeLessThan(f.max);
    if (more === 'drag') expect(least).toBeLessThan(4);
    if (more === 'quake') expect(said(b)).toContain('pit');
  });
  it('friends help up in three seconds, and she wins if all lie', () => {
    const b = setup(['titan', 'web'], 'boss');
    put(b.fighters[2]!, 15, 2);
    b.fighters[2]!.confuse = 0;
    const [a, c] = b.fighters as [Fighter, Fighter];
    b.knockout(c);
    run(b, 2.8);
    expect(c.state).toBe('ko');
    run(b, 0.4);
    expect(c).toMatchObject({ state: 'free', hp: c.max / 2 });
    b.knockout(a);
    b.knockout(c);
    run(b, 0.1);
    expect(b.winner).toBe('villain');
  });
  it.each([4, 8])('%i computers and her: some minutes, and it ends', (n) => {
    // One battle says little about how often powers meet; three say more.
    const combos = [5, 6, 7].map((seed) => {
      const b = new Battle({ mode: 'boss', heroes: people(...HEROES.slice(0, n).map((h) => h.id)) }, seeded(n + seed));
      let stolen = 0;
      play(b, seed, 900, () => (stolen = Math.max(stolen, ...b.fighters.map((f) => f.lost))));
      expect(b.over).toBe(true);
      expect(b.clock).toBeGreaterThan(60);
      expect(stolen).toBeLessThanOrEqual(HOLD);
      return b.log.filter((s) => s.kind === 'combo').length;
    });
    expect(combos.reduce((a, c) => a + c) / 3).toBeGreaterThan(8);
  }, 20_000);
  it('two ultimates become one', () => {
    const b = setup(['titan', 'web'], 'boss');
    b.fighters.forEach((f) => (f.ult = f.team ? 0 : 100));
    b.step(DT, new Map([[1, { ...REST, ult: true }]]));
    run(b, 1);
    b.step(DT, new Map([[2, { ...REST, ult: true }]]));
    expect(said(b)).toContain('team');
  });
});

it('nonsense from a phone is no stick', () => {
  for (const d of [null, 5, {}, { x: 'a', z: 1 }, { x: NaN, z: 0 }, { x: Infinity, z: 0 }]) expect(cleanStick(d)).toBeNull();
  expect(cleanStick({ x: 30, z: 40 })).toEqual([0.6, 0.8]);
});

it.each([2, 5, 8])('at the end all %i of them get a prize of their own that is true', (n) => {
  const b = new Battle({ mode: 'ffa', heroes: people(...HEROES.slice(0, n).map((h) => h.id)) }, seeded(n));
  play(b, n, 120);
  const list = ranking(b);
  const got = awards(list);
  const titles = list.map((f) => got.get(f)!.title);
  const real = titles.filter((t) => t !== 'Dabei sein ist alles');
  expect(new Set(real).size).toBe(real.length);
  expect(real.length).toBeGreaterThanOrEqual(Math.min(n, 6));
  for (const f of list) if (got.get(f)!.title === 'Stromdieb') expect(got.get(f)!.text).toContain(String(f.stat.lights));
});

describe('the harbour', () => {
  const harbour = (ids: HeroId[], mode: 'ffa' | 'boss' = 'ffa') => {
    const b = setup(ids, mode, 'harbour');
    const m = b.fighters.find((f) => f.sort === 'villain')!;
    if (m) Object.assign(b.show!.wait, { grab: 0, arms: 0, flood: 0 });
    return { b, f: b.fighters[0]!, g: b.fighters[1]!, m };
  };
  /** The captain does something, nobody else does. */
  const evil = (b: Battle, more: Partial<Input>) => b.step(DT, new Map([[-99, { ...REST, ...more }]]));

  it('piers carry people, water does not: that costs 15', () => {
    const { b, f } = harbour(['titan']);
    put(f, 12, -11);
    run(b, 1);
    expect(f).toMatchObject({ y: 0, hp: f.max });
    put(f, 15.2, -11);
    run(b, 1);
    expect(f.hp).toBe(f.max - 15);
    expect(f.y).toBeGreaterThan(2);
    expect(said(b)).toContain('plunge');
  });
  it('a pier that breaks drops whoever stands on it, and is mended', () => {
    const { b, f } = harbour(['titan']);
    put(f, 12, -11);
    startEvent(b, 'pier');
    run(b, 4.5);
    expect(f.hp).toBeLessThan(f.max);
    expect(b.blocks.filter((k) => k.kind === 'pier')).toHaveLength(2);
    run(b, 17);
    expect(b.blocks.filter((k) => k.kind === 'pier')).toHaveLength(3);
  });
  it('a wave sweeps the quay; who jumps in time or stands higher stays dry', () => {
    const { b, f, g } = harbour(['titan', 'vanguard']);
    put(f, 0, 2), put(g, 0, 5);
    startEvent(b, 'wave');
    b.event!.dir = 1;
    run(b, 7, (x) => ({ jump: x === g && b.surges.some((s) => g.x - s.x < 1.6 && g.x > s.x) }));
    expect(f.hp).toBeLessThan(f.max);
    expect(f.falls).toBe(0);
    expect(g.hp).toBe(g.max);
  });
  it('the container knocks people over, but carries them on top', () => {
    const { b, f, g } = harbour(['titan', 'vanguard']);
    put(f, 0, 2);
    startEvent(b, 'cargo');
    run(b, 3.05);
    const c = b.event!.block!;
    put(g, c.x, c.z, c.top);
    g.on = c;
    const from = g.x;
    run(b, 4);
    expect(f.hp).toBeLessThan(f.max);
    expect(g.hp).toBe(g.max);
    expect(Math.abs(g.x - from)).toBeGreaterThan(8);
  });
  it('in high water everybody is slower, and wet', () => {
    const { b, f } = harbour(['titan']);
    const way = () => {
      put(f, -8, 4);
      run(b, 2, () => ({ mx: 1 }));
      return f.x + 8;
    };
    const dry = way();
    b.flood = 9;
    run(b, 2);
    expect(way()).toBeLessThan(dry * 0.85);
    expect(f.wet).toBeGreaterThan(0);
  });
  it('the captain wades through what others drown in, and breaks the piers', () => {
    const { b, m } = harbour(['titan'], 'boss');
    put(m, 15.2, -11);
    run(b, 1);
    expect(m.y).toBeLessThan(-1);
    expect(m.hp).toBe(m.max);
    put(m, 13, -11, m.y);
    run(b, 0.2);
    expect(said(b)).toContain('pier');
  });
  it('he grabs somebody, squeezes and throws; blows of the others free them', () => {
    for (const help of [false, true]) {
      const { b, f, g, m } = harbour(['titan', 'gamma'], 'boss');
      put(m, 0, 0), put(f, 4, 0), put(g, -3, 5);
      m.heading = 0;
      evil(b, { more: 'grab' });
      run(b, 0.9);
      expect(b.show!.held?.f).toBe(f);
      expect(f.y).toBeGreaterThan(1.5);
      if (help) b.hurt(m, 60, g);
      expect(b.show!.held === null).toBe(help);
      run(b, 3.2);
      expect(b.show!.held).toBeNull();
      // Down again beside him, a bump at most.
      if (help) expect(f.hp).toBeGreaterThan(f.max - 6);
      else expect(f.hp).toBeLessThan(f.max - 8);
    }
  });
  it('whoever is held can wriggle free', () => {
    const { b, f, m } = harbour(['titan', 'gamma'], 'boss');
    put(m, 0, 0), put(f, 4, 0);
    m.heading = 0;
    evil(b, { more: 'grab' });
    run(b, 0.8);
    expect(b.show!.held).not.toBeNull();
    let n = 0;
    run(b, 2.4, (x) => ({ punch: x === f && n++ % 9 === 0 }));
    expect(b.show!.held).toBeNull();
  });
  it('arms come out of the ground a second after they are announced', () => {
    const { b, f, g, m } = harbour(['titan', 'vanguard'], 'boss');
    put(m, -8, 0), put(f, 6, 4), put(g, 9, 4);
    evil(b, { more: 'arms' });
    expect(b.zones.filter((z) => z.kind === 'arm').length).toBeGreaterThan(2);
    run(b, 1.8, (x) => (x === g ? { mx: 1 } : {}));
    expect(f.hp).toBeLessThan(f.max);
    expect(g.hp).toBe(g.max);
  });
  it('his flood brings a wave, his maelstrom pulls everybody in and spits them out', () => {
    const { b, f, m } = harbour(['titan'], 'boss');
    put(m, -8, 2), put(f, 6, 2);
    evil(b, { more: 'flood' });
    run(b, 1);
    expect(b.tide).toBeGreaterThan(0);
    expect(b.surges).toHaveLength(1);
    b.surges = [];
    m.ult = 100;
    m.act = null;
    put(f, 0, 2);
    evil(b, { ult: true });
    run(b, 2.5);
    expect(gap(f, m)).toBeLessThan(6);
    run(b, 2);
    expect(said(b)).toContain('geyser');
    expect(f.hp).toBeLessThan(f.max);
  });
  it('electricity hurts him more in the water', () => {
    const { b, f, m } = harbour(['titan'], 'boss');
    const blow = () => {
      const before = m.hp;
      m.mark = null;
      b.hurt(m, 20, f, { power: 'energie' });
      return before - m.hp;
    };
    const dry = blow();
    m.wet = 1;
    expect(blow()).toBeCloseTo(dry * 1.6);
  });
  it('three acts: ashore, a giant in shells, the flood', () => {
    const { b, f, m } = harbour(['titan'], 'boss');
    f.max = f.hp = 9999;
    b.hurt(m, 1e6, f);
    run(b, 3.3);
    expect(b.show).toMatchObject({ act: 2, plates: 5 });
    expect(m.h).toBeGreaterThan(8);
    b.hurt(m, 1e6, f);
    run(b, 0.5);
    expect(b.show!.act).toBe(3);
    expect(b.blocks.filter((k) => k.kind === 'raft')).toHaveLength(4);
    expect(b.flood).toBeGreaterThan(8);
    run(b, 3.3);
    b.hurt(m, 1e6, f);
    b.step(DT, new Map());
    expect(b.winner).toBe('heroes');
  });
  it.each(['ffa', 'boss'] as const)('computers play %s to the end', (mode) => {
    for (const seed of [2, 5]) {
      const b = new Battle({ mode, place: 'harbour', heroes: people('titan', 'gamma', 'web', 'hex') }, seeded(seed));
      play(b, seed);
      expect(b.over).toBe(true);
      // Nobody spends the evening falling into the water.
      if (mode === 'ffa') expect(said(b).filter((k) => k === 'plunge').length).toBeLessThan(45);
    }
  });
});

describe('the haunted fair', () => {
  const fair = (ids: HeroId[], mode: 'ffa' | 'boss' = 'ffa') => {
    const b = setup(ids, mode, 'fair');
    const m = b.fighters.find((f) => f.sort === 'villain')!;
    if (m) Object.assign(b.show!.wait, { spin: 0, trick: 0, cars: 0 });
    return { b, f: b.fighters[0]!, g: b.fighters[1]!, m };
  };
  /** Don Jackpot does something, nobody else does. */
  const evil = (b: Battle, more: Partial<Input>) => b.step(DT, new Map([[-99, { ...REST, ...more }]]));

  it('the carousel carries people round, and only throws them off when it goes mad', () => {
    const { b, f } = fair(['titan']);
    put(f, DISC.x + 3, DISC.z);
    run(b, 2);
    expect(f.z).toBeGreaterThan(DISC.z + 1);
    expect(gap(f, DISC)).toBeCloseTo(3, 0);
    expect(f.hp).toBe(f.max);
    startEvent(b, 'carousel');
    run(b, 5.5);
    expect(said(b)).toContain('flung');
    expect(f.hp).toBeLessThan(f.max);
    expect(gap(f, DISC)).toBeGreaterThan(DISC.r);
  });
  it('the coaster comes three times; beside the rails and on the roofs nobody is hit', () => {
    const { b, f, g } = fair(['titan', 'vanguard']);
    put(f, 0, RAIL.z), put(g, 0, RAIL.z - 3.4);
    startEvent(b, 'coaster');
    run(b, 3 + RIDE + 1);
    expect(f.hp).toBeLessThan(f.max);
    expect(g.hp).toBe(g.max);
    expect(said(b).filter((k) => k === 'coaster')).toHaveLength(3);
    expect(b.event).toBeNull();
  });
  it('the big wheel rolls through and comes back', () => {
    const { b, f, g } = fair(['titan', 'vanguard']);
    put(f, 0, WHEEL.z), put(g, 0, WHEEL.z + 7);
    startEvent(b, 'wheel');
    run(b, 3 + ROLL + 1);
    expect(f.hp).toBeLessThan(f.max);
    expect(g.hp).toBe(g.max);
    expect(said(b).filter((k) => k === 'rebound')).toHaveLength(1);
    expect(b.event).toBeNull();
  });
  it('ghosts follow people and muddle them', () => {
    const { b, f } = fair(['titan']);
    put(f, -8, 3);
    startEvent(b, 'ghosts');
    run(b, 9);
    expect(said(b)).toContain('spook');
    expect(f.hp).toBeLessThan(f.max);
  });
  it('his wheel decides what comes; whoever plays him can stop it, but not at once', () => {
    const { b, m } = fair(['titan'], 'boss');
    evil(b, { more: 'spin' });
    expect(b.show!.reel).not.toBeNull();
    evil(b, { more: 'spin' });
    expect(b.show!.reel!.stop).toBeNull();
    run(b, REEL.least);
    const next = FIELDS[Math.floor(b.show!.reel!.a + 1.5) % 6]!;
    evil(b, { more: 'spin' });
    expect(b.show!.reel!.stop).not.toBeNull();
    run(b, REEL.out + 0.05);
    expect(b.show!.reel!.field).toBe(next);
    run(b, REEL.look + 0.1);
    expect(b.show!.reel).toBeNull();
    expect(said(b)).toContain(next === 'blank' ? 'blank' : `pay-${next}`);
    expect(m.act).toBeNull();
  });
  it('without anybody pressing it stops by itself', () => {
    const { b } = fair(['titan'], 'boss');
    evil(b, { more: 'spin' });
    run(b, REEL.most + REEL.out + REEL.look + 0.3);
    expect(b.show!.reel).toBeNull();
    expect(said(b)).toContain('field');
  });
  it('hard blows tip the wheel to the blank: he sees stars, and everything hurts more', () => {
    const { b, f, m } = fair(['vanguard'], 'boss');
    const blow = () => {
      const before = m.hp;
      m.mark = null;
      b.hurt(m, 10, f);
      return before - m.hp;
    };
    const usual = blow();
    evil(b, { more: 'spin' });
    b.hurt(m, tips(1) + 1, f);
    run(b, REEL.out + REEL.look + 0.1);
    expect(said(b)).toContain('tilt');
    expect(said(b)).toContain('blank');
    expect(m.state).toBe('stun');
    expect(blow()).toBeCloseTo(usual * 1.4);
  });
  it.each(FIELDS.filter((x) => x !== 'blank'))('%s hurts whoever stays where they are', (what) => {
    const { b, f, m } = fair(['gamma'], 'boss');
    put(m, -6, 1), put(f, 1, 1);
    m.act = null;
    pay(b, m, b.show!, what);
    run(b, 3.5);
    expect(f.hp).toBeLessThan(f.max);
  });
  it('his trick puts him behind somebody and leaves a bomb', () => {
    const { b, f, m } = fair(['titan'], 'boss');
    put(m, -9, 1), put(f, 8, 1);
    evil(b, { more: 'trick' });
    run(b, 0.7);
    expect(gap(m, f)).toBeLessThan(6);
    expect(b.zones.filter((z) => z.kind === 'bomb' && Math.abs(z.x + 9) < 1)).toHaveLength(1);
  });
  it('bumper cars hunt people, and can be jumped over', () => {
    const hit = [false, true].map((jumps) => {
      const { b, f, m } = fair(['titan'], 'boss');
      put(m, -7, 1), put(f, 1, 1);
      m.heading = 0;
      evil(b, { more: 'cars' });
      run(b, 1.6, (x) => ({ jump: jumps && x === f && !f.air && b.shots.some((s) => s.kind === 'bumper' && gap(s, f) < 3.4) }));
      return f.max - f.hp;
    });
    expect(hit[0]).toBeGreaterThan(0);
    expect(hit[1]).toBeLessThan(hit[0]!);
  });
  it('three acts: the showman, the one-armed bandit, double or nothing', () => {
    const { b, f, m } = fair(['titan'], 'boss');
    f.max = f.hp = 9999;
    b.hurt(m, 1e6, f);
    run(b, 3.3);
    expect(b.show).toMatchObject({ act: 2, plates: 5 });
    expect(m.h).toBeGreaterThan(8);
    b.hurt(m, 1e6, f);
    run(b, 0.5);
    expect(b.show!.act).toBe(3);
    expect(b.blocks.filter((k) => k.kind === 'gondola')).toHaveLength(4);
    run(b, 3.3);
    b.hurt(m, 1e6, f);
    b.step(DT, new Map());
    expect(b.winner).toBe('heroes');
  });
  it.each(['ffa', 'boss'] as const)('computers play %s to the end', (mode) => {
    for (const seed of [2, 5]) {
      const b = new Battle({ mode, place: 'fair', heroes: people('titan', 'gamma', 'web', 'hex') }, seeded(seed));
      play(b, seed);
      expect(b.over).toBe(true);
    }
  });
});
