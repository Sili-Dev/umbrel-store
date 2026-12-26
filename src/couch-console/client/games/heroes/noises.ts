import type { Desk } from '../../lib/sound.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Battle } from './sim.ts';

// Everything that is heard besides the music, made from oscillators and noise.

const zap = (k: Kit, at = 0, vol = 0.5) => {
  k.tone({ wave: 'sawtooth', from: 1800, to: 180, at, long: 0.22, vol, mouth: 1500, shake: [55, 400] });
  k.noise({ type: 'highpass', from: 3500, at, long: 0.12, vol: vol * 0.7 });
};
const boom = (k: Kit, at = 0, vol = 1) => {
  k.tone({ from: 125, to: 28, at, long: 0.6, vol });
  k.noise({ from: 1600, to: 70, at, long: 0.5, vol: vol * 0.8 });
};
/** She sings: a held note that trembles, and its upper voice. */
const sing = (k: Kit, notes: [f: number, at: number, long: number][], vol = 0.9) => {
  for (const [f, at, long] of notes) {
    k.tone({ wave: 'sawtooth', from: f * 0.97, to: f, at, long, vol, attack: 0.06, mouth: 1150, shake: [6, f * 0.022] });
    k.tone({ wave: 'sine', from: f * 2, at, long, vol: vol * 0.12, attack: 0.08, shake: [6, f * 0.04] });
  }
};

