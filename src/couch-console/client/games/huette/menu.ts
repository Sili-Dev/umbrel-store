// What there is to eat, and how people ask for it. No DOM in here.

export type Food = 'brot' | 'salat' | 'zwiebel' | 'tomate' | 'kartoffel' | 'teig' | 'kaese' | 'salami' | 'pilze' | 'ananas' | 'nudeln' | 'fleisch' | 'doener'
  | 'reis' | 'lachs' | 'nori' | 'gurke' | 'avocado' | 'garnele' | 'wurst' | 'hack'
  | 'spaetzle' | 'roesti' | 'speck' | 'fondue' | 'schmarrn' | 'keule' | 'ruebe' | 'fladen' | /** To drink. */ 'shake' | 'eis' | 'zitrone' | 'beere' | 'kaffee' | 'sahne' | 'bier' | /** Not to eat. */ 'holz';
export type Heat = 'fry' | 'oven' | 'pot' | 'grill' | 'pan' | 'brew';
export type Level = 'rare' | 'medium' | 'well';
/** Out of a bottle or a jar, straight onto the plate. */
export type Sauce = 'scharf' | 'wasabi' | 'curry' | 'puder' | 'schirm';
/** What lies on a plate. */
export type Part = Exclude<Food, 'kartoffel' | 'fleisch' | 'holz'> | 'pommes' | Sauce | `steak-${Level}`;

