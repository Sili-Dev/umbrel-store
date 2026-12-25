import type { Song } from '../wrestle/songs.ts';

// Night music: a slow one for the roofs, a fast one for the fight, and her opera in three acts.
export const TUNES = {
  lobby: {
    bpm: 96, swing: 0.2, lead: 'organ', second: 'fiddle', comp: 'pluck', low: 'bass',
    compBar: '1.3.5.8.5.3.5.3.', lowBar: '1.....1.1...5...', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx',
    a: { chords: 'Am F C G', tune: 'e5.6 d5.2 c5.4 a4.4 | a4.6 c5.2 f5.8 | e5.6 d5.2 c5.4 g4.4 | b4.4 d5.4 g5.6 -.2' },
    b: { chords: 'Dm Am F E', tune: 'a5.6 f5.2 d5.4 f5.4 | e5.8 c5.4 a4.4 | c5.4 f5.4 a5.4 g5.4 | g#5.8 e5.6 -.2' },
  },
  kampf: {
    bpm: 150, lead: 'lead', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: 'x..x..x.....x.x.', lowBar: '1.1.1.8.1.1.1.8.', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.',
    a: { chords: 'Dm Dm Bb C', tune: 'd5.3 a4.1 d5.2 f5.2 a5.4 g5.2 f5.2 | d5.3 a4.1 d5.2 f5.2 e5.4 c5.4 | d5.3 bb4.1 d5.2 f5.2 bb5.4 a5.4 | g5.4 e5.4 c5.6 -.2' },
    b: { chords: 'Gm Dm A Dm', tune: 'bb5.4 g5.4 d5.4 g5.4 | a5.4 f5.4 d5.6 -.2 | c#5.4 e5.4 a5.4 g5.4 | f5.4 e5.4 d5.6 -.2' },
  },
  // Act one: she makes her entrance.
  magna1: {
    bpm: 126, lead: 'fiddle', second: 'organ', comp: 'organ', low: 'tuba',
    compBar: 'x.....x.x.....x.', lowBar: '1.......1...5...', kick: 'x.......x.x.....', snare: '....x.......x.x.', hat: 'x...x...x...x...',
    a: { chords: 'Em Em C B', tune: 'e5.4 e5.1 f#5.1 g5.2 b5.8 | a5.4 g5.2 f#5.2 e5.6 -.2 | g5.4 g5.2 a5.2 g5.4 e5.4 | f#5.4 d#5.4 b4.6 -.2' },
    b: { chords: 'Am Em F# B', tune: 'c6.6 b5.2 a5.4 e5.4 | b5.6 a5.2 g5.4 e5.4 | a#5.4 c#6.4 a#5.4 f#5.4 | b5.8 d#5.6 -.2' },
  },
  // Act two: the giant stamps.
  magna2: {
    bpm: 112, lead: 'tuba', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: 'x...x...x...x.x.', lowBar: '1...1...1...1.1.', kick: 'x..xx...x..xx...', snare: '....x.......x...', hat: '..x...x...x...x.',
    a: { chords: 'Em F Em D', tune: 'e4.4 e4.4 g4.4 b4.4 | c5.4 a4.4 f4.6 -.2 | e4.4 g4.4 b4.4 e5.4 | d5.4 a4.4 f#4.6 -.2' },
    b: { chords: 'C B C B', tune: 'g4.2 c5.2 e5.4 g5.4 e5.4 | f#5.4 d#5.4 b4.6 -.2 | e5.2 g5.2 c6.4 g5.4 e5.4 | d#5.4 f#5.4 b5.6 -.2' },
  },
  // Act three: the last aria.
  magna3: {
    bpm: 158, lead: 'fiddle', second: 'lead', comp: 'guitar', low: 'bass',
    compBar: 'x.x.x.x.x.x.x.x.', lowBar: '1.1.1.1.5.5.8.8.', kick: 'x...x...x...x.x.', snare: '....x..x....x..x', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'F#m D E C#', tune: 'c#5.2 f#5.2 a5.4 g#5.2 f#5.2 c#5.4 | d5.2 f#5.2 a5.4 b5.4 a5.4 | g#5.2 b5.2 e6.4 b5.4 g#5.4 | f5.4 g#5.4 c#6.6 -.2' },
    b: { chords: 'Bm F#m D C#', tune: 'd6.6 c#6.2 b5.4 f#5.4 | c#6.6 b5.2 a5.4 f#5.4 | a5.4 f#5.4 d5.4 f#5.4 | g#5.4 f5.4 c#5.6 -.2' },
  },
} satisfies Record<string, Song>;
export type TuneName = keyof typeof TUNES;
