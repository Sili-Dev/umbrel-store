import '../wrestle/wrestle.css';
import './spiele.css';
import { h, pawn, pawnHex, PAWNS } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { CHARS } from '../wrestle/chars.ts';
import { portrait } from '../wrestle/faces.ts';
import { Band } from '../wrestle/music.ts';
import { cleanStick } from '../wrestle/sim.ts';
import { brain } from './bots.ts';
import { draw, lots, mix, open, Table, teamSize, VOTE_TIME } from './evening.ts';
import { Ears } from './noises.ts';
import { SPORTS } from './sports.ts';
import { Stage, TEAMS } from './stage.ts';
import { TUNES } from './tunes.ts';
import { points, type Hint, type Options, type SpieleView } from './view.ts';
import { DT, REST, Volley, type Input, type Player, type Who } from './volley.ts';

const MAX = 8;
const KEYS = ['ball', 'up', 'jump', 'extra'] as const;
type Key = (typeof KEYS)[number];
const LEVELS = ['gemütlich', 'sportlich', 'gnadenlos'];
const BOTS = ['Knut', 'Olga', 'Hansi', 'Frieda', 'Emil', 'Trude', 'Willi', 'Berta'];
/** Seconds: the result, the table, the explanation for the first time and later. */
const [AFTER, TABLE, HOW, AGAIN] = [4.5, 7, 9, 4];

// For the whole evening, until the page is loaded anew.
const chosen = new Map<number, number>();
const opts: Options = { rounds: 5, level: 1, mishaps: true, together: false };
const known = new Set<number>();

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]!;
/** First in the middle, second on the left, third on the right. */
const PODIUM = [{ x: 0, y: 1.2 }, { x: -2.3, y: 0.8 }, { x: 2.3, y: 0.4 }];
const READY = SPORTS.map((s) => s.ready);

