import { cleanStrokes, type Stroke } from './strokes.ts';
import { IDEAS } from './ideas.ts';

export const TIME = { text: 60_000, draw: 120_000 };
/** What is left once only unreachable phones are missing. */
export const GRACE_MS = 15_000;
export const TEXT_MAX = 100;

export interface Artist {
  id: number;
  name: string;
  color: number;
}
export type Kind = 'text' | 'draw';
export interface Entry {
  by: number;
  kind: Kind;
  text?: string;
  strokes?: Stroke[];
  /** Nobody handed anything in; the game made this up. */
  filler?: boolean;
}
export type DrawView =
  | { phase: 'watch' }
  | {
      phase: 'play';
      step: number;
      steps: number;
      kind: Kind;
      prompt: Entry | null;
      draft: string | Stroke[] | null;
      done: boolean;
      left: number;
    }
  | { phase: 'reveal'; owner: string; at: string; more: 'entry' | 'story' | 'end' };

interface Work {
  v: string | Stroke[] | null;
  done: boolean;
}

/**
 * One round. Everyone starts a story; each step all stories move on by one
 * person, who draws the last text or puts the last drawing into words.
 */
export class DrawGame {
  artists: Artist[];
  chains: Entry[][];
  step = 0;
  phase: 'play' | 'reveal' = 'play';
  reveal = { chain: 0, shown: 1 };
  over = false;
  deadline: number;
  private work = new Map<number, Work>();

  constructor(artists: Artist[], now: number) {
    this.artists = artists;
    this.chains = artists.map(() => []);
    this.deadline = now + TIME.text;
  }

  get kind(): Kind {
    return this.step % 2 ? 'draw' : 'text';
  }

  isDone(id: number) {
    return !!this.work.get(id)?.done;
  }

  input(id: number, raw: unknown, _now: number) {
    if (this.phase !== 'play' || !raw || typeof raw !== 'object' || !this.artists.some((a) => a.id === id)) return;
    const d = raw as Record<string, unknown>;
    if (d.step !== this.step) return;
    if (d.t === 'edit') {
      const w = this.work.get(id);
      if (w) w.done = false;
      return;
    }
    if (d.t !== 'draft' && d.t !== 'done') return;
    const v = this.kind === 'draw' ? cleanStrokes(d.v) : typeof d.v === 'string' ? d.v.slice(0, TEXT_MAX) : null;
    if (v === null) return;
    this.work.set(id, { v, done: d.t === 'done' });
  }

  /** `seats`: everyone still in the room, and whether their phone is reachable. */
  tick(now: number, seats: Map<number, boolean>) {
    if (this.phase !== 'play') return;
    const missing = this.artists.filter((a) => seats.has(a.id) && !this.isDone(a.id));
    const anyoneThere = this.artists.some((a) => seats.get(a.id));
    if (missing.length && anyoneThere && missing.every((a) => !seats.get(a.id))) this.deadline = Math.min(this.deadline, now + GRACE_MS);
    if (!missing.length || now >= this.deadline) this.advance(now);
  }

  /** Ends the step for everybody. */
  advance(now: number) {
    const n = this.artists.length;
    this.artists.forEach((a, i) => {
      this.chains[(i - this.step + n) % n]!.push(this.entry(a.id));
    });
    this.work.clear();
    if (this.step === n - 1) {
      this.phase = 'reveal';
      return;
    }
    this.step++;
    this.deadline = now + TIME[this.kind];
  }

  private entry(by: number): Entry {
    const v = this.work.get(by)?.v;
    if (this.kind === 'draw') return Array.isArray(v) && v.length ? { by, kind: 'draw', strokes: v } : { by, kind: 'draw', strokes: [], filler: true };
    const text = typeof v === 'string' ? v.trim() : '';
    if (text) return { by, kind: 'text', text };
    return { by, kind: 'text', filler: true, text: this.step ? 'Keine Ahnung, was das sein soll' : IDEAS[Math.floor(Math.random() * IDEAS.length)]! };
  }

  /** Shows the next entry, then the next story. */
  next() {
    if (this.phase !== 'reveal') return;
    const r = this.reveal;
    if (r.shown < this.artists.length) r.shown++;
    else if (r.chain < this.artists.length - 1) this.reveal = { chain: r.chain + 1, shown: 1 };
    else this.over = true;
  }

  view(id: number, now: number): DrawView {
    if (this.phase === 'reveal') {
      const { chain, shown } = this.reveal;
      const n = this.artists.length;
      return { phase: 'reveal', owner: this.artists[chain]!.name, at: `${chain}.${shown}`, more: shown < n ? 'entry' : chain < n - 1 ? 'story' : 'end' };
    }
    const i = this.artists.findIndex((a) => a.id === id);
    if (i < 0) return { phase: 'watch' };
    const n = this.artists.length;
    const w = this.work.get(id);
    return {
      phase: 'play',
      step: this.step,
      steps: n,
      kind: this.kind,
      prompt: this.chains[(i - this.step + n) % n]!.at(-1) ?? null,
      draft: w?.v ?? null,
      done: !!w?.done,
      left: Math.max(0, this.deadline - now),
    };
  }

  snapshot(now: number) {
    const { artists, chains, step, phase, reveal } = this;
    return { v: 1, artists, chains, step, phase, reveal, left: this.deadline - now, work: [...this.work] };
  }

  static restore(raw: unknown, now: number): DrawGame | null {
    const s = raw as ReturnType<DrawGame['snapshot']> | null;
    if (s?.v !== 1 || !Array.isArray(s.artists)) return null;
    const g = new DrawGame(s.artists, now);
    Object.assign(g, { chains: s.chains, step: s.step, phase: s.phase, reveal: s.reveal, deadline: now + s.left });
    g.work = new Map(s.work);
    return g;
  }
}
