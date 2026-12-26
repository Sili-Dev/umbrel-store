// The music as text. A bar has 16 steps (12 in the waltz of the carousel).

export type VoiceName = 'lead' | 'fiddle' | 'accordion' | 'chime' | 'organ' | 'guitar' | 'banjo' | 'pluck' | 'bass' | 'tuba'
  // The dark ones
  | 'choir' | 'strings' | 'cello' | 'horn' | 'bell' | 'growl' | 'pulse' | 'drone' | 'stab'
  // A fair long after closing time
  | 'box' | 'steam';
export type DrumName = 'kick' | 'snare' | 'hat' | 'boom' | 'clank' | 'tick';
interface Part {
  /** One for each bar. */
  chords: string;
  /** Bars between |. A note is `name.steps`, a rest `-.steps`. */
  tune: string;
}
export interface Song {
  /** Quarter notes a minute. */
  bpm: number;
  /** 0 is straight; how much later every second step comes, in steps. */
  swing?: number;
  lead: VoiceName;
  /** Plays the tune every other time round. */
  second: VoiceName;
  comp: VoiceName;
  low: VoiceName;
  /** One bar each. 1 3 5 8 are notes of the chord, x is all of it. */
  compBar: string;
  lowBar: string;
  kick: string;
  snare: string;
  hat: string;
  /** Big drums, struck metal and a clock, for songs that need them. */
  boom?: string;
  clank?: string;
  tick?: string;
  /** Holds the chord through every bar, and its root far below. */
  pad?: VoiceName;
  drone?: VoiceName;
  /** How large the room is that it is played in, 0 to 1. */
  room?: number;
  /** 1 when it is not said; for songs with many voices. */
  loud?: number;
  a: Part;
  b: Part;
}