export interface Kind {
  name: string;
  /** What the board does to it; without it nothing needs doing. */
  cut?: string;
  /** It is thrown up and caught instead. */
  toss?: true;
  heat?: Heat;
}
export const FOOD: Record<Food, Kind> = {
  brot: { name: 'Brot', cut: 'Aufschneiden' },
  salat: { name: 'Salat', cut: 'Schneiden' },
  zwiebel: { name: 'Zwiebel', cut: 'Heulend schneiden' },
  tomate: { name: 'Tomate', cut: 'Schneiden' },
  kartoffel: { name: 'Kartoffel', cut: 'Schneiden', heat: 'fry' },
  teig: { name: 'Teig', cut: 'Hochwerfen', toss: true, heat: 'oven' },
  kaese: { name: 'Käse', cut: 'Reiben' },
  salami: { name: 'Salami', cut: 'Schneiden' },
  pilze: { name: 'Pilze', cut: 'Schneiden' },
  ananas: { name: 'Ananas', cut: 'Heimlich schneiden' },
  nudeln: { name: 'Nudeln', heat: 'pot' },
  fleisch: { name: 'Steak', cut: 'Klopfen', heat: 'grill' },
  doener: { name: 'Dönerfleisch' },
  reis: { name: 'Reis', heat: 'pot' },
  lachs: { name: 'Lachs', cut: 'Filetieren' },
  nori: { name: 'Alge' },
  gurke: { name: 'Gurke', cut: 'Schneiden' },
  avocado: { name: 'Avocado', cut: 'Entkernen' },
  garnele: { name: 'Garnele', cut: 'Pulen', heat: 'fry' },
  wurst: { name: 'Wurst', heat: 'grill' },
  hack: { name: 'Hack', cut: 'Platt hauen', heat: 'grill' },
  spaetzle: { name: 'Spätzle', heat: 'pot' },
  roesti: { name: 'Rösti', cut: 'Raspeln', heat: 'pan' },
  speck: { name: 'Speck', cut: 'Schneiden' },
  fondue: { name: 'Fondue', heat: 'pot' },
  schmarrn: { name: 'Schmarrn', heat: 'pan' },
  keule: { name: 'Keule', heat: 'grill' },
  ruebe: { name: 'Rübe', cut: 'Schneiden', heat: 'pot' },
  fladen: { name: 'Fladen', cut: 'Flach hauen', heat: 'grill' },
  shake: { name: 'Shaker', cut: 'Hochwerfen', toss: true },
  eis: { name: 'Eis', cut: 'Zerhacken' },
  zitrone: { name: 'Zitrone', cut: 'Schneiden' },
  beere: { name: 'Beeren', cut: 'Zermatschen' },
  kaffee: { name: 'Kaffee', heat: 'brew' },
  sahne: { name: 'Sahne' },
  bier: { name: 'Bier' },
  holz: { name: 'Holz' },
};
/** Seconds until it is done, and until it is black. */
export const HEAT: Record<Heat, { name: string; done: number; black: number }> = {
  fry: { name: 'Fritteuse', done: 6, black: 15 },
  oven: { name: 'Ofen', done: 8, black: 18 },
  pot: { name: 'Topf', done: 7, black: 18 },
  grill: { name: 'Grill', done: 5, black: 19 },
  pan: { name: 'Pfanne', done: 6, black: 17 },
  brew: { name: 'Kaffeemaschine', done: 5, black: 17 },
};
/** From when on a steak is what. */
export const LEVELS: { id: Level; name: string; from: number; says: string[] }[] = [
  { id: 'rare', name: 'blutig', from: 5, says: ['Blutig. Es soll noch leise muhen.', 'Nur kurz erschrecken, das Fleisch. Blutig.', 'So roh, dass ein guter Tierarzt es noch hinkriegt.'] },
  { id: 'medium', name: 'medium', from: 9.5, says: ['Medium. Außen braun, innen rosa, wie mein Badezimmer.', 'Medium, bitte. Ich kann mich nie entscheiden.', 'Nicht blutig, nicht durch. Das dazwischen.'] },
  { id: 'well', name: 'durch', from: 14, says: ['Ganz durch. Wie eine Schuhsohle.', 'Durch. Wenn es quietscht, ist es richtig.', 'Bitte so lange braten, bis der Koch weint. Durch.'] },
];
export const PARTS: Record<Part, string> = {
  brot: 'Brot', salat: 'Salat', zwiebel: 'Zwiebeln', tomate: 'Tomate', teig: 'Pizzaboden', kaese: 'Käse', salami: 'Salami', pilze: 'Pilze', ananas: 'Ananas',
  nudeln: 'Nudeln', doener: 'Fleisch', pommes: 'Pommes', scharf: 'Scharfe Soße', wasabi: 'Wasabi', curry: 'Currysoße',
  reis: 'Reis', lachs: 'Lachs', nori: 'Alge', gurke: 'Gurke', avocado: 'Avocado', garnele: 'Garnelen', wurst: 'Wurst', hack: 'Frikadelle',
  spaetzle: 'Spätzle', roesti: 'Rösti', speck: 'Speck', fondue: 'Fondue', schmarrn: 'Schmarrn', puder: 'Puderzucker', keule: 'Keule', ruebe: 'Rüben', fladen: 'Fladenbrot',
  shake: 'Shaker', eis: 'Eis', zitrone: 'Zitrone', beere: 'Beeren', kaffee: 'Kaffee', sahne: 'Sahne', bier: 'Bier', schirm: 'Schirmchen', 'steak-rare': 'Steak blutig', 'steak-medium': 'Steak medium', 'steak-well': 'Steak durch',
};
/** Where a part comes from. */
export const isSauce = (p: Part): p is Sauce => p === 'scharf' || p === 'wasabi' || p === 'curry' || p === 'puder' || p === 'schirm';
/** Comes out of a machine and not out of a crate. */
export const isDrawn = (f: Food | Part) => f === 'doener' || f === 'bier';
export const SOURCE = (p: Part): Food | null => (isSauce(p) ? null : p === 'pommes' ? 'kartoffel' : p.startsWith('steak') ? 'fleisch' : (p as Food));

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
  wasabi: { id: 'wasabi', name: 'mit Wasabi', add: 'wasabi', price: 0, says: ['Mit dem grünen Zeug. Ist das Avocado? Egal, viel davon.', 'Mit Wasabi, meine Nase ist seit März zu.', 'Und Wasabi. Ich habe eine Wette verloren.'] },
  mehravocado: { id: 'mehravocado', name: 'mit Avocado', add: 'avocado', price: 150, says: ['Mit Avocado. Die Wohnung kaufe ich dann später.', 'Plus Avocado, sonst glaubt mir das Internet nicht.'] },
  ohnealge: { id: 'ohnealge', name: 'ohne Alge', drop: 'nori', price: 0, says: ['Ohne das Schwarze, ich esse kein Klebeband.', 'Die Alge lassen Sie weg, die erinnert mich an Rügen.'] },
  mehrgurke: { id: 'mehrgurke', name: 'mit Gurke', add: 'gurke', price: 50, says: ['Mit Gurke. Knacken muss es.', 'Und Gurke dazu, ich bin selber eine.'] },
  curry: { id: 'curry', name: 'mit Currysoße', add: 'curry', price: 50, says: ['Mit der roten Soße vom Curry. Alles voll machen.', 'Und Currysoße drüber, bis der Teller schwimmt.'] },
  mehrsalat: { id: 'mehrsalat', name: 'mit Salat', add: 'salat', price: 50, says: ['Mit Salat. Ich habe es meinem Arzt versprochen.', 'Und was Grünes dazu, fürs Foto.'] },
  mehrspeck: { id: 'mehrspeck', name: 'mit Speck', add: 'speck', price: 100, says: ['Mit Speck. Ich bin heute schon fast gewandert.', 'Und Speck dazu, der Berg war steil. Vom Lift aus.'] },
  ohnespeck: { id: 'ohnespeck', name: 'ohne Speck', drop: 'speck', price: 0, says: ['Ohne Speck, den habe ich selber dabei.', 'Aber den Speck lassen Sie weg, das Schwein ist ein Bekannter.'] },
  ohnezucker: { id: 'ohnezucker', name: 'ohne Zucker', drop: 'puder', price: 0, says: ['Ohne das Weiße, davon liegt draußen genug.', 'Ohne Puderzucker, ich muss sonst immer niesen.'] },
  ohnepilze: { id: 'ohnepilze', name: 'ohne Pilze', drop: 'pilze', price: 0, says: ['Ohne Pilze. Der letzte Koch wollte an mein Erbe.', 'Die Pilze lasst weg, die flüstern immer.'] },
  schirm: { id: 'schirm', name: 'mit Schirmchen', add: 'schirm', price: 50, says: ['Mit Schirmchen, es soll nachher regnen.', 'Und ein Schirmchen. Ich sammle die. Es sind 412.', 'Ohne Schirmchen trinke ich das nicht, ich bin doch kein Tier.'] },
  mehreis: { id: 'mehreis', name: 'mit Eis', add: 'eis', price: 50, says: ['Mit Eis. Mir ist heiß, das liegt an mir.', 'Und Eis hinein, damit es länger dauert.'] },
  ohneeis: { id: 'ohneeis', name: 'ohne Eis', drop: 'eis', price: 0, says: ['Ohne Eis, ich habe empfindliche Zähne. Drei davon sogar eigene.', 'Aber kein Eis. Das hat schon mein erstes Schiff versenkt.'] },
  mehrzitrone: { id: 'mehrzitrone', name: 'mit Zitrone', add: 'zitrone', price: 50, says: ['Mit Zitrone. Sauer bin ich eh schon.', 'Und Zitrone dazu, das zählt als Obsttag.'] },
  ohnesahne: { id: 'ohnesahne', name: 'ohne Sahne', drop: 'sahne', price: 0, says: ['Ohne Sahne, die hängt mir sonst im Bart.', 'Die Sahne lasst weg, ich habe morgen Strand.'] },
} satisfies Record<string, Wish>;
export type WishId = keyof typeof WISHES;

