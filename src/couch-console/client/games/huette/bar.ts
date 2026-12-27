import type { GuestKind } from './guests.ts';
import type { MenuId } from './menu.ts';
import type { Job } from './sim.ts';

// What is only true in the bar: who may come in, and what things are called there. No DOM in here.

export interface Day { y: number; m: number; d: number }
export interface Face { skin: number; hair: number; beard: boolean; glasses: boolean; hat: boolean }
/** Why it is no good: too young, too old for a children's party, run out, no identity card at all, or somebody else's. */
export type Flaw = 'jung' | 'alt' | 'abgelaufen' | 'karte' | 'foto';
export interface Pass {
  title: string;
  name: string;
  born: Day;
  /** Good until then; a library card is good forever. */
  until: Day | null;
  /** The picture on it, and who stands there. */
  photo: Face | 'hund' | 'katze';
  face: Face;
  says: string;
  /** Children have to be small enough, everybody else old enough. */
  child: boolean;
  fake: Flaw | null;
}
export const AGE = { adult: 18, child: 12 };
/** Of all who come alone or in a group, so many should not get in. */
const FAKES = 0.24;
/** What it is worth to have looked, and what it costs if not. */
export const DOOR = { caught: 200, fooled: 500 };
/** Klaus: how long he stays, how near he spoils the mood, how near he hugs, and from where he can be led out. */
export const KLAUS = { stays: 32, near: 3, hug: 0.6, reach: 1.45, lead: 1.7, drain: 38 };

export const dayOf = (t: Date): Day => ({ y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() });
const num = (a: Day) => a.y * 1e4 + a.m * 100 + a.d;
export const written = (a: Day) => `${String(a.d).padStart(2, '0')}.${String(a.m).padStart(2, '0')}.${a.y}`;
export const ageOn = (born: Day, today: Day) => today.y - born.y - (today.m * 100 + today.d < born.m * 100 + born.d ? 1 : 0);
/** What hangs on the wall behind the bouncer. */
export const rule = (child: boolean, today: Day) =>
  child ? `Kinder bis ${AGE.child}: geboren nach dem ${written({ ...today, y: today.y - AGE.child - 1 })}` : `Ab ${AGE.adult}: geboren bis ${written({ ...today, y: today.y - AGE.adult })}`;
/** The same as a person would read it. */
export function flawOf(p: Pass, today: Day): Flaw | null {
  if (!['Personalausweis', 'Schülerausweis'].includes(p.title)) return 'karte';
  const age = ageOn(p.born, today);
  if (p.child ? age > AGE.child : age < AGE.adult) return p.child ? 'alt' : 'jung';
  if (p.until && num(p.until) < num(today)) return 'abgelaufen';
  return JSON.stringify(p.photo) === JSON.stringify(p.face) ? null : 'foto';
}

const NAMES = {
  // First names that go with every face, or half the street would look like a fraud.
  adult: ['Robin Riesling', 'Toni Tresen', 'Conny Colada', 'Sascha Strohhalm', 'Uli Olive', 'Alex Apfelschorle', 'Charlie Schorle', 'Dominique Durst', 'Micha Mokka', 'Kai Pirinha', 'Luca Limette', 'Kim Cola'],
  child: ['Mika Murmel', 'Luca Limo', 'Robin Rutsche', 'Charlie Schaukel', 'Jona Bonbon', 'Kim Kreisel'],
};
const CARDS = ['Bibliotheksausweis', 'Schwimmabzeichen Seepferdchen', 'Rabattkarte vom Baumarkt', 'Angelschein', 'Sammelkarte „Glitzerdrache“', 'Impfpass vom Dackel'];
const OK = ['Muss das sein? Ich bin mit dem Chef verwandt.', 'Bitte sehr. Das Foto ist eine Frechheit.', 'Sie wollen meinen Ausweis? Sie sind ja süß!', 'Ich komme schon her, seit es den Laden gibt.', 'Lachen Sie nicht über den zweiten Vornamen.'];
const SAYS: Record<Flaw, string[]> = {
  jung: ['Ich bin erwachsen. Ich zahle Steuern und so.', 'Mein Bart kommt noch. Morgen oder so.', 'Wir sind EIN Mann in EINEM Mantel. Sei still, Tim!', 'Das ist ein Druckfehler, ehrlich.'],
  alt: ['Ich will auch in die Hüpfburg! Äh, dada.', 'Ich bin sechs. Ich hatte nur eine schwere Kindheit.', 'Wo ist denn hier das Bällebad?'],
  abgelaufen: ['Bitte nicht so genau hinschauen.', 'Der ist wie Wein, der wird besser.', 'Das Ding hält doch ewig, oder?'],
  karte: ['Da steht mein Name drauf, das reicht doch.', 'Der andere ist in der Wäsche.', 'Damit komme ich sonst überall rein.'],
  foto: ['Ich war beim Friseur.', 'Das bin ich. Nur früher. Und anders.', 'Das Licht im Automaten war schlecht.'],
};
const CHILD = ['Ich bin schon GROSS! Aber nicht zu groß.', 'Hier! Der Fleck ist Kakao.', 'Mama hat gesagt, ich darf.'];

