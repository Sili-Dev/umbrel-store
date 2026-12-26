// What there is to eat, and how people ask for it. No DOM in here.

export type Food = 'brot' | 'salat' | 'zwiebel' | 'tomate' | 'kartoffel' | 'teig' | 'kaese' | 'salami' | 'pilze' | 'ananas' | 'nudeln' | 'fleisch' | 'doener';
export type Heat = 'fry' | 'oven' | 'pot' | 'grill';
export type Level = 'rare' | 'medium' | 'well';
/** What lies on a plate. */
export type Part = Exclude<Food, 'kartoffel' | 'fleisch'> | 'pommes' | 'scharf' | `steak-${Level}`;

export interface Kind {
  name: string;
  /** What the board does to it; without it nothing needs doing. */
  cut?: string;
  heat?: Heat;
}
export const FOOD: Record<Food, Kind> = {
  brot: { name: 'Brot', cut: 'Aufschneiden' },
  salat: { name: 'Salat', cut: 'Schneiden' },
  zwiebel: { name: 'Zwiebel', cut: 'Heulend schneiden' },
  tomate: { name: 'Tomate', cut: 'Schneiden' },
  kartoffel: { name: 'Kartoffel', cut: 'Schneiden', heat: 'fry' },
  teig: { name: 'Teig', cut: 'Hochwerfen', heat: 'oven' },
  kaese: { name: 'Käse', cut: 'Reiben' },
  salami: { name: 'Salami', cut: 'Schneiden' },
  pilze: { name: 'Pilze', cut: 'Schneiden' },
  ananas: { name: 'Ananas', cut: 'Heimlich schneiden' },
  nudeln: { name: 'Nudeln', heat: 'pot' },
  fleisch: { name: 'Steak', cut: 'Klopfen', heat: 'grill' },
  doener: { name: 'Dönerfleisch' },
};
/** Seconds until it is done, and until it is black. */
export const HEAT: Record<Heat, { name: string; done: number; black: number }> = {
  fry: { name: 'Fritteuse', done: 6, black: 15 },
  oven: { name: 'Ofen', done: 8, black: 18 },
  pot: { name: 'Topf', done: 7, black: 18 },
  grill: { name: 'Grill', done: 5, black: 19 },
};
/** From when on a steak is what. */
export const LEVELS: { id: Level; name: string; from: number; says: string[] }[] = [
  { id: 'rare', name: 'blutig', from: 5, says: ['Blutig. Es soll noch leise muhen.', 'Nur kurz erschrecken, das Fleisch. Blutig.', 'So roh, dass ein guter Tierarzt es noch hinkriegt.'] },
  { id: 'medium', name: 'medium', from: 9.5, says: ['Medium. Außen braun, innen rosa, wie mein Badezimmer.', 'Medium, bitte. Ich kann mich nie entscheiden.', 'Nicht blutig, nicht durch. Das dazwischen.'] },
  { id: 'well', name: 'durch', from: 14, says: ['Ganz durch. Wie eine Schuhsohle.', 'Durch. Wenn es quietscht, ist es richtig.', 'Bitte so lange braten, bis der Koch weint. Durch.'] },
];
export const PARTS: Record<Part, string> = {
  brot: 'Brot', salat: 'Salat', zwiebel: 'Zwiebeln', tomate: 'Tomate', teig: 'Pizzaboden', kaese: 'Käse', salami: 'Salami', pilze: 'Pilze', ananas: 'Ananas',
  nudeln: 'Nudeln', doener: 'Fleisch', pommes: 'Pommes', scharf: 'Scharfe Soße', 'steak-rare': 'Steak blutig', 'steak-medium': 'Steak medium', 'steak-well': 'Steak durch',
};
/** Where a part comes from. */
export const SOURCE = (p: Part): Food | null => (p === 'scharf' ? null : p === 'pommes' ? 'kartoffel' : p.startsWith('steak') ? 'fleisch' : (p as Food));

