import type { helpers, Plan } from './bots.ts';
import { euro, FOOD } from './menu.ts';
import { isPlate, nameOf, type Player, type Role, type Shift } from './sim.ts';

// The practice evening: what everybody has to do once, and what each phone says about it. No DOM in here.

export type Drill = 'seat' | 'order' | 'fetch' | 'cut' | 'meat' | 'plate' | 'hatch' | 'serve' | 'cash' | 'clear' | 'wash';
interface Kind { role: Role; name: string; /** Said while there is nothing to do yet. */ wait: string }
/** In the order in which a guest meets them. */
export const DRILLS: Record<Drill, Kind> = {
  seat: { role: 'till', name: 'Gast hinsetzen', wait: 'Gleich kommt jemand zur Tür herein.' },
  order: { role: 'service', name: 'Bestellung aufnehmen', wait: 'Gleich will jemand bestellen. Erst muss ein Gast sitzen und die Karte lesen.' },
  fetch: { role: 'prep', name: 'Zutat holen', wait: 'Gerade wird nichts gebraucht. Warte auf die nächste Bestellung.' },
  cut: { role: 'prep', name: 'Schneiden', wait: 'Gerade liegt nichts zum Schneiden da.' },
  meat: { role: 'cook', name: 'Fleisch vom Spieß', wait: 'Warte auf eine Bestellung. Die tippt der Service ein.' },
  plate: { role: 'cook', name: 'Anrichten', wait: 'Warte auf eine Bestellung. Die tippt der Service ein.' },
  hatch: { role: 'cook', name: 'In die Durchreiche', wait: 'Warte auf eine Bestellung. Die tippt der Service ein.' },
  serve: { role: 'service', name: 'Servieren', wait: 'Die Küche arbeitet noch. Das Essen kommt in die gelbe Durchreiche.' },
  cash: { role: 'till', name: 'Kassieren', wait: 'Wenn ein Gast gegessen hat, geht er zur Kasse. So lange warten wir.' },
  clear: { role: 'service', name: 'Abräumen', wait: 'Noch steht kein dreckiger Teller auf den Tischen.' },
  wash: { role: 'prep', name: 'Spülen', wait: 'Gerade ist alles sauber. Dreckige Teller kommen aus dem Gastraum.' },
};
const ALL = Object.keys(DRILLS) as Drill[];
/** Whoever works on both sides walks through the door with the plate and has no use for the hatch. */
export const drillsOf = (p: Player) => ALL.filter((d) => p.roles.includes(DRILLS[d].role) && !(d === 'hatch' && p.roles.includes('service')));
const open = (p: Player) => drillsOf(p).filter((d) => !p.did.has(d));
/** Everybody who holds a phone has done everything once. */
export function finished(t: Shift) {
  const people = t.players.filter((p) => !p.bot);
  return t.practice && people.length > 0 && people.every((p) => !open(p).length);
}

export interface Lesson { /** Null once everything is done. */ drill: Drill | null; name: string; how: string; plan: Plan | null; done: number; of: number }

