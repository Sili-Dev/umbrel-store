import type { Desk } from '../../lib/sound.ts';
import type { Song } from '../wrestle/songs.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Happening } from './sim.ts';

// Everything that is heard, made from oscillators and noise.

type Noise = (k: Kit) => void;
const tock = (k: Kit, at = 0, vol = 0.6) => {
  k.tone({ wave: 'triangle', from: 260, to: 150, at, long: 0.07, vol });
  k.noise({ type: 'bandpass', from: 1500, to: 700, at, long: 0.04, vol: vol * 0.7 });
};
const ting = (k: Kit, from: number, at = 0, vol = 0.35) => [1, 2.76].forEach((m, i) => k.tone({ from: from * m, to: from * m * 0.995, at, long: 0.6 - i * 0.3, vol: vol / (i * 2 + 1) }));
const clink = (k: Kit, at = 0, vol = 0.25) => [2100, 3300].forEach((from) => k.tone({ from, to: from * 0.98, at, long: 0.09, vol }));
const splat = (k: Kit) => {
  k.noise({ from: 1400, to: 160, long: 0.22, vol: 0.9 });
  k.tone({ from: 190, to: 60, long: 0.16, vol: 0.6 });
};
/** Somebody mutters; higher is friendlier. */
const mutter = (k: Kit, notes: number[], mouth: number) => notes.forEach((from, i) => k.tone({ wave: 'sawtooth', from, to: from * 0.88, at: i * 0.12, long: 0.13, vol: 0.5, mouth }));

