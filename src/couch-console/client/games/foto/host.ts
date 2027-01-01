import '../wrestle/wrestle.css';
import './foto.css';
import { h, pawn, svg } from '../../lib/dom.ts';
import { sound } from '../../lib/sound.ts';
import type { HostCtx, HostGame } from '../types.ts';
import { FotoGame, GUESS_MS, VIDEO_MS, type Item, type Kind } from './logic.ts';
import { play } from './noises.ts';

const SPIN_MS = 3800;
/** A picture that is not there by then will not come any more. */
const PATIENCE_MS = 15_000;
const CARDS = 34;
const STOP = CARDS - 4;

const icon = (kind: Kind) => svg('svg', { viewBox: '0 0 48 40', 'aria-hidden': 'true' }, svg('path', { d: kind === 'photo'
  ? 'M4 11h9l4-6h14l4 6h9v25H4zM24 15a8 8 0 1 0 .01 0z'
  : 'M3 8h29v24H3zM32 17l13-8v22l-13-8z' }));
const src = (item: Item) => `/media/${item.id}`;

/** Resolves once the picture, or the first picture of the video, can really be seen. */
function load(item: Item): { el: HTMLImageElement | HTMLVideoElement; ready: Promise<number> } {
  if (item.kind === 'photo') {
    const el = h('img', { alt: '', src: src(item) });
    return { el, ready: el.decode().then(() => el.naturalWidth / el.naturalHeight) };
  }
  const el = h('video', { playsinline: true, preload: 'auto' });
  el.muted = true;
  const ready = new Promise<number>((ok, no) => {
    // Of a video in an unknown format some browsers play the sound alone.
    el.onloadeddata = () => (el.videoWidth ? ok(el.videoWidth / el.videoHeight) : no(new Error('no picture')));
    el.onerror = () => no(new Error('cannot play'));
  });
  el.src = src(item);
  return { el, ready };
}
const late = () => new Promise<never>((_, no) => setTimeout(() => no(new Error('too slow')), PATIENCE_MS));
function unload(el: HTMLElement | undefined) {
  if (!(el instanceof HTMLVideoElement)) return;
  el.onerror = null;
  el.pause();
  el.removeAttribute('src');
  el.load();
}

