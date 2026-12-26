import type { Desk } from '../../lib/sound.ts';
import { Kit } from '../wrestle/sounds.ts';
import type { PlaceId } from './villains.ts';

// What a place sounds like while nobody hits anybody.

interface Bed {
  type: BiquadFilterType;
  at: number;
  q?: number;
  vol: number;
  /** Comes and goes: how often a second, and how much of it. */
  swell?: [number, number];
}
interface Far {
  /** Seconds from one to the next, at least and at most. */
  every: [number, number];
  play: (k: Kit) => void;
}
const BEDS: Record<PlaceId, Bed[]> = {
  // Rain, and the city that never stops humming.
  broadway: [{ type: 'highpass', at: 3800, vol: 0.022 }, { type: 'lowpass', at: 150, vol: 0.34, swell: [0.07, 0.3] }],
  // Rain, wind in the ropes, and the swell against the quay.
  harbour: [{ type: 'highpass', at: 3200, vol: 0.026 }, { type: 'bandpass', at: 520, q: 3.5, vol: 0.2, swell: [0.13, 0.7] }, { type: 'lowpass', at: 340, vol: 0.4, swell: [0.17, 0.75] }],
  // Wind in the bare trees, and something large that breathes below.
  fair: [{ type: 'bandpass', at: 640, q: 5, vol: 0.22, swell: [0.09, 0.8] }, { type: 'lowpass', at: 120, vol: 0.42, swell: [0.21, 0.5] }],
};
const FARS: Record<PlaceId, Far[]> = {
  broadway: [
    // A siren some streets away
    { every: [16, 34], play: (k) => { for (let i = 0; i < 4; i++) k.tone({ from: i % 2 ? 620 : 470, to: i % 2 ? 470 : 620, at: i * 0.85, long: 0.95, vol: 0.05, attack: 0.2 }); } },
    // Trains below
    { every: [19, 40], play: (k) => k.noise({ from: 70, to: 150, long: 4, vol: 0.5, attack: 1.6 }) },
    // A horn
    { every: [9, 24], play: (k) => { for (const f of [311, 370]) k.tone({ wave: 'sawtooth', from: f, long: 0.35, vol: 0.045, attack: 0.03, mouth: 600 }); } },
    // A tube that is about to go
    { every: [7, 18], play: (k) => { for (const at of [0, 0.09, 0.3]) k.tone({ wave: 'sawtooth', from: 120, at, long: 0.06, vol: 0.06, mouth: 1900 }); } },
  ],
  harbour: [
    // A foghorn
    { every: [18, 36], play: (k) => { for (const f of [73, 110.3]) k.tone({ wave: 'sawtooth', from: f, to: f * 0.98, long: 3, vol: 0.2, attack: 0.35, mouth: 260 }); } },
    // Ropes and wood
    { every: [5, 13], play: (k) => k.tone({ wave: 'sawtooth', from: 210, to: 140, long: 0.9, vol: 0.09, attack: 0.2, mouth: 700, shake: [17, 22] }) },
    // Chains against a mast
    { every: [6, 15], play: (k) => { for (let i = 0; i < 4; i++) k.tone({ wave: 'triangle', from: 1240 + (i % 3) * 190, at: i * 0.19 + (i % 2) * 0.05, long: 0.5, vol: 0.035, attack: 0.002 }); } },
    // The bell of a buoy
    { every: [10, 22], play: (k) => { for (const at of [0, 1.1, 1.9]) for (const f of [392, 1081]) k.tone({ from: f, at, long: 1.8, vol: 0.045, attack: 0.003 }); } },
    // One wave larger than the others
    { every: [7, 16], play: (k) => k.noise({ from: 240, to: 900, long: 2.8, vol: 0.28, attack: 1.1 }) },
  ],
  fair: [
    // An organ on the far side, which has lost its place
    { every: [14, 28], play: (k) => { for (const [i, f] of [659, 622, 494, 587, 523].entries()) for (const d of [1, 1.015]) k.tone({ wave: 'triangle', from: f * d, to: f * d * 0.985, at: i * 0.52, long: 0.6, vol: 0.022, attack: 0.05, shake: [6, 7] }); } },
    // The big wheel wants oil
    { every: [5, 12], play: (k) => { for (const at of [0, 0.75]) k.tone({ wave: 'sawtooth', from: at ? 360 : 290, to: at ? 270 : 420, at, long: 0.6, vol: 0.06, attack: 0.15, mouth: 900, shake: [23, 30] }); } },
    // The coaster behind the tents, and those on it
    { every: [11, 24], play: (k) => { k.noise({ from: 160, to: 420, long: 3, vol: 0.4, attack: 1.2 }); for (const f of [740, 880, 932]) k.tone({ from: f * 0.8, to: f * 1.15, at: 1.1, long: 1.2, vol: 0.013, attack: 0.35, shake: [7, 24] }); } },
    // Somebody laughs
    { every: [17, 36], play: (k) => { for (let i = 0; i < 6; i++) k.tone({ wave: 'sawtooth', from: 300 - i * 17, to: 205 - i * 12, at: i * 0.17, long: 0.13, vol: 0.075, attack: 0.02, mouth: 800 }); } },
    // A child's music box
    { every: [12, 26], play: (k) => { for (const [i, f] of [1319, 1568, 1480, 1319, 1245].entries()) k.tone({ from: f, at: i * 0.34 + i * i * 0.025, long: 1.1, vol: 0.022, attack: 0.002 }); } },
  ],
};

