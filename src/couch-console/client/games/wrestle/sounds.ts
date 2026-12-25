import { CHARS } from './chars.ts';
import type { Cue } from './ears.ts';

// Every sound is made of a few oscillators and noise, so there are no files to load.

let hiss: { rate: number; data: AudioBuffer } | null = null;
function noiseOf(ctx: BaseAudioContext) {
  if (hiss?.rate !== ctx.sampleRate) {
    const data = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = data.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    hiss = { rate: ctx.sampleRate, data };
  }
  return hiss.data;
}

interface Tone {
  wave?: OscillatorType;
  /** Hertz at the start and at the end. */
  from: number;
  to?: number;
  /** Seconds from now, and how long. */
  at?: number;
  long: number;
  vol?: number;
  attack?: number;
  /** Trembles: times a second, and how far in Hertz. */
  shake?: [number, number];
  /** Lets through what is around this frequency. */
  mouth?: number;
}
interface Hiss {
  type?: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
  at?: number;
  long: number;
  vol?: number;
  attack?: number;
}

/** The tools a sound is made with. `dice` makes no two of them quite the same. */
export class Kit {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  readonly t: number;
  readonly dice: number;
  constructor(ctx: BaseAudioContext, out: AudioNode, t: number, dice = 0.94 + Math.random() * 0.12) {
    this.ctx = ctx;
    this.out = out;
    this.t = t;
    this.dice = dice;
  }
  /** A blow dies away at once; a voice or a gust (`held`) stays until shortly before the end. */
  private envelope(t: number, long: number, vol: number, attack: number, held: boolean) {
    const g = new GainNode(this.ctx, { gain: 0 });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    if (held) g.gain.linearRampToValueAtTime(vol * 0.6, t + Math.max(attack, long * 0.75));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(long, attack + 0.01));
    g.connect(this.out);
    return g;
  }
  tone({ wave = 'sine', from, to = from, at = 0, long, vol = 0.5, attack = 0.004, shake, mouth }: Tone) {
    const t = this.t + at;
    const o = new OscillatorNode(this.ctx, { type: wave });
    o.frequency.setValueAtTime(from * this.dice, t);
    o.frequency.exponentialRampToValueAtTime(to * this.dice, t + long);
    if (shake) {
      const lfo = new OscillatorNode(this.ctx, { frequency: shake[0] });
      lfo.connect(new GainNode(this.ctx, { gain: shake[1] })).connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + long);
    }
    const env = this.envelope(t, long, vol, attack, mouth !== undefined);
    if (mouth) o.connect(new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: mouth, Q: 1.6 })).connect(env);
    else o.connect(env);
    o.start(t);
    o.stop(t + long + 0.02);
  }
  noise({ type = 'lowpass', from, to = from, q = 0.8, at = 0, long, vol = 0.5, attack = 0.003 }: Hiss) {
    const t = this.t + at;
    const s = new AudioBufferSourceNode(this.ctx, { buffer: noiseOf(this.ctx), loop: true });
    const f = new BiquadFilterNode(this.ctx, { type, Q: q });
    f.frequency.setValueAtTime(from * this.dice, t);
    f.frequency.exponentialRampToValueAtTime(to * this.dice, t + long);
    s.connect(f).connect(this.envelope(t, long, vol, attack, attack > 0.01));
    s.start(t, Math.random());
    s.stop(t + long + 0.02);
  }
}

const bell = (k: Kit, at: number, vol = 0.4) => {
  for (const [f, v, long] of [[820, 1, 1.3], [1640, 0.5, 0.9], [2263, 0.45, 0.7], [3460, 0.25, 0.4]] as const) k.tone({ from: f, at, long, vol: vol * v, attack: 0.002 });
  k.noise({ type: 'highpass', from: 4000, at, long: 0.03, vol: vol * 0.5 });
};

