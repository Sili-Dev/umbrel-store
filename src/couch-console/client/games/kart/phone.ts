import './kart.css';
import { h, pawn } from '../../lib/dom.ts';
import { botsRow } from '../bots.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { ITEM_NAMES, itemIcon } from './icons.ts';
import { stopwatch, tally, type KartView } from './view.ts';

/** How far the thumb moves for full lock. */
const REACH = 62;

export default function create(ctx: PhoneCtx): PhoneGame {
  const now = { st: 0, dr: 0, br: 0 };
  let sent = '';
  let shown = '';
  let itemButton: HTMLElement | null = null;

  function push(force = false) {
    const s = JSON.stringify(now);
    if (s === sent && !force) return;
    sent = s;
    ctx.send({ ...now });
  }
  // Steering goes out at most 40 times a second; and now and then anyway, should one get lost.
  const fast = setInterval(push, 25);
  const slow = setInterval(() => itemButton && push(true), 500);
  const release = () => {
    now.st = now.dr = now.br = 0;
    push();
  };
  window.addEventListener('blur', release);

  function steering() {
    const knob = h('i.knob');
    const pad = h('div.steer', { role: 'slider', 'aria-label': 'Lenken' }, h('span', null, 'Hier wischen zum Lenken'), h('div.rail', null, knob));
    let finger = -1;
    let origin = 0;
    const set = (v: number) => {
      now.st = Math.round(v * 100) / 100;
      knob.style.setProperty('--at', String(v));
    };
    pad.onpointerdown = (e) => {
      if (finger >= 0) return;
      finger = e.pointerId;
      pad.setPointerCapture(finger);
      origin = e.clientX;
      pad.classList.add('used');
    };
    pad.onpointermove = (e) => {
      if (e.pointerId !== finger) return;
      const d = e.clientX - origin;
      // The middle follows the thumb, so turning back answers at once.
      if (Math.abs(d) > REACH) origin = e.clientX - Math.sign(d) * REACH;
      set(Math.max(-1, Math.min(1, d / REACH)));
    };
    pad.onpointerup = pad.onpointercancel = (e) => {
      if (e.pointerId !== finger) return;
      finger = -1;
      set(0);
    };
    return pad;
  }
  function hold(cls: string, label: string, key: 'dr' | 'br') {
    const b = h('button', { class: cls }, label);
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      now[key] = 1;
      b.classList.add('down');
      push();
    };
    b.onpointerup = b.onpointercancel = () => {
      now[key] = 0;
      b.classList.remove('down');
      push();
    };
    b.oncontextmenu = (e) => e.preventDefault();
    return b;
  }
  const wait = (...c: (Node | null)[]) => {
    itemButton = null;
    release();
    ctx.root.replaceChildren(h('div.page', null, c));
  };

  return {
    update(raw, leader) {
      const v = raw as KartView | null;
      if (!v) return;
      const key = v.phase === 'drive' ? 'drive' : JSON.stringify([v, leader]);
      if (key !== shown) {
        shown = key;
        if (v.phase === 'lobby')
          return wait(h('h1', null, 'Seifenkisten-Cup'), h('p', null, v.drives ? 'Wische zum Lenken. Gas gibt dein Kart von selbst.' : 'Diesmal fahren vier andere. Im nächsten Rennen bist du früh dran.'),
            ...(leader ? [...botsRow(v.bots, ctx.send), h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Rennen starten')] : [h('p', null, 'Gleich geht es los.')]));
        if (v.phase === 'watch') return wait(h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Diesmal fahren vier andere.'), h('p', null, 'Im nächsten Rennen bist du früh dran.'));
        if (v.phase === 'finished') return wait(h('h1', null, `Platz ${v.place}!`), h('p', null, 'Die anderen fahren noch.'));
        if (v.phase === 'results')
          return wait(h('h1', null, v.time !== null ? stopwatch(v.time) : v.place ? `Platz ${v.place}` : 'Rennen vorbei'), h('p.big', null, v.time !== null ? 'So schnell warst du.' : `${tally(v.points)} heute`),
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Nächstes Rennen') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.'));
        itemButton = h('button.item', { onpointerdown: () => ctx.send({ t: 'use' }), oncontextmenu: (e: Event) => e.preventDefault() });
        ctx.root.replaceChildren(h('div.pad', null, steering(), itemButton, hold('brake', 'Bremse', 'br'), hold('driftb', 'Drift', 'dr')));
        itemButton.dataset.item = '-';
        push(true);
      }
      if (v.phase === 'drive' && itemButton && itemButton.dataset.item !== String(v.item)) {
        itemButton.dataset.item = String(v.item);
        itemButton.classList.toggle('full', !!v.item);
        itemButton.replaceChildren(...(v.item ? [itemIcon(v.item), h('b', null, ITEM_NAMES[v.item])] : [h('span', null, 'Kein Item')]));
        if (v.item) navigator.vibrate?.(30);
      }
      if (v.phase === 'drive' && v.spin) navigator.vibrate?.(200);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
