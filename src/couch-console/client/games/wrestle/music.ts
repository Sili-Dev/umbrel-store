import { Kit } from './sounds.ts';
import { JINGLES, score, tune, type Hit, type JingleName, type Song, type SongName, type VoiceName } from './songs.ts';

interface Instrument {
  wave: OscillatorType;
  /** A second oscillator this many semitones away. */
  also?: number;
  attack: number;
  /** Seconds until a held note has died away; 0 holds it. */
  fade: number;
  cut: number;
  vibrato?: number;
  vol: number;
}
const BAND: Record<VoiceName, Instrument> = {
  lead: { wave: 'square', also: 0.08, attack: 0.008, fade: 0, cut: 2600, vibrato: 5, vol: 0.3 },
  fiddle: { wave: 'sawtooth', attack: 0.03, fade: 0, cut: 2900, vibrato: 9, vol: 0.4 },
  accordion: { wave: 'sawtooth', also: 0.13, attack: 0.02, fade: 0, cut: 2200, vol: 0.3 },
  chime: { wave: 'sine', also: 24, attack: 0.002, fade: 0.9, cut: 9000, vol: 0.42 },
  organ: { wave: 'triangle', also: 12, attack: 0.012, fade: 0, cut: 4000, vibrato: 4, vol: 0.42 },
  guitar: { wave: 'sawtooth', also: 0.1, attack: 0.004, fade: 0.35, cut: 1700, vol: 0.55 },
  banjo: { wave: 'sawtooth', attack: 0.002, fade: 0.22, cut: 3400, vol: 0.6 },
  pluck: { wave: 'triangle', attack: 0.002, fade: 0.35, cut: 5000, vol: 0.8 },
  bass: { wave: 'sawtooth', attack: 0.006, fade: 0.5, cut: 520, vol: 0.95 },
  tuba: { wave: 'square', attack: 0.02, fade: 0.45, cut: 420, vol: 0.8 },
  choir: { wave: 'sawtooth', also: 0.14, attack: 0.16, fade: 0, cut: 950, vibrato: 14, vol: 0.6 },
  strings: { wave: 'sawtooth', also: 0.17, attack: 0.22, fade: 0, cut: 1250, vibrato: 6, vol: 0.42 },
  cello: { wave: 'sawtooth', also: 0.06, attack: 0.07, fade: 0, cut: 1100, vibrato: 10, vol: 0.62 },
  horn: { wave: 'sawtooth', also: -12, attack: 0.05, fade: 0, cut: 850, vibrato: 3, vol: 0.7 },
  // A tone that is not quite in it makes it metal.
  bell: { wave: 'sine', also: 18.86, attack: 0.002, fade: 2.4, cut: 7000, vol: 0.5 },
  growl: { wave: 'sawtooth', also: 0.22, attack: 0.008, fade: 0.32, cut: 380, vol: 1.1 },
  pulse: { wave: 'square', attack: 0.004, fade: 0.16, cut: 700, vol: 0.62 },
  drone: { wave: 'sawtooth', also: 0.09, attack: 0.5, fade: 0, cut: 190, vol: 1 },
  stab: { wave: 'sawtooth', also: 0.2, attack: 0.006, fade: 0.28, cut: 1500, vol: 0.7 },
  // A music box and a steam organ, both a little out of tune.
  box: { wave: 'sine', also: 24.28, attack: 0.002, fade: 1.1, cut: 9000, vol: 0.62 },
  steam: { wave: 'triangle', also: 0.24, attack: 0.03, fade: 0, cut: 3000, vibrato: 13, vol: 0.5 },
};
/** The echo of a large, empty room, once for each device. */
const halls = new WeakMap<BaseAudioContext, AudioBuffer>();
export function hall(ctx: BaseAudioContext) {
  let b = halls.get(ctx);
  if (!b) {
    const n = Math.round(ctx.sampleRate * 2.8);
    b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (const side of [0, 1]) {
      const d = b.getChannelData(side);
      let low = 0;
      // Walls swallow the high notes first.
      for (let i = 0; i < n; i++) d[i] = (low += (Math.random() * 2 - 1 - low) * (0.5 - (i / n) * 0.42)) * (1 - i / n) ** 2.6;
    }
    halls.set(ctx, b);
  }
  return b;
}
const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

