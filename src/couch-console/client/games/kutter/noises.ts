import type { Desk } from '../../lib/sound.ts';
import type { Song } from '../wrestle/songs.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Happening } from './sim.ts';

// Everything that is heard, made from oscillators and noise.

type Noise = (k: Kit) => void;
const wood = (k: Kit, at = 0, vol = 0.7) => {
  k.tone({ wave: 'triangle', from: 210, to: 120, at, long: 0.12, vol });
  k.noise({ type: 'bandpass', from: 1100, to: 500, at, long: 0.06, vol: vol * 0.7 });
};
const horn = (k: Kit, at: number, long: number) => [116, 174].forEach((from) => k.tone({ wave: 'sawtooth', from, to: from * 0.98, at, long, vol: 0.5, attack: 0.05, mouth: 480 }));
/** Each bird has a voice of its own. */
const CRIES: Noise[] = [
  (k) => k.tone({ wave: 'sawtooth', from: 190, to: 130, long: 0.32, vol: 0.7, mouth: 620, shake: [22, 18] }),
  (k) => [0, 0.17].forEach((at) => k.tone({ wave: 'sawtooth', from: 1250, to: 780, at, long: 0.15, vol: 0.45, mouth: 1500 })),
  (k) => [0, 0.12].forEach((at) => k.tone({ wave: 'square', from: 250, to: 160, at, long: 0.1, vol: 0.6, mouth: 800 })),
  (k) => k.tone({ wave: 'sawtooth', from: 105, to: 82, long: 0.42, vol: 0.9, mouth: 380, shake: [14, 9] }),
];
const NOISES: Partial<Record<Happening | 'chug' | 'hiss' | 'creak' | 'slip', Noise>> = {
  jump: (k) => k.noise({ type: 'bandpass', from: 500, to: 1500, long: 0.13, vol: 0.3, attack: 0.03 }),
  land: (k) => k.noise({ from: 900, to: 200, long: 0.12, vol: 0.45 }),
  thump: (k) => {
    k.tone({ from: 120, to: 42, long: 0.28, vol: 1 });
    wood(k, 0.03);
  },
  crash: (k) => {
    k.tone({ from: 170, to: 38, long: 0.4, vol: 1 });
    k.noise({ from: 3000, to: 200, long: 0.4, vol: 1 });
    wood(k, 0.08, 1);
    wood(k, 0.19, 0.8);
  },
  leak: (k) => k.noise({ type: 'highpass', from: 3800, to: 1800, long: 0.8, vol: 0.5, attack: 0.02 }),
  hiss: (k) => k.noise({ type: 'highpass', from: 4200, to: 3000, long: 0.3, vol: 0.13, attack: 0.05 }),
  patched: (k) => [0, 0.13, 0.26].forEach((at) => wood(k, at, 0.8)),
  plank: (k) => [0, 0.07].forEach((at) => wood(k, at)),
  grab: (k) => k.tone({ wave: 'triangle', from: 300, to: 420, long: 0.08, vol: 0.45 }),
  throw: (k) => k.noise({ type: 'bandpass', from: 400, to: 2000, long: 0.3, vol: 0.7, attack: 0.1 }),
  anchor: (k) => {
    [523, 784, 1307].forEach((from) => k.tone({ from, to: from * 0.98, long: 0.5, vol: 0.22 }));
    k.noise({ from: 1300, to: 200, long: 0.22, vol: 0.9 });
  },
  crank: (k) => [0, 0.05, 0.1].forEach((at) => k.tone({ wave: 'square', from: 900, to: 620, at, long: 0.025, vol: 0.22 })),
  creak: (k) => k.tone({ wave: 'sawtooth', from: 150, to: 215, long: 0.35, vol: 0.22, attack: 0.05, mouth: 900, shake: [31, 24] }),
  slip: (k) => k.noise({ type: 'bandpass', from: 700, to: 420, long: 0.22, vol: 0.4, attack: 0.03 }),
  snap: (k) => k.tone({ wave: 'triangle', from: 500, to: 160, long: 0.16, vol: 0.5 }),
  ring: (k) => [659, 880].forEach((from, i) => k.tone({ from, at: i * 0.1, long: 0.25, vol: 0.3 })),
  tip: (k) => {
    k.tone({ wave: 'sawtooth', from: 190, to: 70, long: 0.8, vol: 0.5, attack: 0.05, mouth: 500, shake: [17, 20] });
    k.noise({ from: 1600, to: 120, at: 0.35, long: 0.5, vol: 1 });
  },
  upright: (k) => [0, 0.15].forEach((at) => wood(k, at, 1)),
  bounce: (k) => k.tone({ from: 260, to: 420, long: 0.1, vol: 0.4 }),
  reset: (k) => horn(k, 0, 0.5),
  flag: (k) => [523, 659, 784].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.11, long: 0.3, vol: 0.4 })),
  goal: (k) => {
    horn(k, 0, 0.6);
    horn(k, 0.75, 1.3);
  },
  chug: (k) => {
    k.noise({ type: 'bandpass', from: 420, to: 190, long: 0.11, vol: 0.5, attack: 0.012 });
    k.tone({ from: 78, to: 52, long: 0.09, vol: 0.5 });
  },
};
export type NoiseName = keyof typeof NOISES;

