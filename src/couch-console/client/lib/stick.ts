import { h } from './dom.ts';

/** How far the thumb moves for full speed. */
const REACH = 54;

/** A stick that comes to the thumb. `at` is where it points, each between -1 and 1. */
export function joystick(label: string, onRelease: () => void) {
  const at = { x: 0, z: 0 };
  const knob = h('i.thumb');
  const ring = h('div.ring', null, knob);
  const el = h('div.stick', { role: 'application', 'aria-label': label }, ring, h('span', null, label));
  let finger = -1;
  let origin = { x: 0, y: 0 };
  const show = (x: number, y: number) => {
    knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  };
  el.onpointerdown = (e) => {
    if (finger >= 0) return;
    finger = e.pointerId;
    el.setPointerCapture(finger);
    origin = { x: e.clientX, y: e.clientY };
    const b = el.getBoundingClientRect();
    ring.style.left = `${e.clientX - b.left}px`;
    ring.style.top = `${e.clientY - b.top}px`;
    el.classList.add('used');
  };
  el.onpointermove = (e) => {
    if (e.pointerId !== finger) return;
    let [dx, dy] = [e.clientX - origin.x, e.clientY - origin.y];
    const l = Math.hypot(dx, dy);
    if (l > REACH) [dx, dy] = [(dx / l) * REACH, (dy / l) * REACH];
    show(dx, dy);
    const r = (v: number) => Math.round((v / REACH) * 50) / 50;
    Object.assign(at, l < 8 ? { x: 0, z: 0 } : { x: r(dx), z: r(dy) });
  };
  el.onpointerup = el.onpointercancel = (e) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    show(0, 0);
    Object.assign(at, { x: 0, z: 0 });
    onRelease();
  };
  return { el, at };
}

/** A big button that reacts as soon as it is touched, and if wanted when it is let go. */
export function pad(cls: string, label: string, press: () => void, release?: () => void) {
  const text = h('b', null, label);
  const el = h(`button.${cls}`, null, text);
  el.onpointerdown = () => {
    press();
    el.classList.add('down');
    navigator.vibrate?.(12);
  };
  el.onpointerup = el.onpointercancel = el.onpointerleave = () => {
    if (el.classList.contains('down')) release?.();
    el.classList.remove('down');
  };
  el.oncontextmenu = (e) => e.preventDefault();
  return { el, set: (t: string) => text.textContent !== t && (text.textContent = t) };
}
