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
  /** Computers fill up to so many, however few people there are. */
  field?: number;
  /** One after another: computers only fill up a team that would be empty. */
  turns?: boolean;
  /** So many each team needs; without it one is enough. */
  least?: number;
  /** One against one: nobody may be left over. */
  even?: boolean;
  /** What stands on the stick, if it is not walking. */
  stick?: string;
  /** Explained in a few lines before it starts. */
  how: [string, string][];
  /** What the legs do by themselves. */
  legs: string;
}
export const SPORTS: Sport[] = [
  {
    id: 'volley', name: 'Volleyball', season: 'Sommer', hex: '#ffc928', ready: true, single: false, least: 2,
    how: [
      ['Ball', 'Drück, wenn sich der Ring schließt. Die dritte Berührung geht übers Netz.'],
      ['Sprung, dann Ball', 'Schmettern! Triff am höchsten Punkt. Der Stick zielt.'],
      ['Sprung am Netz', 'Blockt den Schmetterball der anderen.'],
    ],
    legs: 'Lauf mit dem Stick zum Ring. Wer länger loslässt, geht langsam von selbst hin.',
  },
  {
    id: 'boxen', name: 'Boxen', season: 'Halle', hex: '#8fc0ff', ready: true, single: true, even: true,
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
  {
    id: 'ski', name: 'Freestyle-Ski', season: 'Winter', hex: '#8fe6ef', ready: true, single: true, turns: true, stick: 'Lenken und drehen',
    how: [
      ['Schwung holen', 'Vor der Schanze halten und genau an der roten Kante loslassen.'],
      ['In der Luft', 'Salto halten dreht dich über Kopf, der Stick dreht dich im Kreis, und mit dem Grab greifst du an den Ski. Lande gerade!'],
      ['Schienen', 'Hüpf hinauf und halte mit dem Stick die Balance. Schwere Schienen zählen mehr.'],
      ['Im Sessellift', 'Wirf Schneebälle auf den, der fährt. Danach gibst du eine Note.'],
    ],
    legs: 'Einer nach dem anderen, jeder zweimal, der bessere Lauf zählt. Derselbe Trick noch einmal gibt nur halbe Punkte.',
  },
  {
    id: 'bike', name: 'Biken', season: 'Sommer', hex: '#f3b9d2', ready: true, single: true, field: 6, stick: 'Lenken',
    how: [
      ['Trails', 'Blau ist leicht, Rot hat Schanzen, Schwarz ist am schnellsten, aber voller Felsen. Oder du fährst querfeldein und kürzt ab: Das bremst, und dort stehen Bäume!'],
      ['Treten', 'Halten macht dich schnell, vor allem wo es flach ist. Aber es kostet Puste! In der Luft wird es ein Salto.'],
      ['Sprung', 'Über Steine und Baumstümpfe hinweg. Kurz vor der Kante einer Schanze springst du höher.'],
    ],
    legs: 'Vom Gipfel bis ins Dorf, alle gleichzeitig. Bergab Stick nach oben: klein machen, das ist schneller. Tore geben Schwung und Puste. Wer zuerst unten ist, gewinnt.',
  },
  {
    id: 'dive', name: 'Turmspringen', season: 'Sommer', hex: '#8fdcb8', ready: true, single: true, field: 6, stick: 'Balance',
    how: [
      ['Absprung', 'Drück genau bei „Hopp!“ und halte fest: Klein gemacht drehst du Salti.'],
      ['Loslassen', 'Streckt dich. Komm gerade ins Wasser, sonst gibt es einen Bauchklatscher!'],
      ['Schubsen', 'Bringt den Nachbarn auf dem Brett ins Wackeln. In der Luft wird daraus eine Schraube.'],
    ],
    legs: 'Stick zur Seite: Balance. Stick nach unten: rückwärts. Drei Sprünge, jedes Mal höher. Schwere Sprünge zählen mehr, derselbe Sprung noch einmal weniger.',
  },  {
    id: 'sumo', name: 'Sumo', season: 'Halle', hex: '#ffb3a1', ready: true, single: true, field: 6,
    how: [
      ['Bauchstoß', 'Tippen stößt kurz, Halten holt Schwung. Volle Wampe schiebt die anderen aus dem Ring! Aber stoß nicht ins Leere.'],
      ['Dagegenhalten', 'Bremst jeden Stoß. Genau im richtigen Moment prallen die anderen an dir ab.'],
      ['Umgekugelt?', 'Drück schnell den großen Knopf, um wieder aufzustehen.'],
    ],
    legs: 'Der Ring schrumpft. Wer rausfliegt, wirft Kissen. Vier Runden, jeder Rauswurf gibt einen Punkt extra.',
  },
  {
    id: 'bob', name: 'Bobrennen', season: 'Winter', hex: '#a9cbff', ready: true, single: false, stick: 'Lehnen',
    how: [
      ['Schieben', 'Drückt am Start im Takt: Hau – ruck! Dann rechtzeitig reinspringen, sonst wirst du hinterhergeschleift.'],
      ['Stick', 'Lehnt euch alle zusammen in die Kurve, sonst kippt der Bob um!'],
      ['Rempeln', 'Schlägt nach dem anderen Bob. Drückt ihr alle gleichzeitig, gibt es ein Hauruck!'],
      ['Ducken', 'Halten macht euch auf der Geraden schneller und schützt vor Remplern.'],
    ],
    legs: 'Ein ganzes Team sitzt in einem Bob. Wer zuerst zwei Läufe gewinnt, hat gewonnen.',
  },
];

/** What each animal can do in each sport, in the order of CHARS. */
export const EXTRAS: (Record<SportId, string> & { name: Record<SportId, string> })[] = [
  {
    name: { volley: 'Zungenrettung', boxen: 'Zungenzug', hockey: 'Puckzunge', basket: 'Schnappzunge', snow: 'Kaltmacher', ski: 'Zungensprung', bike: 'Zungenschlepper', dive: 'Zungenbungee', sumo: 'Zungenschleuder', bob: 'Schleppzunge' },
    volley: 'Deine Zunge holt den Ball, auch wenn er schon verloren ist.', boxen: 'Deine Zunge zieht den anderen heran und reißt die Deckung weg.', hockey: 'Deine Zunge schnappt den Puck von weitem.', basket: 'Deine Zunge angelt den Ball aus fremden Händen.', snow: 'Deine Zunge zieht jemanden zu dir und verpasst ihm eine Ladung Schnee.',
    ski: 'Deine Zunge zieht dich in der Luft noch einmal hoch.', bike: 'Deine Zunge zieht dich am Vordermann vorbei.',
    dive: 'Deine Zunge zieht dich in der Luft noch einmal hoch.',
    sumo: 'Deine Zunge packt jemanden und schleudert ihn an dir vorbei.', bob: 'Deine Zunge zieht euch nach vorn und bremst die anderen.',
  },
  {
    name: { volley: 'Rammball', boxen: 'Sturmlauf', hockey: 'Schneepflug', basket: 'Durchmarsch', snow: 'Schneewalze', ski: 'Standfest', bike: 'Bulldozer', dive: 'Brettbeben', sumo: 'Dampfwalze', bob: 'Rammbob' },
    volley: 'Dein nächster Ball übers Netz wirft um, wer ihn nicht perfekt annimmt.', boxen: 'Du rennst los und schleuderst den anderen in die Seile.', hockey: 'Du pflügst übers Eis und fegst alle Gegner weg.', basket: 'Du rennst alle um und nimmst den Ball mit.', snow: 'Du walzt durch Gegner und Schneemauern.',
    ski: 'Eine Weile wirft dich nichts um: kein Schneeball, keine Schiene, keine schiefe Landung.', bike: 'Du rast los und schiebst alle zur Seite.',
    dive: 'Du stampfst aufs Brett, und alle anderen wackeln.',
    sumo: 'Du stürmst los und schiebst alle vor dir her.', bob: 'Euer Bob stürmt los und wirft den anderen um.',
  },
  {
    name: { volley: 'Fuchsfinte', boxen: 'Fuchstrick', hockey: 'Doppelpuck', basket: 'Fuchssprung', snow: 'Hinterhalt', ski: 'Jurytrick', bike: 'Reifentausch', dive: 'Jurytrick', sumo: 'Platztausch', bob: 'Bobtausch' },
    volley: 'Der Ring zeigt den anderen erst die falsche Stelle.', boxen: 'Puff! Du stehst plötzlich hinter dem anderen.', hockey: 'Bei deinem nächsten Schuss fliegen zwei Pucks. Nur einer ist echt.', basket: 'Puff! Mit Ball stehst du plötzlich am Korb, ohne Ball hinter dem, der ihn hat.', snow: 'Puff! Du stehst hinter jemandem und triffst perfekt.',
    ski: 'Dein nächster Trick zählt doppelt.', bike: 'Puff! Du tauschst den Platz mit dem, der vor dir fährt.',
    dive: 'Die Jury hält deinen Sprung für viel schwieriger.',
    sumo: 'Puff! Du tauschst den Platz mit dem, der am besten steht.', bob: 'Puff! Ihr tauscht den Platz mit dem Bob vor euch.',
  },
  {
    name: { volley: 'Sandtaucher', boxen: 'Ringtaucher', hockey: 'Eistaucher', basket: 'Straßenhai', snow: 'Schneehai', ski: 'Haifischlandung', bike: 'Erdhai', dive: 'Haifischsprung', sumo: 'Ringhai', bob: 'Haifischkufen' },
    volley: 'Du tauchst durch den Sand zum Ball und spielst ihn perfekt.', boxen: 'Du tauchst ab und kommst mit einem Kinnhaken wieder hoch.', hockey: 'Du schwimmst unter dem Eis. Niemand kann dich aufhalten.', basket: 'Du tauchst unter dem Platz durch. Niemand kann dich aufhalten.', snow: 'Du schwimmst unter dem Schnee und tauchst unter jemandem auf.',
    ski: 'Du landest perfekt, egal wie schief du bist.', bike: 'Du tauchst schnell unter allem hindurch.',
    dive: 'Du tauchst perfekt ein, egal wie schief du bist.',
    sumo: 'Du tauchst unter jemandem auf und wirfst ihn um.', bob: 'Euer Bob liegt wie auf Schienen und kann nicht kippen.',
  },
  {
    name: { volley: 'Stinkball', boxen: 'Stinkbombe', hockey: 'Stinktor', basket: 'Stinkkorb', snow: 'Stinkschnee', ski: 'Raketenpups', bike: 'Auspuff', dive: 'Raketenpups', sumo: 'Stinkbombe', bob: 'Pupsantrieb' },
    volley: 'Eine Wolke verdeckt den anderen den Ring.', boxen: 'Der andere läuft eine Weile verkehrt herum.', hockey: 'Eine Wolke vor dem Tor: Der Torwart sieht nichts mehr.', basket: 'Eine Wolke um euren Korb: Die anderen treffen kaum noch.', snow: 'Wer in der Wolke steht, läuft verkehrt herum und kann nicht werfen.',
    ski: 'Ein Pups schiebt dich hoch und dreht dich schneller.', bike: 'Schub für dich, Stinkwolken für alle hinter dir.',
    dive: 'Ein Pups schiebt dich hoch und dreht dich schneller.',
    sumo: 'Der Pups schiebt alle weg, und in der Wolke läuft jeder verkehrt herum.', bob: 'Schub für euch, Stinkwolken für die anderen.',
  },
  {
    name: { volley: 'Rüsselkanone', boxen: 'Rüsseldusche', hockey: 'Rüsselkanone', basket: 'Rüsselwurf', snow: 'Schneekanone', ski: 'Rüsseldusche', bike: 'Hochdruckreiniger', dive: 'Rüsseldusche', sumo: 'Rüsseldusche', bob: 'Glatteis' },
    volley: 'Du saugst den Ball an und schießt ihn übers Netz.', boxen: 'Ein Wasserstrahl drückt den anderen in die Seile und nimmt ihm die Puste.', hockey: 'Du saugst den Puck an und schießt sofort perfekt.', basket: 'Dein Rüssel trifft von überall.', snow: 'Dein Rüssel schießt acht Schneebälle auf einmal.',
    ski: 'Du spritzt den Sessellift nass. Eine Weile kann niemand werfen.', bike: 'Dein Wasserstrahl spritzt alle vor dir zur Seite.',
    dive: 'Dein Wasserstrahl bringt alle in der Nähe ins Wackeln.',
    sumo: 'Dein Wasserstrahl spült die anderen aus dem Ring.', bob: 'Dein Wasserstrahl bringt den anderen Bob ins Rutschen.',
  },
  {
    name: { volley: 'Flatterschlag', boxen: 'Flatterfäuste', hockey: 'Flatterflug', basket: 'Flatterdunk', snow: 'Bombenhuhn', ski: 'Skiflug', bike: 'Flugrad', dive: 'Flattersprung', sumo: 'Hühnerbombe', bob: 'Flugbob' },
    volley: 'Du bleibst in der Luft stehen und schmetterst perfekt.', boxen: 'Vier schnelle Treffer hintereinander.', hockey: 'Du fliegst mit dem Puck über alle hinweg.', basket: 'Du flatterst von weit weg bis zum Korb und dunkst.', snow: 'Du flatterst hoch und lässt Schneebälle regnen.',
    ski: 'Du fliegst viel länger und hast mehr Zeit für Tricks.', bike: 'Du fliegst über alles hinweg.',
    dive: 'Du flatterst und hast viel mehr Zeit für Tricks.',
    sumo: 'Du flatterst hoch und plumpst auf die anderen. Rettet dich sogar, wenn du schon fällst!', bob: 'Euer Bob fliegt ein Stück und kann nicht umkippen.',
  },
  {
    name: { volley: 'Bauchrutscher', boxen: 'Bauchrutscher', hockey: 'Bauchrutscher', basket: 'Bauchrutscher', snow: 'Bauchrutscher', ski: 'Pinguinkreisel', bike: 'Bauchrakete', dive: 'Doppelschraube', sumo: 'Bauchrutscher', bob: 'Pinguinschub' },
    volley: 'Du rutschst zum Ball und rettest ihn.', boxen: 'Du rutschst dem anderen die Beine weg und triffst danach doppelt.', hockey: 'Du rutschst durch die Gegner hindurch und wirfst sie um.', basket: 'Du rutschst allen die Beine weg.', snow: 'Du rutschst durch die anderen und seifst sie ein.',
    ski: 'Du drehst dich blitzschnell im Kreis.', bike: 'Du rutschst auf dem Bauch allen davon und schiebst sie zur Seite.',
    dive: 'Zwei blitzschnelle Schrauben auf einmal.',
    sumo: 'Du rutschst los und wirfst alle um.', bob: 'Du schiebst euren Bob mit voller Kraft an.',
  },
];