export default function create(ctx: HostCtx): HostGame {
  const game = FotoGame.restore(ctx.saved, Date.now()) ?? new FotoGame();
  if (!ctx.saved) ctx.media(false);
  // Until the game is left: with the same pictures another one can follow.
  ctx.media(true);

  const hint = h('p.unheard', null, 'Für Ton: einmal klicken oder eine Taste drücken');
  const mute = h('button.mute', { onclick: () => sound.toggle(), title: 'Ton an oder aus (M)' });
  const board = h('div.foto');
  ctx.root.append(board, hint, mute);
  let gone = false;
  let shown = '';
  /** What is on the screen in this round. */
  let show: { at: number; el: HTMLImageElement | HTMLVideoElement; frame: HTMLElement } | null = null;
  let people: HTMLElement = h('ul');
  let ring: HTMLElement | null = null;
  let secs: HTMLElement | null = null;
  let stopReel = () => {};

  function showSound() {
    hint.hidden = sound.state !== 'locked';
    mute.hidden = sound.state === 'locked' || sound.state === 'none';
    mute.textContent = sound.state === 'muted' ? 'Ton an' : 'Ton aus';
    if (show?.el instanceof HTMLVideoElement) show.el.muted = sound.state !== 'on';
  }
  const unwatch = sound.watch(showSound);
  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() === 'm' && !e.repeat && sound.desk && !document.querySelector('dialog')) sound.toggle();
  };
  addEventListener('keydown', onKey);
  sound.wake();

  // ---------- Trying what the phones sent, one after another ----------
  let checking = false;
  async function check() {
    if (checking) return;
    checking = true;
    for (let item; !gone && game.phase === 'pick' && (item = game.people.flatMap((p) => p.items).find((i) => i.state === 'new')); ) {
      const { el, ready } = load(item);
      const ok = await Promise.race([ready, late()]).then(() => true, () => false);
      unload(el);
      if (gone) return;
      game.checked(item.id, ok);
      changed();
    }
    checking = false;
  }

  // ---------- Pictures ----------
  const away = (id: number) => !ctx.players().find((p) => p.id === id)?.connected;
  const li = (p: { id: number; name: string; color: number }, done: boolean, ...more: (Node | null | false)[]) =>
    h(`li${done ? '.done' : ''}${away(p.id) ? '.away' : ''}` as 'li', { 'data-id': p.id }, pawn(p.color), h('b', null, p.name), more);
  const title = (big: string, small: string) => h('header', null, h('h1', null, big), h('p', null, small));
  const round = () => `Runde ${game.at + 1} von ${game.rounds}`;

  function renderPick() {
    people = h('ul.fr-people');
    board.replaceChildren(h('div.fr-pick', null,
      title('Sucht eure Bilder aus!', `Nehmt auf dem Handy möglichst viele Fotos und Videos. Daraus wird ${game.rounds} Mal zufällig eines gezogen.`),
      people,
      h('p.fr-safe', null, 'Die Bilder bleiben auf eurem Umbrel und werden gelöscht, sobald ihr das Spiel beendet.')));
  }
  function renderPeople() {
    if (game.phase === 'pick') {
      people.replaceChildren(...game.people.map((p) => li(p, game.isReady(p), h('small', null, (({ length: n }) => (n === 1 ? '1 Bild' : `${n} Bilder`))(game.good(p))))));
    } else if (game.phase === 'guess') {
      people.replaceChildren(...game.people.map((p) => li(p, game.tips.has(p.id))));
    } else if (game.phase === 'tips' || game.phase === 'reveal') {
      const open = game.phase === 'reveal';
      people.replaceChildren(...game.people.map((p) => {
        const by = game.people.filter((o) => game.tips.get(o.id)?.on === p.id);
        const el = li(p, false, h('div.fr-tips', { 'aria-label': by.length ? `Getippt von ${by.map((o) => o.name).join(', ')}` : undefined }, by.map((o) => pawn(o.color))),
          open && h('small', null, game.won.get(p.id) ? `+${game.won.get(p.id)}` : ' '));
        if (open) el.classList.add(p.id === game.card?.owner ? 'fr-owner' : 'fr-other');
        return el;
      }));
    }
  }

  function renderSpin() {
    const at = game.at;
    const card = game.card!;
    const reel = h('div.fr-reel', null, Array.from({ length: CARDS }, (_, i) => h('div.fr-card', null, icon(i === STOP ? card.item.kind : Math.random() < 0.7 ? 'photo' : 'video'))));
    board.replaceChildren(h('div.fr-spin', null, title('Welches Bild kommt?', round()), h('div.fr-window', null, reel)));
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const long = quick ? 600 : SPIN_MS;
    // Cards are 1 wide and 0.12 apart, in units of --c.
    const run = reel.animate([{ transform: 'translateX(calc(var(--c) * -0.5))' }, { transform: `translateX(calc(var(--c) * ${-(STOP * 1.12 + 0.5)}))` }], { duration: long, easing: 'cubic-bezier(.12, .6, .12, 1)', fill: 'forwards' });
    let passed = 0;
    const rattle = setInterval(() => {
      const now = Math.round((run.effect?.getComputedTiming().progress ?? 0) * STOP);
      if (now !== passed) play('tick');
      passed = now;
    }, 45);
    const turned = new Promise<void>((ok) => setTimeout(ok, long + (quick ? 0 : 350)));
    stopReel = () => {
      clearInterval(rattle);
      run.cancel();
    };
    const { el, ready } = load(card.item);
    const current = () => !gone && game.at === at && game.phase === 'spin';
    Promise.all([Promise.race([ready, late()]), turned]).then(([ratio]) => {
      if (!current()) return unload(el);
      mount(el, ratio);
      game.show(Date.now());
      play('snap');
      changed();
    }, () => {
      unload(el);
      if (!current()) return;
      game.skip();
      changed();
    });
  }
  function mount(el: HTMLImageElement | HTMLVideoElement, ratio: number) {
    unload(show?.el);
    show = { at: game.at, el, frame: h('div.fr-print', { style: { '--ratio': String(ratio) } }, el) };
    if (!(el instanceof HTMLVideoElement)) return;
    el.ontimeupdate = () => el.currentTime * 1000 >= VIDEO_MS && el.pause();
  }
  function start(video: HTMLVideoElement) {
    video.muted = sound.state !== 'on';
    // Without a click on this page a video may only play silently.
    video.play().catch(() => {
      video.muted = true;
      void video.play().catch(() => {});
    });
  }

  function renderRound() {
    const owner = game.owner;
    people = h('ul.fr-people');
    ring = game.phase === 'guess' ? h('div.fr-ring', null, (secs = h('span'))) : null;
    const head = game.phase === 'guess' ? title('Von wem ist das?', round()) : game.phase === 'tips' ? title('So habt ihr getippt …', round()) : title(`Das ist von ${owner?.name ?? '?'}!`, round());
    const wall = h('div.fr-wall');
    const fresh = show?.at !== game.at;
    // The video must go on playing, so its frame is moved and not made anew.
    const old = board.querySelector('.fr-round');
    if (!fresh && old) {
      old.querySelector('header')!.replaceWith(head);
      old.querySelector('.fr-people')!.replaceWith(people);
      old.querySelector('.fr-ring')?.remove();
      if (ring) old.append(ring);
      old.className = `fr-round ${game.phase}`;
    } else {
      board.replaceChildren(h(`div.fr-round.${game.phase}` as 'div', null, head, wall, people, ring));
      if (!fresh) wall.append(show!.frame);
      else reload(wall);
    }
    if (game.phase === 'guess' && show?.el instanceof HTMLVideoElement && show.at === game.at) start(show.el);
    clock();
  }
  /** After a reload of this page, in the middle of a round. */
  function reload(wall: HTMLElement) {
    const at = game.at;
    const { el, ready } = load(game.card!.item);
    Promise.race([ready, late()]).then((ratio) => {
      if (gone || game.at !== at || !wall.isConnected) return unload(el);
      mount(el, ratio);
      wall.append(show!.frame);
      if (game.phase === 'guess' && el instanceof HTMLVideoElement) start(el);
    }, () => {
      unload(el);
      if (gone || game.at !== at || game.phase !== 'guess') return;
      game.skip();
      changed();
    });
  }
  function clock() {
    if (game.phase !== 'guess' || !ring || !secs) return;
    const left = Math.max(0, game.deadline - Date.now());
    ring.style.setProperty('--left', String(left / GUESS_MS));
    ring.classList.toggle('hurry', left < 5000);
    secs.textContent = String(Math.ceil(left / 1000));
  }

  function renderEnd() {
    unload(show?.el);
    show = null;
    const all = game.ranking();
    // The winner stands in the middle.
    const top = [all[1], all[0], all[2]].filter((p) => !!p);
    board.replaceChildren(h('div.fr-end', null, h('h1', null, all.filter((p) => p.place === 1).map((p) => p.name).join(' und ') + (all[1]?.place === 1 ? ' gewinnen!' : ' gewinnt!')),
      h('div.fr-podium', null, top.map((p) => h(`div.fr-step.p${p.place}` as 'div', null, pawn(p.color), h('b', null, p.name), h('span', null, `${p.points}`)))),
      h('ul.fr-prizes', null, all.map((p, i) => (p.award || i > 2) && h('li', null, pawn(p.color), h('div', null, h('b', null, p.award?.name ?? p.name), h('small', null, p.award ? `${p.name}: ${p.award.why}` : `${p.points} Punkte`))))),
      h('p.fr-safe', null, 'Gelöscht wird erst im Menü.')));
  }

  /** Brings everything up to date: this screen, the phones, and what a reload finds. */
  function changed() {
    const key = `${game.phase} ${game.at} ${game.phase === 'pick' ? game.rounds : ''}`;
    if (key !== shown) {
      const first = !shown;
      shown = key;
      stopReel();
      stopReel = () => {};
      if (game.phase === 'pick') renderPick();
      else if (game.phase === 'spin') renderSpin();
      else if (game.phase === 'end') {
        renderEnd();
        play('win');
      } else renderRound();
      if (!first && game.phase === 'tips') play('drum');
      if (!first && game.phase === 'reveal') play('solved');
    }
    renderPeople();
    ctx.save(game.snapshot(Date.now()));
    ctx.refresh();
    if (game.phase === 'pick') void check();
  }

  let saved = Date.now();
  const timer = setInterval(() => {
    clock();
    if (game.tick(Date.now())) changed();
    else if (game.phase === 'guess' && Date.now() - saved > 1000) {
      saved = Date.now();
      ctx.save(game.snapshot(saved));
    }
  }, 100);

  // Without `refresh` here: the phones are told as soon as this function is done.
  game.sync(ctx.players());
  queueMicrotask(() => gone || changed());
  showSound();

  return {
    input(id, d) {
      if (game.phase === 'end' && id === ctx.leader() && (d as { t?: string } | null)?.t === 'done') return ctx.end();
      const tips = game.tips.size;
      if (!game.input(id, d, id === ctx.leader(), Date.now())) return;
      if (game.tips.size > tips) play('tip');
      changed();
    },
    playersChanged() {
      game.sync(ctx.players());
      changed();
    },
    view: (id) => game.view(id, id === ctx.leader()),
    destroy() {
      gone = true;
      clearInterval(timer);
      stopReel();
      unload(show?.el);
      unwatch();
      removeEventListener('keydown', onKey);
    },
  };
}
