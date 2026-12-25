// Not part of the app: draws the portraits, the thumbnails of the maps and the cover. See tools/art.mjs.
import './wrestle.css';
import '../../style.css';
import '@fontsource/lilita-one';
import * as THREE from 'three';
import { CHARS } from './chars.ts';
import { Figure } from './figure.ts';
import { ARENAS } from './arenas.ts';
import { brain } from './bots.ts';
import { Scene } from './scene.ts';
import { Fight } from './sim.ts';

const q = new URLSearchParams(location.search);
const [w, h] = [Number(q.get('w') ?? 1600), Number(q.get('h') ?? 900)];
await document.fonts.load("20px 'Lilita One'");
if (q.has('cover')) cover();
else if (q.has('map')) await map();
else crew();
document.title = 'ready';

/** A map after some seconds of a fight between computers. */
async function map() {
  let seed = Number(q.get('seed') ?? 5);
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = Number(q.get('n') ?? 8);
  const f = new Fight(ARENAS[Number(q.get('map'))]!, Array.from({ length: n }, (_, i) => ({ id: -1 - i, name: CHARS[i]!.name.split(' ')[0]!, color: i, human: false, char: i })), rng);
  const scene = new Scene();
  Object.assign(document.body.style, { width: `${w}px`, height: `${h}px`, position: 'relative', overflow: 'hidden', fontSize: `${h * 0.0195}px` });
  document.body.append(scene.el);
  scene.lobby = q.has('lobby');
  scene.load(f);
  if (q.has('plain')) scene.el.querySelector('.over')!.remove();
  const minds = f.fighters.map(() => brain(rng));
  const until = Number(q.get('t') ?? 6);
  if (!scene.lobby) f.countdown = 0;
  for (let t = 0; t < until && !f.over; t += 1 / 60) {
    if (!scene.lobby) f.step(1 / 60, f.fighters.map((p, i) => minds[i]!(f, p, 1 / 60)));
    // Drawing every step would take too long; only the last ones matter.
    if (scene.lobby) f.idle(1 / 60);
    if (t > until - 0.9) scene.render(1 / 60);
    if (Math.round(t * 60) % 10 === 0) await new Promise((r) => setTimeout(r));
  }
}

/** Three of them on the lorry: one hangs, one swings a chicken, one flies. */
function cover() {
  const f = new Fight(ARENAS[1]!, [[0, 0], [3, 1], [6, 2], [1, 5]].map(([char, color], i) => ({ id: i, name: '', color: color!, human: false, char: char! })));
  // The boards would hide the one who hangs.
  f.blocks = f.blocks.filter((b) => b.look !== 'board');
  const scene = new Scene();
  Object.assign(document.body.style, { width: `${w}px`, height: `${h}px`, position: 'relative' });
  document.body.append(scene.el);
  scene.lobby = true;
  scene.load(f);
  scene.el.querySelector('.over')!.remove();
  const [a, b, c, d] = f.fighters;
  const top = f.blocks[2]!;
  const edge = top.z + top.hz;
  Object.assign(a!, { x: -1.3, z: edge - 1.7, y: 0, ground: top, heading: 0.25, item: { kind: 'chicken', uses: 5 }, act: { move: 'swing', t: 0.12, long: 9, done: true, hit: new Set() } });
  Object.assign(b!, { x: 1.35, z: edge - 1.9, y: 0.5, ground: null, air: 1, heading: 2.4, state: 'free' });
  Object.assign(c!, { x: 0.3, z: edge + 0.35, y: -1.5, ground: null, heading: -Math.PI / 2, state: 'ledge', t: 9 });
  Object.assign(d!, { x: 0.2, z: edge - 4.1, y: 0, ground: top, heading: 1.2, act: { move: 'grab', t: 0.12, long: 9, done: true, hit: new Set() } });
  for (let i = 0; i < 50; i++) {
    f.idle(1 / 60);
    scene.render(1 / 60);
  }
  scene.close(0, 1.5, edge - 1.9, 13);
}

/** All characters side by side in one colour, or one of them in a pose. */
function crew() {
  const size = h;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  renderer.setScissorTest(true);
  document.documentElement.style.background = document.body.style.background = 'none';
  document.body.append(renderer.domElement);
  const color = Number(q.get('color') ?? 0);
  const whole = q.has('whole') || q.has('pose');
  const side = Number(q.get('side') ?? 0.45);
  const pose = q.get('pose');
  CHARS.forEach((c, i) => {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b98fa8', 2.4));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
    sun.position.set(-3, 6, 6);
    scene.add(sun);
    const fight = new Fight(ARENAS[0]!, [{ id: 1, name: '', color: q.has('mix') ? i : color, human: false, char: i }]);
    fight.blocks.length = 1;
    const f = Object.assign(fight.fighters[0]!, { x: 0, y: 0, z: 0, heading: Math.PI / 2 - side, ground: { ...fight.blocks[0]!, top: 0 } });
    if (pose === 'ko') Object.assign(f, { state: 'ko', t: 99 });
    const figure = new Figure(c, q.has('mix') ? i : color);
    scene.add(figure.group);
    for (let k = 0; k < 90; k++) {
      if (pose && pose !== 'ko') f.act = { move: pose as 'punch', t: Number(q.get('t') ?? 0.12), long: 1, done: true, hit: new Set() };
      fight.idle(1 / 60);
      figure.update(f, fight, 1 / 60, k / 60 + 1);
    }
    const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
    // Head and shoulders.
    const top = 1.5 * c.build.height * 1.18;
    cam.position.set(0, top + 0.1, whole ? 8.4 : 5);
    cam.lookAt(0, whole ? 1.1 : top - 0.15, 0);
    renderer.setViewport(i * size, 0, size, size);
    renderer.setScissor(i * size, 0, size, size);
    renderer.render(scene, cam);
  });
}