export interface Dish { name: string; price: number; parts: (Part | 'steak')[]; wishes: WishId[]; says: string[]; /** How drunk it makes; and what children get in a bar. */ alk?: number; kids?: true }
export interface Order { dish: number; wish: WishId | null; level: Level | null }
export interface Menu { food: Food[]; dishes: Dish[]; /** Said by those who want nothing special. */ plain: string[]; sauce?: Sauce }

export const MENUS = {
  doener: {
    food: ['brot', 'salat', 'zwiebel', 'kartoffel'], sauce: 'scharf',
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
  truck: {
    food: ['wurst', 'hack', 'brot', 'kartoffel', 'salat', 'zwiebel'], sauce: 'curry',
    dishes: [
      { name: 'Currywurst', price: 550, parts: ['wurst', 'curry'], wishes: ['mehrzwiebel', 'mehrsalat'], says: ['Eine Currywurst. Bitte nicht in der Kurve servieren.', 'Wurst mit Soße, das Kraftwerk des kleinen Mannes.'] },
      { name: 'Burger', price: 950, parts: ['brot', 'hack', 'salat'], wishes: ['mehrzwiebel', 'curry', 'ohnesalat'], says: ['Einen Burger. So hoch, dass ich den Kiefer aushängen muss.', 'Das flache Tier im Brötchen. Burger.'] },
      { name: 'Hotdog', price: 600, parts: ['brot', 'wurst'], wishes: ['mehrzwiebel', 'curry'], says: ['Einen Hotdog. Der Hund war hoffentlich einverstanden.', 'Wurst im Brot, ich will eine Hand am Geländer haben.'] },
      { name: 'Pommes', price: 350, parts: ['pommes'], wishes: ['curry', 'mehrzwiebel'], says: ['Einmal Pommes. Die kann man auch vom Boden essen.', 'Pommes. Alles andere rutscht mir vom Teller.'] },
    ],
    plain: ['Sonst nichts. Mir ist jetzt schon schlecht.', 'Mehr nicht, ich muss an der nächsten Ampel raus.', 'Ganz normal. Wer fährt hier eigentlich?'],
  },
  sushi: {
    food: ['reis', 'lachs', 'nori', 'gurke', 'avocado', 'garnele'], sauce: 'wasabi',
    dishes: [
      { name: 'Lachs-Nigiri', price: 850, parts: ['reis', 'lachs'], wishes: ['wasabi', 'mehravocado'], says: ['Lachs-Nigiri. Der Fisch, der auf dem Reis schläft.', 'Fisch auf Reis, die Nummer mit dem Lachs. Nigiri.'] },
      { name: 'Gurken-Maki', price: 650, parts: ['reis', 'nori', 'gurke'], wishes: ['wasabi', 'mehravocado', 'ohnealge'], says: ['Gurken-Maki. Fisch schaut mich immer so an.', 'Die kleinen Rollen mit der Gurke. Maki.'] },
      { name: 'Lachs-Maki', price: 900, parts: ['reis', 'nori', 'lachs'], wishes: ['wasabi', 'mehrgurke', 'ohnealge'], says: ['Lachs-Maki. Den Rand esse ich mit.', 'Die Rollen, in denen ein Lachs wohnt. Maki.'] },
      { name: 'Garnele auf Reis', price: 950, parts: ['garnele', 'reis'], wishes: ['wasabi', 'mehrgurke'], says: ['Garnele auf Reis. Frittiert, sonst guckt sie noch.', 'Das knusprige Meerestier auf Reis.'] },
    ],
    plain: ['Und eine Gabel. Zwei Stöcke sind mir zu viel Verantwortung.', 'Wasabi? Nie wieder. Nie, nie wieder.', 'Sonst nichts. Hauptsache, es fährt Karussell.'],
  },
  alm: {
    food: ['spaetzle', 'kaese', 'zwiebel', 'roesti', 'speck', 'fondue', 'brot', 'schmarrn', 'holz'], sauce: 'puder',
    dishes: [
      { name: 'Käsespätzle', price: 1150, parts: ['spaetzle', 'kaese'], wishes: ['mehrzwiebel', 'mehrspeck'], says: ['Einmal Käsespätzle. Danach rollt ihr mich ins Tal.', 'Die kleinen Nudeln, die im Käse wohnen.'] },
      { name: 'Rösti', price: 1050, parts: ['roesti', 'speck'], wishes: ['mehrkaese', 'mehrzwiebel', 'ohnespeck'], says: ['Ein Rösti. Oder eine? Egal, her damit.', 'Kartoffel, platt und knusprig, wie ich nach der Piste.'] },
      { name: 'Käsefondue', price: 1450, parts: ['fondue', 'brot'], wishes: ['mehrspeck', 'mehrzwiebel'], says: ['Ein Fondue. Wer sein Brot verliert, muss jodeln.', 'Heißer Käse mit Brot zum Reinfallen lassen.'] },
      { name: 'Kaiserschmarrn', price: 950, parts: ['schmarrn', 'puder'], wishes: ['ohnezucker', 'mehrspeck'], says: ['Kaiserschmarrn. Ich bin zwar kein Kaiser, aber Schmarrn kann ich.', 'Den kaputten Pfannkuchen, bitte.'] },
    ],
    plain: ['Sonst nichts. Nur einen Schnaps gegen die Aussicht.', 'Ganz normal, ich spüre meine Zunge sowieso noch nicht.', 'Mehr nicht, die Skihose ist schon zu.'],
  },
  burg: {
    food: ['keule', 'fladen', 'ruebe', 'pilze', 'kaese', 'zwiebel'], sauce: 'scharf',
    dishes: [
      { name: 'Ritterkeule', price: 1550, parts: ['keule', 'fladen'], wishes: ['scharf', 'mehrzwiebel'], says: ['Eine Ritterkeule! Besteck ist für Knappen.', 'Das Bein mit Brot. Von wem das Bein ist, will ich nicht wissen.'] },
      { name: 'Keule mit Rüben', price: 1450, parts: ['keule', 'ruebe'], wishes: ['scharf', 'mehrpilze'], says: ['Keule mit Rüben, das Burgfräulein will, dass ich Gemüse esse.', 'Die Keule. Und Rüben, für die Rüstung.'] },
      { name: 'Hexeneintopf', price: 850, parts: ['ruebe', 'pilze'], wishes: ['mehrzwiebel', 'scharf', 'ohnepilze'], says: ['Den Hexeneintopf. Quakt der noch?', 'Das Blubbernde aus dem Kessel, bitte.'] },
      { name: 'Burgfladen', price: 900, parts: ['fladen', 'kaese'], wishes: ['mehrzwiebel', 'mehrpilze', 'ohnekaese'], says: ['Einen Burgfladen. Mit der Zugbrücke geplättet?', 'Den Fladen, den kann man notfalls auch als Schild nehmen.'] },
    ],
    plain: ['Sonst nichts, holder Mundschenk.', 'Mehr nicht. Das Visier geht nur einen Spalt auf.', 'Ganz schlicht, ich bin von niederem Adel.'],
  },
  bar: {
    food: ['shake', 'ananas', 'eis', 'zitrone', 'beere', 'kaffee', 'sahne'], sauce: 'schirm',
    dishes: [
      { name: 'Helles', price: 450, alk: 1, parts: ['bier'], wishes: ['schirm', 'mehreis', 'mehrzitrone'], says: ['Ein Helles. Das Dunkle ist ja schon draußen.', 'Einmal vom Fass, ich hatte einen langen Tag.', 'Ein Bier. Für die Schilddrüse.'] },
      { name: 'Tropensturm', price: 1050, alk: 1.5, parts: ['shake', 'ananas', 'eis'], wishes: ['schirm', 'ohneeis', 'mehrzitrone'], says: ['Einen Tropensturm. Mit viel Rum und wenig Sturm.', 'Das Gelbe, nach dem man Palmen sieht. Tropensturm.'] },
      { name: 'Rosa Nilpferd', price: 950, alk: 1.5, parts: ['shake', 'beere', 'sahne'], wishes: ['schirm', 'mehreis', 'ohnesahne'], says: ['Ein Rosa Nilpferd. Nein, das ist kein Kosename.', 'Das Pinke mit dem Wodka. Rosa Nilpferd.'] },
      { name: 'Wachmacher', price: 600, parts: ['kaffee', 'sahne'], wishes: ['mehreis', 'ohnesahne'], says: ['Einen Wachmacher. Ich muss morgen um sechs raus.', 'Kaffee mit Haube, sonst schlafe ich auf der Theke ein.'] },
      { name: 'Limo Mimose', price: 500, kids: true, parts: ['zitrone', 'eis'], wishes: ['schirm', 'ohneeis'], says: ['Eine Limo Mimose. Ich muss noch fahren.', 'Die Limo. Ohne alles, was lustig macht.'] },
      { name: 'Beerenwolke', price: 550, kids: true, parts: ['beere', 'sahne'], wishes: ['schirm', 'mehreis', 'ohnesahne'], says: ['Eine Beerenwolke, ganz ohne Alkohol.', 'Die Wolke mit Beeren. Ich bin heute vernünftig.'] },
    ],
    plain: ['Sonst nichts. Hören Sie mir einfach nur zu.', 'Ganz normal, wie immer. Ich war noch nie hier.', 'Mehr nicht. Meine Frau denkt, ich gehe joggen.', 'Und schreiben Sie es auf den Deckel von dem da.'],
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