/** Somebody's papers. `honest`: whoever has to come in at all, because the evening would be nothing without them. */
export function passFor(kind: GuestKind, today: Day, rng: () => number): Pass {
  const n = (x: number) => Math.floor(rng() * x);
  const pick = <T>(l: readonly T[]) => l[n(l.length)]!;
  const child = kind === 'kind';
  const honest = kind === 'paar' || kind === 'kritiker' || kind === 'eltern' || kind === 'oma';
  const face: Face = { skin: n(4), hair: n(5), beard: !child && rng() < 0.4, glasses: rng() < 0.4, hat: rng() < 0.25 };
  const flaw: Flaw | null = honest || rng() > FAKES ? null : pick<Flaw>(child ? ['alt', 'karte', 'foto'] : ['jung', 'jung', 'abgelaufen', 'karte', 'foto']);
  const before = (years: number): Day => ({ y: today.y - years, m: 1 + n(12), d: 1 + n(28) });
  /** Born so that they are at least so old today, up to so many years more. */
  const aged = (from: number, more: number) => before(from + 1 + n(more));
  let born = child ? before(6 + n(5)) : kind === 'oma' ? aged(70, 20) : aged(18, 45);
  let says = child ? pick(CHILD) : pick(OK);
  if (flaw) says = pick(SAYS[flaw]);
  if (flaw === 'alt') born = aged(25, 30);
  if (flaw === 'jung') {
    born = before(14 + n(3));
    // So near, and yet.
    if (today.d < 28 && rng() < 0.3) [born, says] = [{ y: today.y - AGE.adult, m: today.m, d: today.d + 1 }, 'Ich werde morgen achtzehn! Das zählt doch fast.'];
  } else if (!flaw && !child && kind !== 'oma' && rng() < 0.08) [born, says] = [{ ...today, y: today.y - AGE.adult }, 'HEUTE! Ich werde HEUTE achtzehn!'];
  const photo: Pass['photo'] = flaw !== 'foto' ? { ...face } : rng() < 0.4 ? pick(['hund', 'katze'] as const) : { ...face, hair: (face.hair + 1 + n(4)) % 5, glasses: !face.glasses, beard: !child && !face.beard };
  return {
    title: flaw === 'karte' ? pick(CARDS) : child ? 'Schülerausweis' : 'Personalausweis',
    name: pick(NAMES[child ? 'child' : 'adult']), born,
    until: flaw === 'karte' ? null : flaw === 'abgelaufen' ? { ...before(1 + n(6)) } : { y: today.y + 1 + n(8), m: 1 + n(12), d: 1 + n(28) },
    photo, face, says, child, fake: flaw,
  };
}
/** Heard when somebody was let in who should not have been, and when somebody was sent away. */
export const CAUGHT: Record<Flaw, { fooled: string; caught: string }> = {
  jung: { fooled: 'Der muss morgen in die Schule!', caught: 'Dann komme ich eben nächstes Jahr wieder!' },
  alt: { fooled: 'Das Kind hat ja einen Bart!', caught: 'Menno! Immer nur die Kleinen!' },
  abgelaufen: { fooled: 'Der Ausweis war schimmelig!', caught: 'Na gut, dann eben zum Amt.' },
  karte: { fooled: 'Das war doch kein Ausweis!', caught: 'Mist. Beim Schwimmbad klappt es immer.' },
  foto: { fooled: 'Das war jemand ganz anderes!', caught: 'Okay, der gehört meinem Bruder.' },
};
export const INSULTED = ['Ich bin 43! Frechheit!', 'Mein Ausweis ist echter als Ihr Lächeln!', 'Ich habe Enkel! Mehrere!'];
export const SINGS = ['LALALAAA!', 'Kennt ihr den schon?', 'Ich war mal Seemann!', 'Das ist MEIN Hocker!', 'Spielt das noch mal!'];

