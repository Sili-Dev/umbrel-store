import { describe, expect, it } from 'vitest';
import { ARENAS } from '../client/games/wrestle/arenas.ts';
import { brain } from '../client/games/wrestle/bots.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { cleanStick, Fight, REST, type Fighter, type Input, type ItemKind, type Who } from '../client/games/wrestle/sim.ts';
import { Match, WINS } from '../client/games/wrestle/match.ts';

const DT = 1 / 60;
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const arena = (id: string) => ARENAS.find((a) => a.id === id)!;
const char = (id: string) => CHARS.findIndex((c) => c.id === id);
const people = (...chars: string[]): Who[] => chars.map((c, i) => ({ id: i + 1, name: `P${i}`, color: i, human: true, char: char(c) }));

/** A fight on a big empty roof, items off, two metres of nothing between nobody. */
function setup(chars = ['kalle', 'kalle'], map = 'dach') {
  const f = new Fight(arena(map), people(...chars), seeded());
  f.countdown = 0;
  f.nextItem = 1e9;
  for (const p of f.fighters) p.safe = 0;
  if (map === 'dach') { f.ropes = undefined; f.blocks = f.blocks.filter((b) => b.look === 'roof'); f.blocks[0]!.hx = f.blocks[0]!.hz = 30; }
  f.fighters.forEach((p, i) => put(p, i * 1.2, 0));
  return f;
}
function put(p: Fighter, x: number, z: number, heading = 0, y = 0) {
  Object.assign(p, { x, y, z, heading, vx: 0, vy: 0, vz: 0 });
}
function run(f: Fight, seconds: number, input: (p: Fighter, i: number) => Partial<Input> = () => ({}), each?: () => void) {
  for (let t = 0; t < seconds; t += DT) {
    f.step(DT, f.fighters.map((p, i) => ({ ...REST, ...input(p, i) })));
    each?.();
  }
}
/** The first fighter presses buttons one after the other. */
function press(f: Fight, keys: string, gap = 0.2) {
  for (const k of keys) {
    f.step(DT, f.fighters.map((_, i) => ({ ...REST, ...(i === 0 && { punch: k === 'p', grab: k === 'g', jump: k === 'j', special: k === 'x' }) })));
    run(f, gap);
  }
}
const names = (f: Fight) => f.log.map((e) => e.text).filter(Boolean);

describe('moving', () => {
  it('goes where the stick points, and stops', () => {
    const f = setup();
    const a = f.fighters[0]!;
    put(f.fighters[1]!, 20, 20);
    run(f, 1, (_, i) => (i ? {} : { mz: 1 }));
    expect(a.z).toBeGreaterThan(4);
    expect(Math.abs(a.x)).toBeLessThan(0.3);
    expect(Math.sin(a.heading)).toBeGreaterThan(0.95);
    run(f, 0.6);
    expect(Math.hypot(a.vx, a.vz)).toBeLessThan(0.3);
  });
  it('fast ones are faster than heavy ones', () => {
    const f = setup(['fiete', 'bertha']);
    put(f.fighters[1]!, 0, 10);
    run(f, 1, () => ({ mx: 1 }));
    expect(f.fighters[0]!.x).toBeGreaterThan(f.fighters[1]!.x * 1.25);
  });
  it('jumps and lands', () => {
    const f = setup();
    let top = 0;
    press(f, 'j', 0);
    run(f, 1, undefined, () => (top = Math.max(top, f.fighters[0]!.y)));
    expect(top).toBeGreaterThan(1.2);
    expect(f.fighters[0]!.y).toBe(0);
  });
  it('bodies do not overlap', () => {
    const f = setup();
    put(f.fighters[1]!, 0.1, 0);
    run(f, 0.3);
    expect(Math.hypot(f.fighters[0]!.x - f.fighters[1]!.x, f.fighters[0]!.z - f.fighters[1]!.z)).toBeGreaterThan(0.7);
  });
});

