// Who fights, and what comes of two powers together.

export type Kind = 'energie' | 'wucht' | 'fessel' | 'schatten';
export const KINDS: Record<Kind, { name: string; hex: string }> = {
  energie: { name: 'Energie', hex: '#58e8ff' },
  wucht: { name: 'Wucht', hex: '#ff8a3d' },
  fessel: { name: 'Fessel', hex: '#6dff8a' },
  schatten: { name: 'Schatten', hex: '#c04dff' },
};

export type HeroId = 'titan' | 'vanguard' | 'thunder' | 'gamma' | 'venom' | 'deadeye' | 'hex' | 'web';
/** How a body moves. 1 is ordinary. */
export interface Body {
  /** How fast it gets going, and stops again. */
  grip: number;
  /** Radians a second. */
  turn: number;
  /** How long a blow takes. */
  swing: number;
  /** How hard it falls; it still jumps as high as everyone. */
  fall: number;
  /** Heavy ones are not pushed far and do not flinch. */
  mass: number;
}
export const PLAIN: Body = { grip: 14, turn: 40, swing: 1, fall: 1, mass: 1 };
export interface Hero {
  id: HeroId;
  name: string;
  kind: Kind;
  /** Everything of this hero glows in it, so it is found in the dark. */
  hex: string;
  hp: number;
  /** Metres a second. */
  speed: number;
  /** Times the damage of a blow. */
  power: number;
  /** Seconds between two uses of the power. */
  cool: number;
  air: string;
  /** The first button: what it is called, how many metres it reaches, and what is special about it. */
  strike: { name: string; reach: number; what: string };
  force: string;
  finish: string;
  ult: string;
  body: Body;
  /** What a fully charged power does on top. */
  full: string;
  about: string;
  /** Magna Carta can catch it. */
  metal?: string;
  /** Can use parts of the city as a weapon. */
  city?: string;
}

export const HEROES: Hero[] = [
  { id: 'titan', name: 'Titan Zero', kind: 'energie', hex: '#58e8ff', hp: 100, speed: 6.3, power: 1.1, cool: 4, air: 'Fliegen', strike: { name: 'Düsenhieb', reach: 2.9, what: 'Zündet die Düsen und schießt auf Gegner zu, auch aus drei Metern' }, force: 'Handstrahlen', finish: 'Raketenfaust', ult: 'Bruststrahl', body: { grip: 6.5, turn: 10, swing: 1.12, fall: 1.05, mass: 1.25 }, full: 'Der Strahl geht durch alle hindurch', about: 'Fliegt zwei Sekunden lang. Die KI im Helm findet Schwachstellen: Wer wankt, wird härter getroffen.', metal: 'Rüstung' },
  { id: 'vanguard', name: 'Vanguard', kind: 'wucht', hex: '#ff5b6b', hp: 110, speed: 6.7, power: 1.15, cool: 4.5, air: 'Sturmlauf', strike: { name: 'Schildhieb', reach: 1.35, what: 'Stößt weit zurück. Auch beim Zuschlagen hält der Schild Geschosse von vorn auf' }, force: 'Schildwurf', finish: 'Schildstoß', ult: 'Schildsturm', body: { grip: 8, turn: 11, swing: 1.1, fall: 1.05, mass: 1.3 }, full: 'Der Schild prallt fünfmal ab', about: 'Sein Schild hält von vorn alles auf, was fliegt, und prallt geworfen von Gegner zu Gegner.', metal: 'Schild' },
  { id: 'thunder', name: 'Thunderborn', kind: 'energie', hex: '#ffe14d', hp: 118, speed: 6.3, power: 1.38, cool: 4.4, air: 'Hammerflug', strike: { name: 'Hammerschwung', reach: 1.9, what: 'Trifft alle in weitem Bogen. Der dritte schickt einen Blitz zum Nächsten weiter' }, force: 'Hammerwurf', finish: 'Donnerklatscher', ult: 'Gewitter', body: { grip: 5.5, turn: 8, swing: 1.3, fall: 1.12, mass: 1.4 }, full: 'Der Hammer schlägt mit einem Blitz ein', about: 'Der Hammer kehrt immer zurück. Unterwegs fällt er auch Wassertürme und Reklametafeln.', metal: 'Hammer', city: 'fällt Wassertürme und Tafeln' },
  { id: 'gamma', name: 'Gammageddon', kind: 'wucht', hex: '#7dff5a', hp: 115, speed: 5.4, power: 1.3, cool: 5, air: 'Riesensprung', strike: { name: 'Pranke', reach: 1.5, what: 'Trifft alle rundherum, auch hinter ihm' }, force: 'Heben', finish: 'Bodenhämmern', ult: 'Gammarausch', body: { grip: 3.8, turn: 6, swing: 1.5, fall: 1.25, mass: 1.9 }, full: 'Der Wurf kommt mit voller Wucht', about: 'Jeder Treffer macht ihn wütender und stärker, ohne Grenze. Hebt alles hoch und wirft es.', city: 'wirft Taxis, Ampeln, alles' },
  { id: 'venom', name: 'Black Venom', kind: 'schatten', hex: '#c46bff', hp: 85, speed: 7.8, power: 0.92, cool: 4.5, air: 'Verschwinden', strike: { name: 'Schattenhieb', reach: 1.35, what: 'Huscht durch den Gegner hindurch. Von hinten oder unsichtbar trifft sie viel härter' }, force: 'Elektroschock', finish: 'Beinschere', ult: 'Todestanz', body: { grip: 19, turn: 30, swing: 0.76, fall: 0.92, mass: 0.75 }, full: 'Der Schock lähmt doppelt so lang', about: 'Springt und ist zwei Sekunden lang unsichtbar. Schocks aus den Handgelenken lähmen.' },
  { id: 'deadeye', name: 'Deadeye', kind: 'fessel', hex: '#ff9d2e', hp: 95, speed: 6.9, power: 0.95, cool: 3.2, air: 'Seilpfeil', strike: { name: 'Schnellschuss', reach: 7, what: 'Kleine Pfeile aus sieben Metern, dafür schwächer' }, force: 'Pfeil', finish: 'Nahschuss', ult: 'Pfeilregen', body: { grip: 11, turn: 18, swing: 0.95, fall: 1, mass: 1 }, full: 'Drei Pfeile auf einmal', about: 'Trifft immer. Der Reihe nach: Sprengpfeil, Schockpfeil, Seilpfeil.' },
  { id: 'hex', name: 'Crimson Hex', kind: 'schatten', hex: '#ff3d7e', hp: 95, speed: 6.5, power: 1.05, cool: 4.5, air: 'Schweben', strike: { name: 'Fluchstoß', reach: 3.6, what: 'Trifft ohne Berührung auf vier Meter, auch mehrere hintereinander. Der dritte schleudert hoch' }, force: 'Gedankenwurf', finish: 'Gedankenstoß', ult: 'Albtraum', body: { grip: 6.5, turn: 13, swing: 1.08, fall: 0.8, mass: 0.85 }, full: 'Fünf Trümmer statt drei', about: 'Schleudert Trümmer und Taxis mit Gedanken. Im Albtraum läuft alles verkehrt herum.', city: 'schleudert Trümmer und Taxis' },
  { id: 'web', name: 'Webstrike', kind: 'fessel', hex: '#4dffc3', hp: 85, speed: 7.6, power: 0.92, cool: 4, air: 'Netzschwung', strike: { name: 'Netzpeitsche', reach: 3.2, what: 'Holt Gegner aus der Ferne heran, der dritte tritt sie weg' }, force: 'Netz', finish: 'Netzschleuder', ult: 'Riesennetz', body: { grip: 16, turn: 26, swing: 0.8, fall: 0.86, mass: 0.75 }, full: 'Das Netz fängt alle ringsum', about: 'Läuft Wände hoch, schwingt am Faden durch die Stadt und weicht Geschossen aus. Fesselt oder reißt Tafeln herunter.', city: 'reißt Tafeln und Ampeln herunter' },
];

