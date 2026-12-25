// Who fights, and what comes of two powers together.

export type Kind = 'energie' | 'wucht' | 'fessel' | 'schatten';
export const KINDS: Record<Kind, { name: string; hex: string }> = {
  energie: { name: 'Energie', hex: '#58e8ff' },
  wucht: { name: 'Wucht', hex: '#ff8a3d' },
  fessel: { name: 'Fessel', hex: '#6dff8a' },
  schatten: { name: 'Schatten', hex: '#c04dff' },
};

export type HeroId = 'titan' | 'vanguard' | 'thunder' | 'gamma' | 'venom' | 'deadeye' | 'hex' | 'web';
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
  force: string;
  finish: string;
  ult: string;
  about: string;
  /** Magna Carta can catch it. */
  metal?: string;
  /** Can use parts of the city as a weapon. */
  city?: string;
}

export const HEROES: Hero[] = [
  { id: 'titan', name: 'Titan Zero', kind: 'energie', hex: '#58e8ff', hp: 100, speed: 6.6, power: 1, cool: 4, air: 'Fliegen', force: 'Handstrahlen', finish: 'Raketenfaust', ult: 'Bruststrahl', about: 'Fliegt zwei Sekunden lang. Die KI im Helm findet Schwachstellen: Wer wankt, wird härter getroffen.', metal: 'Rüstung' },
  { id: 'vanguard', name: 'Vanguard', kind: 'wucht', hex: '#ff5b6b', hp: 110, speed: 6.9, power: 1.1, cool: 4.5, air: 'Sturmlauf', force: 'Schildwurf', finish: 'Schildstoß', ult: 'Schildsturm', about: 'Sein Schild hält von vorn alles auf, was fliegt, und prallt geworfen von Gegner zu Gegner.', metal: 'Schild' },
  { id: 'thunder', name: 'Thunderborn', kind: 'energie', hex: '#ffe14d', hp: 110, speed: 6.4, power: 1.15, cool: 5, air: 'Hammerflug', force: 'Hammerwurf', finish: 'Donnerklatscher', ult: 'Gewitter', about: 'Der Hammer kehrt immer zurück. Unterwegs fällt er auch Wassertürme und Reklametafeln.', metal: 'Hammer', city: 'fällt Wassertürme und Tafeln' },
  { id: 'gamma', name: 'Gammageddon', kind: 'wucht', hex: '#7dff5a', hp: 115, speed: 5.9, power: 1, cool: 5, air: 'Riesensprung', force: 'Heben', finish: 'Bodenhämmern', ult: 'Gammarausch', about: 'Jeder Treffer macht ihn wütender und stärker, ohne Grenze. Hebt alles hoch und wirft es.', city: 'wirft Taxis, Ampeln, alles' },
  { id: 'venom', name: 'Black Venom', kind: 'schatten', hex: '#c46bff', hp: 85, speed: 7.4, power: 1.05, cool: 4.5, air: 'Verschwinden', force: 'Elektroschock', finish: 'Beinschere', ult: 'Todestanz', about: 'Springt und ist zwei Sekunden lang unsichtbar. Schocks aus den Handgelenken lähmen.' },
  { id: 'deadeye', name: 'Deadeye', kind: 'fessel', hex: '#ff9d2e', hp: 95, speed: 6.8, power: 0.95, cool: 3.2, air: 'Seilpfeil', force: 'Pfeil', finish: 'Nahschuss', ult: 'Pfeilregen', about: 'Trifft immer. Der Reihe nach: Sprengpfeil, Schockpfeil, Seilpfeil.' },
  { id: 'hex', name: 'Crimson Hex', kind: 'schatten', hex: '#ff3d7e', hp: 90, speed: 6.5, power: 0.95, cool: 4.5, air: 'Schweben', force: 'Gedankenwurf', finish: 'Gedankenstoß', ult: 'Albtraum', about: 'Schleudert Trümmer und Taxis mit Gedanken. Im Albtraum läuft alles verkehrt herum.', city: 'schleudert Trümmer und Taxis' },
  { id: 'web', name: 'Webstrike', kind: 'fessel', hex: '#4dffc3', hp: 85, speed: 7.2, power: 0.95, cool: 4, air: 'Netzschwung', force: 'Netz', finish: 'Netzschleuder', ult: 'Riesennetz', about: 'Läuft Wände hoch, schwingt zweimal und weicht Geschossen aus. Fesselt oder reißt Tafeln herunter.', city: 'reißt Tafeln und Ampeln herunter' },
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

/** What the buttons do one after the other, the same for everyone. */
export const MOVES: [keys: string[], name: string, what: string][] = [
  [['Schlag', 'Schlag', 'Schlag'], 'Umhauer', 'Der dritte wirft um.'],
  [['Schlag', 'Schlag', 'Kraft'], 'Finale', 'Jeder hat ein eigenes. Verbraucht die Kraft nicht.'],
  [['Sprung', 'Sprung'], 'In der Luft', 'Fliegen, schwingen, verschwinden: je nach Figur.'],
  [['Sprung', 'Schlag'], 'Sturzangriff', 'Trifft alle rundherum.'],
];
