import type { Desk } from '../../lib/sound.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Volley } from './volley.ts';

// Everything that is heard besides the music, made from oscillators and noise.

const crowd = (k: Kit, long: number, vol: number) => {
  k.noise({ type: 'bandpass', from: 700, to: 1300, q: 0.7, long, vol, attack: 0.12 });
  k.noise({ type: 'bandpass', from: 1500, to: 2100, q: 1.2, at: 0.05, long: long * 0.8, vol: vol * 0.6, attack: 0.2 });
};
const whistle = (k: Kit, at: number, long: number) => k.tone({ wave: 'square', from: 2350, to: 2380, at, long, vol: 0.12, attack: 0.01, shake: [32, 120] });

export const NOISES = {
  touch: (k) => {
    k.tone({ from: 330, to: 180, long: 0.1, vol: 0.7 });
    k.noise({ type: 'bandpass', from: 1500, to: 800, long: 0.05, vol: 0.5 });
  },
  smash: (k) => {
    k.tone({ from: 260, to: 70, long: 0.18, vol: 1 });
    k.noise({ type: 'bandpass', from: 2300, to: 600, long: 0.12, vol: 1 });
  },
  block: (k) => {
    k.tone({ from: 200, to: 60, long: 0.25, vol: 1 });
    k.noise({ from: 1800, to: 200, long: 0.2, vol: 0.8 });
    crowd(k, 0.9, 0.35);
  },
  sand: (k) => k.noise({ from: 1500, to: 200, long: 0.3, vol: 0.9 }),
  splat: (k) => {
    k.noise({ from: 2200, to: 150, q: 5, long: 0.45, vol: 1 });
    k.tone({ from: 300, to: 50, long: 0.3, vol: 0.7 });
  },
  hop: (k) => k.noise({ type: 'bandpass', from: 500, to: 1400, long: 0.12, vol: 0.35, attack: 0.03 }),
  dig: (k) => k.noise({ from: 900, to: 2600, long: 0.4, vol: 0.7, attack: 0.05 }),
  net: (k) => k.noise({ type: 'bandpass', from: 900, to: 400, q: 2, long: 0.25, vol: 0.6 }),
  full: (k) => [784, 988, 1319].forEach((from, i) => k.tone({ from, at: i * 0.06, long: 0.2, vol: 0.22 })),
  special: (k) => {
    k.tone({ wave: 'sawtooth', from: 220, to: 1250, long: 0.3, vol: 0.4, mouth: 1100 });
    k.noise({ type: 'highpass', from: 2500, at: 0.12, long: 0.2, vol: 0.3 });
  },
  mishap: (k) => [0, 0.16].forEach((at) => k.tone({ wave: 'square', from: 440, to: 415, at, long: 0.12, vol: 0.2 })),
  gull: (k) => [0, 0.22, 0.4].forEach((at) => k.tone({ wave: 'sawtooth', from: 1500, to: 900, at, long: 0.17, vol: 0.6, mouth: 1700 })),
  ouch: (k) => k.tone({ wave: 'sawtooth', from: 420, to: 170, long: 0.35, vol: 0.5, mouth: 800 }),
  point: (k) => {
    whistle(k, 0, 0.35);
    crowd(k, 1.6, 0.5);
  },
  final: (k) => {
    whistle(k, 0, 0.25);
    whistle(k, 0.35, 0.25);
    whistle(k, 0.7, 0.7);
    crowd(k, 3.2, 0.8);
  },
  whistle: (k) => whistle(k, 0, 0.3),
  tick: (k) => k.tone({ wave: 'triangle', from: 1050, long: 0.05, vol: 0.4 }),
  vote: (k) => k.tone({ from: 520, to: 780, long: 0.12, vol: 0.4 }),
} satisfies Record<string, (k: Kit) => void>;
export type NoiseName = keyof typeof NOISES;

/** What a shout of the game sounds like. Null is silence on purpose. */
export const HEARD: Record<string, NoiseName | null> = {
  touch: 'touch', serve: 'touch', smash: 'smash', block: 'block', sand: 'sand', splat: 'splat', hop: 'hop', land: null, dig: 'dig', leap: 'dig', dive: 'touch', save: 'touch',
  net: 'net', full: 'full', arm: 'special', flutter: 'special', tongue: 'special', trunk: 'special', ram: 'special', fake: 'special', stink: 'special', mishap: 'mishap', gull: 'gull', drop: 'gull', topple: 'ouch', point: 'point', final: 'final',
};

export class Ears {
  private game: Volley | null = null;
  private read = 0;
  private last = new Map<string, number>();
  follow(g: Volley) {
    this.game = g;
    this.read = g.log.length;
  }
  /** Everything since the last time. Without a desk it is lost, not saved up. */
  listen(desk: Desk | null) {
    if (!this.game) return;
    const { log } = this.game;
    for (; this.read < log.length; this.read++) {
      const s = log[this.read]!;
      const name = HEARD[s.kind];
      if (name) this.say(desk, name, s.x, s.size);
    }
  }
  say(desk: Desk | null, name: NoiseName, x = 0, size = 1) {
    if (!desk) return;
    const { ctx, fx } = desk;
    const t = ctx.currentTime;
    if (t - (this.last.get(name) ?? -1) < 0.05) return;
    this.last.set(name, t);
    const loud = new GainNode(ctx, { gain: Math.min(1.1, 0.4 + size * 0.45) });
    loud.connect(new StereoPannerNode(ctx, { pan: Math.max(-0.7, Math.min(0.7, x / 10)) })).connect(fx);
    (NOISES[name] as (k: Kit) => void)(new Kit(ctx, loud, t));
  }
}
