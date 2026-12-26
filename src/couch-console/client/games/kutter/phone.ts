import '../wrestle/wrestle.css';
import './kutter.css';
import { h } from '../../lib/dom.ts';
import { joystick, pad } from '../../lib/stick.ts';
import { botsRow } from '../bots.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { CHARS } from './chars.ts';
import { portrait } from './faces.ts';
import type { KutterView } from './view.ts';

type Play = Extract<KutterView, { phase: 'play' }>;
const HOW: [string, string][] = [
  ['Aufspringen', 'Neben dem Kutter bringt dich jeder Sprung an Bord.'],
  ['Ans Steuer', 'Gas und Bremse halten. Stick nach oben und unten lenkt, nach links mit Gas fährt zurück.'],
  ['An die Winde', 'Anker werfen oder zu Fuß weit nach oben tragen. Dann ruhig und gleichmäßig kurbeln.'],
  ['Schieben', 'Hinten am Kutter gedrückt halten. Je mehr Vögel, desto besser.'],
  ['Planke nehmen', 'Hilft über weichen Sand und den Graben. Vor die Räder legen.'],
];

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let playing = false;
  let paint: ((v: Play) => void) | null = null;

  function push(force = false) {
    const s = JSON.stringify(stick);
    if (s === sent && !force) return;
    sent = s;
    ctx.send({ t: 'stick', ...stick });
  }
  // At most 40 times a second; and now and then anyway, should one get lost.
  const fast = setInterval(() => playing && push(), 25);
  const slow = setInterval(() => playing && push(true), 500);
  let lift = () => {};
  const release = () => {
    Object.assign(stick, { x: 0, z: 0 });
    lift();
    if (playing) push();
  };
  window.addEventListener('blur', release);
  const key = (b: string) => () => ctx.send({ t: 'key', b });

  function controls(v: Play) {
    const left = joystick('Laufen und lenken', () => push());
    stick = left.at;
    const main = pad('do', v.offer.main, key('main'), key('mainUp'));
    const second = pad('hop', v.offer.second, key('second'), key('secondUp'));
    const exit = pad('exit', 'Aufstehen', key('exit'));
    lift = () => {
      main.up();
      second.up();
    };
    const hint = h('p.hint', { 'aria-live': 'polite' });
    const keys = h('div.keys', null, exit.el, second.el, main.el);
    ctx.root.replaceChildren(h('div.gloves.helm', null, left.el, keys, hint));
    let was = '';
    return ({ offer, hint: text, loud }: Play) => {
      main.set(offer.main);
      second.set(offer.second);
      main.el.classList.toggle('idle', offer.main === '–' || offer.main === 'Greifen');
      second.el.classList.toggle('idle', offer.second === '–');
      keys.classList.toggle('seated', offer.exit);
      exit.el.hidden = !offer.exit;
      if (hint.textContent !== text) hint.textContent = text;
      hint.classList.toggle('loud', loud);
      if (loud && text !== was) navigator.vibrate?.(60);
      was = loud ? text : '';
    };
  }

  function lobby(v: Extract<KutterView, { phase: 'lobby' }>, leader: boolean) {
    const at = ctx.root.querySelector('.closet')?.scrollTop ?? 0;
    const c = CHARS[v.char]!;
    const page = h('div.closet', null,
      h('section.me', null, portrait(ctx.me.color, v.char, 'large'), h('div', null, h('h1', null, c.name), h('p', null, c.about))),
      h('div.crew.birds', { role: 'group', 'aria-label': 'Vogel' }, CHARS.map((x, i) => h('button', { 'aria-pressed': String(i === v.char), 'aria-label': x.name, onclick: () => ctx.send({ t: 'char', i }) }, portrait(ctx.me.color, i)))),
      ...(leader ? botsRow(v.bots, ctx.send) : []),
      h('h2', null, 'So geht’s'),
      h('ul.combos', null, HOW.map(([k, what]) => h('li', null, h('span', null, h('kbd', null, k)), h('small', null, what)))),
    );
    ctx.root.replaceChildren(page, h('div.ready', null, leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Leinen los!') : h('p', null, 'Gleich geht es los.')));
    page.scrollTop = at;
  }

  return {
    update(raw, leader) {
      const v = raw as KutterView | null;
      if (!v) return;
      const now = v.phase === 'play' ? 'play' : JSON.stringify([v, leader]);
      if (now !== shown) {
        shown = now;
        if (playing && v.phase !== 'play') stick = { x: 0, z: 0 };
        playing = v.phase === 'play';
        paint = v.phase === 'play' ? controls(v) : null;
        if (playing) push(true);
        else lift = () => {};
        if (v.phase === 'lobby') lobby(v, leader);
        if (v.phase === 'results')
          ctx.root.replaceChildren(h('div.page', null, portrait(ctx.me.color, v.char, 'medal'), h('h1', null, v.award.name), h('p.big', null, v.award.why), h('p', null, `Die Düne in ${v.time} geschafft.`),
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Noch einmal') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.')));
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
