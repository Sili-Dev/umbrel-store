import type { Extra } from './sim.ts';

// Who waits where, as far as phones and the big screen have to tell about it. The rules are in magna.ts and so on.

export type VillainId = 'magna' | 'kraken';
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
};

export type PlaceId = 'broadway' | 'harbour';
export const PLACES: Record<PlaceId, { name: string; villain: VillainId; about: string; saved: string }> = {
  broadway: { name: 'Broadway', villain: 'magna', about: 'Neonnacht mit U-Bahn, Kran und Wassertürmen', saved: 'Die Stadt ist gerettet!' },
  harbour: { name: 'Sturmhafen', villain: 'kraken', about: 'Wellen, Container und ein Frachter im Sturm', saved: 'Der Hafen ist gerettet!' },
};
/** `random` is a surprise every time. */
export type Choice = PlaceId | 'random';
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