export type ComboId = 'spannung' | 'donner' | 'stromnetz' | 'geist' | 'beben' | 'schleuder' | 'meteor' | 'kokon' | 'marionette' | 'albtraum';
export const COMBOS: Record<ComboId, { name: string; of: [Kind, Kind]; what: string }> = {
  spannung: { name: 'Überspannung', of: ['energie', 'energie'], what: 'Blitz springt auf alle Gegner' },
  donner: { name: 'Donnerschlag', of: ['energie', 'wucht'], what: 'große Schockwelle' },
  stromnetz: { name: 'Stromnetz', of: ['energie', 'fessel'], what: 'lähmt alle im Netz' },
  geist: { name: 'Geisterblitz', of: ['energie', 'schatten'], what: 'verfolgt sein Ziel' },
  beben: { name: 'Erdbeben', of: ['wucht', 'wucht'], what: 'wirft alle um' },
  schleuder: { name: 'Schleuder', of: ['wucht', 'fessel'], what: 'schießt ein Taxi' },
  meteor: { name: 'Meteor', of: ['wucht', 'schatten'], what: 'Trümmer von oben' },
  kokon: { name: 'Kokon', of: ['fessel', 'fessel'], what: 'Ziel sitzt fest' },
  marionette: { name: 'Marionette', of: ['fessel', 'schatten'], what: 'Ziel schlägt seine Fans' },
  albtraum: { name: 'Albtraum', of: ['schatten', 'schatten'], what: 'Ziel jagt Trugbilder' },
};
export const combo = (a: Kind, b: Kind) => (Object.keys(COMBOS) as ComboId[]).find((c) => {
  const [x, y] = COMBOS[c].of;
  return (x === a && y === b) || (x === b && y === a);
})!;

/** What the buttons do one after the other, with the name of the first one. */
export const movesOf = (strike: string): [keys: string[], name: string, what: string][] => [
  [[strike, strike, strike], 'Umhauer', 'Der dritte wirft um.'],
  [[strike, strike, 'Kraft'], 'Finale', 'Jeder hat ein eigenes. Verbraucht die Kraft nicht.'],
  [[strike, 'halten'], 'Wuchtschlag', 'Je länger, desto härter. Loslassen schlägt zu. Wer getroffen wird, verliert die Ladung.'],
  [['Kraft', 'halten'], 'Volle Kraft', 'Stärker, schneller und mit einem Extra. Geht auch beim Finale und beim Werfen.'],
  [['Sprung', 'Sprung'], 'In der Luft', 'Fliegen, schwingen, verschwinden: je nach Figur.'],
  [['Sprung', strike], 'Sturzangriff', 'Trifft alle rundherum.'],
];
