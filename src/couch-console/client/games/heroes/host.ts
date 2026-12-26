import '../wrestle/wrestle.css';
import './heroes.css';
import { h, pawnHex, PAWNS } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import { Band } from '../wrestle/music.ts';
import { cleanBots, computers, howMany, type Bots, type BotsView } from '../bots.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { Ambience } from './ambience.ts';
import { awards, clock as minutes, ranking as order, type Award } from './awards.ts';
import { brainFor, type Brain } from './bots.ts';
import { combo, COMBOS, HEROES } from './cast.ts';
import { portrait } from './faces.ts';
import { PLATES } from './show.ts';
import { PLACE_IDS, PLACES, VILLAINS, type Choice, type PlaceId } from './villains.ts';
import { Ears } from './noises.ts';
import { Scene } from './scene.ts';
import { Battle, charged, cleanStick, gap, LONG, REST, type Extra, type Fighter, type Input, type Who } from './sim.ts';
import { TUNES, type TuneName } from './tunes.ts';
import { kos, type HeroesView, type Mode } from './view.ts';

const DT = 1 / 60;
const MAX = 8;
/** Unless the leader wants it otherwise, computers join until there are this many heroes. */
const CROWD = 4;
const EXTRAS = Object.values(VILLAINS).flatMap((v) => Object.keys(v.extras)) as Extra[];
const BUTTONS = ['punch', 'jump', 'power', 'ult', ...EXTRAS] as const;
type Button = (typeof BUTTONS)[number];

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
let mode: Mode = 'ffa';
let villain: 'cpu' | 'human' = 'cpu';
let bots: Bots = 'auto';
let lastVillain = 0;
let place: Choice = 'broadway';
let lastPlace: PlaceId | null = null;