/** Which step something belongs to. */
function drillFor(t: Shift, p: Player, { at: s, press }: Plan): Drill {
  switch (s.kind) {
    case 'crate': return 'fetch';
    case 'sink': return 'wash';
    case 'spit': return 'meat';
    case 'door': return 'seat';
    case 'till': return 'cash';
    case 'chute': return 'clear';
    case 'hatch': return t.inKitchen(p) && p.item ? 'hatch' : 'serve';
    case 'table': return press === 'second' ? 'order' : p.lead ? 'seat' : isPlate(p.item) ? 'serve' : 'clear';
    case 'board': if (press === 'second' || p.item && !isPlate(p.item)) return 'cut';
  }
  return 'plate';
}
/** Always with what the button says when one is there: next to the door the same button would send the guest away again. */
function words(t: Shift, p: Player, { at: s, press }: Plan): string {
  const h = p.item;
  const tap = (label: string) => `drück „${label}“`;
  const hold = (label: string) => `halte „${label}“ gedrückt`;
  switch (s.kind) {
    case 'crate': return `Geh zur Kiste mit dem Pfeil und ${tap(FOOD[s.food!].name)}.`;
    case 'sink': return `Geh zur Spüle und ${hold('Spülen')}, bis ein Teller sauber ist.`;
    case 'spit': return `Geh an den Dönerspieß und ${hold('Absäbeln')}.`;
    case 'plates': return h ? `Den Teller braucht gerade niemand. Geh zum Stapel und ${tap('Zurückstellen')}.` : `Geh zum Tellerstapel und ${tap('Teller')}.`;
    case 'door': return p.lead ? `Kein Tisch ist frei. Geh zur Tür und ${tap('Doch warten')}.` : `Ein Gast wartet an der Tür. Geh hin und ${tap('Mitnehmen')}.`;
    case 'till': return `Jemand will zahlen. Geh zur Kasse und ${tap('Kassieren')}.`;
    case 'chute': return h?.k === 'dreck' ? `Geh zur Klappe an der Wand und ${tap('Ab in die Küche')}.` : `Das hat niemand bestellt. Geh zur Klappe an der Wand und ${tap('Weg damit')}.`;
    case 'bin': return `Das braucht niemand. Geh zum Mülleimer und ${tap('Wegwerfen')}.`;
    case 'hatch': return t.inKitchen(p) && h ? `Fertig! Geh zur gelben Durchreiche und ${tap('Service!')}.` : `Das Essen ist da! Geh zur gelben Durchreiche und ${tap('Teller nehmen')}.`;
    case 'table': return press === 'second' ? `Tisch ${s.no} will bestellen. Geh hin und ${tap('Bestellung')}.`
      : p.lead ? `Der Gast läuft dir nach. Geh zu einem freien Tisch und ${tap('Hinsetzen')}.`
      : isPlate(h) ? `Bring das Essen zu Tisch ${s.no} und ${tap('Servieren')}.` : `Geh zu Tisch ${s.no} und ${tap('Abräumen')}.`;
  }
  if (press === 'second') return `Stell dich ans Brett und ${hold(s.item && s.item.k !== 'teller' && s.item.k !== 'dreck' ? FOOD[s.item.k].cut! : 'Schneiden')}.`;
  if (!s.item) return s.kind === 'board' && !isPlate(h) ? `Geh zu einem freien Brett und ${tap('Ablegen')}.` : `Geh zu einer freien Fläche und ${tap('Ablegen')}.${isPlate(h) ? ' Dann hol, was noch fehlt.' : ''}`;
  if (!h) return `Du brauchst: ${nameOf(s.item)}. Geh hin und ${tap('Nehmen')}.`;
  return isPlate(h) ? `Auf dem Teller fehlt noch: ${nameOf(s.item)}. Geh hin und ${tap('Auf den Teller')}.` : `Das kommt auf den Teller dort. Geh hin und ${tap('Anrichten')}.`;
}

/** The one thing somebody should do now. Null on a normal evening. */
export function lesson(t: Shift, p: Player, minds: Pick<ReturnType<typeof helpers>, 'choose'>): Lesson | null {
  if (!t.practice) return null;
  const left = open(p);
  const of = drillsOf(p).length;
  const say = (drill: Drill | null, how: string, plan: Plan | null = null): Lesson => ({ drill: left.length ? drill : null, name: left.length && drill ? DRILLS[drill].name : 'Du kannst alles!', how: left.length || !plan ? how : `Hilf den anderen noch. ${how}`, plan, done: of - left.length, of });
  if (p.mode?.k === 'order') return say('order', p.slip ? 'Nicht ganz! Lies noch einmal, was der Gast will, und tipp es genau so an.' : 'Nur du siehst, was der Gast will. Tipp es an und schick es an die Küche.');
  if (p.mode?.k === 'cash') {
    const { bill, given } = p.mode.group;
    return say('cash', `${p.slip ? 'Nicht ganz! „Noch mal“ fängt von vorn an. ' : ''}Was bekommt der Gast zurück? ${euro(given)} weniger ${euro(bill)}.`);
  }
  let plan = minds.choose(t, p);
  const busy = !!p.item || !!p.lead;
  if (!busy && t.has(p, 'prep') && (!plan || p.did.has(drillFor(t, p, plan))) && (!p.did.has('fetch') || !p.did.has('cut'))) {
    // Salad is always needed: nobody has to wait for an order to learn this.
    const at = t.stations.find((s) => s.kind === 'crate' && s.food === 'salat');
    if (at) plan = { at, press: 'main' };
  }
  if (!plan && busy) {
    const at = t.stations.find((s) => s.kind === (t.inKitchen(p) ? 'bin' : 'chute'));
    if (at && !p.lead) plan = { at, press: 'main' };
  }
  if (plan) {
    const drill = drillFor(t, p, plan);
    const other = !busy && p.did.has(drill) && t.players.find((x) => x !== p && !x.bot && t.has(x, DRILLS[drill].role) && !x.did.has(drill));
    return other ? say(left[0] ?? null, `„${DRILLS[drill].name}“ kannst du schon. Das übt jetzt ${other.who.name}.`) : say(drill, words(t, p, plan), plan);
  }
  const next = left[0];
  if (!next) return say(null, 'Gleich sind auch die anderen so weit.');
  return say(next, DRILLS[next].role === 'cook' && t.tickets.length ? 'Warte kurz: Die Zutaten sind noch unterwegs.' : DRILLS[next].wait);
}
