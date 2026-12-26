import type { Song } from '../wrestle/songs.ts';

// Marching in, choosing, and an evening at the beach.
export const TUNES = {
  lobby: {
    bpm: 112, lead: 'organ', second: 'lead', comp: 'accordion', low: 'tuba',
    compBar: '....x.......x...', lowBar: '1.......5.......', kick: 'x.......x.......', snare: '....x..x....x.xx', hat: 'x...x...x...x...',
    a: { chords: 'C G Am F', tune: 'g4.4 c5.3 d5.1 e5.6 -.2 | d5.3 e5.1 d5.4 b4.6 -.2 | c5.4 e5.3 d5.1 c5.4 a4.4 | a4.3 c5.1 f5.4 e5.4 d5.4' },
    b: { chords: 'F C G C', tune: 'a5.4 g5.2 f5.2 a5.6 -.2 | g5.4 e5.2 c5.2 g5.6 -.2 | f5.3 e5.1 d5.4 g5.4 b4.4 | c5.4 e5.4 c5.6 -.2' },
  },
  wahl: {
    bpm: 132, swing: 0.2, lead: 'pluck', second: 'chime', comp: 'pluck', low: 'bass',
    compBar: '1.5.3.5.1.5.3.5.', lowBar: '1.....1.5.....5.', kick: 'x.....x.x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'Am Dm E Am', tune: 'e5.2 a5.2 -.2 e5.2 c5.4 e5.4 | f5.2 a5.2 -.2 f5.2 d5.4 f5.4 | e5.2 g#5.2 -.2 e5.2 b4.4 d5.4 | c5.2 b4.2 a4.4 -.4 e5.4' },
    b: { chords: 'F G E E', tune: 'c5.4 f5.4 a5.6 -.2 | b5.4 g5.4 d5.6 -.2 | g#5.2 e5.2 g#5.2 b5.2 e5.8 | g#5.2 b5.2 g#5.2 e5.2 b4.6 -.2' },
  },
  // Steel drums and a lazy bass, that is: chime and pluck.
  volley: {
    bpm: 126, swing: 0.12, lead: 'chime', second: 'organ', comp: 'pluck', low: 'bass',
    compBar: '..x...x...x..x..', lowBar: '1..1..5.1..5..8.', kick: 'x...x...x...x...', snare: '......x.......x.', hat: '..x...x...x...x.',
    a: { chords: 'C F G C', tune: 'e5.3 g5.3 c6.2 b5.2 g5.2 e5.4 | f5.3 a5.3 c6.2 a5.4 f5.4 | g5.3 b5.3 d6.2 b5.2 g5.2 d5.4 | e5.3 d5.3 c5.2 g5.6 -.2' },
    b: { chords: 'Am F C G', tune: 'c6.3 a5.3 e5.2 a5.4 c6.4 | a5.3 f5.3 c5.2 f5.4 a5.4 | g5.3 e5.3 c5.2 e5.4 g5.4 | b5.3 a5.3 g5.2 d5.6 -.2' },
  },
  // Brass and stomping, like walking into the ring.
  boxen: {
    bpm: 108, lead: 'organ', second: 'lead', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1..1....1..1.5..', kick: 'x..x....x..x....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx',
    a: { chords: 'Am F G Am', tune: 'a4.2 a4.2 -.2 c5.2 e5.4 d5.4 | c5.2 c5.2 -.2 a4.2 f4.4 a4.4 | b4.2 b4.2 -.2 d5.2 g5.4 d5.4 | e5.3 d5.1 c5.2 b4.2 a4.6 -.2' },
    b: { chords: 'F G Am E', tune: 'f5.4 c5.4 f5.6 -.2 | g5.4 d5.4 g5.6 -.2 | a5.3 g5.1 e5.4 c5.4 e5.4 | g#5.4 e5.4 b4.6 -.2' },
  },
  // The organ of an ice stadium.
  hockey: {
    bpm: 138, swing: 0.1, lead: 'organ', second: 'chime', comp: 'accordion', low: 'bass',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.',
    a: { chords: 'C C F G', tune: 'c5.2 e5.2 g5.4 e5.4 g5.4 | c6.3 b5.1 a5.2 g5.2 e5.6 -.2 | a5.2 f5.2 c5.4 f5.4 a5.4 | g5.2 a5.2 b5.4 d6.6 -.2' },
    b: { chords: 'Am F G C', tune: 'c6.4 a5.2 e5.2 a5.6 -.2 | a5.4 f5.2 c5.2 f5.6 -.2 | b5.4 g5.2 d5.2 g5.4 b5.4 | c6.4 g5.4 c6.6 -.2' },
  },
  // A bouncing bass for the street.
  basket: {
    bpm: 100, swing: 0.3, lead: 'lead', second: 'chime', comp: 'organ', low: 'bass',
    compBar: '....x..x....x...', lowBar: '1..1..1...5.8...', kick: 'x..x..x...x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.',
    a: { chords: 'Dm Bb C Am', tune: 'd5.2 f5.2 -.2 d5.2 a4.4 c5.4 | d5.2 f5.2 -.2 g5.2 f5.4 d5.4 | e5.2 g5.2 -.2 e5.2 c5.4 g4.4 | a4.2 c5.2 e5.4 d5.2 c5.2 a4.4' },
    b: { chords: 'F C Dm G', tune: 'a5.3 g5.3 f5.2 c5.4 f5.4 | g5.3 e5.3 c5.2 e5.4 g5.4 | a5.3 f5.3 d5.2 f5.4 a5.4 | b5.4 g5.4 d5.6 -.2' },
  },
  // Sleigh bells, that is: chime and a busy hat.
  snow: {
    bpm: 144, lead: 'chime', second: 'organ', comp: 'pluck', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x.......x.......', snare: '....x.......x.x.', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'G Em C D', tune: 'd5.2 g5.2 b5.4 a5.2 g5.2 d5.4 | e5.2 g5.2 b5.4 a5.2 g5.2 e5.4 | c5.2 e5.2 g5.4 a5.4 g5.4 | f#5.2 a5.2 d6.4 c6.2 a5.2 f#5.4' },
    b: { chords: 'C G Am D', tune: 'e5.4 g5.2 c6.2 g5.8 | d5.4 g5.2 b5.2 g5.8 | c5.4 e5.2 a5.2 c6.4 a5.4 | d6.4 a5.4 f#5.6 -.2' },
  },
  // Off the mountain with accordion and tuba.
  ski: {
    bpm: 152, lead: 'accordion', second: 'chime', comp: 'organ', low: 'tuba',
    compBar: '..x...x...x...x.', lowBar: '1...5...1...5...', kick: 'x...x...x...x...', snare: '..x...x...x...xx', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'D G A D', tune: 'a5.2 f#5.2 d5.2 f#5.2 a5.4 d6.4 | b5.2 g5.2 d5.2 g5.2 b5.8 | c#6.2 a5.2 e5.2 a5.2 c#6.4 e6.4 | d6.3 c#6.1 b5.2 a5.2 d6.6 -.2' },
    b: { chords: 'G D A D', tune: 'b5.4 d6.2 b5.2 g5.4 b5.4 | a5.4 d6.2 a5.2 f#5.8 | e5.2 a5.2 c#6.2 a5.2 e6.4 c#6.4 | d6.4 a5.4 d6.6 -.2' },
  },
  // Fast plucking on two wheels.
  bike: {
    bpm: 144, lead: 'pluck', second: 'lead', comp: 'pluck', low: 'bass',
    compBar: 'x..x..x.x..x..x.', lowBar: '1.1.5.1.1.1.8.5.', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxx.',
    a: { chords: 'Em C G D', tune: 'e5.2 g5.2 b5.2 g5.2 e5.2 g5.2 b5.4 | c5.2 e5.2 g5.2 e5.2 c6.4 g5.4 | b5.2 d6.2 b5.2 g5.2 d5.4 g5.4 | a5.2 f#5.2 d5.2 f#5.2 a5.6 -.2' },
    b: { chords: 'C D Em Em', tune: 'c6.4 b5.2 a5.2 g5.4 e5.4 | d6.4 c6.2 b5.2 a5.4 f#5.4 | g5.2 b5.2 e6.4 b5.2 g5.2 e5.4 | e5.2 g5.2 b5.4 e6.6 -.2' },
  },
  // Sunshine and a tower: bossa for the pool.
  dive: {
    bpm: 120, swing: 0.1, lead: 'chime', second: 'fiddle', comp: 'guitar', low: 'bass',
    compBar: 'x..x..x...x..x..', lowBar: '1.....5.1.....5.', kick: 'x..x....x..x....', snare: 'x..x..x...x..x..', hat: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'F Dm G C', tune: 'c5.3 f5.3 a5.4 g5.2 f5.4 | a5.3 f5.3 d5.6 -.4 | b4.3 d5.3 g5.4 f5.2 d5.4 | e5.3 g5.3 c5.6 -.4' },
    b: { chords: 'Am Dm G C', tune: 'c6.4 a5.4 e5.6 -.2 | d5.3 f5.3 a5.6 f5.4 | g5.3 b5.3 d6.4 b5.6 | c6.6 g5.4 e5.4 -.2' },
  },
  // Big drums and a flute in five notes.
  sumo: {
    bpm: 116, lead: 'fiddle', second: 'chime', comp: 'pluck', low: 'tuba',
    compBar: 'x.....x.x.......', lowBar: '1.......1...1...', kick: 'x..x..x.x.x.x.xx', snare: '........x.......', hat: 'x.......x.......',
    a: { chords: 'Am Am Dm E', tune: 'a5.4 e5.2 f5.2 e5.4 c5.4 | b4.2 c5.2 e5.4 a4.6 -.2 | d5.4 f5.2 a5.2 f5.4 e5.4 | b4.2 e5.2 f5.4 e5.6 -.2' },
    b: { chords: 'F G Am Am', tune: 'c6.4 a5.4 f5.4 a5.4 | b5.4 g5.2 e5.2 d5.6 -.2 | a5.2 b5.2 c6.4 b5.2 a5.2 e5.4 | f5.2 e5.2 c5.2 b4.2 a4.6 -.2' },
  },
  // Down the ice at night, with everything it has.
  bob: {
    bpm: 160, lead: 'lead', second: 'chime', comp: 'organ', low: 'bass',
    compBar: 'x..x..x...x...x.', lowBar: '1.1.1.1.1.1.5.8.', kick: 'x...x...x...x...', snare: '....x.......x.xx', hat: '..x...x...x...x.',
    a: { chords: 'Em D C D', tune: 'e5.3 g5.3 b5.4 a5.2 g5.4 | f#5.3 a5.3 d6.4 a5.6 | g5.3 e5.3 c5.4 e5.2 g5.4 | a5.4 f#5.4 d5.6 -.2' },
    b: { chords: 'G D Em C', tune: 'b5.4 d6.4 b5.2 g5.6 | a5.4 d6.4 a5.2 f#5.6 | g5.2 b5.2 e6.4 d6.2 b5.2 g5.4 | e5.2 g5.2 c6.4 b5.6 -.2' },
  },
} satisfies Record<string, Song>;
export type TuneName = keyof typeof TUNES;
