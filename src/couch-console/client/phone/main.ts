import '@fontsource/lilita-one';
import '@fontsource-variable/figtree';
import '../style.css';
import { NAME_MAX, type PlayerInfo, type ToClient } from '../../shared/protocol.ts';
import { blocked, GAMES } from '../games/registry.ts';
import type { PhoneGame, ShellInput, ShellView } from '../games/types.ts';
import { h, pawn, pawnHex, PAWNS, svg } from '../lib/dom.ts';
import { outdated, renew } from '../lib/fresh.ts';
import { connect } from '../lib/net.ts';
import { local, token } from '../lib/store.ts';

// Pinching, in Safari's own events; the rest is touch-action in style.css.
for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

const app = document.getElementById('app')!;
let me: PlayerInfo | null = null;
let hostOnline = true;
let view: ShellView | null = null;
let game: { id: string; phone: PhoneGame | null; root: HTMLElement } | null = null;
let wanted = -1;

const net = connect({
  open: () => net.send({ t: 'hello', token: token(local, 'cc-phone') }),
  message,
  down: () => banner('Verbindung weg. Ich versuche es weiter …'),
  replaced: () => {
    closeGame();
    page(h('h1', null, 'In einem anderen Tab offen'), h('p', null, 'Du spielst gerade in einem anderen Tab auf diesem Handy.'),
      h('button.slab.go', { onclick: () => net.restart() }, 'Hier weiterspielen'));
  },
});
const send = (d: ShellInput) => net.send({ t: 'input', d });

function message(m: ToClient) {
  switch (m.t) {
    case 'build':
      if (outdated(m.id)) renew(m.id);
      break;
    case 'no-seat':
      if (me) {
        me = null;
        view = null;
      }
      closeGame();
      banner(null);
      renderJoin(m.free, m.full);
      break;
    case 'seat':
      me = m.me;
      document.body.style.setProperty('--me', pawnHex(me.color));
      document.body.classList.add('seated');
      if (!view) renderWait('Einen Moment …');
      break;
    case 'host-online':
      hostOnline = m.online;
      if (me) banner(hostOnline ? null : 'Der große Bildschirm ist weg. Gleich geht es weiter …');
      break;
    case 'view':
      view = m.d as ShellView;
      render();
      break;
  }
}

function banner(text: string | null) {
  document.querySelector('.banner')?.remove();
  if (text) document.body.append(h('div.banner', { role: 'status' }, text));
}
function page(...children: Node[]) {
  app.replaceChildren(h('main.page', null, children));
}

function renderJoin(free: number[], full: boolean) {
  document.body.classList.remove('seated');
  if (full) return page(h('h1', null, 'Alle Plätze sind belegt'), h('p', null, 'Sobald jemand geht, kannst du hier mitspielen.'));
  if (!free.includes(wanted)) {
    const last = Number(local.get('cc-color') ?? -1);
    wanted = free.includes(last) ? last : free[Math.floor(Math.random() * free.length)]!;
  }
  // Someone else joining redraws the colours; what is being typed stays.
  const typed = document.querySelector<HTMLInputElement>('#name');
  const hadFocus = document.activeElement === typed;
  const field = typed ?? h('input', { id: 'name', maxlength: NAME_MAX, placeholder: 'Dein Name', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'go', 'aria-label': 'Dein Name', value: local.get('cc-name') ?? '' });
  const choice = h('div.choice', null, pawn(wanted));
  const swatches = PAWNS.map((c, i) => h('button', {
    type: 'button', role: 'radio', 'aria-label': c.name, 'aria-checked': String(i === wanted), disabled: !free.includes(i), style: { '--pawn': c.hex },
    onclick: () => {
      wanted = i;
      choice.replaceChildren(pawn(i));
      swatches.forEach((s, k) => s.setAttribute('aria-checked', String(k === i)));
    },
  }));
  page(h('h1', null, 'Wer spielt mit?'), choice, h('form.joinform', {
    onsubmit: (e: Event) => {
      e.preventDefault();
      const name = field.value.trim();
      if (!name) return field.focus();
      local.set('cc-name', name);
      local.set('cc-color', String(wanted));
      net.send({ t: 'join', token: token(local, 'cc-phone'), name, color: wanted });
    },
  }, h('div.swatches', { role: 'radiogroup', 'aria-label': 'Farbe' }, swatches), field, h('button.slab.go', null, 'Mitspielen')));
  if (hadFocus) field.focus();
}

