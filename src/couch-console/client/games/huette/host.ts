import '../wrestle/wrestle.css';
import './huette.css';
import { h, pawnHex, PAWNS } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import { cleanBots, computers, howMany, type Bots, type BotsView } from '../bots.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { CHARS } from '../wrestle/chars.ts';
import { portrait } from '../wrestle/faces.ts';
import { Band } from '../wrestle/music.ts';
import { awards, reviews } from './awards.ts';
import { helpers, obey } from './bots.ts';
import { icon, signIcon } from './icons.ts';
import { euro } from './menu.ts';
import { form, hands, hint, news, rail } from './news.ts';
import { Noisemaker, TUNES, type NoiseName } from './noises.ts';
import { PLACES } from './places.ts';
import { Scene } from './scene.ts';
import { cleanStick, DT, JOB, REST, ROLE, SHIFT, Shift, SPLITS, staff, titleOf, type Input, type Job, type Split } from './sim.ts';
import { clock, type Award, type HuetteView } from './view.ts';

const MAX = 8;
/** So many orders fit next to each other at the top; the kitchen has all of them on the phone. */
const RAIL = 14;
const BOTS = ['Gustl', 'Moni', 'Detlef', 'Uschi', 'Ronny', 'Gerda', 'Fritz'];
/** Who comes without a wish gets the first of these that is free. */
const FIRST: Record<Split, Job[]> = { 2: ['kitchen', 'front'], 4: ['cook', 'service', 'prep', 'till'] };
const roomOf = (j: Job) => ROLE[JOB[j].roles[0]!].room;

