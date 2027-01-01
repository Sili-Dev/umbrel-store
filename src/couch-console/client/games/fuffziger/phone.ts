import '../wrestle/wrestle.css';
import './fuffziger.css';
import { h, pawnHex, svg } from '../../lib/dom.ts';
import { joystick, pad } from '../../lib/stick.ts';
import { drawStroke, H, INKS, MAX_POINTS, W, type Stroke } from '../draw/strokes.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { D as DEEP, PLACES, SHOP, SOLID, STATUE, W as WIDE } from './museum.ts';
import { BRUSHES, drawMotif, drawSheet, MOTIFS, type Sheet } from './paintings.ts';
import { portrait } from './portrait.ts';
import type { FuffView, MapView, Play } from './view.ts';

type Easel = Extract<Play, { role: 'easel' }>;
type Walk = Exclude<Play, Easel>;
const HOW: [string, string][] = [
  ['Foto machen', 'Vor dem Bild stehen bleiben und gedrückt halten.'],
  ['Aufs WC', 'Dort malst du das Foto ab. Die Zeit läuft weiter.'],
  ['Tauschen', 'Zurück zum Bild. Das Original wandert unter deinen Arm.'],
  ['Rausbringen', 'Mit dem Original zum Ausgang, ganz unauffällig.'],
];
const GUARD: [string, string][] = [
  ['Verhaften', 'Nah herangehen und gedrückt halten. Drei Fehlgriffe, und du bist gefeuert.'],
  ['Fälschung!', 'Vor einem Bild melden. Stimmt es, gehen die Ausgänge zu.'],
];
const NAMES = ['Schwarz', 'Grau', 'Braun', 'Rot', 'Orange', 'Gelb', 'Grün', 'Türkis', 'Blau', 'Lila', 'Rosa', 'Haut', 'Weiß'];

function canvas(draw: (g: CanvasRenderingContext2D) => void, label: string) {
  const c = h('canvas', { width: W, height: H, role: 'img', 'aria-label': label });
  draw(c.getContext('2d')!);
  return c;
}
const list = (rows: [string, string][]) => h('ul.combos', null, rows.map(([k, what]) => h('li', null, h('span', null, h('kbd', null, k)), h('small', null, what))));

/** The floor plan. Only thieves get one. */
function plan() {
  const marks = svg('g', {});
  const el = svg('svg', { viewBox: `${-WIDE / 2} ${-DEEP / 2 - 0.6} ${WIDE} ${DEEP + 0.6}`, class: 'ff-map', role: 'img', 'aria-label': 'Karte' },
    svg('rect', { x: -WIDE / 2, y: -DEEP / 2, width: WIDE, height: DEEP, class: 'floor' }),
    ...SOLID.map((b) => svg('rect', { x: b.x0, y: b.z0, width: b.x1 - b.x0, height: b.z1 - b.z0, class: 'solid' })),
    svg('circle', { cx: STATUE.x, cy: STATUE.z, r: STATUE.r, class: 'solid' }),
    ...([['WC', -14.4, -6.8], ['WC', 14.4, -6.8], ['Shop', 0, (SHOP.z0 + SHOP.z1) / 2 + 0.45], ['Ausgang', -11, 8.6], ['Ausgang', 11, 8.6]] as const).map(([t, x, y]) => {
      const e = svg('text', { x, y });
      e.textContent = t;
      return e;
    }),
    marks);
  return {
    el,
    set(m: MapView) {
      marks.replaceChildren(
        ...PLACES.map((p, i) => svg('rect', { x: p.x - 1.35, y: p.z - 0.3, width: 2.7, height: 0.9, class: m.gone.includes(i) ? 'gone' : 'pic' })),
        ...m.to.map(([x, z]) => svg('circle', { cx: x, cy: z + 0.15, r: 1.5, class: 'to' })),
        ...m.mates.map((x) => svg('circle', { cx: x.at[0], cy: x.at[1], r: 0.6, fill: pawnHex(x.color), class: 'mate' })),
        ...(m.me ? [svg('circle', { cx: m.me[0], cy: m.me[1], r: 0.85, class: 'me' })] : []));
      el.setAttribute('data-me', m.me?.join(' ') ?? '');
    },
  };
}

