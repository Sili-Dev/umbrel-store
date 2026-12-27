import { DRUNK, drunkOf, inBar, rule, seatWord, slur, written } from './bar.ts';
import { GUESTS, PAYS } from './guests.ts';
import { CHECKS } from './nights.ts';
import { FOOD, HEAT, isDrawn, LEVELS, PARTS, partsOf, SOURCE, WISHES, wrong, type Food, type Part } from './menu.ts';
import { EMBER, isPlate, nameOf, PARTY, state, type Item, type Player, type Shift } from './sim.ts';
import type { Form, News } from './view.ts';

// What a phone tells its player. No DOM in here.

const items = (t: Shift): Item[] => [...t.stations.flatMap((s) => (s.item ? [s.item] : [])), ...t.players.flatMap((p) => (p.item ? [p.item] : []))];

/** What the orders need and nobody has fetched yet, the oldest order first. */
export function shopping(t: Shift) {
  const have = new Map<Food, number>();
  const count = (f: Food | null) => f && have.set(f, (have.get(f) ?? 0) + 1);
  for (const i of items(t)) {
    if (i.k === 'dreck' || state(i) === 'black') continue;
    if (i.k !== 'teller') count(i.k);
    for (const p of i.on) count(SOURCE(p));
  }
  const out = new Map<Food, number>();
  for (const k of t.tickets) for (const p of k.parts) {
    const f = SOURCE(p);
    if (!f || isDrawn(f)) continue;
    const left = have.get(f) ?? 0;
    if (left > 0) have.set(f, left - 1);
    else out.set(f, (out.get(f) ?? 0) + 1);
  }
  return [...out].map(([food, n]) => ({ food, n }));
}
/** Those with a wish or a doneness get it in words, too. */
const cooking = (t: Shift) => t.tickets.map((k) => ({ table: k.table, dish: t.menu.dishes[k.order.dish]!.name, wish: k.order.wish && WISHES[k.order.wish].name, parts: k.parts as Part[], late: k.t > 50 }));

function floor(t: Shift, p: Player) {
  const out: { table: number | null; what: string; hot: boolean }[] = [];
  if (t.door().mad > 0) out.push({ table: null, what: 'Eingang freischaufeln', hot: true });
  if (t.party?.cake && !t.party.cake.by) out.push({ table: null, what: 'Torte zum rosa Kreis tragen', hot: true });
  if (t.brawl && (t.has(p, 'service') || t.has(p, 'till'))) {
    if (t.brawl.t >= 0) out.push({ table: null, what: 'Schlägerei! Dazwischengehen', hot: true });
    else out.push({ table: t.brawl.sides[0].table?.no ?? null, what: 'pöbelt! Beruhigen', hot: true });
  }
  if (t.bar && t.klaus && !t.klaus.out && (t.has(p, 'service') || t.has(p, 'till'))) out.push({ table: null, what: 'Klaus muss raus', hot: true });
  // At the bar they wave at whoever stands behind it.
  if (t.bar && (t.has(p, 'prep') || t.has(p, 'cook'))) for (const s of t.tables) {
    const g = t.mine(s);
    if (g?.state === 'order') out.push({ table: s.no, what: 'will bestellen', hot: g.mood < 0.5 });
  }
  if (t.has(p, 'service')) {
    const food = t.stations.filter((s) => s.kind === 'hatch' && s.item).length;
    // Those at the belt help themselves.
    for (const s of t.belt) {
      const k = s.item && t.tickets.find((x) => !wrong(s.item!.on, x.parts));
      if (k && !t.byBelt(k.group.table!) && !out.some((x) => x.table === k.table)) out.push({ table: k.table, what: 'Essen ist auf dem Band', hot: true });
    }
    if (food) out.push({ table: null, what: food > 1 ? `${food} Teller stehen in der Durchreiche` : 'Essen steht in der Durchreiche', hot: true });
    for (const s of t.tables) {
      const g = t.mine(s);
      if (g?.state === 'order' && !t.bar) out.push({ table: s.no, what: 'will bestellen', hot: g.mood < 0.5 });
      else if (!g && s.dirty) out.push({ table: s.no, what: 'abräumen', hot: false });
    }
  }
  if (t.has(p, 'till')) {
    const wait = t.queue().filter((g) => !t.bar || g.seen < g.guests.length);
    const [pay, queue] = [t.paying().length, wait.length];
    if (pay) out.push({ table: null, what: pay > 1 ? `${pay} wollen zahlen` : 'Jemand will zahlen', hot: true });
    if (queue) out.push({ table: null, what: `${t.bar ? 'Ausweise prüfen' : 'An der Tür'}: ${wait.map((g) => g.guests.length - g.seen).join(' + ')} ${queue > 1 || wait[0]!.guests.length > 1 ? 'Personen' : 'Person'}`, hot: false });
    for (const s of t.tables) {
      const g = t.mine(s);
      if (g && g.mood < 0.45 && g.calm <= 0 && (g.state === 'wait' || g.state === 'order')) out.push({ table: s.no, what: 'kocht vor Wut', hot: true });
    }
  }
  return out;
}
export function news(t: Shift, p: Player): News[] {
  const out: News[] = [];
  if (t.has(p, 'prep')) out.push({ k: 'buy', list: [...(t.hearth?.kind === 'firebox' && t.ember < 0.5 && !items(t).some((i) => i.k === 'holz') ? [{ food: 'holz' as const, n: 1 }] : []), ...shopping(t)] });
  if (t.has(p, 'cook')) out.push({ k: 'cook', list: cooking(t) });
  const list = floor(t, p);
  if (t.has(p, 'service') || t.has(p, 'till') || (t.bar && list.length)) out.push({ k: 'floor', list });
  return out;
}

