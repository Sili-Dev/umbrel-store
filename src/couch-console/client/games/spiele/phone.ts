import '../wrestle/wrestle.css';
import './spiele.css';
import { h, pawn } from '../../lib/dom.ts';
import { joystick, pad } from '../../lib/stick.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { CHARS } from '../wrestle/chars.ts';
import { portrait } from '../wrestle/faces.ts';
import { EXTRAS, SPORTS } from './sports.ts';
import { points, type Hint, type Options, type SpieleView } from './view.ts';

type Of<P extends SpieleView['phase']> = Extract<SpieleView, { phase: P }>;
const HINTS: Record<Hint, string> = {
  '': '', serve: 'Dein Aufschlag: Knopf halten!', power: 'Loslassen, wenn der Balken fast voll ist!', turn: 'Dein Ball!', mate: 'Jetzt ist jemand anderes dran', down: 'Uff! Gleich stehst du wieder.',
};
const TEAM = ['Rot', 'Blau'];

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let playing = false;
  let paint: ((v: Of<'play'>) => void) | null = null;
  const face = (i: number, cls = '') => portrait(ctx.me.color, i, cls);

  function push(force = false) {
    const s = JSON.stringify(stick);
    if (s === sent && !force) return;
    sent = s;
    ctx.send({ t: 'stick', ...stick });
  }
  // At most 40 times a second; and now and then anyway, should one get lost.
  const fast = setInterval(() => playing && push(), 25);
  const slow = setInterval(() => playing && push(true), 500);
  const release = () => {
    Object.assign(stick, { x: 0, z: 0 });
    if (playing) push();
  };
  window.addEventListener('blur', release);
  const key = (b: string) => () => ctx.send({ t: 'key', b });

  function controls(v: Of<'play'>) {
    const left = joystick('Laufen und zielen', () => push());
    stick = left.at;
    const ball = pad('hit', 'Ball', key('ball'), key('up'));
    const jump = pad('jump', 'Sprung', key('jump'));
    const extra = pad('extra', EXTRAS[v.char]!.name, key('extra'));
    extra.el.prepend(h('i.fill'), face(v.char));
    const hint = h('p.hint', { 'aria-live': 'polite' });
    ctx.root.replaceChildren(h(`div.gloves.sporty.team${v.team}`, null, left.el, h('div.keys', null, extra.el, jump.el, ball.el), hint));
    let was: Hint = '';
    return (v: Of<'play'>) => {
      ball.set(v.serve ? 'Aufschlag' : 'Ball');
      ball.el.classList.toggle('glow', v.hint === 'turn' || v.serve);
      extra.el.style.setProperty('--full', `${v.armed ? 100 : v.charge}%`);
      extra.el.classList.toggle('glow', v.charge >= 100 && !v.armed);
      const text = v.hint ? HINTS[v.hint] : v.armed ? `${EXTRAS[v.char]!.name}: beim nächsten Ball übers Netz!` : v.charge >= 100 ? 'Dein Extra ist bereit!' : `Du spielst für Team ${TEAM[v.team]}`;
      if (hint.textContent !== text) hint.textContent = text;
      hint.classList.toggle('loud', ['turn', 'serve', 'power'].includes(v.hint));
      if (v.hint !== was && (v.hint === 'turn' || v.hint === 'serve')) navigator.vibrate?.(v.hint === 'serve' ? 120 : 35);
      was = v.hint;
    };
  }

  const set = (o: Partial<Options>) => () => ctx.send({ t: 'opts', o });
  function lobby(v: Of<'lobby'>, leader: boolean) {
    const c = CHARS[v.char]!;
    const at = ctx.root.querySelector('.closet')?.scrollTop ?? 0;
    const choice = (name: string, list: [string, boolean, Partial<Options>][]) => [h('h2', null, name), h('div.picks', { role: 'group', 'aria-label': name }, list.map(([label, on, o]) => h('button', { 'aria-pressed': String(on), onclick: set(o) }, label)))];
    const { opts } = v;
    const page = h('div.closet', null,
      h('section.me', null, face(v.char, '.large'), h('div', null, h('h1', null, c.name), h('p', null, h('b', null, `${EXTRAS[v.char]!.name}: `), EXTRAS[v.char]!.volley))),
      h('div.crew', { role: 'group', 'aria-label': 'Figur' }, CHARS.map((x, i) => h('button', { 'aria-pressed': String(i === v.char), 'aria-label': x.name, onclick: () => ctx.send({ t: 'char', i }) }, face(i)))),
      ...(leader ? [
        ...choice('Runden', ([3, 5, 7] as const).map((n) => [String(n), opts.rounds === n, { rounds: n }])),
        ...choice('Computer', (['Gemütlich', 'Sportlich', 'Gnadenlos'] as const).map((n, i) => [n, opts.level === i, { level: i as 0 | 1 | 2 }])),
        ...choice('Pannen', [['An', opts.mishaps, { mishaps: true }], ['Aus', !opts.mishaps, { mishaps: false }]]),
        ...(v.people > 1 && v.people <= 4 ? choice('Teams', [['Gegeneinander', !opts.together, { together: false }], ['Alle zusammen', opts.together, { together: true }]]) : []),
      ] : []),
      h('h2', null, 'So geht’s'),
      h('ul.combos', null, SPORTS[0]!.how.map(([k, what]) => h('li', null, h('span', null, h('kbd', null, k)), h('b', null, ''), h('small', null, what)))),
    );
    ctx.root.replaceChildren(page, h('div.ready', null, leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Spiele starten') : h('p', null, 'Gleich geht es los.')));
    page.scrollTop = at;
  }
  const page = (...c: (Node | null)[]) => ctx.root.replaceChildren(h('div.page', null, c));
  const next = (leader: boolean, label: string) => (leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'next' }) }, label) : null);

  function show(v: SpieleView, leader: boolean) {
    switch (v.phase) {
      case 'lobby':
        return lobby(v, leader);
      case 'vote':
        return page(h('h1', null, 'Was spielen wir?'), h('div.urn', { role: 'group', 'aria-label': 'Sportart' }, SPORTS.map((s, i) => h('button', { disabled: !v.open[i], 'aria-pressed': String(v.mine === i), style: { '--hex': s.hex }, onclick: () => ctx.send({ t: 'vote', i }) }, h('b', null, s.name), h('small', null, v.open[i] ? s.season : s.ready ? 'setzt eine Runde aus' : 'kommt bald')))),
          h('p', null, v.mine === null ? 'Deine Stimme ist ein Los.' : 'Dein Los ist im Topf.'));
      case 'draw':
        return page(h('h1', null, v.won === null ? 'Das Los entscheidet …' : `${SPORTS[v.won]!.name}!`), v.won !== null && v.mine === v.won ? h('p.big', null, 'Dein Los hat gewonnen.') : null);
      case 'how':
        return page(face(v.char, '.medal'), h('h1', null, `Team ${TEAM[v.team]}`), h('p.big', null, `${EXTRAS[v.char]!.name}: ${EXTRAS[v.char]!.volley}`), next(leader, 'Los geht’s'));
      case 'watch':
        return page(h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Die Runde läuft schon.'), h('p', null, 'Bei der nächsten bist du dabei.'));
      case 'after':
        return page(h('h1', null, v.won ? 'Gewonnen!' : 'Diesmal nicht!'), h('p.big', null, `${v.score[0]}:${v.score[1]}`), h('p', null, `Du bekommst ${points(v.got)}${v.star ? ', einen davon für die Glanzleistung' : ''}.`));
      case 'table':
        return page(h('h1', null, v.place ? `Platz ${v.place}` : 'Willkommen!'), h('p.big', null, points(v.points)), h('p', null, v.left === 1 ? 'Noch eine Runde.' : `Noch ${v.left} Runden.`), next(leader, 'Weiter'));
      case 'final':
        return page(h('h1', null, v.together !== null ? (v.together === 1 ? '1 Runde gewonnen' : `${v.together} Runden gewonnen`) : v.place === 1 ? 'Du hast gewonnen!' : v.place ? `Platz ${v.place}` : 'Das war’s'), h('p.big', null, points(v.points)),
          leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Noch einmal') : null,
          leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.'));
    }
  }

  return {
    update(raw, leader) {
      const v = raw as SpieleView | null;
      if (!v) return;
      const now = v.phase === 'play' ? 'play' : JSON.stringify([v, leader]);
      if (now !== shown) {
        shown = now;
        if (playing && v.phase !== 'play') stick = { x: 0, z: 0 };
        playing = v.phase === 'play';
        paint = v.phase === 'play' ? controls(v) : null;
        if (playing) push(true);
        else show(v, leader);
      }
      if (v.phase === 'play') paint?.(v);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