interface Pad { x: number; z: number; second: boolean; mainTaps: number; secondTaps: number }

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
const jobs = { 2: new Map<number, Job>(), 4: new Map<number, Job>() };
let split: Split = 2;
let bots: Bots = 'auto';
let where = 0;

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: 'lobby' | 'play' | 'closed' | 'results' = 'lobby';
  let shift = new Shift(PLACES[where]!, []);
  let minds = helpers();
  let lineup = '';
  let after = 0;
  let prizes = new Map<number, Award>();
  const pads = new Map<number, Pad>();
  const sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;
  let orders = '';
  let shout = 0;
  const panel = h('div.panel');
  const count = h('div.count', { 'aria-live': 'assertive' });
  const mutehint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  const money = h('b');
  const time = h('b');
  const bons = h('ol.bons');
  const banner = h('p.shout', { 'aria-live': 'polite' });
  ctx.root.append(h('div.huette', null, scene.el, panel), count, mutehint, mute);

  const noises = new Noisemaker();
  const band = new Band(TUNES);
  const play = (name: NoiseName) => sound.desk && noises.play(sound.desk, name);
  function showSound() {
    mutehint.hidden = sound.state !== 'locked';
    mute.hidden = sound.state === 'locked' || sound.state === 'none';
    mute.textContent = sound.state === 'muted' ? 'Ton an' : 'Ton aus';
  }
  const unwatch = sound.watch(showSound);
  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'm' && !e.repeat && sound.desk && !document.querySelector('dialog')) sound.toggle();
  };
  addEventListener('keydown', onKey);
  sound.wake();
  showSound();

  const here = () => ctx.players().filter((p) => p.connected).slice(0, MAX);
  const rarest = <T>(all: readonly T[], used: (T | undefined)[]) => all.reduce((a, b) => (used.filter((u) => u === b).length < used.filter((u) => u === a).length ? b : a));
  function charOf(id: number) {
    let c = chosen.get(id);
    if (c === undefined) chosen.set(id, (c = rarest(CHARS.map((_, i) => i), here().map((p) => chosen.get(p.id)))));
    return c;
  }
  function jobOf(id: number) {
    let j = jobs[split].get(id);
    if (!j) {
      // Whoever chose a job with the other number of jobs stays on that side of the house.
      const was = jobs[split === 2 ? 4 : 2].get(id);
      const list = FIRST[split].filter((x) => !was || roomOf(x) === roomOf(was));
      jobs[split].set(id, (j = rarest(list, here().map((p) => jobs[split].get(p.id)))));
    }
    return j;
  }
  const who = (p: { id: number; name: string; color: number }) => ({ id: p.id, name: p.name, color: p.color, char: charOf(p.id) });

  function botsView(): BotsView {
    const people = here();
    const max = MAX - people.length;
    // As many as there are jobs that nobody wants.
    const auto = SPLITS[split].length - new Set(people.map((p) => jobOf(p.id))).size;
    return { want: bots, n: howMany(bots, { auto, min: 0, max }), min: 0, max, note: 'Auto heißt: Computer übernehmen, was niemand machen will. Ohne Computer bekommt ihr die freien Jobs dazu.' };
  }
  /** Everybody who will work, with their jobs. */
  function team() {
    const people = here();
    const colors = PAWNS.map((_, i) => i).filter((c) => !people.some((p) => p.color === c));
    const want = people.map((p) => jobOf(p.id));
    const crew = Array.from({ length: botsView().n }, (_, i) => {
      want.push(rarest(FIRST[split], want));
      return { id: -1 - i, name: BOTS[i]!, color: colors[i % colors.length] ?? 0, char: (people.length + i * 3 + 1) % CHARS.length };
    });
    const roles = staff(split, want);
    return [...people.map(who), ...crew].map((w, i) => ({ who: w, roles: roles[i]!, bot: w.id < 0 }));
  }

  function toLobby() {
    phase = 'lobby';
    band.song('pause');
    lineup = '';
    count.textContent = '';
    count.classList.remove('long');
    pads.clear();
    showLobby();
    ctx.refresh();
  }
  function showLobby() {
    const t = team();
    const key = JSON.stringify([where, t]);
    if (key === lineup) return;
    lineup = key;
    const place = PLACES[where]!;
    if (shift.place !== place || shift.time > 0 || scene.lobby === false) {
      shift = new Shift(place, []);
      scene.load(shift);
    }
    // Everybody already stands where they are going to work.
    shift.players = [];
    for (const m of t) shift.join(m.who, m.roles, m.bot);
    scene.lobby = true;
    const boss = ctx.players().find((p) => p.id === ctx.leader());
    panel.className = 'panel lobby';
    panel.replaceChildren(
      h('h1', null, 'Volle Hütte'),
      h('p.where', null, h('b', null, place.name), place.about),
      h('p.how', null, 'Such dir auf dem Handy ein Tier und einen Job aus.', h('br'), `${boss?.name ?? 'Jemand'} startet.`, h('small', null, computers(botsView().n, 'hilft mit', 'helfen mit'))),
    );
  }

  function begin() {
    if (!here().length) return;
    shift = new Shift(PLACES[where]!, team());
    minds = helpers();
    pads.clear();
    sent.clear();
    orders = '';
    shout = 0;
    scene.load(shift);
    scene.lobby = false;
    phase = 'play';
    after = 0;
    band.song(shift.place.id);
    panel.className = 'panel shift';
    bons.replaceChildren();
    banner.textContent = '';
    panel.replaceChildren(h('div.desk', null, h('span', null, signIcon('pay'), money), h('span', null, signIcon('wait'), time)), bons, banner);
    ctx.refresh();
  }
  function close() {
    phase = 'closed';
    after = 0;
    band.song(null);
    if (sound.desk && shift.stars()) band.jingle(sound.desk, 'champion');
    banner.textContent = '';
    count.textContent = 'Feierabend!';
    count.classList.add('long');
    ctx.refresh();
  }
  const stars = (n: number, of: number) => h('span.stars', { role: 'img', 'aria-label': `${n} von ${of} Sternen` }, Array.from({ length: of }, (_, i) => signIcon('star', i < n ? '' : 'off')));
  function showResults() {
    phase = 'results';
    count.textContent = '';
    count.classList.remove('long');
    band.song('pause');
    prizes = awards(shift.players);
    const says = ['Das Ordnungsamt hat Fragen.', 'Man kann hier essen. Muss man aber nicht.', 'Richtig guter Laden!', 'Die Leute stehen bis zur Autobahn!'][shift.stars()]!;
    panel.className = 'panel results';
    panel.replaceChildren(
      h('div.verdict', null, stars(shift.stars(), 3), h('h1', null, says), h('p', null, `${euro(shift.money)} in der Kasse, ${shift.past.filter((g) => g.log.paid).length} von ${shift.past.length} Gruppen haben bezahlt`)),
      h('ul.reviews', null, reviews(shift).map((r) => h('li', null, stars(r.stars, 5), h('q', null, r.text), h('cite', null, r.name)))),
      h('ol', null, shift.players.map((b, i) => h('li', { style: { '--pawn': pawnHex(b.who.color), 'animation-delay': `${i * 90}ms` } }, portrait(b.who.color, b.who.char), h('span', null, b.who.name), h('b', null, prizes.get(b.who.id)!.name), h('small', null, prizes.get(b.who.id)!.why)))),
      h('p', null, 'Weiter geht es auf dem Handy.'),
    );
    ctx.refresh();
  }

  const reading = (id: number): Input => {
    const p = pads.get(id);
    return p ? { x: p.x, z: p.z, main: false, second: p.second, mainTap: p.mainTaps > 0, secondTap: p.secondTaps > 0 } : REST;
  };
  function step() {
    const deeds = minds(shift);
    for (const p of shift.players) obey(shift, p, deeds.get(p.who.id)?.form);
    shift.step(DT, shift.players.map((p) => deeds.get(p.who.id)?.input ?? reading(p.who.id)));
    // Every tap counts once.
    for (const p of pads.values()) {
      p.mainTaps = Math.max(0, p.mainTaps - 1);
      p.secondTaps = Math.max(0, p.secondTaps - 1);
    }
  }
  function listen() {
    for (const e of shift.events.splice(0)) {
      scene.hear(e);
      play(e.kind);
      if (e.kind === 'rush') band.song('andrang');
      if (e.kind === 'rush' || e.kind === 'last') {
        banner.textContent = e.text ?? '';
        shout = 4.5;
      }
    }
  }
  const set = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);
  function showDesk(dt: number) {
    set(money, euro(shift.money));
    const left = SHIFT - shift.time;
    set(time, left > 0 ? clock(Math.ceil(left)) : 'Küche zu');
    time.classList.toggle('hot', left < 20);
    if (shout > 0 && (shout -= dt) <= 0) banner.textContent = '';
    const list = rail(shift);
    const key = JSON.stringify(list);
    if (key === orders) return;
    orders = key;
    // Those that hang there already stay the same elements, so that only new ones drop in.
    const old = new Map([...bons.children].map((e) => [(e as HTMLElement).dataset.id, e as HTMLElement]));
    bons.classList.toggle('many', list.length > 7);
    bons.classList.toggle('crowd', list.length > 9);
    const more = list.length - RAIL;
    bons.replaceChildren(...list.slice(0, RAIL).map((b) => {
      const look = JSON.stringify([b.parts, b.wish, b.dish]);
      let el = old.get(String(b.id));
      if (!el || el.dataset.look !== look) {
        const fresh = h('li', { 'data-id': String(b.id), 'data-look': look }, h('b', null, `Tisch ${b.table}`), h('em', null, b.dish), h('div', null, b.parts.map((p) => icon(p, p === b.add ? 'extra' : ''))), b.wish ? h('small', null, b.wish) : null);
        if (el) fresh.classList.add('changed');
        el = fresh;
      }
      el.classList.toggle('late', b.late === 1);
      el.classList.toggle('hot', b.late === 2);
      return el;
    }), ...(more > 0 ? [h('li.more', null, h('b', null, `+${more}`))] : []));
  }

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    if (phase === 'play') {
      for (rest += dt; rest >= DT && !shift.over; rest -= DT) step();
      listen();
      showDesk(dt);
      if (shift.over) close();
    }
    if (phase === 'closed' && (after += dt) > 3) showResults();
    if (sound.desk) band.tick(sound.desk);
    scene.render(dt);
    if (phase !== 'play') return;
    // Phones hear about changes only, not 60 times a second.
    for (const p of shift.players) {
      const id = p.who.id;
      if (id < 0) continue;
      const v = JSON.stringify(viewFor(id));
      if (sent.get(id) === v) continue;
      sent.set(id, v);
      ctx.refresh(id);
    }
  }

  function viewFor(id: number): HuetteView {
    const p = shift.players.find((x) => x.who.id === id);
    if (phase === 'lobby' || !p) {
      const crew = Object.fromEntries(SPLITS[split].map((j) => [j, here().filter((x) => x.id !== id && jobOf(x.id) === j).map((x) => x.name)]));
      return { phase: 'lobby', char: charOf(id), split, job: jobOf(id), place: where, crew, bots: botsView() };
    }
    if (phase === 'results') return { phase, char: p.who.char, stars: shift.stars(), money: shift.money, award: prizes.get(id) ?? null };
    return { phase: 'play', char: p.who.char, place: shift.place.id, job: titleOf(split, p.roles), offer: shift.offer(p), hands: hands(p), ...hint(shift, p), news: news(shift, p), form: form(shift, p) };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: unknown; i?: unknown; b?: unknown; n?: unknown; j?: unknown; c?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const boss = id === ctx.leader();
      if (phase === 'lobby') {
        if (m.t === 'char' && Number.isInteger(m.i) && CHARS[m.i as number]) chosen.set(id, m.i as number);
        else if (m.t === 'job' && SPLITS[split].includes(m.j as Job)) jobs[split].set(id, m.j as Job);
        else if (boss && m.t === 'split' && (m.n === 2 || m.n === 4)) split = m.n;
        else if (boss && m.t === 'bots') bots = cleanBots(m.n) ?? bots;
        else if (boss && m.t === 'place' && Number.isInteger(m.i) && PLACES[m.i as number]) where = m.i as number;
        else {
          if (boss && m.t === 'start') begin();
          return;
        }
        showLobby();
        ctx.refresh();
        return;
      }
      if (phase === 'results') {
        if (!boss) return;
        if (m.t === 'again') toLobby();
        if (m.t === 'menu') ctx.end();
        return;
      }
      const w = shift.players.find((b) => b.who.id === id);
      if (phase !== 'play' || !w || w.bot) return;
      if (m.t === 'order') shift.type(w, d);
      if (m.t === 'change') shift.change(w, m.c);
      if (m.t === 'cancel') shift.cancel(w);
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { x: 0, z: 0, second: false, mainTaps: 0, secondTaps: 0 }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) Object.assign(p, s);
      }
      if (m.t !== 'key') return;
      if (m.b === 'main') p.mainTaps = Math.min(2, p.mainTaps + 1);
      if (m.b === 'second') Object.assign(p, { second: true, secondTaps: Math.min(2, p.secondTaps + 1) });
      if (m.b === 'secondUp') p.second = false;
    },
    playersChanged() {
      if (phase === 'lobby') {
        showLobby();
        ctx.refresh();
        return;
      }
      if (phase !== 'play') return;
      const all = ctx.players();
      for (const p of here()) {
        if (shift.players.some((b) => b.who.id === p.id)) continue;
        // Whoever comes later relieves a computer, best the one with the wanted job, or helps where the fewest are.
        const spare = shift.players.filter((b) => b.who.id < 0 || !all.some((x) => x.id === b.who.id));
        const wish = jobs[split].get(p.id);
        const old = spare.find((b) => wish && b.roles[0] === JOB[wish].roles[0]) ?? spare.at(-1);
        if (old) shift.leave(old.who.id);
        else if (shift.players.length >= MAX) continue;
        shift.join(who(p), old?.roles ?? JOB[wish ?? rarest(FIRST[split], shift.players.flatMap((b) => FIRST[split].filter((j) => b.roles.includes(JOB[j].roles[0]!))))].roles);
      }
      // While a phone is away, a computer does its work.
      for (const b of shift.players) {
        if (b.who.id < 0) continue;
        const on = !!all.find((p) => p.id === b.who.id)?.connected;
        if (!on) pads.delete(b.who.id);
        b.bot = !on;
      }
      ctx.refresh();
    },
    view: viewFor,
    destroy() {
      cancelAnimationFrame(frame);
      band.stop();
      unwatch();
      removeEventListener('keydown', onKey);
      scene.destroy();
    },
  };
}
