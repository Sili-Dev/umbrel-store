import type { Food, Heat, MenuId } from './menu.ts';
import type { Perk } from './career.ts';
import type { NightId } from './nights.ts';

// The places as text. One sign is one square metre, x to the right and z down.
// # wall · . kitchen · , dining room · digits crates, in the order of the menu · C counter · B board · S sink · P plates · T bin
// > v < ^ belt, and where it goes · M its motor · W dish washer · Z fuse box
// f fryer · o oven · n pot · g grill · a pan · e coffee machine · H tap · O fire box, for wood · A dragon · D spit · X hot sauce · = hatch · R chute for dirty plates · d door · t table for two · q table for four · K till · E entrance · b gate of the bull

export interface Place {
  id: MenuId;
  name: string;
  about: string;
  rows: string[];
  /** What is said when the rush begins, and how much quicker guests come then. */
  rush: { says: string; quick: number };
  mishap: 'spit' | 'dough' | 'bull' | 'curve' | 'belt' | 'snow' | 'dragon' | 'klaus';
  /** Drinks only: the tables are seats at the counter, guests order across it, and at the door somebody looks at their papers. */
  bar?: true;
  /** Longer between two guests where a dish is more work. */
  slow: number;
  /** Where another stove goes, once it has been bought. */
  more: { x: number; z: number; sign: string };
  /** Where the fuse box hangs in the night without power. */
  fuse: { x: number; z: number };
  /** What is different here, for the phone. */
  tip?: [string, string][];
}

