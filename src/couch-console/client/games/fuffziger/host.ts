import '../wrestle/wrestle.css';
import './fuffziger.css';
import { h, pawn } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { Band } from '../wrestle/music.ts';
import { awards } from './awards.ts';
import { EXITS, PLACES, WCS } from './museum.ts';
import { Noisemaker, TUNES, type NoiseName } from './noises.ts';
import { cleanSheet, drawMotif, drawSheet, MOTIFS } from './paintings.ts';
import { Scene } from './scene.ts';
import { ARRESTS, cleanStick, drawGuards, DT, guardsFor, Museum, placeAt, REST, type Forgery, type Happening, type Input, type Thief } from './sim.ts';
import { clock, type Award, type FuffView, type MapView } from './view.ts';

const MAX = 8;
const MIN = 3;
/** Time to read on the phone who one is. */
const BRIEF = 9;
const LAST_MINUTE = 60;

interface Pad { x: number; z: number; main: boolean; second: boolean; mainTaps: number; secondTaps: number }

// For the whole evening, until the page is loaded anew.
const guarded = new Map<number, number>();
const wins = new Map<number, number>();

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: FuffView['phase'] = 'lobby';
  let museum = new Museum([], []);
  let prizes = new Map<number, Award>();
  let left = 0;
  let over = 0;
  let wail = 0;
  let lastTick = 0;
  const pads = new Map<number, Pad>();
  const sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;
  let talk = 0;
  const panel = h('div.panel');
  const count = h('div.count', { 'aria-live': 'assertive' });
  const news = h('p.ff-news', { 'aria-live': 'polite' });
  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  const time = h('b.ff-time');
  const loot = h('div.ff-loot');
  const strikes = h('div.ff-strikes');
  ctx.root.append(h('div.fuffziger', null, scene.el, panel, news), count, hint, mute);

  const noises = new Noisemaker();
  const band = new Band(TUNES);
  const play = (name: NoiseName) => sound.desk && noises.play(sound.desk, name);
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

  function toLobby() {
    phase = 'lobby';
    museum = new Museum([], []);
    scene.load(museum);
    band.song('vernissage');
    pads.clear();
    say('');
    showLobby();
    ctx.refresh();
  }
  function showLobby() {
    const people = here();
    const boss = ctx.players().find((p) => p.id === ctx.leader());
    const g = guardsFor(people.length);
    panel.className = 'panel lobby';
    panel.replaceChildren(
      h('h1', null, 'Falscher Fuffziger'),
      h('p.where', null, h('b', null, 'Museum für Gestohlene Kunst'), 'Diebe tauschen Originale gegen selbst gemalte Kopien. Nur ihr Handy verrät ihnen, welcher Gast sie sind.'),
      h('p.how', null, people.length < MIN ? `Noch ${MIN - people.length === 1 ? '1 Person' : `${MIN - people.length} Personen`} bis zur Eröffnung.` : `${boss?.name ?? 'Jemand'} startet.`,
        h('small', null, `${g === 1 ? '1 Wache' : `${g} Wachen`} gegen ${Math.max(0, people.length - g)} Diebe. Ausgelost wird jede Runde neu.`)),
    );
  }

  function begin() {
    const people = here();
    if (people.length < MIN) return;
    const guards = drawGuards(people.map((p) => p.id), guarded, Math.random);
    for (const id of guards) guarded.set(id, (guarded.get(id) ?? 0) + 1);
    museum = new Museum(people.map(({ id, name, color }) => ({ id, name, color })), guards);
    scene.load(museum);
    pads.clear();
    sent.clear();
    phase = 'brief';
    left = BRIEF;
    over = 0;
    band.song('zehen');
    play('start');
    panel.className = 'panel ff-brief';
    panel.replaceChildren(
      h('h1', null, 'Schaut auf euer Handy!'),
      h('p', null, h('b', null, museum.guards.map((g) => g.who.name).join(' und ')), museum.guards.length > 1 ? ' halten Wache.' : ' hält Wache.'),
      h('p', null, `Die Diebe brauchen ${museum.goal} Originale.`));
    ctx.refresh();
  }
  function open() {
    phase = 'play';
    museum.waiting = false;
    count.textContent = '';
    pads.clear();
    panel.className = 'panel ff-hud';
    panel.replaceChildren(loot, time, strikes);
    hud();
    ctx.refresh();
  }
  const dots = (n: number, of: number) => Array.from({ length: of }, (_, i) => h(`i${i < n ? '.on' : ''}` as 'i'));
  let shownHud = '';
  function hud() {
    const now = clock(Math.ceil(museum.time));
    if (time.textContent !== now) time.textContent = now;
    time.classList.toggle('hurry', museum.time < LAST_MINUTE);
    const key = `${museum.out} ${museum.strikes} ${museum.goal}`;
    if (key === shownHud && loot.childElementCount) return;
    shownHud = key;
    loot.replaceChildren(h('span', null, 'Gestohlen'), ...dots(museum.out, museum.goal));
    strikes.replaceChildren(h('span', null, 'Fehlgriffe'), ...dots(museum.strikes, ARRESTS));
  }
  function say(text: string) {
    news.textContent = text;
    talk = text ? 4 : 0;
  }

  function finish() {
    const e = museum.ending!;
    for (const t of museum.thieves) if (e.winner === 'thieves') wins.set(t.who.id, (wins.get(t.who.id) ?? 0) + 1);
    for (const g of museum.guards) if (e.winner === 'guards') wins.set(g.who.id, (wins.get(g.who.id) ?? 0) + 1);
    prizes = awards(museum);
    band.song('vernissage');
    if (sound.desk) band.jingle(sound.desk, 'champion');
    count.textContent = '';
    count.classList.remove('long');
    say('');
    if (museum.forgeries.length) showGallery();
    else showResults();
  }
  const title = () => h('header', null, h('h1', null, museum.ending!.winner === 'thieves' ? 'Die Diebe gewinnen!' : 'Die Wache gewinnt!'), h('p', null, museum.ending!.why));
  function picture(draw: (g: CanvasRenderingContext2D) => void, label: string) {
    const c = h('canvas', { width: 800, height: 600, role: 'img', 'aria-label': label });
    draw(c.getContext('2d')!);
    return c;
  }
  function showGallery() {
    phase = 'gallery';
    // The last ones, should there be very many.
    const all: Forgery[] = museum.forgeries.slice(-8);
    panel.className = 'panel results ff-gallery';
    panel.replaceChildren(title(),
      h('ul', { 'data-n': all.length }, all.map((f, i) => {
        const m = MOTIFS[f.motif]!;
        return h('li', { style: { 'animation-delay': `${0.3 + i * 0.35}s` } },
          h('div', null, picture((g) => drawMotif(g, m), `Original: ${m.name}`), picture((g) => drawSheet(g, f.sheet), `Fälschung von ${f.by.name}`)),
          h('p', null, h('b', null, m.name), h('small', null, `${m.by} / ${f.by.name}`)),
          h('strong', null, `${Math.round(f.like * 100)} %`));
      })));
    ctx.refresh();
  }
  function showResults() {
    phase = 'results';
    panel.className = 'panel results ff-results';
    const people = [...museum.guards.map((g) => ({ who: g.who, role: 'Wache' })), ...museum.thieves.map((t) => ({ who: t.who, role: t.caught ? 'Dieb, gefasst' : 'Dieb' }))];
    panel.replaceChildren(title(),
      h('ol', null, people.map(({ who, role }, i) => h('li', { style: { 'animation-delay': `${i * 90}ms` } }, pawn(who.color), h('div', null, h('b', null, who.name), h('small', null, role)),
        h('div', null, h('b', null, prizes.get(who.id)?.name ?? ''), h('small', null, prizes.get(who.id)?.why ?? '')), h('em', null, (({ n }) => (n === 1 ? '1 Sieg' : `${n} Siege`))({ n: wins.get(who.id) ?? 0 }))))),
      h('p', null, 'Weiter geht es auf dem Handy.'));
    ctx.refresh();
  }

  const reading = (p: Pad): Input => ({ x: p.x, z: p.z, main: p.main, second: p.second, mainTap: p.mainTaps > 0, secondTap: p.secondTaps > 0 });
  const NEWS: Partial<Record<Happening, string>> = {
    out: 'Ein Original ist draußen!',
    innocent: 'Falscher Verdacht! Panik im Museum!',
    forgery: 'Fälschung entdeckt! Die Ausgänge sind zu.',
    genuine: 'Falscher Alarm. Das Bild ist echt.',
  };
  function listen(dt: number) {
    for (const e of museum.events.splice(0)) {
      scene.hear(e);
      if (phase !== 'play') continue;
      play(e.kind as NoiseName);
      if (e.kind === 'caught') say(`${museum.thieves.find((t) => t.who.id === e.who)?.who.name ?? 'Jemand'} war ein Dieb und spukt jetzt weiter.`);
      else if (NEWS[e.kind]) say(NEWS[e.kind]!);
    }
    wail -= dt;
    if (museum.locked > 0 && wail < 0) {
      wail = 0.55;
      play('siren');
    }
    if (talk > 0 && (talk -= dt) <= 0) say('');
  }

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    if (phase === 'brief') {
      left -= dt;
      const n = Math.ceil(left);
      const text = n <= 3 && n > 0 ? String(n) : '';
      if (count.textContent !== text) {
        count.textContent = text;
        if (text) play('tick');
      }
      if (left <= 0) open();
    }
    if (phase === 'lobby' || phase === 'brief' || phase === 'play') {
      for (rest += dt; rest >= DT; rest -= DT) {
        museum.step(DT, new Map([...pads].map(([id, p]) => [id, reading(p)])));
        // Every tap counts once.
        for (const p of pads.values()) {
          p.mainTaps = Math.max(0, p.mainTaps - 1);
          p.secondTaps = Math.max(0, p.secondTaps - 1);
        }
      }
      listen(dt);
    }
    // The lobby is open for as long as it takes.
    if (phase === 'play') {
      hud();
      if (museum.time < LAST_MINUTE && !museum.ending) {
        band.song('feierabend');
        const s = Math.ceil(museum.time);
        if (s <= 10 && s !== lastTick) play('tick');
        lastTick = s;
      }
      if (museum.ending) {
        if (!over) {
          band.song(null);
          count.classList.add('long');
          count.textContent = museum.ending.winner === 'thieves' ? 'Kunstraub!' : 'Erwischt!';
          say(museum.ending.why);
        }
        if ((over += dt) > 3.5) finish();
      }
    }
    if (sound.desk) band.tick(sound.desk);
    if (phase !== 'gallery' && phase !== 'results') scene.render(dt);
    if (phase === 'play') tellPhones(t);
  }
  /** Phones hear about changes only, and not 60 times a second. */
  let told = 0;
  function tellPhones(t: number) {
    if (t - told < 110) return;
    told = t;
    for (const p of ctx.players()) {
      const v = viewFor(p.id);
      // What is painted comes from the phone; it need not go back with every line.
      const key = JSON.stringify(v, (k, x) => (k === 'sheet' && v.phase === 'play' && v.role === 'easel' ? 0 : x));
      if (sent.get(p.id) === key) continue;
      sent.set(p.id, key);
      ctx.refresh(p.id);
    }
  }

  const spot = (a: { x: number; z: number }): [number, number] => [Math.round(a.x * 10) / 10, Math.round(a.z * 10) / 10];
  function thiefView(t: Thief): FuffView {
    const g = t.guest;
    if (g.at === 'wc') return { phase: 'play', role: 'easel', motif: t.photo === null ? null : museum.places[t.photo]!.motif, page: t.page, sheet: t.sheet };
    const free = PLACES.filter((_, i) => !museum.places[i]!.fake);
    const to = t.loot !== null ? EXITS : t.fake ? [PLACES[t.fake.place]!] : t.photo !== null ? WCS.map((w) => w.door) : free;
    const taken = t.fake && museum.places[t.fake.place]!.fake;
    const hint = g.at === 'outside' ? 'Kurz draußen. Gleich bist du wieder drin.'
      : t.loot !== null ? (museum.locked > 0 ? 'Die Ausgänge sind zu. Ruhig bleiben!' : 'Bring das Original zum Ausgang.')
      : taken ? 'Da war jemand schneller. Wirf die Kopie dort weg.'
      : t.fake ? 'Zurück zum Bild und tauschen.'
      : t.photo !== null ? 'Ab aufs WC und abmalen.'
      : 'Such dir ein Bild und fotografiere es.';
    const map: MapView = {
      me: g.at === 'hall' ? spot(g) : null,
      mates: museum.thieves.filter((x) => x !== t && !x.caught && x.guest.at === 'hall').map((x) => ({ color: x.who.color, at: spot(x.guest) })),
      gone: museum.places.flatMap((p, i) => (p.fake ? [i] : [])),
      to: to.map(spot),
    };
    return { phase: 'play', role: 'thief', look: g.look, offer: museum.offer(t.who.id), bar: bar(t.who.id), hint: museum.panic > 0 ? 'Panik! Jetzt fällt Rennen nicht auf.' : hint, loud: museum.panic > 0 || (t.loot !== null && museum.locked > 0), map };
  }
  const bar = (id: number) => Math.round(museum.progress(id) * 10) / 10;
  function viewFor(id: number): FuffView {
    if (phase === 'lobby') return { phase, n: here().length, guards: guardsFor(here().length), enough: here().length >= MIN };
    const [t, g] = [museum.thief(id), museum.guard(id)];
    if (phase === 'brief') return { phase, role: t ? 'thief' : g ? 'guard' : 'ghost', look: t?.guest.look, mates: t ? museum.thieves.filter((x) => x !== t).map((x) => x.who.name) : [], guards: museum.guards.map((x) => x.who.name), goal: museum.goal };
    if (phase === 'gallery' || phase === 'results') {
      const side = g ? 'guards' : museum.thieves.some((x) => x.who.id === id) ? 'thieves' : null;
      return { phase, won: side === museum.ending!.winner, ending: museum.ending!, award: prizes.get(id) ?? null };
    }
    if (t) return thiefView(t);
    if (g) {
      const p = museum.places[placeAt(g, 3, 1.9)];
      const hint = museum.locked > 0 ? 'Die Ausgänge sind zu. Wer hat das Original?' : museum.panic > 0 ? 'Panik! Wer rennt absichtlich?' : p ? 'Echt oder falsch?' : 'Wer benimmt sich komisch?';
      return { phase: 'play', role: 'guard', offer: museum.offer(id), bar: bar(id), hint, loud: museum.locked > 0 || museum.panic > 0, target: g.target?.look ?? null, strikes: museum.strikes, picture: !p ? null : p.fake ? { sheet: p.fake.sheet } : { motif: p.motif } };
    }
    return { phase: 'play', role: 'ghost', offer: museum.offer(id), hint: museum.ghost(id) ? 'Du spukst. Hilf den Dieben mit Dunkelheit.' : 'Gleich geht es los.' };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: unknown; b?: unknown; sheet?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const boss = id === ctx.leader();
      if (phase === 'lobby') {
        if (boss && m.t === 'start') begin();
        return;
      }
      if (phase === 'gallery') {
        if (boss && m.t === 'next') showResults();
        return;
      }
      if (phase === 'results') {
        if (!boss) return;
        if (m.t === 'again') (here().length < MIN ? toLobby : begin)();
        if (m.t === 'menu') ctx.end();
        return;
      }
      if (phase !== 'play') return;
      if (m.t === 'draft' || m.t === 'done') {
        const s = cleanSheet(m.sheet);
        if (s && m.t === 'draft') museum.paint(id, s);
        if (s && m.t === 'done') museum.finish(id, s);
        return;
      }
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { ...REST, mainTaps: 0, secondTaps: 0 }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) Object.assign(p, s);
      }
      if (m.t !== 'key') return;
      if (m.b === 'main') Object.assign(p, { main: true, mainTaps: 1 });
      if (m.b === 'mainUp') p.main = false;
      if (m.b === 'second') Object.assign(p, { second: true, secondTaps: 1 });
      if (m.b === 'secondUp') p.second = false;
    },
    playersChanged() {
      if (phase === 'lobby') showLobby();
      if (phase === 'brief' || phase === 'play') {
        const all = ctx.players();
        for (const { who } of [...museum.thieves, ...museum.guards, ...museum.ghosts]) {
          const p = all.find((x) => x.id === who.id);
          if (p?.connected) continue;
          pads.delete(who.id);
          if (p) museum.away(who.id);
          else museum.leave(who.id);
        }
        for (const p of here()) if (!museum.thieves.some((t) => t.who.id === p.id)) museum.haunt({ id: p.id, name: p.name, color: p.color });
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