export const NOISES = {
  hit: (k) => {
    k.noise({ type: 'bandpass', from: 1900, to: 700, long: 0.09, vol: 0.9 });
    k.tone({ from: 240, to: 90, long: 0.1, vol: 0.5 });
  },
  bang: (k) => {
    k.tone({ from: 170, to: 42, long: 0.24, vol: 0.9 });
    k.noise({ from: 1100, to: 150, long: 0.16, vol: 0.6 });
  },
  block: (k) => {
    for (const f of [523, 1174, 1875]) k.tone({ wave: 'triangle', from: f, long: 0.45, vol: 0.28, attack: 0.002 });
    k.noise({ type: 'highpass', from: 3000, long: 0.04, vol: 0.5 });
  },
  dodge: (k) => {
    k.noise({ type: 'bandpass', from: 700, to: 3000, q: 1.8, long: 0.16, vol: 0.6, attack: 0.04 });
  },
  miss: (k) => k.noise({ type: 'bandpass', from: 900, to: 2600, q: 1.5, long: 0.14, vol: 0.5, attack: 0.05 }),
  // One for each hero, quiet: they come often, and the hit itself follows.
  'strike-titan': (k) => k.noise({ type: 'bandpass', from: 500, to: 2200, q: 1, long: 0.2, vol: 0.7, attack: 0.02 }),
  'strike-vanguard': (k) => {
    for (const f of [392, 880]) k.tone({ wave: 'triangle', from: f, long: 0.16, vol: 0.16, attack: 0.002 });
  },
  'strike-thunder': (k) => k.noise({ type: 'bandpass', from: 250, to: 900, q: 1.4, long: 0.24, vol: 0.9, attack: 0.08 }),
  'strike-gamma': (k) => k.tone({ from: 95, to: 38, long: 0.2, vol: 0.7 }),
  'strike-venom': (k) => k.noise({ type: 'bandpass', from: 3400, to: 1500, q: 3, long: 0.1, vol: 0.7 }),
  'strike-deadeye': (k) => {
    k.tone({ wave: 'triangle', from: 420, to: 190, long: 0.09, vol: 0.4 });
    k.noise({ type: 'bandpass', from: 2800, to: 1200, q: 3, at: 0.02, long: 0.1, vol: 0.6 });
  },
  'strike-hex': (k) => k.tone({ wave: 'triangle', from: 340, to: 760, long: 0.2, vol: 0.3, shake: [18, 60] }),
  'strike-web': (k) => k.noise({ type: 'bandpass', from: 2600, to: 900, q: 3, long: 0.13, vol: 0.7 }),
  hop: (k) => {
    k.noise({ type: 'bandpass', from: 300, to: 900, q: 1.2, long: 0.13, vol: 0.4, attack: 0.02 });
  },
  land: (k) => {
    k.tone({ from: 110, to: 45, long: 0.16, vol: 0.6 });
    k.noise({ from: 450, to: 120, long: 0.1, vol: 0.4 });
  },
  boom: (k) => boom(k),
  stun: (k) => zap(k, 0, 0.4),
  ko: (k) => {
    k.tone({ wave: 'sawtooth', from: 420, to: 70, long: 0.6, vol: 0.5, mouth: 700 });
    boom(k, 0.05, 0.7);
  },
  warp: (k) => {
    k.tone({ from: 90, to: 700, long: 0.4, vol: 0.35, shake: [24, 40] });
    k.noise({ type: 'bandpass', from: 400, to: 2600, q: 2, long: 0.4, vol: 0.4, attack: 0.25 });
  },
  fall: (k) => k.tone({ from: 1300, to: 200, long: 0.9, vol: 0.3 }),
  break: (k) => {
    for (let i = 0; i < 6; i++) k.noise({ type: 'bandpass', from: 1000 + i * 450, q: 5, at: i * 0.04, long: 0.1, vol: 1.7 });
  },
  creak: (k) => {
    k.tone({ wave: 'sawtooth', from: 120, to: 62, long: 0.8, vol: 0.8, mouth: 480, shake: [13, 20] });
    k.noise({ type: 'bandpass', from: 700, to: 300, q: 4, long: 0.7, vol: 0.6 });
  },
  splash: (k) => {
    k.noise({ from: 700, to: 3800, long: 0.16, vol: 0.7, attack: 0.03 });
    k.noise({ type: 'bandpass', from: 2600, to: 400, at: 0.1, long: 1.2, vol: 0.9 });
  },
  crash: (k) => {
    boom(k, 0, 0.8);
    for (const f of [233, 611, 1180]) k.tone({ wave: 'triangle', from: f, to: f * 0.95, long: 0.5, vol: 0.22 });
  },
  warn: (k) => {
    for (const at of [0, 0.55]) for (const f of [116.5, 164.8]) k.tone({ wave: 'sawtooth', from: f, at, long: 0.42, vol: 0.36, attack: 0.03, mouth: 620 });
  },
  subway: (k) => {
    k.noise({ from: 300, to: 1400, q: 2, long: 1.4, vol: 1, attack: 0.3 });
    for (const f of [311, 392, 466]) k.tone({ wave: 'sawtooth', from: f, at: 0.1, long: 0.7, vol: 0.28, attack: 0.02, mouth: 900 });
    boom(k);
  },
  crane: (k) => {
    k.tone({ wave: 'sawtooth', from: 60, to: 95, long: 1.1, vol: 0.8, mouth: 320, shake: [9, 8] });
    k.tone({ wave: 'square', from: 960, at: 0.1, long: 0.12, vol: 0.12 });
  },
  collapse: (k) => {
    boom(k, 0, 1);
    boom(k, 0.35, 0.8);
    k.noise({ from: 700, to: 90, long: 2.2, vol: 1, attack: 0.2 });
  },
  dark: (k) => {
    k.tone({ wave: 'sawtooth', from: 320, to: 30, long: 1.4, vol: 0.8, mouth: 400 });
    k.noise({ type: 'highpass', from: 5000, to: 800, long: 0.3, vol: 0.3 });
  },
  dawn: (k) => {
    k.tone({ wave: 'sawtooth', from: 32, to: 98, long: 1.1, vol: 0.9, attack: 0.3, mouth: 320 });
    zap(k, 0.35, 0.4);
    for (const f of [196, 294, 392]) k.tone({ wave: 'triangle', from: f, at: 0.4, long: 1.6, vol: 0.16, attack: 0.2 });
  },
  sap: (k) => {
    k.tone({ wave: 'sawtooth', from: 240, to: 55, long: 0.5, vol: 0.5, mouth: 700, shake: [31, 40] });
    k.noise({ type: 'highpass', from: 5000, to: 1800, long: 0.4, vol: 0.2 });
  },
  air: (k) => k.noise({ type: 'bandpass', from: 350, to: 1900, q: 1.3, long: 0.4, vol: 0.9, attack: 0.12 }),
  rope: (k) => {
    k.noise({ type: 'bandpass', from: 2600, to: 900, q: 3, long: 0.18, vol: 0.9 });
    k.tone({ from: 900, to: 300, long: 0.2, vol: 0.25 });
  },
  beam: (k) => {
    k.tone({ wave: 'sawtooth', from: 1500, to: 380, long: 0.35, vol: 0.6, mouth: 1300 });
    k.tone({ from: 800, to: 200, long: 0.35, vol: 0.4 });
  },
  weak: (k) => {
    for (const at of [0, 0.08]) k.tone({ wave: 'square', from: 1480, at, long: 0.05, vol: 0.12 });
  },
  lift: (k) => k.tone({ wave: 'sawtooth', from: 80, to: 210, long: 0.35, vol: 0.7, mouth: 500, shake: [12, 14] }),
  fling: (k) => k.noise({ type: 'bandpass', from: 400, to: 1800, q: 1.3, long: 0.32, vol: 1, attack: 0.1 }),
  finish: (k) => {
    boom(k, 0.02, 1);
    k.tone({ wave: 'sawtooth', from: 110, to: 41, long: 0.5, vol: 0.7, mouth: 520 });
  },
  ult: (k) => {
    k.noise({ from: 90, to: 2400, long: 0.35, vol: 0.8, attack: 0.3 });
    for (const f of [55, 82.4, 110, 164.8]) k.tone({ wave: 'sawtooth', from: f * 1.03, to: f, at: 0.25, long: 1.7, vol: 0.4, attack: 0.02, mouth: 720 });
    boom(k, 0.28, 1.1);
    boom(k, 0.5, 0.7);
  },
  combo: (k) => {
    for (const f of [73.4, 110, 155.6]) k.tone({ wave: 'sawtooth', from: f * 2, to: f, long: 0.9, vol: 0.4, mouth: 900 });
    k.noise({ type: 'highpass', from: 2600, long: 0.12, vol: 0.7 });
    boom(k, 0.04, 1.1);
    k.tone({ from: 60, to: 27, at: 0.12, long: 1.1, vol: 0.9 });
  },
  puff: (k) => k.noise({ type: 'bandpass', from: 2400, to: 500, long: 0.28, vol: 0.5, attack: 0.02 }),
  bolt: (k) => {
    k.noise({ type: 'highpass', from: 2400, long: 0.12, vol: 0.9 });
    zap(k, 0, 0.6);
    k.noise({ from: 1300, to: 60, at: 0.05, long: 1.1, vol: 0.9 });
  },
  arrows: (k) => {
    for (let i = 0; i < 6; i++) k.noise({ type: 'bandpass', from: 3200, to: 900, q: 3, at: i * 0.05, long: 0.09, vol: 0.9 });
  },
  spark: (k) => zap(k, 0, 0.18),
  sweep: (k) => k.noise({ from: 300, to: 1500, q: 2, long: 0.4, vol: 1, attack: 0.15 }),
  /** The magnet is switched on. */
  pull: (k) => {
    k.tone({ wave: 'sawtooth', from: 70, to: 260, long: 1, vol: 0.8, mouth: 480, shake: [16, 18] });
    k.tone({ from: 220, to: 880, long: 0.9, vol: 0.2, shake: [16, 30] });
  },
  aria: (k) => sing(k, [[659, 0, 0.35], [784, 0.3, 0.35], [988, 0.6, 1.3]]),
  act: (k) => sing(k, [[494, 0.3, 0.3], [587, 0.6, 0.3], [740, 0.9, 0.3], [988, 1.2, 1.4]]),
  plate: (k) => {
    boom(k, 0, 0.9);
    for (const f of [196, 523, 987, 1530]) k.tone({ wave: 'triangle', from: f, to: f * 0.97, long: 0.9, vol: 0.25 });
  },
  open: (k) => {
    for (let i = 0; i < 5; i++) k.noise({ type: 'bandpass', from: 2600 + i * 500, q: 7, at: i * 0.05, long: 0.12, vol: 1 });
    for (const f of [146.8, 207.7]) k.tone({ wave: 'sawtooth', from: f, long: 1.1, vol: 0.4, attack: 0.03, mouth: 800, shake: [5, 4] });
    boom(k, 0, 0.8);
  },
  steal: (k) => {
    k.tone({ wave: 'sawtooth', from: 110, to: 440, long: 0.4, vol: 0.5, mouth: 700, shake: [22, 20] });
    for (const f of [311, 440]) k.tone({ wave: 'triangle', from: f, at: 0.38, long: 0.7, vol: 0.3 });
  },
  free: (k) => {
    k.noise({ type: 'bandpass', from: 700, to: 3000, q: 1.6, long: 0.22, vol: 0.9 });
    k.tone({ wave: 'triangle', from: 147, to: 294, long: 0.35, vol: 0.5 });
  },
  charge: (k) => {
    k.tone({ wave: 'sawtooth', from: 90, to: 520, long: 0.9, vol: 0.4, attack: 0.1, mouth: 700, shake: [18, 14] });
    k.tone({ from: 220, to: 880, long: 0.9, vol: 0.1, attack: 0.2 });
  },
  full: (k) => {
    k.tone({ wave: 'sawtooth', from: 82, to: 165, long: 0.35, vol: 0.5, mouth: 900 });
    for (const f of [587, 880]) k.tone({ wave: 'triangle', from: f, long: 0.4, vol: 0.18, attack: 0.002 });
  },
  release: (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 2600, q: 1.2, long: 0.25, vol: 1, attack: 0.03 });
    k.tone({ from: 260, to: 50, long: 0.3, vol: 0.7 });
  },
  // Hard blows are not all the same.
  bang2: (k) => {
    k.tone({ wave: 'triangle', from: 210, to: 36, long: 0.3, vol: 1 });
    k.noise({ type: 'bandpass', from: 2600, to: 320, long: 0.13, vol: 0.9 });
  },
  bang3: (k) => {
    k.tone({ from: 120, to: 34, long: 0.34, vol: 1 });
    k.noise({ from: 2200, to: 110, long: 0.22, vol: 0.8 });
    k.noise({ type: 'highpass', from: 3800, long: 0.03, vol: 0.5 });
  },
  slam: (k) => {
    boom(k, 0, 0.8);
    k.noise({ type: 'bandpass', from: 900, to: 260, q: 2, at: 0.02, long: 0.25, vol: 1 });
  },
  wall: (k) => {
    k.noise({ from: 1500, to: 160, long: 0.3, vol: 1 });
    k.tone({ from: 105, to: 38, long: 0.28, vol: 0.8 });
    for (let i = 0; i < 5; i++) k.noise({ type: 'bandpass', from: 420 + i * 170, q: 5, at: 0.12 + i * 0.07, long: 0.07, vol: 1.1 });
  },
  pit: (k) => {
    k.noise({ type: 'bandpass', from: 2400, to: 500, q: 1.5, long: 0.1, vol: 1.2 });
    boom(k, 0.03, 1);
    for (let i = 0; i < 6; i++) k.noise({ type: 'bandpass', from: 700 - i * 60, q: 4, at: 0.2 + i * 0.09, long: 0.1, vol: 0.8 });
  },
  mend: (k) => {
    k.noise({ from: 160, to: 700, long: 0.35, vol: 0.5, attack: 0.12 });
    k.tone({ from: 90, to: 60, at: 0.33, long: 0.12, vol: 0.5 });
  },
  thread: (k) => {
    k.noise({ type: 'bandpass', from: 5200, to: 1400, q: 3, long: 0.13, vol: 1 });
    k.tone({ wave: 'triangle', from: 1500, to: 420, long: 0.14, vol: 0.25 });
    k.noise({ type: 'bandpass', from: 260, to: 1300, q: 1.2, at: 0.12, long: 0.7, vol: 0.6, attack: 0.3 });
  },
  letgo: (k) => k.noise({ type: 'bandpass', from: 1500, to: 500, q: 1.4, long: 0.35, vol: 0.7, attack: 0.05 }),
  bristle: (k) => {
    k.tone({ wave: 'sawtooth', from: 180, to: 1100, long: 0.75, vol: 0.7, mouth: 900, shake: [42, 60] });
    k.noise({ type: 'highpass', from: 4200, long: 0.7, vol: 0.25, attack: 0.5 });
  },
  pulse: (k) => {
    boom(k, 0, 1);
    zap(k, 0, 0.7);
    k.tone({ from: 700, to: 60, long: 0.45, vol: 0.6 });
  },
  zap: (k) => zap(k, 0, 0.45),
  rumble: (k) => {
    k.tone({ wave: 'sawtooth', from: 34, to: 58, long: 0.95, vol: 1, mouth: 160, shake: [11, 9] });
    k.noise({ from: 130, to: 340, long: 0.9, vol: 1, attack: 0.5 });
  },
  quake: (k) => {
    boom(k, 0, 1);
    boom(k, 0.12, 1);
    k.noise({ from: 900, to: 60, at: 0.05, long: 1.6, vol: 1 });
    for (let i = 0; i < 8; i++) k.noise({ type: 'bandpass', from: 380 + (i % 3) * 210, q: 4, at: 0.25 + i * 0.1, long: 0.12, vol: 0.9 });
  },
  drag: (k) => {
    for (const f of [60, 90.5]) k.tone({ wave: 'sawtooth', from: f, to: f * 5, long: 1.5, vol: 0.6, mouth: 420, shake: [14, 16] });
    k.noise({ type: 'bandpass', from: 300, to: 3600, q: 1.6, long: 1.5, vol: 0.9, attack: 1.1 });
  },
  rain: (k) => {
    k.tone({ from: 300, to: 2200, long: 0.6, vol: 0.35, shake: [18, 40] });
    for (let i = 0; i < 4; i++) k.tone({ from: 1700 - i * 150, to: 260, at: 0.45 + i * 0.16, long: 0.7, vol: 0.13 });
  },
  scrapfall: (k) => {
    boom(k, 0, 0.7);
    for (const f of [180, 433, 790, 1390]) k.tone({ wave: 'triangle', from: f, to: f * 0.93, long: 0.4, vol: 0.22 });
    k.noise({ type: 'bandpass', from: 3100, to: 900, long: 0.2, vol: 0.8 });
  },
  // The power of each hero.
  'force-vanguard': (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 1900, q: 2, long: 0.3, vol: 0.9, attack: 0.05 });
    for (const f of [880, 1330]) k.tone({ wave: 'triangle', from: f, long: 0.35, vol: 0.18, attack: 0.002, shake: [22, 30] });
  },
  'force-thunder': (k) => {
    k.noise({ from: 260, to: 1200, long: 0.35, vol: 1, attack: 0.08 });
    zap(k, 0.04, 0.4);
  },
  'force-venom': (k) => {
    for (const at of [0, 0.08]) k.noise({ type: 'highpass', from: 5200, to: 2200, at, long: 0.09, vol: 0.7 });
    zap(k, 0.05, 0.3);
  },
  'force-deadeye': (k) => {
    k.tone({ wave: 'triangle', from: 190, to: 95, long: 0.18, vol: 0.8, shake: [38, 30] });
    k.noise({ type: 'bandpass', from: 3600, to: 1100, q: 3, at: 0.02, long: 0.2, vol: 0.9 });
  },
  'force-hex': (k) => {
    for (const f of [220, 277, 415]) k.tone({ from: f, to: f * 1.9, long: 0.5, vol: 0.22, attack: 0.08, shake: [7, 14] });
    k.noise({ type: 'bandpass', from: 400, to: 1700, q: 2, long: 0.45, vol: 0.5, attack: 0.2 });
  },
  'force-web': (k) => {
    k.noise({ type: 'bandpass', from: 4600, to: 900, q: 2.5, long: 0.18, vol: 1.1 });
    k.tone({ from: 620, to: 180, long: 0.15, vol: 0.4 });
  },
  // And their finish.
  'finish-titan': (k) => {
    k.noise({ from: 300, to: 3200, long: 0.3, vol: 0.9, attack: 0.1 });
    k.tone({ wave: 'sawtooth', from: 180, to: 1400, long: 0.35, vol: 0.5, mouth: 1300 });
    boom(k, 0.12, 0.9);
  },
  'finish-vanguard': (k) => {
    boom(k, 0, 0.7);
    for (const f of [392, 587, 1174, 1760]) k.tone({ wave: 'triangle', from: f, long: 0.9, vol: 0.24, attack: 0.002 });
  },
  'finish-thunder': (k) => {
    k.noise({ type: 'highpass', from: 2400, long: 0.14, vol: 1 });
    zap(k, 0, 0.7);
    boom(k, 0.05, 1);
    k.noise({ from: 700, to: 50, at: 0.15, long: 1.4, vol: 1 });
  },
  'finish-gamma': (k) => {
    k.tone({ from: 90, to: 22, long: 0.9, vol: 1 });
    boom(k, 0, 1);
    for (let i = 0; i < 7; i++) k.noise({ type: 'bandpass', from: 320 + i * 90, q: 4, at: 0.12 + i * 0.06, long: 0.1, vol: 1 });
  },
  'finish-venom': (k) => {
    for (let i = 0; i < 4; i++) k.noise({ type: 'highpass', from: 6000 - i * 700, to: 2000, at: i * 0.055, long: 0.07, vol: 0.9 });
    k.tone({ from: 140, to: 40, at: 0.2, long: 0.3, vol: 0.9 });
  },
  'finish-deadeye': (k) => {
    for (let i = 0; i < 3; i++) boom(k, i * 0.07, 0.6);
    k.noise({ type: 'bandpass', from: 3000, to: 700, long: 0.3, vol: 0.8 });
  },
  'finish-hex': (k) => {
    for (const f of [311, 370, 466, 622]) k.tone({ wave: 'sawtooth', from: f * 1.5, to: f * 0.5, long: 0.7, vol: 0.3, mouth: 1000, shake: [9, 22] });
    boom(k, 0.08, 0.7);
  },
  'finish-web': (k) => {
    k.noise({ type: 'bandpass', from: 350, to: 2600, q: 1.4, long: 0.35, vol: 1, attack: 0.15 });
    k.noise({ type: 'bandpass', from: 4800, to: 900, q: 3, at: 0.25, long: 0.12, vol: 1 });
    k.tone({ from: 190, to: 50, at: 0.27, long: 0.25, vol: 0.8 });
  },
  // Two powers at once.
  ghost: (k) => {
    for (const f of [208, 247, 311]) k.tone({ from: f * 2, to: f, long: 1.3, vol: 0.28, attack: 0.15, shake: [5, 26] });
    k.noise({ type: 'bandpass', from: 700, to: 2400, q: 5, long: 1.1, vol: 0.7, attack: 0.4 });
  },
  puppet: (k) => {
    for (const [i, f] of [622, 587, 466, 311].entries()) k.tone({ wave: 'triangle', from: f, at: i * 0.12, long: 0.4, vol: 0.4, shake: [6, 9] });
    k.tone({ wave: 'sawtooth', from: 78, to: 74, long: 1, vol: 0.6, mouth: 330 });
  },
  wrap: (k) => {
    for (let i = 0; i < 6; i++) k.noise({ type: 'bandpass', from: 1200 + i * 420, to: 800 + i * 300, q: 4, at: i * 0.07, long: 0.11, vol: 1 });
    k.tone({ from: 320, to: 120, at: 0.4, long: 0.25, vol: 0.6 });
  },
  // The table at the end, line by line.
  place: (k) => {
    k.tone({ from: 120, to: 45, long: 0.22, vol: 0.9 });
    k.noise({ from: 700, to: 120, long: 0.12, vol: 0.5 });
  },
  cheer: (k) => {
    boom(k, 0, 1);
    for (const f of [110, 165, 220, 330]) k.tone({ wave: 'sawtooth', from: f, long: 1.8, vol: 0.24, attack: 0.06, mouth: 800 });
  },
  count: (k) => {
    k.tone({ from: 98, to: 49, long: 0.4, vol: 1 });
    k.noise({ from: 900, to: 100, long: 0.18, vol: 0.5 });
  },
  go: (k) => {
    for (const f of [73.4, 110, 146.8]) k.tone({ wave: 'sawtooth', from: f, long: 0.9, vol: 0.4, mouth: 900 });
    boom(k, 0, 1.1);
  },
  // The harbour and its captain
  thunder: (k) => {
    k.noise({ type: 'highpass', from: 1500, to: 500, at: 0.25, long: 0.3, vol: 0.4 });
    k.noise({ from: 260, to: 42, at: 0.4, long: 3.4, vol: 1.2, attack: 0.15 });
    k.tone({ from: 46, to: 26, at: 0.5, long: 2.4, vol: 0.7, attack: 0.2, shake: [7, 5] });
  },
  surge: (k) => {
    k.noise({ from: 90, to: 1100, long: 2.6, vol: 1.2, attack: 1.4 });
    k.tone({ from: 34, to: 52, long: 2.2, vol: 0.9, attack: 0.8, shake: [6, 5] });
  },
  wash: (k) => {
    k.noise({ from: 2400, to: 300, long: 0.6, vol: 1 });
    k.tone({ from: 130, to: 40, long: 0.3, vol: 0.7 });
  },
  plunge: (k) => {
    k.tone({ from: 190, to: 42, long: 0.4, vol: 0.9 });
    k.noise({ from: 3000, to: 260, long: 0.8, vol: 0.9 });
    for (let i = 0; i < 6; i++) k.tone({ from: 210 + i * 40, to: 420 + i * 70, at: 0.35 + i * 0.09, long: 0.08, vol: 0.2 });
  },
  pier: (k) => {
    for (let i = 0; i < 7; i++) k.noise({ type: 'bandpass', from: 1500 - i * 150, q: 4, at: i * 0.06, long: 0.12, vol: 1.6 });
    k.tone({ wave: 'sawtooth', from: 150, to: 48, long: 0.8, vol: 0.8, mouth: 420, shake: [15, 24] });
    k.noise({ from: 2200, to: 300, at: 0.4, long: 1.1, vol: 0.9 });
  },
  flood: (k) => {
    k.noise({ from: 160, to: 760, long: 3, vol: 1.1, attack: 1 });
    for (const f of [41, 61.7]) k.tone({ wave: 'sawtooth', from: f, long: 2.6, vol: 0.6, attack: 0.5, mouth: 200 });
  },
  horn: (k) => {
    for (const f of [55, 82.6, 110.4]) k.tone({ wave: 'sawtooth', from: f * 0.96, to: f, long: 1.6, vol: 0.55, attack: 0.12, mouth: 420 });
  },
  reach: (k) => {
    k.noise({ type: 'bandpass', from: 240, to: 900, q: 2.5, long: 0.7, vol: 1, attack: 0.4 });
    k.tone({ from: 70, to: 160, long: 0.7, vol: 0.5, attack: 0.3, shake: [13, 14] });
  },
  grab: (k) => {
    k.noise({ type: 'bandpass', from: 1900, to: 400, q: 2, long: 0.18, vol: 1.3 });
    k.tone({ from: 210, to: 60, long: 0.25, vol: 1 });
    k.noise({ type: 'bandpass', from: 600, to: 1300, q: 6, at: 0.1, long: 0.25, vol: 1.2 });
  },
  squeeze: (k) => {
    k.tone({ wave: 'sawtooth', from: 95, to: 130, long: 0.3, vol: 0.6, mouth: 380, shake: [19, 18] });
    k.noise({ type: 'bandpass', from: 900, to: 500, q: 5, long: 0.2, vol: 0.9 });
  },
  arms: (k) => {
    k.tone({ wave: 'sawtooth', from: 38, to: 30, long: 1, vol: 1, mouth: 150, shake: [9, 8] });
    k.noise({ from: 160, to: 420, long: 1, vol: 1, attack: 0.6 });
  },
  arm: (k) => {
    boom(k, 0, 0.7);
    k.noise({ type: 'bandpass', from: 500, to: 2300, q: 2, long: 0.2, vol: 1.1 });
  },
  hoist: (k) => {
    for (let i = 0; i < 6; i++) k.tone({ wave: 'triangle', from: 540 + (i % 2) * 160, at: i * 0.08, long: 0.14, vol: 0.22, attack: 0.002 });
    k.tone({ wave: 'sawtooth', from: 52, to: 88, long: 0.8, vol: 0.8, mouth: 300, shake: [12, 9] });
  },
  swirl: (k) => {
    k.noise({ type: 'bandpass', from: 180, to: 1500, q: 1.6, long: 3.6, vol: 1.4, attack: 2.8 });
    for (const f of [36.7, 55.3]) k.tone({ wave: 'sawtooth', from: f, to: f * 2, long: 3.5, vol: 0.7, attack: 1.2, mouth: 300, shake: [5, 6] });
  },
  geyser: (k) => {
    boom(k, 0, 1.3);
    boom(k, 0.1, 1);
    k.noise({ from: 5200, to: 240, long: 2.2, vol: 1.3 });
  },
  // The fair and its owner
  coaster: (k) => {
    k.noise({ from: 220, to: 1500, q: 1.6, long: 2.4, vol: 1.3, attack: 0.9 });
    for (let i = 0; i < 16; i++) k.noise({ type: 'bandpass', from: 700 + (i % 2) * 260, q: 5, at: i * 0.11, long: 0.05, vol: 0.9 });
    for (const f of [698, 831, 988]) k.tone({ from: f * 0.75, to: f * 1.2, at: 0.5, long: 1.4, vol: 0.05, attack: 0.3, shake: [8, 34] });
  },
  rollout: (k) => {
    for (const at of [0, 0.22, 0.5]) k.tone({ wave: 'triangle', from: 1480 - at * 900, to: 700, at, long: 0.5, vol: 0.28, attack: 0.002 });
    k.tone({ wave: 'sawtooth', from: 210, to: 58, long: 1.8, vol: 1, attack: 0.1, mouth: 420, shake: [11, 40] });
    boom(k, 0.7, 1.2);
  },
  trundle: (k) => {
    boom(k, 0, 0.6);
    k.tone({ wave: 'sawtooth', from: 130, to: 92, long: 0.5, vol: 0.6, mouth: 380, shake: [14, 18] });
  },
  rebound: (k) => {
    boom(k, 0, 1.2);
    for (const f of [92, 217, 349, 611]) k.tone({ wave: 'triangle', from: f, to: f * 0.96, long: 1.6, vol: 0.3, attack: 0.002 });
  },
  whirl: (k) => {
    for (const [i, f] of [494, 587, 740, 988, 1175, 1480].entries()) for (const d of [1, 1.02]) k.tone({ wave: 'triangle', from: f * d, to: f * d * 1.05, at: i * 0.17, long: 0.4, vol: 0.12, attack: 0.02, shake: [9, 14] });
    k.noise({ type: 'bandpass', from: 220, to: 1300, q: 1.6, long: 2.2, vol: 1, attack: 1.5 });
  },
  flung: (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 2400, q: 1.5, long: 0.4, vol: 1.1, attack: 0.08 });
    k.tone({ from: 260, to: 720, long: 0.4, vol: 0.35 });
  },
  gallop: (k) => {
    for (const at of [0, 0.09, 0.2]) k.noise({ type: 'bandpass', from: 520 - at * 700, q: 5, at, long: 0.06, vol: 1.6 });
    k.tone({ wave: 'sawtooth', from: 900, to: 420, long: 0.5, vol: 0.2, attack: 0.05, mouth: 1300, shake: [17, 110] });
  },
  ghosts: (k) => {
    for (const [i, f] of [233, 311, 370].entries()) k.tone({ from: f * 0.7, to: f * 1.6, at: i * 0.25, long: 1.7, vol: 0.26, attack: 0.5, shake: [5, 28] });
    k.noise({ type: 'bandpass', from: 380, to: 1700, q: 5, long: 2, vol: 0.9, attack: 0.8 });
  },
  spook: (k) => {
    for (const f of [415, 440, 587]) k.tone({ from: f * 1.7, to: f * 0.6, long: 0.6, vol: 0.2, attack: 0.02, shake: [13, 50] });
    k.noise({ type: 'bandpass', from: 2400, to: 500, q: 2, long: 0.4, vol: 0.6 });
  },
  spin: (k) => {
    k.tone({ wave: 'sawtooth', from: 65, to: 130, long: 0.6, vol: 0.7, mouth: 420 });
    for (const [i, f] of [392, 466, 554].entries()) k.tone({ wave: 'triangle', from: f, at: i * 0.1, long: 0.3, vol: 0.22, attack: 0.004 });
  },
  /** One nail passes the hand. */
  tock: (k) => {
    k.noise({ type: 'bandpass', from: 1700, q: 7, long: 0.035, vol: 1.5 });
    k.tone({ wave: 'triangle', from: 880, to: 620, long: 0.05, vol: 0.3, attack: 0.001 });
  },
  field: (k) => {
    for (const f of [622, 1245, 1864]) k.tone({ wave: 'triangle', from: f, long: 0.9, vol: 0.18, attack: 0.002 });
    k.tone({ from: 90, to: 50, long: 0.25, vol: 0.8 });
  },
  tilt: (k) => {
    k.tone({ wave: 'sawtooth', from: 340, to: 90, long: 0.6, vol: 0.7, mouth: 600, shake: [18, 60] });
    k.noise({ type: 'bandpass', from: 2200, to: 600, q: 4, long: 0.3, vol: 1.2 });
  },
  // He has lost: a trombone could not say it better.
  blank: (k) => {
    for (const [i, f] of [196, 185, 175, 131].entries()) k.tone({ wave: 'sawtooth', from: f, to: i === 3 ? 104 : f * 0.97, at: i * 0.27, long: i === 3 ? 1.1 : 0.27, vol: 0.62, attack: 0.02, mouth: 620, shake: [6, i === 3 ? 7 : 2] });
    boom(k, 0.81, 0.8);
  },
  cards: (k) => {
    for (let i = 0; i < 7; i++) k.noise({ type: 'bandpass', from: 2300 + i * 260, to: 1100, q: 3, at: i * 0.035, long: 0.07, vol: 1.1 });
  },
  shuffle: (k) => {
    for (let i = 0; i < 12; i++) k.noise({ type: 'bandpass', from: 1500 + i * 110, q: 5, at: i * 0.028, long: 0.03, vol: 0.9 });
  },
  coins: (k) => {
    for (let i = 0; i < 9; i++) k.tone({ wave: 'triangle', from: 1900 + ((i * 7) % 5) * 260, at: i * 0.06, long: 0.3, vol: 0.13, attack: 0.001 });
    k.tone({ from: 70, to: 150, long: 0.6, vol: 0.5, attack: 0.3 });
  },
  coin: (k) => {
    boom(k, 0, 0.5);
    for (const f of [830, 1390, 2210]) k.tone({ wave: 'triangle', from: f, to: f * 0.985, long: 0.6, vol: 0.2, attack: 0.001 });
  },
  fuses: (k) => {
    k.noise({ type: 'highpass', from: 4200, long: 1.4, vol: 0.4, attack: 0.1 });
    for (let i = 0; i < 6; i++) k.tone({ wave: 'square', from: 740 + i * 40, at: i * 0.22, long: 0.05, vol: 0.12 });
  },
  bomb: (k) => {
    boom(k, 0, 1.2);
    k.noise({ from: 3400, to: 120, long: 0.7, vol: 1 });
  },
  drums: (k) => {
    for (let i = 0; i < 4; i++) k.tone({ from: 118, to: 46, at: i * 0.19, long: 0.32, vol: 1.1 }), k.noise({ from: 800, to: 160, at: i * 0.19, long: 0.1, vol: 0.6 });
  },
  drumroll: (k) => {
    for (let i = 0; i < 14; i++) k.noise({ type: 'bandpass', from: 1300, q: 1.2, at: i * 0.036, long: 0.05, vol: 0.4 + i * 0.05 });
  },
  poof: (k) => {
    k.noise({ from: 2600, to: 200, long: 0.7, vol: 1.1 });
    k.tone({ from: 700, to: 90, long: 0.35, vol: 0.5 });
    for (const f of [1245, 1661]) k.tone({ wave: 'triangle', from: f, to: f * 1.4, at: 0.05, long: 0.4, vol: 0.12, attack: 0.002 });
  },
  cars: (k) => {
    for (const f of [98, 131]) k.tone({ wave: 'square', from: f * 0.7, to: f * 1.6, long: 1.1, vol: 0.34, attack: 0.05, mouth: 700, shake: [24, 10] });
    zap(k, 0.1, 0.4);
    k.tone({ wave: 'square', from: 415, at: 0.25, long: 0.18, vol: 0.16 });
  },
  // Every bell in the house
  jackpot: (k) => {
    for (let i = 0; i < 18; i++) k.tone({ wave: 'triangle', from: i % 2 ? 1175 : 1480, at: i * 0.075, long: 0.16, vol: 0.2, attack: 0.001 });
    k.tone({ wave: 'sawtooth', from: 49, to: 196, long: 1.5, vol: 0.8, mouth: 480, shake: [12, 9] });
  },
  payout: (k) => {
    boom(k, 0, 1.4);
    for (const f of [98, 146.8, 233, 311]) k.tone({ wave: 'sawtooth', from: f, long: 1.6, vol: 0.34, attack: 0.02, mouth: 900 });
    for (let i = 0; i < 16; i++) k.tone({ wave: 'triangle', from: 1700 + ((i * 7) % 6) * 240, at: i * 0.07, long: 0.3, vol: 0.12, attack: 0.001 });
  },
  'act-jackpot': (k) => {
    // He laughs, and the organ falls down the stairs.
    for (let i = 0; i < 8; i++) k.tone({ wave: 'sawtooth', from: 235 - i * 9, to: 150 - i * 7, at: 0.25 + i * 0.2, long: 0.17, vol: 1, attack: 0.02, mouth: 640 });
    for (const [i, f] of [784, 740, 622, 554, 466, 392, 311, 233].entries()) k.tone({ wave: 'triangle', from: f, at: i * 0.12, long: 0.35, vol: 0.2, attack: 0.02, shake: [7, 12] });
    boom(k, 0, 1.2);
  },
  'whip-jackpot': (k) => {
    k.tone({ wave: 'sawtooth', from: 80, to: 180, long: 1, vol: 0.8, mouth: 500, shake: [10, 12] });
    k.noise({ type: 'bandpass', from: 400, to: 1600, q: 1.6, at: 1, long: 2, vol: 1.1, attack: 0.5 });
  },
  'sweep-jackpot': (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 2200, q: 2.4, long: 0.32, vol: 1.1, attack: 0.1 });
    k.noise({ type: 'bandpass', from: 1500, q: 7, at: 0.2, long: 0.05, vol: 1.4 });
  },
  'act-kraken': (k) => {
    for (const f of [41.2, 58.3, 82.4]) k.tone({ wave: 'sawtooth', from: f * 1.3, to: f, at: 0.15, long: 2.4, vol: 0.8, attack: 0.1, mouth: 340, shake: [6, 5] });
    k.noise({ type: 'bandpass', from: 420, to: 150, q: 2, at: 0.15, long: 2.2, vol: 1.2, attack: 0.2 });
    boom(k, 0, 1.2);
  },
  'whip-kraken': (k) => {
    k.noise({ type: 'bandpass', from: 160, to: 700, q: 1.4, long: 1.1, vol: 1.1, attack: 0.8 });
    k.noise({ type: 'bandpass', from: 500, to: 1400, q: 1.6, at: 1, long: 2, vol: 1, attack: 0.5 });
  },
  'sweep-kraken': (k) => {
    k.noise({ type: 'bandpass', from: 260, to: 1100, q: 2, long: 0.4, vol: 1.1, attack: 0.12 });
    k.tone({ from: 120, to: 50, at: 0.1, long: 0.25, vol: 0.7 });
  },
} satisfies Record<string, (k: Kit) => void>;
export type NoiseName = keyof typeof NOISES;

