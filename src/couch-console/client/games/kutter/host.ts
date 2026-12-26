import '../wrestle/wrestle.css';
import './kutter.css';
import { h, pawnHex, PAWNS } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import { cleanBots, computers, howMany, type Bots, type BotsView } from '../bots.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { Band } from '../wrestle/music.ts';
import { awards } from './awards.ts';
import { helpers } from './bots.ts';
import { CHARS } from './chars.ts';
import { portrait } from './faces.ts';
import { CHECKPOINT, GOAL, START } from './land.ts';
import { Noisemaker, TUNES, type NoiseName } from './noises.ts';
import { Scene } from './scene.ts';
import { cleanStick, DT, REST, Trip, type Input } from './sim.ts';
import { clock, type Award, type KutterView } from './view.ts';

const MAX = 8;
const BOTS = ['Knut', 'Olga', 'Hansi', 'Frieda', 'Emil', 'Trude', 'Willi'];
/** Birds that everybody hears when it happens to them. */
const LOUD = ['tumble', 'throw', 'ring', 'grab'];

interface Pad { x: number; z: number; main: boolean; second: boolean; mainTaps: number; secondTaps: number; exit: boolean }

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
let bots: Bots = 'auto';

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: 'lobby' | 'play' | 'arrived' | 'results' = 'lobby';
  let trip = new Trip([]);
  let minds = helpers();
  let lineup = '';
  let after = 0;
  let prizes = new Map<number, Award>();
  const pads = new Map<number, Pad>();
  const sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;
  let chug = 0;
  let hiss = 0;
  const panel = h('div.panel');
  const count = h('div.count', { 'aria-live': 'assertive' });
  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  const boat = h('i.boat');
  const time = h('b');
  const tip = h('p.tip');
  ctx.root.append(h('div.kutter', null, scene.el, panel), count, hint, mute);

  const noises = new Noisemaker();
  const band = new Band(TUNES);
  const play = (name: NoiseName | number) => sound.desk && noises.play(sound.desk, name);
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
  function charOf(id: number) {
    let c = chosen.get(id);
    if (c === undefined) {
      // Whoever comes gets the bird that is the rarest so far.
      const used = here().map((p) => chosen.get(p.id));
      const often = CHARS.map((_, i) => used.filter((u) => u === i).length);
      chosen.set(id, (c = often.indexOf(Math.min(...often))));
    }
    return c;
  }
  const who = (p: { id: number; name: string; color: number }) => ({ id: p.id, name: p.name, color: p.color, char: charOf(p.id) });

  function botsView(): BotsView {
    const max = MAX - here().length;
    return { want: bots, n: howMany(bots, { auto: 0, min: 0, max }), min: 0, max, note: 'Computer schieben, kurbeln und flicken. Sie steuern nur, wenn es niemand tut. Auto heißt hier: keine.' };
  }

  function toLobby() {
    phase = 'lobby';
    band.song('hafen');
    lineup = '';
    count.textContent = '';
    pads.clear();
    showLobby();
    ctx.refresh();
  }
  function showLobby() {
    const people = here();
    const key = JSON.stringify([botsView().n, people.map((p) => [p.id, p.name, p.color, charOf(p.id)])]);
    if (key === lineup) return;
    lineup = key;
    trip = new Trip(people.map(who));
    // In front of the cutter, looking at the sofa.
    trip.birds.forEach((b, i) => {
      const n = people.length;
      Object.assign(b, { x: trip.boat.x + (i - (n - 1) / 2) * Math.min(1.6, 9 / n), z: 3.1 + (n > 5 && i % 2 ? 0.9 : 0), heading: 1.15 });
    });
    scene.lobby = true;
    const boss = ctx.players().find((p) => p.id === ctx.leader());
    panel.className = 'panel lobby';
    panel.replaceChildren(
      h('h1', null, 'Kutter über Land'),
      h('p.where', null, h('b', null, 'Die Düne'), 'Der alte Kutter muss zurück ans Meer. Alle packen an, niemand hat eine feste Aufgabe.'),
      h('p.how', null, 'Such dir auf dem Handy einen Vogel aus.', h('br'), `${boss?.name ?? 'Jemand'} startet.`, h('small', null, computers(botsView().n, 'packt mit an', 'packen mit an'))),
    );
  }

  function begin() {
    const people = here();
    if (!people.length) return;
    const colors = PAWNS.map((_, i) => i).filter((c) => !people.some((p) => p.color === c));
    const crew = Array.from({ length: botsView().n }, (_, i) => ({ id: -1 - i, name: BOTS[i]!, color: colors[i]!, char: (people.length + i) % CHARS.length }));
    trip = new Trip([...people.map(who), ...crew]);
    minds = helpers();
    pads.clear();
    sent.clear();
    scene.lobby = false;
    phase = 'play';
    after = 0;
    band.song('duene');
    play('reset');
    const at = (x: number) => `${((x - START) / (GOAL - START)) * 100}%`;
    panel.className = 'panel way';
    panel.replaceChildren(h('div.route', null, h('b', null, 'Düne'), h('div.line', null, h('i.flag', { style: { left: at(CHECKPOINT) } }), boat), time), tip);
    ctx.refresh();
  }

  function arrive() {
    phase = 'arrived';
    after = 0;
    band.song(null);
    if (sound.desk) band.jingle(sound.desk, 'champion');
    tip.textContent = '';
    count.textContent = 'Geschafft!';
    count.classList.add('long');
    ctx.refresh();
  }
  function showResults() {
    phase = 'results';
    count.textContent = '';
    band.song('hafen');
    prizes = awards(trip.birds);
    panel.className = 'panel results';
    panel.replaceChildren(
      h('h1', null, `Die Düne in ${clock(trip.time)}`),
      h('ol', null, trip.birds.map((b, i) => h('li', { style: { '--pawn': pawnHex(b.who.color), 'animation-delay': `${i * 90}ms` } }, portrait(b.who.color, b.who.char), h('span', null, b.who.name), h('b', null, prizes.get(b.who.id)!.name), h('small', null, prizes.get(b.who.id)!.why)))),
      h('p', null, 'Weiter geht es auf dem Handy.'),
    );
    ctx.refresh();
  }

  function step() {
    const helping = phase === 'play' ? minds(trip) : null;
    trip.step(DT, trip.birds.map((b) => (helping ? helping.get(b.who.id) ?? reading(b.who.id) : REST)));
  }
  const reading = (id: number): Input => {
    const p = pads.get(id);
    return p ? { x: p.x, z: p.z, main: p.main, second: p.second, mainTap: p.mainTaps > 0, secondTap: p.secondTaps > 0, exit: p.exit } : REST;
  };
  function listen(dt: number) {
    for (const e of trip.events.splice(0)) {
      scene.hear(e);
      play(e.kind);
      if (e.char !== undefined && LOUD.includes(e.kind)) play(e.char);
    }
    const b = trip.boat;
    // The engine: quicker with speed, slow and heavy when it struggles.
    chug -= dt * (b.gas ? 3.2 + Math.abs(b.v) * 1.5 : 1.3);
    if (chug < 0) {
      chug = 1;
      play('chug');
      if (b.gas && Math.abs(b.v) < 0.3) play('slip');
    }
    hiss -= dt;
    if (hiss < 0) {
      hiss = 0.55;
      if (b.leaks.length) play('hiss');
      if (trip.anchors.some((a) => a.power > 0.4)) play('creak');
    }
  }

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    const inputs = trip.birds.map((b) => (phase === 'play' ? reading(b.who.id) : REST));
    if (phase !== 'lobby') {
      for (rest += dt; rest >= DT; rest -= DT) {
        step();
        // Every tap counts once.
        for (const p of pads.values()) {
          p.mainTaps = Math.max(0, p.mainTaps - 1);
          p.secondTaps = Math.max(0, p.secondTaps - 1);
          p.exit = false;
        }
      }
      if (phase !== 'results') listen(dt);
    }
    if (phase === 'play' && trip.done) arrive();
    if (phase === 'arrived' && (after += dt) > 4) showResults();
    if (sound.desk) band.tick(sound.desk);
    scene.render(dt, trip, inputs);
    if (phase !== 'play') return;
    boat.style.left = `${Math.min(100, Math.max(0, ((trip.boat.x - START) / (GOAL - START)) * 100))}%`;
    const now = clock(trip.time);
    if (time.textContent !== now) time.textContent = now;
    const help = trip.tip();
    if (tip.textContent !== help) tip.textContent = help;
    // Phones hear about changes only, not 60 times a second.
    for (const b of trip.birds) {
      if (b.who.id < 0) continue;
      const v = JSON.stringify(viewFor(b.who.id));
      if (sent.get(b.who.id) === v) continue;
      sent.set(b.who.id, v);
      ctx.refresh(b.who.id);
    }
  }

  function viewFor(id: number): KutterView {
    const b = trip.birds.find((x) => x.who.id === id);
    if (phase === 'lobby' || !b) return { phase: 'lobby', char: charOf(id), bots: botsView() };
    if (phase === 'results') return { phase, char: b.who.char, time: clock(trip.time), award: prizes.get(id)! };
    const loud = b.mode === 'held' || b.mode === 'tumble' || !!trip.boat.tipped;
    const hint = trip.boat.tipped ? 'Der Kutter liegt auf der Seite. Hin und aufrichten!'
      : b.mode === 'held' ? 'Jemand trägt dich!'
      : b.mode === 'ring' ? 'Der Rettungsring bringt dich zurück.'
      : b.mode === 'tumble' ? 'Autsch!'
      : b.mode === 'winch' ? (trip.anchors.some((a) => a.at === 'set') ? 'Gleichmäßig drücken, nicht hämmern.' : 'Mit dem Stick zielen.')
      : b.mode === 'helm' ? 'Oben und unten lenkt. Links und Gas fährt zurück.'
      : b.carry && 'kind' in b.carry ? (b.carry.kind === 'plank' ? 'Leg die Planke vor die Räder.' : 'Trag den Anker weit nach vorn.')
      : '';
    return { phase: 'play', char: b.who.char, mode: b.mode, offer: trip.offer(b), hint, loud };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: unknown; i?: unknown; b?: unknown; n?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const boss = id === ctx.leader();
      if (phase === 'lobby') {
        if (m.t === 'char' && Number.isInteger(m.i) && CHARS[m.i as number]) {
          if (chosen.get(id) !== m.i) play(m.i as number);
          chosen.set(id, m.i as number);
          showLobby();
          ctx.refresh(id);
        }
        if (boss && m.t === 'bots') {
          bots = cleanBots(m.n) ?? bots;
          showLobby();
          ctx.refresh();
        }
        if (boss && m.t === 'start') begin();
        return;
      }
      if (phase === 'results') {
        if (!boss) return;
        if (m.t === 'again') toLobby();
        if (m.t === 'menu') ctx.end();
        return;
      }
      if (!trip.birds.some((b) => b.who.id === id)) return;
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { x: 0, z: 0, main: false, second: false, mainTaps: 0, secondTaps: 0, exit: false }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) Object.assign(p, s);
      }
      if (m.t !== 'key') return;
      if (m.b === 'main') Object.assign(p, { main: true, mainTaps: Math.min(2, p.mainTaps + 1) });
      if (m.b === 'mainUp') p.main = false;
      if (m.b === 'second') Object.assign(p, { second: true, secondTaps: Math.min(2, p.secondTaps + 1) });
      if (m.b === 'secondUp') p.second = false;
      if (m.b === 'exit') p.exit = true;
    },
    playersChanged() {
      if (phase === 'lobby') return showLobby();
      if (phase !== 'play') return;
      // Whoever comes later floats in on a lifebuoy; whoever is away sleeps on deck.
      for (const p of here()) {
        if (trip.birds.some((b) => b.who.id === p.id)) continue;
        // On a full cutter a computer makes room.
        const spare = trip.birds.findLast((b) => b.who.id < 0);
        if (trip.birds.length >= MAX && spare) trip.leave(spare.who.id);
        if (trip.birds.length < MAX) trip.join(who(p));
      }
      for (const b of trip.birds) {
        if (b.who.id < 0) continue;
        const on = !!ctx.players().find((p) => p.id === b.who.id)?.connected;
        if (!on) pads.delete(b.who.id);
        trip.sleep(b.who.id, !on);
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
