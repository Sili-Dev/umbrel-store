import type { Desk } from '../../lib/sound.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { Game } from './play.ts';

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
  gong: (k) => [0, 0.32].forEach((at) => {
    k.tone({ from: 880, to: 870, at, long: 1.1, vol: 0.45 });
    k.tone({ wave: 'triangle', from: 2217, to: 2200, at, long: 0.6, vol: 0.2 });
  }),
  swish: (k) => k.noise({ type: 'bandpass', from: 900, to: 2600, long: 0.1, vol: 0.3, attack: 0.02 }),
  punch: (k) => {
    k.tone({ from: 190, to: 70, long: 0.1, vol: 0.8 });
    k.noise({ from: 1600, to: 300, long: 0.07, vol: 0.7 });
  },
  wham: (k) => {
    k.tone({ from: 230, to: 45, long: 0.26, vol: 1 });
    k.noise({ from: 2600, to: 200, long: 0.18, vol: 1 });
  },
  guard: (k) => k.noise({ type: 'bandpass', from: 500, to: 260, q: 1.4, long: 0.1, vol: 0.8 }),
  parry: (k) => {
    k.tone({ wave: 'triangle', from: 1175, to: 1568, long: 0.22, vol: 0.4 });
    k.noise({ type: 'bandpass', from: 700, to: 300, long: 0.08, vol: 0.7 });
  },
  count: (k) => k.tone({ wave: 'square', from: 330, to: 262, long: 0.16, vol: 0.28 }),
  rise: (k) => [392, 523, 659].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.07, long: 0.16, vol: 0.35 })),
  puff: (k) => k.noise({ from: 700, to: 250, long: 0.35, vol: 0.4, attack: 0.08 }),
  slap: (k) => {
    k.tone({ wave: 'triangle', from: 820, to: 180, long: 0.09, vol: 1 });
    k.noise({ type: 'bandpass', from: 3200, to: 900, long: 0.1, vol: 0.9 });
  },
  pass: (k) => k.tone({ wave: 'triangle', from: 620, to: 310, long: 0.06, vol: 0.5 }),
  boards: (k) => {
    k.tone({ from: 140, to: 90, long: 0.12, vol: 0.7 });
    k.noise({ from: 900, to: 300, long: 0.09, vol: 0.5 });
  },
  post: (k) => [1318, 1975].forEach((from) => k.tone({ from, to: from * 0.99, long: 0.7, vol: 0.4 })),
  skate: (k) => k.noise({ type: 'highpass', from: 2600, to: 4200, long: 0.2, vol: 0.3, attack: 0.03 }),
  taunt: (k) => [0, 0.14, 0.26].forEach((at, i) => k.tone({ wave: 'sawtooth', from: [260, 330, 240][i]!, to: [210, 300, 150][i]!, at, long: 0.13, vol: 0.5, mouth: [700, 1200, 600][i]! })),
  brawl: (k) => {
    whistle(k, 0, 0.25);
    crowd(k, 2.6, 0.8);
  },
  bounce: (k) => {
    k.tone({ from: 150, to: 80, long: 0.09, vol: 0.8 });
    k.noise({ from: 900, to: 300, long: 0.04, vol: 0.3 });
  },
  rim: (k) => {
    [523, 784].forEach((from) => k.tone({ wave: 'triangle', from, to: from * 0.98, long: 0.3, vol: 0.4 }));
    k.tone({ from: 180, to: 110, long: 0.12, vol: 0.6 });
  },
  dunk: (k) => {
    k.tone({ from: 260, to: 50, long: 0.3, vol: 1 });
    [523, 784].forEach((from) => k.tone({ wave: 'triangle', from, at: 0.04, long: 0.5, vol: 0.4 }));
    crowd(k, 2, 0.8);
  },
  moo: (k) => {
    k.tone({ wave: 'sawtooth', from: 150, to: 175, long: 0.35, vol: 0.6, mouth: 500, attack: 0.05 });
    k.tone({ wave: 'sawtooth', from: 175, to: 105, at: 0.33, long: 0.6, vol: 0.6, mouth: 700 });
  },
  boost: (k) => {
    k.noise({ type: 'bandpass', from: 500, to: 2600, long: 0.35, vol: 0.5, attack: 0.05 });
    [523, 784].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.06, long: 0.12, vol: 0.3 }));
  },
  splash: (k) => {
    k.noise({ from: 3200, to: 300, long: 0.5, vol: 0.8, attack: 0.02 });
    k.tone({ from: 420, to: 90, long: 0.16, vol: 0.5 });
  },
  flop: (k) => {
    k.tone({ wave: 'triangle', from: 700, to: 90, long: 0.13, vol: 1 });
    k.noise({ from: 4200, to: 200, at: 0.02, long: 0.9, vol: 1 });
    crowd(k, 1.3, 0.4);
  },
  board: (k) => k.tone({ wave: 'triangle', from: 110, to: 190, long: 0.35, vol: 0.9, shake: [21, 45] }),
  beat: (k) => k.tone({ wave: 'square', from: 440, long: 0.1, vol: 0.22 }),
  hopp: (k) => k.tone({ wave: 'square', from: 880, long: 0.26, vol: 0.24 }),
  marks: (k) => {
    [0, 0.35, 0.7].forEach((at, i) => k.tone({ wave: 'triangle', from: [523, 659, 784][i]!, at: at + 0.4, long: 0.2, vol: 0.4 }));
    crowd(k, 2.2, 0.55);
  },
  belly: (k) => {
    k.tone({ from: 170, to: 60, long: 0.3, vol: 1, shake: [26, 40] });
    k.noise({ from: 700, to: 150, long: 0.12, vol: 0.6 });
  },
  drum: (k) => [0, 0.22, 0.36].forEach((at) => {
    k.tone({ from: 150, to: 58, at, long: 0.32, vol: 1 });
    k.noise({ from: 900, to: 200, at, long: 0.05, vol: 0.5 });
  }),
  pillow: (k) => k.noise({ from: 900, to: 180, long: 0.13, vol: 0.7, attack: 0.01 }),
  rubble: (k) => {
    k.noise({ from: 500, to: 80, long: 0.7, vol: 1, attack: 0.03 });
    [0.05, 0.17, 0.32].forEach((at) => k.tone({ from: 120, to: 55, at, long: 0.12, vol: 0.7 }));
  },
  fallen: (k) => {
    k.tone({ wave: 'triangle', from: 900, to: 220, long: 0.4, vol: 0.5 });
    crowd(k, 1.4, 0.6);
  },
  heave: (k) => k.noise({ type: 'bandpass', from: 1100, to: 500, q: 1.5, long: 0.12, vol: 0.6 }),
  wriggle: (k) => k.tone({ wave: 'triangle', from: 300, to: 460, long: 0.07, vol: 0.35 }),
  throw: (k) => k.noise({ type: 'bandpass', from: 700, to: 1900, long: 0.13, vol: 0.35, attack: 0.03 }),
  snow: (k) => k.noise({ from: 1400, to: 250, long: 0.14, vol: 0.8 }),
  form: (k) => [0, 0.06].forEach((at) => k.noise({ type: 'bandpass', from: 1900, to: 1200, q: 2, at, long: 0.05, vol: 0.4 })),
  freeze: (k) => {
    [1568, 1319, 1047, 784].forEach((from, i) => k.tone({ wave: 'triangle', from, at: i * 0.07, long: 0.3, vol: 0.3 }));
    k.noise({ from: 1200, to: 150, long: 0.4, vol: 0.9 });
  },
  horn: (k) => [233, 294, 349].forEach((from) => k.tone({ wave: 'sawtooth', from, long: 1.3, vol: 0.28, mouth: 1200, attack: 0.03 })),
  goal: (k) => {
    [233, 294, 349].forEach((from) => k.tone({ wave: 'sawtooth', from, long: 1.5, vol: 0.28, mouth: 1200, attack: 0.03 }));
    crowd(k, 2.4, 0.8);
  },
  grind: (k) => {
    k.noise({ type: 'bandpass', from: 2400, to: 3400, q: 3, long: 0.6, vol: 0.5, attack: 0.02 });
    k.tone({ wave: 'triangle', from: 1400, to: 1250, long: 0.25, vol: 0.25 });
  },
  tick: (k) => k.tone({ wave: 'triangle', from: 1050, long: 0.05, vol: 0.4 }),
  vote: (k) => k.tone({ from: 520, to: 780, long: 0.12, vol: 0.4 }),
} satisfies Record<string, (k: Kit) => void>;
export type NoiseName = keyof typeof NOISES;