const HOLD: Record<string, number> = { ko: 0.09, combo: 0.1, team: 0.16, plate: 0.08, finish: 0.05, pulse: 0.05, quake: 0.08, grab: 0.07, geyser: 0.1 };
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: 'lobby' | 'fight' | 'after' | 'results' = 'lobby';
  let battle: Battle;
  let who: Who[] = [];
  let minds = new Map<Fighter, Brain>();
  const wants = new Set<number>();
  const pads = new Map<number, { x: number; z: number; taps: Button[]; held: Set<Button> }>();
  let after = 0;
  let lineup = '';
  const sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;
  let stop = 0;
  let heard = 0;
  let ears: Ears | null = null;

  const count = h('div.count', { 'aria-live': 'assertive' });
  const panel = h('div.neon');
  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  ctx.root.classList.add('heroes');
  ctx.root.append(scene.el, panel, count, hint, mute);
  const band = new Band<TuneName>(TUNES);
  const air = new Ambience();
  function showSound() {
    hint.hidden = sound.state !== 'locked';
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
  /** Who has which hero. Nobody shares one. */
  const taken = (but: number) => here().filter((p) => p.id !== but).map((p) => chosen.get(p.id)).filter((c) => c !== undefined);
  function heroOf(id: number) {
    let c = chosen.get(id);
    if (c === undefined || taken(id).includes(c)) {
      const used = taken(id);
      chosen.set(id, (c = pick(HEROES.map((_, i) => i).filter((i) => !used.includes(i)))));
    }
    return c;
  }

  /** The villain does not count. */
  function botsView(): BotsView {
    const n = here().length;
    const rogue = mode === 'boss' && villain === 'human';
    const heroes = n - (rogue ? 1 : 0);
    const o = { auto: CROWD - heroes, min: rogue ? (heroes ? 0 : 1) : mode === 'ffa' && n === 1 ? 1 : 0, max: MAX - n };
    return { want: bots, n: howMany(bots, o), min: o.min, max: o.max, note: o.min ? 'Allein brauchst du mindestens einen Gegner.' : 'Auto füllt auf vier Helden auf.' };
  }

  function toLobby() {
    phase = 'lobby';
    band.song('lobby');
    lineup = '';
    count.textContent = '';
    showLobby();
    ctx.refresh();
  }
  function showLobby() {
    const people = here();
    for (const p of people) heroOf(p.id);
    const key = JSON.stringify([mode, botsView().n, place, villain, [...wants], people.map((p) => [p.id, p.name, p.color, heroOf(p.id)])]);
    if (key === lineup) return;
    lineup = key;
    battle = new Battle({ mode: 'ffa', place: place === 'random' ? 'broadway' : place, heroes: people.map((p) => ({ id: p.id, name: p.name, color: p.color, human: true, hero: heroOf(p.id) })) });
    battle.fighters.forEach((f, i) => {
      const rows = people.length > 4 ? 2 : 1;
      const per = Math.ceil(people.length / rows);
      const row = Math.floor(i / per);
      const inRow = row ? people.length - per : per;
      Object.assign(f, { x: ((i % per) - (inRow - 1) / 2) * 3 + (rows > 1 && !row ? 0.8 : 0), z: rows === 1 || row ? 5.5 : 2.4, y: 0, heading: Math.PI / 2 });
    });
    scene.lobby = true;
    scene.load(battle);
    const boss = ctx.players().find((p) => p.id === ctx.leader())?.name ?? 'Jemand';
    const names = people.filter((p) => wants.has(p.id)).map((p) => p.name);
    const evil = place === 'random' ? null : VILLAINS[PLACES[place].villain];
    panel.className = 'neon lobby';
    panel.replaceChildren(
      h('h1', null, 'Helden unter Strom'),
      h('p.where', null, h('b', null, mode === 'ffa' ? 'Alle gegen alle' : `Alle gegen ${evil?.name ?? 'den Bösewicht'}`),
        h('span', null, place === 'random' ? 'Ort: Überraschung' : `Ort: ${PLACES[place].name}`), h('br'),
        mode === 'ffa' ? 'Drei Minuten. Wer die meisten K. o. schafft, gewinnt.' : villain === 'cpu' ? 'Den Bösewicht spielt der Computer.' : names.length ? `Bösewicht wird: ${names.join(' oder ')}.` : 'Einer von euch wird der Bösewicht. Wer will, meldet sich am Handy.'),
      h('p.how', null, 'Such dir auf dem Handy eine Figur aus.', h('br'), `${boss} startet.`, h('small', null, computers(botsView().n, 'macht mit', 'machen mit'))),
    );
    ctx.refresh();
  }

  function begin() {
    const people = here();
    if (!people.length) return;
    let evil: (typeof people)[number] | null = null;
    if (mode === 'boss' && villain === 'human') {
      const willing = people.filter((p) => wants.has(p.id));
      const all = willing.length ? willing : people;
      const fresh = all.filter((p) => p.id !== lastVillain);
      evil = pick(fresh.length ? fresh : all);
      lastVillain = evil.id;
    }
    who = people.filter((p) => p !== evil).map((p) => ({ id: p.id, name: p.name, color: p.color, human: true, hero: heroOf(p.id) }));
    const colors = PAWNS.map((_, i) => i).filter((c) => !people.some((p) => p.color === c));
    const free = HEROES.map((_, i) => i).filter((c) => !who.some((w) => w.hero === c));
    for (let i = 0, n = botsView().n; i < n; i++) who.push({ id: -1 - i, name: 'Computer', color: colors[i] ?? i, human: false, hero: free.splice(Math.floor(Math.random() * free.length), 1)[0]! });
    const at = place === 'random' ? pick(PLACE_IDS.filter((p) => p !== lastPlace)) : place;
    lastPlace = at;
    const rogue: Who | null = evil && { id: evil.id, name: evil.name, color: evil.color, human: true, hero: -1 };
    battle = new Battle({ mode, place: at, heroes: who, villain: rogue });
    if (rogue) who.push(rogue);
    minds = new Map();
    for (const p of pads.values()) [p.taps, p.held] = [[], new Set()];
    scene.lobby = false;
    scene.load(battle);
    ears = new Ears(battle);
    heard = stop = 0;
    band.song(null);
    phase = 'fight';
    after = 0;
    buildHud();
    ctx.refresh();
  }

  // The display along the edges

  let hud: { clock: HTMLElement; boss: HTMLElement | null; cards: Map<Fighter, { el: HTMLElement; hp: HTMLElement; ult: HTMLElement; note: HTMLElement }> };
  function buildHud() {
    const cards: (typeof hud)['cards'] = new Map();
    const row = h('div.cards', { class: `cards n${battle.fighters.filter((f) => f.sort === 'hero').length}` });
    for (const f of battle.fighters) {
      if (f.sort !== 'hero') continue;
      const [hp, ult, note] = [h('i'), h('i'), h('b')];
      const el = h('div.card', { style: { '--hero': f.hero!.hex, '--pawn': pawnHex(f.who.color) } }, portrait(f.who.hero), h('div', null, h('span', null, f.who.human ? f.who.name : f.hero!.name, note), h('p.hp', null, hp), h('p.ult', null, ult)));
      row.append(el);
      cards.set(f, { el, hp, ult, note });
    }
    const clock = h('div.clock');
    const boss = battle.show ? h('div.bossbar', { style: { '--pink': VILLAINS[battle.villain].hex } }, h('span'), h('p', null, h('i')), h('em')) : null;
    panel.className = 'neon hud';
    panel.replaceChildren(boss ?? clock, row);
    hud = { clock, boss, cards };
    drawHud(); // The first picture of the city can take seconds; do not leave the display empty until then.
  }
  const put = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);
  const wide = (el: HTMLElement, share: number) => {
    const w = `${Math.round(Math.max(0, Math.min(1, share)) * 200) / 2}%`;
    if (el.style.width !== w) el.style.width = w;
  };
  function drawHud() {
    for (const [f, c] of hud.cards) {
      wide(c.hp, f.hp / f.max);
      wide(c.ult, f.ult / 100);
      put(c.note, battle.mode === 'ffa' ? String(f.kos) : f.state === 'out' ? 'raus' : f.state === 'ko' ? `Hilfe! ${Math.ceil(f.t)}` : '');
      c.el.classList.toggle('full', f.ult >= 100);
      c.el.classList.toggle('gone', f.state === 'ko' || f.state === 'out');
    }
    if (hud.boss) {
      const s = battle.show!;
      const v = VILLAINS[battle.villain];
      const m = battle.fighters.find((f) => f.sort === 'villain');
      const [name, bar, plates] = [...hud.boss.children] as HTMLElement[];
      put(name!, `${rogueName(m)} · Akt ${s.act}: ${v.acts[s.act - 1]}`);
      wide(bar!.firstElementChild as HTMLElement, m ? m.hp / m.max : 0);
      put(plates!, s.plates ? `${v.shell} ${'◆'.repeat(s.plates)}${'◇'.repeat(Math.max(0, PLATES - s.plates))} Nur Kombis reißen ihn ab!` : s.open > 0 ? v.open : '');
      hud.boss.classList.toggle('open', s.open > 0);
    } else {
      const left = Math.max(0, Math.ceil(LONG - battle.clock));
      put(hud.clock, battle.sudden ? 'Der nächste K. o. entscheidet!' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
      hud.clock.classList.toggle('hurry', left <= 15);
    }
  }

  const rogueName = (m?: Fighter) => VILLAINS[battle.villain].name + (m?.who.human ? ` (${m.who.name})` : '');
  const ranking = () => order(battle);
  const label = (f: Fighter) => (f.who.human ? f.who.name : f.hero!.name);
  function headline() {
    const w = battle.winner;
    if (w === 'heroes') return PLACES[battle.place].saved;
    if (w === 'villain') return `${VILLAINS[battle.villain].name} triumphiert!`;
    return w ? `${label(w)} gewinnt!` : 'Unentschieden!';
  }
  let prizes = new Map<Fighter, Award>();
  /** Lines of the table that are still to come, and when the next one is due. */
  let rows: { el: HTMLElement; first: boolean }[] = [];
  let due = 0;
  function finish() {
    prizes = awards(ranking());
    phase = 'after';
    after = 0;
    band.song(null);
    if (sound.desk) band.jingle(sound.desk, battle.winner === 'villain' ? 'doom' : 'dawn');
    panel.className = 'neon end';
    panel.replaceChildren(h('h1', null, headline()));
    ctx.refresh();
  }
  function showResults() {
    phase = 'results';
    band.song('lobby');
    const list = ranking();
    const boss = battle.mode === 'boss';
    const most = Math.max(1, ...list.map((f) => f.dealt));
    const all = Math.max(1, list.reduce((n, f) => n + f.dealt, 0));
    const m = battle.fighters.find((f) => f.sort === 'villain');
    const heads = boss ? ['', 'Held', 'Schaden', 'Kombis', 'Geholfen', 'Am Boden'] : ['', 'Held', 'K. o.', 'Schaden', 'Selbst k. o.'];
    const lines = list.map((f, i) => {
      const prize = prizes.get(f)!;
      const bar = h('td.dealt', null, h('b', null, String(Math.round(f.dealt))), boss ? h('small', null, `${Math.round((f.dealt / all) * 100)} %`) : null, h('i', null, h('u', { style: { width: `${(f.dealt / most) * 100}%` } })));
      const cell = (n: number, cls = '') => h('td', cls ? { class: cls } : null, String(n));
      return h('tr', { class: i ? 'late' : 'late first', style: { '--hero': f.hero!.hex, '--pawn': pawnHex(f.who.color) } },
        h('th.place', { scope: 'row' }, `${i + 1}.`),
        h('td', null, h('div.who', null, portrait(f.who.hero), h('div', null, h('span', null, label(f), f.who.human ? h('small', null, f.hero!.name) : null), h('p', null, h('b', null, prize.title), ` ${prize.text}`)))),
        ...(boss ? [bar, cell(f.stat.combos), cell(f.stat.saves), cell(f.falls)] : [cell(f.kos, 'kos'), bar, cell(f.falls)]));
    });
    const fact = (name: string, value: string) => h('div', null, h('dt', null, name), h('dd', null, value));
    const pieces = battle.houses.reduce((n, x) => n + x.stage, 0);
    const facts = h('dl.facts', null,
      fact('Ort', PLACES[battle.place].name),
      fact('Dauer', minutes(battle.clock)),
      boss ? fact('Kombinationen', String(list.reduce((n, f) => n + f.stat.combos, 0) / 2)) : fact('K. o. insgesamt', String(list.reduce((n, f) => n + f.falls, 0))),
      m ? fact(rogueName(m), battle.winner === 'heroes' ? `besiegt, ${m.kos} K. o.` : `noch ${Math.ceil((m.hp / m.max) * 100)} % Leben, ${m.kos} K. o.`) : null,
      fact('Eingestürzte Stockwerke', String(pieces)));
    panel.className = `neon results n${list.length}`;
    panel.replaceChildren(h('h1', null, headline()), h('div.board', null, h('table', null, h('thead', null, h('tr', null, heads.map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, lines)), facts, h('p', null, 'Weiter geht es auf dem Handy.')));
    rows = lines.map((el, i) => ({ el, first: !i }));
    due = 0.5;
    honour(list);
    ctx.refresh();
  }
  /** The best of them in the picture next to the table. */
  function honour(list: Fighter[]) {
    const lost = battle.winner === 'villain';
    const stars = lost ? [] : battle.mode === 'boss' ? list.slice(0, 5) : list.slice(0, 3);
    const b = new Battle({ mode: lost ? 'boss' : 'ffa', place: battle.place, heroes: lost ? [list[0]!.who] : stars.map((f) => f.who) });
    if (lost) {
      b.fighters = b.fighters.filter((f) => f.sort === 'villain');
      Object.assign(b.fighters[0]!, { x: 0, y: 0, z: 4, heading: Math.PI / 2, act: { move: 'aria', t: 1, long: 9, hit: 0, done: true, n: 1 } });
      return scene.honour(b, b.fighters, [0], [0]);
    }
    // First in the middle, second on the left, third on the right.
    b.fighters.forEach((f, i) => Object.assign(f, { x: (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 2.4, z: 5 - Math.ceil(i / 2) * 0.3, heading: Math.PI / 2 }));
    const team = battle.mode === 'boss';
    scene.honour(b, b.fighters, b.fighters.map((_, i) => (team ? 1 : Math.min(3, i + 1))), b.fighters.map((_, i) => (team ? [1.5, 1, 1, 0.5, 0.5][i]! : [2.1, 1.4, 0.8][i]!)));
  }
  /** From the last to the first. */
  function reveal(dt: number) {
    if (!rows.length || (due -= dt) > 0) return;
    const r = rows.pop()!;
    r.el.classList.remove('late');
    ears?.say(sound.desk, r.first ? 'cheer' : 'place');
    due = rows.length === 1 ? 0.9 : 0.4;
  }

  function read(f: Fighter): Input {
    const w = who.find((x) => x.id === f.who.id);
    // A phone that is away leaves its fighter to the computer.
    if (!w?.human) {
      let mind = minds.get(f);
      if (!mind) minds.set(f, (mind = brainFor(f, Math.random)));
      return mind(battle, f, DT);
    }
    const p = pads.get(f.who.id);
    if (!p) return REST;
    const tap = p.taps.shift();
    const [mx, mz] = scene.turn(p.x, p.z);
    return { mx, mz, punch: tap === 'punch', jump: tap === 'jump', power: tap === 'power', ult: tap === 'ult', more: EXTRAS.find((x) => x === tap) ?? null, held: { punch: p.held.has('punch'), power: p.held.has('power'), jump: p.held.has('jump') } };
  }
  const song = (): TuneName => (battle.show ? `${battle.villain}${battle.show.act as 1 | 2 | 3}` : battle.place);

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    // A hard blow stops the world for a blink.
    if (stop > 0) stop -= dt;
    else rest += dt * (phase === 'after' && after < 1.5 ? 0.35 : 1);
    for (; heard < battle.log.length; heard++) {
      const e = battle.log[heard]!;
      if (phase !== 'lobby') stop = Math.max(stop, (HOLD[e.kind] ?? 0) * (e.size > 0.9 ? 1 : 0.4));
    }
    while (rest >= DT) {
      rest -= DT;
      if (phase === 'lobby') battle.idle(DT);
      else if (phase === 'results') continue;
      else {
        battle.step(DT, new Map(battle.fighters.map((f) => [f.who.id, phase === 'fight' ? read(f) : REST])));
        if (phase === 'fight' && battle.over) finish();
      }
    }
    if (phase === 'after' && (after += dt) > 4.5) showResults();
    if (phase === 'results') reveal(dt);
    if (ears && (phase === 'fight' || phase === 'after')) ears.listen(sound.desk);
    if (sound.desk) band.tick(sound.desk, phase === 'fight' && !battle.show && battle.clock > LONG - 30 ? 1.15 : 1);
    air.tick(sound.desk, phase === 'fight' || phase === 'after' ? battle.place : null);
    scene.render(dt);
    if (phase !== 'fight') {
      if (count.textContent) count.textContent = '';
      return;
    }
    const c = battle.countdown;
    const text = c > 3 ? '' : c > 0 ? String(Math.ceil(c)) : battle.clock < 0.8 ? 'Los!' : '';
    if (count.textContent !== text) {
      count.textContent = text;
      if (text) ears?.say(sound.desk, text === 'Los!' ? 'go' : 'count');
    }
    if (c <= 0) band.song(song());
    drawHud();
    for (const w of who) {
      if (w.id < 0) continue;
      const v = JSON.stringify(viewFor(w.id));
      if (sent.get(w.id) === v) continue;
      sent.set(w.id, v);
      ctx.refresh(w.id);
    }
  }

  function viewFor(id: number): HeroesView {
    if (phase === 'lobby') return { phase, hero: heroOf(id), taken: taken(id), mode, place, villain, want: wants.has(id), bots: botsView() };
    const w = who.find((x) => x.id === id);
    if (!w) return { phase: 'watch' };
    const f = battle.fighters.find((x) => x.who.id === id);
    if (phase === 'after' || phase === 'results') {
      const place = f ? ranking().indexOf(f) + 1 : 0;
      const won = battle.winner === 'heroes' ? w.hero >= 0 : battle.winner === 'villain' ? w.hero < 0 : battle.winner === f;
      return { phase: 'results', title: won ? 'Gewonnen!' : battle.mode === 'ffa' ? `Platz ${place}` : 'Verloren!', text: w.hero < 0 || !f ? headline() : battle.mode === 'ffa' ? kos(f.kos) : `Platz ${place} im Team`, award: (f && prizes.get(f)) ?? null, facts: f ? [['Schaden ausgeteilt', String(Math.round(f.dealt))], ['Schaden eingesteckt', String(Math.round(f.stat.taken))], ['K. o. geschlagen', String(f.kos)], ['Selbst k. o.', String(f.falls)], ['Härtester Treffer', String(Math.round(f.stat.best))], ...(f.sort === 'hero' ? [['Voll aufgeladen', String(f.stat.full)], ['Ultimates', String(f.stat.ults)], ['Lichter geleert', String(f.stat.lights)], ...(battle.mode === 'boss' ? [['Kombinationen', String(f.stat.combos)], ['Geholfen', String(f.stat.saves)]] : [])] : [])] as [string, string][] : [] };
    }
    if (!f) return { phase: 'watch' };
    const ult = Math.floor(f.ult / 4) * 4;
    const c = f.act && !f.act.done ? charged(f) : 0;
    const charge = c >= 1 ? 2 : c > 0 ? 1 : 0;
    if (f.sort === 'villain') return { phase: 'villain', id: battle.villain, act: battle.show!.act, charge, ult, ready: f.cool <= 0, light: !!f.light, waits: Object.fromEntries(Object.entries(battle.show!.wait).map(([k, t]) => [k, t > 0 && !(k === 'spin' && battle.show!.reel)])), stop: battle.show!.reel && !battle.show!.reel.stop ? 'spin' : null };
    const lit = battle.fighters.find((e) => e.mark && e.mark.by !== f && !e.numb && e.team !== f.team && gap(e, f) < 16);
    return {
      phase: 'fight', hero: w.hero, state: f.state, held: battle.show?.held?.f === f, ult, ready: f.cool <= 0, carry: !!f.carry, charge, lost: f.lost > 0 ? f.hero!.metal! : null, light: !!f.light,
      combo: lit && f.cool <= 0 ? COMBOS[combo(lit.mark!.kind, f.hero!.kind)].name : null,
      help: battle.mode === 'boss' && battle.fighters.some((e) => e !== f && e.sort === 'hero' && e.state === 'ko'),
      wait: f.state === 'ko' ? Math.ceil(f.t) : 0,
    };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: unknown; i?: unknown; b?: unknown; m?: unknown; n?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const boss = id === ctx.leader();
      if (phase === 'lobby') {
        if (m.t === 'hero' && Number.isInteger(m.i) && HEROES[m.i as number] && !taken(id).includes(m.i as number)) chosen.set(id, m.i as number);
        if (m.t === 'want') wants[wants.has(id) ? 'delete' : 'add'](id);
        if (boss && m.t === 'mode' && (m.m === 'ffa' || m.m === 'boss')) mode = m.m;
        if (boss && m.t === 'place' && (m.m === 'random' || PLACE_IDS.includes(m.m as PlaceId))) place = m.m as Choice;
        if (boss && m.t === 'villain' && (m.m === 'cpu' || m.m === 'human')) villain = m.m;
        if (boss && m.t === 'bots') {
          bots = cleanBots(m.n) ?? bots;
          // „Auto“ and the same number look alike on the big screen, but not on the phone.
          ctx.refresh();
        }
        if (boss && m.t === 'start') return begin();
        return showLobby();
      }
      if (phase === 'results') {
        if (!boss) return;
        if (m.t === 'again') toLobby();
        if (m.t === 'menu') ctx.end();
        return;
      }
      if (!who.some((w) => w.id === id)) return;
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { x: 0, z: 0, taps: [], held: new Set() }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) [p.x, p.z] = s;
      }
      if (m.t === 'tap' && BUTTONS.includes(m.b as Button)) {
        if (p.taps.length < 4) p.taps.push(m.b as Button);
        p.held.add(m.b as Button);
      }
      if (m.t === 'up') p.held.delete(m.b as Button);
    },
    playersChanged() {
      if (phase === 'lobby') return showLobby();
      for (const w of who) {
        if (w.id < 0) continue;
        w.human = !!ctx.players().find((x) => x.id === w.id)?.connected;
        if (!w.human) pads.delete(w.id);
      }
    },
    view: viewFor,
    destroy() {
      cancelAnimationFrame(frame);
      band.stop();
      air.stop();
      unwatch();
      removeEventListener('keydown', onKey);
      scene.destroy();
    },
  };
}
