import './draw.css';
import { h, pawn } from '../../lib/dom.ts';
import type { PhoneCtx, PhoneGame } from '../types.ts';
import { IDEAS } from './ideas.ts';
import { TEXT_MAX, type DrawView } from './logic.ts';
import { drawPicture, drawStroke, ERASER, H, INKS, MAX_POINTS, W, WIDTHS, type Stroke } from './strokes.ts';

type Play = Extract<DrawView, { phase: 'play' }>;

export default function create(ctx: PhoneCtx): PhoneGame {
  let key = '';
  /** What is on this phone's sheet. Newer than whatever the host sends back. */
  let mine: { step: number; v: string | Stroke[] } | null = null;
  let deadline = 0;
  let clock: HTMLElement | null = null;
  const pen = { c: 0, w: 1 };
  let late = 0;

  const tick = setInterval(() => showClock(), 250);
  function showClock() {
    if (!clock) return;
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    clock.classList.toggle('hurry', left <= 10);
  }
  const wait = (...c: Node[]) => {
    clock = null;
    ctx.root.replaceChildren(h('div.page', null, c));
  };
  const sheet = (strokes: Stroke[]) => {
    const c = h('canvas.paper', { width: W, height: H });
    drawPicture(c.getContext('2d')!, strokes);
    return c;
  };

  function bar(v: Play, content: () => string | Stroke[]) {
    clock = h('span.clock', { role: 'timer' });
    return h('div.bar', null, clock, h('button.slab.go', { onclick: () => {
      clearTimeout(late);
      ctx.send({ t: 'done', step: v.step, v: content() });
    } }, 'Fertig'));
  }

  function writing(v: Play) {
    const field = h('textarea', { maxlength: TEXT_MAX, placeholder: v.step ? 'Auf dem Bild sieht man …' : 'Zum Beispiel: Ein Hai beim Zahnarzt', enterkeyhint: 'done', 'aria-label': 'Dein Satz' });
    field.value = typeof mine?.v === 'string' ? mine.v : '';
    const changed = () => {
      mine = { step: v.step, v: field.value };
      clearTimeout(late);
      late = window.setTimeout(() => ctx.send({ t: 'draft', step: v.step, v: field.value }), 300);
    };
    field.oninput = changed;
    field.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        field.blur();
      }
    };
    const idea = () => {
      field.value = IDEAS[Math.floor(Math.random() * IDEAS.length)]!;
      changed();
    };
    ctx.root.replaceChildren(h('div.kpp', null, bar(v, () => field.value),
      h('div.write', null,
        h('h1', null, v.prompt ? 'Was siehst du hier?' : 'Schreib einen Satz zum Malen'),
        v.prompt && sheet(v.prompt.strokes ?? []),
        field,
        !v.prompt && h('button.slab', { onclick: idea }, 'Mir fällt nichts ein'))));
  }

  function drawing(v: Play) {
    const strokes: Stroke[] = Array.isArray(mine?.v) ? mine.v : [];
    const canvas = sheet(strokes);
    const g = canvas.getContext('2d')!;
    const points = () => strokes.reduce((n, s) => n + s.p.length / 2, 0);
    const changed = () => {
      mine = { step: v.step, v: strokes };
      ctx.send({ t: 'draft', step: v.step, v: strokes });
    };
    let line: Stroke | null = null;
    let finger = -1;
    let used = 0;
    const add = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const x = Math.round(((e.clientX - r.left) / r.width) * W);
      const y = Math.round(((e.clientY - r.top) / r.height) * H);
      const p = line!.p;
      if (p.length && Math.hypot(x - p.at(-2)!, y - p.at(-1)!) < 4) return;
      if (used + p.length / 2 >= MAX_POINTS) return;
      p.push(Math.min(Math.max(x, 0), W), Math.min(Math.max(y, 0), H));
    };
    canvas.onpointerdown = (e) => {
      if (line) return;
      e.preventDefault();
      finger = e.pointerId;
      canvas.setPointerCapture(finger);
      used = points();
      line = { ...pen, p: [] };
      add(e);
      if (!line.p.length) line = null;
      else drawStroke(g, line);
    };
    canvas.onpointermove = (e) => {
      if (!line || e.pointerId !== finger) return;
      const batch = e.getCoalescedEvents?.() ?? [];
      for (const x of batch.length ? batch : [e]) add(x);
      drawStroke(g, line);
    };
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      if (!line || e.pointerId !== finger) return;
      strokes.push(line);
      line = null;
      drawPicture(g, strokes);
      changed();
    };

    const press = (list: HTMLElement[], on: number) => list.forEach((b, i) => b.setAttribute('aria-pressed', String(i === on)));
    const names = ['Schwarz', 'Grau', 'Braun', 'Rot', 'Orange', 'Gelb', 'Grün', 'Türkis', 'Blau', 'Lila', 'Rosa', 'Haut', 'Radierer'];
    const inks = INKS.map((hex, i) => h(`button${i === ERASER ? '.eraser' : ''}` as 'button', { style: { '--ink-c': hex }, 'aria-label': names[i], onclick: () => { pen.c = i; press(inks, i); } }, i === ERASER ? 'Radierer' : ''));
    const widths = WIDTHS.map((w, i) => h('button', { 'aria-label': `Stift ${i + 1}`, onclick: () => { pen.w = i; press(widths, i); } }, h('i', { style: { width: `${6 + w * 0.5}px`, height: `${6 + w * 0.5}px` } })));
    press(inks, pen.c);
    press(widths, pen.w);
    const redo = (change: () => void) => () => {
      change();
      drawPicture(g, strokes);
      changed();
    };
    ctx.root.replaceChildren(h('div.kpp.drawing', null, bar(v, () => strokes),
      h('p.task', null, v.prompt?.text ?? ''),
      h('div.sheet', null, canvas),
      h('div', { style: { display: 'grid', gap: '.6rem' } },
        h('div.inks', null, inks),
        h('div.tools', null, widths, h('button', { onclick: redo(() => strokes.pop()) }, 'Zurück'), h('button', { onclick: redo(() => (strokes.length = 0)) }, 'Alles weg')))));
  }

  return {
    update(raw, leader) {
      const v = raw as DrawView | null;
      if (!v) return;
      if (v.phase === 'play') deadline = Date.now() + v.left;
      const next = v.phase === 'play' ? `${v.step} ${v.done}` : v.phase === 'reveal' ? `${v.at} ${leader}` : v.phase;
      // The same view again (after a dropped connection) must not wipe the sheet.
      if (next === key) {
        if (v.phase === 'play' && !v.done && mine?.step === v.step) ctx.send({ t: 'draft', step: v.step, v: mine.v });
        return;
      }
      key = next;
      if (v.phase === 'watch') return wait(h('div.bob', null, pawn(ctx.me.color)), h('p.big', null, 'Diese Runde läuft schon.'), h('p', null, 'In der nächsten bist du dabei.'));
      if (v.phase === 'reveal') {
        if (!leader) return wait(h('h1', null, 'Schau auf den großen Bildschirm!'));
        const label = { entry: 'Weiter', story: 'Nächste Geschichte', end: 'Zurück zum Menü' }[v.more];
        return wait(h('h1', null, `Die Geschichte von ${v.owner}`), h('button.slab.go', { onclick: () => ctx.send({ t: 'next', at: v.at }) }, label));
      }
      if (mine?.step !== v.step) mine = v.draft === null ? null : { step: v.step, v: v.draft };
      if (v.done) {
        return wait(h('h1', null, 'Abgegeben!'), h('p', null, 'Die anderen sind noch dran.'), h('button.slab', { onclick: () => ctx.send({ t: 'edit', step: v.step }) }, 'Doch noch ändern'));
      }
      if (v.kind === 'draw') drawing(v);
      else writing(v);
      showClock();
    },
    destroy() {
      clearInterval(tick);
      clearTimeout(late);
    },
  };
}
