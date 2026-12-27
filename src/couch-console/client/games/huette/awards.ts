import { inBar } from './bar.ts';
import { GUESTS } from './guests.ts';
import type { Group, Player, Shift, Stats } from './sim.ts';
import { euro, type MenuId } from './menu.ts';
import type { Award, Review } from './view.ts';

const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;
/** From how much on it counts, what it is called, and why. `per` makes them comparable. */
const PRIZES: { of: (s: Stats) => number; from: number; name: string; why: (v: number) => string }[] = [
  { of: (s) => s.cuts, from: 4, name: 'Goldenes Schneidebrett', why: (v) => `${n(v, 'Zutat', 'Zutaten')} vorbereitet` },
  { of: (s) => s.washed, from: 3, name: 'Spülmaschine auf Beinen', why: (v) => `${n(v, 'Teller', 'Teller')} gespült` },
  { of: (s) => s.plated, from: 6, name: 'Kunst am Teller', why: (v) => `${n(v, 'Handgriff', 'Handgriffe')} beim Anrichten` },
  { of: (s) => s.burnt, from: 2, name: 'Köhler des Monats', why: (v) => `${n(v, 'Gericht', 'Gerichte')} zu Kohle gemacht` },
  { of: (s) => s.fires, from: 1, name: 'Freiwillige Feuerwehr', why: (v) => `${n(v, 'Brand', 'Brände')} gelöscht` },
  { of: (s) => s.missed, from: 2, name: 'Deckenmaler', why: (v) => `${n(v, 'Teig', 'Teige')} an die Decke geworfen` },
  { of: (s) => s.caught, from: 5, name: 'Pizza-Akrobatik', why: (v) => `${n(v, 'Teig', 'Teige')} gefangen` },
  { of: (s) => s.typos, from: 1, name: 'Stille Post', why: (v) => `${n(v, 'Bestellung', 'Bestellungen')} frei erfunden` },
  { of: (s) => s.orders, from: 4, name: 'Gästeflüsterer', why: (v) => `${n(v, 'Bestellung', 'Bestellungen')} aufgenommen` },
  { of: (s) => s.served, from: 4, name: 'Tellertaxi', why: (v) => `${n(v, 'Gericht', 'Gerichte')} serviert` },
  { of: (s) => s.cleared, from: 5, name: 'Klar Schiff', why: (v) => `${n(v, 'Teller', 'Teller')} abgeräumt` },
  { of: (s) => s.tips / 100, from: 5, name: 'Trinkgeldmagnet', why: (v) => `${euro(v * 100)} Trinkgeld` },
  { of: (s) => s.cashed, from: 3, name: 'Kopfrechenwunder', why: (v) => `${n(v, 'Mal', 'Mal')} kassiert` },
  { of: (s) => s.seated, from: 4, name: 'Entenmama', why: (v) => `${n(v, 'Gruppe', 'Gruppen')} an den Tisch geführt` },
  { of: (s) => s.calmed, from: 1, name: 'Friedensnobelpreis', why: (v) => `${n(v, 'Gast', 'Gäste')} beruhigt` },
  { of: (s) => s.fed, from: 2, name: 'Feuermeister', why: (v) => `${n(v, 'Mal', 'Mal')} für Hitze gesorgt` },
  { of: (s) => s.dug, from: 1, name: 'Schneepflug', why: (v) => `${n(v, 'Lawine', 'Lawinen')} weggeschaufelt` },
  { of: (s) => s.cakes, from: 1, name: 'Tortentransport', why: () => 'die Torte heil durch alle Kinder getragen' },
  { of: (s) => s.checks, from: 5, name: 'Adlerauge', why: (v) => `${n(v, 'Ausweis', 'Ausweise')} richtig geprüft` },
  { of: (s) => s.fooled, from: 1, name: 'Großes Herz', why: (v) => `${n(v, 'Schwindler', 'Schwindler')} hereingelassen` },
  { of: (s) => s.thrown, from: 1, name: 'Klausflüsterer', why: (v) => `Klaus ${v}-mal nach draußen begleitet` },
  { of: (s) => s.peace, from: 1, name: 'Ringrichter', why: (v) => `${n(v, 'Schlägerei', 'Schlägereien')} beendet` },
  { of: (s) => s.punches, from: 4, name: 'Goldene Faust', why: (v) => `${v} Treffer, alle im Dienst` },
  { of: (s) => s.falls, from: 3, name: 'Bodenkontrolle', why: (v) => `${n(v, 'Mal', 'Mal')} hingefallen` },
  { of: (s) => Math.round(s.steps), from: 350, name: 'Marathon mit Schürze', why: (v) => `${n(v, 'Meter', 'Meter')} gelaufen` },
];

