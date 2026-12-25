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
};
const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

function strike(ctx: BaseAudioContext, out: AudioNode, hit: Hit, t: number, step: number) {
  const k = new Kit(ctx, out, t, 1);
  if (hit.voice === 'kick') return k.tone({ from: 130, to: 42, long: 0.2, vol: 0.9 });
  if (hit.voice === 'snare') {
    k.tone({ from: 210, to: 140, long: 0.09, vol: 0.25 });
    return k.noise({ type: 'bandpass', from: 2200, long: 0.13, vol: 0.45 });
  }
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
    o.connect(new GainNode(ctx, { gain: off >= 12 ? 0.3 : 1 })).connect(cut);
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
      this.bus = new GainNode(ctx);
      this.bus.connect(music);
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
  for (const n of tune(JINGLES[name]))
    // A third and a fifth below make it brass. The draw stays alone and sad.
    for (const [voice, down] of name === 'draw' ? ([['tuba', 12], ['lead', 0]] as const) : ([['lead', 0], ['fiddle', 5], ['tuba', 24]] as const))
      strike(ctx, out, { voice, pitch: n.pitch - down, long: n.long, vol: 0.7 }, t + n.at * step, step);
}