/** Where the name of what happens is not the name of the noise; null is silent. */
export const SAME: Record<string, NoiseName | null> = { 'pay-cards': 'cards', 'pay-coins': 'coins', 'pay-bombs': 'fuses', 'pay-drums': 'drums', 'pay-seven': 'jackpot', blast: 'crash', meteor: 'crash', storm: null, net: 'rope', ring: 'pull', whip: 'subway', team: 'ult', rift: null, 'force-titan': null, 'force-gamma': null, 'combo-geist': 'ghost', 'combo-albtraum': 'ghost', 'combo-marionette': 'puppet', 'combo-kokon': 'wrap', 'combo-schleuder': 'fling', 'combo-meteor': 'rumble', force: 'fling', strike: 'miss' };
export function noiseFor(kind: string, id?: string): NoiseName | null {
  const own = `${kind}-${id}`;
  if (own in SAME) return SAME[own]!;
  if (own in NOISES) return own as NoiseName;
  // Two hard blows in a row do not sound alike.
  if (kind === 'bang' && id) return id as NoiseName;
  if (kind in SAME) return SAME[kind]!;
  if (kind === 'combo-beben' || kind === 'combo-donner') return 'boom';
  if (kind === 'combo-spannung' || kind === 'combo-stromnetz') return 'bolt';
  if (kind.startsWith('combo-')) return null;
  return kind in NOISES ? (kind as NoiseName) : null;
}