describe('fighting', () => {
  it('a punch only hits what is in front', () => {
    const f = setup();
    put(f.fighters[1]!, -1.2, 0);
    press(f, 'p');
    expect(f.fighters[1]!.daze).toBe(0);
    put(f.fighters[1]!, 1.2, 0);
    press(f, 'p');
    expect(f.fighters[1]!.daze).toBeGreaterThan(5);
  });
  for (const [keys, name] of [['ppp', 'Kinnhaken'], ['ppg', 'Suplex'], ['ppj', 'Salto-Kick']] as const)
    it(`${keys} is a ${name}`, () => {
      const f = setup();
      press(f, keys);
      expect(names(f)).toContain(name);
      const b = f.fighters[1]!;
      expect(b.daze).toBeGreaterThan(18);
      run(f, 0.4);
      if (name === 'Suplex') expect(b.x).toBeLessThan(f.fighters[0]!.x);
      else expect(b.x).toBeGreaterThan(1.7);
    });
  it('three punches into the air are no combo', () => {
    const f = setup();
    put(f.fighters[1]!, 20, 0);
    press(f, 'ppp');
    expect(names(f)).not.toContain('Kinnhaken');
  });
  it('jump then punch slams everyone at the landing', () => {
    const f = setup(['kalle', 'kalle', 'kalle']);
    put(f.fighters[1]!, 1.5, 0); put(f.fighters[2]!, -1.5, 0);
    press(f, 'jp', 0.25);
    run(f, 0.6);
    expect(names(f)).toContain('Ellbogen-Bombe');
    expect(f.fighters[1]!.daze).toBeGreaterThan(10);
    expect(f.fighters[2]!.daze).toBeGreaterThan(10);
  });
  it('jump then grab tackles', () => {
    const f = setup();
    put(f.fighters[1]!, 3, 0);
    press(f, 'jg', 0.15);
    run(f, 0.5);
    expect(names(f)).toContain('Flugangriff');
    expect(f.fighters[1]!.daze).toBeGreaterThan(6);
  });
  it('grabs, headbutts and throws where you look', () => {
    const f = setup();
    const [a, b] = f.fighters as [Fighter, Fighter];
    press(f, 'g');
    expect(a.holding).toBe(b);
    expect(b.state).toBe('held');
    press(f, 'p', 0.35);
    expect(names(f)).toContain('Kopfnuss');
    a.heading = Math.PI / 2;
    press(f, 'g', 0.5);
    expect(a.holding).toBeNull();
    expect(b.z).toBeGreaterThan(2);
  });
  it('rams a held one into the ground', () => {
    const f = setup();
    press(f, 'gj');
    run(f, 1);
    expect(names(f)).toContain('Rammbock');
    expect(f.fighters[1]!.daze).toBeGreaterThan(35);
  });
  it('who wriggles gets free sooner', () => {
    const time = (wriggle: boolean) => {
      const f = setup();
      press(f, 'g');
      let t = 0;
      while (f.fighters[1]!.state === 'held' && t < 9) { run(f, DT, (_, i) => (i && wriggle && Math.round(t * 60) % 8 === 0 ? { punch: true } : {})); t += DT; }
      return t;
    };
    expect(time(true)).toBeLessThan(time(false) * 0.7);
    expect(time(false)).toBeLessThan(5);
  });
  it('a full daze is a knockout that ends', () => {
    const f = setup();
    const b = f.fighters[1]!;
    b.daze = 96;
    press(f, 'p');
    expect(b.state).toBe('ko');
    run(f, 5);
    expect(b.state).toBe('free');
    expect(b.daze).toBeLessThan(60);
  });
  it('the dazed fly further, the heavy less far', () => {
    const fly = (daze: number, who = 'kalle') => {
      const f = setup(['kalle', who]);
      f.fighters[1]!.daze = daze;
      press(f, 'ppp'); run(f, 0.6);
      return f.fighters[1]!.x;
    };
    expect(fly(60)).toBeGreaterThan(fly(0) * 1.15);
    expect(fly(0, 'bertha')).toBeLessThan(fly(0, 'fiete'));
  });
});

