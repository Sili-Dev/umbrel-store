import '../wrestle/wrestle.css';
import './kart.css';
import { h, pawn, pawnHex, PAWNS, svg } from '../../lib/dom.ts';
import { cleanBots, computers, howMany, type Bots, type BotsView } from '../bots.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { botInput } from './bots.ts';
import { pickDrivers } from './drivers.ts';
import { itemIcon } from './icons.ts';
import { cleanInput, IDLE, LAPS, Race, type Input, type Kart, type Racer } from './sim.ts';
import { Scene } from './scene.ts';
import { Track } from './track.ts';
import { stopwatch, tally, type KartView } from './view.ts';

const SEATS = 4;
const KARTS = 6;
const DT = 1 / 60;
const POINTS = [10, 7, 5, 3, 2, 1];
const BOTS = ['Knut', 'Olga', 'Hansi', 'Frieda', 'Bruno', 'Trude'];

const RECTS: [number, number, number, number][][] = [
  [[0, 0, 1, 1]],
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
];

// For the whole evening, until the page is loaded anew.
const drives = new Map<number, number>();
const points = new Map<number, number>();
/** The best time of each person alone on the track. */
const best = new Map<number, number>();
let wanted: Bots = 'auto';

export default function create(ctx: HostCtx): HostGame {
  const track = new Track();
  let race: Race;
  let scene: Scene;
  let drivers: number[] = [];
  let watched: Kart[] = [];
  let rects = RECTS[0]!;
  let inputs = new Map<number, Input>();
  let phase: 'lobby' | 'race' | 'results' = 'lobby';
  /** What the karts were lined up for. */
  let lineup = '';
  let scored: { kart: Kart; plus: number }[] = [];
  let huds: ReturnType<typeof hud>[] = [];
  let dots: SVGElement[] = [];
  let count: HTMLElement;
  let sent = new Map<number, string>();
  let frame = 0;
  let last = 0;
  let rest = 0;

  const here = () => ctx.players().filter((p) => p.connected);
  function botsView(): BotsView {
    const o = { auto: KARTS, min: 0, max: KARTS - Math.min(SEATS, here().length) };
    return { want: wanted, n: howMany(wanted, o), min: 0, max: o.max, note: here().length === 1 && wanted === 0 ? 'Allein fährst du auf Zeit.' : 'Auto füllt auf sechs Karts auf.' };
  }
  function toLobby() {
    phase = 'lobby';
    lineup = '';
    showLobby();
    ctx.refresh();
  }
  /** The karts stand at the start already; whoever comes or goes changes the grid. */
  function showLobby() {
    // Everyone's phone is away: leave it as it is.
    if (!here().length) return;
    const boss = ctx.players().find((p) => p.id === ctx.leader())?.name ?? 'Jemand';
    const n = botsView().n;
    const key = JSON.stringify([boss, n, here().map((p) => [p.id, p.name, p.color])]);
    if (key === lineup) return;
    lineup = key;
    grid(n);
    const waiting = here().length > SEATS;
    ctx.root.replaceChildren(scene.canvas, h('div.panel.lobby', null,
      h('h1', null, 'Seifenkisten-Cup'),
      h('p.where', null, h('b', null, race.karts.length === 1 ? 'Zeitfahren' : `${race.karts.length} Karts`), waiting ? `Es fahren: ${watched.map((k) => k.racer.name).join(', ')}.` : `${LAPS} Runden.`),
      h('p.how', null, `${boss} startet.`, h('small', null, computers(n, 'fährt mit', 'fahren mit')))));
  }
  function grid(computersWanted: number) {
    scene?.destroy();
    drivers = pickDrivers(here(), drives, SEATS);
    const people: Racer[] = here().filter((p) => drivers.includes(p.id)).map((p) => ({ id: p.id, name: p.name, color: p.color, human: true }));
    const free = PAWNS.map((_, i) => i).filter((c) => !people.some((p) => p.color === c));
    const bots: Racer[] = Array.from({ length: computersWanted }, (_, i) => ({ id: -1 - i, name: BOTS[i]!, color: free[i]!, human: false }));
    // People start at the back, where there is something to overtake.
    race = new Race(track, [...bots, ...people]);
    watched = race.karts.filter((k) => k.racer.human);
    rects = RECTS[Math.max(0, watched.length - 1)]!;
    scene = new Scene(race, watched);
    scene.canvas.className = 'race';
  }

  function begin() {
    showLobby();
    if (!watched.length) return;
    phase = 'race';
    rest = 0;
    inputs = new Map();
    sent = new Map();
    for (const id of drivers) drives.set(id, (drives.get(id) ?? 0) + 1);
    huds = watched.map((k, i) => hud(k, rects[i]!));
    count = h('div.count', { 'aria-live': 'assertive' });
    ctx.root.replaceChildren(scene.canvas, ...huds.map((x) => x.el), minimap(), count);
    ctx.refresh();
  }

  function hud(k: Kart, [l, t, w, hh]: [number, number, number, number]) {
    const place = h('b.rank');
    const lap = h('span.lap');
    const item = h('div.slot');
    const note = h('p.note');
    const el = h(`section.hud${w * hh < 0.5 ? '.small' : ''}` as 'section', { style: { left: `${l * 100}%`, top: `${t * 100}%`, width: `${w * 100}%`, height: `${hh * 100}%`, '--pawn': pawnHex(k.racer.color) } },
      h('div.tag', null, pawn(k.racer.color), k.racer.name), place, lap, item, note);
    let shown: unknown;
    return {
      el,
      update(rank: number) {
        place.textContent = `${rank}.`;
        lap.textContent = `Runde ${race.lap(k)}/${LAPS}`;
        if (shown !== k.item) item.replaceChildren(...(k.item ? [itemIcon(k.item)] : []));
        shown = k.item;
        const facing = Math.cos(k.heading - track.at(k.s, 0).heading);
        const text = k.time !== null ? 'Im Ziel!' : !k.racer.human ? 'Der Computer fährt' : facing < -0.4 && k.speed > 5 ? 'Falsche Richtung!' : '';
        if (note.textContent !== text) note.textContent = text;
      },
    };
  }

  function minimap() {
    const pts = Array.from({ length: 160 }, (_, i) => track.at((i / 160) * track.length, 0));
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const [x0, z0] = [Math.min(...xs) - 14, Math.min(...zs) - 14];
    const box = [x0, z0, Math.max(...xs) + 14 - x0, Math.max(...zs) + 14 - z0].join(' ');
    const d = `M${pts.map((p) => `${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join('L')}Z`;
    dots = race.karts.map((k) => svg('circle', { r: k.racer.human ? 11 : 7.5, fill: pawnHex(k.racer.color), stroke: '#13271f', 'stroke-width': 3.5 }));
    return svg('svg', { viewBox: box, class: `minimap n${watched.length}`, 'aria-hidden': 'true' }, svg('path', { d, fill: 'none', stroke: '#13271f', 'stroke-width': 19, 'stroke-linejoin': 'round' }), svg('path', { d, fill: 'none', stroke: '#fffdf6', 'stroke-width': 9, 'stroke-linejoin': 'round' }), ...dots);
  }

  function showResults() {
    phase = 'results';
    scored = race.ranking().map((kart, i) => ({ kart, plus: alone() ? 0 : POINTS[i]! }));
    const time = alone() ? watched[0]!.time : null;
    if (time !== null) best.set(drivers[0]!, Math.min(time, best.get(drivers[0]!) ?? Infinity));
    for (const { kart, plus } of scored) if (kart.racer.id > 0) points.set(kart.racer.id, (points.get(kart.racer.id) ?? 0) + plus);
    ctx.root.append(h('div.results', null, h('h1', null, time !== null ? `Im Ziel nach ${stopwatch(time)}` : `${scored[0]!.kart.racer.name} gewinnt!`), h('ol', null, scored.map(({ kart, plus }, i) => h('li', { style: { '--pawn': pawnHex(kart.racer.color), 'animation-delay': `${i * 90}ms` } },
      h('b', null, `${i + 1}.`), pawn(kart.racer.color), h('span', null, kart.racer.name), h('em', null, kart.racer.id > 0 && plus ? `+${plus}` : ''), h('strong', null, time !== null ? `Bestzeit ${stopwatch(best.get(kart.racer.id)!)}` : kart.racer.id > 0 ? tally(points.get(kart.racer.id)!) : 'Computer')))),
      h('p', null, 'Weiter geht es auf dem Handy.')));
    ctx.refresh();
  }

  /** Nobody else on the track: only the time counts. */
  const alone = () => race.karts.length === 1;

  function loop(t: number) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    if (phase === 'lobby') return scene.render(dt, rects);
    rest += dt;
    while (rest >= DT) {
      rest -= DT;
      race.step(DT, race.karts.map((k) => {
        // A phone that is away hands the wheel to the computer.
        const mine = k.racer.human && k.time === null ? inputs.get(k.racer.id) ?? IDLE : null;
        return mine ?? botInput(race, k, Math.random, DT);
      }));
      for (const i of inputs.values()) i.use = false;
    }
    scene.render(dt, rects);
    const ranks = race.ranking();
    watched.forEach((k, i) => huds[i]!.update(ranks.indexOf(k) + 1));
    race.karts.forEach((k, i) => {
      dots[i]!.setAttribute('cx', String(k.x));
      dots[i]!.setAttribute('cy', String(k.z));
    });
    const text = race.countdown > 3 ? '' : race.countdown > 0 ? String(Math.ceil(race.countdown)) : race.clock < 0.9 ? 'Los!' : '';
    if (count.textContent !== text) count.textContent = text;
    if (race.over && phase === 'race') showResults();
    // Phones hear about changes only, not 60 times a second.
    for (const k of watched) {
      const v = JSON.stringify(viewFor(k.racer.id));
      if (sent.get(k.racer.id) === v) continue;
      sent.set(k.racer.id, v);
      ctx.refresh(k.racer.id);
    }
  }

  function viewFor(id: number): KartView {
    if (phase === 'lobby') return { phase, drives: drivers.includes(id), bots: botsView() };
    if (phase === 'results') {
      const i = scored.findIndex((s) => s.kart.racer.id === id);
      return { phase: 'results', place: i < 0 ? null : i + 1, points: points.get(id) ?? 0, time: i >= 0 && alone() ? watched[0]!.time : null };
    }
    const k = race.karts.find((x) => x.racer.id === id);
    if (!k) return { phase: 'watch' };
    if (k.time !== null) return { phase: 'finished', place: race.ranking().indexOf(k) + 1 };
    return { phase: 'drive', item: k.item, spin: k.spin > 0 };
  }

  toLobby();
  frame = requestAnimationFrame((t) => {
    last = t;
    loop(t);
  });

  return {
    input(id, d) {
      const m = d as { t?: string; n?: unknown } | null;
      if (phase === 'lobby') {
        if (id !== ctx.leader()) return;
        if (m?.t === 'bots') {
          wanted = cleanBots(m.n) ?? wanted;
          showLobby();
          ctx.refresh();
        }
        if (m?.t === 'start') begin();
        return;
      }
      if (phase === 'results') {
        if (id !== ctx.leader()) return;
        if (m?.t === 'again') toLobby();
        if (m?.t === 'menu') ctx.end();
        return;
      }
      if (!drivers.includes(id)) return;
      if (m?.t === 'use') {
        const now = inputs.get(id) ?? { ...IDLE };
        now.use = true;
        inputs.set(id, now);
        return;
      }
      const next = cleanInput(d);
      if (next) inputs.set(id, { ...next, use: inputs.get(id)?.use ?? false });
    },
    playersChanged() {
      if (phase === 'lobby') return showLobby();
      for (const k of watched) {
        const p = ctx.players().find((x) => x.id === k.racer.id);
        k.racer.human = !!p?.connected;
        if (!p?.connected) inputs.delete(k.racer.id);
      }
    },
    view: viewFor,
    destroy() {
      cancelAnimationFrame(frame);
      scene.destroy();
    },
  };
}
