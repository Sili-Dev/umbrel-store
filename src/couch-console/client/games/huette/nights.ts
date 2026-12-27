import { euro } from './menu.ts';
import type { Shift } from './sim.ts';

// Evenings that are not like the others, and what the crew sets out to do. No DOM in here.

export type NightId = 'hochzeit' | 'strom' | 'fussball' | 'amt' | 'geburtstag';
export interface Night {
  name: string;
  /** On the big card at the beginning. */
  title: string;
  about: string;
  rush: string;
  /** What is different, for the phone. */
  tip: [string, string][];
  /** The verdict, from no star to three. */
  says: [string, string, string, string];
}
export const NIGHTS: Record<NightId, Night> = {
  hochzeit: {
    name: 'Hochzeit', title: 'Traumhochzeit!', about: 'Das Brautpaar kommt zuerst, dann die ganze Verwandtschaft. Und die hat Hunger.',
    rush: 'Die Torte ist alle! Jetzt haben alle Hunger!',
    tip: [['Festmenü', 'Die meisten Gäste wollen dasselbe Gericht. Die Küche kann also vorkochen.'], ['Brautpaar', 'Kommt als Erstes und zählt viermal. Danach tanzt es im Lokal.'], ['Brautstrauß', 'Wo der rosa Kreis erscheint, landet er. Mit leeren Händen hinstellen: 10 € und gute Laune für alle.']],
    says: ['Die Braut ist zu ihrer Mutter gezogen.', 'Es war … eine Feier.', 'So schön hat selten jemand geweint!', 'Ja, sie wollen! Und zwar wiederkommen!'],
  },
  strom: {
    name: 'Stromausfall', title: 'Stromausfall!', about: 'Die Sicherung ist älter als der Chef. Nehmt eure Lampen mit.',
    rush: 'Im ganzen Viertel ist es dunkel! Alle kommen her!',
    tip: [['Dunkel', 'Ihr seht nur, wohin eure Lampe leuchtet. Auf den Handys steht weiterhin alles.'], ['Sicherung', 'In der Küche am gelben Kasten den grünen Knopf halten, dann ist eine Weile Licht.'], ['Herd', 'Ohne Strom wird alles viel langsamer gar. Nur der Holzofen merkt nichts davon.']],
    says: ['Es war dunkel. Zum Glück.', 'Man hat nicht gesehen, was man isst.', 'Candle-Light-Dinner, fast mit Absicht!', 'Ihr habt den Laden zum Leuchten gebracht!'],
  },
  fussball: {
    name: 'Fußballabend', title: 'Derby!', about: 'FC Frikadelle gegen SV Senf, live auf der großen Leinwand. Beide Fanclubs haben reserviert.',
    rush: 'Halbzeit! Das ganze Stadion hat Hunger!',
    tip: [['Rot und Blau', 'Nicht an Nachbartische setzen, sonst werden beide viel schneller sauer.'], ['Elfmeter', 'Die roten Kreise zeigen, wer gleich jubelt. Wer dort beim Tor steht, wird umgeworfen.'], ['Tor', 'Wer getroffen hat, hat gleich viel bessere Laune.']],
    says: ['Abstieg in die Kreisklasse.', 'Ein müdes Unentschieden.', 'Starke Leistung, gerade in der zweiten Halbzeit!', 'Meister! Die Bratpfanne geht an euch!'],
  },
  amt: {
    name: 'Kontrolle vom Ordnungsamt', title: 'Kontrolle!', about: 'Herr Paragraf ist da. Er lächelt nicht, er hat dafür keinen Vordruck.',
    rush: 'Das ganze Rathaus macht Mittag!',
    tip: [['Prüfung', 'Auf dem Fernseher steht, was gleich geprüft wird. Bis die Zeit um ist, muss es stimmen.'], ['Stempel', 'Bestanden gibt 5 €, durchgefallen kostet 5 €. Am Ende zählt auch, wie oft ihr bestanden habt.']],
    says: ['Laden versiegelt. Und die Tür auch.', 'Mit Auflagen. Vielen Auflagen.', 'Herr Paragraf hat genickt!', 'Er hat gelächelt! Das gab es seit 1987 nicht mehr!'],
  },
  geburtstag: {
    name: 'Kindergeburtstag', title: 'Kindergeburtstag!', about: 'Emil wird sieben und hat die ganze Klasse eingeladen. Die Eltern bleiben leider auch.',
    rush: 'Die Hüpfburg ist geplatzt! Jetzt kommen alle rein!',
    tip: [['Rennende Kinder', 'Wer in eins hineinläuft, fliegt hin. Kurz stehen bleiben hilft: Dann drehen sie ab.'], ['Doch lieber …', 'Kinder bestellen dauernd um. Der Zettel ändert sich von selbst und blinkt. Was fertig ist, wird auch gegessen.'], ['Torte', 'Gegen Ende steht sie im Lokal. Heil zum rosa Kreis tragen: 20 €, gute Laune für alle und bessere Sterne.']],
    says: ['Emil feiert nächstes Jahr beim Zahnarzt.', 'Drei Kinder fehlen noch. Schaut mal unter die Tische.', 'Nur ein Kind hat geweint, und das war der Vater!', 'Der beste Geburtstag der Welt! Sagt Emil, und der ist jetzt sieben!'],
  },
};
/** What is heard first. */
export const EXTRA = { hochzeit: 'glocken', strom: 'dark', fussball: 'goal', amt: 'stempel', geburtstag: 'troete' } as const;
export const NIGHT_IDS = Object.keys(NIGHTS) as NightId[];