describe('falling', () => {
  it('out is out, and the last one wins', () => {
    const f = setup(['kalle', 'kalle', 'kalle']);
    put(f.fighters[1]!, 60, 0, 0, -3); put(f.fighters[2]!, 10, 10);
    run(f, 1.5);
    expect(f.fighters[1]!.state).toBe('out');
    expect(f.over).toBe(false);
    put(f.fighters[2]!, 60, 0, 0, -3);
    run(f, 1.5);
    expect(f.over).toBe(true);
    expect(f.winner).toBe(f.fighters[0]);
  });
  it('catches the edge, and climbs up', () => {
    const f = setup();
    const a = f.fighters[0]!;
    put(a, 29.5, 0); put(f.fighters[1]!, -20, 0);
    run(f, 0.9, (_, i) => (i ? {} : { mx: 1 }));
    expect(a.state).toBe('ledge');
    press(f, 'j', 0);
    run(f, 1.2, (_, i) => (i ? {} : { mx: -1 }));
    expect(a.state).toBe('free');
    expect(a.y).toBe(0);
  });
  it('nobody hangs there for ever', () => {
    const f = setup();
    put(f.fighters[0]!, 29.5, 0); put(f.fighters[1]!, -20, 0);
    run(f, 8, (_, i) => (i ? {} : { mx: f.fighters[0]!.state === 'free' ? 1 : 0 }));
    expect(f.fighters[0]!.state).toBe('out');
  });
  it('credits the one who did it', () => {
    const f = setup();
    put(f.fighters[0]!, 28, 0); put(f.fighters[1]!, 29.2, 0);
    f.fighters[1]!.daze = 70;
    press(f, 'ppp'); run(f, 3);
    expect(f.fighters[1]!.state).toBe('out');
    expect(f.fighters[0]!.kos).toBe(1);
  });
});

describe('specials', () => {
  const special = (id: string, x: number, then = 0.6) => {
    const f = setup([id, 'kalle']);
    put(f.fighters[1]!, x, 0);
    press(f, 'x', then);
    return f;
  };
  it('frog: the tongue pulls them close', () => {
    const f = special('kalle', 5.5, 0.9);
    expect(f.fighters[1]!.x).toBeLessThan(2.5);
    expect(f.fighters[1]!.daze).toBeGreaterThan(5);
  });
  it('frog: the tongue fetches items too', () => {
    const f = setup(['kalle', 'paul']);
    put(f.fighters[1]!, -20, 0);
    f.drop('chair', 5, 0, 0.1);
    press(f, 'x', 0.5);
    expect(f.fighters[0]!.item?.kind).toBe('chair');
  });
  it('rhino: storms ahead and sends them flying', () => {
    const f = special('bertha', 5, 1.5);
    expect(f.fighters[0]!.x).toBeGreaterThan(5);
    expect(f.fighters[1]!.daze).toBeGreaterThan(12);
    expect(f.fighters[1]!.x).toBeGreaterThan(6.5);
  });
  it('fox: gets behind them and steals the item', () => {
    const f = setup(['fiete', 'paul']);
    const [a, b] = f.fighters as [Fighter, Fighter];
    put(b, 5, 0);
    b.heading = Math.PI;
    b.item = { kind: 'chair', uses: 3 };
    press(f, 'x', 0.15);
    expect(a.x).toBeGreaterThan(5);
    expect(a.item?.kind).toBe('chair');
    expect(b.item).toBeNull();
    expect(b.vx).toBeLessThan(0);
  });
  it('shark: cannot be hit below, then bites from below', () => {
    const f = setup(['haihold', 'paul']);
    const [a, b] = f.fighters as [Fighter, Fighter];
    put(b, 1.5, 0, Math.PI);
    press(f, 'x', 0.4);
    f.sweep((p) => p === a, 30, 1, 0, 5, 5);
    expect(a.daze).toBe(0);
    run(f, 1.2);
    expect(b.daze).toBeGreaterThan(14);
  });
  it('elephant: the water pushes them away', () => {
    const f = special('moni', 3, 1.4);
    expect(f.fighters[1]!.x).toBeGreaterThan(5);
  });
  it('penguin: slides through and trips them', () => {
    const f = setup(['inge', 'paul']);
    put(f.fighters[1]!, 4, 0);
    let down = false;
    press(f, 'x', 0.1);
    run(f, 0.8, undefined, () => (down ||= f.fighters[1]!.state === 'down'));
    expect(down).toBe(true);
    expect(f.fighters[0]!.x).toBeGreaterThan(5);
  });
  it('skunk: the cloud turns the stick around', () => {
    const f = special('paul', 0.9, 0.1);
    const b = f.fighters[1]!;
    put(b, f.clouds[0]!.x, f.clouds[0]!.z);
    const x = b.x;
    run(f, 0.5, (_, i) => (i ? { mx: 1 } : {}));
    expect(b.x).toBeLessThan(x);
  });
  it('chicken: fluttering saves from a fall', () => {
    const f = setup(['harry', 'kalle']);
    const a = f.fighters[0]!;
    put(a, 32, 0, Math.PI, -2); put(f.fighters[1]!, -20, 0);
    press(f, 'x', 0);
    run(f, 1.5, (_, i) => (i ? {} : { mx: -1 }));
    expect(a.state).toBe('free');
    expect(a.y).toBe(0);
  });
  it('needs a rest in between', () => {
    const f = special('kalle', 4.6, 1);
    const was = f.fighters[1]!.daze;
    put(f.fighters[1]!, 4.6, 0); put(f.fighters[0]!, 0, 0);
    press(f, 'x', 0.3);
    expect(f.fighters[1]!.daze).toBeLessThanOrEqual(was);
  });
});

