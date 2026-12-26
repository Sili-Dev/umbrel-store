import type { Food, Heat, MenuId } from './menu.ts';

// The places as text. One sign is one square metre, x to the right and z down.
// # wall · . kitchen · , dining room · digits crates, in the order of the menu · C counter · B board · S sink · P plates · T bin
// f fryer · o oven · n pot · g grill · D spit · X hot sauce · = hatch · R chute for dirty plates · d door · t table for two · q table for four · K till · E entrance · b gate of the bull

export interface Place {
  id: MenuId;
  name: string;
  about: string;
  rows: string[];
  /** What is said when the rush begins, and how much quicker guests come then. */
  rush: { says: string; quick: number };
  mishap: 'spit' | 'dough' | 'bull';
  /** Longer between two guests where a dish is more work. */
  slow: number;
}

export const PLACES: Place[] = [
  {
    id: 'doener', name: 'Dönerladen „Zum Drehwurm“', about: 'Der Spieß dreht sich, manchmal dreht er durch. Und nachts macht die Disco zu.', mishap: 'spit', slow: 1,
    rush: { says: 'Die Disco hat zu! Alle haben Hunger!', quick: 0.62 },
    rows: [
      '####################',
      '#CDCffCXCR,,,,,,,,,#',
      '1........=,,,,,,,,,E',
      '2........=,,q,,,t,,#',
      '3...CC...=,,,,,,,,,#',
      '4..BCCB..P,,t,,,t,,#',
      'T........d,,,,,,,,,#',
      '#........#,,q,,,t,,#',
      '#CBSSBCD.#,,,,,,,K,#',
      '####################',
    ],
  },
  {
    id: 'pizza', name: 'Pizzeria „Bella Bruchbuda“', about: 'Hier fliegt der Teig. Wer nicht fängt, kratzt ihn später von der Decke. Oder er kommt von allein.', mishap: 'dough', slow: 1.45,
    rush: { says: 'Ein Reisebus aus Wanne-Eickel ist da!', quick: 0.75 },
    rows: [
      '####################',
      '#C1234567CooooCnnCC#',
      '#..................#',
      'T..................S',
      '#..BCB..CCCC..BCB..S',
      '#..................#',
      '#CC==d===PCCC===R###',
      '#,,,,,,,,,,,,,,,,,,E',
      '#,,q,,,t,,,t,,,t,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,t,,,t,,,q,,,,,K,#',
      '####################',
    ],
  },
  {
    id: 'steak', name: 'Steakhouse „Zur flotten Rosi“', about: 'Blutig, medium oder durch. Rosi, der Hausbulle, sieht das alles sehr persönlich.', mishap: 'bull', slow: 1,
    rush: { says: 'Das Rodeo ist aus! Yee-haw!', quick: 0.72 },
    rows: [
      '####################',
      '#,,,,,,,,,RCgggffCX#',
      'E,,,,,,,,,=........1',
      '#,,t,,,q,,=........2',
      '#,,,,,,,,,=..CBBC..3',
      'b,,,,,,,,,P..CBBC..4',
      '#,,t,,,t,,=........5',
      '#,,,,,,,,,d........T',
      '#,,t,,,q,,#CCSSCBC.#',
      '#,K,,,,,,,##########',
      '####################',
    ],
  },
];

export type StationKind = 'crate' | 'counter' | 'board' | 'sink' | 'plates' | 'bin' | 'heat' | 'spit' | 'sauce' | 'hatch' | 'chute' | 'table' | 'till' | 'door';
export interface Spot { kind: StationKind; x: number; z: number; food?: Food; heat?: Heat; /** How many can sit at a table. */ seats?: 2 | 4 }
const KINDS: Record<string, StationKind> = { C: 'counter', B: 'board', S: 'sink', P: 'plates', T: 'bin', D: 'spit', X: 'sauce', '=': 'hatch', R: 'chute', K: 'till', E: 'door' };
const HEATS: Record<string, Heat> = { f: 'fry', o: 'oven', n: 'pot', g: 'grill' };

export interface Ground {
  w: number;
  d: number;
  spots: Spot[];
  /** Where one can walk: 0 nowhere, 1 kitchen, 2 dining room, 3 the door between them. */
  floor: Uint8Array;
  sign: (x: number, z: number) => string;
  gate: { x: number; z: number } | null;
}
export function survey(p: Place, food: Food[]): Ground {
  const [w, d] = [p.rows[0]!.length, p.rows.length];
  const sign = (x: number, z: number) => p.rows[z]?.[x] ?? '#';
  const spots: Spot[] = [];
  const floor = new Uint8Array(w * d);
  let gate: Ground['gate'] = null;
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    const c = sign(x, z);
    floor[z * w + x] = c === '.' ? 1 : c === ',' ? 2 : c === 'd' ? 3 : 0;
    if (c === 'b') gate = { x, z };
    else if (/\d/.test(c)) spots.push({ kind: 'crate', x, z, food: food[Number(c) - 1]! });
    else if (HEATS[c]) spots.push({ kind: 'heat', x, z, heat: HEATS[c]! });
    else if (c === 't' || c === 'q') spots.push({ kind: 'table', x, z, seats: c === 'q' ? 4 : 2 });
    else if (KINDS[c]) spots.push({ kind: KINDS[c]!, x, z });
  }
  return { w, d, spots, floor, sign, gate };
}