/** What a shout of the game sounds like. Null is silence on purpose. */
export const HEARD: Record<string, NoiseName | null> = {
  touch: 'touch', serve: 'touch', smash: 'smash', block: 'block', sand: 'sand', splat: 'splat', hop: 'hop', land: null, dig: 'dig', leap: 'dig', dive: 'touch', save: 'touch',
  net: 'net', full: 'full', arm: 'special', flutter: 'special', tongue: 'special', trunk: 'special', ram: 'special', fake: 'special', stink: 'special', mishap: 'mishap', gull: 'gull', drop: 'gull', topple: 'ouch', point: 'point', final: 'final',
  bell: 'gong', dodge: 'swish', ropes: 'net', slip: 'ouch', puff: 'puff', swish: 'swish', whiff: null, parry: 'parry', loaded: 'tick', combo: 'point', stale: null, guard: 'guard', crack: 'splat', hit: 'punch', wham: 'wham', down: 'wham', rise: 'rise', count: 'count', out: 'gong', spray: 'special', cloud: 'special', trick: 'special', puffcloud: 'puff',
  whistle: 'whistle', horn: 'horn', bump: 'wham', boards: 'boards', rush: 'skate', pass: 'pass', direct: 'slap', slap: 'slap', steal: 'pass', check: 'wham', blocked: 'guard', post: 'post', goal: 'goal', taunt: 'taunt', brawl: 'brawl', bench: 'whistle',
  moo: 'moo', gate: 'boost', crash: 'wham', stunt: 'rise', fly: 'swish', knock: 'point', home: 'point',
  splash: 'splash', flop: 'flop', bomb: 'flop', jump: 'board', beat: 'beat', hopp: 'hopp', twist: 'swish', marks: 'marks', replay: 'puff',
  grind: 'grind', great: 'goal', wobble: 'ouch', cheer: 'heave', next: 'hopp', mark: 'beat', vote: 'vote',
  bush: 'sand',
  gong: 'drum', rubble: 'rubble', ringout: 'fallen', clash: 'belly', pillow: 'pillow', wriggle: 'wriggle', brace: 'guard', stomp: 'wham', heave: 'heave', hauruck: 'boost', poof: 'snow',
  bounce: 'bounce', fence: 'net', rim: 'rim', dunk: 'dunk', shoot: 'throw', catch: 'pass', trip: 'ouch', hot: 'rise', throw: 'throw', empty: null, form: 'form', crumble: 'snow', snow: 'snow', freeze: 'freeze', thaw: 'rise',
};

export class Ears {
  private game: Game | null = null;
  private read = 0;
  private last = new Map<string, number>();
  follow(g: Game) {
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