// ---- The clerk

export interface Check { says: string; ok: (t: Shift) => boolean }
export const CHECKS: Record<'tische' | 'abwasch' | 'ordnung' | 'gaeste' | 'rennen', Check> = {
  tische: { says: 'Keine dreckigen Tische', ok: (t) => t.tables.every((s) => !s.dirty || t.mine(s)) },
  abwasch: { says: 'Höchstens 1 Teller im Abwasch', ok: (t) => t.dirty <= 1 },
  ordnung: { says: 'Höchstens 1 Ding auf den Flächen', ok: (t) => t.stations.filter((s) => (s.kind === 'counter' || s.kind === 'board') && s.item).length <= 1 },
  gaeste: { says: 'Alle Gäste sind zufrieden', ok: (t) => t.groups.every((g) => g.mood > 0.55 || g.state === 'leave') },
  rennen: { says: 'Niemand flitzt', ok: (t) => !t.clerk?.ran },
};
export type CheckId = keyof typeof CHECKS;
export const CHECK_IDS = Object.keys(CHECKS) as CheckId[];

// ---- One thing to manage on top

export type GoalId = 'teller' | 'ruhe' | 'kohle' | 'genau' | 'trinkgeld' | 'gruppen' | 'beine' | 'kasse' | 'kritiker';
/** `most`: must not become more; `least`: has to be reached. */
interface Goal { text: (n: number) => string; count: (t: Shift) => number; most?: (crew: number) => number; least?: (crew: number) => number; money?: boolean }
export const GOALS: Record<GoalId, Goal> = {
  teller: { text: (n) => `Höchstens ${n} Teller fallen lassen`, count: (t) => t.tally.broken, most: () => 3 },
  ruhe: { text: () => 'Kein Gast geht im Zorn', count: (t) => t.tally.angry, most: () => 0 },
  kohle: { text: () => 'Nichts verbrennt', count: (t) => t.tally.burnt, most: () => 0 },
  genau: { text: () => 'Höchstens ein falscher Teller', count: (t) => t.tally.wrong, most: () => 1 },
  trinkgeld: { text: (n) => `${euro(n)} Trinkgeld`, count: (t) => t.tally.tips, least: (c) => 800 + c * 400, money: true },
  gruppen: { text: (n) => `${n} Gruppen bezahlen`, count: (t) => t.tally.paid, least: (c) => 3 + Math.min(c, 6) },
  beine: { text: (n) => `Höchstens ${n}-mal hinfallen`, count: (t) => t.tally.falls, most: (c) => 2 + Math.floor(c / 3) },
  kasse: { text: () => 'Das Wechselgeld stimmt immer', count: (t) => t.tally.change, most: () => 0 },
  kritiker: { text: () => 'Der Kritiker geht zufrieden', count: (t) => t.tally.critic, least: () => 1 },
};
export const GOAL_IDS = Object.keys(GOALS) as GoalId[];
/** What it pays, in cents. */
export const PRIZE = 3000;
export const goalText = (id: GoalId, crew: number) => GOALS[id].text((GOALS[id].most ?? GOALS[id].least!)(crew));

/** What the leader may ask for in a single shift. */
export type Tonight = NightId | 'zufall' | null;
/** How it stands, in one line. */
export function score(t: Shift) {
  const a = t.aim();
  if (!a) return null;
  const g = GOALS[a.id];
  const n = (x: number) => (g.money ? euro(x) : String(x));
  return { state: a.state, text: goalText(a.id, t.size), far: a.id === 'kritiker' || (g.most !== undefined && !a.of) ? '' : `${n(a.now)} von ${n(a.of)}` };
}

/** Every third evening of a career is a special one; it is known only once it is next. */
export const nightOf = (nights: number): NightId | null => (nights < 2 || (nights - 2) % 3 ? null : (['hochzeit', 'strom', 'fussball', 'amt', 'geburtstag'] as const)[((nights - 2) / 3) % 5]!);
export const goalOf = (nights: number): GoalId => (['ruhe', 'gruppen', 'teller', 'kritiker', 'kohle', 'trinkgeld', 'genau', 'beine', 'kasse'] as const)[nights % 9]!;