export const SONGS = {
  // Walking in with your chest out.
  lobby: {
    bpm: 108, swing: 0.25, lead: 'lead', second: 'organ', comp: 'guitar', low: 'bass',
    compBar: '....x..x....x...', lowBar: '1..1..8.1..5..8.', kick: 'x..x..x...x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx',
    a: { chords: 'Am Am F G', tune: 'a4.3 c5.3 d5.2 e5.4 -.4 | g5.3 e5.3 d5.2 c5.4 a4.4 | a4.3 c5.3 f5.2 e5.4 c5.4 | d5.3 b4.3 g4.2 b4.4 d5.4' },
    b: { chords: 'Dm Am F E', tune: 'f5.4 d5.2 f5.2 a5.6 -.2 | e5.4 c5.2 e5.2 a5.6 -.2 | a5.3 g5.3 f5.2 c5.4 f5.4 | e5.3 d5.3 b4.2 g#4.4 -.4' },
  },
  // Rock for the ring.
  dach: {
    bpm: 144, lead: 'lead', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: 'x..x..x.x..x..x.', lowBar: '1.1.1.1.1.1.5.1.', kick: 'x.....x.x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'Em Em C D', tune: 'e4.2 e4.1 g4.1 a4.2 b4.4 a4.2 g4.4 | e4.2 e4.1 g4.1 a4.2 b4.2 d5.4 b4.4 | c5.4 b4.2 a4.2 g4.4 e4.4 | f#4.4 a4.4 d5.6 -.2' },
    b: { chords: 'G D C B', tune: 'b4.6 d5.2 g5.6 d5.2 | a4.6 d5.2 f#5.8 | e5.4 d5.4 c5.4 g4.4 | b4.4 d#5.4 f#5.6 -.2' },
  },
  // Country for the road.
  laster: {
    bpm: 134, lead: 'fiddle', second: 'banjo', comp: 'banjo', low: 'bass',
    compBar: '..3.5.8...3.5.8.', lowBar: '1.......5.......', kick: 'x.......x.......', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx',
    a: { chords: 'G G C D', tune: 'g4.2 b4.2 d5.2 b4.2 e5.2 d5.2 b4.4 | g4.2 b4.2 d5.2 e5.2 d5.2 b4.2 g4.4 | e5.2 e5.2 g5.2 e5.2 c5.2 d5.2 e5.4 | d5.2 c5.2 a4.2 f#4.2 a4.2 b4.2 d5.4' },
    b: { chords: 'C G D G', tune: 'c5.2 e5.2 g5.4 e5.2 g5.2 e5.4 | d5.2 b4.2 g4.4 b4.2 d5.2 b4.4 | a4.2 b4.2 c5.2 a4.2 f#5.4 d5.4 | g5.4 d5.2 b4.2 g4.6 -.2' },
  },
  // A polka, of course.
  wurst: {
    bpm: 122, lead: 'accordion', second: 'lead', comp: 'accordion', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '..x...x...x...xx', hat: '................',
    a: { chords: 'C C G C', tune: 'g4.2 e4.2 g4.2 c5.2 e5.4 c5.4 | e5.2 d5.2 c5.2 d5.2 e5.4 -.4 | d5.2 b4.2 g4.2 b4.2 d5.4 f5.4 | e5.2 g5.2 e5.2 d5.2 c5.4 -.4' },
    b: { chords: 'F C G C', tune: 'a4.2 c5.2 f5.4 a5.4 f5.4 | g5.2 e5.2 c5.4 e5.4 g5.4 | f5.2 e5.2 d5.2 b4.2 g4.4 b4.4 | c5.4 g4.2 e4.2 c5.4 -.4' },
  },
  // Glass and slippery.
  eis: {
    bpm: 112, swing: 0.3, lead: 'chime', second: 'fiddle', comp: 'pluck', low: 'bass',
    compBar: '..3...5...3...8.', lowBar: '1.....5.1.....5.', kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...xx',
    a: { chords: 'D Bm G A', tune: 'f#5.3 a5.1 f#5.4 d5.4 e5.4 | f#5.3 d5.1 b4.4 d5.4 f#5.4 | g5.3 f#5.1 e5.4 d5.4 b4.4 | c#5.4 e5.4 a5.6 -.2' },
    b: { chords: 'G A D D', tune: 'b5.4 a5.4 g5.4 d5.4 | a5.4 g5.4 e5.4 c#5.4 | d5.3 e5.1 f#5.4 a5.4 d6.4 | a5.4 f#5.4 d5.6 -.2' },
  },
  // The barrel organ of the carousel.
  karussell: {
    bpm: 176, lead: 'organ', second: 'chime', comp: 'organ', low: 'tuba',
    compBar: '....x...x...', lowBar: '1...........', kick: 'x...........', snare: '....x...x...', hat: '............',
    a: { chords: 'Dm Dm Gm Gm A A Dm Dm', tune: 'a4.4 d5.4 f5.4 | a5.8 f5.4 | g5.4 f5.4 d5.4 | bb4.8 d5.4 | c#5.4 e5.4 g5.4 | bb5.8 a5.4 | f5.4 e5.4 d5.4 | d5.8 -.4' },
    b: { chords: 'F F C C Gm A Dm Dm', tune: 'c5.4 f5.4 a5.4 | c6.8 a5.4 | g5.4 e5.4 c5.4 | e5.8 g5.4 | bb5.4 a5.4 g5.4 | e5.4 g5.4 c#5.4 | d5.4 f5.4 a5.4 | d5.8 -.4' },
  },
  // A shanty, in six eight.
  schiff: {
    bpm: 150, lead: 'accordion', second: 'fiddle', comp: 'guitar', low: 'tuba',
    compBar: '....x.....x.', lowBar: '1.....5.....', kick: 'x.....x.....', snare: '....x.....xx', hat: '..x...x...x.',
    a: { chords: 'Em D Em Bm', tune: 'e4.4 g4.2 b4.4 a4.2 | a4.4 f#4.2 d4.4 f#4.2 | g4.4 b4.2 e5.4 d5.2 | b4.4 a4.2 f#4.6' },
    b: { chords: 'G D C Bm', tune: 'd5.4 b4.2 g4.4 b4.2 | a4.4 d5.2 f#5.6 | e5.4 d5.2 c5.4 e5.2 | d5.4 b4.2 f#4.6' },
  },
  // Sweet and bouncy.
  torte: {
    bpm: 128, swing: 0.3, lead: 'chime', second: 'accordion', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    a: { chords: 'F Dm Bb C', tune: 'c5.2 a4.2 c5.2 f5.2 e5.2 f5.2 a5.4 | f5.2 d5.2 a4.4 d5.4 f5.4 | d5.2 bb4.2 d5.2 f5.2 g5.4 f5.4 | e5.2 g5.2 e5.2 d5.2 c5.6 -.2' },
    b: { chords: 'Bb F G C', tune: 'bb5.4 f5.4 d5.4 f5.4 | a5.4 f5.4 c5.6 -.2 | b4.2 d5.2 g5.4 f5.4 d5.4 | e5.4 g5.4 c5.6 -.2' },
  },
  // Drums in the woods.
  baum: {
    bpm: 118, lead: 'pluck', second: 'banjo', comp: 'pluck', low: 'bass',
    compBar: '..5..8....5..8..', lowBar: '1..1....5..1....', kick: 'x..x..x...x.x...', snare: '....x..x....x.x.', hat: 'x.xxx.xxx.xxx.xx',
    a: { chords: 'Am G Am Em', tune: 'a4.2 c5.1 d5.3 e5.2 d5.2 c5.2 a4.4 | g4.2 b4.1 d5.3 g5.2 d5.4 b4.4 | a4.2 c5.1 d5.3 e5.2 g5.4 e5.4 | d5.3 b4.3 g4.2 e4.6 -.2' },
    b: { chords: 'F G C Am', tune: 'a5.3 f5.3 c5.2 f5.4 a5.4 | g5.3 d5.3 b4.2 d5.6 -.2 | e5.3 g5.3 c5.2 e5.4 g5.4 | a5.4 e5.2 c5.2 a4.6 -.2' },
  },
  // An arcade machine.
  flipper: {
    bpm: 156, lead: 'lead', second: 'organ', comp: 'pluck', low: 'bass',
    compBar: '1.3.5.8.5.3.5.8.', lowBar: '1.1.8.1.1.1.8.1.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    a: { chords: 'Am F C G', tune: 'a4.2 e5.2 a5.2 e5.2 c5.2 e5.2 a5.4 | f4.2 c5.2 f5.2 c5.2 a4.2 c5.2 f5.4 | g4.2 e5.2 g5.2 e5.2 c5.2 e5.2 g5.4 | b4.2 d5.2 g5.2 d5.2 b4.4 -.4' },
    b: { chords: 'Dm Am E Am', tune: 'd5.4 f5.4 a5.4 f5.4 | e5.4 c5.4 a4.6 -.2 | g#4.4 b4.4 e5.4 g#5.4 | a5.6 e5.2 a4.6 -.2' },
  },
} satisfies Record<string, Song>;
export type SongName = keyof typeof SONGS;

