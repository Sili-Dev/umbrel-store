// Not part of the app: draws the portraits and the cover, and shows a battle at a given moment. See tools/art.mjs.
import '../wrestle/wrestle.css';
import './heroes.css';
import '../../style.css';
import '@fontsource/lilita-one';
import * as THREE from 'three';
import { brainFor } from './bots.ts';
import { HEROES } from './cast.ts';
import { startEvent } from './events.ts';
import { control } from './show.ts';
import { HeroFigure } from './figure.ts';
import { Scene } from './scene.ts';
import { Battle, REST, type Extra, type Who } from './sim.ts';
import type { PlaceId } from './villains.ts';

const q = new URLSearchParams(location.search);
const [w, h] = [Number(q.get('w') ?? 1600), Number(q.get('h') ?? 900)];
const num = (n: string, or: number) => Number(q.get(n) ?? or);
let seed = num('seed', 5);
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const crew = (ids: number[]): Who[] => ids.map((hero, i) => ({ id: -1 - i, name: HEROES[hero]!.name, color: i, human: false, hero }));
const pause = () => new Promise((r) => setTimeout(r));

await document.fonts.load("20px 'Lilita One'");
if (q.has('crew')) portraits();
else await (q.has('cover') ? cover() : battle());
document.title = 'ready';

function stage(b: Battle, lobby = false) {
  const scene = new Scene();
  Object.assign(document.body.style, { width: `${w}px`, height: `${h}px`, position: 'relative', overflow: 'hidden', fontSize: `${h * 0.0195}px` });
  document.body.className = 'heroes';
  document.body.append(scene.el);
  scene.lobby = lobby;
  scene.load(b);
  return scene;
}

/** Some seconds of a battle between computers. */
async function battle() {
  const n = num('n', 4);
  const b = new Battle({ mode: q.has('boss') ? 'boss' : 'ffa', place: (q.get('map') ?? 'broadway') as PlaceId, heroes: crew([...Array(n).keys()]) }, rng);
  const scene = stage(b, q.has('lobby'));
  let until = num('t', 12);
  const act = num('act', 0);
  const minds = new Map(b.fighters.map((f) => [f, brainFor(f, rng)]));
  let event = q.get('event');
  let since = 0;
  // With `more=grab`: the villain does this shortly before.
  let more = q.get('more');
  for (let i = 0; i < 60 * 600 && !b.over; i++) {
    // Until the act that is asked for, then `t` seconds more.
    const there = !act || b.show!.act >= act;
    if (there) since += 1 / 60;
    if (since > until) break;
    // With `swing`: as soon as somebody hangs on a thread.
    if (q.has('swing') && since < until - 1 && b.fighters.some((f) => f.swing)) until = since + 0.45;
    if (event && since > until - num('lead', 2)) {
      startEvent(b, event as never);
      if (b.event) b.event.warn = num('warn', b.event.warn);
      event = null;
    }
    // Nobody falls before the act that is asked for.
    if (!there) for (const f of b.fighters) if (f.sort === 'hero') f.hp = f.max;
    b.step(1 / 60, new Map(b.fighters.map((f) => {
      let m = minds.get(f);
      if (!m) minds.set(f, (m = brainFor(f, rng)));
      return [f.who.id, m(b, f, 1 / 60)];
    })));
    if (more && b.show && since > until - num('lead', 2)) {
      const m = b.fighters.find((f) => f.sort === 'villain')!;
      if (!m.act && !m.air && m.state === 'free') {
        if (more === 'ult') m.ult = 100;
        b.show.wait = Object.fromEntries(Object.keys(b.show.wait).map((k) => [k, 0]));
        b.show.whipWait = more === 'whip' ? 0 : 9;
        m.cool = 0;
        control(b, m, { ...REST, ...(more === 'ult' ? { ult: true } : more === 'power' || more === 'whip' ? { power: true } : { more: more as Extra }) });
        more = null;
      }
    }
    if (q.has('dark') && since > until - 1.5) b.lights.forEach((l) => (l.off = Math.max(l.off, 5)));
    // Drawing every step would take too long; only the last ones matter.
    if (since <= until - num('roll', 0.4)) scene.skip();
    else if (i % 3 === 0) scene.render(1 / 20);
    if (i % 20 === 0) await pause();
  }
}