/** The oldest order that this could still become, and what it lacks. */
function lacks(t: Shift, on: readonly Part[]) {
  const k = t.tickets.find((x) => on.every((p) => x.parts.includes(p)));
  return k ? k.parts.filter((p) => !on.includes(p)) : null;
}
const names = (list: readonly Part[]) => list.map((p) => PARTS[p]).join(', ');
/** Whose plate this is, going by the orders as they were typed in. */
export const plateFor = (t: Shift, on: readonly Part[]) => t.tickets.find((k) => !wrong(on, k.parts))?.table ?? null;

/** One sentence at most; `loud` ones shake the phone. */
export function hint(t: Shift, p: Player): { hint: string; loud: boolean } {
  const say = (hint: string, loud = false) => ({ hint, loud });
  const kitchen = t.inKitchen(p);
  if (p.down > 0) return say('Autsch!', true);
  if (kitchen && t.dark()) return say('Alles dunkel! Zum gelben Sicherungskasten!', true);
  if (t.bouquet && !kitchen) return say(p.item ? 'Der Brautstrauß fliegt! Nur leere Hände fangen ihn.' : 'Der Brautstrauß fliegt! In den rosa Kreis!', true);
  if (t.carries(p)) return say(Math.hypot(p.x - t.party!.x, p.z - t.party!.z) < PARTY.goal ? 'Jetzt hinstellen!' : 'Zum rosa Kreis! Kommt ein Kind, bleib stehen.', true);
  if (t.party?.cake && !t.party.cake.by && !kitchen && !p.item && !p.lead) return say('Die Torte ist da! Sie muss zum rosa Kreis.', t.party.cake.t < 3);
  const other = kitchen && t.tickets.find((k) => k.fresh !== undefined && t.time - k.fresh < 3.5);
  if (other) return say(`${seatWord(t.place.id)} ${other.table} will jetzt lieber: ${t.menu.dishes[other.order.dish]!.name}!`, true);
  if (t.match?.kick != null && !kitchen) return say('Elfmeter! Raus aus den roten Kreisen!', true);
  if (t.ceiling.some((c) => c.t < 1.8 && Math.hypot(c.x - p.x, c.z - p.z) < 1.4)) return say(t.bar ? 'Cocktail von oben! Weg da!' : 'Teig von oben! Weg da!', true);
  if (t.bull && Math.abs(t.bull.z - p.z) < 1.3 && !kitchen) return say('Rosi kommt! Weg da!', true);
  if (kitchen && t.stations.some((s) => s.fire)) return say('Es brennt! Löschen!', true);
  if (kitchen && t.stations.some((s) => s.mad > 0 && s.kind !== 'fuse' && s.kind !== 'door')) return say(t.belt.length ? 'Das Band spinnt! Zum roten Motor!' : 'Der Spieß dreht durch! Festhalten!', true);
  if (t.bend && t.bend.t < 4.9) return say(t.own.has('matten') ? 'Kurve! Die Matten halten alles.' : kitchen ? 'Kurve! Nimm mit, was herumliegt!' : 'Kurve! Gegenhalten!', true);
  if (t.rumble !== null && !kitchen) return say('Lawine! Weg vom Eingang!', true);
  if (t.tickle !== null && kitchen) return say('Der Drache muss niesen! Raus aus den roten Kreisen!', true);
  if (t.door().mad > 0 && !kitchen && !p.item && !p.lead) return say('Der Eingang ist zu! An der Tür schaufeln!', true);
  if (t.hearth && kitchen && !p.item && t.ember < EMBER.low) return say(t.hearth.kind === 'dragon' ? 'Der Drache hat Hunger! Bring ihm irgendetwas.' : 'Der Ofen geht aus! Holz nachlegen!', true);
  if (p.lead) {
    const n = p.lead.guests.length;
    const s = t.tableFor(p.lead);
    const club = p.lead.kind === 'rot' ? 'Rot' : p.lead.kind === 'blau' ? 'Blau' : null;
    if (s && club) return say(`${n === 1 ? 'Ein Fan' : `${n} Fans`} in ${club}${n > 2 ? ', großer Tisch' : ''}. Nicht neben ${club === 'Rot' ? 'Blau' : 'Rot'} setzen!`);
    if (!s) return say(n > 2 ? `Für ${n} ist kein großer Tisch frei. Schnell abräumen!` : 'Kein Tisch ist frei. Schnell abräumen!');
    if (n > 2) return say(`${n} Personen: Die brauchen einen großen Tisch.`);
    return say(s.seats === 4 ? 'Nur noch große Tische frei. Hoffentlich kommt keine Großfamilie.' : `${n === 1 ? 'Eine Person' : 'Zwei Personen'}: Ein kleiner Tisch reicht.`);
  }
  const i = p.item;
  if (t.brawl && !kitchen) {
    if (t.brawl.t >= 0) return say(i ? 'Schlägerei! Erst die Hände frei machen.' : t.has(p, 'till') ? 'Schlägerei! Grün halten: schlichten. Gelb drücken: zuschlagen!' : 'Schlägerei! Dicht heran und den grünen Knopf halten.', t.brawl.t < 2);
    if (!i) return say(`Platz ${t.brawl.sides[0].table?.no} sucht Streit! Schnell beruhigen!`, true);
  }
  const k = t.klaus;
  if (k && !k.out && !kitchen && !i && Math.hypot(k.x - p.x, k.z - p.z) < 3.5) return say(k.held ? 'Schön weiterreden, Kalle kommt gleich.' : 'Klaus! Nah heran und den grünen Knopf halten.', k.t < 2);
  if (t.clerk?.check && !CHECKS[t.clerk.check].ok(t)) return say(`Kontrolle! ${inBar(t.place.id, CHECKS[t.clerk.check].says)}.`);
  if (!i) return say('');
  if (i.k === 'dreck') return say('Ab in die Klappe an der Wand.');
  if (isPlate(i)) {
    if (!i.on.length) return say(t.bar ? 'Was kommt hinein?' : 'Was kommt drauf?');
    const no = plateFor(t, i.on);
    if (no && t.bar) return say(`Fertig! Über die Theke zu Platz ${no}.`);
    if (no) return say(kitchen ? t.belt.length ? 'Fertig! Ab aufs Band.' : 'Fertig! Ab in die Durchreiche.' : `Das ist für Tisch ${no}.`);
    if (!kitchen) return say('Das hat so niemand bestellt.');
    const miss = lacks(t, i.on);
    return say(miss ? `Da fehlt noch: ${names(miss)}.` : 'Das hat so niemand bestellt.');
  }
  const s = state(i);
  const f = FOOD[i.k as Food];
  if (i.k === 'holz') return say(t.ember < 0.9 ? 'Ab in den Ofen damit.' : 'Der Ofen ist noch voll. Leg es so lange ab.');
  if (s === 'black' && t.hearth?.kind === 'dragon') return say('Verbrannt? Der Drache liebt das.');
  if (s === 'black') return say('In den Müll damit. Niemand hat etwas gesehen.');
  if (s === 'raw') return say(FOOD[i.k as Food].toss ? 'Erst aufs Brett, dann zweimal hochwerfen.' : `Erst aufs Brett: ${f.cut!.toLowerCase()}.`);
  if (i.k === 'teig' && s === 'cut') {
    const miss = lacks(t, ['teig', ...i.on]);
    return say(miss?.length ? `Da fehlt noch: ${names(miss)}.` : miss ? 'Belegt! Ab in den Ofen.' : 'So eine Pizza hat niemand bestellt.');
  }
  if (s === 'cut') return say(`Jetzt heiß machen: ${HEAT[f.heat!].name}.`);
  if (t.bar) return say('Fertig. Ab ins Glas damit.');
  return say(i.k === 'teig' || !t.tickets.some((k) => k.parts.includes('teig')) ? 'Fertig. Auf einen Teller damit.' : 'Fertig. Auf den Teig oder auf einen Teller.');
}
export const hands = (t: Shift, p: Player) => t.carries(p) ? 'Geburtstagstorte' : p.item && nameOf(p.item);