/** The same twice at once is only loud. */
export class Noisemaker {
  private last = new Map<string, number>();
  play({ ctx, fx }: Desk, name: NoiseName | number) {
    const t = ctx.currentTime;
    if (t - (this.last.get(String(name)) ?? -1) < 0.07) return;
    this.last.set(String(name), t);
    (typeof name === 'number' ? CRIES[name] : NOISES[name])?.(new Kit(ctx, fx, t));
  }
}

// Two tunes of our own: waiting in the harbour, and hauling through the sand.
export const TUNES = {
  hafen: {
    bpm: 96, swing: 0.28, lead: 'accordion', second: 'chime', comp: 'pluck', low: 'tuba',
    compBar: '....x.......x...', lowBar: '1.......5.......', kick: 'x.......x.......', snare: '............x...', hat: '....x...x...x...',
    a: { chords: 'G C D G', tune: 'd5.4 b4.2 g4.2 a4.4 b4.4 | c5.6 e5.2 g5.4 e5.4 | f#5.4 d5.4 a4.4 c5.4 | b4.6 a4.2 g4.6 -.2' },
    b: { chords: 'Em C G D', tune: 'e5.4 g5.4 b5.6 a5.2 | g5.4 e5.4 c5.8 | d5.2 e5.2 d5.2 b4.2 g4.4 b4.4 | a4.6 b4.2 a4.4 -.4' },
  },
  duene: {
    bpm: 118, swing: 0.16, lead: 'fiddle', second: 'accordion', comp: 'banjo', low: 'bass',
    compBar: '..x...x...x..x..', lowBar: '1...5...1...5.3.', kick: 'x.......x.......', snare: '....x.......x..x', hat: '..x...x...x...x.',
    a: { chords: 'Dm C Dm Am', tune: 'd5.2 a4.2 d5.2 f5.2 e5.4 d5.4 | c5.2 g4.2 c5.2 e5.2 g5.6 -.2 | f5.2 e5.2 d5.2 a4.2 f4.4 a4.4 | c5.3 b4.1 a4.4 e4.6 -.2' },
    b: { chords: 'F C Bb A', tune: 'a5.4 f5.2 c5.2 a4.4 c5.4 | g5.4 e5.2 c5.2 g4.6 -.2 | bb4.2 d5.2 f5.4 d5.4 bb4.4 | c#5.2 e5.2 a5.4 e5.6 -.2' },
  },
} satisfies Record<string, Song>;
export type TuneName = keyof typeof TUNES;
