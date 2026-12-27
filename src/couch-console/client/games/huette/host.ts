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
import { ahead, BONUS, buy, cleanCareer, crowd, earn, fresh, isOpen, mayBuy, offers, PATH, rankOf, SHOP, tally, type Vote } from './career.ts';
import { local } from '../../lib/store.ts';
import { inBar, seatWord } from './bar.ts';
import { FACE, icon, signIcon } from './icons.ts';
import { euro } from './menu.ts';
import { CHECKS, EXTRA, GOAL_IDS, goalOf, goalText, NIGHT_IDS, nightOf, NIGHTS, PRIZE, score, type GoalId, type NightId, type Tonight } from './nights.ts';
import { DRILLS, drillsOf, finished, lesson } from './lesson.ts';
import { form, hands, hint, news, rail } from './news.ts';
import { Noisemaker, TUNES, type NoiseName } from './noises.ts';
import { PLACES } from './places.ts';
import { Scene } from './scene.ts';
import { cleanStick, DT, JOB, REST, ROLE, SHIFT, Shift, SPLITS, staff, titleOf, type Input, type Job, type Split } from './sim.ts';
import { clock, type Award, type HuetteView, type Journey } from './view.ts';

const MAX = 8;
/** So many orders fit next to each other at the top; the kitchen has all of them on the phone. */
const RAIL = 14;
const BOTS = ['Gustl', 'Moni', 'Detlef', 'Uschi', 'Ronny', 'Gerda', 'Fritz'];
/** Who comes without a wish gets the first of these that is free. */
const FIRST: Record<Split, Job[]> = { 1: ['all'], 2: ['kitchen', 'front'], 4: ['cook', 'service', 'prep', 'till'] };
const roomOf = (j: Job) => ROLE[JOB[j].roles[0]!].room;