/** In the bar there are glasses, not plates, and seats, not tables. */
export function inBar(place: MenuId, text: string) {
  if (place !== 'bar') return text;
  return text.replace('Kunst am Teller', 'Kunst am Glas').replace('Pizza-Akrobatik', 'Shaker-Akrobatik').replace(/Teige?\b/, 'Shaker').replace(/^1 Gericht\b/, '1 Drink').replace(/^(\d+) Gerichte/, '$1 Drinks')
    .replace('dasselbe Gericht. Die Küche kann also vorkochen', 'dasselbe Getränk. Ihr könnt also vormixen').replace('In der Küche', 'Hinter der Theke').replace(/^Herd$/, 'Kaffee').replace('Ohne Strom wird alles viel langsamer gar. Nur der Holzofen merkt nichts davon.', 'Ohne Strom braucht die Maschine ewig. Der Zapfhahn merkt nichts davon.').replace('Nicht an Nachbartische setzen, sonst', 'Sitzen sie nebeneinander, dann')
    .replace('Keine dreckigen Tische', 'Keine leeren Gläser auf der Theke').replace('falscher Teller', 'falscher Drink').replace(/\b1 Teller/g, '1 Glas').replace(/Teller/g, 'Gläser').replace(/Tisch (\d)/g, 'Platz $1');
}
export const seatWord = (place: MenuId) => (place === 'bar' ? 'Platz' : 'Tisch');

interface Text { name: string; about: string; how: [string, string][] }
const DRINKS: [string, string][] = [['Mixen', 'Glas nehmen, Zutaten hinein. Bier gibt es am Zapfhahn: Glas mitnehmen und den grünen Knopf halten.'], ['Bestellung', 'Direkt an der Theke: Wer winkt, will bestellen. Grüner Knopf, zuhören, Getränk antippen. Extrawünsche werden von selbst notiert.'], ['Servieren', 'Das volle Glas dem richtigen Gast über die Theke schieben. Die Nummer steht an seinem Platz.']];
const IDS: [string, string] = ['Ausweise', 'An der Tür den gelben Knopf drücken. Auf dem Handy siehst du den Ausweis und wer davorsteht. Alter, Datum und Foto müssen stimmen.'];
const OUT: [string, string] = ['Klaus', 'Singt, umarmt alle und vergrault die Gäste. Nah heran, grünen Knopf halten, Kalle bringt ihn raus.'];
const FIGHT: [string, string] = ['Schlägerei', 'Pöbeln zwei Betrunkene, dann beruhigen: am Platz den grünen Knopf halten. Fliegen schon die Fäuste, mit leeren Händen dicht heran: dazwischengehen (grün), dann bleiben sie als Freunde. Die Security darf auch mitkämpfen (gelb). Kalle hilft, aber wer fliegt, trinkt nichts mehr.'];
const CLEAN: [string, string][] = [['Gläser', 'Leere Gläser von der Theke holen und in die Klappe an der Wand werfen. Erst dann ist der Platz wieder frei.'], ['Kasse', 'Wechselgeld ausrechnen. Wer zu wenig gibt, bekommt Ärger.']];
const PREP: [string, string][] = [['Zutaten', 'Vor einer Kiste nehmen, auf ein Brett legen, dann den grünen Knopf halten. Sahne braucht kein Brett, Kaffee muss in die Maschine.'], ['Shaker', 'Den gefüllten Shaker auf dem Brett hochwerfen und im richtigen Moment fangen, zweimal. Sonst regnet es Cocktail.'], ['Spülen', 'An der Spüle den grünen Knopf halten. Ohne Glas kein Getränk.']];
/** The same jobs, but what they are here. */
export const BAR_JOBS: Record<Job, Text> = {
  prep: { name: 'Vorbereitung', about: 'Zerhackt Eis, schneidet Zitronen, wirft den Shaker und spült. Hat immer kalte Finger.', how: [...PREP, DRINKS[1]!] },
  cook: { name: 'Mixen', about: 'Zapft, mixt, nimmt an der Theke Bestellungen auf und serviert. Nickt verständnisvoll.', how: DRINKS },
  service: { name: 'Gläser und Kasse', about: 'Räumt leere Gläser ab, damit wieder jemand Platz hat, kassiert und beruhigt.', how: [...CLEAN, FIGHT, OUT] },
  till: { name: 'Security', about: 'Prüft Ausweise, bringt Klaus nach draußen und kämpft bei Schlägereien mit. Kalle steht daneben und guckt böse.', how: [IDS, FIGHT, OUT, ['Beruhigen', 'Bei wütenden Gästen den grünen Knopf halten.']] },
  kitchen: { name: 'Theke', about: 'Nimmt Bestellungen auf, zapft, mixt, serviert und spült. Weiß am Ende alles über alle.', how: [...DRINKS, ...PREP] },
  front: { name: 'Security und Gläser', about: 'Prüft Ausweise, räumt ab, kassiert, setzt Klaus vor die Tür und kämpft bei Schlägereien mit. Guckt dabei böse, aber herzlich.', how: [IDS, FIGHT, OUT, ...CLEAN] },
  all: { name: 'Alles', about: 'Mixt, spült, räumt ab, kassiert und prüft Ausweise, was gerade anfällt. Steht immer auf der falschen Seite der Theke.', how: [...DRINKS, ...PREP, IDS, FIGHT, OUT, ...CLEAN] },
};