export default function create(ctx: HostCtx): HostGame {
  const stage = new Stage();
  let phase: SpieleView['phase'] = 'lobby';
  /** Seconds in this phase. */
  let t = 0;
  let game: Volley;
  let table = new Table();
  let votes = new Map<number, number>();
  let sport = 0;
  let last = -1;
  let result: { won: number; at: number } | null = null;
  /** Rounds won together. Null as soon as people played against each other. */
  let wins: number | null = 0;
  let gains = new Map<number, number>();
  let star: number | null = null;
  let minds: ReturnType<typeof brain>[] = [];
  const pads = new Map<number, { x: number; z: number; keys: Key[] }>();
  const sent = new Map<number, string>();
  let shown = '';
  let frame = 0;
  let before = 0;
  let rest = 0;
  let tick = -1;
  const band = new Band(TUNES);
  const ears = new Ears();
  const count = h('div.count', { 'aria-live': 'assertive' });
  const panel = h('div.panel');
  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  ctx.root.classList.add('spiele');
  ctx.root.append(stage.el, panel, count, hint, mute);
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
  const person = (id: number) => ctx.players().find((p) => p.id === id);
  const boss = () => person(ctx.leader() ?? -1)?.name ?? 'Jemand';
  function charOf(id: number) {
    let c = chosen.get(id);
    if (c === undefined) {
      const used = here().map((p) => chosen.get(p.id));
      const free = CHARS.map((_, i) => i).filter((i) => !used.includes(i));
      chosen.set(id, (c = pick(free.length ? free : CHARS.map((_, i) => i))));
    }
    return c;
  }
  function go(to: SpieleView['phase']) {
    phase = to;
    t = 0;
    tick = -1;
    if (to !== 'play') count.textContent = '';
    sent.clear();
    ctx.refresh();
  }
  /** All people in one team against the computers. Whoever is alone always is. */
  const united = (n: number) => n === 1 || (opts.together && n <= 4);
  const save = () => ctx.save({ table: table.save(), opts, last, wins });

  /** People in one or two rows before the court, looking at the sofa. */
  function line(ids: number[]) {
    const who = ids.map((id, i): Who => ({ id, name: person(id)?.name ?? '?', color: person(id)?.color ?? 0, human: true, char: charOf(id), team: (i % 2) as 0 | 1 }));
    game = new Volley(who, { mishaps: false });
    const rows = who.length > 4 ? 2 : 1;
    const per = Math.ceil(who.length / rows);
    game.players.forEach((p, i) => {
      const row = Math.floor(i / per);
      const inRow = row ? who.length - per : per;
      Object.assign(p, { x: ((i % per) - (inRow - 1) / 2) * 2.7 + (rows > 1 && !row ? 0.7 : 0), z: game.wide + (rows === 1 || row ? 2.4 : 0.4), heading: Math.PI / 2 });
    });
    stage.lobby = true;
    stage.aside = false;
    stage.load(game, true);
  }

  // ---- Lobby ----

  function toLobby() {
    table = new Table();
    wins = 0;
    last = -1;
    ctx.save(null);
    shown = '';
    band.song('lobby');
    go('lobby');
    showLobby();
  }
  function showLobby() {
    const people = here();
    const key = JSON.stringify([opts, boss(), people.map((p) => [p.id, p.name, p.color, charOf(p.id)])]);
    if (key === shown) return;
    shown = key;
    line(people.map((p) => p.id));
    const coop = united(people.length);
    panel.className = 'panel lobby';
    panel.replaceChildren(
      h('h1', null, 'Wabbel-Spiele'),
      h('p.where', null, h('b', null, `${opts.rounds} Runden`), coop ? people.length > 1 ? 'Alle zusammen gegen die Computer.' : 'Du spielst mit und gegen Computer.' : 'Vor jeder Runde stimmt ihr ab.', h('small', null, `Computer: ${LEVELS[opts.level]} · Pannen: ${opts.mishaps ? 'an' : 'aus'}`)),
      h('p.how', null, 'Such dir auf dem Handy eine Figur aus.', h('br'), `${boss()} startet.`),
    );
    ctx.refresh();
  }

  // ---- Voting ----

  function toVote() {
    votes = new Map();
    band.song('wahl');
    if (!here().length) return toLobby();
    line(here().map((p) => p.id));
    go('vote');
    showVote();
  }
  function showVote() {
    const can = open(READY, last);
    const n = lots(votes, can);
    const all = n.reduce((a, b) => a + b, 0);
    panel.className = 'panel vote';
    panel.replaceChildren(
      h('h1', null, table.round ? `Runde ${table.round + 1} von ${opts.rounds}` : 'Was spielen wir?'),
      h('div.ballots', null, SPORTS.map((s, i) => h(`div.ballot${can[i] ? '' : '.shut'}`, { style: { '--hex': s.hex } }, h('b', null, s.name), h('small', null, s.ready ? (can[i] ? s.season : 'setzt eine Runde aus') : 'kommt bald'),
        h('div.pawns', null, [...votes].filter(([, v]) => v === i).map(([id]) => pawn(person(id)?.color ?? 0))), can[i] ? h('em', null, `${Math.round((n[i]! / all) * 100)} %`) : null))),
      h('p', null, 'Stimmt auf dem Handy ab. Jede Stimme ist ein Los.'),
      h('div.time', null, h('i', { style: { 'animation-duration': `${VOTE_TIME}s`, 'animation-delay': `${-t}s` } })),
    );
  }
  function toDraw() {
    const n = lots(votes, open(READY, last));
    result = draw(n, Math.random);
    const all = n.reduce((a, b) => a + b, 0);
    sport = result.won;
    go('draw');
    const hand = h('b.hand');
    panel.replaceChildren(h('h1', null, 'Das Los entscheidet …'),
      h('div.strip', null, n.map((k, i) => (k ? h('span', { style: { '--n': String(k), '--hex': SPORTS[i]!.hex } }, k / all > 0.12 ? SPORTS[i]!.name : null) : null)), hand));
    hand.animate([0, 1, 0, 1, result.at].map((x, i, a) => ({ left: `${x * 100}%`, offset: i / (a.length - 1) })), { duration: only() ? 900 : 3400, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
  }
  /** Nothing to draw if everyone wants the same. */
  const only = () => lots(votes, open(READY, last)).filter(Boolean).length === 1;

  // ---- A round ----

  function toHow() {
    const people = here();
    if (!people.length) return toLobby();
    const ids = people.map((p) => p.id);
    const coop = united(ids.length);
    const teams: [number[], number[]] = coop ? [ids, []] : mix(ids, table.points, Math.random);
    const size = coop ? Math.max(2, ids.length) : teamSize(ids.length);
    const colors = PAWNS.map((_, i) => i).filter((c) => !people.some((p) => p.color === c));
    const beasts = CHARS.map((_, i) => i).filter((c) => !ids.some((id) => charOf(id) === c)).sort(() => Math.random() - 0.5);
    let bots = 0;
    const who: Who[] = [];
    for (const team of [0, 1] as const) {
      for (const id of teams[team]) who.push({ id, name: person(id)!.name, color: person(id)!.color, human: true, char: charOf(id), team });
      for (let i = teams[team].length; i < size; i++, bots++) who.push({ id: -1 - bots, name: BOTS[bots]!, color: colors[bots % colors.length] ?? bots, human: false, char: beasts[bots] ?? bots, team });
    }
    game = new Volley(who, { mishaps: opts.mishaps });
    minds = game.players.map(() => brain(Math.random, opts.level));
    stage.lobby = false;
    stage.load(game);
    ears.follow(game);
    band.song(null);
    pads.clear();
    go('how');
    const s = SPORTS[sport]!;
    const side = (k: 0 | 1) => h('div.squad', { style: { '--hex': TEAMS[k].hex } }, h('b', null, `Team ${TEAMS[k].name}`), h('span', null, game.team(k).map((p) => p.who.name).join(', ')));
    panel.className = 'panel howto';
    panel.replaceChildren(h('h1', null, s.name), h('div.squads', null, side(0), side(1)), h('ol', null, s.how.map(([key, what]) => h('li', null, h('kbd', null, key), h('span', null, what)))), h('p', null, 'Wer den Stick loslässt, läuft von selbst zum Ring.'));
  }
  function toPlay() {
    known.add(sport);
    last = sport;
    band.song('volley');
    rest = 0;
    go('play');
    shown = '';
    panel.className = 'panel board';
    showScore();
  }
  function showScore() {
    const key = JSON.stringify([game.score, game.phase, game.hot, game.rally > 5 ? game.rally : 0]);
    if (key === shown) return;
    shown = key;
    const mp = ([0, 1] as const).filter((k) => game.phase !== 'over' && game.matchPoint(k));
    const why = game.phase === 'point' ? `${game.point!.why === 'Punkt!' ? 'Punkt' : game.point!.why.replace('!', '.')} ${game.point!.why === 'Punkt!' ? 'für' : 'Punkt für'} ${TEAMS[game.point!.team].name}` : mp.length ? 'Matchball!' : game.rally > 5 ? `${game.rally} Berührungen${game.hot ? ': heißer Ball!' : ''}` : '';
    panel.replaceChildren(h('div.points', null, ([0, 1] as const).map((k) => h('span', { style: { '--hex': TEAMS[k].hex } }, h('small', null, TEAMS[k].name), h('b', null, game.score[k])))), ...(why ? [h('p', null, why)] : []));
  }
  function toAfter() {
    const w = game.winner!;
    const ids = (k: 0 | 1) => game.team(k).filter((p) => p.who.id > 0).map((p) => p.who.id);
    const [win, lose] = [ids(w), ids(w ? 0 : 1)];
    const best = game.star();
    star = best && best.who.id > 0 ? best.who.id : null;
    table.team(win, lose, star);
    wins = wins === null || (win.length && lose.length) ? null : wins + (win.length ? 1 : 0);
    gains = new Map([...win.map((id) => [id, 3] as const), ...lose.map((id) => [id, 1] as const)]);
    if (star !== null) gains.set(star, gains.get(star)! + 1);
    save();
    band.song(null);
    if (sound.desk) band.jingle(sound.desk, 'round');
    go('after');
    const { kills, saves, blocks, aces } = best?.deeds ?? { kills: 0, saves: 0, blocks: 0, aces: 0 };
    const did = [[kills, 'Punkt', 'Punkte'], [aces, 'Ass', 'Asse'], [blocks, 'Block', 'Blocks'], [saves, 'Rettung', 'Rettungen']].filter(([n]) => n).map(([n, a, b]) => `${n} ${n === 1 ? a : b}`).join(', ');
    panel.className = 'panel after';
    panel.replaceChildren(h('h1', { style: { color: TEAMS[w].hex } }, `Team ${TEAMS[w].name} gewinnt ${Math.max(...game.score)}:${Math.min(...game.score)}!`), ...(best ? [h('p', null, `Glanzleistung: ${best.who.name} mit ${did}`)] : []));
  }

  const rows = () => h('ol', null, table.sorted().map((r, i) => {
    const p = person(r.id);
    if (!p) return null;
    return h('li', { style: { '--pawn': pawnHex(p.color), 'animation-delay': `${i * 90}ms` } }, h('b', null, `${table.place(r.id)}.`), portrait(p.color, charOf(r.id)), h('span', null, p.name, h('small', null, r.wins === 1 ? '1 Sieg' : `${r.wins} Siege`)),
      h('em', null, phase === 'table' && gains.has(r.id) ? `+${gains.get(r.id)}` : r.stars ? `${r.stars} × Glanzleistung` : ''), h('strong', null, points(r.points)));
  }));
  function toTable() {
    band.song('lobby');
    go('table');
    panel.className = 'panel results';
    const left = opts.rounds - table.round;
    panel.replaceChildren(h('h1', null, 'Punktestand'), rows(), h('p', null, left === 1 ? 'Noch eine Runde!' : `Noch ${left} Runden.`));
  }
  function toFinal() {
    const best = table.sorted().filter((r) => person(r.id));
    if (!best.length) return toLobby();
    band.song('lobby');
    if (sound.desk) band.jingle(sound.desk, 'champion');
    ctx.save(null);
    line((wins === null ? best.slice(0, 3) : best).map((r) => r.id));
    if (wins === null) stage.podium(game.players.map((p, i) => Object.assign(p, PODIUM[i], { z: game.wide + 2.4 }) && { x: p.x, y: p.y, z: p.z }));
    stage.aside = true;
    go('final');
    const first = best.filter((r) => table.place(r.id) === 1).map((r) => person(r.id)!.name);
    panel.className = 'panel results final';
    panel.replaceChildren(h('h1', null, wins === null ? `${first.join(' und ')} ${first.length > 1 ? 'gewinnen' : 'gewinnt'} die Wabbel-Spiele!` : `${wins} von ${table.round} Runden gewonnen!`), rows(), h('p', null, 'Weiter geht es auf dem Handy.'));
  }

  // ---- Every picture ----

  function read(p: Player, i: number): Input {
    if (!p.who.human) return minds[i]!(game, p);
    const q = pads.get(p.who.id);
    if (!q) return { ...REST, help: true };
    const key = q.keys.shift();
    return { mx: q.x, mz: q.z, ball: key === 'ball', up: key === 'up', jump: key === 'jump', extra: key === 'extra', help: true };
  }
  function beat(left: number) {
    const n = Math.ceil(left);
    if (n === tick) return;
    tick = n;
    if (n > 0 && n <= 3) ears.say(sound.desk, 'tick');
  }

  function loop(now: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - before) / 1000 || 0);
    before = now;
    t += dt;
    switch (phase) {
      case 'vote': {
        const waiting = here().filter((p) => !votes.has(p.id)).length;
        beat(VOTE_TIME - t);
        // A moment to change one's mind.
        if (t > VOTE_TIME || (!waiting && t > 1.5 && here().length)) toDraw();
        break;
      }
      case 'draw':
        if (t > (only() ? 1.1 : 3.6) && !panel.querySelector('.won')) {
          ears.say(sound.desk, 'whistle');
          panel.append(h('p.won', { style: { '--hex': SPORTS[sport]!.hex } }, `${SPORTS[sport]!.name}!`));
          ctx.refresh();
        }
        if (t > (only() ? 2.6 : 5.6)) toHow();
        break;
      case 'how':
        if (t > (known.has(sport) ? AGAIN : HOW)) toPlay();
        break;
      case 'after':
        if (t > AFTER) {
          if (table.round >= opts.rounds) toFinal();
          else toTable();
        }
        break;
      case 'table':
        if (t > TABLE) toVote();
    }

    if (phase === 'play' || phase === 'after') {
      // The smash that may decide it, in slow motion.
      const slow = game.drama > 0 || (phase === 'after' && t < 1) ? 0.4 : 1;
      game.drama = Math.max(0, game.drama - dt);
      for (rest += dt * slow; rest >= DT; rest -= DT) game.step(DT, phase === 'play' ? game.players.map(read) : []);
      if (phase === 'play') {
        showScore();
        const left = game.phase === 'ready' ? Math.ceil(3 - game.t) : 0;
        const text = left > 0 ? String(left) : game.phase === 'serve' && game.rallies === 1 && game.t < 0.8 ? 'Los!' : '';
        if (count.textContent !== text) {
          count.textContent = text;
          if (text) ears.say(sound.desk, text === 'Los!' ? 'whistle' : 'tick');
        }
        if (game.phase === 'over' && game.t > 1.4) toAfter();
      }
    } else for (rest += dt; rest >= DT; rest -= DT) game.idle(DT, (p) => phase === 'final' && (wins === null ? table.place(p.who.id) === 1 : wins * 2 > table.round));
    ears.listen(sound.desk);
    if (sound.desk) band.tick(sound.desk, phase === 'play' && (game.hot || game.matchPoint(0) || game.matchPoint(1)) ? 1.15 : 1);
    stage.render(dt, rest / DT);

    if (phase !== 'play') return;
    for (const p of game.players) {
      const { id } = p.who;
      if (id < 0) continue;
      const v = JSON.stringify(viewFor(id));
      if (sent.get(id) === v) continue;
      sent.set(id, v);
      ctx.refresh(id);
    }
  }

  function hintFor(p: Player): Hint {
    if (game.phase === 'serve' && p === game.server) return game.power === null ? 'serve' : 'power';
    if (p.state === 'down') return 'down';
    if (p === game.turn) return 'turn';
    return game.phase === 'rally' && game.ball.by === p && game.touches ? 'mate' : '';
  }
  function viewFor(id: number): SpieleView {
    const place = table.place(id);
    const row = table.sorted().find((r) => r.id === id);
    const p = game?.players.find((x) => x.who.id === id);
    switch (phase) {
      case 'lobby':
        return { phase, char: charOf(id), opts, people: here().length };
      case 'vote':
        return { phase, open: open(READY, last), mine: votes.get(id) ?? null, round: table.round + 1, rounds: opts.rounds };
      case 'draw':
        return { phase, won: panel.querySelector('.won') ? sport : null, mine: votes.get(id) ?? null };
      case 'table':
        return { phase, place, points: row?.points ?? 0, left: opts.rounds - table.round };
      case 'final':
        return { phase, place, points: row?.points ?? 0, together: wins };
    }
    if (!p) return { phase: 'watch' };
    if (phase === 'how') return { phase, sport, char: p.who.char, team: p.who.team };
    if (phase === 'after') return { phase, won: game.winner === p.who.team, score: p.who.team ? [game.score[1], game.score[0]] : game.score, got: gains.get(id) ?? 0, star: star === id };
    return { phase: 'play', char: p.who.char, team: p.who.team, serve: game.phase === 'serve' && p === game.server, hint: hintFor(p), charge: Math.floor(p.charge * 20) * 5, armed: !!p.armed };
  }

  // After a reload of the big screen the evening goes on with the next vote.
  const old = ctx.saved as { table?: unknown; opts?: Partial<Options>; last?: unknown; wins?: unknown } | null;
  const kept = old && Table.load(old.table);
  if (old?.opts) setOptions(old.opts);
  if (kept && kept.round > 0 && kept.round < opts.rounds) {
    table = kept;
    if (typeof old!.last === 'number') last = old!.last;
    wins = typeof old!.wins === 'number' ? old!.wins : null;
    line(here().map((p) => p.id));
    toTable();
  } else toLobby();
  frame = requestAnimationFrame((now) => {
    before = now;
    loop(now);
  });

  function setOptions(o: Partial<Record<keyof Options, unknown>>) {
    if (o.rounds === 3 || o.rounds === 5 || o.rounds === 7) opts.rounds = o.rounds;
    if (o.level === 0 || o.level === 1 || o.level === 2) opts.level = o.level;
    if (typeof o.mishaps === 'boolean') opts.mishaps = o.mishaps;
    if (typeof o.together === 'boolean') opts.together = o.together;
  }

  return {
    input(id, d) {
      const m = d as { t?: unknown; i?: unknown; b?: unknown; o?: unknown } | null;
      if (!m || typeof m !== 'object') return;
      const leads = id === ctx.leader();
      if (phase === 'lobby') {
        if (m.t === 'char' && Number.isInteger(m.i) && CHARS[m.i as number]) {
          chosen.set(id, m.i as number);
          showLobby();
        }
        if (leads && m.t === 'opts' && m.o && typeof m.o === 'object') {
          setOptions(m.o);
          showLobby();
        }
        if (leads && m.t === 'start' && here().length) toVote();
        return;
      }
      if (phase === 'vote' && m.t === 'vote' && Number.isInteger(m.i) && open(READY, last)[m.i as number] && here().some((p) => p.id === id)) {
        if (votes.get(id) === m.i) return;
        votes.set(id, m.i as number);
        ears.say(sound.desk, 'vote');
        showVote();
        ctx.refresh(id);
      }
      if (leads && m.t === 'next' && (phase === 'how' || phase === 'table')) {
        if (phase === 'how') toPlay();
        else toVote();
        return;
      }
      if (leads && phase === 'final') {
        if (m.t === 'again') toLobby();
        if (m.t === 'menu') ctx.end();
      }
      if (phase !== 'play' || !game.players.some((p) => p.who.id === id)) return;
      let p = pads.get(id);
      if (!p) pads.set(id, (p = { x: 0, z: 0, keys: [] }));
      if (m.t === 'stick') {
        const s = cleanStick(d);
        if (s) [p.x, p.z] = s;
      }
      if (m.t === 'key' && KEYS.includes(m.b as Key) && p.keys.length < 4) p.keys.push(m.b as Key);
    },
    playersChanged() {
      if (phase === 'lobby') return showLobby();
      for (const id of votes.keys()) if (!person(id)) votes.delete(id);
      if (phase === 'vote') showVote();
      if (phase === 'how' || phase === 'play') for (const { who } of game.players) {
        if (who.id < 0) continue;
        // A phone that is away leaves its animal to the computer.
        who.human = !!person(who.id)?.connected;
        if (!who.human) pads.delete(who.id);
      }
    },
    view: viewFor,
    destroy() {
      cancelAnimationFrame(frame);
      band.stop();
      unwatch();
      removeEventListener('keydown', onKey);
      ctx.root.classList.remove('spiele');
      stage.destroy();
    },
  };
}