const SOUNDS = {
  // Blows
  smack: (k) => {
    k.noise({ type: 'bandpass', from: 1900, to: 700, long: 0.09, vol: 0.9 });
    k.tone({ from: 240, to: 90, long: 0.1, vol: 0.5 });
  },
  thud: (k) => {
    k.tone({ from: 170, to: 45, long: 0.2, vol: 0.8 });
    k.noise({ from: 700, to: 150, long: 0.12, vol: 0.5 });
  },
  swish: (k) => k.noise({ type: 'bandpass', from: 900, to: 2600, q: 1.5, long: 0.14, vol: 0.6, attack: 0.05 }),
  whoosh: (k) => k.noise({ type: 'bandpass', from: 350, to: 1700, q: 1.3, long: 0.32, vol: 1, attack: 0.14 }),
  boom: (k) => {
    k.tone({ from: 120, to: 32, long: 0.5, vol: 1 });
    k.noise({ from: 900, to: 80, long: 0.35, vol: 0.7 });
  },
  blast: (k) => {
    k.noise({ from: 5000, to: 60, long: 1.2, vol: 1 });
    k.tone({ from: 110, to: 25, long: 0.9, vol: 1 });
    k.noise({ type: 'highpass', from: 2500, long: 0.12, vol: 0.5 });
  },
  clonk: (k) => {
    for (const f of [410, 987, 1530]) k.tone({ wave: 'triangle', from: f, to: f * 0.98, long: 0.32, vol: 0.32 });
    k.noise({ type: 'highpass', from: 3000, long: 0.03, vol: 0.4 });
  },
  squeak: (k) => {
    // The rubber chicken: in, and out again.
    k.tone({ wave: 'sawtooth', from: 720, to: 1500, long: 0.13, vol: 0.5, mouth: 1700 });
    k.tone({ wave: 'sawtooth', from: 1350, to: 560, at: 0.13, long: 0.2, vol: 0.5, mouth: 1500, shake: [38, 90] });
  },
  break: (k) => {
    for (let i = 0; i < 5; i++) k.noise({ type: 'bandpass', from: 1200 + i * 500, q: 5, at: i * 0.035, long: 0.09, vol: 1.8 });
  },
  stars: (k) => {
    for (let i = 0; i < 6; i++) k.tone({ from: [1568, 2093, 1760][i % 3]!, at: 0.12 + i * 0.09, long: 0.13, vol: 0.2 });
  },
  squash: (k) => {
    k.noise({ from: 1500, to: 200, long: 0.35, q: 6, vol: 0.8 });
    k.tone({ from: 300, to: 60, long: 0.3, vol: 0.6 });
  },

  // Moving
  hop: (k) => k.tone({ wave: 'triangle', from: 230, to: 520, long: 0.13, vol: 0.26 }),
  land: (k) => {
    k.tone({ from: 110, to: 45, long: 0.16, vol: 0.7 });
    k.noise({ from: 450, to: 120, long: 0.1, vol: 0.4 });
  },
  rope: (k) => k.tone({ wave: 'sawtooth', from: 130, to: 115, long: 0.5, vol: 0.5, shake: [21, 26], mouth: 420 }),
  grab: (k) => {
    k.noise({ type: 'bandpass', from: 600, to: 1300, q: 1.5, long: 0.09, vol: 0.6 });
    k.tone({ from: 170, to: 260, long: 0.09, vol: 0.4 });
  },
  cling: (k) => k.tone({ wave: 'triangle', from: 950, to: 620, long: 0.22, vol: 0.3, shake: [30, 60] }),
  slip: (k) => {
    k.tone({ wave: 'triangle', from: 420, to: 1700, long: 0.3, vol: 0.35 });
    k.tone({ from: 1700, to: 260, at: 0.32, long: 0.35, vol: 0.25 });
  },

  // Items
  take: (k) => {
    k.tone({ wave: 'triangle', from: 660, long: 0.08, vol: 0.3 });
    k.tone({ wave: 'triangle', from: 990, at: 0.07, long: 0.14, vol: 0.3 });
  },
  munch: (k) => {
    for (const at of [0, 0.15, 0.3]) k.noise({ type: 'bandpass', from: 1300, to: 500, q: 2, at, long: 0.12, vol: 1.6 });
  },
  grow: (k) => {
    k.tone({ wave: 'sawtooth', from: 90, to: 420, long: 0.7, vol: 0.5, mouth: 600, shake: [11, 22] });
    k.noise({ type: 'highpass', from: 5000, long: 0.5, vol: 0.12, attack: 0.05 });
  },
  tick: (k) => k.tone({ wave: 'square', from: 1900, long: 0.03, vol: 0.14 }),

  // Specials
  tongue: (k) => {
    k.tone({ from: 240, to: 1300, long: 0.16, vol: 0.45 });
    k.tone({ from: 1200, to: 200, at: 0.18, long: 0.2, vol: 0.35 });
    k.noise({ type: 'bandpass', from: 2300, q: 2, at: 0.16, long: 0.05, vol: 0.7 });
  },
  stampede: (k) => {
    for (let i = 0; i < 9; i++) k.tone({ from: 115, to: 48, at: i * 0.095, long: 0.09, vol: i % 2 ? 0.5 : 0.8 });
  },
  puff: (k) => k.noise({ type: 'bandpass', from: 2400, to: 500, long: 0.28, vol: 0.5, attack: 0.02 }),
  dig: (k) => {
    k.noise({ from: 420, to: 1100, long: 0.4, q: 4, vol: 0.8, attack: 0.05 });
    k.tone({ from: 75, to: 130, long: 0.35, vol: 0.5, shake: [17, 20] });
  },
  fart: (k) => {
    k.tone({ wave: 'sawtooth', from: 125, to: 68, long: 0.75, vol: 1, shake: [27, 30], mouth: 260 });
    k.tone({ wave: 'square', from: 92, to: 150, at: 0.68, long: 0.17, vol: 0.5, shake: [34, 25], mouth: 380 });
  },
  water: (k) => {
    k.noise({ type: 'bandpass', from: 1500, to: 2600, long: 1.15, vol: 0.7, attack: 0.18 });
    for (let i = 0; i < 7; i++) k.tone({ from: 500 + (i * 317) % 600, to: 1300, at: 0.25 + i * 0.12, long: 0.06, vol: 0.14 });
  },
  flap: (k) => {
    for (let i = 0; i < 7; i++) k.noise({ type: 'bandpass', from: 750, to: 300, at: i * 0.075, long: 0.06, vol: 0.7 });
    for (const [i, at] of [0, 0.14, 0.27].entries()) k.tone({ wave: 'sawtooth', from: 620, to: i === 2 ? 1050 : 480, at, long: i === 2 ? 0.26 : 0.09, vol: 0.55, mouth: 1300 });
  },
  slide: (k) => {
    k.noise({ type: 'bandpass', from: 2800, to: 1100, q: 1.4, long: 1.2, vol: 0.35, attack: 0.1 });
    k.tone({ from: 480, to: 1150, long: 0.45, vol: 0.2 });
  },

  // The maps
  crack: (k) => {
    for (const at of [0, 0.05, 0.13, 0.3]) k.noise({ type: 'highpass', from: 1700, at, long: 0.05, vol: 0.7 });
    k.tone({ from: 700, to: 130, at: 0.05, long: 0.45, vol: 0.25 });
  },
  horn: (k) => {
    for (const at of [0, 0.32]) for (const f of [311, 392]) k.tone({ wave: 'sawtooth', from: f, at, long: at ? 0.6 : 0.24, vol: 0.3, attack: 0.02, mouth: 900 });
  },
  zoom: (k) => k.noise({ type: 'bandpass', from: 1500, to: 280, long: 0.7, vol: 0.8, attack: 0.22 }),
  hiss: (k) => k.noise({ type: 'highpass', from: 2600, to: 5200, long: 1.1, vol: 0.22, attack: 0.7 }),
  press: (k) => {
    k.tone({ from: 85, to: 28, long: 0.6, vol: 1 });
    for (const f of [233, 611, 1180]) k.tone({ wave: 'triangle', from: f, long: 0.5, vol: 0.25 });
    k.noise({ from: 2500, to: 200, long: 0.25, vol: 0.7 });
  },
  splash: (k) => {
    k.noise({ from: 700, to: 3800, long: 0.16, vol: 0.6, attack: 0.03 });
    k.noise({ type: 'bandpass', from: 2600, to: 500, at: 0.12, long: 0.8, vol: 0.7 });
  },
  sizzle: (k) => {
    k.noise({ type: 'highpass', from: 6000, to: 2200, long: 1.1, vol: 0.45, attack: 0.03 });
    k.tone({ from: 130, to: 60, long: 0.4, vol: 0.4, shake: [15, 30] });
  },
  grinder: (k) => {
    k.tone({ wave: 'sawtooth', from: 72, to: 58, long: 1, vol: 0.9, shake: [19, 26], mouth: 300 });
    k.noise({ from: 900, to: 300, q: 5, long: 0.9, vol: 0.5 });
  },
  cannon: (k) => {
    k.tone({ from: 140, to: 30, long: 0.7, vol: 1 });
    k.noise({ from: 2600, to: 90, long: 0.6, vol: 0.9 });
  },
  bumper: (k) => {
    k.tone({ wave: 'square', from: 880, to: 1320, long: 0.12, vol: 0.22 });
    k.tone({ wave: 'triangle', from: 1760, at: 0.03, long: 0.3, vol: 0.3, attack: 0.002 });
    k.tone({ from: 190, to: 70, long: 0.12, vol: 0.6 });
  },
  flip: (k) => {
    k.tone({ from: 260, to: 80, long: 0.09, vol: 0.7 });
    k.noise({ type: 'bandpass', from: 1500, to: 600, q: 2, long: 0.07, vol: 0.9 });
  },
  /** The ball is lost. */
  drain: (k) => {
    for (const [i, f] of [660, 520, 390, 260].entries()) k.tone({ wave: 'square', from: f, to: f * 0.94, at: i * 0.13, long: 0.14, vol: 0.2 });
  },
  crash: (k) => {
    k.tone({ from: 95, to: 35, at: 0.35, long: 0.4, vol: 0.7 });
    for (const at of [0.35, 0.44, 0.58]) k.noise({ type: 'bandpass', from: 1600, to: 600, q: 2, at, long: 0.13, vol: 0.5 });
  },

  // The match
  count: (k) => k.tone({ wave: 'square', from: 440, long: 0.16, vol: 0.2 }),
  gong: (k) => bell(k, 0),
  /** The round is over: three strokes, and the crowd. */
  final: (k) => {
    for (const at of [0, 0.22, 0.44]) bell(k, at);
    k.noise({ type: 'bandpass', from: 900, to: 1300, q: 0.7, at: 0.2, long: 3, vol: 0.4, attack: 0.7 });
    k.noise({ type: 'bandpass', from: 2100, to: 1700, q: 1.2, at: 0.3, long: 2.6, vol: 0.2, attack: 0.9 });
  },
} satisfies Record<string, (k: Kit) => void>;
export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