const NOISES: Partial<Record<NoiseName, Noise>> = {
  take: (k) => k.tone({ wave: 'triangle', from: 320, to: 460, long: 0.07, vol: 0.35 }),
  put: (k) => tock(k, 0, 0.45),
  plate: (k) => clink(k),
  chop: (k) => tock(k),
  cut: (k) => [660, 880].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.07, long: 0.12, vol: 0.35 })),
  toss: (k) => k.tone({ from: 260, to: 820, long: 0.3, vol: 0.35 }),
  catch: (k) => k.noise({ from: 900, to: 250, long: 0.1, vol: 0.7 }),
  stick: splat,
  splat,
  sizzle: (k) => k.noise({ type: 'highpass', from: 3500, to: 5200, long: 0.7, vol: 0.3, attack: 0.02 }),
  done: (k) => [0, 0.16].forEach((at) => ting(k, 1320, at, 0.25)),
  burnt: (k) => k.tone({ wave: 'sawtooth', from: 220, to: 90, long: 0.5, vol: 0.4, mouth: 600 }),
  fire: (k) => [0, 0.22, 0.44].forEach((at) => k.tone({ wave: 'square', from: 940, to: 700, at, long: 0.2, vol: 0.3 })),
  out: (k) => k.noise({ type: 'bandpass', from: 3000, to: 700, long: 0.6, vol: 0.6, attack: 0.03 }),
  washed: (k) => clink(k, 0, 0.2),
  bell: (k) => ting(k, 1760, 0, 0.45),
  seat: (k) => k.noise({ type: 'bandpass', from: 380, to: 220, long: 0.18, vol: 0.5, attack: 0.04 }),
  raise: (k) => mutter(k, [240, 280], 1100),
  order: (k) => [0, 0.05, 0.1, 0.15].forEach((at) => k.noise({ type: 'highpass', from: 2600, to: 2200, at, long: 0.03, vol: 0.35 })),
  serve: (k) => {
    clink(k);
    [523, 659, 784].forEach((from, i) => k.tone({ wave: 'triangle', from, at: 0.08 + i * 0.07, long: 0.18, vol: 0.35 }));
  },
  nearly: (k) => mutter(k, [220, 200, 170], 800),
  refuse: (k) => mutter(k, [260, 200, 150], 700),
  angry: (k) => mutter(k, [320, 300, 330, 210], 1500),
  cash: (k) => {
    tock(k);
    ting(k, 1568, 0.08);
    ting(k, 2093, 0.18);
  },
  toomuch: (k) => {
    tock(k);
    ting(k, 1568, 0.08);
  },
  short: (k) => mutter(k, [200, 260], 900),
  calm: (k) => [392, 523].forEach((from, i) => k.tone({ from, at: i * 0.14, long: 0.35, vol: 0.35 })),
  clear: (k) => [0, 0.06, 0.13].forEach((at) => clink(k, at, 0.18)),
  smash: (k) => {
    k.noise({ type: 'highpass', from: 2500, to: 4200, long: 0.35, vol: 0.7 });
    [0, 0.05, 0.12].forEach((at) => clink(k, at, 0.35));
  },
  fall: (k) => {
    k.tone({ from: 620, to: 140, long: 0.3, vol: 0.4 });
    k.tone({ from: 120, to: 45, at: 0.22, long: 0.25, vol: 0.9 });
  },
  mad: (k) => k.tone({ wave: 'sawtooth', from: 90, to: 520, long: 0.9, vol: 0.5, attack: 0.05, mouth: 1300, shake: [19, 30] }),
  meat: (k) => k.noise({ type: 'bandpass', from: 500, to: 1900, long: 0.2, vol: 0.5, attack: 0.05 }),
  tame: (k) => k.tone({ wave: 'sawtooth', from: 420, to: 70, long: 0.6, vol: 0.4, mouth: 900 }),
  warn: (k) => k.tone({ wave: 'sawtooth', from: 130, to: 95, long: 1, vol: 0.9, attack: 0.1, mouth: 520, shake: [7, 6] }),
  bull: (k) => [0, 0.13, 0.26, 0.39, 0.52].forEach((at) => k.tone({ from: 100, to: 48, at, long: 0.1, vol: 0.9 })),
  snow: (k) => {
    k.noise({ from: 900, to: 90, long: 1.6, vol: 1, attack: 0.15 });
    k.tone({ from: 85, to: 34, long: 1.3, vol: 0.9, attack: 0.05, shake: [11, 12] });
  },
  dug: (k) => [0, 0.12, 0.24].forEach((at, i) => k.tone({ wave: 'triangle', from: 440 * 1.26 ** i, at, long: 0.16, vol: 0.4 })),
  stoke: (k) => {
    tock(k, 0, 0.7);
    k.noise({ from: 300, to: 1100, at: 0.08, long: 0.5, vol: 0.5, attack: 0.1 });
  },
  feed: (k) => {
    [0, 0.13].forEach((at) => k.noise({ type: 'bandpass', from: 700, to: 300, at, long: 0.08, vol: 0.8 }));
    k.tone({ from: 240, to: 70, at: 0.3, long: 0.22, vol: 0.7 });
  },
  sneeze: (k) => {
    k.tone({ wave: 'sawtooth', from: 260, to: 520, long: 0.18, vol: 0.4, mouth: 900 });
    k.noise({ from: 5200, to: 260, at: 0.18, long: 0.8, vol: 1 });
    k.tone({ from: 190, to: 40, at: 0.18, long: 0.6, vol: 0.9 });
  },
  snatch: (k) => {
    k.tone({ from: 300, to: 900, long: 0.12, vol: 0.4 });
    k.tone({ from: 260, to: 70, at: 0.2, long: 0.22, vol: 0.7 });
  },
  cold: (k) => k.tone({ wave: 'sawtooth', from: 95, to: 60, long: 0.9, vol: 0.7, attack: 0.1, mouth: 420, shake: [13, 14] }),
  rush: (k) => [523, 659, 784, 1047].forEach((from, i) => k.tone({ wave: 'square', from, at: i * 0.1, long: 0.16, vol: 0.28 })),
  last: (k) => [784, 523].forEach((from, i) => ting(k, from, i * 0.35, 0.5)),
  slice: (k) => k.noise({ type: 'highpass', from: 3000, to: 4500, long: 0.14, vol: 0.4 }),
  dash: (k) => k.noise({ type: 'bandpass', from: 500, to: 1500, long: 0.14, vol: 0.35, attack: 0.02 }),
  bin: (k) => tock(k, 0, 0.8),
  sauce: (k) => k.noise({ type: 'bandpass', from: 700, to: 300, long: 0.3, vol: 0.5, attack: 0.05 }),
  // Tyres, and everything that is not screwed down.
  curve: (k) => {
    k.tone({ wave: 'sawtooth', from: 900, to: 620, long: 1.3, vol: 0.28, attack: 0.08, mouth: 1700, shake: [13, 40] });
    k.noise({ type: 'bandpass', from: 1800, to: 900, long: 1.4, vol: 0.5, attack: 0.1 });
  },
  burp: (k) => k.tone({ wave: 'sawtooth', from: 130, to: 62, long: 0.55, vol: 0.8, attack: 0.04, mouth: 480, shake: [24, 18] }),
  grab: (k) => k.noise({ type: 'bandpass', from: 700, to: 2300, long: 0.12, vol: 0.45 }),
  come: (k) => mutter(k, [280, 320], 1300),
  // In the bar
  tap: (k) => {
    k.noise({ type: 'bandpass', from: 900, to: 2400, long: 0.35, vol: 0.4, attack: 0.05 });
    k.tone({ from: 300, to: 620, long: 0.3, vol: 0.25 });
  },
  pass: (k) => [659, 988].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.07, long: 0.12, vol: 0.35 })),
  caught: (k) => {
    k.tone({ from: 150, to: 50, long: 0.12, vol: 0.9 });
    mutter(k, [300, 260, 200], 900);
  },
  fooled: (k) => [0, 0.16].forEach((at) => k.tone({ wave: 'square', from: 196, to: 165, at, long: 0.14, vol: 0.28 })),
  insult: (k) => mutter(k, [340, 360, 300, 380], 1500),
  klaus: (k) => [262, 330, 392, 330, 523].forEach((from, i) => k.tone({ wave: 'sawtooth', from: from * 0.97, to: from * 1.04, at: i * 0.17, long: i === 4 ? 0.6 : 0.16, vol: 0.45, mouth: 850, shake: [6, 14] })),
  sing: (k) => [294, 349, 277].forEach((from, i) => k.tone({ wave: 'sawtooth', from, to: from * 0.93, at: i * 0.24, long: 0.26, vol: 0.4, mouth: 800, shake: [7, 16] })),
  hug: (k) => {
    k.noise({ from: 500, to: 200, long: 0.25, vol: 0.6, attack: 0.05 });
    k.tone({ from: 420, to: 640, at: 0.1, long: 0.2, vol: 0.35 });
  },
  thrown: (k) => [523, 440, 349, 262].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.1, long: 0.16, vol: 0.4 })),
  prost: (k) => {
    [2100, 2650].forEach((from, i) => k.tone({ wave: 'triangle', from, to: from * 0.98, at: i * 0.05, long: 0.5, vol: 0.3 }));
    mutter(k, [220, 300, 260], 900);
  },
  hicks: (k) => k.tone({ wave: 'sawtooth', from: 260, to: 720, long: 0.09, vol: 0.4, mouth: 1200 }),
  stare: (k) => mutter(k, [150, 130, 170, 120, 180], 620),
  brawl: (k) => {
    k.noise({ from: 1600, to: 200, long: 0.6, vol: 0.9 });
    [0, 0.14, 0.24, 0.4].forEach((at) => k.tone({ from: 170, to: 45, at, long: 0.12, vol: 0.9 }));
  },
  punch: (k) => {
    k.tone({ from: 190, to: 48, long: 0.13, vol: 0.8 });
    k.noise({ from: 1100, to: 300, long: 0.09, vol: 0.5 });
  },
  hit: (k) => {
    k.noise({ from: 2400, to: 500, long: 0.07, vol: 0.7 });
    k.tone({ from: 260, to: 55, long: 0.15, vol: 0.95 });
  },
  flies: (k) => {
    k.tone({ from: 300, to: 1250, long: 0.5, vol: 0.45 });
    k.noise({ from: 500, to: 160, at: 0.6, long: 0.3, vol: 0.8 });
  },
  klirr: (k) => [2900, 3700, 2300, 4300, 3300].forEach((from, i) => k.tone({ wave: 'triangle', from, to: from * 0.9, at: i * 0.05, long: 0.22, vol: 0.28 })),
  truce: (k) => [392, 494, 587, 784].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.09, long: 0.22, vol: 0.4 })),
  enough: (k) => k.tone({ wave: 'sawtooth', from: 120, to: 70, long: 0.8, vol: 0.9, mouth: 500, shake: [9, 8] }),
  // The special evenings
  troete: (k) => [0, 0.22, 0.44].forEach((at, i) => k.tone({ wave: 'sawtooth', from: 330 + i * 110, to: i === 2 ? 760 : 350 + i * 110, at, long: i === 2 ? 0.7 : 0.18, vol: 0.4, mouth: 1500, shake: [26, 22] })),
  oops: (k) => [880, 1050, 940, 1180].forEach((from, i) => k.tone({ from, to: from * 1.12, at: i * 0.09, long: 0.08, vol: 0.28 })),
  whim: (k) => {
    k.tone({ from: 620, to: 520, long: 0.16, vol: 0.3 });
    k.tone({ from: 560, to: 900, at: 0.18, long: 0.24, vol: 0.32 });
  },
  cake: (k) => [784, 784, 880, 784, 1047, 988].forEach((from, i) => ting(k, from, [0, 0.16, 0.26, 0.52, 0.78, 1.04][i]!, 0.35)),
  hurra: (k) => {
    k.noise({ type: 'bandpass', from: 1500, to: 2300, long: 1.8, vol: 0.6, attack: 0.1 });
    [523, 659, 784, 1047].forEach((from, i) => ting(k, from, i * 0.1, 0.4));
  },
  flop: (k) => {
    k.noise({ type: 'lowpass', from: 900, to: 120, long: 0.4, vol: 0.9 });
    [392, 370, 349, 330].forEach((from, i) => k.tone({ wave: 'sawtooth', from, to: i === 3 ? from * 0.9 : from, at: 0.35 + i * 0.26, long: i === 3 ? 0.7 : 0.22, vol: 0.28, mouth: 700 }));
  },
  dark: (k) => {
    k.noise({ type: 'highpass', from: 5000, to: 1800, long: 0.12, vol: 0.6 });
    k.tone({ wave: 'sawtooth', from: 210, to: 32, at: 0.08, long: 1.3, vol: 0.6, mouth: 500 });
  },
  light: (k) => {
    tock(k, 0, 1);
    k.tone({ from: 60, to: 200, at: 0.05, long: 0.5, vol: 0.4 });
    ting(k, 988, 0.4, 0.3);
  },
  throw: (k) => k.tone({ from: 380, to: 1300, long: 0.7, vol: 0.35, shake: [9, 25] }),
  bouquet: (k) => [659, 784, 988, 1319].forEach((from, i) => ting(k, from, i * 0.08, 0.35)),
  missed: (k) => mutter(k, [520, 610, 700], 1700),
  whistle: (k) => [0, 0.28].forEach((at, i) => k.tone({ wave: 'square', from: 2350, to: 2300, at, long: i ? 0.55 : 0.16, vol: 0.22, shake: [34, 90] })),
  goal: (k) => {
    k.noise({ type: 'bandpass', from: 600, to: 1150, long: 2.4, vol: 0.9, attack: 0.12 });
    [0, 0.03, 0.05].forEach((at, i) => k.tone({ wave: 'sawtooth', from: 190 + i * 47, to: 230 + i * 50, at, long: 1.9, vol: 0.3, attack: 0.1, mouth: 750, shake: [5, 8] }));
    [349, 440].forEach((from) => k.tone({ wave: 'square', from, at: 0.35, long: 0.9, vol: 0.16 }));
  },
  wide: (k) => k.noise({ type: 'bandpass', from: 900, to: 320, long: 1.4, vol: 0.7, attack: 0.08 }),
  heckle: (k) => mutter(k, [260, 330, 290, 220], 1200),
  exam: (k) => [0, 0.15, 0.3].forEach((at) => tock(k, at, 0.9)),
  stamp: (k) => {
    k.tone({ from: 150, to: 50, long: 0.12, vol: 1 });
    ting(k, 1175, 0.15, 0.3);
  },
  fine: (k) => {
    k.tone({ from: 150, to: 50, long: 0.12, vol: 1 });
    k.tone({ wave: 'square', from: 233, to: 175, at: 0.14, long: 0.5, vol: 0.25 });
  },
  glocken: (k) => [0, 0.55, 1.1, 1.65, 2.2].forEach((at, i) => [1, 2.02, 2.76, 0.5].forEach((m, j) => k.tone({ from: (i % 2 ? 392 : 523) * m, at, long: 1.5 - j * 0.25, vol: 0.32 / (j + 1) }))),
  stempel: (k) => {
    [0, 0.22, 0.44].forEach((at) => tock(k, at, 1));
    k.tone({ from: 140, to: 42, at: 0.95, long: 0.2, vol: 1 });
  },
};
export type NoiseName = Happening | 'glocken' | 'stempel' | 'troete';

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