/** Hears what happens in a battle. */
export class Ears {
  private battle: Battle;
  private read: number;
  private last = new Map<string, number>();
  constructor(b: Battle) {
    this.battle = b;
    this.read = b.log.length;
  }
  /** Everything since the last time. Without a desk it is lost, not saved up. */
  listen(desk: Desk | null) {
    const { log } = this.battle;
    for (; this.read < log.length; this.read++) {
      const s = log[this.read]!;
      const name = noiseFor(s.kind, s.kind === 'bang' ? (['bang', 'bang2', 'bang3'] as const)[Math.floor(Math.random() * 3)] : s.id);
      if (name) this.say(desk, name, s.x, s.size);
    }
  }
  /** The same one not twice within a blink. */
  say(desk: Desk | null, name: NoiseName, x = 0, size = 1) {
    if (!desk) return;
    const { ctx, fx } = desk;
    const t = ctx.currentTime;
    if (t - (this.last.get(name) ?? -1) < 0.07) return;
    this.last.set(name, t);
    const pan = new StereoPannerNode(ctx, { pan: Math.max(-0.7, Math.min(0.7, x / 24)) });
    const loud = new GainNode(ctx, { gain: Math.min(1.1, 0.4 + size * 0.4) });
    loud.connect(pan).connect(fx);
    (NOISES[name] as (k: Kit) => void)(new Kit(ctx, loud, t));
  }
}
