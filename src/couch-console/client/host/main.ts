import '@fontsource/lilita-one';
import '@fontsource-variable/figtree';
import '../style.css';
import QRCode from 'qrcode';
import type { PlayerInfo, ToClient } from '../../shared/protocol.ts';
import { MAX_PLAYERS } from '../../shared/protocol.ts';
import { blocked, crowd, GAMES } from '../games/registry.ts';
import type { HostGame, ShellInput, ShellView } from '../games/types.ts';
import { h, pawn } from '../lib/dom.ts';
import { outdated, renew } from '../lib/fresh.ts';
import { connect } from '../lib/net.ts';
// From the start, so that a click in the menu counts for the games.
import '../lib/sound.ts';
import { local, tab, token } from '../lib/store.ts';
import { keepAwake } from './awake.ts';

const app = document.getElementById('app')!;
let players: PlayerInfo[] = [];
let selected = 0;
let state: 'connecting' | 'taken' | 'lost' | 'ok' = 'connecting';
/** A game that was running before this page was reloaded. */
let pending: { id: string; state: unknown } | null = null;
/** Whether the running game takes photos and videos. */
let media = false;
let takeBack = false;
/** The build to change to as soon as no game is running. */
let newer: string | null = null;
let running: { id: string; game: HostGame | null; root: HTMLElement } | null = null;

const net = connect({
  open: () => {
    claim(takeBack);
    takeBack = false;
  },
  message,
  down: () => app.classList.add('offline'),
  replaced: () => {},
});
const claim = (takeover = false) => net.send({ t: 'host', token: token(tab, 'cc-host'), takeover });

function setMedia(open: boolean) {
  media = open;
  net.send({ t: 'media', open });
}

/** The first person whose phone is reachable runs the menu. */
const leader = () => players.find((p) => p.connected) ?? null;

function message(m: ToClient) {
  switch (m.t) {
    case 'build':
      newer = outdated(m.id) ? m.id : null;
      if (newer && !running) renew(newer);
      break;
    case 'host-ok': {
      app.classList.remove('offline');
      const first = state !== 'ok';
      state = 'ok';
      keepAwake(true);
      if (first && !running) {
        const saved = JSON.parse(tab.get('cc-game') ?? 'null') as { id: string; state: unknown } | null;
        // The list of players comes right after this message.
        if (saved && GAMES.some((g) => g.id === saved.id)) pending = saved;
        renderHome();
      }
      // It may have been said while the connection was down. A game that comes back says it itself.
      if (!pending) setMedia(media);
      break;
    }
    case 'host-taken':
      state = 'taken';
      renderNotice('Die Konsole läuft schon', 'Ein anderer Bildschirm ist schon dran. Wenn du hierher wechselst, endet ein laufendes Spiel.', [
        h('a.slab.go', { href: '/join' }, 'Hier mitspielen'),
        h('button.slab', { onclick: () => claim(true) }, 'Diesen Bildschirm nehmen'),
      ]);
      break;
    case 'host-lost':
      state = 'lost';
      keepAwake(false);
      stop(false);
      renderNotice('Ein anderer Bildschirm hat übernommen', 'Die Konsole läuft jetzt dort.', [
        h('button.slab.go', { onclick: () => { state = 'connecting'; takeBack = true; net.restart(); } }, 'Hierher zurückholen'),
      ]);
      break;
    case 'players':
      players = m.players;
      if (pending) {
        const p = pending;
        pending = null;
        void start(p.id, p.state);
      }
      if (running) running.game?.playersChanged();
      else renderHome();
      sendViews();
      break;
    case 'joined':
      sendView(m.id);
      break;
    case 'input':
      input(m.id, m.d as ShellInput);
      break;
  }
}

function input(id: number, m: ShellInput) {
  if (!m || typeof m !== 'object') return;
  if (m.s === 'game') return running?.game?.input(id, m.d);
  if (id !== leader()?.id) return;
  if (m.s === 'quit') return stop();
  if (running) return;
  if (m.s === 'select' && GAMES[m.i]) select(m.i);
  if (m.s === 'start') tryStart();
}

function view(id: number): ShellView {
  const boss = leader();
  const isLeader = boss?.id === id;
  if (running) return { s: 'game', leader: isLeader, game: running.id, v: running.game?.view(id) ?? null };
  return { s: 'menu', leader: isLeader, boss: boss?.name ?? '', selected, count: present() };
}
const present = () => players.filter((p) => p.connected).length;
function sendView(id: number) {
  // Phones wait on their old screen until the game is loaded.
  if (!running || running.game) net.send({ t: 'view', id, d: view(id) });
}
const sendViews = () => players.forEach((p) => p.connected && sendView(p.id));

function select(i: number) {
  selected = i;
  renderHome();
  sendViews();
}
function tryStart() {
  const g = GAMES[selected]!;
  if (!blocked(g, present())) void start(g.id, null);
}