describe('items', () => {
  const give = (kind: ItemKind, chars?: string[]) => {
    const f = setup(chars);
    f.drop(kind, 0, 0, 0.1);
    put(f.fighters[1]!, 2, 0);
    run(f, 0.2);
    return f;
  };
  it('are picked up by walking over them', () => expect(give('chair').fighters[0]!.item?.kind).toBe('chair'));
  it('the chair hits harder than a fist and breaks', () => {
    const f = give('chair');
    press(f, 'p', 0.5);
    expect(f.fighters[1]!.daze).toBeGreaterThan(25);
    for (let i = 0; i < 2; i++) { run(f, 1); put(f.fighters[1]!, f.fighters[0]!.x + 2, 0); press(f, 'p', 0.6); }
    expect(f.fighters[0]!.item).toBeNull();
  });
  it('the chicken reaches further than a fist', () => {
    const f = give('chicken');
    press(f, 'p');
    expect(f.fighters[1]!.daze).toBeGreaterThan(8);
  });
  it('the bomb is thrown and goes off', () => {
    const f = give('bomb');
    put(f.fighters[1]!, 7, 0);
    press(f, 'p', 0.1);
    expect(f.fighters[0]!.item).toBeNull();
    run(f, 2.5);
    expect(f.fighters[1]!.daze).toBeGreaterThan(20);
    expect(f.items).toHaveLength(0);
  });
  it('the banana makes slip', () => {
    const f = give('banana');
    put(f.fighters[1]!, 20, 20);
    press(f, 'p', 1);
    const peel = f.items[0]!;
    put(f.fighters[1]!, peel.x - 1.5, peel.z);
    let slipped = false;
    run(f, 0.6, (_, i) => (i ? { mx: 1 } : {}), () => (slipped ||= f.fighters[1]!.state === 'down'));
    expect(slipped).toBe(true);
  });
  it('the sausage heals, the soda makes big for a while', () => {
    const f = setup();
    f.fighters[0]!.daze = 80;
    f.drop('sausage', 0, 0, 0.1); run(f, 0.2);
    expect(f.fighters[0]!.daze).toBe(0);
    f.drop('soda', f.fighters[0]!.x, f.fighters[0]!.z, 0.1); run(f, 0.2);
    expect(f.fighters[0]!.giant).toBeGreaterThan(4);
    run(f, 8);
    expect(f.fighters[0]!.giant).toBe(0);
  });
  it('fall from the sky by themselves', () => {
    const f = setup(['kalle', 'kalle'], 'karussell');
    f.nextItem = 0.5;
    run(f, 1);
    expect(f.items.length).toBe(1);
  });
});