// ---- One more round

/** How drunk somebody is, in words. */
export const DRUNK = ['', 'beschwipst', 'betrunken', 'hackedicht'];
export const drunkOf = (x: { drunk?: number }) => Math.max(0, Math.min(3, Math.floor(x.drunk ?? 0)));
/** How many rounds at most, how likely the next one is, and how much more they leave for each stage. */
export const ROUNDS = { most: 3, again: 0.68, tip: 0.2 };
/** A fight: seconds of staring before (whoever is dead drunk does not listen any more), how near it hurts, from where and for how long one has to step in, when Kalle has seen enough, and what each broken chair costs. */
export const BRAWL = { first: 42, stare: 4.5, short: 1.2, sudden: 0.45, near: 0.75, reach: 1.7, stop: 2.2, limit: 26, chair: 200, loud: 3.5, /** One blow, the breath after it, and how long nobody dares to hit back. */ hit: 0.17, pause: 0.28, guard: 0.9, /** Kalle hits every so many seconds, and not as if he meant it. */ kalle: 1.1, tap: 0.09 };
export const HICKS = ['Hicks!', 'Hupsi!', 'Isch liebe eusch alle!', 'Wer dreht den Raum?', 'Noch eine Runde!', 'Hicks. Tschuldigung.'];
export const STARES = ['Was guckst du so?!', 'Das war MEIN Schirmchen!', 'Sag das noch mal!', 'Du hast mich angerempelt!', 'Komm doch her!'];
export const PUNCHES = ['ZACK!', 'RUMMS!', 'AUA!', 'PATSCH!', 'Nicht die Brille!', 'BÄMM!'];
export const FLIES = ['Und tschüss!', 'Guten Flug!', 'Raus hier!', 'Ab an die frische Luft!'];
export const PEACE = ['Du bischt mein beschter Freund!', 'Isch hab disch lieb, Mann!', 'Worum ging es eigentlich?'];
export const CHEERS = ['Noch eine Runde!', 'Eins geht noch!', 'Auf den Barkeeper!', 'Das Glas hat ein Loch!'];
/** What is left of a sentence. `clear` is what everybody can still say: what they want. */
export function slur(text: string, level: number, clear: string[] = []): string {
  if (level < 1) return text;
  // One sign in the place of each, which no rule below touches.
  const sign = (i: number) => String.fromCharCode(0xe000 + i);
  if (clear.length) return clear.reduce((out, w, i) => out.replaceAll(sign(i), w), slur(clear.reduce((out, w, i) => out.replaceAll(w, sign(i)), text), level));
  let out = text;
  if (level > 1) out = out.replace(/\bIch\b/g, 'Isch').replace(/\bich\b/g, 'isch').replace(/st(?=[aeiouäöü])/g, 'scht').replace(/ss|ß/g, 'sch').replace(/z(?=[aeiou])/g, 'ts');
  if (level > 2) out = out.replace(/([aeou])(?=[lnr][a-z])/g, '$1$1');
  // Always at the same places, or the phone would hiccup by itself.
  return out.split(' ').map((w, i) => ((i + text.length) % (level > 2 ? 4 : 7) === 3 ? `${w} … hicks …` : w)).join(' ') + (level > 1 ? '' : ' Hicks!');
}