async function start(id: string, saved: unknown) {
  const info = GAMES.find((g) => g.id === id)!;
  const root = h('main.stage');
  const mine = (running = { id, game: null as HostGame | null, root });
  app.replaceChildren(root, h('button.leave', { onclick: askQuit, title: 'Spiel beenden (Esc)' }, 'Beenden'));
  try {
    const { default: create } = await info.host();
    if (running !== mine) return;
    mine.game = create({
      root,
      players: () => players,
      leader: () => leader()?.id ?? null,
      refresh: (to) => (to === undefined ? sendViews() : sendView(to)),
      media: setMedia,
      end: () => running === mine && stop(),
      save: (s) => tab.set('cc-game', JSON.stringify({ id, state: s })),
      saved,
    });
    sendViews();
  } catch (e) {
    console.error(e);
    if (running === mine) stop();
    toast('Das Spiel konnte nicht starten. Lade die Seite neu und versuche es noch einmal.');
  }
}

function stop(home = true) {
  running?.game?.destroy();
  running = null;
  if (state === 'ok') setMedia(false);
  media = false;
  tab.set('cc-game', null);
  if (!home || (newer && renew(newer))) return;
  renderHome();
  sendViews();
}

function askQuit() {
  if (!running || document.querySelector('dialog')) return;
  const d = h('dialog.ask', null, h('h2', null, 'Spiel beenden?'), h('p', null, 'Alle kommen zurück ins Menü.'), h('div.row', null,
    h('button.slab', { onclick: () => d.close() }, 'Weiterspielen'),
    h('button.slab.go', { onclick: () => { d.close(); stop(); } }, 'Beenden')));
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

function toast(text: string) {
  const t = h('div.toast', { role: 'alert' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), 7000);
}

function renderNotice(title: string, text: string, actions: Node[]) {
  app.replaceChildren(h('main.notice', null, h('h1', null, title), h('p', null, text), h('div.row', null, actions)));
}

// The address in the QR code. Some phones cannot find "umbrel.local", so it can be changed.
const address = () => local.get('cc-address') ?? location.host;
function editAddress() {
  const field = h('input', { value: address(), autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Adresse' });
  const save = (v: string | null) => { local.set('cc-address', v); d.close(); renderHome(); };
  const form = h('form', { method: 'dialog', onsubmit: (e: Event) => {
    e.preventDefault();
    const typed = field.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    // Without a port the QR code would lead to the Umbrel dashboard.
    save(typed ? (/:\d+$/.test(typed) || !location.port ? typed : `${typed}:${location.port}`) : null);
  } },
    h('h2', null, 'Handys finden die Seite nicht?'),
    h('p', null, 'Manche Handys kennen „umbrel.local“ nicht. Trage hier die IP-Adresse deines Umbrel ein, zum Beispiel 192.168.1.20.'),
    field,
    h('div.row', null, h('button.slab', { type: 'button', onclick: () => save(null) }, 'Zurücksetzen'), h('button.slab.go', null, 'Speichern')));
  const d = h('dialog.ask', null, form);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  field.select();
}

function renderHome() {
  if (state !== 'ok' || running) return;
  const boss = leader();
  const url = `${location.protocol}//${address()}/join`;
  const qr = h('canvas.qr', { role: 'img', 'aria-label': `QR-Code zu ${url}` });
  void QRCode.toCanvas(qr, url, { margin: 1, width: 640, color: { dark: '#13271fff', light: '#fffdf6ff' } }).then(() => qr.removeAttribute('style'));
  const games = GAMES.map((g, i) => {
    const why = blocked(g, present());
    return h(`button.cover${i === selected ? '.on' : ''}`, { onclick: () => { select(i); tryStart(); }, 'data-game': g.id },
      h('img', { src: g.cover, alt: '' }), h('b', null, g.name), h('span', null, players.length ? (why ?? crowd(g)) : crowd(g)));
  });
  const places = Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = players[i];
    if (!p) return h('li.place', null, pawn(null));
    return h(`li.place${p.connected ? '' : '.away'}`, null,
      p === boss && h('i.crown', { title: 'Steuert das Menü' }),
      pawn(p.color), h('span.name', null, p.name),
      h('button.kick', { onclick: () => net.send({ t: 'kick', id: p.id }), 'aria-label': `${p.name} entfernen` }, '×'));
  });
  app.replaceChildren(h('main.home', null,
    h('section.join', null,
      h('h1', null, 'Couch Console'),
      h('div.ticket', null, qr, h('p', null, 'Mit dem Handy scannen und mitspielen'), h('code', null, `${address()}/join`)),
      h('button.link', { onclick: editAddress }, 'Handy findet die Seite nicht?')),
    h('section.shelf', null, h('div.covers', null, games), h('p.tagline', null, GAMES[selected]!.tagline)),
    h('section.players', null,
      h('ol', null, places),
      h('p', null, boss ? `${boss.name} wählt auf dem Handy das Spiel aus.` : 'Wer zuerst da ist, wählt das Spiel aus.'),
      h('button.link', { onclick: fullscreen }, 'Vollbild'))));
}

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || document.querySelector('dialog')) return;
  if (e.key === 'f') fullscreen();
  if (e.key === 'Escape' && running) {
    e.preventDefault(); // Otherwise the same key press closes the dialog again.
    askQuit();
  }
  if (running || state !== 'ok') return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') select((selected + (e.key === 'ArrowRight' ? 1 : -1) + GAMES.length) % GAMES.length);
  if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) tryStart();
});
// The "Beenden" button only shows while the mouse moves.
let idle = 0;
addEventListener('mousemove', () => {
  document.body.classList.add('mouse');
  clearTimeout(idle);
  idle = window.setTimeout(() => document.body.classList.remove('mouse'), 2500);
});
