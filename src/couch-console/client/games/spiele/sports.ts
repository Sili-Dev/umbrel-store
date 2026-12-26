import type { SportId } from './play.ts';

export interface Sport {
  id: SportId;
  name: string;
  season: string;
  hex: string;
  /** Can be played already. */
  ready: boolean;
  /** Everyone fights for themselves unless they want to be together. */
  single: boolean;
  /** Explained in a few lines before it starts. */
  how: [string, string][];
  /** What the legs do by themselves. */
  legs: string;
}
export const SPORTS: Sport[] = [
  {
    id: 'volley', name: 'Volleyball', season: 'Sommer', hex: '#ffc928', ready: true, single: false,
    how: [
      ['Ball', 'Drück, wenn sich der Ring schließt. Die dritte Berührung geht übers Netz.'],
      ['Sprung, dann Ball', 'Schmettern! Triff am höchsten Punkt. Der Stick zielt.'],
      ['Sprung am Netz', 'Blockt den Schmetterball der anderen.'],
    ],
    legs: 'Lauf mit dem Stick zum Ring. Wer länger loslässt, geht langsam von selbst hin.',
  },
  {
    id: 'boxen', name: 'Boxen', season: 'Halle', hex: '#8fc0ff', ready: true, single: true,
    how: [
      ['Schlag', 'Ohne Stick eine Gerade, zur Seite ein Haken, nach vorn ein Kinnhaken durch die Deckung.'],
      ['Deckung', 'Halten schützt. Drückst du genau im richtigen Moment, ist es eine Parade und du konterst doppelt.'],
      ['Stick antippen', 'Schnell zur Seite oder nach hinten: ausweichen.'],
    ],
    legs: 'Am Boden? Drück im Takt der Zahlen. Drei Kämpfe, am Ende zählen alle Punkte.',
  },
  {
    id: 'hockey', name: 'Eishockey', season: 'Winter', hex: '#b5e354', ready: true, single: false,
    how: [
      ['Schuss', 'Tippen passt. Halten holt aus: loslassen, wenn der Balken fast voll ist.'],
      ['Schuss beim Pass', 'Drück genau, wenn der Puck ankommt: Direktschuss, der härteste von allen!'],
      ['Ohne Puck', 'Stochern klaut den Puck, der Check wirft um. Mit Puck schlägst du einen Haken.'],
      ['Pöbeln', 'Weit weg vom Puck kannst du Gegner anpöbeln. Pöbeln sie zurück, wird gerangelt: Wer verliert, muss auf die Strafbank!'],
    ],
    legs: 'Zwei Minuten. Steht es unentschieden, gewinnt das nächste Tor.',
  },
];

/** What each animal can do in each sport, in the order of CHARS. */
export const EXTRAS: (Record<SportId, string> & { name: Record<SportId, string> })[] = [
  {
    name: { volley: 'Zungenrettung', boxen: 'Zungenzug', hockey: 'Puckzunge' },
    volley: 'Deine Zunge holt den Ball, auch wenn er schon verloren ist.', boxen: 'Deine Zunge zieht den anderen heran und reißt die Deckung weg.', hockey: 'Deine Zunge schnappt den Puck von weitem.',
  },
  {
    name: { volley: 'Rammball', boxen: 'Sturmlauf', hockey: 'Schneepflug' },
    volley: 'Dein nächster Ball übers Netz wirft um, wer ihn nicht perfekt annimmt.', boxen: 'Du rennst los und schleuderst den anderen in die Seile.', hockey: 'Du pflügst übers Eis und fegst alle Gegner weg.',
  },
  {
    name: { volley: 'Fuchsfinte', boxen: 'Fuchstrick', hockey: 'Doppelpuck' },
    volley: 'Der Ring zeigt den anderen erst die falsche Stelle.', boxen: 'Puff! Du stehst plötzlich hinter dem anderen.', hockey: 'Bei deinem nächsten Schuss fliegen zwei Pucks. Nur einer ist echt.',
  },
  {
    name: { volley: 'Sandtaucher', boxen: 'Ringtaucher', hockey: 'Eistaucher' },
    volley: 'Du tauchst durch den Sand zum Ball und spielst ihn perfekt.', boxen: 'Du tauchst ab und kommst mit einem Kinnhaken wieder hoch.', hockey: 'Du schwimmst unter dem Eis. Niemand kann dich aufhalten.',
  },
  {
    name: { volley: 'Stinkball', boxen: 'Stinkbombe', hockey: 'Stinktor' },
    volley: 'Eine Wolke verdeckt den anderen den Ring.', boxen: 'Der andere läuft eine Weile verkehrt herum.', hockey: 'Eine Wolke vor dem Tor: Der Torwart sieht nichts mehr.',
  },
  {
    name: { volley: 'Rüsselkanone', boxen: 'Rüsseldusche', hockey: 'Rüsselkanone' },
    volley: 'Du saugst den Ball an und schießt ihn übers Netz.', boxen: 'Ein Wasserstrahl drückt den anderen in die Seile und nimmt ihm die Puste.', hockey: 'Du saugst den Puck an und schießt sofort perfekt.',
  },
  {
    name: { volley: 'Flatterschlag', boxen: 'Flatterfäuste', hockey: 'Flatterflug' },
    volley: 'Du bleibst in der Luft stehen und schmetterst perfekt.', boxen: 'Vier schnelle Treffer hintereinander.', hockey: 'Du fliegst mit dem Puck über alle hinweg.',
  },
  {
    name: { volley: 'Bauchrutscher', boxen: 'Bauchrutscher', hockey: 'Bauchrutscher' },
    volley: 'Du rutschst zum Ball und rettest ihn.', boxen: 'Du rutschst dem anderen die Beine weg und triffst danach doppelt.', hockey: 'Du rutschst durch die Gegner hindurch und wirfst sie um.',
  },
];