export const PLACES: Place[] = [
  {
    id: 'doener', name: 'Dönerladen „Zum Drehwurm“', about: 'Der Spieß dreht sich, manchmal dreht er durch. Und nachts macht die Disco zu.', mishap: 'spit', slow: 1, more: { x: 3, z: 1, sign: 'f' }, fuse: { x: 0, z: 7 },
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
    id: 'pizza', name: 'Pizzeria „Bella Bruchbuda“', about: 'Hier fliegt der Teig. Wer nicht fängt, kratzt ihn später von der Decke. Oder er kommt von allein.', mishap: 'dough', slow: 1.45, more: { x: 9, z: 1, sign: 'o' }, fuse: { x: 0, z: 2 },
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
    id: 'steak', name: 'Steakhouse „Zur flotten Rosi“', about: 'Blutig, medium oder durch. Rosi, der Hausbulle, sieht das alles sehr persönlich.', mishap: 'bull', slow: 1, more: { x: 11, z: 1, sign: 'g' }, fuse: { x: 11, z: 8 },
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
  {
    id: 'truck', name: 'Imbisswagen „Zur schiefen Achse“', about: 'Der Wagen hält nie an. In jeder Kurve rutscht, was nicht festgehalten wird. Den Fahrer hat noch niemand gesehen.', mishap: 'curve', slow: 1, more: { x: 15, z: 1, sign: 'f' }, fuse: { x: 18, z: 8 },
    rush: { says: 'Das Schützenfest springt auf!', quick: 0.75 },
    tip: [['Kurven', 'Wenn „Kurve!“ dasteht: Essen von den Arbeitsflächen nehmen oder daneben stehen und es mit leeren Händen auffangen.'], ['Herd', 'Was brät, bleibt liegen. Was herumliegt, fliegt.']],
    rows: [
      '####################',
      '#,,,,,,,,,RCggfCXCC#',
      'E,,,,,,,,,=........1',
      '#,,q,,,t,,=........2',
      '#,,,,,,,,,P..CBBC..3',
      '#,,,,,,,,,=..CBBC..4',
      '#,,t,,,q,,=........5',
      '#,,,,,,,,,d........6',
      '#,K,,,,,,,#TCSSCBCC#',
      '####################',
    ],
  },
  {
    id: 'sushi', name: 'Sushi-Bar „Zum nervösen Lachs“', about: 'Das Essen fährt Karussell, und wer am Band sitzt, greift zu. Manchmal kriegt das Band schlechte Laune.', mishap: 'belt', slow: 1.2, more: { x: 5, z: 1, sign: 'n' }, fuse: { x: 9, z: 2 },
    rush: { says: 'Der Karateverein hat Feierabend!', quick: 0.75 },
    tip: [['Das Band', 'Fertige Teller kommen aufs Band. Wer daran sitzt, nimmt sich seins selbst. Zu den anderen Tischen trägt es der Service.'], ['Band spinnt', 'Am roten Motor in der Küche den grünen Knopf halten, sonst fliegen die Teller aus der Kurve.']],
    rows: [
      '####################',
      '#nnfPCBBX#,,,,,,,,,#',
      '1........#,,,,,,,,,E',
      '2........#,,t,,t,,,#',
      '3..CC.>>>>>>>>>>v,,#',
      '4..CC.^<<<<<<<<<<,,#',
      '5........#,,t,,t,,,#',
      '6........d,,,,,,,,,#',
      'T........R,,q,,q,,,#',
      '#CCSSMCCC#,,,,,,,K,#',
      '####################',
    ],
  },
  {
    id: 'alm', name: 'Berghütte „Zur letzten Lawine“', about: 'Der Ofen frisst Holz, und der Berg hustet. Wer rein will, muss warten, bis jemand geschaufelt hat.', mishap: 'snow', slow: 1.3, more: { x: 12, z: 6, sign: 'n' }, fuse: { x: 0, z: 7 },
    rush: { says: 'Die letzte Gondel ist weg! Alle bleiben zum Essen!', quick: 0.75 },
    tip: [['Holz', 'Der Balken über dem Ofen zeigt, wie viel Glut noch da ist. Holz aus der Kiste holen und nachlegen, sonst wird nichts mehr gar.'], ['Lawine', 'Bei „Lawine!“ weg vom Eingang. Danach dort den grünen Knopf halten und schaufeln. Dann kommen alle rein, die draußen gewartet haben.']],
    rows: [
      '####################',
      'E,,,,,,,,,,,,,,,,,,#',
      '#,,q,,,t,,,t,,,q,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,t,,,,q,,,,t,,,#',
      '#K,,,,,,,,,,,,,,,,,#',
      '##R==CPaaOnnC==d=CC#',
      '#..................9',
      '1...BCCB....BCCB...X',
      '2..................T',
      '#345678CCSSCCCCCCCC#',
      '####################',
    ],
  },
  {
    id: 'burg', name: 'Burgschänke „Zum satten Drachen“', about: 'Den Herd heizt ein Drache. Hungrig ist er lauwarm, überfüttert muss er niesen. Verbranntes ist sein Leibgericht.', mishap: 'dragon', slow: 1.5, more: { x: 12, z: 1, sign: 'g' }, fuse: { x: 14, z: 7 },
    rush: { says: 'Das Turnier ist aus! Die Ritter haben Hunger!', quick: 0.75 },
    tip: [['Drache', 'Der Balken zeigt, wie satt er ist. Vor ihm mit irgendeiner Zutat „Füttern“ drücken. Kohle macht ihn am sattesten.'], ['Hatschi!', 'Bei „Zu viel?“ lieber nicht füttern. Wenn er niesen muss: raus aus den roten Kreisen und danach löschen.'], ['Hunger', 'Ist er hungrig, holt er sich selbst etwas von euren Arbeitsflächen.']],
    rows: [
      '####################',
      '#,,,#CgggAnnCCX#,,,#',
      '#,,,1..........=,,,#',
      '#,q,2..........=,q,#',
      '#,,,3..BCCCCB..P,,,#',
      '#,t,4..........5,t,#',
      '#,,,6..........T,,,#',
      '#,,,#CSSCRd===C#,,,#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,q,,,t,,,q,,,,,#',
      'E,,,,,,,,,,,,,,,,,K#',
      '####################',
    ],
  },
  {
    id: 'bar', name: 'Bar „Zur klebrigen Theke“', about: 'Nur Getränke, bestellt wird direkt an der Theke. Mit jeder Runde werden die Gäste betrunkener. Rein darf, wer einen echten Ausweis hat. Kalle an der Tür hat seine Lesebrille vergessen.', mishap: 'klaus', bar: true, slow: 1, more: { x: 13, z: 1, sign: 'e' }, fuse: { x: 19, z: 2 },
    rush: { says: 'Die Karaokebar nebenan ist abgebrannt! Alle kommen her!', quick: 0.75 },
    tip: [['Ausweise', 'An der Tür prüfen: alt genug, noch gültig, echter Ausweis, richtiges Foto? Ein Fehler kostet 5 € oder einen guten Gast. Wer rein darf, sucht sich selbst einen Platz.'], ['Theke', 'Bestellt und serviert wird von hinten, über die Theke. Leere Gläser holt ihr von vorn, vorher setzt sich da niemand hin.'], ['Betrunkene', 'Sie bestellen nach, lallen, geben mehr Trinkgeld und fangen Streit an. Steht eine Faust über dem Platz: von vorn beruhigen. Prügeln sie sich schon: mit leeren Händen dazwischengehen. Die Security und Kalle kämpfen auch mit.'], ['Klaus', 'Kommt jeden Abend, singt und umarmt alle. Vorn dicht an ihn heran und den grünen Knopf halten, dann bringt Kalle ihn raus.']],
    rows: [
      '####################',
      '#C1234567CeeHCXCPCC#',
      'S..................#',
      'S..BCCB....BCCB....T',
      '#..................#',
      '#CqCCtCCqCCtCCqCCtd#',
      '#,,,,,,,,,,,,,,,,,,#',
      '#,,,,,,,,,,,,,,,,,,R',
      '#,,,,,,,,,,,,,,,,,,#',
      'E,,,,,,,,,,,,,,,,,K#',
      '####################',
    ],
  },
];
/** A place with what the crew has bought for it. */
export function fitted(p: Place, own: ReadonlySet<Perk>, night: NightId | null = null): Place {
  const rows = p.rows.map((r) => [...r]);
  if (night === 'strom') rows[p.fuse.z]![p.fuse.x] = 'Z';
  if (own.has('herd')) rows[p.more.z]![p.more.x] = p.more.sign;
  if (own.has('spuel')) {
    const r = rows.find((x) => x.includes('S'))!;
    r[r.indexOf('S')] = 'W';
  }
  return { ...p, rows: rows.map((r) => r.join('')) };
}

export type StationKind = 'crate' | 'counter' | 'board' | 'sink' | 'plates' | 'bin' | 'heat' | 'spit' | 'sauce' | 'hatch' | 'chute' | 'table' | 'till' | 'door' | 'belt' | 'motor' | 'washer' | 'fuse' | 'firebox' | 'dragon' | 'tap';
export interface Spot { kind: StationKind; x: number; z: number; food?: Food; heat?: Heat; /** How many can sit at a table. */ seats?: 2 | 4; /** At a counter: all on the near side. */ row?: true; /** Where a belt goes from here. */ to?: readonly [number, number] }
const KINDS: Record<string, StationKind> = { C: 'counter', B: 'board', S: 'sink', P: 'plates', T: 'bin', D: 'spit', X: 'sauce', '=': 'hatch', R: 'chute', K: 'till', E: 'door', M: 'motor', W: 'washer', Z: 'fuse', O: 'firebox', A: 'dragon', H: 'tap' };
const WAYS: Record<string, readonly [number, number]> = { '>': [1, 0], '<': [-1, 0], v: [0, 1], '^': [0, -1] };
const HEATS: Record<string, Heat> = { f: 'fry', o: 'oven', n: 'pot', g: 'grill', a: 'pan', e: 'brew' };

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
    else if (c === 't' || c === 'q') spots.push({ kind: 'table', x, z, seats: c === 'q' ? 4 : 2, ...(p.bar && { row: true as const }) });
    else if (WAYS[c]) spots.push({ kind: 'belt', x, z, to: WAYS[c]! });
    else if (KINDS[c]) spots.push({ kind: KINDS[c]!, x, z });
  }
  return { w, d, spots, floor, sign, gate };
}
