import './draw.css';
import { h, pawn } from '../../lib/dom.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { DrawGame, TIME, type Entry } from './logic.ts';
import { drawPicture, H, W } from './strokes.ts';

export default function create(ctx: HostCtx): HostGame {
  const fresh = () => new DrawGame(ctx.players().filter((p) => p.connected).map(({ id, name, color }) => ({ id, name, color })), Date.now());
  const game = DrawGame.restore(ctx.saved, Date.now()) ?? fresh();
  const seats = () => new Map(ctx.players().map((p) => [p.id, p.connected]));
  let shownStep = -1;
  let dirty = true;
  let stopAnimation = () => {};
  let ring: HTMLElement;
  let secs: HTMLElement;
  let artists: HTMLElement;

  function save() {
    if (!dirty) return;
    dirty = false;
    ctx.save(game.snapshot(Date.now()));
  }

  function renderPlay() {
    shownStep = game.step;
    const draw = game.kind === 'draw';
    const title = draw ? 'Malt, was ihr lest!' : game.step ? 'Was ist das bloß?' : 'Denkt euch etwas aus!';
    const sub = draw ? 'Buchstaben und Zahlen gelten nicht.' : game.step ? 'Beschreibt das Bild auf eurem Handy in einem Satz.' : 'Schreibt einen Satz, den jemand anderes malen muss.';
    ring = h('div.ring', null, (secs = h('span')));
    artists = h('ul.artists');
    ctx.root.replaceChildren(h('div.kp', null, h('div', null, h('h1', null, title), h('p.sub', null, `Runde ${game.step + 1} von ${game.artists.length}. ${sub}`)), ring, artists));
    renderArtists();
    clock();
  }
  function renderArtists() {
    if (game.phase !== 'play') return;
    const s = seats();
    artists.replaceChildren(...game.artists.filter((a) => s.has(a.id)).map((a) => h(`li${game.isDone(a.id) ? '.done' : ''}${s.get(a.id) ? '' : '.away'}` as 'li', null, pawn(a.color), a.name)));
  }
  function clock() {
    const left = Math.max(0, game.deadline - Date.now());
    ring.style.setProperty('--left', String(left / TIME[game.kind]));
    ring.classList.toggle('hurry', left < 10_000);
    secs.textContent = String(Math.ceil(left / 1000));
  }

  function picture(e: Entry, animate: boolean) {
    const c = h('canvas.paper', { width: W, height: H });
    const g = c.getContext('2d')!;
    const total = e.strokes!.reduce((n, s) => n + s.p.length / 2, 0);
    if (!animate || !total) {
      drawPicture(g, e.strokes!);
      return c;
    }
    // Draws itself again, in one to five seconds.
    const took = Math.min(5000, 1000 + total * 6);
    const start = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const part = Math.min(1, Math.max(0, (t - start) / took));
      drawPicture(g, e.strokes!, Math.ceil(part * total));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    step(start);
    stopAnimation = () => cancelAnimationFrame(frame);
    return c;
  }
  function renderReveal() {
    stopAnimation();
    const { chain, shown } = game.reveal;
    const story = game.chains[chain]!;
    const e = story[shown - 1]!;
    const who = game.artists.find((a) => a.id === e.by)!;
    const small = e.filler ? h('small', null, `(${who.name} hat nichts abgegeben)`) : null;
    ctx.root.replaceChildren(h('div.story', null,
      h('h1', null, `Die Geschichte von ${game.artists[chain]!.name}`),
      h('div.now', null, h('div.who', null, pawn(who.color), who.name), e.kind === 'draw' ? (e.filler ? h('p.say.filler', null, 'Ein leeres Blatt', small) : picture(e, true)) : h(`p.say${e.filler ? '.filler' : ''}` as 'p', null, e.text!, small)),
      h('div.strip', null, story.map((x, i) => (i >= shown ? h('span.todo') : x.kind === 'draw' ? picture(x, false) : h('p', null, x.text!))))));
  }

  function update() {
    if (game.phase === 'reveal') renderReveal();
    else renderPlay();
    dirty = true;
    save();
    ctx.refresh();
  }

  const timer = setInterval(() => {
    if (game.phase !== 'play') return;
    const before = game.deadline;
    game.tick(Date.now(), seats());
    if (game.phase !== 'play' || game.step !== shownStep) return update();
    if (game.deadline !== before) ctx.refresh();
    clock();
  }, 200);
  const saver = setInterval(save, 1500);

  if (game.phase === 'reveal') renderReveal();
  else renderPlay();
  save();

  return {
    input(id, d) {
      if (game.phase === 'reveal') {
        // The phone names what it saw, so a double tap does not skip an entry.
        const m = d as { t?: string; at?: string } | null;
        if (m?.t !== 'next' || id !== ctx.leader() || m.at !== `${game.reveal.chain}.${game.reveal.shown}`) return;
        game.next();
        if (game.over) ctx.end();
        else update();
        return;
      }
      const was = game.isDone(id);
      game.input(id, d, Date.now());
      dirty = true;
      if (was !== game.isDone(id)) {
        renderArtists();
        ctx.refresh(id);
      }
    },
    playersChanged: () => renderArtists(),
    view: (id) => game.view(id, Date.now()),
    destroy() {
      clearInterval(timer);
      clearInterval(saver);
      stopAnimation();
    },
  };
}
