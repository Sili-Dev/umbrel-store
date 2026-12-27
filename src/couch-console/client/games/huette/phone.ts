import '../wrestle/wrestle.css';
import './huette.css';
import { h } from '../../lib/dom.ts';
import { joystick, pad } from '../../lib/stick.ts';
import { botsRow } from '../bots.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { CHARS } from '../wrestle/chars.ts';
import { portrait } from '../wrestle/faces.ts';
import { BAR_JOBS, inBar, seatWord } from './bar.ts';
import { FACE, icon, mugshot, signIcon } from './icons.ts';
import { SHOP } from './career.ts';
import { euro, FOOD, isSteak, LEVELS, menuOf, WISHES, type Level, type WishId } from './menu.ts';
import { NIGHT_IDS, NIGHTS, type Tonight } from './nights.ts';
import { PLACES } from './places.ts';
import { JOB, SPLITS, type Job } from './sim.ts';
import { cookbook, recipe, type Recipe } from './recipes.ts';
import type { Form, HuetteView, News } from './view.ts';

type Play = Extract<HuetteView, { phase: 'play' }>;
type Shop = Extract<HuetteView, { phase: 'shop' }>;
type Lobby = Extract<HuetteView, { phase: 'lobby' }>;
const COINS = [2000, 1000, 500, 200, 100, 50];
const HOW: Record<Exclude<Job, 'all'>, [string, string][]> = {
  kitchen: [['Zutaten', 'Aus der Kiste nehmen, auf ein Brett legen, dann den grünen Knopf halten.'], ['Kochen', 'Was heiß werden muss, auf den Herd. Aber nicht vergessen, sonst brennt es!'], ['Anrichten', 'Teller nehmen, alles draufpacken und in die gelbe Durchreiche stellen.'], ['Spülen', 'An der Spüle den grünen Knopf halten. Ohne Teller kein Essen.']],
  front: [['Hinsetzen', 'Gäste an der Tür abholen und an einen sauberen Tisch führen. Ab drei Personen muss es ein großer sein.'], ['Bestellung', 'Nur du hörst, was der Gast will. Tipp es genau so ein, die Küche glaubt dir alles.'], ['Servieren', 'Teller aus der Durchreiche zum richtigen Tisch bringen. Dreckige in die Klappe an der Wand.'], ['Kassieren', 'Wechselgeld ausrechnen. Und wer wütend ist, wird beruhigt.']],
  prep: [['Zutaten', 'Vor einer Kiste nehmen, auf ein Brett legen, dann den grünen Knopf halten.'], ['Teig', 'Hochwerfen und im richtigen Moment fangen, zweimal. Sonst klebt er an der Decke.'], ['Spülen', 'An der Spüle den grünen Knopf halten. Ohne Teller kein Essen.']],
  cook: [['Bestellungen', 'Stehen auf deinem Handy und oben am Fernseher.'], ['Anrichten', 'Teller nehmen und alles draufpacken. Dann in die gelbe Durchreiche.'], ['Feuer', 'Was zu lange brät, brennt. Löschen: grünen Knopf halten.']],
  service: [['Bestellung', 'Nur du hörst, was der Gast will. Tipp es genau so ein, die Küche glaubt dir alles.'], ['Servieren', 'Teller aus der Durchreiche holen und zum richtigen Tisch bringen.'], ['Abräumen', 'Dreckige Teller in die Klappe an der Wand werfen.']],
  till: [['Hinsetzen', 'Gäste an der Tür abholen und an einen sauberen Tisch führen. Ab drei Personen muss es ein großer sein.'], ['Kassieren', 'Wechselgeld ausrechnen. Wer zu wenig gibt, bekommt Ärger.'], ['Beruhigen', 'Bei wütenden Gästen den grünen Knopf halten.']],
};
const SIGNS: Record<Exclude<Job, 'all'>, () => SVGElement> = { kitchen: () => signIcon('fire'), front: () => signIcon('order'), prep: () => icon('zwiebel'), cook: () => signIcon('fire'), service: () => signIcon('order'), till: () => signIcon('pay') };

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let playing = false;
  let paint: ((v: Play, leader: boolean) => void) | null = null;

  function push(force = false) {
    const s = JSON.stringify(stick);
    if (s === sent && !force) return;
    sent = s;
    ctx.send({ t: 'stick', ...stick });
  }
  // At most 40 times a second; and now and then anyway, should one get lost.
  const fast = setInterval(() => playing && push(), 25);
  const slow = setInterval(() => playing && push(true), 500);
  let lift = () => {};
  const release = () => {
    Object.assign(stick, { x: 0, z: 0 });
    lift();
    if (playing) push();
  };
  window.addEventListener('blur', release);
  const key = (b: string) => () => ctx.send({ t: 'key', b });

  const card = (r: Recipe, note: string, cls = '') => h(`section.recipe${cls}` as 'section', null, h('h2', null, r.dish),
    h('ol', null, r.steps.map((s) => h('li', null, icon(s.part), h('b', null, s.name), h('span', null, s.how)))), h('p', null, r.last), note ? h('small', null, note) : null);
  type Ticket = Extract<News, { k: 'cook' }>['list'][number];
  /** All recipes; the order that was tapped comes first, with everything the guest wants. */
  function book(v: Play, ticket: Ticket | null, close: () => void) {
    return h('div.form.book', null,
      h('div.pages', null, ticket ? card(recipe(`${seatWord(v.place)} ${ticket.table}: ${ticket.dish}${ticket.wish ? ` ${ticket.wish}` : ''}`, ticket.parts, v.place), '', '.now') : null,
      cookbook(v.place).filter((r) => r.dish !== ticket?.dish).map((r) => card(r, r.note))),
      h('div.send', null, h('button.slab.go', { onclick: close }, 'Zurück an die Arbeit')));
  }

  function line(n: News, place: Play['place'], tap: (x: Ticket) => void) {
    const seat = seatWord(place);
    if (n.k === 'buy') return h('div.news.buy', null, n.list.length ? [h('b', null, 'Gebraucht'), ...n.list.map((x) => h('span', null, icon(x.food), x.n > 1 ? `${x.n}× ${FOOD[x.food].name}` : FOOD[x.food].name))] : h('b', null, inBar(place, 'Alles da. Teller spülen?')));
    if (n.k === 'cook') return h('div.news.cook', null, n.list.length ? n.list.map((x) => h('button', { class: x.late ? 'hot' : '', 'aria-label': `Rezept für ${seat} ${x.table}`, onclick: () => tap(x) }, h('b', null, `${seat} ${x.table}`), h('em', null, x.parts.map((p) => icon(p))), x.wish ? h('small', null, x.wish) : null)) : h('b', null, 'Noch keine Bestellung.'));
    return h('div.news.floor', null, n.list.length ? n.list.map((x) => h('span', { class: x.hot ? 'hot' : '' }, x.table ? h('b', null, `${seat} ${x.table}`) : null, x.what)) : h('b', null, 'Gerade ist alles gut.'));
  }

  function order(f: Extract<Form, { k: 'order' }>) {
    const menu = menuOf(f.place);
    let [dish, wish, level]: [number | null, WishId | null, Level | null] = [null, null, null];
    const go = h('button.slab.go', { onclick: () => ctx.send({ t: 'order', dish, wish, level }) }, f.place === 'bar' ? 'Mixen wir!' : 'An die Küche');
    const box = h('div.options');
    const pick = (label: string, on: boolean, tap: () => void) => h('button', { 'aria-pressed': String(on), onclick: () => (tap(), draw()) }, label);
    const row = (name: string, list: HTMLElement[]) => h('div.opts', { role: 'group', 'aria-label': name }, list);
    function draw() {
      const d = dish === null ? null : menu.dishes[dish]!;
      box.replaceChildren(
        row(f.place === 'bar' ? 'Getränk' : 'Gericht', menu.dishes.map((x, i) => pick(x.name, dish === i, () => ([dish, wish, level] = [i, null, isSteak(x) ? level : null])))),
        ...(d && isSteak(d) ? [row('Garstufe', LEVELS.map((l) => pick(l.name, level === l.id, () => (level = l.id))))] : []),
        ...(d ? [row('Extrawunsch', [pick('ganz normal', wish === null, () => (wish = null)), ...d.wishes.map((w) => pick(WISHES[w].name, wish === w, () => (wish = w)))])] : []),
      );
      go.disabled = !d || (isSteak(d) && !level);
    }
    draw();
    return h('div.form.order', null, h('section', null, h('small', null, `${seatWord(f.place)} ${f.table} · ${f.who}`), h('q', null, f.text)), box, h('div.send', null, h('button.slab', { onclick: () => ctx.send({ t: 'cancel' }) }, 'Weg hier'), go));
  }
  function cash(f: Extract<Form, { k: 'cash' }>) {
    let sum = 0;
    const total = h('output', null, euro(0));
    const add = (c: number) => {
      sum = c ? Math.min(20_000, sum + c) : 0;
      total.textContent = euro(sum);
    };
    return h('div.form.cash', null,
      h('section', null, h('small', null, f.who), h('q', null, f.text), h('dl', null, h('dt', null, 'Rechnung'), h('dd', null, euro(f.due)), h('dt', null, 'Gibt dir'), h('dd', null, euro(f.given)), h('dt', null, 'Zurück'), h('dd', null, total))),
      h('div.coins', { role: 'group', 'aria-label': 'Wechselgeld' }, COINS.map((c) => h(`button.${c >= 500 ? 'bill' : 'coin'}` as 'button', { onclick: () => add(c) }, c >= 100 ? `${c / 100} €` : `${c} ct`))),
      h('div.send', null, h('button.slab', { onclick: () => add(0) }, 'Noch mal'), h('button.slab', { onclick: () => ctx.send({ t: 'cancel' }) }, 'Weg hier'), h('button.slab.go', { onclick: () => ctx.send({ t: 'change', c: sum }) }, 'Geben')));
  }

  /** The card on one side, whoever holds it on the other; the rest is up to the eye. */
  function check(f: Extract<Form, { k: 'check' }>) {
    const say = (ok: boolean) => () => ctx.send({ t: 'check', ok });
    return h('div.form.check', null,
      h('section', null, h('small', null, `Tür · ${f.who}`), h('q', null, f.text)),
      h('div.papers', null,
        h('figure.id', null, h('figcaption', null, f.card.title), mugshot(f.card.photo), h('dl', null, h('dt', null, 'Name'), h('dd', null, f.card.name), h('dt', null, 'Geboren'), h('dd', null, f.card.born), h('dt', null, 'Gültig bis'), h('dd', null, f.card.until ?? 'für immer'))),
        h('figure.there', null, h('figcaption', null, 'Steht vor dir'), mugshot(f.face))),
      h('p.rule', null, h('b', null, `Heute ist der ${f.today}.`), h('br'), f.rule),
      h('div.send', null, h('button.slab.out', { onclick: say(false) }, 'Raus!'), h('button.slab.in', { onclick: say(true) }, 'Rein!')),
      h('button.away', { onclick: () => ctx.send({ t: 'cancel' }) }, 'Weg hier'));
  }

  function controls(v: Play) {
    const left = joystick('Laufen', () => push());
    stick = left.at;
    const main = pad('do', v.offer.main, key('main'));
    const second = pad('hop', v.offer.second, key('second'), key('secondUp'));
    lift = () => {
      main.up();
      second.up();
    };
    const text = h('p.hint', { 'aria-live': 'polite' });
    const role = h('p.job');
    const list = h('div.feed');
    // Practising: one thing to do, and how much is done.
    const task = h('section.lesson', { hidden: true, 'aria-live': 'polite' });
    let sure = false;
    const stop = h('button.recipes', { onclick: () => {
      if (sure) return ctx.send({ t: 'stop' });
      sure = true;
      stop.textContent = 'Wirklich beenden?';
      setTimeout(() => {
        sure = false;
        stop.textContent = 'Übung beenden';
      }, 4000);
    } }, 'Übung beenden');
    // Reading a recipe: not a matter for the big screen, so only this phone knows about it.
    let reading = false;
    let latest = v;
    function read(ticket: Ticket | null) {
      if (latest.form) return;
      release();
      reading = true;
      gloves.hidden = true;
      sheet.hidden = false;
      sheet.replaceChildren(book(latest, ticket, shut));
    }
    function shut() {
      reading = false;
      gloves.hidden = false;
      sheet.hidden = true;
      sheet.replaceChildren();
    }
    const recipes = h('button.recipes', { onclick: () => (reading ? shut() : read(null)) }, 'Rezepte');
    const gloves = h('div.gloves.helm', null, left.el, h('div.keys', null, second.el, main.el), text);
    const sheet = h('div.slip', { hidden: true });
    ctx.root.replaceChildren(h('div.shift', null, h('div.head', null, h('div.who', null, role, recipes, stop), task, list), gloves, sheet));
    let [was, had, open, told] = ['', '', '', ''];
    return (v: Play, leader: boolean) => {
      latest = v;
      stop.hidden = !v.lesson || !leader;
      task.hidden = !v.lesson;
      const l = v.lesson;
      const next = JSON.stringify(l);
      if (l && next !== told) {
        const more = told && (JSON.parse(told) as typeof l).done < l.done;
        told = next;
        task.classList.toggle('wait', l.wait);
        task.replaceChildren(h('h2', null, l.name), h('p', null, l.how), h('span', { role: 'img', 'aria-label': `${l.done} von ${l.of} geschafft` }, Array.from({ length: l.of }, (_, i) => h('i', { class: i < l.done ? 'on' : '' }))));
        if (more) navigator.vibrate?.(60);
      }
      recipes.hidden = !v.news.some((n) => n.k !== 'floor');
      main.set(v.offer.main);
      second.set(v.offer.second);
      main.el.classList.toggle('idle', v.offer.main === '–');
      second.el.classList.toggle('work', v.offer.second !== 'Flitzen');
      const job = v.job + (v.hands ? ` · ${v.hands}` : '');
      if (role.textContent !== job) role.textContent = job;
      const now = JSON.stringify(v.news);
      if (now !== had) {
        had = now;
        list.replaceChildren(...v.news.map((n) => line(n, v.place, read)));
      }
      if (text.textContent !== v.hint) text.textContent = v.hint;
      text.classList.toggle('loud', v.loud);
      if (v.loud && v.hint !== was) navigator.vibrate?.(60);
      was = v.loud ? v.hint : '';
      // A form takes the place of stick and buttons; what the thumb was doing ends there.
      const f = v.form;
      const k = f ? `${f.key}${f.text}` : '';
      if (k === open) return;
      if (f && !open) release();
      open = k;
      reading = false;
      gloves.hidden = !!f;
      sheet.hidden = !f;
      sheet.replaceChildren(...(f ? [f.k === 'order' ? order(f) : f.k === 'check' ? check(f) : cash(f)] : []));
    };
  }

  /** What the crew has: rank, stars, money, and what was bought with it. */
  function purse(c: NonNullable<Lobby['career']>, leader: boolean) {
    // Two taps, or months of work are gone by accident.
    let sure = false;
    const anew = h('button.anew', { onclick: () => {
      if (sure) return ctx.send({ t: 'anew' });
      sure = true;
      anew.textContent = 'Wirklich alles löschen? Noch mal tippen';
    } }, 'Karriere neu anfangen');
    return h('section.purse', null, h('h2', null, c.rank),
      h('p', null, h('span', null, signIcon('star'), `${c.stars} ${c.stars === 1 ? 'Stern' : 'Sterne'}`), h('span', null, signIcon('pay'), euro(c.money)), h('span', null, `${c.nights} ${c.nights === 1 ? 'Abend' : 'Abende'}`)),
      h('p', null, c.need ? `Noch ${c.need.stars} ${c.need.stars === 1 ? 'Stern' : 'Sterne'} bis: ${c.need.place}` : 'Alle Lokale sind offen. Holt euch überall drei Sterne!'),
      c.own.length ? h('ul', null, c.own.map((p) => h('li', null, h('b', null, SHOP[p].name), ` ${SHOP[p].does}`))) : null,
      leader && c.more ? h('button.slab', { onclick: () => ctx.send({ t: 'shop' }) }, 'Einkaufen gehen') : null,
      leader && c.nights ? anew : null);
  }
  function shop(v: Shop, leader: boolean) {
    const at = ctx.root.querySelector('.wares')?.scrollTop ?? 0;
    const ware = (id: Shop['mine'] & string, name: string, does: string, price: string, n: number, can: boolean) => h('button', { 'aria-pressed': String(v.mine === id), disabled: !can || !!v.bought, onclick: () => ctx.send({ t: 'vote', i: id }) },
      h('b', null, name), h('span', null, does), h('strong', null, price), n ? h('em', null, `${n} ${n === 1 ? 'Stimme' : 'Stimmen'}`) : null);
    const list = h('div.wares', { role: 'group', 'aria-label': 'Abstimmung' }, v.offers.map((o) => ware(o.id, SHOP[o.id].name, SHOP[o.id].does, o.can ? euro(SHOP[o.id].price) : `${euro(SHOP[o.id].price)}, zu teuer`, o.votes, o.can)), ware('sparen', 'Sparen', 'Nichts mehr kaufen, weiter geht’s', '', v.save, true));
    ctx.root.replaceChildren(h('div.market', null, h('h1', null, v.bought ? `Gekauft: ${v.bought}!` : 'Was kaufen wir?'), h('p', null, `${euro(v.money)} in der Teamkasse. Die Mehrheit entscheidet, bei Gleichstand das Los.`), list),
      h('div.ready', null, leader && v.mine && v.open ? h('button.slab.go', { onclick: () => ctx.send({ t: 'count' }) }, 'Abstimmung beenden') : h('p', null, v.bought ? 'Wird gerade eingebaut …' : !v.mine ? 'Tippe an, was du willst.' : v.open ? `Es ${v.open === 1 ? 'fehlt noch einer' : `fehlen noch ${v.open}`}.` : 'Alle haben gewählt.')));
    list.scrollTop = at;
  }

  function lobby(v: Lobby, leader: boolean) {
    const at = ctx.root.querySelector('.closet')?.scrollTop ?? 0;
    const c = CHARS[v.char]!;
    const here = PLACES[v.place]!.id;
    const jobs = here === 'bar' ? BAR_JOBS : JOB;
    const page = h('div.closet', null,
      h('section.me', null, portrait(ctx.me.color, v.char, '.large'), h('div', null, h('h1', null, c.name), h('p', null, h('b', null, `${jobs[v.job].name}. `), jobs[v.job].about))),
      h('div.crew', { role: 'group', 'aria-label': 'Tier' }, CHARS.map((x, i) => h('button', { 'aria-pressed': String(i === v.char), 'aria-label': x.name, onclick: () => ctx.send({ t: 'char', i }) }, portrait(ctx.me.color, i)))),
      // Where everybody does everything there is nothing to choose.
      ...(v.split === 1 ? [] : [h('h2', null, 'Dein Job'),
      h('div.jobs', { role: 'group', 'aria-label': 'Job' }, (SPLITS[v.split] as Exclude<Job, 'all'>[]).map((j) => h('button', { 'aria-pressed': String(j === v.job), onclick: () => ctx.send({ t: 'job', j }) }, here !== 'bar' ? SIGNS[j]() : j === 'till' || j === 'front' ? signIcon('pass') : j === 'service' ? signIcon('glas') : icon(j === 'prep' ? 'zitrone' : 'shake'), h('b', null, jobs[j].name), h('small', null, [...(j === v.job ? ['du'] : []), ...(v.crew[j] ?? [])].join(', ') || 'noch frei'))))]),
      ...(leader ? [h('h2', null, 'Spielart'), h('div.many.modes', { role: 'group', 'aria-label': 'Spielart' }, ([['single', 'Eine Schicht'], ['career', 'Karriere'], ['practice', 'Übungsabend']] as const).map(([n, name]) => h('button', { 'aria-pressed': String(n === (v.practice ? 'practice' : v.career ? 'career' : 'single')), onclick: () => ctx.send({ t: 'mode', n }) }, name))),
        h('p.note', null, v.practice ? 'Zum Lernen, allein oder mit allen zusammen: Jedes Handy sagt Schritt für Schritt, was zu tun ist. Ohne Uhr und ohne Pannen.' : v.career ? 'Sterne sammeln, neue Lokale eröffnen und mit dem verdienten Geld einkaufen. Der Stand bleibt auf dem Fernseher gespeichert.' : 'Ein Abend in einem Lokal eurer Wahl. In der Karriere verdient ihr euch die Lokale nacheinander.')] : []),
      ...(v.career ? [purse(v.career, leader)] : []),
      ...(leader ? [h('h2', null, 'Aufteilung'), h('div.many.modes', { role: 'group', 'aria-label': 'Aufteilung' }, ([1, 2, 4] as const).map((n) => h('button', { 'aria-pressed': String(n === v.split), onclick: () => ctx.send({ t: 'split', n }) }, n === 1 ? 'Alle machen alles' : `${n} Rollen`))),
        h('p.note', null, v.split === 1 ? 'Keine festen Rollen. Jeder darf überall hin und macht, was gerade anfällt.' : here === 'bar' ? (v.split === 2 ? 'Theke und Tür. Jeder macht auf seiner Seite alles.' : 'Vorbereitung, Mixen, Gläser und Tür. Jeder hat eine feste Aufgabe.') : v.split === 2 ? 'Küche und Service. Jeder macht auf seiner Seite alles.' : 'Vorbereitung, Herd, Service und Kasse. Jeder hat eine feste Aufgabe.'), ...(v.practice ? [] : [h('h2', null, 'Lokal'), h('div.maps.places', { role: 'group', 'aria-label': 'Lokal' }, PLACES.map((p, i) => h('button', { 'aria-pressed': String(i === v.place), disabled: !!v.career && !v.career.open[i], onclick: () => ctx.send({ t: 'place', i }) }, h(`div.sign.${p.id}` as 'div', null, icon(FACE[p.id])), h('b', null, p.name))))]),
        ...(v.career || v.practice ? [] : [h('h2', null, 'Was ist heute los?'), h('div.many.modes', { role: 'group', 'aria-label': 'Was ist heute los?' }, ([[null, 'Normaler Abend'], ['zufall', 'Überraschung'], ...NIGHT_IDS.map((n) => [n, NIGHTS[n].name])] as [Tonight, string][]).map(([n, name]) => h('button', { 'aria-pressed': String(n === v.tonight), onclick: () => ctx.send({ t: 'night', n }) }, name)))]), ...botsRow(v.bots, ctx.send)] : []),
      ...(v.practice ? [] : [h('h2', null, 'Auftrag für heute'), h('p.note', null, v.goal)]),
      ...(v.night ? [h(`section.tonight.${v.night}` as 'section', null, h('h2', null, `Heute: ${NIGHTS[v.night].name}`), h('p', null, NIGHTS[v.night].about), h('ul.combos', null, NIGHTS[v.night].tip.map(([k, what]) => h('li', null, h('span', null, h('kbd', null, inBar(here, k))), h('small', null, inBar(here, what))))))] : []),
      ...(PLACES[v.place]!.tip ? [h('h2', null, `Besonders hier: ${PLACES[v.place]!.name}`), h('ul.combos', null, PLACES[v.place]!.tip!.map(([k, what]) => h('li', null, h('span', null, h('kbd', null, k)), h('small', null, what))))] : []),
      h('h2', null, `So geht’s: ${jobs[v.job].name}`),
      h('ul.combos', null, (here === 'bar' ? BAR_JOBS[v.job].how : v.job === 'all' ? [...HOW.kitchen, ...HOW.front] : HOW[v.job]).map(([k, what]) => h('li', null, h('span', null, h('kbd', null, k)), h('small', null, what)))),
      ...(JOB[v.job].roles.some((r) => r === 'prep' || r === 'cook') ? [h('h2', null, `Rezepte: ${PLACES[v.place]!.name}`), h('div.pages', null, cookbook(PLACES[v.place]!.id).map((r) => card(r, r.note)))] : []),
    );
    ctx.root.replaceChildren(page, h('div.ready', null, leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, v.practice ? 'Übung starten' : 'Laden auf!') : h('p', null, v.practice ? 'Gleich beginnt die Übung.' : 'Gleich macht der Laden auf.')));
    page.scrollTop = at;
  }

  return {
    update(raw, leader) {
      const v = raw as HuetteView | null;
      if (!v) return;
      const now = v.phase === 'play' ? 'play' : JSON.stringify([v, leader]);
      if (now !== shown) {
        shown = now;
        if (playing && v.phase !== 'play') stick = { x: 0, z: 0 };
        playing = v.phase === 'play';
        paint = v.phase === 'play' ? controls(v) : null;
        if (playing) push(true);
        else lift = () => {};
        if (v.phase === 'lobby') lobby(v, leader);
        if (v.phase === 'shop') shop(v, leader);
        if (v.phase === 'ready')
          ctx.root.replaceChildren(h('div.page', null, portrait(ctx.me.color, v.char, '.medal'), h('h1', null, 'Ausgelernt!'), h('p.big', null, 'Du weißt jetzt, wie der Laden läuft.'),
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Erste echte Schicht') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'again' }) }, 'Zurück zur Auswahl') : h('p', null, 'Gleich geht es weiter.')));
        if (v.phase === 'results')
          ctx.root.replaceChildren(h('div.page', null, portrait(ctx.me.color, v.char, '.medal'), h('h1', null, v.award?.name ?? 'Feierabend'), h('p.big', null, v.award?.why ?? ''), h('p', null, `${v.stars === 1 ? 'Ein Stern' : v.stars ? `${v.stars} Sterne` : 'Kein Stern'} und ${euro(v.money)} in der Kasse.`),
            v.goal ? h('p', null, `Auftrag: ${v.goal.text}. ${v.goal.won ? 'Geschafft!' : 'Diesmal nicht.'}`) : null,
            v.career?.opened ? h('p.opened', null, `Neu eröffnet: ${v.career.opened}!`) : null,
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: v.career?.shop ? 'shop' : 'again' }) }, v.career?.shop ? 'Einkaufen gehen' : v.career ? 'Weiter' : 'Noch eine Schicht') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.')));
      }
      if (v.phase === 'play') paint?.(v, leader);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