export class Ambience {
  private out: GainNode | null = null;
  private place: PlaceId | null = null;
  private due: number[] = [];
  private stoppers: AudioScheduledSourceNode[] = [];

  /** Call with every picture; null is silence. */
  tick(desk: Desk | null, place: PlaceId | null) {
    if (!desk) return;
    const { ctx } = desk;
    if (place !== this.place) {
      this.stop();
      this.place = place;
      if (place) this.start(desk, place);
    }
    if (!this.place || !this.out) return;
    FARS[this.place].forEach((f, i) => {
      if (ctx.currentTime < this.due[i]!) return;
      this.due[i] = ctx.currentTime + f.every[0] + Math.random() * (f.every[1] - f.every[0]);
      const pan = new StereoPannerNode(ctx, { pan: Math.random() * 1.6 - 0.8 });
      pan.connect(this.out!);
      f.play(new Kit(ctx, pan, ctx.currentTime + 0.02));
    });
  }
  private start({ ctx, fx }: Desk, place: PlaceId) {
    const out = (this.out = new GainNode(ctx, { gain: 0 }));
    out.connect(fx);
    out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
    this.due = FARS[place].map((f) => ctx.currentTime + 1 + Math.random() * f.every[1] * 0.6);
    const hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    BEDS[place].forEach((b, i) => {
      const src = new AudioBufferSourceNode(ctx, { buffer: hiss, loop: true, playbackRate: 1 - i * 0.07 });
      const cut = new BiquadFilterNode(ctx, { type: b.type, frequency: b.at, Q: b.q ?? 0.7 });
      const vol = new GainNode(ctx, { gain: b.vol });
      src.connect(cut).connect(vol).connect(out);
      src.start(0, i * 0.7);
      this.stoppers.push(src);
      if (!b.swell) return;
      const lfo = new OscillatorNode(ctx, { frequency: b.swell[0] });
      lfo.connect(new GainNode(ctx, { gain: b.vol * b.swell[1] })).connect(vol.gain);
      if (b.type === 'bandpass') lfo.connect(new GainNode(ctx, { gain: b.at * 0.45 })).connect(cut.frequency);
      lfo.start();
      this.stoppers.push(lfo);
    });
  }
  stop() {
    const { out, stoppers } = this;
    this.out = null;
    this.place = null;
    this.stoppers = [];
    if (!out) return;
    out.gain.setTargetAtTime(0, out.context.currentTime, 0.25);
    setTimeout(() => {
      for (const s of stoppers) s.stop();
      out.disconnect();
    }, 1500);
  }
}