/** One for everybody, and no two the same: whoever stands out the most chooses first. */
export function awards(players: Player[], place: MenuId = 'doener'): Map<number, Award> {
  const all = players.flatMap((b) => PRIZES.map((p) => {
    const v = p.of(b.stats);
    const rest = Math.max(0, ...players.filter((o) => o !== b).map((o) => p.of(o.stats)));
    return { b, p, v, lead: v < p.from ? -1 : (v / p.from) ** 0.3 * (v / (rest + p.from)) };
  })).filter((x) => x.lead >= 0).sort((x, y) => y.lead - x.lead);
  const out = new Map<number, Award>();
  const taken = new Set<string>();
  for (const { b, p, v } of all) {
    if (out.has(b.who.id) || taken.has(p.name)) continue;
    taken.add(p.name);
    out.set(b.who.id, { name: inBar(place, p.name), why: inBar(place, p.why(v)) });
  }
  for (const b of players) if (!out.has(b.who.id)) out.set(b.who.id, { name: 'Dekoration', why: 'stand sehr schön im Raum' });
  return out;
}

const NAMES: Record<Group['kind'], string[]> = {
  normal: ['Uwe_67', 'Sabine K.', 'hungrigerHorst', 'MandyMampft', 'Familie Klops'],
  influencer: ['@foodie.frieda', '@lecker_mit_lars', '@glanz.und.gabel'],
  oma: ['Erna, 84', 'Hildegard, 91', 'Oma Trude'],
  eilig: ['Dr. Hektik', 'KeineZeit3000', 'Pendler Peter'],
  kritiker: ['Der stille Löffel', 'Gault & Mürrisch', 'A. Nonym'],
  party: ['DJ Hunger', 'xX_Nachteule_Xx', 'Kevin (ohne Schuhe)'],
  paar: ['Frau und Herr Neu-Verheiratet', 'Schatzi & Hase'],
  feier: ['Tante Gisela', 'Onkel Herbert', 'Trauzeuge Tim', 'Cousine Conny'],
  rot: ['Frikadellen-Fred', 'Ultra_Ute', 'Kurve Rot'],
  blau: ['Senf-Siggi', 'BlauerBernd', 'Block B'],
  kind: ['Emil (7)', 'Klasse 1b', 'Mia, fast sieben', 'FinnDerDrache'],
  eltern: ['Mama von Finn', 'Papa von Mia', 'Elternbeirat 1b'],
};
/** Whoever had to show papers was in the bar, and has only been drinking. */
const BAR = {
  bad: ['Saß im Trockenen. Leider auch mein Glas.', 'Habe so lange gewartet, dass mein Ausweis abgelaufen ist.', 'Das Highlight war der Ausgang.'],
  slow: ['Lecker, aber zwischendurch bin ich kurz verdurstet.', 'Klaus hat mir sein Leben erzählt. Zweimal.'],
  good: ['Mein Schirmchen heißt jetzt Dieter und wohnt bei mir.', 'Der Türsteher hat gelächelt. Glaube ich. Ein bisschen.', 'Bestes Helles der Stadt. Das Dunkle danach war mein Heimweg.', 'Ich komme wieder. Das ist keine Drohung.'],
};
const pick = <T>(l: readonly T[], g: Group) => l[(g.id * 7 + g.guests[0]!.look) % l.length]!;
/** What a group writes afterwards. */
export function review(g: Group): Review {
  const bar = !!g.guests[0]!.pass;
  const says = g.log.flew ? ['Ich bin noch nie so weit geflogen. Danke, Kalle.', 'Rausgeworfen worden. Die Landung war weich, da lag schon einer.', 'Isch hatte angefangen. Trotzdem: Frechheit.']
    : bar && (g.log.angry || !g.log.paid) ? BAR.bad
    : g.log.angry || !g.log.paid
    ? ['Wir sind dann nach Hause gegangen und haben Toast gegessen.', 'Habe so lange gewartet, dass ich jetzt einen Bart habe.', 'Das Highlight war der Ausgang.', 'Mein Magen knurrt noch heute. Das Gericht kenne ich nur vom Hörensagen.']
    : g.log.short ? ['Beim Wechselgeld wurde kreativ gerechnet.', 'Essen gut, Mathe ungenügend.']
    : g.log.level ? ['Mein Steak hatte seine ganz eigene Meinung zum Garpunkt.', 'Blutig, medium, durch: Hier entscheidet das Schicksal.']
    : g.log.refused ? ['Erst kam etwas anderes, das sah aber auch interessiert aus.', 'Ich habe etwas anderes bestellt. Glaube ich.']
    : g.log.nearly ? ['Nicht ganz, was ich wollte. Aber wer weiß das schon.', 'Fast richtig. Wie mein Leben.']
    : g.log.calmed ? ['Der Service hat mir gut zugeredet. Ich fühle mich verstanden.', 'Kam wütend, ging mit Umarmung.']
    : bar ? BAR[g.mood < 0.55 ? 'slow' : 'good']
    : g.mood < 0.55 ? ['Lecker, aber zwischendurch bin ich kurz gealtert.', 'Gute Küche. Gemütliches Tempo. Sehr gemütlich.']
    : ({
      normal: ['Alles richtig, alles heiß. Verdächtig gut.', 'Bestes Lokal der Straße. Ist auch das einzige.', 'Ich komme wieder. Das ist keine Drohung.'],
      influencer: ['Omg, das Licht auf dem Teller! Geschmeckt hat es auch, glaube ich.', 'Drei Reels, null Reste. Rabattcode GABEL10.'],
      oma: ['Fast so gut wie bei mir. Und ich lüge nie.', 'Die jungen Leute sind viel zu dünn, aber sehr nett.'],
      eilig: ['Rein, Essen, raus. Perfekt. Muss los.', 'Schneller als meine Bahn. Gut, das ist nicht schwer.'],
      kritiker: ['Ein mutiger Teller, der mich an nichts erinnert. Großartig.', 'Ich habe geweint. Es waren die Zwiebeln. Empfehlung.'],
      party: ['ICH LIEBE DIESEN LADEN. WO BIN ICH?', 'Hat mein Leben gerettet. Schuhe sind noch weg.'],
      paar: ['Wir würden hier jederzeit wieder heiraten.', 'Schöner als die Kirche, und wärmer.'],
      feier: ['Beim Essen mehr geweint als bei der Trauung.', 'Habe zweimal getanzt und dreimal gegessen.'],
      rot: ['Auswärtssieg für meinen Magen!', 'Das Essen war ein Volltreffer. Der Schiri nicht.'],
      blau: ['Ohne Senf ist alles nichts. Hier war alles alles.', 'Zu Hause schmeckt mir das Spiel nie so gut.'],
      kind: ['Mama tippt das für mich. Es war SUPER.', 'Ich habe meine Gabel behalten. Die ist jetzt mein Freund.'],
      eltern: ['Ich habe sieben Minuten am Stück gesessen. Fünf Sterne.', 'Kind satt, Teppich fremd, Abend gerettet.'],
    } satisfies Record<Group['kind'], string[]>)[g.kind];
  return { name: pick(NAMES[g.kind], g), kind: g.kind, stars: Math.max(1, Math.min(5, Math.round(1 + g.mood * 4.3))), text: pick(says, g) };
}
/** Three that say the most: the weightiest first, the best and the worst among them. */
export function reviews(t: Shift): Review[] {
  const list = [...t.past].sort((a, b) => a.mood - b.mood);
  const some = new Set([list.at(-1), list[0], ...[...list].sort((a, b) => GUESTS[b.kind].weight - GUESTS[a.kind].weight)]);
  const out: Review[] = [];
  for (const g of some) {
    if (!g || out.length === 3) continue;
    const r = review(g);
    if (!out.some((x) => x.text === r.text || x.name === r.name)) out.push(r);
  }
  return out.sort((a, b) => b.stars - a.stars);
}
