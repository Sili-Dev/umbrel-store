import type { NightId } from './nights.ts';
import { LEVELS, WISHES, isSteak, type Menu, type MenuId, type Order, type Wish } from './menu.ts';

export type GuestKind = 'normal' | 'influencer' | 'oma' | 'eilig' | 'kritiker' | 'party' | 'paar' | 'feier' | 'rot' | 'blau' | 'kind' | 'eltern';
interface Kind {
  name: string;
  /** How much longer they wait than others. */
  patience: number;
  tip: number;
  /** How much their opinion counts. */
  weight: number;
  /** Seconds at the plate. */
  eats: number;
  alone?: boolean;
  /** Said before the order. */
  hello: string[];
}
export const GUESTS: Record<GuestKind, Kind> = {
  normal: { name: 'Gast', patience: 1, tip: 1, weight: 1, eats: 7, hello: ['Guten Tag.', 'Moin.', 'Ich weiß es jetzt.', 'Hm, also.'] },
  influencer: { name: 'Influencer', patience: 0.9, tip: 0.6, weight: 2, eats: 11, alone: true, hello: ['Hi, ihr Lieben! Wir sind live.', 'Sekunde, das Licht hier ist schrecklich.', 'Bekomme ich das umsonst? Nein? Okay.'] },
  oma: { name: 'Oma Erna', patience: 1.7, tip: 1.2, weight: 1, eats: 10, alone: true, hello: ['Kindchen, du bist ja ganz dünn.', 'Früher kostete das drei Mark.', 'Mein Enkel sagt, hier sei es gut.'] },
  eilig: { name: 'Herr Hektik', patience: 0.65, tip: 2.2, weight: 1, eats: 4, alone: true, hello: ['Zack, zack, mein Zug fährt!', 'Ich habe genau vier Minuten.', 'Schreiben Sie schneller!'] },
  kritiker: { name: 'Kritiker', patience: 0.85, tip: 1, weight: 3, eats: 9, alone: true, hello: ['Ich bin ganz sicher kein Kritiker.', 'Interessant. Sehr interessant.', 'Beachten Sie meinen Notizblock nicht.'] },
  party: { name: 'Nachteule', patience: 1.15, tip: 1.3, weight: 1, eats: 6, hello: ['HALLO! IST ES HIER LAUT ODER ICH?', 'Bruder. Bruder. Ich liebe dich.', 'Wo sind meine Schuhe?'] },
  paar: { name: 'Brautpaar', patience: 1.7, tip: 2, weight: 4, eats: 16, hello: ['Wir sind verheiratet! Haben wir das schon gesagt?', 'Schatz, sag du. Nein, du!', 'Der schönste Tag! Und so ein Hunger.'] },
  feier: { name: 'Hochzeitsgast', patience: 1.15, tip: 1.4, weight: 1, eats: 8, hello: ['Ich habe in der Kirche geweint. Vor Hunger.', 'Ich bin der Onkel. Von wem, weiß ich nicht.', 'Wann gibt es Torte? Ach so.', 'Schöne Braut. Und jetzt Essen!'] },
  rot: { name: 'Fan vom FC Frikadelle', patience: 1, tip: 1.1, weight: 1, eats: 7, hello: ['FRI-KA-DEL-LE!', 'Schnell, sonst verpasse ich das Tor!', 'Der Schiri braucht eine Brille!', 'Blau ist keine Farbe, Blau ist ein Zustand.'] },
  blau: { name: 'Fan vom SV Senf', patience: 1, tip: 1.1, weight: 1, eats: 7, hello: ['OHNE SENF IST ALLES NICHTS!', 'Das war nie im Leben Abseits!', 'Schnell, gleich ist Ecke!', 'Setz mich bloß nicht neben die Roten.'] },
  kind: { name: 'Kind', patience: 1.25, tip: 0.8, weight: 1, eats: 6, hello: ['Ich bin schon sechsdreiviertel!', 'Ich darf heute ALLES!', 'Warum hast du eine Schürze an? Warum?', 'Ich muss mal. Nee, doch nicht.'] },
  eltern: { name: 'Elternteil', patience: 1.3, tip: 1.6, weight: 1, eats: 7, hello: ['Finn, lass das! Entschuldigung.', 'Haben Sie auch etwas ganz ohne Kinder?', 'Ich bin seit fünf Uhr wach.', 'Wem gehört das Kind da? Oh. Mir.'] },
};