/** A voice: syllables from one pitch to another, and how the mouth is shaped. */
interface Voice {
  wave: OscillatorType;
  mouth: number;
  shake?: [number, number];
  says: [from: number, to: number, long: number][];
}
const VOICES: Record<string, Voice> = {
  kalle: { wave: 'sawtooth', mouth: 750, shake: [42, 45], says: [[150, 210, 0.13], [170, 330, 0.2]] },
  bertha: { wave: 'sawtooth', mouth: 330, shake: [24, 14], says: [[95, 125, 0.22], [120, 70, 0.4]] },
  fiete: { wave: 'triangle', mouth: 1300, says: [[700, 1150, 0.09], [760, 1300, 0.09], [900, 560, 0.22]] },
  haihold: { wave: 'sawtooth', mouth: 480, shake: [13, 12], says: [[110, 190, 0.18], [190, 95, 0.42]] },
  paul: { wave: 'square', mouth: 900, says: [[420, 520, 0.08], [500, 330, 0.24]] },
  moni: { wave: 'sawtooth', mouth: 1150, shake: [29, 38], says: [[330, 640, 0.18], [680, 560, 0.48]] },
  harry: { wave: 'sawtooth', mouth: 1400, says: [[560, 470, 0.08], [560, 470, 0.08], [620, 1080, 0.28]] },
  inge: { wave: 'square', mouth: 820, shake: [33, 40], says: [[290, 350, 0.14], [360, 270, 0.32]] },
};
const MOODS = { ko: { high: 0.85, slow: 1.25, sag: 0.7 }, fall: { high: 1.25, slow: 2.3, sag: 0.42 }, win: { high: 1.15, slow: 1, sag: 1.1 } };

