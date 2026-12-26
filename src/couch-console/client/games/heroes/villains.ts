import type { Extra } from './sim.ts';

// Who waits where, as far as phones and the big screen have to tell about it. The rules are in magna.ts and so on.

export type VillainId = 'magna' | 'kraken' | 'jackpot';
export interface Button {
  label: string;
  /** Seconds until it can be done again, and until the first time. */
  cool: number;
  first: number;
}
export interface Rogue {
  name: string;
  /** In a sentence: „trefft ihn“. */
  whom: string;
  hex: string;
  /** What the phone says as soon as the biggest attack is ready. */
  ready: string;
  acts: [string, string, string];
  power: string;
  ult: string;
  extras: Partial<Record<Extra, Button>>;
  /** What the button says while pressing it again ends the attack. */
  stop?: Partial<Record<Extra, string>>;
  /** What covers it, and what one sees when that is gone. */
  shell: string;
  open: string;
  about: string;
  tips: string[];
}
export const VILLAINS: Record<VillainId, Rogue> = {
  magna: {
    name: 'Magna Carta', whom: 'sie', hex: '#ff4fd8', ready: 'Deine Arie ist bereit!', acts: ['Der Auftritt', 'Der Kostümwechsel', 'Die Zugabe'], power: 'Magnet', ult: 'Arie',
    extras: { quake: { label: 'Beben', cool: 8, first: 5 }, drag: { label: 'Sog', cool: 12, first: 8 }, rain: { label: 'Schrottregen', cool: 15, first: 12 } },
    shell: 'Panzer', open: 'Der Kern liegt frei! Drauf!',
    about: 'Die magnetische Operndiva. Sie wirft mit Taxis und stiehlt Hammer, Schild und Rüstung.',
    tips: ['Bleib nicht an ihr stehen: Sträubt sie sich, entlädt sie sich gleich.', 'Kombinationen mit Energie befreien, was sie gestohlen hat.'],
  },
  kraken: {
    name: 'Käpt’n Kraken', whom: 'ihn', hex: '#2fe6c0', ready: 'Dein Mahlstrom ist bereit!', acts: ['Der Landgang', 'Der Riese der Tiefe', 'Die Sintflut'], power: 'Fracht', ult: 'Mahlstrom',
    extras: { grab: { label: 'Packen', cool: 9, first: 5 }, arms: { label: 'Fangarme', cool: 8, first: 7 }, flood: { label: 'Springflut', cool: 17, first: 11 } },
    shell: 'Muschelpanzer', open: 'Das Helmglas ist gesprungen! Drauf!',
    about: 'Ein uralter Tiefseetaucher mit sechs Riesenarmen. Er packt Helden, wirft Fracht und flutet den Hafen.',
    tips: ['Hat er jemanden gepackt, schlagt auf ihn ein: Dann lässt er los.', 'Im Wasser trifft ihn Energie viel stärker.', 'Über Wellen springst du, bei Flut bist du oben schneller.'],
  },
  jackpot: {
    name: 'Don Jackpot', whom: 'ihn', hex: '#ffbe1a', ready: 'Dein Jackpot ist bereit!', acts: ['Hereinspaziert!', 'Der einarmige Bandit', 'Alles oder nichts'], power: 'Karten', ult: 'Jackpot',
    extras: { spin: { label: 'Glücksrad', cool: 8, first: 4 }, trick: { label: 'Zaubertrick', cool: 10, first: 7 }, cars: { label: 'Autoscooter', cool: 12, first: 9 } },
    stop: { spin: 'Stopp!' },
    shell: 'Goldpanzer', open: 'Der Münzschacht steht offen! Drauf!',
    about: 'Der Herr des Geister-Rummels. Sein Glücksrad entscheidet, was als Nächstes passiert: Karten, Münzregen, Bomben, Trommelwirbel oder die Sieben.',
    tips: ['Dreht sich sein Glücksrad, schlagt fest auf ihn ein: Dann kippt es auf die Niete, und er sieht Sterne.', 'Solange er Sterne sieht, trifft ihn alles viel stärker.', 'Über Autoscooter und Trommelwellen springst du.'],
  },
};

export type PlaceId = 'broadway' | 'harbour' | 'fair';
export const PLACES: Record<PlaceId, { name: string; villain: VillainId; about: string; saved: string }> = {
  broadway: { name: 'Broadway', villain: 'magna', about: 'Neonnacht mit U-Bahn, Kran und Wassertürmen', saved: 'Die Stadt ist gerettet!' },
  harbour: { name: 'Sturmhafen', villain: 'kraken', about: 'Wellen, Container und ein Frachter im Sturm', saved: 'Der Hafen ist gerettet!' },
  fair: { name: 'Geister-Rummel', villain: 'jackpot', about: 'Achterbahn, Riesenrad und ein Karussell, das durchdreht', saved: 'Der Spuk ist vorbei!' },
};
/** `random` is a surprise every time. */
export type Choice = PlaceId | 'random';
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
