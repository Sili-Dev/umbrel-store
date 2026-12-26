export interface Sport {
  id: 'volley' | 'boxen' | 'hockey';
  name: string;
  season: string;
  hex: string;
  /** Can be played already. */
  ready: boolean;
  /** Explained in three lines before it starts. */
  how: [string, string][];
}
export const SPORTS: Sport[] = [
  {
    id: 'volley', name: 'Volleyball', season: 'Sommer', hex: '#ffc928', ready: true,
    how: [
      ['Ball', 'Drück, wenn sich der Ring schließt. Die dritte Berührung geht übers Netz.'],
      ['Sprung, dann Ball', 'Schmettern! Triff am höchsten Punkt. Der Stick zielt.'],
      ['Sprung am Netz', 'Blockt den Schmetterball der anderen.'],
    ],
  },
  { id: 'boxen', name: 'Boxen', season: 'Halle', hex: '#8fc0ff', ready: false, how: [] },
  { id: 'hockey', name: 'Eishockey', season: 'Winter', hex: '#b5e354', ready: false, how: [] },
];

/** What each animal can do here, in the order of CHARS. */
export const EXTRAS: { name: string; volley: string }[] = [
  { name: 'Zungenrettung', volley: 'Deine Zunge holt den Ball, auch wenn er schon verloren ist.' },
  { name: 'Rammball', volley: 'Dein nächster Ball übers Netz wirft um, wer ihn nicht perfekt annimmt.' },
  { name: 'Fuchsfinte', volley: 'Der Ring zeigt den anderen erst die falsche Stelle.' },
  { name: 'Sandtaucher', volley: 'Du tauchst durch den Sand zum Ball und spielst ihn perfekt.' },
  { name: 'Stinkball', volley: 'Eine Wolke verdeckt den anderen den Ring.' },
  { name: 'Rüsselkanone', volley: 'Du saugst den Ball an und schießt ihn übers Netz.' },
  { name: 'Flatterschlag', volley: 'Du bleibst in der Luft stehen und schmetterst perfekt.' },
  { name: 'Bauchrutscher', volley: 'Du rutschst zum Ball und rettest ihn.' },
];