// Our own tunes: one before the shift, one for each house, and one for the rush.
const HOUSES = {
  pause: {
    bpm: 104, swing: 0.3, lead: 'accordion', second: 'chime', comp: 'pluck', low: 'bass',
    compBar: '....x..x....x...', lowBar: '1.......5...3...', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x.x.x...x.x.',
    a: { chords: 'C Am Dm G', tune: 'e5.4 g5.2 e5.2 c5.4 -.4 | c5.4 e5.2 c5.2 a4.4 -.4 | d5.3 f5.1 a5.4 f5.4 d5.4 | b4.2 d5.2 g5.4 d5.6 -.2' },
    b: { chords: 'F C D G', tune: 'a5.4 f5.4 c5.4 f5.4 | g5.4 e5.4 c5.6 -.2 | f#5.2 a5.2 f#5.4 d5.4 a4.4 | b4.4 d5.4 g5.6 -.2' },
  },
  doener: {
    bpm: 126, swing: 0.1, lead: 'fiddle', second: 'accordion', comp: 'pluck', low: 'bass',
    compBar: '..x..x..x.x..x..', lowBar: '1..1..5.1..1.5..', kick: 'x..x..x.x..x..x.', snare: '....x.......x.x.', hat: 'x.xxx.x.x.xxx.x.',
    a: { chords: 'Am Am G Am', tune: 'a4.2 c5.2 b4.2 a4.2 e5.4 e5.4 | f5.2 e5.2 d5.2 c5.2 b4.4 a4.4 | g4.2 b4.2 d5.2 f5.2 e5.2 d5.2 b4.4 | c5.2 b4.2 a4.2 g#4.2 a4.6 -.2' },
    b: { chords: 'Dm Am E Am', tune: 'd5.2 f5.2 a5.4 g5.2 f5.2 d5.4 | c5.2 e5.2 a5.4 e5.4 c5.4 | b4.2 d5.2 g#5.4 f5.2 e5.2 d5.4 | c5.2 b4.2 a4.4 a4.4 -.4' },
  },
  pizza: {
    bpm: 132, swing: 0.12, lead: 'accordion', second: 'fiddle', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '..x...x...x...xx', hat: '..x...x...x...x.',
    a: { chords: 'Am E E Am', tune: 'e5.2 e5.2 a5.4 g#5.2 a5.2 b5.4 | b5.2 a5.2 g#5.4 e5.4 -.4 | d5.2 e5.2 f5.4 e5.2 d5.2 b4.4 | c5.2 b4.2 a4.4 a4.4 -.4' },
    b: { chords: 'F C E Am', tune: 'a5.4 c6.4 a5.4 f5.4 | g5.4 e5.4 c5.4 g5.4 | g#5.2 b5.2 g#5.2 e5.2 d5.4 b4.4 | a4.2 c5.2 e5.2 c5.2 a4.4 -.4' },
  },
  steak: {
    bpm: 122, swing: 0.2, lead: 'fiddle', second: 'banjo', comp: 'banjo', low: 'bass',
    compBar: '..3.5.8...3.5.8.', lowBar: '1.......5.......', kick: 'x.......x.......', snare: '....x.......x..x', hat: 'x.x.x.xxx.x.x.xx',
    a: { chords: 'D D G A', tune: 'd5.2 e5.2 f#5.2 a5.2 f#5.4 d5.4 | a4.2 d5.2 f#5.2 e5.2 d5.4 a4.4 | b4.2 d5.2 g5.4 f#5.2 e5.2 d5.4 | c#5.2 e5.2 a5.4 g5.2 e5.2 c#5.4' },
    b: { chords: 'G D A D', tune: 'g5.4 b5.2 g5.2 d5.4 b4.4 | f#5.4 a5.2 f#5.2 d5.4 a4.4 | e5.2 c#5.2 a4.2 c#5.2 e5.4 g5.4 | f#5.2 e5.2 d5.4 d5.4 -.4' },
  },
  truck: {
    bpm: 138, swing: 0.16, lead: 'banjo', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: '..x...x...x...xx', lowBar: '1...5...1.3.5...', kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'G G C D', tune: 'g4.2 b4.2 d5.2 b4.2 g5.4 d5.4 | e5.2 d5.2 b4.2 d5.2 g4.6 -.2 | c5.2 e5.2 g5.2 e5.2 c5.4 e5.4 | d5.2 f#5.2 a5.2 f#5.2 d5.4 a4.4' },
    b: { chords: 'Em C D G', tune: 'e5.4 g5.2 e5.2 b4.4 e5.4 | c5.4 e5.2 g5.2 e5.4 c5.4 | d5.2 e5.2 f#5.2 a5.2 g5.2 f#5.2 e5.2 d5.2 | b4.2 d5.2 g5.4 g5.4 -.4' },
  },
  sushi: {
    bpm: 112, swing: 0.08, lead: 'chime', second: 'pluck', comp: 'pluck', low: 'bass',
    compBar: '..x..x....x..x..', lowBar: '1.....5.1.....5.', kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x.x.x.',
    a: { chords: 'Am Am Em Am', tune: 'e5.4 g5.2 a5.2 g5.4 e5.4 | d5.2 e5.2 g5.4 e5.2 d5.2 a4.4 | b4.4 d5.2 e5.2 g5.4 e5.4 | d5.2 b4.2 a4.4 a4.6 -.2' },
    b: { chords: 'C G Am Em', tune: 'g5.2 a5.2 c6.4 a5.2 g5.2 e5.4 | d5.2 e5.2 g5.4 d5.4 b4.4 | a4.2 c5.2 e5.4 g5.2 e5.2 c5.4 | b4.2 e5.2 g5.4 e5.6 -.2' },
  },
  alm: {
    bpm: 128, swing: 0.14, lead: 'accordion', second: 'chime', comp: 'guitar', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '..x...x...x..xx.', hat: '..x...x...x...x.',
    a: { chords: 'C G G C', tune: 'c5.2 e5.2 g5.4 e5.2 g5.2 c6.4 | b5.2 g5.2 d5.4 f5.4 d5.4 | g5.2 b5.2 d6.4 b5.2 g5.2 f5.4 | e5.2 g5.2 c6.4 c5.6 -.2' },
    b: { chords: 'F C G C', tune: 'a5.4 c6.2 a5.2 f5.4 a5.4 | g5.2 c6.2 e6.4 c6.4 g5.4 | f5.2 d5.2 b4.2 d5.2 g5.4 f5.4 | e5.2 c5.2 g5.2 e5.2 c5.6 -.2' },
  },
  burg: {
    bpm: 118, swing: 0.06, lead: 'fiddle', second: 'pluck', comp: 'pluck', low: 'bass',
    compBar: 'x..x..x.x..x..x.', lowBar: '1.......5.......', kick: 'x.....x.x.......', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.', drone: 'drone', boom: 'x.......x.......',
    a: { chords: 'Dm C Dm Am', tune: 'd5.4 a4.2 d5.2 e5.2 f5.2 e5.4 | c5.4 g4.2 c5.2 d5.2 e5.2 c5.4 | d5.2 f5.2 a5.4 g5.2 f5.2 e5.4 | d5.2 e5.2 c5.4 a4.6 -.2' },
    b: { chords: 'F C Gm Dm', tune: 'a5.4 f5.2 a5.2 c6.4 a5.4 | g5.4 e5.2 g5.2 c5.4 e5.4 | d5.2 g5.2 a#5.4 a5.2 g5.2 f5.4 | e5.2 f5.2 e5.2 c5.2 d5.6 -.2' },
  },
  // Late, and nobody wants to go home.
  bar: {
    bpm: 108, swing: 0.34, lead: 'organ', second: 'chime', comp: 'guitar', low: 'bass',
    compBar: '..x...x...x...x.', lowBar: '1...3...5...3...', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x.x.x...x.x.',
    a: { chords: 'Dm G C Am', tune: 'd5.2 f5.2 a5.2 c6.4 a5.2 f5.4 | g5.2 b5.2 a5.2 g5.2 f5.4 d5.4 | e5.2 g5.2 b5.2 g5.4 e5.2 c5.4 | a4.2 c5.2 e5.4 a5.6 -.2' },
    b: { chords: 'F G Em A', tune: 'a5.4 f5.2 c5.4 a5.2 g5.2 f5.2 | g5.4 d5.2 b4.4 d5.2 g5.4 | b5.2 g5.2 e5.2 g5.2 b5.4 a5.4 | c#5.2 e5.2 g5.2 e5.2 a5.6 -.2' },
  },
  // Everybody knows how it begins; after that they dance.
  hochzeit: {
    bpm: 112, swing: 0.1, lead: 'organ', second: 'chime', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', pad: 'strings',
    a: { chords: 'C G F G', tune: 'g4.4 c5.3 c5.1 c5.8 | g4.4 d5.3 b4.1 c5.8 | g4.4 c5.3 f5.1 f5.4 e5.2 d5.2 | c5.4 b4.3 c5.1 d5.8' },
    b: { chords: 'C F G C', tune: 'e5.2 g5.2 c6.4 g5.2 e5.2 g5.4 | a5.2 c6.2 a5.2 f5.2 a5.4 f5.4 | g5.2 b5.2 d6.2 b5.2 g5.2 f5.2 d5.4 | e5.2 g5.2 e5.2 d5.2 c5.6 -.2' },
  },
  // On tiptoe through the dark.
  strom: {
    bpm: 92, swing: 0.24, lead: 'pluck', second: 'chime', comp: 'pluck', low: 'bass',
    compBar: '......x.......x.', lowBar: '1...3...5...3...', kick: 'x.......x.......', snare: '................', hat: '....x.......x...', tick: 'x...x...x...x...', drone: 'drone', room: 0.7,
    a: { chords: 'Dm Dm A Dm', tune: 'd4.2 -.2 f4.2 -.2 a4.2 g#4.2 a4.2 -.2 | d5.2 -.2 a4.2 -.2 f4.4 -.4 | e4.2 -.2 g4.2 -.2 a#4.2 a4.2 c#5.2 -.2 | d5.2 -.2 a4.2 -.2 d4.4 -.4' },
    b: { chords: 'Gm Dm A Dm', tune: 'g4.2 -.2 a#4.2 -.2 d5.2 c#5.2 d5.2 -.2 | f5.2 -.2 d5.2 -.2 a4.4 -.4 | g5.2 -.2 e5.2 -.2 c#5.2 a#4.2 a4.2 -.2 | d5.2 -.2 -.4 d4.4 -.4' },
  },
  // For clapping, stamping and shouting.
  fussball: {
    bpm: 128, lead: 'lead', second: 'organ', comp: 'organ', low: 'tuba',
    compBar: 'x.......x.....x.', lowBar: '1...1...5...5...', kick: 'x...x...x...x...', snare: 'x.x.x.xx.xxx.x..', hat: '..x...x...x...x.', boom: 'x.......x.......',
    a: { chords: 'G G C D', tune: 'd5.4 d5.2 b4.2 d5.4 g5.4 | d5.4 d5.2 b4.2 g4.8 | e5.4 e5.2 c5.2 e5.4 g5.4 | f#5.4 e5.4 d5.8' },
    b: { chords: 'C G D G', tune: 'g5.4 g5.2 e5.2 c5.4 e5.4 | d5.4 g5.4 b5.8 | a5.2 a5.2 f#5.2 d5.2 a5.4 c6.4 | b5.4 a5.4 g5.8' },
  },
  // With rubber stamp and briefcase.
  amt: {
    bpm: 108, lead: 'horn', second: 'accordion', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x.......x.......', snare: '....x.....x.x...', hat: '................', tick: 'x.x.x.x.x.x.x.x.', clank: '............x...',
    a: { chords: 'Gm Gm D Gm', tune: 'g4.3 g4.1 a#4.4 g4.4 d5.4 | c5.2 a#4.2 a4.2 a#4.2 g4.8 | a4.3 a4.1 c5.4 a4.4 f#4.4 | g4.2 a4.2 a#4.2 a4.2 g4.8' },
    b: { chords: 'Cm Gm D Gm', tune: 'c5.3 c5.1 d#5.4 c5.4 g5.4 | d5.2 c5.2 a#4.2 d5.2 g4.8 | f#4.2 a4.2 c5.2 d#5.2 d5.4 c5.4 | a#4.2 g4.2 a4.2 f#4.2 g4.8' },
  },
  // Too much sugar.
  geburtstag: {
    bpm: 138, swing: 0.1, lead: 'chime', second: 'accordion', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '....x.......x.xx', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'F C C F', tune: 'c5.2 f5.2 a5.2 f5.2 c6.4 a5.4 | g5.2 e5.2 g5.2 a#5.2 g5.8 | e5.2 g5.2 a#5.2 g5.2 d6.4 c6.4 | a5.2 c6.2 g5.2 a5.2 f5.6 -.2' },
    b: { chords: 'A# F C F', tune: 'd6.2 d6.2 a#5.2 d6.2 f6.4 d6.4 | c6.2 c6.2 a5.2 c6.2 f5.8 | e5.2 f5.2 g5.2 a5.2 a#5.2 g5.2 e5.4 | f5.2 a5.2 c6.2 a5.2 f5.6 -.2' },
  },
  andrang: {
    bpm: 152, lead: 'lead', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: 'x..x..x.x..x..x.', lowBar: '1.1.8.1.1.1.8.5.', kick: 'x...x...x...x...', snare: '....x.......x.xx', hat: '..x...x...x...x.',
    a: { chords: 'Am F G Am', tune: 'a4.2 a4.1 c5.1 e5.2 c5.2 a4.2 c5.2 e5.4 | f5.2 f5.1 e5.1 c5.2 a4.2 f4.2 a4.2 c5.4 | d5.2 d5.1 b4.1 g4.2 b4.2 d5.2 g5.2 d5.4 | e5.2 c5.2 b4.2 g#4.2 a4.6 -.2' },
    b: { chords: 'F G Am E', tune: 'c5.2 f5.2 a5.4 f5.2 c5.2 f5.4 | d5.2 g5.2 b5.4 g5.2 d5.2 g5.4 | e5.2 a5.2 c6.4 a5.2 e5.2 a5.4 | g#5.2 e5.2 b4.2 e5.2 g#5.6 -.2' },
  },
} satisfies Record<string, Song>;
/** In the rush the evening keeps its tune, only everybody is in more of a hurry. */
const hurry = (s: Song): Song => ({ ...s, bpm: Math.round(s.bpm * 1.22), hat: 'x.xxx.xxx.xxx.xx' });
export const TUNES = { ...HOUSES, 'hochzeit-schnell': hurry(HOUSES.hochzeit), 'fussball-schnell': hurry(HOUSES.fussball), 'amt-schnell': hurry(HOUSES.amt), 'geburtstag-schnell': hurry(HOUSES.geburtstag) };
export type TuneName = keyof typeof TUNES;
