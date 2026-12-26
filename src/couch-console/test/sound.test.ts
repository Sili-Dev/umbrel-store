import { describe, expect, it } from 'vitest';
import { ARENAS } from '../client/games/wrestle/arenas.ts';
import { brain } from '../client/games/wrestle/bots.ts';
import { CHARS } from '../client/games/wrestle/chars.ts';
import { Ears, type Cue } from '../client/games/wrestle/ears.ts';
import { Fight, REST, type Input } from '../client/games/wrestle/sim.ts';
import { chord, JINGLES, score, SONGS, tune, type Song } from '../client/games/wrestle/songs.ts';
import { SOUND_NAMES } from '../client/games/wrestle/sounds.ts';

const DT = 1 / 60;
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const names = (cues: Cue[]) => cues.map((c) => ('cry' in c ? c.mood : c.name));

function setup(chars: string[], map = 'dach') {
  const f = new Fight(ARENAS.find((a) => a.id === map)!, chars.map((c, i) => ({ id: i + 1, name: c, color: i, human: true, char: CHARS.findIndex((x) => x.id === c) })), seeded());
  f.countdown = 0;
  f.nextItem = 1e9;
  f.fighters.forEach((p, i) => Object.assign(p, { safe: 0, x: i * 1.2, z: 0, y: 0.9, heading: 0 }));
  return f;
}
function hear(f: Fight, seconds: number, input: Partial<Input> = {}) {
  const ears = new Ears(f);
  const cues: Cue[] = [];
  for (let t = 0; t < seconds; t += DT) {
    f.step(DT, f.fighters.map((_, i) => (i || t ? REST : { ...REST, ...input })));
    cues.push(...ears.listen());
  }
  return cues;
}

describe('what is heard', () => {
  it('a punch that lands and one that does not', () => {
    expect(names(hear(setup(['kalle', 'kalle']), 0.3, { punch: true }))).toEqual(expect.arrayContaining(['smack', 'thud']));
    const alone = setup(['kalle', 'kalle']);
    alone.fighters[1]!.x = -5;
    expect(names(hear(alone, 0.3, { punch: true }))).toEqual(['swish']);
  });
  it.each([['kalle', 'tongue'], ['bertha', 'stampede'], ['fiete', 'puff'], ['haihold', 'dig'], ['paul', 'fart'], ['moni', 'water'], ['harry', 'flap'], ['inge', 'slide']])('the special of %s', (who, name) => {
    const f = setup([who, 'kalle']);
    f.fighters[1]!.x = -5;
    expect(names(hear(f, 0.15, { special: true }))).toContain(name);
  });
  it('whoever falls, screams once', () => {
    const f = setup(['kalle', 'harry'], 'eis');
    Object.assign(f.fighters[1]!, { x: 40, y: 0 });
    const cues = hear(f, 2);
    expect(cues.filter((c) => 'cry' in c)).toEqual([expect.objectContaining({ cry: f.fighters[1]!.who.char, mood: 'fall' })]);
    expect(names(cues)).toContain('splash');
  });
  it('nothing twice, and nothing from before', () => {
    const f = setup(['kalle', 'kalle']);
    f.shout('hit', 0, 0, 0);
    const ears = new Ears(f);
    expect(ears.listen()).toEqual([]);
    f.shout('hit', 0, 0, 0);
    expect(names(ears.listen())).toEqual(['smack']);
    expect(ears.listen()).toEqual([]);
  });
  it('the sign and the press announce themselves', () => {
    expect(names(hear(setup(['kalle', 'inge'], 'laster'), 10))).toEqual(expect.arrayContaining(['horn', 'zoom']));
    const press = names(hear(setup(['kalle', 'inge'], 'wurst'), 7));
    expect(press.indexOf('hiss')).toBeGreaterThanOrEqual(0);
    expect(press.indexOf('press')).toBeGreaterThan(press.indexOf('hiss'));
  });
  it('the cannon and the flippers announce themselves', () => {
    const ship = names(hear(setup(['kalle', 'inge'], 'schiff'), 11));
    const at = ['hiss', 'cannon', 'zoom'].map((n) => ship.indexOf(n as 'hiss'));
    expect(at[0]).toBeGreaterThanOrEqual(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(names(hear(setup(['kalle', 'inge'], 'flipper'), 4))).toContain('flip');
  });
  it('every map has a sound for those who fall', () => {
    for (const a of ARENAS) {
      const f = setup(['kalle', 'inge'], a.id);
      const ears = new Ears(f);
      f.shout('out', 0, 0, 0);
      expect(ears.listen(), a.id).toHaveLength(1);
    }
  });
  it.each(ARENAS.map((a, i) => [a.id, a, i] as const))('knows a sound for all that happens in a real fight: %s', (_, arena, i) => {
    const rng = seeded(i + 5);
    const f = new Fight(arena, CHARS.map((c, n) => ({ id: n, name: c.name, color: n, human: false, char: n })), rng);
    const minds = f.fighters.map(() => brain(rng));
    const ears = new Ears(f);
    const heard = new Set<string>();
    const silent = new Set<string>();
    for (let t = 0; t < 60 && !f.over; t += DT) {
      const from = f.log.length;
      f.step(DT, f.fighters.map((p, n) => minds[n]!(f, p, DT)));
      const cues = ears.listen();
      for (const c of cues) if ('name' in c) heard.add(c.name);
      const loud = f.log.slice(from).filter((s) => s.kind !== 'word');
      if (cues.length < loud.length) loud.forEach((s) => silent.add(s.kind));
    }
    expect([...silent]).toEqual([]);
    expect(heard.size).toBeGreaterThan(8);
    for (const n of heard) expect(SOUND_NAMES).toContain(n);
  }, 30_000); // a whole fight is calculated, on a busy machine that takes a while
});

describe('music', () => {
  it('every map has its song', () => {
    for (const a of ARENAS) expect(Object.keys(SONGS)).toContain(a.id);
  });
  it.each(Object.entries(SONGS) as [string, Song][])('%s: all bars are full', (_, s) => {
    const bar = s.kick.length;
    for (const p of [s.compBar, s.lowBar, s.snare, s.hat]) expect(p).toHaveLength(bar);
    for (const part of [s.a, s.b]) {
      const bars = part.tune.split('|');
      expect(bars).toHaveLength(part.chords.split(' ').length);
      for (const b of bars) expect(b.trim().split(/\s+/).reduce((n, w) => n + Number(w.split('.')[1]), 0)).toBe(bar);
    }
    expect(score(s)).toHaveLength(bar * 2 * (3 * s.a.chords.split(' ').length + s.b.chords.split(' ').length));
  });
  it('reads notes and chords', () => {
    expect(tune('a4.4 -.2 bb4.1 c#5.1')).toEqual([{ at: 0, long: 4, pitch: 69 }, { at: 6, long: 1, pitch: 70 }, { at: 7, long: 1, pitch: 73 }]);
    expect(chord('F#m')).toEqual({ root: 6, third: 3 });
    expect(() => tune('h4.2')).toThrow();
    for (const j of Object.values(JINGLES)) expect(tune(j).length).toBeGreaterThan(3);
  });
});
