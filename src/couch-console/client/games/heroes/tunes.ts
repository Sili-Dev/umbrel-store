import type { Song } from '../wrestle/songs.ts';

// Dark music. One piece while everybody chooses, one for every place, and one in three acts for every villain.
const none = '................';
export const TUNES = {
  // Before the storm: a bell, strings, a clock.
  lobby: {
    bpm: 72, loud: 0.75, lead: 'bell', second: 'cello', comp: 'strings', low: 'growl', pad: 'strings', drone: 'drone', room: 0.55,
    compBar: none, lowBar: none, kick: none, snare: none, hat: none, boom: 'x...............', tick: 'x...x...x...x...',
    a: { chords: 'Am F Dm E', tune: 'a4.8 e5.8 | f5.6 e5.2 c5.8 | d5.8 a4.8 | g#4.8 b4.4 e4.4' },
    b: { chords: 'F C Dm E', tune: 'c5.8 a4.8 | g4.8 e5.8 | f5.6 e5.2 d5.8 | e5.8 b4.4 g#4.4' },
  },
  // Broadway: engines, wet asphalt, somebody is following you.
  broadway: {
    bpm: 118, loud: 0.55, lead: 'cello', second: 'horn', comp: 'stab', low: 'growl', pad: 'strings', room: 0.3,
    compBar: '......x.......x.', lowBar: '1.1.1.1.1.1.1.1.', kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', boom: 'x...............', tick: 'x.xxx.xxx.xxx.xx',
    a: { chords: 'Cm Cm Ab G', tune: 'g4.6 ab4.2 c5.8 | eb5.4 d5.4 c5.4 b4.4 | c5.6 ab4.2 eb5.8 | d5.6 b4.2 g4.8' },
    b: { chords: 'Fm Cm Db G', tune: 'ab4.4 c5.4 f5.8 | eb5.4 c5.4 g4.8 | f5.4 db5.4 ab4.8 | g4.4 b4.4 d5.4 f5.4' },
  },
  // The harbour rolls in three: drums like waves against the hull, chains, voices out at sea.
  harbour: {
    bpm: 106, loud: 0.48, lead: 'choir', second: 'horn', comp: 'cello', low: 'growl', pad: 'strings', drone: 'drone', room: 0.45,
    compBar: '...1.5...1.5', lowBar: '1..1..1..5..', kick: 'x.....x.....', snare: '............', hat: '..x..x..x..x', boom: 'x.......x...', clank: '......x.....',
    a: { chords: 'Dm Dm Bb A', tune: 'd5.6 a4.3 f4.3 | e5.3 f5.3 d5.6 | d5.6 bb4.3 f5.3 | e5.6 c#5.6' },
    b: { chords: 'Gm Dm Eb A', tune: 'g5.6 d5.6 | f5.3 e5.3 d5.6 | eb5.6 bb4.3 g4.3 | a4.6 c#5.6' },
  },
  // Act one: the opera begins, and nobody bought a ticket.
  magna1: {
    bpm: 100, loud: 0.72, lead: 'choir', second: 'cello', comp: 'stab', low: 'growl', pad: 'strings', room: 0.55,
    compBar: 'x.....x.........', lowBar: '1.......1.....5.', kick: 'x.......x.......', snare: '............x...', hat: none, boom: 'x...............', tick: 'x.x.x.x.x.x.x.x.',
    a: { chords: 'Em C Am B', tune: 'e5.8 g5.4 f#5.4 | e5.8 c5.8 | a4.4 c5.4 e5.8 | d#5.8 f#5.4 b4.4' },
    b: { chords: 'Am Em F B', tune: 'c5.6 b4.2 a4.8 | b4.6 g4.2 e5.8 | f5.8 c5.4 a4.4 | b4.4 d#5.4 f#5.8' },
  },
  // Act two: the giant stamps.
  magna2: {
    bpm: 84, loud: 0.5, lead: 'horn', second: 'choir', comp: 'stab', low: 'growl', pad: 'strings', drone: 'drone', room: 0.45,
    compBar: 'x.....x.x.......', lowBar: '1.....1.1.....5.', kick: 'x.....x.x.......', snare: none, hat: none, boom: 'x.....x.x.......', clank: '....x.......x...',
    a: { chords: 'Em F Em F', tune: 'e4.8 b4.8 | c5.6 a4.2 f4.8 | e4.4 g4.4 b4.4 e5.4 | f5.8 c5.8' },
    b: { chords: 'C B Am B', tune: 'g4.4 c5.4 e5.8 | d#5.8 b4.8 | c5.4 a4.4 e4.8 | f#4.4 b4.4 d#5.8' },
  },
  // Act three: the last aria.
  magna3: {
    bpm: 148, loud: 0.5, lead: 'choir', second: 'horn', comp: 'stab', low: 'growl', pad: 'strings', room: 0.35,
    compBar: 'x..x..x...x..x..', lowBar: '1.1.1.1.1.1.1.1.', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', boom: 'x.......x.......',
    a: { chords: 'F#m D Bm C#', tune: 'f#5.8 c#5.4 a4.4 | d5.6 f#5.2 a5.8 | b4.4 d5.4 f#5.8 | f5.8 g#5.8' },
    b: { chords: 'Bm F#m G C#', tune: 'd5.4 f#5.4 b5.8 | a5.6 g#5.2 f#5.8 | g5.8 d5.4 b4.4 | c#5.4 f5.4 g#5.8' },
  },
  // The captain comes ashore: heavy boots, and a chain that drags.
  kraken1: {
    bpm: 94, loud: 0.52, lead: 'horn', second: 'choir', comp: 'cello', low: 'growl', pad: 'strings', drone: 'drone', room: 0.5,
    compBar: '...x.....x..', lowBar: '1.....1..5..', kick: 'x.....x.....', snare: '............', hat: '............', boom: 'x.....x.....', clank: '...x........', tick: 'x..x..x..x..',
    a: { chords: 'Dm Eb Dm A', tune: 'd4.6 f4.3 a4.3 | bb4.6 g4.6 | a4.3 f4.3 d4.6 | e4.6 c#4.6' },
    b: { chords: 'Gm Dm Eb A', tune: 'bb4.6 d5.6 | a4.6 f4.6 | g4.3 bb4.3 eb5.6 | c#5.6 a4.6' },
  },
  // The giant of the deep: slow, and far too low.
  kraken2: {
    bpm: 74, loud: 0.5, lead: 'horn', second: 'cello', comp: 'stab', low: 'growl', pad: 'choir', drone: 'drone', room: 0.6,
    compBar: 'x.........x.....', lowBar: '1..1......1.....', kick: 'x..x......x.....', snare: none, hat: none, boom: 'x..x......x.....', clank: '........x.......',
    a: { chords: 'Dm Eb Dm Eb', tune: 'd4.8 a4.8 | bb4.6 a4.2 g4.8 | f4.4 a4.4 d5.8 | eb5.8 bb4.8' },
    b: { chords: 'Bb A Gm A', tune: 'd5.8 bb4.8 | c#5.8 a4.8 | bb4.4 g4.4 d5.8 | e5.8 c#5.8' },
  },
  // The flood: no more ground under anybody's feet.
  kraken3: {
    bpm: 140, loud: 0.46, lead: 'choir', second: 'horn', comp: 'stab', low: 'growl', pad: 'strings', room: 0.4,
    compBar: 'x..x..x.x.x.', lowBar: '1.11.11.11.1', kick: 'x.....x.....', snare: '......x...x.', hat: 'x.xx.xx.xx.x', boom: 'x..x..x.x...', clank: '......x.....',
    a: { chords: 'Dm Bb Gm A', tune: 'd5.3 e5.3 f5.6 | d5.6 bb4.3 f5.3 | g5.6 d5.3 bb4.3 | a5.6 e5.6' },
    b: { chords: 'Eb Dm Eb A', tune: 'g5.6 eb5.6 | f5.6 d5.6 | bb5.6 g5.3 eb5.3 | c#5.6 e5.6' },
  },
} satisfies Record<string, Song>;
export type TuneName = keyof typeof TUNES;
