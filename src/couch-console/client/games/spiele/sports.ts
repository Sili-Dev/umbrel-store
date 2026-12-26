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
      ['Schlag', 'Ohne Stick eine Gerade, zur Seite ein Haken, nach vorn ein Kinnhaken. Wechsle ab: Drei verschiedene Treffer sind eine Kombo!'],
      ['Schlag halten', 'Ausholen! Voll geladen bricht er jede Deckung. Eine Gerade bremst dich dabei, ein Haken oder Kinnhaken bricht dich ab.'],
      ['Deckung', 'Halten schützt. Drückst du genau im richtigen Moment, ist es eine Parade und du konterst doppelt.'],
      ['Stick antippen', 'Schnell zur Seite oder nach hinten: ausweichen.'],
    ],
    legs: 'Wer nur drauflos schlägt, kommt außer Puste. Am Boden? Drück im Takt der Zahlen. Drei Kämpfe, am Ende zählen alle Punkte.',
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
  {
    id: 'basket', name: 'Basketball', season: 'Sommer', hex: '#ff9f55', ready: true, single: false,
    how: [
      ['Wurf', 'Tippen passt. Halten zielt: loslassen, wenn der Balken fast voll ist. Von weit weg zählt es drei Punkte.'],
      ['Wurf am Korb', 'Dunk! Drückst du dort genau, wenn ein Pass ankommt, wird es ein Alley-Oop.'],
      ['Ohne Ball', 'Klauen greift nach dem Ball, der Sprung blockt Würfe. Mit Ball schlägst du einen Haken.'],
    ],
    legs: 'Zwei Minuten. Wer zweimal nacheinander trifft, läuft heiß.',
  },
  {
    id: 'snow', name: 'Schneeballschlacht', season: 'Winter', hex: '#c9b6ff', ready: true, single: false,
    how: [
      ['Wurf', 'Tippen wirft schnell, Halten wirft hart: loslassen, wenn der Balken fast voll ist. Der Stick zielt.'],
      ['Ducken', 'Halten formt neue Schneebälle, und die der anderen fliegen über dich weg.'],
      ['Ducken im letzten Moment', 'Fängt den Schneeball!'],
    ],
    legs: 'Nach drei Treffern bist du ein Schneemann. Stell dich zu Schneemännern aus deinem Team, um sie aufzutauen.',
  },
];

/** What each animal can do in each sport, in the order of CHARS. */
export const EXTRAS: (Record<SportId, string> & { name: Record<SportId, string> })[] = [
  {
    name: { volley: 'Zungenrettung', boxen: 'Zungenzug', hockey: 'Puckzunge', basket: 'Schnappzunge', snow: 'Kaltmacher' },
    volley: 'Deine Zunge holt den Ball, auch wenn er schon verloren ist.', boxen: 'Deine Zunge zieht den anderen heran und reißt die Deckung weg.', hockey: 'Deine Zunge schnappt den Puck von weitem.', basket: 'Deine Zunge angelt den Ball aus fremden Händen.', snow: 'Deine Zunge zieht jemanden zu dir und verpasst ihm eine Ladung Schnee.',
  },
  {
    name: { volley: 'Rammball', boxen: 'Sturmlauf', hockey: 'Schneepflug', basket: 'Durchmarsch', snow: 'Schneewalze' },
    volley: 'Dein nächster Ball übers Netz wirft um, wer ihn nicht perfekt annimmt.', boxen: 'Du rennst los und schleuderst den anderen in die Seile.', hockey: 'Du pflügst übers Eis und fegst alle Gegner weg.', basket: 'Du rennst alle um und nimmst den Ball mit.', snow: 'Du walzt durch Gegner und Schneemauern.',
  },
  {
    name: { volley: 'Fuchsfinte', boxen: 'Fuchstrick', hockey: 'Doppelpuck', basket: 'Fuchssprung', snow: 'Hinterhalt' },
    volley: 'Der Ring zeigt den anderen erst die falsche Stelle.', boxen: 'Puff! Du stehst plötzlich hinter dem anderen.', hockey: 'Bei deinem nächsten Schuss fliegen zwei Pucks. Nur einer ist echt.', basket: 'Puff! Mit Ball stehst du plötzlich am Korb, ohne Ball hinter dem, der ihn hat.', snow: 'Puff! Du stehst hinter jemandem und triffst perfekt.',
  },
  {
    name: { volley: 'Sandtaucher', boxen: 'Ringtaucher', hockey: 'Eistaucher', basket: 'Straßenhai', snow: 'Schneehai' },
    volley: 'Du tauchst durch den Sand zum Ball und spielst ihn perfekt.', boxen: 'Du tauchst ab und kommst mit einem Kinnhaken wieder hoch.', hockey: 'Du schwimmst unter dem Eis. Niemand kann dich aufhalten.', basket: 'Du tauchst unter dem Platz durch. Niemand kann dich aufhalten.', snow: 'Du schwimmst unter dem Schnee und tauchst unter jemandem auf.',
  },
  {
    name: { volley: 'Stinkball', boxen: 'Stinkbombe', hockey: 'Stinktor', basket: 'Stinkkorb', snow: 'Stinkschnee' },
    volley: 'Eine Wolke verdeckt den anderen den Ring.', boxen: 'Der andere läuft eine Weile verkehrt herum.', hockey: 'Eine Wolke vor dem Tor: Der Torwart sieht nichts mehr.', basket: 'Eine Wolke um euren Korb: Die anderen treffen kaum noch.', snow: 'Wer in der Wolke steht, läuft verkehrt herum und kann nicht werfen.',
  },
  {
    name: { volley: 'Rüsselkanone', boxen: 'Rüsseldusche', hockey: 'Rüsselkanone', basket: 'Rüsselwurf', snow: 'Schneekanone' },
    volley: 'Du saugst den Ball an und schießt ihn übers Netz.', boxen: 'Ein Wasserstrahl drückt den anderen in die Seile und nimmt ihm die Puste.', hockey: 'Du saugst den Puck an und schießt sofort perfekt.', basket: 'Dein Rüssel trifft von überall.', snow: 'Dein Rüssel schießt acht Schneebälle auf einmal.',
  },
  {
    name: { volley: 'Flatterschlag', boxen: 'Flatterfäuste', hockey: 'Flatterflug', basket: 'Flatterdunk', snow: 'Bombenhuhn' },
    volley: 'Du bleibst in der Luft stehen und schmetterst perfekt.', boxen: 'Vier schnelle Treffer hintereinander.', hockey: 'Du fliegst mit dem Puck über alle hinweg.', basket: 'Du flatterst von weit weg bis zum Korb und dunkst.', snow: 'Du flatterst hoch und lässt Schneebälle regnen.',
  },
  {
    name: { volley: 'Bauchrutscher', boxen: 'Bauchrutscher', hockey: 'Bauchrutscher', basket: 'Bauchrutscher', snow: 'Bauchrutscher' },
    volley: 'Du rutschst zum Ball und rettest ihn.', boxen: 'Du rutschst dem anderen die Beine weg und triffst danach doppelt.', hockey: 'Du rutschst durch die Gegner hindurch und wirfst sie um.', basket: 'Du rutschst allen die Beine weg.', snow: 'Du rutschst durch die anderen und seifst sie ein.',
  },
];
