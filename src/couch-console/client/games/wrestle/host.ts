import './wrestle.css';
import { h, pawnHex, PAWNS } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import { cleanBots, computers, howMany, type Bots, type BotsView } from '../bots.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { ARENAS } from './arenas.ts';
import { brain } from './bots.ts';
import { CHARS } from './chars.ts';
import { Ears, type Cue } from './ears.ts';
import { portrait } from './faces.ts';
import { Match } from './match.ts';
import { Band } from './music.ts';
import { Scene } from './scene.ts';
import { cleanStick, Fight, REST, type Fighter, type Input, type Who } from './sim.ts';
import { SONGS, type JingleName, type SongName } from './songs.ts';
import { Speaker } from './sounds.ts';
import { wonRounds, type WrestleView } from './view.ts';

const DT = 1 / 60;
const MAX = 8;
/** Unless the leader wants it otherwise, computers join until there are this many. */
const CROWD = 4;
const BUTTONS = ['punch', 'grab', 'jump', 'special'] as const;
type Button = (typeof BUTTONS)[number];
const BOTS = ['Knut', 'Olga', 'Hansi', 'Frieda', 'Emil', 'Trude', 'Willi'];

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
let map = -1;
let bots: Bots = 'auto';

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;

export default function create(ctx: HostCtx): HostGame {
  const scene = new Scene();
  let phase: 'lobby' | 'fight' | 'after' | 'results' = 'lobby';
  let fight: Fight;
  let who: Who[] = [];
  let match = new Match([]);
  let minds: ReturnType<typeof brain>[] = [];
  const pads = new Map<number, { x: number; z: number; taps: Button[] }>();
  let lastMap = -1;
  /** Seconds since the round was over. */
  let after = 0;
  let lineup = '';
  const sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;
  const count = h('div.count', { 'aria-live': 'assertive' });
  const panel = h('div.panel');
  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  ctx.root.append(scene.el, panel, count, hint, mute);

  const speaker = new Speaker();
  const band = new Band(SONGS);
  let ears: Ears;
  const play = (cue: Cue) => sound.desk && speaker.play(sound.desk, cue);
  const say = (name: 'count' | 'gong' | 'final') => play({ name, x: 0, size: 1 });
  const jingle = (name: JingleName) => sound.desk && band.jingle(sound.desk, name);
  function showSound() {
    hint.hidden = sound.state !== 'locked';
    mute.hidden = sound.state === 'locked' || sound.state === 'none';
    mute.textContent = sound.state === 'muted' ? 'Ton an' : 'Ton aus';
  }
  const unwatch = sound.watch(showSound);
  const onKey = (e: KeyboardEvent) => {
    // The very first key only wakes the sound.
    if (e.key.toLowerCase() === 'm' && !e.repeat && sound.desk && !document.querySelector('dialog')) sound.toggle();
  };
  addEventListener('keydown', onKey);
  sound.wake();
  showSound();

  const here = () => ctx.players().filter((p) => p.connected).slice(0, MAX);
  /** Newcomers get someone nobody has yet. */
  function charOf(id: number) {
    let c = chosen.get(id);
    if (c === undefined) {
      const used = here().map((p) => chosen.get(p.id));
      const free = CHARS.map((_, i) => i).filter((i) => !used.includes(i));
      chosen.set(id, (c = pick(free.length ? free : CHARS.map((_, i) => i))));
    }
    return c;
  }
  const arena = (i: number) => ARENAS[i]!;
  function botsView(): BotsView {
    const n = here().length;
    const o = { auto: CROWD - n, min: n === 1 ? 1 : 0, max: MAX - n };
    return { want: bots, n: howMany(bots, o), min: o.min, max: o.max, note: o.min ? 'Allein brauchst du mindestens einen Gegner.' : 'Auto füllt auf vier Kämpfer auf.' };
  }

  function toLobby() {
    phase = 'lobby';
    band.song('lobby');
    lineup = '';
    count.textContent = '';
    showLobby();
    ctx.refresh();
  }
  /** Everyone stands on the map that is chosen, and changes clothes as they like. */
  function showLobby() {
    const people = here();
    const key = JSON.stringify([map, botsView().n, people.map((p) => [p.id, p.name, p.color, charOf(p.id)])]);
    if (key === lineup) return;
    lineup = key;
    fight = new Fight(arena(Math.max(0, map)), people.map((p) => ({ id: p.id, name: p.name, color: p.color, human: true, char: charOf(p.id) })));
    fight.fighters.forEach((f, i) => {
      // In one or two rows, looking at the sofa.
      const rows = people.length > 4 ? 2 : 1;
      const per = Math.ceil(people.length / rows);
      const row = Math.floor(i / per);
      const inRow = row ? people.length - per : per;
      const [back, front] = fight.arena.rows?.(fight.grow, people.length) ?? [-1.7, 1.7];
      const x = ((i % per) - (inRow - 1) / 2) * 2.7 + (rows > 1 && !row ? 0.7 : 0);
      const z = rows === 1 || row ? front : back;
      const at = fight.floor(x, z, 9);
      Object.assign(f, { x, z, y: at?.top ?? 0, ground: at, heading: Math.PI / 2, safe: 0 });
    });
    // The press waits up there.
    for (const z of fight.hazards) if (z.kind === 'press') z.t = 3;
    scene.lobby = true;
    scene.load(fight);
    const boss = ctx.players().find((p) => p.id === ctx.leader());
    panel.className = 'panel lobby';
    panel.replaceChildren(
      h('h1', null, 'Wabbel-Wrestling'),
      h('p.where', null, h('b', null, map < 0 ? 'Zufällige Map' : arena(map).name), map < 0 ? 'Jede Runde woanders.' : arena(map).about),
      h('p.how', null, 'Such dir auf dem Handy eine Figur aus.', h('br'), `${boss?.name ?? 'Jemand'} wählt die Map und startet.`, h('small', null, computers(botsView().n, 'kämpft mit', 'kämpfen mit'))),
    );
  }

  function begin() {
    const people = here();
    if (!people.length) return;
    who = people.map((p) => ({ id: p.id, name: p.name, color: p.color, human: true, char: charOf(p.id) }));
    const colors = PAWNS.map((_, i) => i).filter((c) => !who.some((w) => w.color === c));
    const chars = CHARS.map((_, i) => i).filter((c) => !who.some((w) => w.char === c));
    for (let i = 0, n = botsView().n; i < n; i++) {
      const char = chars.splice(Math.floor(Math.random() * chars.length), 1)[0]!;
      who.push({ id: -1 - i, name: BOTS[i]!, color: colors[i]!, human: false, char });
    }
    match = new Match(who.map((w) => w.id));
    nextRound();
  }

  function nextRound() {
    const other = ARENAS.map((_, i) => i).filter((i) => i !== lastMap);
    lastMap = map < 0 ? pick(other) : map;
    for (const w of who) w.human = w.id > 0 && !!ctx.players().find((p) => p.id === w.id)?.connected;
    // Another order each round, so nobody always has the same place.
    const order = who.map((w) => [Math.random(), w] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    fight = new Fight(arena(lastMap), order);
    minds = fight.fighters.map(() => brain(Math.random));
    // Thumbs stay where they are; taps from before do not count.
    for (const p of pads.values()) p.taps = [];
    scene.lobby = false;
    scene.load(fight);
    ears = new Ears(fight);
    band.song(null);
    phase = 'fight';
    after = 0;
    panel.className = 'panel round';
    panel.replaceChildren(h('div.score', null, who.map((w) => h('span', { style: { '--pawn': pawnHex(w.color) } }, w.name, h('i', null, '★'.repeat(match.wins(w.id)) || '–')))));
    ctx.refresh();
  }

  function endRound() {
    phase = 'after';
    const w = fight.winner;
    band.song(null);
    say('final');
    jingle(w ? 'round' : 'draw');
    if (w) play({ cry: w.who.char, mood: 'win', x: w.x });
    match.round(w?.who.id ?? null, new Map(fight.fighters.map((f) => [f.who.id, f.kos])));
    const best = [...fight.fighters].sort((a, b) => b.kos - a.kos)[0]!;
    panel.className = 'panel after';
    panel.replaceChildren(
      h('h1', w ? { style: { color: pawnHex(w.who.color) } } : null, w ? `${w.who.name} gewinnt die Runde!` : 'Unentschieden!'),
      h('p', null, best.kos > 1 ? `${best.who.name} hat ${best.kos} Gegner hinausbefördert.` : w ? wonRounds(match.wins(w.who.id)) : 'Alle sind raus.'),
    );
    ctx.refresh();
  }

  function showResults() {
    phase = 'results';
    band.song('lobby');
    jingle('champion');
    const rows = match.table().map((r) => ({ ...r, w: who.find((w) => w.id === r.id)! }));
    panel.className = 'panel results';
    panel.replaceChildren(h('h1', null, `${rows[0]!.w.name} ist Champion!`), h('ol', null, rows.map((r, i) => h('li', { style: { '--pawn': pawnHex(r.w.color), 'animation-delay': `${i * 90}ms` } },
      h('b', null, `${i + 1}.`), portrait(r.w.color, r.w.char), h('span', null, r.w.name, h('small', null, CHARS[r.w.char]!.name)), h('em', null, '★'.repeat(r.wins)), h('strong', null, r.kos === 1 ? '1 Rauswurf' : `${r.kos} Rauswürfe`)))),
      h('p', null, 'Weiter geht es auf dem Handy.'));
    ctx.refresh();
  }

  function read(f: Fighter, i: number): Input {
    if (phase !== 'fight') return REST;
    // A phone that is away leaves the fight to the computer.
    if (!f.who.human) return minds[i]!(fight, f, DT);
    const p = pads.get(f.who.id);
    if (!p) return REST;
    const tap = p.taps.shift();
    return { mx: p.x, mz: p.z, punch: tap === 'punch', grab: tap === 'grab', jump: tap === 'jump', special: tap === 'special' };
  }

  /** The music hurries once the hits get harder, and when only computers are left. */
  const hasty = () => phase === 'fight' && fight.countdown <= 0 && !fight.fighters.some((f) => f.who.human && f.state !== 'out');
  const pace = () => (phase !== 'fight' ? 1 : hasty() ? 1.4 : Math.min(1.25, 1 + (fight.heat - 1) * 0.25));

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    if (phase === 'lobby') {
      for (rest += dt; rest >= DT; rest -= DT) fight.idle(DT);
    } else {
      // Once only computers are left, nobody wants to wait for them.
      const fast = hasty() ? 3 : 1;
      // The last blow in slow motion.
      rest += dt * (phase === 'after' && after < 1.2 ? 0.35 : fast);
      while (rest >= DT) {
        rest -= DT;
        // Afterwards the winner must not slip away any more, but whoever is in the air comes down.
        const w = fight.winner;
        if (phase === 'fight' || after < 1.6 || (w && w.state !== 'out' && !w.ground)) fight.step(DT, fight.fighters.map(read));
        else fight.idle(DT);
        if (phase === 'fight' && fight.over) endRound();
      }
      if (phase === 'after' && (after += dt) > 4.5) {
        if (match.done) showResults();
        else nextRound();
      }
    }
    if (phase === 'fight' || phase === 'after') for (const cue of ears.listen()) play(cue);
    if (sound.desk) band.tick(sound.desk, pace());
    scene.render(dt, rest / DT);
    if (phase === 'fight') {
      const c = fight.countdown;
      const text = c > 3 ? fight.arena.name : c > 0 ? String(Math.ceil(c)) : fight.clock < 0.8 ? 'Los!' : '';
      if (count.textContent !== text) {
        count.textContent = text;
        if (c > 0 && c <= 3) say('count');
        if (text === 'Los!') {
          say('gong');
          band.song(fight.arena.id as SongName);
        }
      }
      count.classList.toggle('long', c > 3);
    } else if (count.textContent) count.textContent = '';
    // Phones hear about changes only, not 60 times a second.
    if (phase !== 'fight') return;
    for (const w of who) {
      if (w.id < 0) continue;
      const v = JSON.stringify(viewFor(w.id));
      if (sent.get(w.id) === v) continue;
      sent.set(w.id, v);
      ctx.refresh(w.id);
    }
  }

  function viewFor(id: number): WrestleView {
    if (phase === 'lobby') return { phase, char: charOf(id), map, bots: botsView() };
    const w = who.find((x) => x.id === id);
    if (phase === 'results') {
      const table = match.table();
      const i = table.findIndex((r) => r.id === id);
      return { phase, place: i < 0 ? null : i + 1, wins: table[i]?.wins ?? 0, kos: table[i]?.kos ?? 0 };
    }
    if (!w) return { phase: 'watch' };
    if (phase === 'after') return { phase, won: fight.winner?.who.id === id, winner: fight.winner?.who.name ?? null, wins: match.wins(id) };
    const f = fight.fighters.find((x) => x.who.id === id)!;
    return { phase, char: w.char, state: f.state, holding: !!f.holding, item: f.item?.kind ?? null, ready: !f.cool, round: match.rounds + 1 };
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
          if (chosen.get(id) !== m.i) play({ cry: m.i as number, mood: 'win', x: 0 });
          chosen.set(id, m.i as number);
          showLobby();
          ctx.refresh(id);
        }
        if (boss && m.t === 'map' && (m.i === -1 || (Number.isInteger(m.i) && ARENAS[m.i as number]))) {
          map = m.i as number;
          showLobby();
          ctx.refresh();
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
      if (!who.some((w) => w.id === id)) return;
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { x: 0, z: 0, taps: [] }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) [p.x, p.z] = s;
      }
      // A few at most: nobody gets ahead by drumming faster than the fight runs.
      if (m.t === 'tap' && BUTTONS.includes(m.b as Button) && p.taps.length < 4) p.taps.push(m.b as Button);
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
      unwatch();
      removeEventListener('keydown', onKey);
      scene.destroy();
    },
  };
}
