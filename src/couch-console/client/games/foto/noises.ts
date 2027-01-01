import { sound } from '../../lib/sound.ts';
import { Kit } from '../wrestle/sounds.ts';

const NOISES = {
  tick: (k: Kit) => k.tone({ wave: 'square', from: 1100, to: 700, long: 0.03, vol: 0.2 }),
  /** The shutter of an old camera. */
  snap: (k: Kit) => [0, 0.09].forEach((at) => {
    k.noise({ type: 'bandpass', from: 2600, to: 900, at, long: 0.06, vol: 0.9 });
    k.tone({ from: 240, to: 110, at, long: 0.05, vol: 0.5 });
  }),
  tip: (k: Kit) => k.tone({ wave: 'triangle', from: 420, to: 640, long: 0.09, vol: 0.4 }),
  drum: (k: Kit) => Array.from({ length: 22 }, (_, i) => k.noise({ type: 'bandpass', from: 420, to: 300, at: i * 0.1, long: 0.07, vol: 0.15 + i * 0.02 })),
  solved: (k: Kit) => [523, 659, 784, 1047].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.09, long: 0.35, vol: 0.4 })),
  win: (k: Kit) => [523, 523, 523, 698, 880, 1047].forEach((from, i) => k.tone({ wave: 'triangle', from, at: [0, 0.14, 0.28, 0.42, 0.7, 0.98][i]!, long: 0.5, vol: 0.45 })),
};

export function play(name: keyof typeof NOISES) {
  const { desk } = sound;
  if (desk) NOISES[name](new Kit(desk.ctx, desk.fx, desk.ctx.currentTime, 1));
}
