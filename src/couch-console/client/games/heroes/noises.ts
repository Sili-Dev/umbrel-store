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
  dodge: (k) => k.tone({ wave: 'triangle', from: 700, to: 1500, long: 0.16, vol: 0.3 }),
  miss: (k) => k.noise({ type: 'bandpass', from: 900, to: 2600, q: 1.5, long: 0.14, vol: 0.5, attack: 0.05 }),
  hop: (k) => k.tone({ wave: 'triangle', from: 230, to: 520, long: 0.13, vol: 0.22 }),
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
  warp: (k) => k.tone({ from: 260, to: 1900, long: 0.35, vol: 0.3, shake: [24, 60] }),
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
    for (const at of [0, 0.3, 0.6]) k.tone({ wave: 'square', from: 740, to: 560, at, long: 0.22, vol: 0.16 });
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
    k.tone({ wave: 'sawtooth', from: 40, to: 240, long: 0.7, vol: 0.6, mouth: 420 });
    for (const [i, f] of [523, 659, 784, 1047].entries()) k.tone({ wave: 'triangle', from: f, at: 0.3 + i * 0.06, long: 0.6, vol: 0.2 });
  },
  sap: (k) => {
    for (let i = 0; i < 4; i++) k.tone({ from: 440 * 1.25 ** i, to: 560 * 1.25 ** i, at: i * 0.06, long: 0.16, vol: 0.24 });
    k.noise({ type: 'highpass', from: 5000, long: 0.25, vol: 0.12 });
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
    boom(k, 0.02, 0.8);
    k.tone({ wave: 'square', from: 392, to: 784, long: 0.2, vol: 0.18 });
  },
  ult: (k) => {
    for (const [i, f] of [262, 392, 523, 784].entries()) k.tone({ wave: 'sawtooth', from: f, at: i * 0.05, long: 0.9 - i * 0.05, vol: 0.3, attack: 0.02, mouth: 1200 });
    boom(k, 0.15, 1);
  },
  combo: (k) => {
    for (const [i, f] of [523, 659, 784, 1047, 1319].entries()) k.tone({ wave: 'square', from: f, at: i * 0.045, long: 0.3, vol: 0.14 });
    boom(k, 0.1, 0.9);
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
    for (const [i, f] of [392, 523, 659, 784].entries()) k.tone({ wave: 'triangle', from: f, at: i * 0.07, long: 0.5, vol: 0.3 });
  },
  steal: (k) => {
    k.tone({ from: 300, to: 1200, long: 0.4, vol: 0.4 });
    for (const f of [880, 1320]) k.tone({ wave: 'triangle', from: f, at: 0.38, long: 0.4, vol: 0.3 });
  },
  free: (k) => {
    for (const [i, f] of [523, 784, 1047].entries()) k.tone({ wave: 'triangle', from: f, at: i * 0.08, long: 0.35, vol: 0.32 });
  },
  charge: (k) => {
    k.tone({ wave: 'sawtooth', from: 90, to: 520, long: 0.9, vol: 0.4, attack: 0.1, mouth: 700, shake: [18, 14] });
    k.tone({ from: 220, to: 880, long: 0.9, vol: 0.1, attack: 0.2 });
  },
  full: (k) => {
    for (const f of [1047, 1568]) k.tone({ wave: 'triangle', from: f, long: 0.3, vol: 0.28, attack: 0.002 });
  },
  release: (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 2600, q: 1.2, long: 0.25, vol: 1, attack: 0.03 });
    k.tone({ from: 260, to: 50, long: 0.3, vol: 0.7 });
  },
  count: (k) => k.tone({ wave: 'square', from: 440, long: 0.16, vol: 0.18 }),
  go: (k) => {
    for (const f of [440, 660, 880]) k.tone({ wave: 'square', from: f, long: 0.5, vol: 0.12 });
    boom(k, 0, 0.6);
  },
} satisfies Record<string, (k: Kit) => void>;
export type NoiseName = keyof typeof NOISES;

/** Where the name of what happens is not the name of the noise; null is silent. */
export const SAME: Record<string, NoiseName | null> = { blast: 'crash', meteor: 'crash', storm: null, net: 'rope', ring: 'pull', whip: 'subway', team: 'combo' };
export function noiseFor(kind: string): NoiseName | null {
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
      const name = noiseFor(s.kind);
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
