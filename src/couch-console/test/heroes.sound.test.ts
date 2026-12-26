import { describe, expect, it } from 'vitest';
import { HEROES } from '../client/games/heroes/cast.ts';
import { NOISES, noiseFor, SAME } from '../client/games/heroes/noises.ts';
import { Battle } from '../client/games/heroes/sim.ts';
import { TUNES } from '../client/games/heroes/tunes.ts';
import { chord, score, tune, type Song } from '../client/games/wrestle/songs.ts';
import { play, seeded } from './heroes.play.ts';

describe('what is heard in the city', () => {
  it.each(Object.entries(TUNES) as [string, Song][])('%s: all bars are full', (_, s) => {
    const bar = s.kick.length;
    for (const line of [s.snare, s.hat, s.compBar, s.lowBar]) expect(line).toHaveLength(bar);
    for (const part of [s.a, s.b]) {
      const bars = part.tune.split('|');
      expect(bars).toHaveLength(part.chords.split(' ').length);
      part.chords.split(' ').forEach(chord);
      for (const b of bars) expect(b.split(/\s+/).filter(Boolean).reduce((n, w) => n + Number(w.split('.')[1]), 0)).toBe(bar);
      expect(tune(part.tune).length).toBeGreaterThan(8);
    }
    expect(score(s).length).toBe(bar * 32);
  });
  it('knows every noise it points to', () => {
    for (const n of Object.values(SAME)) if (n) expect(Object.keys(NOISES)).toContain(n);
    expect(noiseFor('combo-beben')).toBe('boom');
    for (const k of ['force', 'finish']) for (const h of HEROES) if (!(`${k}-${h.id}` in SAME)) expect(noiseFor(k, h.id)).toBe(`${k}-${h.id}`);
    expect(noiseFor('unheard of')).toBeNull();
  });
  it('a battle against her is not silent', () => {
    const b = new Battle({ mode: 'boss', heroes: HEROES.map((h, i) => ({ id: -1 - i, name: h.name, color: i, human: false, hero: i })) }, seeded(3));
    play(b, 3, 60);
    const kinds = [...new Set(b.log.map((s) => s.kind))];
    const heard = kinds.filter((k) => noiseFor(k));
    expect(heard.length).toBeGreaterThan(15);
    expect(kinds.filter((k) => !noiseFor(k) && !(k in SAME) && !k.startsWith('combo-'))).toEqual([]);
  });
});
