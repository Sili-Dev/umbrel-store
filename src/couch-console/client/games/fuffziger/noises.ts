import type { Desk } from '../../lib/sound.ts';
import type { Song } from '../wrestle/songs.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Happening } from './sim.ts';

// Everything that is heard, made from oscillators and noise.

type Noise = (k: Kit) => void;
const bell = (k: Kit, from: number, at = 0, vol = 0.3) => [1, 2.76].forEach((m, i) => k.tone({ from: from * m, to: from * m * 0.99, at, long: 0.5 / (i + 1), vol: vol / (i + 1) }));
const whistle = (k: Kit, at: number, long: number) => k.tone({ wave: 'square', from: 2300, to: 2250, at, long, vol: 0.22, attack: 0.02, shake: [38, 190], mouth: 2300 });
const NOISES: Partial<Record<Happening | 'siren' | 'start' | 'tick', Noise>> = {
  flash: (k) => {
    k.noise({ type: 'highpass', from: 5000, to: 2500, long: 0.05, vol: 0.18 });
    k.noise({ type: 'bandpass', from: 1800, to: 900, at: 0.07, long: 0.04, vol: 0.15 });
  },
  // Not loud: the guards have ears as well.
  swap: (k) => {
    k.noise({ type: 'bandpass', from: 2600, to: 900, long: 0.22, vol: 0.2, attack: 0.04 });
    k.tone({ wave: 'triangle', from: 240, to: 130, at: 0.2, long: 0.09, vol: 0.25 });
  },
  out: (k) => [523, 659, 784, 1047].forEach((f, i) => bell(k, f, i * 0.09, 0.4)),
  caught: (k) => {
    whistle(k, 0, 0.18);
    whistle(k, 0.24, 0.5);
    k.tone({ wave: 'triangle', from: 1500, to: 900, at: 0.75, long: 0.07, vol: 0.5 });
    k.noise({ type: 'highpass', from: 3000, to: 2000, at: 0.75, long: 0.08, vol: 0.5 });
  },
  innocent: (k) => {
    whistle(k, 0, 0.3);
    // Somebody screams, then everybody.
    for (let i = 0; i < 7; i++) k.tone({ wave: 'sawtooth', from: 620 + i * 110, to: 900 + i * 90, at: 0.35 + i * 0.06, long: 0.9, vol: 0.22, attack: 0.06, mouth: 1100 + i * 140, shake: [7 + i, 45] });
  },
  forgery: (k) => [0, 0.16, 0.32].forEach((at) => k.tone({ wave: 'square', from: 880, at, long: 0.12, vol: 0.3, mouth: 1300 })),
  siren: (k) => k.tone({ wave: 'sawtooth', from: 520, to: 780, long: 0.45, vol: 0.22, attack: 0.05, mouth: 900 }),
  genuine: (k) => [330, 311, 294, 277].forEach((from, i) => k.tone({ wave: 'sawtooth', from, at: i * 0.19, long: i === 3 ? 0.6 : 0.17, vol: 0.35, mouth: 700, attack: 0.02, shake: [6, i === 3 ? 12 : 1] })),
  flicker: (k) => {
    [0, 0.09, 0.21, 0.27].forEach((at) => k.noise({ type: 'bandpass', from: 3200, to: 2600, at, long: 0.05, vol: 0.4 }));
    k.tone({ from: 320, to: 210, at: 0.2, long: 1.6, vol: 0.25, attack: 0.3, shake: [5, 40] });
  },
  door: (k) => {
    k.tone({ wave: 'sawtooth', from: 210, to: 290, long: 0.22, vol: 0.08, attack: 0.05, mouth: 900, shake: [26, 18] });
    k.noise({ from: 700, to: 150, at: 0.22, long: 0.09, vol: 0.3 });
  },
  poster: (k) => [0, 0.08].forEach((at, i) => bell(k, 1320 + i * 440, at, 0.14)),
  whisper: (k) => [0, 0.13, 0.22].forEach((at) => k.noise({ type: 'bandpass', from: 2400, to: 1600, q: 3, at, long: 0.1, vol: 0.28, attack: 0.03 })),
  start: (k) => [392, 523, 659].forEach((f, i) => bell(k, f, i * 0.16, 0.4)),
  tick: (k) => k.tone({ wave: 'triangle', from: 1100, to: 900, long: 0.04, vol: 0.25 }),
};
export type NoiseName = keyof typeof NOISES;

/** The same twice at once is only loud. */
export class Noisemaker {
  private last = new Map<string, number>();
  play({ ctx, fx }: Desk, name: NoiseName) {
    const t = ctx.currentTime;
    if (t - (this.last.get(name) ?? -1) < 0.07) return;
    this.last.set(name, t);
    NOISES[name]?.(new Kit(ctx, fx, t));
  }
}

// Three tunes of our own: the opening night, tiptoes, and the last minute.
export const TUNES = {
  vernissage: {
    bpm: 112, swing: 0.3, lead: 'chime', second: 'accordion', comp: 'pluck', low: 'bass',
    compBar: '..x...x.....x...', lowBar: '1...3...5...3...', kick: '........x.......', snare: '............x...', hat: 'x..xx..xx..xx..x',
    a: { chords: 'Am Dm G C', tune: 'e5.4 c5.2 a4.2 b4.4 c5.4 | d5.6 f5.2 e5.4 d5.4 | b4.4 d5.2 g5.2 f5.4 d5.4 | e5.8 -.8' },
    b: { chords: 'F C Dm E', tune: 'a5.4 f5.2 c5.2 f5.8 | g5.4 e5.2 c5.2 e5.8 | f5.3 e5.3 d5.2 a4.4 d5.4 | g#4.4 b4.4 e5.4 -.4' },
  },
  zehen: {
    bpm: 104, swing: 0.32, lead: 'pluck', second: 'chime', comp: 'pluck', low: 'tuba',
    compBar: '....x.......x...', lowBar: '1.......5.......', kick: '................', snare: '................', hat: 'x...x...x...x...',
    a: { chords: 'Dm Dm A Dm', tune: 'd4.2 -.2 f4.2 -.2 a4.2 g#4.2 a4.4 | d4.2 -.2 f4.2 -.2 a4.2 c5.2 a4.4 | c#5.2 -.2 a4.2 -.2 e4.2 f4.2 e4.4 | d4.4 -.12' },
    b: { chords: 'Gm Dm A Dm', tune: 'bb4.2 -.2 g4.2 -.2 d4.2 g4.2 bb4.4 | a4.2 -.2 f4.2 -.2 d4.2 f4.2 a4.4 | g4.2 e4.2 c#4.2 e4.2 a4.4 g4.4 | f4.2 e4.2 d4.4 -.8' },
  },
  feierabend: {
    bpm: 148, swing: 0.1, lead: 'fiddle', second: 'accordion', comp: 'banjo', low: 'bass',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'Dm Dm A Dm', tune: 'd5.2 f5.2 a5.2 f5.2 d5.2 a4.2 d5.4 | f5.2 e5.2 d5.2 e5.2 f5.2 a5.2 f5.4 | e5.2 c#5.2 a4.2 c#5.2 e5.2 g5.2 e5.4 | d5.2 e5.2 f5.2 e5.2 d5.8' },
    b: { chords: 'Gm Dm A Dm', tune: 'g5.4 bb5.2 g5.2 d5.4 g5.4 | f5.4 a5.2 f5.2 d5.4 a4.4 | c#5.2 d5.2 e5.2 f5.2 g5.2 f5.2 e5.4 | d5.4 a4.4 d5.8' },
  },
} satisfies Record<string, Song>;