function cry(k: Kit, char: number, mood: keyof typeof MOODS) {
  const v = VOICES[CHARS[char]!.id]!;
  const m = MOODS[mood];
  let at = 0;
  v.says.forEach(([from, to, long], i) => {
    // The last syllable tells how it went.
    const end = i === v.says.length - 1;
    const l = end ? long * m.slow : long;
    k.tone({ wave: v.wave, from: from * m.high, to: to * m.high * (end ? m.sag : 1), at, long: l, vol: 0.95, attack: 0.015, mouth: v.mouth, ...(v.shake && { shake: v.shake }) });
    at += l * 0.85;
  });
}

export function play(ctx: BaseAudioContext, out: AudioNode, cue: Cue, t = ctx.currentTime) {
  const pan = new StereoPannerNode(ctx, { pan: Math.max(-0.7, Math.min(0.7, cue.x / 14)) });
  const loud = new GainNode(ctx, { gain: 'cry' in cue ? 1 : Math.min(1.2, 0.45 + cue.size * 0.55) });
  loud.connect(pan).connect(out);
  const k = new Kit(ctx, loud, t);
  if ('cry' in cue) cry(k, cue.cry, cue.mood);
  else SOUNDS[cue.name](k);
}

/** Plays cues, but the same one not twice within a blink. */
export class Speaker {
  private last = new Map<string, number>();
  play({ ctx, fx }: { ctx: BaseAudioContext; fx: AudioNode }, cue: Cue) {
    const key = 'cry' in cue ? `cry${cue.cry}` : cue.name;
    const t = ctx.currentTime;
    if (t - (this.last.get(key) ?? -1) < 0.06) return;
    this.last.set(key, t);
    play(ctx, fx, cue, t);
  }
}
