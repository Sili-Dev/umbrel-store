import '../wrestle/wrestle.css';
import './heroes.css';
import { h, pawn } from '../../lib/dom.ts';
import { joystick, pad } from '../../lib/stick.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { COMBOS, HEROES, KINDS, MOVES } from './cast.ts';
import { portrait } from './faces.ts';
import type { HeroesView } from './view.ts';
import { AGAIN } from './magna.ts';
import type { Extra } from './sim.ts';

type Fight = Extract<HeroesView, { phase: 'fight' | 'magna' }>;

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let fighting = false;
  let paint: ((v: Fight) => void) | null = null;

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
    Object.assign(stick, { x: 0, z: 0 });
    // A phone that rings must not keep anything pressed.
    for (const b of buttons) b.up();
    if (fighting) push();
  };
  window.addEventListener('blur', release);
  const button = (b: string, label: string) => pad(b, label, () => ctx.send({ t: 'tap', b }), () => ctx.send({ t: 'up', b }));
  let buttons: { up(): void }[] = [];

  function hintFor(v: Fight): [text: string, loud: boolean] {
    if (v.phase === 'magna') return v.charge ? [v.charge === 2 ? 'Voll aufgeladen: loslassen!' : 'Aufladen …', v.charge === 2] : v.light ? ['Du saugst das Licht leer', false] : v.ult >= 100 ? ['Deine Arie ist bereit!', true] : ['Du bist Magna Carta!', false];
    if (v.state === 'ko') return v.wait > 3 || v.help ? [`Am Boden! Jemand muss dir helfen (${v.wait})`, true] : [`K. o.! Zurück in ${v.wait}`, true];
    if (v.state === 'out') return ['Du bist raus bis zum nächsten Akt.', true];
    if (v.charge) return v.charge === 2 ? ['Voll aufgeladen: loslassen!', true] : ['Aufladen …', false];
    if (v.state === 'stun') return ['Gefesselt!', true];
    if (v.lost) return [`Magna Carta hat: ${v.lost}!`, true];
    if (v.combo) return [`Kraft jetzt: ${v.combo}!`, true];
    if (v.carry) return ['Kraft oder Schlag: werfen!', true];
    if (v.light) return ['Du saugst das Licht leer', false];
    if (v.ult >= 100) return ['Ultimate bereit!', true];
    if (v.help) return ['Jemand liegt am Boden: stell dich daneben!', false];
    return ['', false];
  }
  function controls(v: Fight) {
    const hero = v.phase === 'fight' ? HEROES[v.hero]! : null;
    const punch = button('punch', 'Schlag');
    const jump = button('jump', 'Sprung');
    const power = button('power', hero?.force ?? 'Magnet');
    const ult = button('ult', hero?.ult ?? 'Arie');
    ult.el.prepend(h('i.fill'));
    buttons = [punch, jump, power, ult];
    const loads = hero ? hero.body.swing : 1;
    for (const b of [punch, power]) b.el.prepend(h('i.load', { style: { '--load': `${0.65 + loads * 0.35}s` } }));
    // She has three more than the heroes.
    const more = hero ? [] : (Object.entries({ quake: 'Beben', drag: 'Sog', rain: 'Schrottregen' }) as [Extra, string][]).map(([k, label]) => ({ k, b: button(k, label) }));
    for (const { k, b } of more) b.el.classList.add('extra'), b.el.style.setProperty('--cool', `${AGAIN[k]}s`), buttons.push(b);
    const left = joystick('Laufen', () => push());
    stick = left.at;
    const hint = h('p.hint', { 'aria-live': 'polite' });
    if (hero) power.el.style.setProperty('--cool', `${hero.cool}s`);
    ctx.root.replaceChildren(h('div.gloves.volt', { style: { '--hero': hero?.hex ?? '#ff4fd8' } }, left.el, h('div.keys', { class: hero ? 'keys' : 'keys diva' }, more.map((m) => m.b.el), ult.el, jump.el, power.el, punch.el), hint));
    let state = 'free';
    let charge = 0;
    return (v: Fight) => {
      if (v.charge !== charge && v.charge === 2) navigator.vibrate?.([30, 40, 30]);
      charge = v.charge;
      for (const b of [punch, power]) {
        b.el.classList.toggle('loading', v.charge > 0);
        b.el.classList.toggle('loaded', v.charge === 2);
      }
      power.el.classList.toggle('wait', !v.ready);
      if (v.phase === 'magna') for (const { k, b } of more) b.el.classList.toggle('wait', v.waits[k]);
      power.el.classList.toggle('glow', v.phase === 'fight' && !!v.combo);
      if (v.phase === 'fight') {
        power.set(v.carry ? 'Werfen' : hero!.force);
        punch.set(v.carry ? 'Werfen' : 'Schlag');
        if (v.state !== state && (v.state === 'ko' || v.state === 'stun')) navigator.vibrate?.(v.state === 'ko' ? 250 : 80);
        state = v.state;
      }
      ult.el.style.setProperty('--full', `${v.ult}%`);
      ult.el.classList.toggle('glow', v.ult >= 100);
      const [text, loud] = hintFor(v);
      if (hint.textContent !== text) hint.textContent = text;
      hint.classList.toggle('loud', loud);
    };
  }

  function lobby(v: Extract<HeroesView, { phase: 'lobby' }>, leader: boolean) {
    const c = HEROES[v.hero]!;
    const at = ctx.root.querySelector('.closet')?.scrollTop ?? 0;
    const choice = (label: string, on: boolean, msg: object, sub = '') => h('button.choice', { 'aria-pressed': String(on), onclick: () => ctx.send(msg) }, h('b', null, label), sub ? h('small', null, sub) : null);
    const trait = (name: string, n: number) => {
      const five = Math.max(1, Math.min(5, Math.round(n * 5)));
      return h('span', { role: 'img', 'aria-label': `${name}: ${five} von 5` }, name, h('i', null, '●'.repeat(five), h('u', null, '●'.repeat(5 - five))));
    };
    const move = (name: string, what: string) => h('li', null, h('b', null, name), h('small', null, what));
    const page = h('div.closet.volt', { style: { '--hero': c.hex } },
      h('section.me', null, portrait(v.hero, '.large'), h('div', null, h('h1', null, c.name), h('p', null, c.about), h('div.traits', null, trait('Tempo', (c.speed - 4) / 4), trait('Schlagkraft', (c.power * 1.6 + c.body.mass - 1.6) / 2.4), trait('Wendig', c.body.turn / 30)), h('p.kind', { style: { '--kind': KINDS[c.kind].hex } }, KINDS[c.kind].name))),
      h('div.crew', { role: 'group', 'aria-label': 'Figur' }, HEROES.map((x, i) => h('button', { 'aria-pressed': String(i === v.hero), 'aria-label': x.name, disabled: v.taken.includes(i), onclick: () => ctx.send({ t: 'hero', i }) }, portrait(i)))),
      leader ? h('h2', null, 'Spielmodus') : null,
      leader ? h('div.two', { role: 'group', 'aria-label': 'Spielmodus' }, choice('Alle gegen alle', v.mode === 'ffa', { t: 'mode', m: 'ffa' }), choice('Gegen Magna Carta', v.mode === 'boss', { t: 'mode', m: 'boss' })) : null,
      leader && v.mode === 'boss' ? h('h2', null, 'Wer spielt Magna Carta?') : null,
      leader && v.mode === 'boss' ? h('div.two', { role: 'group', 'aria-label': 'Bösewicht' }, choice('Computer', v.villain === 'cpu', { t: 'villain', m: 'cpu' }), choice('Jemand von uns', v.villain === 'human', { t: 'villain', m: 'human' })) : null,
      v.mode === 'boss' && v.villain === 'human' ? choice(v.want ? 'Du hast dich gemeldet' : 'Ich will der Bösewicht sein', v.want, { t: 'want' }) : null,
      h('h2', null, `Das kann ${c.name}`),
      h('ul.moves', null, move(c.air, c.id === 'web' ? 'Im Sprung noch einmal Sprung und halten. Loslassen fliegt weiter, bis zu fünfmal' : 'Sprung, dann noch einmal Sprung'), move(c.force, `Kraft, alle ${String(c.cool).replace('.', ',')} Sekunden`), move('Voll aufgeladen', c.full), move(c.finish, 'Schlag, Schlag, Kraft'), move(c.ult, 'Ultimate: an Lichtern und mit Treffern aufladen'), c.city ? move('Stadt als Waffe', c.city) : null),
      h('h2', null, 'Für alle'),
      h('ul.combos', null, MOVES.map(([keys, name, what]) => h('li', null, h('span', null, keys.map((k) => h('kbd', { 'data-k': k }, k))), h('b', null, name), h('small', null, what)))),
      v.mode === 'boss' ? h('h2', null, 'Kräfte kombinieren') : null,
      v.mode === 'boss' ? h('p.tip', null, 'Bleib nicht an ihr stehen: Sträubt sie sich, entlädt sie sich gleich. Und wer Magna Carta spielt, hat drei Angriffe mehr: Beben, Sog und Schrottregen.') : null,
      v.mode === 'boss' ? h('p.tip', null, 'Leuchtet Magna Carta, trifft sie mit einer Kraft oder einem Finale:') : null,
      v.mode === 'boss' ? h('ul.mix', null, Object.values(COMBOS).filter((x) => x.of.includes(c.kind)).map((x) => {
        const other = x.of[0] === c.kind ? x.of[1] : x.of[0];
        return h('li', null, h('span', { style: { '--kind': KINDS[other].hex } }, `mit ${KINDS[other].name}`), h('b', null, x.name), h('small', null, x.what));
      })) : null,
    );
    ctx.root.replaceChildren(page, h('div.ready', null, leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'start' }) }, 'Kampf starten') : h('p', null, 'Gleich geht es los.')));
    page.scrollTop = at;
  }
  const page = (...c: (Node | null)[]) => ctx.root.replaceChildren(h('div.page', null, c));

  return {
    update(raw, leader) {
      const v = raw as HeroesView | null;
      if (!v) return;
      const fight = v.phase === 'fight' || v.phase === 'magna';
      const key = fight ? v.phase : JSON.stringify([v, leader]);
      if (key !== shown) {
        shown = key;
        if (fighting && !fight) stick = { x: 0, z: 0 };
        fighting = fight;
        paint = fight ? controls(v) : null;
        if (fight) push(true);
        if (v.phase === 'lobby') lobby(v, leader);
        if (v.phase === 'watch') page(h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Der Kampf läuft schon.'), h('p', null, 'Beim nächsten bist du dabei.'));
        if (v.phase === 'results')
          page(h('h1', null, v.title), h('p.big', null, v.text),
            v.award ? h('div.award', null, h('b', null, v.award.title), h('span', null, v.award.text)) : null,
            leader ? h('button.slab.go', { onclick: () => ctx.send({ t: 'again' }) }, 'Noch ein Kampf') : null,
            leader ? h('button.slab', { onclick: () => ctx.send({ t: 'menu' }) }, 'Zurück zum Menü') : h('p', null, 'Gleich geht es weiter.'),
            v.facts.length ? h('dl.facts', null, v.facts.map(([name, value]) => h('div', null, h('dt', null, name), h('dd', null, value)))) : null);
      }
      if (fight) paint?.(v);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