interface Pad { x: number; z: number; second: boolean; mainTaps: number; secondTaps: number }

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
const jobs = { 2: new Map<number, Job>(), 4: new Map<number, Job>() };
let split: Split = 2;
let bots: Bots = 'auto';
let where = 0;
let tonight: Tonight = null;
/** One evening, one after the other with everything that was earned, or one to learn how it works. */
let mode: 'single' | 'career' | 'practice' = 'single';
const SAVE = 'huette-karriere';

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: 'lobby' | 'play' | 'closed' | 'results' | 'ready' | 'shop' = 'lobby';
  let career = cleanCareer(local.get(SAVE));
  const keep = (c: typeof career) => {
    career = c;
    local.set(SAVE, JSON.stringify(c));
  };
  let opened: string | null = null;
  const votes = new Map<number, Vote>();
  /** Seconds until the votes count, and until the next round. */
  let closing = 0;
  let sold = 0;
  let bought: string | null = null;
  const nameOf = (id: string) => PLACES.find((p) => p.id === id)!.name;
  /** For a single shift: another one each time. */
  const one = <T>(list: readonly T[], not: T | null) => {
    const rest = list.filter((x) => x !== not);
    return rest[Math.floor(Math.random() * rest.length)]!;
  };
  let aim: GoalId = one(GOAL_IDS, null);
  let before: NightId | null = null;
  const night = (): Tonight => (mode === 'career' ? nightOf(career.nights) : mode === 'practice' ? null : tonight);
  /** Everybody learns in the kebab shop: no fire of its own, no belt, and the shortest way. */
  const spot = () => (mode === 'practice' ? 0 : where);
  const goal = () => (mode === 'career' ? goalOf(career.nights) : aim);
  const extras = () => {
    const n = night();
    if (mode === 'practice') return { practice: true, night: null };
    return { night: n === 'zufall' ? null : n, goal: goal(), ...(mode === 'career' ? { own: career.own, crowd: crowd(career, PLACES[where]!.id) } : {}) };
  };
  /** Seconds in which everybody looks at the card and nobody works yet. */
  let intro = 0;
  let shift = new Shift(PLACES[spot()]!, []);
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
  const task = h('span.quest');
  const exam = h('span.exam', { hidden: true });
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
  function jobOf(id: number): Job {
    if (split === 1) return 'all';
    const mine = jobs[split];
    let j = mine.get(id);
    if (!j) {
      // Whoever chose a job with the other number of jobs stays on that side of the house.
      const was = jobs[split === 2 ? 4 : 2].get(id);
      const list = FIRST[split].filter((x) => !was || roomOf(x) === roomOf(was));
      mine.set(id, (j = rarest(list, here().map((p) => mine.get(p.id)))));
    }
    return j;
  }
  const who = (p: { id: number; name: string; color: number }) => ({ id: p.id, name: p.name, color: p.color, char: charOf(p.id) });

  function botsView(): BotsView {
    const people = here();
    // As many as there are jobs that nobody wants.
    const auto = SPLITS[split].length - new Set(people.map((p) => jobOf(p.id))).size;
    // A computer beside somebody who is learning would take the work away.
    const max = Math.min(MAX - people.length, mode === 'practice' ? auto : MAX);
    return { want: bots, n: howMany(bots, { auto, min: 0, max }), min: 0, max, note: split === 1 ? 'Alle machen alles, es bleibt also kein Job übrig. Auto heißt darum: ohne Computer.' : 'Auto heißt: Computer übernehmen, was niemand machen will. Ohne Computer bekommt ihr die freien Jobs dazu.' };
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
    if (mode === 'career' && !isOpen(career, PLACES[where]!.id)) where = 0;
    phase = 'lobby';
    band.song('pause');
    lineup = '';
    count.textContent = '';
    count.classList.remove('long');
    pads.clear();
    scene.points = [];
    showLobby();
    ctx.refresh();
  }
  function showLobby() {
    const t = team();
    const key = JSON.stringify([where, t, night(), goal(), mode, mode === 'career' && career]);
    if (key === lineup) return;
    lineup = key;
    const place = PLACES[spot()]!;
    const has = mode === 'career' ? career.own : [];
    if (shift.place !== place || shift.time > 0 || scene.lobby === false || shift.night !== extras().night || String([...shift.own]) !== String(has)) {
      shift = new Shift(place, [], Math.random, extras());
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
      ...(mode === 'career' ? [path()] : []),
      h('p.where', null, h('b', null, place.name), place.about),
      ...(night() ? [night() === 'zufall' ? h('p.tonight.zufall', null, h('b', null, 'Überraschung!'), 'Was heute los ist, seht ihr erst, wenn der Laden aufmacht.') : h(`p.tonight.${night()}` as 'p', null, h('b', null, `Heute: ${NIGHTS[night() as NightId].name}`), NIGHTS[night() as NightId].about)] : []),
      mode === 'practice' ? h('p.goal', null, signIcon('star'), h('b', null, 'Übungsabend'), 'ohne Uhr, ohne Pannen, mit sehr geduldigen Gästen')
        : h('p.goal', null, signIcon('star'), h('b', null, `Auftrag: ${inBar(place.id, goalText(goal(), t.length))}`), `bringt ${euro(PRIZE)}`),
      h('p.how', null, split === 1 ? 'Such dir auf dem Handy ein Tier aus. Alle machen alles.' : 'Such dir auf dem Handy ein Tier und einen Job aus.', h('br'), `${boss?.name ?? 'Jemand'} startet.`, h('small', null, computers(botsView().n, 'hilft mit', 'helfen mit'))),
    );
  }

  /** All places in a row: those that are open with their best evening, the others with what they cost. */
  function path() {
    return h('div.path', null,
      h('p', null, h('b', null, rankOf(career)), h('span', null, signIcon('star'), String(career.stars)), h('span', null, signIcon('pay'), euro(career.money))),
      h('ol', null, PATH.map(({ id, stars: need }) => {
        const open = isOpen(career, id);
        return h('li', { class: `${id} ${open ? '' : 'shut'} ${PLACES[where]!.id === id ? 'now' : ''}` }, icon(FACE[id]), open ? stars(career.at[id]?.best ?? 0, 3) : h('span.need', null, signIcon('lock'), `${need} Sterne`));
      })));
  }
  function begin() {
    if (!here().length) return;
    const now = extras();
    if (night() === 'zufall') now.night = one(NIGHT_IDS, before);
    before = now.night;
    shift = new Shift(PLACES[spot()]!, team(), Math.random, now);
    minds = helpers();
    pads.clear();
    sent.clear();
    orders = '';
    shout = 0;
    scene.load(shift);
    scene.lobby = false;
    phase = 'play';
    after = 0;
    const special = shift.night;
    intro = special ? 7 : 0;
    band.song(special && special !== 'strom' ? special : shift.place.id);
    if (special) play(EXTRA[special]);
    if (mode === 'practice') return beginPractice();
    panel.className = 'panel shift';
    bons.replaceChildren();
    banner.textContent = '';
    panel.replaceChildren(h('div.desk', null, h('span', null, signIcon('pay'), money), h('span', null, signIcon('wait'), time), task, exam), bons, banner,
      ...(special ? [h(`div.night.${special}` as 'div', null, h('h1', null, NIGHTS[special].title), h('p', null, NIGHTS[special].about), h('ul', null, NIGHTS[special].tip.map(([k, what]) => h('li', null, h('b', null, inBar(shift.place.id, k)), inBar(shift.place.id, what)))))] : []));
    task.textContent = '';
    ctx.refresh();
  }
  /** Left who has learnt what, instead of money and clock. */
  function beginPractice() {
    panel.className = 'panel shift';
    bons.replaceChildren();
    banner.textContent = 'Schaut auf euer Handy!';
    shout = 4.5;
    panel.replaceChildren(h('ol.pupils'), bons, banner);
    ctx.refresh();
  }
  let pupils = '';
  function showPupils() {
    const people = shift.players.filter((p) => !p.bot);
    const all = people.map((p) => ({ p, l: lesson(shift, p, minds)! }));
    scene.points = all.flatMap(({ p, l }) => (l.plan && !p.mode ? [{ s: l.plan.at, color: p.who.color }] : []));
    const key = JSON.stringify(all.map(({ p, l }) => [p.who, [...p.did], l.name]));
    const list = panel.querySelector('.pupils');
    if (!list || (key === pupils && list.childElementCount)) return;
    pupils = key;
    list.replaceChildren(...all.map(({ p, l }) => h('li', { class: l.drill ? '' : 'done', style: { '--pawn': pawnHex(p.who.color) } }, portrait(p.who.color, p.who.char), h('b', null, p.who.name), h('small', null, l.name),
      h('span', { role: 'img', 'aria-label': `${l.done} von ${l.of}` }, drillsOf(p).map((d) => h('i', { class: p.did.has(d) ? 'on' : '', title: DRILLS[d].name }))))));
  }
  function showReady() {
    phase = 'ready';
    count.textContent = '';
    count.classList.remove('long');
    scene.points = [];
    band.song('pause');
    panel.className = 'panel results';
    panel.replaceChildren(
      h('div.verdict', null, h('h1', null, 'Ihr seid bereit!'), h('p', null, 'In einer echten Schicht läuft die Uhr, Gäste werden ungeduldig, und manchmal dreht der Spieß durch.')),
      h('ol', null, shift.players.filter((p) => !p.bot).map((b, i) => h('li', { style: { '--pawn': pawnHex(b.who.color), 'animation-delay': `${i * 90}ms` } }, portrait(b.who.color, b.who.char), h('span', null, b.who.name), h('b', null, 'Ausgelernt'), h('small', null, titleOf(split, b.roles))))),
      h('p', null, 'Weiter geht es auf dem Handy.'),
    );
    ctx.refresh();
  }
  function close() {
    phase = 'closed';
    after = 0;
    band.song(null);
    if (sound.desk && (shift.practice || shift.stars())) band.jingle(sound.desk, 'champion');
    banner.textContent = '';
    count.textContent = shift.practice ? 'Geschafft!' : 'Feierabend!';
    count.classList.add('long');
    ctx.refresh();
  }
  const stars = (n: number, of: number) => h('span.stars', { role: 'img', 'aria-label': `${n} von ${of} Sternen` }, Array.from({ length: of }, (_, i) => signIcon('star', i < n ? '' : 'off')));
  function showResults() {
    phase = 'results';
    count.textContent = '';
    count.classList.remove('long');
    band.song('pause');
    prizes = awards(shift.players, shift.place.id);
    opened = null;
    if (mode === 'career') {
      const e = earn(career, shift.place.id, shift.stars(), shift.money);
      keep(e.career);
      opened = e.opened && nameOf(e.opened);
    }
    aim = one(GOAL_IDS, shift.goal);
    const says = (shift.night ? NIGHTS[shift.night].says : ['Das Ordnungsamt hat Fragen.', `Man kann hier ${shift.bar ? 'trinken' : 'essen'}. Muss man aber nicht.`, 'Richtig guter Laden!', 'Die Leute stehen bis zur Autobahn!'])[shift.stars()]!;
    panel.className = 'panel results';
    panel.replaceChildren(
      h('div.verdict', null, stars(shift.stars(), 3), h('h1', null, says), h('p', null, `${euro(shift.money)} in der Kasse, ${shift.past.filter((g) => g.log.paid).length} von ${shift.past.length} Gruppen haben bezahlt`),
        quest(),
        mode === 'career' ? h(`p.${opened ? 'opened' : 'gain'}` as 'p', null, opened ? `Neu eröffnet: ${opened}!` : gain()) : null),
      h('ul.reviews', null, reviews(shift).map((r) => h('li', null, stars(r.stars, 5), h('q', null, r.text), h('cite', null, r.name)))),
      h('ol', null, shift.players.map((b, i) => h('li', { style: { '--pawn': pawnHex(b.who.color), 'animation-delay': `${i * 90}ms` } }, portrait(b.who.color, b.who.char), h('span', null, b.who.name), h('b', null, prizes.get(b.who.id)!.name), h('small', null, prizes.get(b.who.id)!.why)))),
      h('p', null, 'Weiter geht es auf dem Handy.'),
    );
    ctx.refresh();
  }

  const quest = () => {
    const s = score(shift);
    return s && h(`p.goal.${s.state}` as 'p', null, signIcon('star', s.state === 'won' ? '' : 'off'), h('b', null, `Auftrag: ${inBar(shift.place.id, s.text)}`), s.state === 'won' ? `geschafft, ${euro(PRIZE)} extra!` : 'diesmal nicht');
  };
  const gain = () => {
    const next = ahead(career);
    return `${shift.stars() ? `Dazu ${euro(shift.stars() * BONUS)} für die Sterne. ` : ''}Teamkasse: ${euro(career.money)}. ${next ? `Noch ${next.stars - career.stars} ${next.stars - career.stars === 1 ? 'Stern' : 'Sterne'} bis: ${nameOf(next.id)}` : `Euer Titel: ${rankOf(career)}`}`;
  };

  // ---- Between two evenings

  function toShop() {
    phase = 'shop';
    votes.clear();
    closing = sold = 0;
    bought = null;
    count.textContent = '';
    count.classList.remove('long');
    band.song('pause');
    showShop();
    ctx.refresh();
  }
  /** Only those who are here count. */
  const cast = () => here().flatMap((p) => (votes.has(p.id) ? [votes.get(p.id)!] : []));
  function showShop() {
    const faces = (v: Vote) => h('div.faces', null, here().filter((p) => votes.get(p.id) === v).map((p) => portrait(p.color, charOf(p.id))));
    const list = offers(career);
    panel.className = 'panel shop';
    panel.replaceChildren(
      h('h1', null, bought ? `Gekauft: ${bought}!` : 'Was kaufen wir?'),
      h('p.purse', null, signIcon('pay'), h('b', null, euro(career.money)), 'in der Teamkasse'),
      h('ul.wares', null, list.map((p) => h('li', { class: mayBuy(career, p) ? '' : 'dear' }, h('b', null, SHOP[p].name), h('span', null, SHOP[p].does), h('em', null, SHOP[p].about), h('strong', null, euro(SHOP[p].price)), faces(p))),
        h('li.save', null, h('b', null, list.length ? 'Sparen' : 'Alles gekauft!'), h('span', null, list.length ? 'Das Geld bleibt in der Teamkasse, und weiter geht es.' : 'Mehr passt nicht in den Laden.'), faces('sparen'))),
      h('p', null, 'Stimmt auf dem Handy ab.'),
    );
  }
  function vote(id: number, v: unknown) {
    if (sold > 0 || (v !== 'sparen' && !mayBuy(career, v))) return;
    votes.set(id, v as Vote);
    voted();
  }
  function voted() {
    // A moment to change one's mind once everybody has voted.
    closing = here().length > 0 && here().every((p) => votes.has(p.id)) ? 1.6 : 0;
    showShop();
    ctx.refresh();
  }
  function decide() {
    closing = 0;
    const { vote: v } = tally(cast());
    if (v === 'sparen' || !mayBuy(career, v)) return toLobby();
    keep(buy(career, v));
    bought = SHOP[v].name;
    votes.clear();
    sold = 2.2;
    play('cash');
    showShop();
    ctx.refresh();
  }
  function shopping(dt: number) {
    if (closing > 0 && (closing -= dt) <= 0) return decide();
    if (sold > 0 && (sold -= dt) <= 0) {
      sold = 0;
      // Once nothing can be paid any more there is nothing left to vote on.
      if (!offers(career).some((p) => mayBuy(career, p))) return toLobby();
      bought = null;
      showShop();
      ctx.refresh();
    }
  }
  function journey(): Journey {
    const next = ahead(career);
    return { nights: career.nights, stars: career.stars, money: career.money, rank: rankOf(career), own: career.own, open: PLACES.map((p) => isOpen(career, p.id)), best: PLACES.map((p) => career.at[p.id]?.best ?? 0), need: next && { stars: next.stars - career.stars, place: nameOf(next.id) }, more: offers(career).some((p) => mayBuy(career, p)) };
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
      const { night: n, place } = shift;
      if (e.kind === 'rush' && n !== 'strom') band.song(n ? `${n}-schnell` : 'andrang');
      // In the dark it plays another tune.
      if (e.kind === 'dark') band.song('strom');
      if (e.kind === 'light') band.song(shift.rush ? 'andrang' : place.id);
      if (e.kind === 'rush' || e.kind === 'last') {
        banner.textContent = e.text ?? '';
        shout = 4.5;
      }
    }
  }
  const set = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);
  function showDesk(dt: number) {
    if (shift.practice) showPupils();
    set(money, euro(shift.money));
    const left = SHIFT - shift.time;
    set(time, left > 0 ? clock(Math.ceil(left)) : shift.bar ? 'Letzte Runde' : 'Küche zu');
    time.classList.toggle('hot', left < 20);
    const s = score(shift);
    if (s) {
      set(task, `${s.state === 'won' ? '✓ ' : s.state === 'lost' ? '✗ ' : ''}${inBar(shift.place.id, s.text)}${s.far && s.state === 'open' ? ` (${s.far})` : ''}`);
      task.className = `quest ${s.state}`;
    }
    const c = shift.clerk;
    exam.hidden = !c?.check;
    if (c?.check) {
      const ok = CHECKS[c.check].ok(shift);
      set(exam, `Prüfung in ${Math.ceil(c.left)}: ${inBar(shift.place.id, CHECKS[c.check].says)}`);
      exam.classList.toggle('ok', ok);
    }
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
        const fresh = h('li', { 'data-id': String(b.id), 'data-look': look }, h('b', null, `${seatWord(shift.place.id)} ${b.table}`), h('em', null, b.dish), h('div', null, b.parts.map((p) => icon(p, p === b.add ? 'extra' : ''))), b.wish ? h('small', null, b.wish) : null);
        if (el) fresh.classList.add('changed');
        el = fresh;
      }
      el.classList.toggle('late', b.late === 1);
      el.classList.toggle('hot', b.late === 2);
      el.classList.toggle('fresh', b.fresh);
      return el;
    }), ...(more > 0 ? [h('li.more', null, h('b', null, `+${more}`))] : []));
  }

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    // The game may slow down on a weak machine; what is only read or waited for goes by the clock.
    const real = Math.min(2, (t - last) / 1000 || 0);
    const dt = Math.min(0.1, real);
    last = t;
    if (phase === 'play') {
      if (intro > 0 && (intro -= real) <= 0) panel.querySelector('.night')?.remove();
      if (intro <= 0) for (rest += dt; rest >= DT && !shift.over; rest -= DT) step();
      listen();
      showDesk(dt);
      if (shift.over || finished(shift)) close();
    }
    if (phase === 'closed' && (after += real) > 3) shift.practice ? showReady() : showResults();
    if (phase === 'shop') shopping(real);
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

  const result = () => {
    const s = score(shift);
    return s && { text: inBar(shift.place.id, s.text), won: s.state === 'won' };
  };
  function viewFor(id: number): HuetteView {
    const p = shift.players.find((x) => x.who.id === id);
    if (phase === 'shop') {
      const n = (v: Vote) => cast().filter((x) => x === v).length;
      return { phase, char: charOf(id), money: career.money, offers: offers(career).map((o) => ({ id: o, can: mayBuy(career, o), votes: n(o) })), save: n('sparen'), mine: votes.get(id) ?? null, open: here().filter((x) => !votes.has(x.id)).length, bought };
    }
    if (phase === 'lobby' || !p) {
      const crew = Object.fromEntries(SPLITS[split].map((j) => [j, here().filter((x) => x.id !== id && jobOf(x.id) === j).map((x) => x.name)]));
      return { phase: 'lobby', char: charOf(id), split, job: jobOf(id), place: spot(), crew, bots: botsView(), night: extras().night, tonight, goal: `${inBar(PLACES[spot()]!.id, goalText(goal(), team().length))}. Bringt ${euro(PRIZE)}, wenn der Abend mindestens einen Stern schafft.`, practice: mode === 'practice', career: mode === 'career' ? journey() : null };
    }
    if (phase === 'ready') return { phase, char: p.who.char };
    if (phase === 'results') return { phase, char: p.who.char, stars: shift.stars(), money: shift.money, award: prizes.get(id) ?? null, goal: result(), career: mode === 'career' ? { opened, shop: offers(career).some((p) => mayBuy(career, p)) } : null };
    const l = lesson(shift, p, minds);
    // One thing at a time: what else there would be to read has to wait for the first real evening.
    const words = l ? { hint: '', loud: false, news: [] } : { ...hint(shift, p), news: news(shift, p) };
    return { phase: 'play', char: p.who.char, place: shift.place.id, job: titleOf(split, p.roles, shift.bar), offer: shift.offer(p), hands: hands(shift, p), ...words, form: form(shift, p), lesson: l && { name: l.name, how: l.how, wait: !l.plan && !p.mode, done: l.done, of: l.of } };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: unknown; i?: unknown; b?: unknown; n?: unknown; j?: unknown; c?: unknown; ok?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const boss = id === ctx.leader();
      if (phase === 'lobby') {
        if (m.t === 'char' && Number.isInteger(m.i) && CHARS[m.i as number]) chosen.set(id, m.i as number);
        else if (m.t === 'job' && split !== 1 && SPLITS[split].includes(m.j as Job)) jobs[split].set(id, m.j as Job);
        else if (boss && m.t === 'split' && (m.n === 1 || m.n === 2 || m.n === 4)) split = m.n;
        else if (boss && m.t === 'bots') bots = cleanBots(m.n) ?? bots;
        else if (boss && m.t === 'place' && Number.isInteger(m.i) && PLACES[m.i as number] && (mode === 'single' || isOpen(career, PLACES[m.i as number]!.id))) where = m.i as number;
        else if (boss && m.t === 'night' && mode === 'single' && (m.n === null || m.n === 'zufall' || NIGHT_IDS.includes(m.n as NightId))) tonight = m.n as Tonight;
        else if (boss && m.t === 'mode' && (m.n === 'single' || m.n === 'career' || m.n === 'practice')) {
          mode = m.n;
          // The newest place is the one they want to see.
          if (mode === 'career') where = PLACES.findIndex((p) => p.id === PATH.findLast((x) => isOpen(career, x.id))!.id);
        } else if (boss && m.t === 'anew' && mode === 'career') {
          keep(fresh());
          where = 0;
        }
        else {
          if (boss && m.t === 'start') begin();
          if (boss && m.t === 'shop' && mode === 'career') toShop();
          return;
        }
        showLobby();
        ctx.refresh();
        return;
      }
      if (phase === 'shop') {
        if (m.t === 'vote') vote(id, m.i);
        // Somebody has fallen asleep over it.
        if (boss && m.t === 'count' && !sold) decide();
        return;
      }
      if (phase === 'ready') {
        if (!boss || (m.t !== 'start' && m.t !== 'again')) return;
        // The first real evening is one in the place they know by now.
        mode = 'single';
        where = 0;
        tonight = null;
        toLobby();
        if (m.t === 'start') begin();
        return;
      }
      if (phase === 'play' && shift.practice && boss && m.t === 'stop') return toLobby();
      if (phase === 'results') {
        if (!boss) return;
        if (m.t === 'again') toLobby();
        if (m.t === 'shop' && mode === 'career') toShop();
        if (m.t === 'menu') ctx.end();
        return;
      }
      const w = shift.players.find((b) => b.who.id === id);
      if (phase !== 'play' || !w || w.bot) return;
      if (m.t === 'order') shift.type(w, d);
      if (m.t === 'change') shift.change(w, m.c);
      if (m.t === 'check') shift.check(w, m.ok);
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
      if (phase === 'shop' && !sold) return voted();
      if (phase !== 'play') return;
      const all = ctx.players();
      for (const p of here()) {
        if (shift.players.some((b) => b.who.id === p.id)) continue;
        // Whoever comes later relieves a computer, best the one with the wanted job, or helps where the fewest are.
        const spare = shift.players.filter((b) => b.who.id < 0 || !all.some((x) => x.id === b.who.id));
        const wish = split === 1 ? 'all' : jobs[split].get(p.id);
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
