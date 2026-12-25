import './wrestle.css';
import { h, pawn } from '../../lib/dom.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { ARENAS } from './arenas.ts';
import { CHARS, COMBOS } from './chars.ts';
import { portrait } from './faces.ts';
import { ITEM_NAMES, type State } from './sim.ts';
import { wonRounds, type WrestleView } from './view.ts';

const MAPS = import.meta.glob<string>('./art/map-*.webp', { eager: true, query: '?url', import: 'default' });

/** How far the thumb moves for full speed. */
const REACH = 54;
const HINTS: Partial<Record<State, string>> = {
  ko: 'K. o.! Drück schnell, um aufzuwachen!',
  held: 'Drück schnell, um dich loszureißen!',
  ledge: 'Du hängst! Springen zum Hochklettern!',
  out: 'Du bist raus. Gleich kommt die nächste Runde.',
};

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let fighting = false;
  let state: State = 'free';
  let paint: ((v: Extract<WrestleView, { phase: 'fight' }>) => void) | null = null;
  const face = (i: number, cls = '') => portrait(ctx.me.color, i, cls);

  function push(force = false) {
    const s = JSON.stringify(stick);
    if (s === sent && !force) return;
    sent = s;
    ctx.send({ t: 'stick', ...stick });
  }
  // At most 40 times a second; and now and then anyway, should one get lost.
  const fast = setInterval(() => fighting && push(), 25);
  const slow = setInterval(() => fighting && push(true), 500);
  const release = () => {
    stick = { x: 0, z: 0 };
    if (fighting) push();
  };
  window.addEventListener('blur', release);

  function joystick() {
    const knob = h('i.thumb');
    const ring = h('div.ring', null, knob);
    const pad = h('div.stick', { role: 'application', 'aria-label': 'Laufen' }, ring, h('span', null, 'Laufen'));
    let finger = -1;
    let origin = { x: 0, y: 0 };
    const show = (x: number, y: number) => {
      knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    };
    pad.onpointerdown = (e) => {
      if (finger >= 0) return;
      finger = e.pointerId;
      pad.setPointerCapture(finger);
      origin = { x: e.clientX, y: e.clientY };
      // The stick comes to the thumb.
      const b = pad.getBoundingClientRect();
      ring.style.left = `${e.clientX - b.left}px`;
      ring.style.top = `${e.clientY - b.top}px`;
      pad.classList.add('used');
    };
    pad.onpointermove = (e) => {
      if (e.pointerId !== finger) return;
      let [dx, dy] = [e.clientX - origin.x, e.clientY - origin.y];
      const l = Math.hypot(dx, dy);
      if (l > REACH) [dx, dy] = [(dx / l) * REACH, (dy / l) * REACH];
      show(dx, dy);
      const r = (v: number) => Math.round((v / REACH) * 50) / 50;
      stick = l < 8 ? { x: 0, z: 0 } : { x: r(dx), z: r(dy) };
    };
    pad.onpointerup = pad.onpointercancel = (e) => {
      if (e.pointerId !== finger) return;
      finger = -1;
      show(0, 0);
      stick = { x: 0, z: 0 };
      push();
    };
    return pad;
  }
  function button(cls: string, b: string, label: string) {
    const text = h('b', null, label);
    const el = h(`button.${cls}`, null, text);
    el.onpointerdown = () => {
      ctx.send({ t: 'tap', b });
      el.classList.add('down');
      navigator.vibrate?.(12);
    };
    el.onpointerup = el.onpointercancel = el.onpointerleave = () => el.classList.remove('down');
    el.oncontextmenu = (e) => e.preventDefault();
    return { el, set: (t: string) => text.textContent !== t && (text.textContent = t) };
  }

  function ring(v: Extract<WrestleView, { phase: 'fight' }>) {
    const c = CHARS[v.char]!;
    const punch = button('punch', 'punch', 'Schlag');
    const grab = button('grab', 'grab', 'Greifen');
    const jump = button('jump', 'jump', 'Springen');
    const special = button('special', 'special', c.specialName);
    special.el.prepend(face(v.char));
    special.el.style.setProperty('--cool', `${c.cool}s`);
    const hint = h('p.hint', { 'aria-live': 'polite' });
    ctx.root.replaceChildren(h('div.gloves', null, joystick(), h('div.keys', null, special.el, jump.el, grab.el, punch.el), hint));
    return (v: Extract<WrestleView, { phase: 'fight' }>) => {
      punch.set(v.holding ? 'Kopfnuss' : v.item === 'bomb' || v.item === 'banana' ? 'Werfen' : v.item ? 'Zuhauen' : 'Schlag');
      grab.set(v.holding ? 'Wurf' : v.item ? 'Werfen' : 'Greifen');
      jump.set(v.holding ? 'Rammbock' : v.state === 'ledge' ? 'Hoch!' : 'Springen');
      special.el.classList.toggle('wait', !v.ready);
      const text = HINTS[v.state] ?? (v.item ? `Du hast: ${ITEM_NAMES[v.item]}` : '');
      if (hint.textContent !== text) hint.textContent = text;
      hint.classList.toggle('loud', v.state !== 'free' && v.state !== 'down');
      if (v.state !== state) {
        if (v.state === 'ko' || v.state === 'out') navigator.vibrate?.(250);
        else if (v.state === 'held' || v.state === 'ledge') navigator.vibrate?.(80);
        state = v.state;
      }
    };
  }

  function lobby(v: Extract<WrestleView, { phase: 'lobby' }>, leader: boolean) {
    const c = CHARS[v.char]!;
    const meter = (name: string, n: number) => h('span.meter', { role: 'img', 'aria-label': `${name}: ${Math.round(n * 5)} von 5` }, name, h('i', null, h('u', { style: { width: `${Math.round(n * 100)}%` } })));
    // 0.8 is the least any of them has, about 1.35 the most.
    const share = (x: number) => Math.max(0.15, Math.min(1, (x - 0.7) / 0.6));
    const old = ctx.root.querySelector('.closet');
    const at = old?.scrollTop ?? 0;
    const maps = [-1, ...ARENAS.map((_, i) => i)];
    const page = h('div.closet', null,
      h('section.me', null, face(v.char, '.large'), h('div', null, h('h1', null, c.name), h('p', null, h('b', null, `${c.specialName}: `), c.about), h('div.meters', null, meter('Tempo', share(c.speed)), meter('Kraft', share(c.power)), meter('Gewicht', share(c.weight))))),
      h('div.crew', { role: 'group', 'aria-label': 'Figur' }, CHARS.map((x, i) => h('button', { 'aria-pressed': String(i === v.char), 'aria-label': x.name, onclick: () => ctx.send({ t: 'char', i }) }, face(i)))),
      leader ? h('h2', null, 'Map') : null,
      leader ? h('div.maps', { role: 'group', 'aria-label': 'Map' }, maps.map((i) => h('button', { 'aria-pressed': String(i === v.map), onclick: () => ctx.send({ t: 'map', i }) }, i < 0 ? h('span.dice', null, '?') : h('img', { src: MAPS[`./art/map-${ARENAS[i]!.id}.webp`], alt: '' }), h('b', null, i < 0 ? 'Zufall' : ARENAS[i]!.name)))) : null,
      h('h2', null, 'Kombos'),
      h('ul.combos', null, COMBOS.map(([keys, name, what]) => h('li', null, h('span', null, keys.map((k) => h('kbd', { 'data-k': k }, k))), h('b', null, name), h('small', null, what)))),
    );
    ctx.root.replaceChildren(page, h('div.ready', null, leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Kampf starten') : h('p', null, 'Gleich geht es los.')));
    page.scrollTop = at;
  }
  const page = (...c: (Node | null)[]) => ctx.root.replaceChildren(h('div.page', null, c));

  return {
    update(raw, leader) {
      const v = raw as WrestleView | null;
      if (!v) return;
      const key = v.phase === 'fight' ? `fight${v.round}` : JSON.stringify([v, leader]);
      if (key !== shown) {
        shown = key;
        const was = fighting;
        fighting = v.phase === 'fight';
        if (was && !fighting) stick = { x: 0, z: 0 };
        // From round to round the pad stays, so a thumb that rests on it is not lost.
        if (v.phase === 'fight') {
          if (!was) paint = ring(v);
          state = 'free';
          push(true);
        } else paint = null;
        if (v.phase === 'lobby') lobby(v, leader);
        if (v.phase === 'watch') page(h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Der Kampf läuft schon.'), h('p', null, 'Beim nächsten bist du dabei.'));
        if (v.phase === 'after') page(h('h1', null, v.won ? 'Du gewinnst die Runde!' : v.winner ? `${v.winner} gewinnt die Runde` : 'Unentschieden!'), h('p.big', null, wonRounds(v.wins)), h('p', null, 'Drei Siege machen dich zum Champion.'));
        if (v.phase === 'results')
          page(h('h1', null, v.place === 1 ? 'Du bist Champion!' : v.place ? `Platz ${v.place}` : 'Kampf vorbei'), v.place ? h('p.big', null, `${wonRounds(v.wins)}, ${v.kos === 1 ? '1 Rauswurf' : `${v.kos} Rauswürfe`}`) : null,
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Noch ein Kampf') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.'));
      }
      if (v.phase === 'fight') paint?.(v);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