/** Three heroes on the street, and she above them. */
async function cover() {
  const b = new Battle({ mode: 'boss', heroes: crew([0, 3, 7, 2]) }, rng);
  b.countdown = 0;
  const scene = stage(b, true);
  scene.el.querySelector('.over')!.remove();
  const magna = b.fighters.find((f) => f.sort === 'villain')!;
  const [titan, gamma, web, thunder] = b.fighters.filter((f) => f.sort === 'hero');
  for (let i = 0; i < 45; i++) {
    b.step(1 / 60, new Map(b.fighters.map((f) => [f.who.id, REST])));
    b.fighters = [magna, titan!, gamma!, web!, thunder!];
    Object.assign(magna, { x: 0.4, y: 2.9, z: -3.2, vx: 0, vz: 0, vy: 0, heading: Math.PI / 2, act: { move: 'aria', t: 0.4, hit: 9, long: 9, n: 0, done: false, who: new Set() } });
    Object.assign(gamma!, { x: 0.3, y: 0, z: 5.2, heading: 1.75, air: false, rage: 80 });
    Object.assign(titan!, { x: -2.7, y: 3.1, z: 3, vx: 3.4, vz: 1, air: true, fly: 1, heading: 0.9 });
    Object.assign(web!, { x: 2.9, y: 2.6, z: 3.6, vx: -2, vy: 1, air: true, airUsed: 1, heading: 2.2 });
    Object.assign(thunder!, { x: -2.6, y: 0, z: 5.9, heading: 1.2, air: false });
    scene.render(1 / 60);
    if (i % 10 === 0) await pause();
  }
  scene.close(0.1, 3.7, 0, [0, 2.3, 21]);
}

/** Head and shoulders of all of them side by side. */
function portraits() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  renderer.setScissorTest(true);
  document.documentElement.style.background = document.body.style.background = 'none';
  document.body.append(renderer.domElement);
  const whole = q.has('whole');
  HEROES.forEach((c, i) => {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#dfe4ff', '#c060b0', 2.6));
    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.position.set(-3, 5, 6);
    const rim = new THREE.DirectionalLight(c.hex, 4);
    rim.position.set(4, 3, -5);
    scene.add(sun, rim);
    const b = new Battle({ mode: 'ffa', heroes: crew([i]) }, rng);
    const f = Object.assign(b.fighters[0]!, { x: 0, y: 0, z: 0, heading: Math.PI / 2 - num('side', 0.42), safe: 0 });
    const figure = new HeroFigure(c.id, c.hex);
    scene.add(figure.group);
    // `pose` is run, stand, blow (with `n`) or charge.
    const pose = q.get('pose');
    for (let k = 0; k < 90; k++) {
      if (pose === 'run') Object.assign(f, { vx: Math.cos(f.heading) * c.speed, vz: Math.sin(f.heading) * c.speed, x: f.x + (Math.cos(f.heading) * c.speed) / 60, z: f.z + (Math.sin(f.heading) * c.speed) / 60 });
      if (pose === 'blow') f.act = { move: 'punch', n: num('n', 1), t: 0.1, hit: 0.1, long: 1, done: true };
      if (pose === 'charge') f.act = { move: 'punch', n: 1, t: 0.1, hit: 0.1, long: 1, done: false, key: 'punch', held: k / 50 };
      figure.update(f, b, 1 / 60, k / 60);
    }
    figure.group.position.set(0, 0, 0);
    const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
    const eyes = 2.02 * figure.group.scale.y;
    const far = i === 3 ? 5.4 : 4.5;
    cam.position.set(0, eyes + 0.05, whole ? 9 : far);
    cam.lookAt(0, whole ? 1.3 : eyes - 0.12, 0);
    renderer.setViewport(i * h, 0, h, h);
    renderer.setScissor(i * h, 0, h, h);
    renderer.render(scene, cam);
  });
}