export function strike(ctx: BaseAudioContext, out: AudioNode, hit: Hit, t: number, step: number) {
  const k = new Kit(ctx, out, t, 1);
  if (hit.voice === 'kick') return k.tone({ from: 130, to: 42, long: 0.2, vol: 0.9 });
  if (hit.voice === 'snare') {
    k.tone({ from: 210, to: 140, long: 0.09, vol: 0.25 });
    return k.noise({ type: 'bandpass', from: 2200, long: 0.13, vol: 0.45 });
  }
  if (hit.voice === 'boom') {
    k.tone({ from: 96, to: 34, long: 0.75, vol: 1.3 });
    return k.noise({ from: 420, to: 70, long: 0.3, vol: 0.7 });
  }
  if (hit.voice === 'clank') {
    for (const f of [311, 743, 1187, 1913]) k.tone({ wave: 'triangle', from: f, to: f * 0.985, long: 0.55, vol: 0.13, attack: 0.002 });
    return k.noise({ type: 'bandpass', from: 2700, q: 3, long: 0.07, vol: 0.4 });
  }
  if (hit.voice === 'tick') return k.noise({ type: 'bandpass', from: 4200, q: 9, long: 0.03, vol: 0.55 });
  if (hit.voice === 'hat') return k.noise({ type: 'highpass', from: 7500, long: 0.045, vol: 0.14 });

  const v = BAND[hit.voice];
  const long = v.fade || hit.long * step * 0.92;
  const top = hit.vol * v.vol;
  const env = new GainNode(ctx, { gain: 0 });
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(top, t + v.attack);
  if (v.fade) env.gain.exponentialRampToValueAtTime(top * 0.002, t + long);
  else env.gain.setTargetAtTime(top * 0.6, t + v.attack, 0.12);
  const end = t + long + (v.fade ? 0 : 0.05);
  if (!v.fade) env.gain.setTargetAtTime(0, t + long, 0.015);
  const cut = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: v.cut, Q: 0.7 });
  cut.connect(env).connect(out);
  for (const off of v.also === undefined ? [0] : [0, v.also]) {
    const o = new OscillatorNode(ctx, { type: v.wave, frequency: hertz(hit.pitch + off) });
    // An octave on top only colours the note.
    o.connect(new GainNode(ctx, { gain: off >= 12 ? 0.3 : off <= -12 ? 0.6 : 1 })).connect(cut);
    if (v.vibrato) {
      const lfo = new OscillatorNode(ctx, { frequency: 5.6 });
      lfo.connect(new GainNode(ctx, { gain: v.vibrato })).connect(o.detune);
      lfo.start(t);
      lfo.stop(end + 0.05);
    }
    o.start(t);
    o.stop(end + 0.05);
  }
}

/** Seconds that are planned ahead, so that a slow picture does not make the music stumble. */
const AHEAD = 0.4;

/** Plays one song at a time. Call `tick` with every picture. */
export class Band<N extends string = SongName> {
  private songs: Record<N, Song>;
  private name: N | null = null;
  private steps: Hit[][] = [];
  private i = 0;
  private next = 0;
  private bus: GainNode | null = null;
  private jingles: GainNode | null = null;

  constructor(songs: Record<N, Song>) {
    this.songs = songs;
  }
  song(name: N | null) {
    if (name === this.name) return;
    this.name = name;
    this.steps = name ? score(this.songs[name]) : [];
    this.i = 0;
    this.next = 0;
    this.hush('bus');
  }
  jingle({ ctx, music }: { ctx: BaseAudioContext; music: AudioNode }, name: JingleName) {
    this.hush('jingles');
    this.jingles = new GainNode(ctx);
    this.jingles.connect(music);
    fanfare(ctx, this.jingles, name, ctx.currentTime + 0.05);
  }
  /** `pace` 1 is as written. */
  tick({ ctx, music }: { ctx: BaseAudioContext; music: AudioNode }, pace = 1) {
    if (!this.name) return;
    if (!this.bus) {
      const { room, loud = 1 } = this.songs[this.name] as Song;
      this.bus = new GainNode(ctx, { gain: loud });
      this.bus.connect(music);
      if (room) this.bus.connect(new ConvolverNode(ctx, { buffer: hall(ctx) })).connect(new GainNode(ctx, { gain: room })).connect(music);
    }
    // At the start, and after the page was in the background.
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    const song: Song = this.songs[this.name];
    const step = 15 / song.bpm / pace;
    for (; this.next < ctx.currentTime + AHEAD; this.next += step) {
      const late = this.i % 2 ? (song.swing ?? 0) * step : 0;
      for (const h of this.steps[this.i]!) strike(ctx, this.bus, h, this.next + late, step);
      this.i = (this.i + 1) % this.steps.length;
    }
  }
  stop() {
    this.song(null);
    this.hush('jingles');
  }
  /** What is planned already must not be heard any more. */
  private hush(which: 'bus' | 'jingles') {
    const g = this[which];
    this[which] = null;
    if (!g) return;
    g.gain.setTargetAtTime(0, g.context.currentTime, 0.04);
    setTimeout(() => g.disconnect(), 400);
  }
}

export function fanfare(ctx: BaseAudioContext, out: AudioNode, name: JingleName, t: number) {
  const step = 15 / 132;
  if (name === 'dawn' || name === 'doom') {
    // Slow, low, and with a drum under every chord.
    for (const n of tune(JINGLES[name])) {
      for (const [voice, down] of [['horn', 0], ['choir', name === 'dawn' ? 5 : 3], ['cello', 12], ['drone', 24]] as const) strike(ctx, out, { voice, pitch: n.pitch - down, long: n.long, vol: 0.55 }, t + n.at * 0.14, 0.14);
      if (n.long > 3) strike(ctx, out, { voice: 'boom', pitch: 0, long: 1, vol: 1 }, t + n.at * 0.14, 0.14);
    }
    return;
  }
  for (const n of tune(JINGLES[name]))
    // A third and a fifth below make it brass. The draw stays alone and sad.
    for (const [voice, down] of name === 'draw' ? ([['tuba', 12], ['lead', 0]] as const) : ([['lead', 0], ['fiddle', 5], ['tuba', 24]] as const))
      strike(ctx, out, { voice, pitch: n.pitch - down, long: n.long, vol: 0.7 }, t + n.at * step, step);
}