export interface Wish { id: string; name: string; add?: Part; drop?: Part; price: number; says: string[] }
export const WISHES = {
  mehrzwiebel: { id: 'mehrzwiebel', name: 'mit Zwiebeln', add: 'zwiebel', price: 50, says: ['Ohne Zwiebeln! Äh, nein, umgekehrt: mit extra Zwiebeln.', 'Mit Zwiebeln, ich fahre nachher Aufzug.', 'Und Zwiebeln drauf. Mein Date hat eh abgesagt.'] },
  scharf: { id: 'scharf', name: 'mit scharf', add: 'scharf', price: 0, says: ['Mit scharf. Ich will meine Ohren pfeifen hören.', 'Mit alles und scharf. Also nur scharf.', 'Scharf, bitte. Mein Arzt ist im Urlaub.'] },
  ohnesalat: { id: 'ohnesalat', name: 'ohne Salat', drop: 'salat', price: 0, says: ['Ohne Salat. Ich bin doch kein Hase.', 'Und bitte nichts Grünes, mein Körper kennt das nicht.', 'Den Salat lassen Sie weg, der guckt immer so.'] },
  ananas: { id: 'ananas', name: 'mit Ananas', add: 'ananas', price: 100, says: ['Und, ganz leise jetzt: mit Ananas.', 'Mit Ananas. Rufen Sie nicht die Polizei.', 'Dazu das gelbe Obst, über das man nicht spricht.'] },
  ohnekaese: { id: 'ohnekaese', name: 'ohne Käse', drop: 'kaese', price: 0, says: ['Ohne Käse. Käse und ich, wir haben Kontaktverbot.', 'Aber den Käse behalten Sie mal schön.', 'Mit Käse? Nein. Nie. Ohne!'] },
  mehrpilze: { id: 'mehrpilze', name: 'mit Pilzen', add: 'pilze', price: 100, says: ['Plus Pilze. Die legalen.', 'Und Pilze dazu, ich bin heute ein Waldwesen.'] },
  mehrkaese: { id: 'mehrkaese', name: 'mit Käse', add: 'kaese', price: 100, says: ['Mit Käse. Viel. Hören Sie nicht auf, wenn ich nicke.', 'Und Käse drüber, bis es schneit.'] },
  mehrtomate: { id: 'mehrtomate', name: 'mit Tomate', add: 'tomate', price: 50, says: ['Und eine Tomate dazu, fürs Gewissen.', 'Mit Tomate. Die ist ja quasi Ketchup.'] },
  ohnetomate: { id: 'ohnetomate', name: 'ohne Tomate', drop: 'tomate', price: 0, says: ['Ohne Tomate, die spritzt immer auf mein gutes Hemd.', 'Aber die roten Dinger bleiben draußen.'] },
} satisfies Record<string, Wish>;
export type WishId = keyof typeof WISHES;

export interface Dish { name: string; price: number; parts: (Part | 'steak')[]; wishes: WishId[]; says: string[] }
export interface Order { dish: number; wish: WishId | null; level: Level | null }
export interface Menu { food: Food[]; dishes: Dish[]; /** Said by those who want nothing special. */ plain: string[] }