/** These words as they stand there, a capital at the beginning of a sentence or not. */
const marksIn = (text: string, words: string[]) => words.flatMap((w) => {
  const at = text.toLowerCase().indexOf(w.toLowerCase());
  return at < 0 ? [] : [text.slice(at, at + w.length)];
});
const tight = (x: { drunk?: number }) => (drunkOf(x) ? `, ${DRUNK[drunkOf(x)]}` : '');
export function form(t: Shift, p: Player): Form | null {
  const m = p.mode;
  if (!m) return null;
  const g = m.group;
  const kind = GUESTS[g.kind];
  if (m.k === 'cash') return { k: 'cash', key: `c${g.id}`, who: kind.name + tight(g.guests[0]!), text: g.log.short ? 'Da fehlt doch was!' : slur(PAYS[g.kind][g.id % PAYS[g.kind].length]!, drunkOf(g.guests[0]!)), due: g.bill, given: g.given };
  if (m.k === 'check') {
    const [y, of] = [g.guests[g.seen]!, g.guests.length - g.seen];
    const { title, name, photo, born, until, face, says, child } = y.pass!;
    return { k: 'check', key: `k${g.id}/${g.seen}/${g.guests.length}`, who: of > 1 ? `${kind.name}, noch ${of}` : kind.name, text: says, card: { title, name, photo, born: written(born), until: until && written(until) }, face, rule: rule(child, t.today), today: written(t.today) };
  }
  const x = g.guests[m.guest]!;
  const { dish, level, wish } = x.order;
  const text = `${kind.hello[x.look % kind.hello.length]} ${x.text}`;
  const marks = marksIn(text, [t.menu.dishes[dish]!.name, ...(level ? [LEVELS.find((l) => l.id === level)!.name] : []), ...(wish ? [WISHES[wish].name] : [])]);
  return { k: 'order', key: `o${g.id}/${m.guest}/${t.ticketOf(g, m.guest) ? 1 : 0}`, place: t.place.id, table: g.table?.no ?? 0, who: (g.guests.length > 1 ? `${kind.name} ${m.guest + 1} von ${g.guests.length}` : kind.name) + tight(x), text: slur(text, drunkOf(x), marks), marks };
}
/** For the big screen: what is right is never shown there, only what was typed in. */
export const rail = (t: Shift) => t.tickets.map((k) => ({ id: k.id, table: k.table, dish: t.menu.dishes[k.order.dish]!.name, parts: k.parts, add: k.order.wish ? partsOf(t.menu, k.order).find((p) => p === (WISHES[k.order.wish!] as { add?: Part }).add) ?? null : null, wish: k.order.wish && WISHES[k.order.wish].name, late: k.t > 75 ? 2 : k.t > 45 ? 1 : 0, fresh: k.fresh !== undefined && t.time - k.fresh < 6 }));