function top(title: string) {
  return h('header.top', null, pawn(me!.color), h('b', null, title), fullButton(), h('button.more', { onclick: openMenu, 'aria-label': 'Menü' }, h('i')));
}
// Opened from the home screen there is no browser bar to get rid of.
const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
function fullButton() {
  if (standalone) return null;
  const on = !!document.fullscreenElement;
  return h('button.full', { onclick: toggleFull, 'aria-label': on ? 'Vollbild verlassen' : 'Vollbild' },
    svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: on ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6' })));
}
function toggleFull() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  else homeScreenHelp();
}
document.addEventListener('fullscreenchange', () => document.querySelector('.full')?.replaceWith(fullButton()!));

/** Safari on the iPhone has no full screen for pages, only for what is on the home screen. */
function homeScreenHelp() {
  if (document.querySelector('dialog')) return;
  const d = h('dialog.ask', null, h('h2', null, 'Vollbild'),
    h('p', null, 'Dieser Browser kann das nur über den Home-Bildschirm: Tippe auf „Teilen“, dann auf „Zum Home-Bildschirm“, und öffne Couch Console von dort.'),
    h('p', null, 'Beim ersten Mal gibst du dort deinen Namen noch einmal ein.'),
    h('button.slab.go', { onclick: () => d.close() }, 'Alles klar'));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
function renderWait(text: string) {
  app.replaceChildren(top(me!.name), h('main.page', null, h('div.bob', null, pawn(me!.color)), h('p.big', null, text)));
}

function render() {
  if (!view || !me) return;
  if (view.s === 'game') return renderGame(view);
  closeGame();
  if (!view.leader) return renderWait(view.boss ? `${view.boss} sucht gerade ein Spiel aus.` : 'Gleich geht es los.');
  const v = view;
  const why = blocked(GAMES[v.selected]!, v.count);
  app.replaceChildren(top(me.name), h('main.page.menu', null,
    h('h1', null, 'Was spielen wir?'),
    h('div.games', null, GAMES.map((g, i) => h('button', { 'aria-pressed': String(i === v.selected), onclick: () => send({ s: 'select', i }) }, h('img', { src: g.cover, alt: '' }), h('b', null, g.name)))),
    h('p', null, GAMES[v.selected]!.tagline),
    h('button.slab.go', { disabled: !!why, onclick: () => send({ s: 'start' }) }, why ?? 'Los geht’s')));
}

function renderGame(v: Extract<ShellView, { s: 'game' }>) {
  if (game?.id === v.game) return game.phone?.update(v.v, v.leader);
  closeGame();
  const info = GAMES.find((g) => g.id === v.game);
  if (!info) return location.reload(); // The app was updated while this phone was away.
  const root = h('main.play');
  const mine = (game = { id: v.game, phone: null as PhoneGame | null, root });
  app.replaceChildren(top(me!.name), root);
  document.body.classList.add(`in-${v.game}`);
  info.phone().then(({ default: create }) => {
    if (game !== mine) return;
    mine.phone = create({ root, me: me!, send: (d) => send({ s: 'game', d }) });
    if (view?.s === 'game') mine.phone.update(view.v, view.leader);
  }, () => location.reload());
}
function closeGame() {
  if (!game) return;
  game.phone?.destroy();
  document.body.classList.remove(`in-${game.id}`);
  game = null;
}

function openMenu() {
  if (document.querySelector('dialog')) return;
  const act = (label: string, run: () => void) => h('button.slab', { onclick: () => { d.close(); run(); } }, label);
  const d = h('dialog.ask', null, h('h2', null, me!.name),
    view?.s === 'game' && view.leader && act('Spiel für alle beenden', () => send({ s: 'quit' })),
    act('Platz aufgeben', () => net.send({ t: 'leave' })),
    h('button.slab.go', { onclick: () => d.close() }, 'Weiterspielen'));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}