describe('maps', () => {
  for (const a of ARENAS)
    it(`${a.name}: everyone starts on the floor and apart`, () => {
      for (let n = 2; n <= 8; n++) {
        const f = new Fight(a, people(...Array(n).fill('kalle')), seeded());
        f.countdown = 0; f.nextItem = 1e9;
        run(f, 0.5);
        expect(f.fighters.every((p) => p.state === 'free' && p.y >= 0), `${n}`).toBe(true);
        for (const p of f.fighters) for (const q of f.fighters) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1);
      }
    });
  it('ropes bounce, but one can jump out', () => {
    const f = new Fight(arena('dach'), people('kalle', 'kalle'), seeded());
    f.countdown = 0; f.nextItem = 1e9;
    const a = f.fighters[0]!;
    put(a, 5, 0, 0, 0.9); put(f.fighters[1]!, -5, 0, 0, 0.9);
    let most = 0;
    run(f, 1, (_, i) => (i ? {} : { mx: 1 }), () => (most = Math.max(most, a.x)));
    expect(most).toBeLessThan(7.3);
    put(a, 6, 0, 0, 0.9);
    press(f, 'j', 0);
    run(f, 0.8, (_, i) => (i ? {} : { mx: 1 }));
    expect(a.x).toBeGreaterThan(7.3);
  });
  it('belts carry, the ice slides, the ice breaks', () => {
    const w = new Fight(arena('wurst'), people('kalle', 'kalle'), seeded());
    w.countdown = 0; w.nextItem = 1e9;
    put(w.fighters[0]!, 7, 4);
    run(w, 1);
    expect(w.fighters[0]!.x).toBeGreaterThan(8.5);
    const e = new Fight(arena('eis'), people('kalle', 'kalle'), seeded());
    e.countdown = 0; e.nextItem = 1e9;
    put(e.fighters[0]!, -4, 0); e.fighters[0]!.vx = 6;
    run(e, 0.6);
    expect(e.fighters[0]!.vx).toBeGreaterThan(2);
    for (let i = 0; i < 60; i++) { put(e.fighters[0]!, 0, 0); put(e.fighters[1]!, 1.5, 0); run(e, 1); }
    expect(e.blocks.filter((b) => b.gone).length).toBeGreaterThan(5);
  });
  it('the bar of the carousel hits those who stand, not those who jump', () => {
    const f = new Fight(arena('karussell'), people('kalle', 'kalle'), seeded());
    f.countdown = 0; f.nextItem = 1e9;
    let hit = false;
    run(f, 8, undefined, () => (hit ||= f.fighters.some((p) => p.daze > 0)));
    expect(hit).toBe(true);
  });
});

describe('bots', () => {
  for (const a of ARENAS)
    it(`${a.name}: eight bots finish a round, and do not just walk off`, () => {
      let clumsy = 0;
      let outs = 0;
      for (const seed of [3, 11]) {
        const rng = seeded(seed);
        const f = new Fight(a, people(...CHARS.map((c) => c.id)), rng);
        const minds = f.fighters.map(() => brain(rng));
        let t = 0;
        while (!f.over && t < 200) {
          f.step(DT, f.fighters.map((p, i) => minds[i]!(f, p, DT)));
          t += DT;
          for (const p of f.fighters) for (const v of [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.heading, p.daze]) if (!Number.isFinite(v)) throw new Error('not a number');
        }
        expect(f.over).toBe(true);
        expect(t).toBeLessThan(160);
        expect(t).toBeGreaterThan(12);
        if (process.env.STATS) console.log(a.id, seed, t.toFixed(0), f.fighters.map((p) => `${p.char.id} ${p.outAt?.toFixed(0) ?? 'wins'}${p.outAt && !p.by ? '!' : ''}`).join(' '));
        outs += f.fighters.filter((p) => p.outAt).length;
        clumsy += f.fighters.filter((p) => p.outAt && !p.by).length;
      }
      expect(clumsy / outs).toBeLessThan(0.4);
    });
});

describe('match', () => {
  it('ends with three wins', () => {
    const m = new Match([1, 2, -1]);
    for (let i = 1; i <= WINS; i++) { expect(m.done).toBe(false); m.round(1, new Map([[2, 1]])); }
    expect(m.done).toBe(true);
    expect(m.table()[0]).toMatchObject({ id: 1, wins: 3 });
    expect(m.table()[1]!.id).toBe(2);
  });
  it('ends after seven rounds at the latest, also with draws', () => {
    const m = new Match([1, 2]);
    for (let i = 0; i < 7; i++) m.round(null, new Map());
    expect(m.done).toBe(true);
  });
});

it('cleans what phones send', () => {
  expect(cleanStick({ x: 3, z: 4 })).toEqual([0.6, 0.8]);
  expect(cleanStick({ x: 0.5, z: 0 })).toEqual([0.5, 0]);
  for (const bad of [null, 'x', { x: NaN, z: 0 }, { x: '1', z: 1 }, {}]) expect(cleanStick(bad)).toBeNull();
});