/** After a round, and for the champion. */
export const JINGLES = {
  round: 'g4.2 c5.2 e5.2 g5.4 e5.2 g5.8',
  draw: 'e4.4 d#4.4 d4.4 c#4.12',
  champion: 'c5.2 c5.1 c5.1 c5.4 g#4.4 bb4.4 c5.3 bb4.1 c5.12',
  // Without a smile: the night is over, or it stays.
  dawn: 'a4.4 c5.2 d5.2 e5.6 d5.2 e5.16',
  doom: 'd5.4 c5.4 bb4.4 a4.4 g#4.16',
};
export type JingleName = keyof typeof JINGLES;

const NAMES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const bend = (s: string | undefined) => (s === '#' ? 1 : s === 'b' ? -1 : 0);

/** Notes with their start, both in steps. The pitch is a MIDI number, 69 is a4. */
export function tune(text: string): { at: number; long: number; pitch: number }[] {
  const out = [];
  let at = 0;
  for (const word of text.split(/[\s|]+/).filter(Boolean)) {
    const m = /^(?:([a-g])([#b]?)(\d)|-)\.(\d+)$/.exec(word);
    if (!m) throw new Error(`Not a note: ${word}`);
    const long = Number(m[4]);
    if (m[1]) out.push({ at, long, pitch: NAMES[m[1]]! + bend(m[2]) + (Number(m[3]) + 1) * 12 });
    at += long;
  }
  return out;
}
/** Root (0 to 11) and third of a chord like `F#m`. */
export function chord(name: string): { root: number; third: number } {
  const m = /^([A-G])([#b]?)(m?)$/.exec(name);
  if (!m) throw new Error(`Not a chord: ${name}`);
  return { root: (NAMES[m[1]!.toLowerCase()]! + bend(m[2]) + 12) % 12, third: m[3] ? 3 : 4 };
}

export interface Hit {
  voice: VoiceName | DrumName;
  pitch: number;
  /** In steps. */
  long: number;
  vol: number;
}
/** The whole song, step by step: A A B A, and once more with the other voice. */
export function score(s: Song): Hit[][] {
  const bar = s.kick.length;
  const steps: Hit[][] = [];
  for (const voice of [s.lead, s.second])
    for (const part of [s.a, s.a, s.b, s.a]) {
      const start = steps.length;
      const chords = part.chords.split(' ').map(chord);
      for (const c of chords) {
        const degree = (d: string) => ({ 1: 0, 3: c.third, 5: 7, 8: 12 })[d as '1' | '3' | '5' | '8'];
        for (let i = 0; i < bar; i++) {
          const now: Hit[] = [];
          if (!i && s.pad) for (const d of [-12, 0, c.third, 7]) now.push({ voice: s.pad, pitch: 52 + ((c.root + 8) % 12) + d, long: bar, vol: 0.24 });
          if (!i && s.drone) now.push({ voice: s.drone, pitch: 28 + ((c.root + 8) % 12), long: bar, vol: 0.6 });
          const low = degree(s.lowBar[i]!);
          // Low roots between e1 and d#2, chords around the middle of the piano.
          if (low !== undefined) now.push({ voice: s.low, pitch: 28 + ((c.root + 8) % 12) + low, long: 3, vol: 0.8 });
          const base = 52 + ((c.root + 8) % 12);
          const one = degree(s.compBar[i]!);
          if (one !== undefined) now.push({ voice: s.comp, pitch: base + one, long: 2, vol: 0.32 });
          if (s.compBar[i] === 'x') for (const d of [0, c.third, 7]) now.push({ voice: s.comp, pitch: base + d, long: 1.6, vol: 0.2 });
          for (const drum of ['kick', 'snare', 'hat', 'boom', 'clank', 'tick'] as const) if (s[drum]?.[i] === 'x') now.push({ voice: drum, pitch: 0, long: 1, vol: 1 });
          steps.push(now);
        }
      }
      for (const n of tune(part.tune)) steps[start + n.at]!.push({ voice, pitch: n.pitch, long: n.long, vol: 0.5 });
    }
  return steps;
}