export default function create(ctx: PhoneCtx): PhoneGame {
  let stick = { x: 0, z: 0 };
  let sent = '';
  let shown = '';
  let playing = false;
  let paint: ((v: Walk) => void) | null = null;
  let lift = () => {};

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
    lift();
    if (playing) push();
  };
  window.addEventListener('blur', release);
  const key = (b: string) => () => ctx.send({ t: 'key', b });

  function controls(v: Walk) {
    const left = joystick(v.role === 'ghost' ? 'Schweben' : 'Gehen', () => push());
    stick = left.at;
    const main = pad('do', v.offer.main, key('main'), key('mainUp'));
    const second = pad('hop', v.offer.second, key('second'), key('secondUp'));
    lift = () => {
      main.up();
      second.up();
    };
    const fill = h('i.ff-fill');
    main.el.prepend(fill);
    const hint = h('p.hint', { 'aria-live': 'polite' });
    const map = v.role === 'thief' ? plan() : null;
    const face = h('div.ff-face');
    const wall = h('div.ff-wall');
    const side = h('div.ff-side', null, v.role === 'ghost' ? null : face, map?.el ?? (v.role === 'guard' && wall));
    if (v.role === 'thief') face.append(portrait(v.look), h('small', null, 'Das bist du'));
    ctx.root.replaceChildren(h(`div.gloves.ff-${v.role}` as 'div', null, side, left.el, h('div.keys', null, v.role !== 'ghost' && second.el, main.el), hint));
    let [who, pic, was] = ['?', '?', ''];
    return (n: Walk) => {
      main.set(n.offer.main);
      second.set(n.offer.second);
      main.el.classList.toggle('idle', n.offer.main === '–' || n.offer.main.startsWith('Warten'));
      second.el.classList.toggle('idle', n.offer.second === '–' || n.offer.second.startsWith('Warten'));
      const loud = n.role !== 'ghost' && n.loud;
      if (hint.textContent !== n.hint) hint.textContent = n.hint;
      hint.classList.toggle('loud', loud);
      if (loud && n.hint !== was) navigator.vibrate?.(60);
      was = loud ? n.hint : '';
      if (n.role === 'ghost') return;
      fill.style.transform = `scaleX(${n.bar})`;
      if (n.role === 'thief') return map!.set(n.map);
      const target = JSON.stringify(n.target);
      if (target !== who) {
        who = target;
        face.replaceChildren(...(n.target ? [portrait(n.target)] : []), h('small', null, n.target ? 'Verdächtig?' : 'Niemand nah genug'));
      }
      const picture = JSON.stringify(n.picture);
      if (picture !== pic) {
        pic = picture;
        const p = n.picture;
        wall.replaceChildren(p ? canvas((g) => ('sheet' in p ? drawSheet(g, p.sheet) : drawMotif(g, MOTIFS[p.motif]!)), 'Das Bild vor dir') : h('p', null, 'Geh zu einem Bild, um es aus der Nähe zu sehen.'));
      }
    };
  }

  function easel(v: Easel) {
    playing = false;
    const out = () => {
      key('main')();
      key('mainUp')();
    };
    if (v.motif === null) {
      ctx.root.replaceChildren(h('div.page', null, h('h1', null, 'Besetzt. Von dir.'), h('p', null, 'Ohne Foto gibt es hier nichts zu malen. Für die Wache siehst du trotzdem beschäftigt aus.'), h('button.slab.go', { onclick: out }, 'Rausgehen')));
      return;
    }
    const sheet: Sheet = { bg: v.sheet.bg, strokes: [...v.sheet.strokes] };
    const board = canvas((g) => drawSheet(g, sheet), 'Deine Fälschung');
    const g = board.getContext('2d')!;
    const done = h('button.slab.go', { onclick: () => ctx.send({ t: 'done', sheet }) }, 'Fertig');
    const undo = h('button.slab', { onclick: () => { sheet.strokes.pop(); changed(); } }, 'Zurück');
    const changed = () => {
      drawSheet(g, sheet);
      undo.disabled = done.disabled = !sheet.strokes.length;
      ctx.send({ t: 'draft', sheet });
    };
    undo.disabled = done.disabled = !sheet.strokes.length;
    const pen = { c: MOTIFS[v.motif]!.shapes[0]!.c, w: 2 };
    let line: Stroke | null = null;
    let finger = -1;
    let used = 0;
    const add = (e: PointerEvent) => {
      const r = board.getBoundingClientRect();
      const x = Math.round(((e.clientX - r.left) / r.width) * W);
      const y = Math.round(((e.clientY - r.top) / r.height) * H);
      const p = line!.p;
      if (p.length && Math.hypot(x - p.at(-2)!, y - p.at(-1)!) < 5) return;
      if (used + p.length / 2 >= MAX_POINTS) return;
      p.push(Math.min(Math.max(x, 0), W), Math.min(Math.max(y, 0), H));
    };
    board.onpointerdown = (e) => {
      if (line) return;
      e.preventDefault();
      finger = e.pointerId;
      board.setPointerCapture(finger);
      used = sheet.strokes.reduce((n, s) => n + s.p.length / 2, 0);
      line = { ...pen, p: [] };
      add(e);
      if (!line.p.length) line = null;
      else drawStroke(g, line, Infinity, BRUSHES);
    };
    board.onpointermove = (e) => {
      if (!line || e.pointerId !== finger) return;
      const batch = e.getCoalescedEvents?.() ?? [];
      for (const x of batch.length ? batch : [e]) add(x);
      drawStroke(g, line, Infinity, BRUSHES);
    };
    board.onpointerup = board.onpointercancel = (e) => {
      if (!line || e.pointerId !== finger) return;
      sheet.strokes.push(line);
      line = null;
      changed();
    };
    const press = (all: HTMLElement[], on: number) => all.forEach((b, i) => b.setAttribute('aria-pressed', String(i === on)));
    const inks = INKS.map((hex, i) => h('button', { style: { '--ink-c': hex }, 'aria-label': NAMES[i], onclick: () => { pen.c = i; press(inks, i); } }));
    const brushes = BRUSHES.map((w, i) => h('button', { 'aria-label': `Pinsel ${i + 1}`, onclick: () => { pen.w = i; press(brushes, i); } }, h('i', { style: { width: `${5 + w * 0.2}px`, height: `${5 + w * 0.2}px` } })));
    press(inks, pen.c);
    press(brushes, pen.w);
    const ground = h('button.ff-ground', { onclick: () => { sheet.bg = pen.c; changed(); } }, 'Grund füllen');
    ctx.root.replaceChildren(h('div.ff-easel', null,
      h('div.ff-photo', null, canvas((c) => drawMotif(c, MOTIFS[v.motif!]!), `Foto: ${MOTIFS[v.motif]!.name}`), h('b', null, MOTIFS[v.motif]!.name)),
      h('div.ff-board', null, board),
      h('div.ff-tools', null,
        h('div.ff-inks', { role: 'group', 'aria-label': 'Farbe' }, inks),
        h('div.ff-brushes', { role: 'group', 'aria-label': 'Pinsel' }, brushes, ground),
        h('div.ff-go', null, h('button.slab', { onclick: out }, 'Abbrechen'), undo, done))));
  }

  function lobby(v: Extract<FuffView, { phase: 'lobby' }>, leader: boolean) {
    ctx.root.replaceChildren(
      h('div.closet', null, h('h1', null, 'Falscher Fuffziger'),
        h('h2', null, 'Als Dieb'), list(HOW), h('p', null, 'Gäste fotografieren auch, gehen aufs WC und kaufen Poster. Benimm dich wie sie, und niemand merkt etwas. Ein Poster unter dem Arm ist ein gutes Alibi.'),
        h('h2', null, 'Als Wache'), list(GUARD)),
      h('div.ready', null, leader ? h('button.slab.go', { disabled: !v.enough, onclick: () => ctx.send({ t: 'start' }) }, v.enough ? 'Museum öffnen' : 'Erst ab 3 Personen') : h('p', null, 'Gleich geht es los.')));
  }
  function brief(v: Extract<FuffView, { phase: 'brief' }>) {
    const and = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' und $1');
    ctx.root.replaceChildren(h('div.page.ff-who', null,
      ...(v.role === 'thief' ? [h('p.big', null, 'Niemandem zeigen!'), h('h1', null, 'Du bist ein Dieb'), h('div.ff-face', null, portrait(v.look!)), h('p', null, `So siehst du aus. ${v.mates.length ? `Mit dir ${v.mates.length > 1 ? 'stehlen' : 'stiehlt'} ${and(v.mates)}. ` : ''}Ihr braucht ${v.goal} Originale.`), h('p', null, 'Bis du den Stick berührst, läuft deine Figur von allein wie ein Gast.')]
        : v.role === 'guard' ? [h('h1', null, 'Du hältst Wache'), h('p', null, `Finde die Diebe, bevor ${v.goal} Originale draußen sind. Du hast drei Fehlgriffe, dann bist du gefeuert.`), list(GUARD)]
        : [h('h1', null, 'Du bist ein Geist'), h('p', null, 'In dieser Runde spukst du mit. In der nächsten bist du richtig dabei.')])));
  }
  function end(v: Extract<FuffView, { phase: 'gallery' | 'results' }>, leader: boolean) {
    const b = (t: string, text: string, go = false) => h(go ? 'button.slab.go' : 'button.slab', { onclick: () => ctx.send({ t }) }, text);
    ctx.root.replaceChildren(h('div.page', null,
      h('h1', null, v.won ? 'Gewonnen!' : v.ending.winner === 'thieves' ? 'Die Diebe gewinnen' : 'Die Wache gewinnt'),
      ...(v.phase === 'gallery' ? [h('p', null, 'Schaut euch die Meisterwerke an.'), leader && b('next', 'Zu den Auszeichnungen', true)]
        : [v.award && h('p.big', null, v.award.name), v.award && h('p', null, v.award.why), ...(leader ? [b('again', 'Nächste Runde', true), b('menu', 'Zurück zum Menü')] : [h('p', null, 'Gleich geht es weiter.')])]).filter((x) => !!x)));
  }

  return {
    update(raw, leader) {
      const v = raw as FuffView | null;
      if (!v) return;
      // What changes all the time does not build the page anew: a finger may be on it.
      const k = v.phase !== 'play' ? JSON.stringify([v, leader]) : v.role === 'easel' ? `easel ${v.page} ${v.motif}` : v.role;
      if (k !== shown) {
        shown = k;
        release();
        playing = false;
        paint = null;
        if (v.phase === 'lobby') lobby(v, leader);
        else if (v.phase === 'brief') {
          brief(v);
          navigator.vibrate?.(80);
        } else if (v.phase !== 'play') end(v, leader);
        else if (v.role === 'easel') easel(v);
        else {
          paint = controls(v);
          playing = true;
        }
      }
      if (v.phase === 'play' && v.role !== 'easel') paint?.(v);
    },
    destroy() {
      clearInterval(fast);
      clearInterval(slow);
      window.removeEventListener('blur', release);
    },
  };
}
