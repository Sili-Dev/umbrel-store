import './foto.css';
import { h, pawn } from '../../lib/dom.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { LEAST, MOST, ROUNDS, type FotoView, type Kind } from './logic.ts';
import { erase, kindOf, Refused, upload } from './upload.ts';

type Pick = Extract<FotoView, { phase: 'pick' }>;
/** A file chosen on this phone. Without `id` it is still on its way. */
interface Mine { thumb: string | null; kind: Kind; id?: string; error?: string; part: number; stop: AbortController }

const list = (names: string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`);

export default function create(ctx: PhoneCtx): PhoneGame {
  let key = '';
  let view: FotoView | null = null;
  let leads = false;
  let mine: Mine[] = [];
  let note = '';
  let line = Promise.resolve();
  let gone = false;
  /** Small pictures stay the same when the page is drawn again, or they would flicker. */
  const thumbs = new Map<string, HTMLElement>();
  const bars = new Map<Mine, HTMLElement>();

  // Stays in the page: everything else may be drawn anew while the gallery is open.
  const field = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, hidden: true, 'aria-label': 'Fotos und Videos' });
  field.onchange = () => {
    add([...(field.files ?? [])]);
    field.value = '';
  };
  document.body.append(field);

  const free = (v: Pick) => MOST - v.items.filter((i) => i.state !== 'bad').length - mine.filter((m) => !m.error && !v.items.some((i) => i.id === m.id)).length;
  function add(files: File[]) {
    if (view?.phase !== 'pick') return;
    const room = Math.max(0, free(view));
    note = files.length > room ? (room ? `Nur die ersten ${room} hatten noch Platz.` : 'Du hast schon genug ausgesucht.') : '';
    for (const file of files.slice(0, room)) {
      const m: Mine = { thumb: null, kind: kindOf(file), part: 0, stop: new AbortController() };
      mine.push(m);
      // One after another, so that a few are done soon.
      line = line.then(() => send(m, file));
    }
    pick();
  }
  async function send(m: Mine, file: File) {
    if (gone || !mine.includes(m)) return;
    try {
      const id = await upload(file, (url) => {
        m.thumb = url;
        pick();
      }, (part) => {
        m.part = part;
        bars.get(m)?.style.setProperty('--part', String(part));
      }, m.stop.signal);
      if (gone || !mine.includes(m)) return erase(id);
      m.id = id;
      ctx.send({ t: 'add', id, kind: m.kind });
    } catch (e) {
      if (gone || !mine.includes(m)) return;
      m.error = e instanceof Refused ? e.message : 'Hat nicht geklappt';
      pick();
    }
  }
  function drop(id: string | undefined, m?: Mine) {
    note = '';
    if (m) {
      m.stop.abort();
      mine = mine.filter((x) => x !== m);
      if (m.thumb) thumbs.delete(m.thumb);
    }
    if (id) {
      ctx.send({ t: 'remove', id });
      erase(id);
    }
    pick();
  }
  function thumb(url: string | null, kind: Kind) {
    if (!url) return h('b.fr-none', null, kind === 'video' ? 'Video' : '…');
    let el = thumbs.get(url);
    if (!el) thumbs.set(url, (el = h('img', { src: url, alt: '', loading: 'lazy' })));
    return el;
  }

  function pick() {
    if (gone || view?.phase !== 'pick') return;
    const v = view;
    bars.clear();
    if (v.ready) {
      const others = v.waiting;
      return ctx.root.replaceChildren(h('div.page', null,
        h('h1', null, 'Du bist bereit!'),
        h('p', null, others.length ? `Es fehlt noch: ${list(others)}.` : 'Zu zweit geht es nicht. Es muss noch jemand dazukommen.'),
        v.force && others.length && h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, `Ohne ${list(others)} starten`),
        h('button.slab', { onclick: () => ctx.send({ t: 'ready', on: false }) }, 'Doch noch ändern')));
    }
    const cross = (run: () => void) => h('button.fr-x', { onclick: run, 'aria-label': 'Entfernen' }, '×');
    const tiles = v.items.map((i) => {
      const m = mine.find((x) => x.id === i.id);
      return h(`div.fr-tile${i.state === 'bad' ? '.bad' : ''}` as 'div', { 'data-state': i.state }, thumb(m?.thumb ?? (i.kind === 'photo' ? `/media/${i.id}` : null), i.kind),
        i.kind === 'video' && h('i.fr-play'),
        i.state === 'bad' ? h('span', null, 'Der große Bildschirm kann das nicht zeigen') : i.state === 'new' && h('span.fr-busy', null, 'Wird geprüft'),
        cross(() => drop(i.id, m)));
    });
    for (const m of mine) {
      if (v.items.some((i) => i.id === m.id)) continue;
      const bar = h('i.fr-bar', { style: { '--part': String(m.part) } });
      bars.set(m, bar);
      tiles.push(h(`div.fr-tile${m.error ? '.bad' : ''}` as 'div', null, thumb(m.thumb, m.kind), m.error ? h('span', null, m.error) : bar, cross(() => drop(m.id, m))));
    }
    const room = Math.max(0, free(v));
    const have = v.items.filter((i) => i.state === 'ok').length;
    const choose = () => field.click();
    const loading = mine.filter((m) => !m.error && !v.items.some((i) => i.id === m.id)).length;
    const testing = v.items.some((i) => i.state === 'new');
    const go = loading ? `Lädt noch ${loading} …` : testing ? 'Wird geprüft …' : have < LEAST ? `Noch mindestens ${LEAST - have}` : `Fertig mit ${have}`;
    const scroll = ctx.root.querySelector('.fr-choose')?.scrollTop ?? 0;
    const page = h('div.page.fr-choose', null,
      h('h1', null, 'Such deine Bilder aus'),
      leads && h('div.many', { role: 'group', 'aria-label': 'Runden' }, ROUNDS.map((n) => h('button', { 'aria-pressed': String(n === v.rounds), onclick: () => ctx.send({ t: 'rounds', n }) }, `${n} Runden`))),
      h('p', null, `Nimm möglichst viele, bis zu ${MOST}. Was davon drankommt, entscheidet der Zufall. Von Videos sieht man die ersten 15 Sekunden.`),
      h('div.fr-grid', null, room > 0 && h('button.fr-tile.fr-add', { onclick: choose, 'aria-label': 'Bilder hinzufügen' }, '+'), tiles),
      note && h('p.note', { role: 'status' }, note),
      h('button.slab.go', { disabled: loading > 0 || testing || have < LEAST, onclick: () => ctx.send({ t: 'ready', on: true }) }, go));
    ctx.root.replaceChildren(page);
    page.scrollTop = scroll;
  }

  function guess(v: Extract<FotoView, { phase: 'guess' }>) {
    ctx.root.replaceChildren(h('div.page.fr-guess', null,
      h('h1', null, 'Von wem ist das?'),
      // Both as long as each other, so nobody next to you sees from afar whose it is.
      h('p', null, v.mine ? 'Das ist deins! Tippe zum Schein jemanden an.' : 'Schnell sein bringt mehr. Ändern geht noch.'),
      h('div.fr-names', null, v.options.map((o) => h('button', { 'aria-pressed': String(o.id === v.tip), onclick: () => ctx.send({ t: 'tip', at: v.at, on: o.id }) }, pawn(o.color), h('b', null, o.name))))));
  }
  function reveal(v: Extract<FotoView, { phase: 'reveal' }>) {
    const head = v.mine ? (v.fooled ? 'Gut geblufft!' : 'Durchschaut!') : v.right ? 'Richtig!' : v.right === null ? 'Kein Tipp' : 'Daneben!';
    const text = v.mine ? (v.fooled ? `${v.fooled === 1 ? 'Eine Person lag' : `${v.fooled} Personen lagen`} falsch.` : 'Niemand ist darauf hereingefallen.') : `Das ist von ${v.owner.name}.`;
    ctx.root.replaceChildren(h('div.page', null, h('h1', null, head), v.won ? h('p.fr-won', null, `+${v.won}`) : null, h('p', null, text),
      leads && h('button.slab.go', { onclick: () => ctx.send({ t: 'next', at: v.at }) }, v.last ? 'Zur Siegerehrung' : 'Nächstes Bild')));
  }
  function end(v: Extract<FotoView, { phase: 'end' }>) {
    ctx.root.replaceChildren(h('div.page', null, h('h1', null, v.place === 1 ? 'Gewonnen!' : `Platz ${v.place}`), h('p.fr-won', null, `${v.points} Punkte`),
      v.award && h('p', null, `${v.award.name}: ${v.award.why}`),
      h('p', null, 'Deine Bilder werden gelöscht, sobald es zurück ins Menü geht.'),
      leads && h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Nochmal mit diesen Bildern'),
      leads && h('button.slab', { onclick: () => ctx.send({ t: 'done' }) }, 'Zurück zum Menü')));
  }
  /** Stops what is still on its way. The rest keeps its small picture for another game. */
  function halt() {
    for (const m of mine) if (!m.id) m.stop.abort();
    mine = mine.filter((m) => m.id);
  }

  return {
    update(raw, leader) {
      const v = raw as FotoView | null;
      if (!v) return;
      // What the big screen did not get because the connection was down.
      if (v.phase === 'pick') for (const m of mine) if (m.id && !v.items.some((i) => i.id === m.id)) ctx.send({ t: 'add', id: m.id, kind: m.kind });
      const next = JSON.stringify([v, leader]);
      if (next === key) return;
      key = next;
      view = v;
      leads = leader;
      if (v.phase === 'pick') return pick();
      halt();
      if (v.phase === 'guess') guess(v);
      else if (v.phase === 'reveal') reveal(v);
      else if (v.phase === 'end') end(v);
      else ctx.root.replaceChildren(h('div.page', null, h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Schau auf den großen Bildschirm!')));
    },
    destroy() {
      gone = true;
      halt();
      field.remove();
    },
  };
}