const pick = <T>(list: readonly T[], rng: () => number) => list[Math.floor(rng() * list.length)]!;
export const order = {
  kind(place: MenuId, rush: boolean, last: GuestKind | null, rng: () => number, night: NightId | null = null): GuestKind {
    if (night === 'hochzeit' && rng() < 0.85) return 'feier';
    if (night === 'fussball' && rng() < 0.9) return rng() < (last === 'rot' ? 0.3 : last === 'blau' ? 0.7 : 0.5) ? 'rot' : 'blau';
    if (night === 'geburtstag' && rng() < 0.9) return rng() < 0.65 ? 'kind' : 'eltern';
    if (rush && !night && place === 'doener' && rng() < 0.75) return 'party';
    const r = rng();
    const k: GuestKind = r < 0.52 ? 'normal' : r < 0.65 ? 'oma' : r < 0.78 ? 'influencer' : r < 0.9 ? 'eilig' : 'kritiker';
    // Two of the same kind in a row are less funny.
    return k === last ? 'normal' : k;
  },
  /** What a guest wants, and in which words. At a wedding most take the `feast`. */
  order(m: Menu, rng: () => number, feast: number | null = null, kid = false): { order: Order; text: string } {
    if (feast !== null && !kid && rng() < 0.65) {
      const f = m.dishes[feast]!;
      const l = isSteak(f) ? pick(LEVELS, rng) : null;
      return { order: { dish: feast, wish: null, level: l?.id ?? null }, text: [pick(['Das Festmenü, bitte.', 'Was alle nehmen!', 'Na, das Festmenü natürlich.'], rng), `Also: ${f.name}.`, l && pick(l.says, rng)].filter(Boolean).join(' ') };
    }
    // Where there is something stronger, most grown-ups have come for it, and children do not get it.
    const strong = m.dishes.some((x) => x.alk) ? !kid && rng() < 0.75 : null;
    const list = m.dishes.flatMap((x, i) => (strong === null || (kid ? x.kids : !!x.alk === strong) ? [i] : []));
    const dish = pick(list, rng);
    const d = m.dishes[dish]!;
    const wish = rng() < 0.5 ? pick(d.wishes, rng) : null;
    const level = isSteak(d) ? pick(LEVELS, rng) : null;
    const text = [pick(d.says, rng), level && pick(level.says, rng), wish ? pick((WISHES[wish] as Wish).says, rng) : rng() < 0.6 ? pick(m.plain, rng) : null].filter(Boolean).join(' ');
    return { order: { dish, wish, level: level?.id ?? null }, text };
  },
  /** What they put on the counter: always more than the bill. */
  given(bill: number, kind: GuestKind, rng: () => number) {
    const up = (n: number) => (Math.floor(bill / n) + 1) * n;
    // Granny has it in small change, and so she gets round money back.
    if (kind === 'oma') return up(1000) + (bill % 500);
    return pick([up(500), up(1000), up(1000), up(2000), up(5000)], rng);
  },
};
export const PAYS: Record<GuestKind, string[]> = {
  normal: ['Stimmt so! Nein, Spaß.', 'Kann ich mit Karte? Nein? Na gut.'],
  influencer: ['Zahlt das nicht mein Management?', 'Wie sieht Bargeld denn aus? Ach so.'],
  oma: ['Warten Sie, ich habe es passend. Fast.', 'Dann kriege ich einen runden Betrag, gell?'],
  eilig: ['Schnell, schnell, schnell!', 'Das Taxi läuft!'],
  kritiker: ['Ich brauche eine Quittung. Für mein Hobby.', 'Ich zähle nach.'],
  party: ['Hier, nimm alles. Nein, gib was zurück.', 'Ist das meine Jacke? Da ist Geld drin.'],
  paar: ['Das war im Umschlag von Tante Gisela.', 'Zahlst du, Schatz? Ach nein: WIR zahlen!'],
  feier: ['Ich zahle! Nein, ich! Na gut, ich.', 'Das Geschenk war teurer als gedacht.'],
  rot: ['Auf den Sieg!', 'Schnell, die zweite Halbzeit!'],
  blau: ['Hier. Und Senf gibt es gratis, ja?', 'Schnell, es gibt Ecke!'],
  kind: ['Ich zahle! Mit Mamas Geld!', 'Reichen auch drei Murmeln?'],
  eltern: ['Egal, was es kostet. Hauptsache, sie sitzen.', 'Der Rest ist für Ihre Nerven.'],
};