export const MENUS = {
  doener: {
    food: ['brot', 'salat', 'zwiebel', 'kartoffel'],
    dishes: [
      { name: 'Döner', price: 750, parts: ['brot', 'doener', 'salat'], wishes: ['mehrzwiebel', 'scharf', 'ohnesalat'], says: ['Einmal Döner.', 'Das Ding, das sich dreht, aber im Brot.', 'Döner. Der gestern war mein bester Freund.'] },
      { name: 'Dönerteller', price: 950, parts: ['doener', 'pommes', 'salat'], wishes: ['mehrzwiebel', 'scharf', 'ohnesalat'], says: ['Den Dönerteller, ich esse heute mit Besteck.', 'Döner, aber auf dem Teller, mit Pommes. Ich bin seriös.'] },
      { name: 'Pommes', price: 350, parts: ['pommes'], wishes: ['scharf', 'mehrzwiebel'], says: ['Nur Pommes. Ich mache Diät.', 'Einmal Pommes, das ist ja Gemüse.'] },
    ],
    plain: ['Mit scharf? Nein. Wobei. Nein. Ganz normal.', 'Ohne Zwiebeln, also genau so wie immer.', 'Sonst nichts. Nur Liebe.', 'Alles wie auf dem Foto, nur in echt.'],
  },
  pizza: {
    food: ['teig', 'tomate', 'kaese', 'salami', 'pilze', 'ananas', 'nudeln'],
    dishes: [
      { name: 'Margherita', price: 800, parts: ['teig', 'tomate', 'kaese'], wishes: ['ananas', 'ohnekaese'], says: ['Eine Margherita.', 'Die Pizza, auf der nichts drauf ist. Also Margherita.'] },
      { name: 'Pizza Salami', price: 950, parts: ['teig', 'kaese', 'salami'], wishes: ['ananas', 'mehrpilze'], says: ['Eine Pizza Salami, wie jeder vernünftige Mensch.', 'Die mit den Wurstkreisen. Salami.'] },
      { name: 'Pizza Funghi', price: 950, parts: ['teig', 'kaese', 'pilze'], wishes: ['ananas', 'mehrtomate'], says: ['Eine Funghi. Das heißt Pilze, ich war mal in Rimini.', 'Pizza Funghi. Ich bin ein lustiger Pilz.'] },
      { name: 'Spaghetti', price: 700, parts: ['nudeln', 'tomate'], wishes: ['mehrkaese', 'mehrpilze'], says: ['Einmal Spaghetti. Ich habe extra ein weißes Hemd an.', 'Spaghetti, aber bitte die langen.'] },
    ],
    plain: ['Ananas? Um Himmels willen, nein!', 'Einfach so, wie Ihre Nonna es macht.', 'Sonst nichts. Ich spreche nur mit den Händen.', 'Mit Extra-, ach, vergessen Sie es.'],
  },
  steak: {
    food: ['fleisch', 'kartoffel', 'salat', 'tomate', 'zwiebel'],
    dishes: [
      { name: 'Steak mit Pommes', price: 1950, parts: ['steak', 'pommes'], wishes: ['mehrzwiebel'], says: ['Ein Steak mit Pommes.', 'Kuh mit Kartoffel, frittiert.'] },
      { name: 'Steak mit Salat', price: 1850, parts: ['steak', 'salat'], wishes: ['mehrzwiebel', 'mehrtomate'], says: ['Ein Steak mit Salat, sonst schimpft meine Frau.', 'Steak. Und als Alibi einen Salat.'] },
      { name: 'Bunter Salat', price: 850, parts: ['salat', 'tomate'], wishes: ['mehrzwiebel', 'ohnetomate'], says: ['Einen bunten Salat. Ja, im Steakhouse. Na und?', 'Nur einen Salat. Ich bin mit der Kuh befreundet.'] },
    ],
    plain: ['Mehr nicht. Ich bin ein einfacher Cowboy.', 'Und sagen Sie dem Bullen, er soll weggucken.', 'Zwiebeln? Nein, ich weine schon genug.'],
  },
} satisfies Record<string, Menu>;
export type MenuId = keyof typeof MENUS;
export const menuOf = (id: MenuId): Menu => MENUS[id];

/** Everything on the plate, sorted, so that two plates can be compared. */
export function partsOf(m: Menu, o: Order): Part[] {
  const d = m.dishes[o.dish]!;
  const w: Wish | null = o.wish && WISHES[o.wish];
  const list = d.parts.map((p): Part => (p === 'steak' ? `steak-${o.level ?? 'medium'}` : p)).filter((p) => p !== w?.drop);
  if (w?.add && !list.includes(w.add)) list.push(w.add);
  return list.sort();
}
export const price = (m: Menu, o: Order) => m.dishes[o.dish]!.price + (o.wish ? (WISHES[o.wish] as Wish).price : 0);
export const isSteak = (d: Dish) => d.parts.includes('steak');

/** Only what is on this menu; null for anything else. */
export function cleanOrder(m: Menu, v: unknown): Order | null {
  const o = v as { dish?: unknown; wish?: unknown; level?: unknown } | null;
  if (!o || typeof o !== 'object' || !Number.isInteger(o.dish)) return null;
  const d = m.dishes[o.dish as number];
  if (!d) return null;
  const wish = o.wish ?? null;
  if (wish !== null && !d.wishes.includes(wish as WishId)) return null;
  const level = LEVELS.find((l) => l.id === o.level)?.id ?? null;
  if (isSteak(d) !== (level !== null)) return null;
  return { dish: o.dish as number, wish: wish as WishId | null, level };
}
/** How many things are wrong: 0 is right, 1 can be eaten. */
export function wrong(a: readonly Part[], b: readonly Part[]) {
  const plain = (l: readonly Part[]) => new Set(l.map((p) => (p.startsWith('steak') ? 'steak' : p)));
  const [x, y] = [plain(a), plain(b)];
  let n = [...x].filter((p) => !y.has(p)).length + [...y].filter((p) => !x.has(p)).length;
  const steak = (l: readonly Part[]) => l.find((p) => p.startsWith('steak'));
  if (steak(a) && steak(b) && steak(a) !== steak(b)) n++;
  return n;
}
export const euro = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
