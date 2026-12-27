import * as THREE from 'three';
import { ball, box, dice, hoop, limb, melt, painted, put, rod, tube, turned, V } from '../kutter/parts.ts';
import { glass, P, plate, raw } from './food.ts';
import type { MenuId } from './menu.ts';
import type { NightId } from './nights.ts';
import { dragonModel } from './people.ts';
import { seatsOf, type Shift, type Station } from './sim.ts';

/** Height of everything one can put something on. */
export const TOP = 0.72;
/** Height of a table and of a chair. */
export const TABLE = 0.56;
export const CHAIR = 0.3;
export const STOOL = 0.46;
/** How high something lies in front of a guest. */
export const deskOf = (s: { row?: true }) => (s.row ? TOP : TABLE);

interface Style { kitchen: [string, string]; dining: 'wood' | 'tiles' | 'planks'; dine: [string, string]; brick: [string, string]; cap: string; counter: string; top: string; cloth: string; chair: string; ground: string; sky: string; fog: string; sun: string; power: number; soft: number; shade: string }
export const STYLES: Record<MenuId, Style> = {
  doener: { kitchen: ['#f4efe2', '#9fd6d2'], dining: 'tiles', dine: ['#e9d3b0', '#d9b98c'], brick: ['#e0694a', '#c85339'], cap: '#7d2f2a', counter: '#2f8f8c', top: '#dff1ea', cloth: '#ffcf3f', chair: '#d8432f', ground: '#4a5268', sky: '#26304f', fog: '#26304f', sun: '#ffe2b8', power: 2.3, soft: 1.25, shade: '#5d6ea8' },
  pizza: { kitchen: ['#fff3d6', '#f2cf8e'], dining: 'planks', dine: ['#b8683f', '#a65932'], brick: ['#f0c27a', '#dfa85a'], cap: '#a8432f', counter: '#3f8a4e', top: '#fff6e4', cloth: '#ffffff', chair: '#3f8a4e', ground: '#d8a56a', sky: '#ffc58a', fog: '#ffd2a0', sun: '#ffd9a0', power: 2.8, soft: 1.15, shade: '#c98a6a' },
  truck: { kitchen: ['#e9eef0', '#c4d3d8'], dining: 'wood', dine: ['#c9a06a', '#b98e58'], brick: ['#ff6a4a', '#ff6a4a'], cap: '#fff6e0', counter: '#3f6fb5', top: '#eef4f7', cloth: '#ffd23c', chair: '#3f6fb5', ground: '#8fc46a', sky: '#9fdcf5', fog: '#d9f2fb', sun: '#fff3d6', power: 2.8, soft: 1.25, shade: '#8fae7a' },
  sushi: { kitchen: ['#eef3ee', '#b9d0c4'], dining: 'planks', dine: ['#d9b98a', '#cda978'], brick: ['#3a4a6b', '#33415f'], cap: '#c8323a', counter: '#4a3a3a', top: '#e8dfd0', cloth: '#c8323a', chair: '#2f3a55', ground: '#6a5a7a', sky: '#2b2450', fog: '#3a2f63', sun: '#ffd9e2', power: 2.2, soft: 1.35, shade: '#8a6aa8' },
  alm: { kitchen: ['#f3ece0', '#c9d6dc'], dining: 'planks', dine: ['#b87a48', '#a56a3b'], brick: ['#a5683a', '#8a5229'], cap: '#f6faff', counter: '#b5483a', top: '#f6e6cc', cloth: '#d8323a', chair: '#8a5a34', ground: '#dbe8f6', sky: '#8fc8f0', fog: '#dcecf9', sun: '#fff2dc', power: 2.5, soft: 1.25, shade: '#9ab4d6' },
  burg: { kitchen: ['#d9d3c6', '#b9b2a4'], dining: 'tiles', dine: ['#b3a896', '#a1957f'], brick: ['#9aa0a6', '#7f868d'], cap: '#6a7178', counter: '#7a5636', top: '#dcc7a0', cloth: '#7a2f8a', chair: '#6b4022', ground: '#7fae5a', sky: '#f2b48a', fog: '#f0cba8', sun: '#ffe0b0', power: 2.6, soft: 1.25, shade: '#8a94a8' },
  bar: { kitchen: ['#dcd3ea', '#a996c6'], dining: 'planks', dine: ['#8a5340', '#7a4838'], brick: ['#5a4278', '#4d3869'], cap: '#7d5cae', counter: '#8a2f45', top: '#f0c98a', cloth: '#2fc0b2', chair: '#d8324f', ground: '#343a5c', sky: '#1d1b3d', fog: '#2a2752', sun: '#ffe0ee', power: 2.3, soft: 1.4, shade: '#8a6ab8' },
  steak: { kitchen: ['#e8dcc8', '#c9b598'], dining: 'wood', dine: ['#a9713f', '#935d31'], brick: ['#a5683a', '#8d552c'], cap: '#5a3218', counter: '#8a4b2c', top: '#e9c896', cloth: '#d8432f', chair: '#6b4022', ground: '#e8b878', sky: '#8fd6ee', fog: '#ffe6bd', sun: '#fff0cc', power: 2.9, soft: 1.2, shade: '#e0a870' },
};

/** What an evening changes about it. */
const DRESS: Record<NightId, Partial<Style>> = {
  hochzeit: { cloth: '#ffffff', chair: '#f7a9c1', brick: ['#fff4f5', '#f7dfe6'], cap: '#edc25a', sky: '#ffcbd9', fog: '#ffdbe5', sun: '#ffeedd', power: 2.6, soft: 1.35, shade: '#e6a8bd', ground: '#a9d592', dining: 'planks', dine: ['#f1dcc6', '#e8ceb4'] },
  fussball: { cloth: '#fffaf0', chair: '#22303a', brick: ['#f0ede2', '#d5d2c4'], cap: '#22303a', sky: '#1f3f6a', fog: '#2b5580', sun: '#ffffff', power: 2.6, soft: 1.25, shade: '#5a8a6a', ground: '#357f3c', dining: 'tiles', dine: ['#55b05a', '#479f4e'] },
  amt: { cloth: '#cfd6da', chair: '#66727b', brick: ['#cdd1d3', '#b7bdc1'], cap: '#6f7a82', sky: '#aebac2', fog: '#c5cfd5', sun: '#eef3ff', power: 2.1, soft: 1.4, shade: '#8a949c', ground: '#8f989d', dining: 'tiles', dine: ['#d5d2c6', '#c2bfb2'] },
  geburtstag: { cloth: '#fff3b0', chair: '#ff7a59', brick: ['#fff6df', '#ffe3a8'], cap: '#35b8e0', sky: '#8fdcf5', fog: '#b4e8f7', sun: '#fff4d6', power: 2.7, soft: 1.35, shade: '#c9a24a', ground: '#8fd45f', dining: 'tiles', dine: ['#ffe9b8', '#bfe8ee'] },
  strom: { sky: '#060914', fog: '#060914', ground: '#1c2742' },
};
// No wedding melts the snow.
export const styleOf = (t: Shift): Style => ({ ...STYLES[t.place.id], ...(t.night && DRESS[t.night]), ...(t.place.id === 'alm' && t.night !== 'strom' && { ground: STYLES.alm.ground }) });

/** One picture for each kind of floor, repeated for every square metre. */
function floor(kind: Style['dining'] | 'check', [a, b]: [string, string]) {
  const t = painted(256, 256, (g) => {
    const rnd = dice(7);
    g.fillStyle = a;
    g.fillRect(0, 0, 256, 256);
    if (kind === 'check' || kind === 'tiles') {
      const n = kind === 'check' ? 4 : 2;
      const s = 256 / n;
      for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * s, y * s, s, s);
        g.fillStyle = `rgb(255 255 255 / ${rnd() * 0.12})`;
        g.fillRect(x * s, y * s, s, s);
        g.strokeStyle = 'rgb(60 40 30 / .14)';
        g.lineWidth = 3;
        g.strokeRect(x * s, y * s, s, s);
      }
    } else for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.fillRect(0, i * 64, 256, 64);
      g.strokeStyle = 'rgb(40 20 10 / .25)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, i * 64);
      g.lineTo(256, i * 64);
      const x = ((i * 97) % 200) + 20;
      g.moveTo(x, i * 64);
      g.lineTo(x, i * 64 + 64);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
}
function bricks([a, b]: [string, string]) {
  const t = painted(128, 128, (g) => {
    const rnd = dice(5);
    g.fillStyle = b;
    g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) {
      g.fillStyle = a;
      g.globalAlpha = 0.75 + rnd() * 0.25;
      g.beginPath();
      g.roundRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28, 5);
      g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
}
function block(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv!;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * h);
  return put(g, m, x, y + h / 2, z, to);
}

const PI2 = Math.PI / 2;
export interface Live { s: Station; run?: THREE.Object3D; wheel?: THREE.Object3D; wash?: THREE.Object3D; spit?: THREE.Object3D; stack?: THREE.Object3D[]; glow?: THREE.MeshStandardMaterial; flaps?: THREE.Object3D[]; dragon?: ReturnType<typeof dragonModel> }
/** Something that comes towards the truck, and starts anew once it is behind it. */
export interface Passing { o: THREE.Object3D; x: number }
/** How far it goes until then. */
export const ROAD = 64;
/** How deep the ground lies under the floor of the truck. */
const DROP = 0.95;
/** Where an item lies on a station. */
export const lies = (s: Station) => (s.kind === 'heat' ? { fry: TOP + 0.1, oven: TOP + 0.1, pot: TOP + 0.2, grill: TOP + 0.1, brew: TOP + 0.08, pan: TOP + 0.09 }[s.heat!] : s.kind === 'board' ? TOP + 0.05 : TOP + 0.01);

/** The whole place, melted into a few pieces, and the parts of it that move. */
export function room(t: Shift) {
  const st = styleOf(t);
  const { w, d, sign } = t.ground;
  const group = new THREE.Group();
  const still = new THREE.Group();
  const truck = t.place.id === 'truck';
  const wall = truck ? P(st.brick[0], 0.45) : bricks(st.brick);
  const cap = P(st.cap);
  const [body, top, steel, iron, wood, ink] = [P(st.counter), P(st.top, 0.45), P('#c3ced6', 0.35), P('#4b5a63', 0.45), P('#c98a4e'), P('#22282e', 0.4)];
  const live: Live[] = [];
  const glows: THREE.MeshStandardMaterial[] = [];
  const glow = (color: string, k = 1.4) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
    glows.push(m);
    return m;
  };

  // Floors
  const mats = { 1: floor('check', st.kitchen), 2: floor(st.dining, st.dine) };
  for (const k of [1, 2] as const) {
    const pos: number[] = [];
    const uv: number[] = [];
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const f = t.floorAt(x, z) || ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => t.floorAt(x + a!, z + b!) === 1) ? 1 : 2);
      if ((f === 3 ? 1 : f) !== k) continue;
      const [l, r, a, b] = [x - 0.5, x + 0.5, z - 0.5, z + 0.5];
      pos.push(l, 0, a, l, 0, b, r, 0, b, l, 0, a, r, 0, b, r, 0, a);
      uv.push(l, -a, l, -b, r, -b, l, -a, r, -b, r, -a);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const o = put(g, mats[k], 0, 0, 0, group);
    o.castShadow = false;
  }

  /** The back is high, the front is low, so that one sees in. */
  const high = (x: number, z: number) => (z === 0 ? 1.75 : z === d - 1 ? 0.35 : x === 0 || x === w - 1 ? 1.05 : 0.92);
  const pillar = (x: number, z: number, h: number) => {
    block(1, h, 1, wall, x, 0, z, still);
    box(1.06, 0.1, 1.06, cap, x, h + 0.05, z, still, 0.03);
  };
  const counter = (x: number, z: number) => {
    box(0.98, TOP - 0.06, 0.98, body, x, (TOP - 0.06) / 2, z, still, 0.04);
    box(1.02, 0.07, 1.02, top, x, TOP - 0.035, z, still, 0.03);
    box(0.7, 0.05, 0.03, steel, x, 0.48, z + 0.5, still, 0.01);
  };
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    const c = sign(x, z);
    if (c === '#') pillar(x, z, high(x, z));
    if (c === 'b') {
      // A gate of planks, with a warning.
      for (const s of [-1, 1]) box(0.22, 1.35, 0.14, wood, x, 0.67, z + s * 0.5, still);
      for (let i = 0; i < 3; i++) box(0.1, 0.24, 0.95, P('#d8432f'), x, 0.24 + i * 0.33, z, still, 0.02);
      box(0.12, 0.42, 0.62, P('#ffd23c'), x + 0.05, 1.45, z, still, 0.03);
      for (const s of [-1, 1]) tube([V(x + 0.13, 1.36, z), V(x + 0.13, 1.42, z + s * 0.16), V(x + 0.13, 1.58, z + s * 0.2)], 0.025, ink, still);
    }
    if (c === 'd') {
      const along = sign(x - 1, z) === '.' || sign(x + 1, z) === '.';
      const flaps = [-1, 1].map((s) => {
        const f = limb(group, x + (along ? 0 : s * 0.48), 0, z + (along ? s * 0.48 : 0));
        for (let i = 0; i < 3; i++) box(along ? 0.05 : 0.42, 0.13, along ? 0.42 : 0.05, wood, along ? 0 : -s * 0.22, 0.32 + i * 0.17, along ? -s * 0.22 : 0, f, 0.02);
        melt(f);
        return f;
      });
      live.push({ s: { x, z } as Station, flaps });
    }
  }

  for (const s of t.stations) {
    const { x, z } = s;
    const l: Live = { s };
    const inWall = z > 0 && z < d - 1 && x > 0 && x < w - 1;
    switch (s.kind) {
      case 'crate': {
        box(1, TOP - 0.02, 1, wood, x, (TOP - 0.02) / 2, z, still, 0.03);
        for (const [a, b, u, v] of [[0, 0.46, 1, 0.08], [0, -0.46, 1, 0.08], [0.46, 0, 0.08, 1], [-0.46, 0, 0.08, 1]] as const) box(u, 0.12, v, P('#a5682f'), x + a, TOP + 0.04, z + b, still, 0.02);
        const g = new THREE.Group();
        g.position.set(x, TOP - 0.03, z);
        raw(s.food!, g);
        still.add(g);
        break;
      }
      case 'counter':
        counter(x, z);
        break;
      case 'board':
        counter(x, z);
        box(0.72, 0.05, 0.56, wood, x - 0.04, TOP + 0.02, z, still, 0.02);
        box(0.05, 0.02, 0.26, steel, x + 0.4, TOP + 0.03, z - 0.06, still, 0.005);
        box(0.06, 0.04, 0.15, ink, x + 0.4, TOP + 0.03, z + 0.14, still, 0.015);
        break;
      case 'sink': {
        counter(x, z);
        box(0.8, 0.05, 0.72, steel, x, TOP + 0.01, z, still, 0.02);
        box(0.66, 0.03, 0.56, P('#7fd4ee', 0.15), x, TOP + 0.025, z, still, 0.01);
        const rnd = dice(x + z * 5);
        for (let i = 0; i < 9; i++) ball(0.05 + rnd() * 0.04, P('#ffffff', 0.3), x + (rnd() - 0.5) * 0.5, TOP + 0.05, z + (rnd() - 0.5) * 0.4, still);
        const back = z > d / 2 ? 0.42 : -0.42;
        tube([V(x, TOP, z + back), V(x, TOP + 0.32, z + back), V(x, TOP + 0.34, z + back * 0.45), V(x, TOP + 0.22, z + back * 0.3)], 0.03, steel, still);
        l.stack = Array.from({ length: 4 }, (_, i) => {
          const g = new THREE.Group();
          (t.bar ? glass(g, [], 0, true) : plate(g, 0, true));
          melt(g).position.set(x + 0.18, TOP + 0.05 + i * 0.09, z);
          g.rotation.z = 0.35;
          g.scale.setScalar(0.7);
          group.add(g);
          return g;
        });
        break;
      }
      case 'plates':
        counter(x, z);
        l.stack = Array.from({ length: t.dishes }, (_, i) => {
          const g = new THREE.Group();
          if (t.bar) {
            glass(g);
            g.scale.setScalar(0.62);
            melt(g).position.set(x - 0.34 + (i % 4) * 0.225, TOP, z - 0.32 + Math.floor(i / 4) * 0.21);
          } else {
            plate(g);
            melt(g).position.set(x, TOP + i * 0.055, z);
          }
          group.add(g);
          return g;
        });
        break;
      case 'bin':
        box(0.98, TOP - 0.1, 0.98, P('#56636c'), x, (TOP - 0.1) / 2, z, still, 0.06);
        box(1.02, 0.1, 1.02, P('#3f4a52'), x, TOP - 0.06, z, still, 0.04);
        rod(0.36, 0.36, 0.04, ink, x, TOP, z, still, 24);
        hoop(0.37, 0.045, P('#8fce4a'), x, TOP + 0.01, z, still).rotation.x = Math.PI / 2;
        break;
      case 'heat': {
        box(1, TOP - 0.02, 1, s.heat === 'oven' ? P('#c8674a') : steel, x, (TOP - 0.02) / 2, z, still, 0.04);
        const face = z > d / 2 ? -1 : 1;
        for (let i = 0; i < 3; i++) rod(0.05, 0.05, 0.05, ink, x - 0.25 + i * 0.25, 0.5, z + face * 0.51, still, 12).rotation.x = Math.PI / 2;
        if (s.heat === 'fry') {
          box(0.8, 0.08, 0.8, iron, x, TOP + 0.01, z, still, 0.02);
          l.glow = glow('#c98a1a', 0.15);
          box(0.68, 0.05, 0.68, l.glow, x, TOP + 0.04, z, group, 0.01);
          rod(0.025, 0.025, 0.42, ink, x, TOP + 0.2, z + face * 0.5, still, 8).rotation.x = 1.1 * face;
        } else if (s.heat === 'oven') {
          // Its fire is in front, the stone on top.
          l.glow = glow('#ff7a1f', 1.2);
          box(0.62, 0.3, 0.06, l.glow, x, 0.36, z + face * 0.49, group, 0.02);
          for (let i = 0; i < 6; i++) box(0.17, 0.14, 0.1, P(i % 2 ? '#8a3f2c' : '#a5503a'), x - 0.43 + i * 0.172, 0.6, z + face * 0.49, still, 0.02);
          rod(0.44, 0.46, 0.08, P('#8b8078', 0.95), x, TOP + 0.03, z, still, 26);
        } else if (s.heat === 'pot') {
          l.glow = glow('#ff5a1f', 0.2);
          rod(0.4, 0.4, 0.04, l.glow, x, TOP, z, group, 24);
          turned([[0, 0.02], [0.3, 0.02], [0.33, 0.06], [0.34, 0.3], [0.37, 0.31], [0.37, 0.34], [0.31, 0.34], [0.3, 0.2]], P('#d8432f', 0.35), still).position.set(x, TOP, z);
          rod(0.3, 0.3, 0.02, P('#d9f0f2', 0.2), x, TOP + 0.2, z, still, 24);
          for (const k of [-1, 1]) hoop(0.07, 0.02, ink, x + k * 0.38, TOP + 0.24, z, still);
        } else if (s.heat === 'pan') {
          l.glow = glow('#ff5a1f', 0.2);
          rod(0.4, 0.4, 0.04, l.glow, x, TOP, z, group, 24);
          turned([[0, 0.03], [0.32, 0.03], [0.4, 0.12], [0.38, 0.13], [0.31, 0.06], [0, 0.06]], ink, still).position.set(x, TOP, z);
          rod(0.03, 0.035, 0.42, wood, x + 0.2, TOP + 0.13, z + face * 0.52, still, 8).rotation.set(PI2 - face * 0.25, 0, -face * 0.35);
        } else if (s.heat === 'brew') {
          // It hisses, it steams, and it cost more than the car of the boss.
          l.glow = glow('#ff5a2a', 0.3);
          box(0.9, 0.62, 0.36, P('#d8432f', 0.3), x, TOP + 0.31, z - face * 0.28, still, 0.07);
          box(0.94, 0.07, 0.4, steel, x, TOP + 0.64, z - face * 0.28, still, 0.03);
          box(0.8, 0.04, 0.5, iron, x, TOP + 0.03, z + face * 0.18, still, 0.02);
          rod(0.05, 0.07, 0.14, ink, x, TOP + 0.5, z - face * 0.02, still, 12);
          rod(0.03, 0.03, 0.26, wood, x, TOP + 0.52, z + face * 0.12, still, 8).rotation.x = PI2;
          for (const k of [-1, 1]) ball(0.05, l.glow, x + k * 0.32, TOP + 0.45, z - face * 0.08, group);
          for (let i = 0; i < 3; i++) turned([[0, 0], [0.06, 0], [0.09, 0.1], [0.08, 0.1]], P('#ffffff', 0.3), still, 12).position.set(x - 0.28 + i * 0.28, TOP + 0.68, z - face * 0.28);
        } else {
          l.glow = glow('#ff4a1a', 0.5);
          box(0.86, 0.05, 0.86, l.glow, x, TOP + 0.005, z, group, 0.01);
          for (let i = 0; i < 6; i++) rod(0.022, 0.022, 0.9, ink, x - 0.36 + i * 0.145, TOP + 0.07, z, still, 6).rotation.x = Math.PI / 2;
        }
        break;
      }
      case 'spit': {
        counter(x, z);
        const back = z > d / 2 ? 0.36 : -0.36;
        box(0.7, 1.15, 0.1, steel, x, TOP + 0.56, z + back, still, 0.03);
        l.glow = glow('#ff6a2a', 1.3);
        for (let i = 0; i < 3; i++) box(0.5, 0.1, 0.04, l.glow, x, TOP + 0.3 + i * 0.3, z + back * 0.82, group, 0.02);
        rod(0.34, 0.36, 0.06, steel, x, TOP + 0.03, z - back * 0.15, still, 24);
        const g = limb(group, x, TOP + 0.05, z - back * 0.15);
        rod(0.02, 0.02, 1.25, steel, 0, 0.62, 0, g, 8);
        const rnd = dice(3);
        for (let i = 0; i < 9; i++) {
          const r = 0.17 + i * 0.016 + rnd() * 0.02;
          const o = rod(r + 0.01, r, 0.115, P(i % 2 ? '#a5622e' : '#8a4a22', 0.6), (rnd() - 0.5) * 0.03, 0.1 + i * 0.105, (rnd() - 0.5) * 0.03, g, 13);
          o.rotation.y = rnd() * 3;
        }
        ball(0.1, P('#e8392a', 0.35), 0, 1.09, 0, g);
        l.spit = melt(g);
        break;
      }
      case 'tap': {
        counter(x, z);
        const gold = P('#e8b83a', 0.25);
        box(0.8, 0.04, 0.6, iron, x, TOP + 0.01, z + 0.1, still, 0.02);
        for (const k of [-1, 1]) rod(0.06, 0.08, 0.55, gold, x + k * 0.24, TOP + 0.28, z - 0.26, still, 14);
        rod(0.09, 0.09, 0.86, gold, x, TOP + 0.58, z - 0.26, still, 16).rotation.z = PI2;
        for (const k of [-1, 0, 1]) {
          rod(0.03, 0.03, 0.22, steel, x + k * 0.26, TOP + 0.5, z - 0.1, still, 8).rotation.x = 1.1;
          rod(0.035, 0.05, 0.34, P(['#d8432f', '#fffaf0', '#2fc0b2'][k + 1]!, 0.3), x + k * 0.26, TOP + 0.84, z - 0.24, still, 10);
        }
        break;
      }
      case 'belt': {
        const [dx, dz] = s.to!;
        box(0.98, TOP - 0.16, 0.86, body, x, (TOP - 0.16) / 2, z, still, 0.03);
        box(0.98, 0.1, 0.98, steel, x, TOP - 0.1, z, still, 0.03);
        box(1, 0.04, 1, ink, x, TOP - 0.03, z, still, 0.005);
        // Two arrows of paint that run along with it.
        const g = new THREE.Group();
        for (const k of [-0.25, 0.25]) for (const a of [-1, 1]) {
          const o = box(0.24, 0.012, 0.06, P('#ffd23c'), dx * k - dz * a * 0.07, 0, dz * k + dx * a * 0.07, g, 0.002);
          o.rotation.y = Math.atan2(-dz, dx) + a * 0.7;
        }
        l.run = melt(g);
        l.run.position.set(x, TOP - 0.003, z);
        group.add(l.run);
        if (sign(x, z - 1) === '#' && z - 1 > 0) {
          // It comes through the wall.
          box(0.7, 0.42, 0.98, wall, x, 1.38, z, still, 0.02);
          box(0.78, 0.1, 1.06, cap, x, 1.62, z, still, 0.03);
        }
        break;
      }
      case 'motor': {
        counter(x, z);
        box(0.7, 0.42, 0.56, P('#e8392a', 0.35), x, TOP + 0.22, z, still, 0.06);
        for (let i = 0; i < 4; i++) box(0.05, 0.3, 0.6, P('#b5231a', 0.4), x - 0.2 + i * 0.13, TOP + 0.24, z, still, 0.01);
        rod(0.03, 0.03, 0.4, steel, x + 0.24, TOP + 0.6, z, still, 8);
        ball(0.08, P('#ffd23c', 0.3), x + 0.24, TOP + 0.82, z, still);
        const g = limb(group, x - 0.16, TOP + 0.52, z);
        hoop(0.17, 0.045, ink, 0, 0, 0, g);
        for (let i = 0; i < 3; i++) box(0.3, 0.03, 0.04, steel, 0, 0, 0, g, 0.01).rotation.z = i * 1.05;
        l.wheel = melt(g);
        break;
      }
      case 'fuse': {
        const edge = x === 0 || z === 0 || x === w - 1 || z === d - 1 || t.place.fuse.x === 9 || t.place.fuse.x === 11;
        if (edge) pillar(x, z, 0.92);
        else counter(x, z);
        box(0.7, 0.62, 0.7, P('#ffd21f', 0.4), x, 1.28, z, still, 0.05);
        // A flash on every side, so that it is found.
        for (const [a, b, turn] of [[0, 0.36, 0], [0.36, 0, PI2], [-0.36, 0, -PI2]] as const) {
          const g = limb(still, x + a, 1.28, z + b);
          g.rotation.y = turn;
          for (const k of [-1, 1]) box(0.09, 0.28, 0.02, ink, k * 0.045, k * 0.1, 0, g, 0.005).rotation.z = -0.45;
          box(0.24, 0.07, 0.02, ink, 0, 0, 0, g, 0.005);
        }
        break;
      }
      case 'firebox': {
        // Everybody at the stove depends on it.
        box(1, TOP + 0.12, 1, iron, x, (TOP + 0.12) / 2, z, still, 0.05);
        l.glow = glow('#ff7a1f', 1.6);
        box(0.66, 0.42, 0.05, l.glow, x, 0.44, z + 0.5, group, 0.02);
        for (let i = 0; i < 4; i++) rod(0.022, 0.022, 0.46, ink, x - 0.24 + i * 0.16, 0.44, z + 0.54, still, 6);
        box(0.8, 0.07, 0.08, P('#c98a4e', 0.3), x, 0.7, z + 0.52, still, 0.02);
        rod(0.3, 0.3, 0.05, ink, x, TOP + 0.14, z, still, 22);
        rod(0.16, 0.18, 1.5, iron, x, TOP + 0.85, z - 0.22, still, 16);
        for (const y of [0.35, 1.5]) hoop(0.18, 0.03, P('#c98a4e', 0.3), x, TOP + y, z - 0.22, still).rotation.x = PI2;
        put(new THREE.ConeGeometry(0.28, 0.2, 16), iron, x, TOP + 1.72, z - 0.22, still);
        break;
      }
      case 'dragon': {
        const stone = P('#8b8f94', 0.95);
        box(1, TOP - 0.06, 1, stone, x, (TOP - 0.06) / 2, z, still, 0.06);
        l.glow = glow('#ff6a1f', 1.4);
        box(0.6, 0.34, 0.05, l.glow, x, 0.34, z + 0.49, group, 0.02);
        for (let i = 0; i < 5; i++) box(0.17, 0.14, 0.08, P(i % 2 ? '#6f7479' : '#a4a8ac'), x - 0.36 + i * 0.18, 0.59, z + 0.5, still, 0.02);
        // Straw, so that his chin lies softly.
        for (let i = 0; i < 14; i++) box(0.4, 0.03, 0.05, P(i % 2 ? '#e8c45a' : '#c9a03c', 1), x + Math.cos(i * 2.4) * 0.25, TOP - 0.02 + (i % 3) * 0.02, z + Math.sin(i * 2.4) * 0.3, still, 0.01).rotation.y = i;
        l.dragon = dragonModel(TOP);
        l.dragon.group.position.set(x, 0, z);
        group.add(l.dragon.group);
        break;
      }
      case 'washer': {
        // It has a face. Nobody has asked for it.
        const face = z > d / 2 ? -1 : 1;
        const g = new THREE.Group();
        box(0.96, 1.12, 0.92, P('#fffaf0', 0.35), 0, 0.56, 0, g, 0.08);
        rod(0.29, 0.29, 0.05, steel, 0, 0.5, face * 0.46, g, 26).rotation.x = PI2;
        rod(0.23, 0.23, 0.06, P('#7fd4ee', 0.1), 0, 0.5, face * 0.465, g, 26).rotation.x = PI2;
        box(0.7, 0.03, 0.6, P('#d9e6ea'), 0, 1.13, 0, g, 0.01);
        for (const k of [-1, 1]) {
          ball(0.1, P('#ffffff', 0.2), k * 0.17, 1.2, 0.2, g);
          ball(0.045, ink, k * 0.17, 1.22, 0.29, g);
        }
        for (let i = 0; i < 5; i++) box(0.06, 0.07, 0.03, P('#ffffff'), -0.16 + i * 0.08, 1.1, 0.44, g, 0.01);
        l.wash = melt(g);
        l.wash.position.set(x, 0, z);
        group.add(l.wash);
        break;
      }
      case 'sauce':
        counter(x, z);
        if (t.menu.sauce === 'schirm') {
          rod(0.2, 0.16, 0.3, P('#3f7fd0', 0.35), x, TOP + 0.15, z, still, 18);
          for (const [i, [a, b]] of ([[-0.24, 0.12], [0.22, 0.14], [0, -0.22], [0.02, 0.02]] as const).entries()) {
            const u = limb(still, x + a, TOP + 0.52 + (i === 3 ? 0.14 : 0), z + b);
            u.rotation.set(b * 1.3, 0, -a * 1.6);
            put(new THREE.ConeGeometry(0.2, 0.12, 10), P(['#ff3f8a', '#ffd23c', '#6cc04a', '#ff8a2a'][i]!, 0.6), 0, 0, 0, u);
            rod(0.012, 0.012, 0.3, wood, 0, -0.15, 0, u, 5);
          }
          break;
        }
        if (t.menu.sauce !== 'scharf') {
          const col = { wasabi: '#9ad64a', curry: '#c8381a', puder: '#ffffff' }[t.menu.sauce as 'curry'];
          turned([[0, 0.02], [0.24, 0.02], [0.32, 0.2], [0.33, 0.3], [0.29, 0.3], [0.27, 0.2]], P({ wasabi: '#2f3a55', curry: '#4b5a63', puder: '#3f7fd0' }[t.menu.sauce as 'curry'], 0.35), still).position.set(x, TOP, z);
          rod(0.28, 0.28, 0.04, P(col, 0.3), x, TOP + 0.24, z, still, 22);
          ball(0.14, P(col, 0.4), x - 0.05, TOP + 0.28, z, still, 1, 0.6, 1);
          rod(0.025, 0.025, 0.5, wood, x + 0.16, TOP + 0.45, z, still, 8).rotation.z = -0.5;
          break;
        }
        for (const [a, b, col] of [[-0.2, 0, '#d3140c'], [0.05, 0.1, '#ff6a1f'], [0.27, -0.06, '#d3140c']] as const) {
          rod(0.09, 0.1, 0.3, P(col, 0.35), x + a, TOP + 0.15, z + b, still, 14);
          put(new THREE.ConeGeometry(0.07, 0.16, 12), P('#fff6e4'), x + a, TOP + 0.38, z + b, still);
        }
        break;
      case 'hatch': {
        const across = t.floorAt(x - 1, z) > 0;
        box(1, TOP - 0.04, 1, body, x, (TOP - 0.04) / 2, z, still, 0.02);
        box(across ? 1.12 : 1, 0.08, across ? 1 : 1.12, P('#ffd23c', 0.4), x, TOP - 0.04, z, still, 0.03);
        break;
      }
      case 'chute': {
        const h = inWall ? 0.92 : high(x, z);
        pillar(x, z, Math.min(h, 0.92));
        box(0.72, 0.16, 0.72, steel, x, 1.05, z, still, 0.04);
        box(0.56, 0.05, 0.56, ink, x, 1.13, z, still, 0.02);
        const g = new THREE.Group();
        if (t.bar) glass(g, [], -0.2, true);
        else plate(g, 0, true);
        g.position.set(x, 1.28, z);
        g.rotation.z = 0.9;
        still.add(g);
        break;
      }
      case 'table': {
        if (s.row) {
          counter(x, z);
          for (const c of seatsOf(s)) {
            const [a, b] = [x + c.x, z + c.z];
            rod(0.2, 0.18, 0.09, P(st.chair, 0.5), a, STOOL, b, still, 18);
            rod(0.035, 0.035, STOOL, steel, a, STOOL / 2, b, still, 8);
            rod(0.15, 0.19, 0.04, steel, a, 0.02, b, still, 16);
            hoop(0.13, 0.015, steel, a, 0.2, b, still).rotation.x = PI2;
            // A mat for every glass.
            rod(0.15, 0.15, 0.012, P(st.cloth), a, TOP + 0.006, z + 0.22, still, 18);
          }
          l.stack = seatsOf(s).map((c) => {
            const g = new THREE.Group();
            glass(g, [], 0, true);
            melt(g).position.set(x + c.x + 0.16, TOP + 0.01, z - 0.12);
            group.add(g);
            return g;
          });
          break;
        }
        rod(0.06, 0.06, TABLE, iron, x, TABLE / 2, z, still, 10);
        rod(0.26, 0.3, 0.05, iron, x, 0.03, z, still, 18);
        const cloth = P(st.cloth);
        // The one for four is as wide as the others, but longer.
        const long = s.seats === 4;
        if (long) {
          box(1.04, 0.05, 1.4, cloth, x, TABLE - 0.02, z, still, 0.12);
          box(1.06, 0.14, 1.42, cloth, x, TABLE - 0.1, z, still, 0.12);
        } else {
          rod(0.52, 0.52, 0.05, cloth, x, TABLE - 0.02, z, still, 30);
          put(new THREE.CylinderGeometry(0.52, 0.56, 0.16, 16, 1, true), cloth, x, TABLE - 0.1, z, still);
        }
        if (t.place.id === 'pizza' && !t.night) for (let i = 0; i < 8; i++) box(0.09, 0.008, 0.09, P('#d8432f'), x + Math.cos(i * 0.785) * 0.36, TABLE + 0.008, z + Math.sin(i * 0.785) * (long ? 0.56 : 0.36), still, 0.002);
        rod(0.035, 0.04, 0.1, P('#ffffff', 0.3), x + 0.03, TABLE + 0.05, z - (long ? 0 : 0.36), still, 10);
        rod(0.035, 0.04, 0.1, P('#4a3a34', 0.3), x - 0.06, TABLE + 0.05, z - (long ? 0 : 0.36), still, 10);
        for (const c of seatsOf(s)) {
          const [k, cz] = [Math.sign(c.x), z + c.z];
          box(0.42, 0.07, 0.42, P(st.chair), x + k * 0.92, CHAIR, cz, still, 0.03);
          for (const a of [-1, 1]) for (const b of [-1, 1]) rod(0.025, 0.025, CHAIR, wood, x + k * 0.92 + a * 0.16, CHAIR / 2, cz + b * 0.16, still, 6);
          box(0.06, 0.42, 0.4, P(st.chair), x + k * 1.13, CHAIR + 0.24, cz, still, 0.03);
        }
        l.stack = seatsOf(s).map((c) => {
          const g = new THREE.Group();
          plate(g, 0, true);
          melt(g).position.set(x + Math.sign(c.x) * 0.22, TABLE + 0.01, z + c.z + 0.05);
          g.scale.setScalar(0.62);
          group.add(g);
          return g;
        });
        break;
      }
      case 'till':
        box(0.98, 0.62, 0.8, P(st.chair), x, 0.31, z, still, 0.05);
        box(1.06, 0.07, 0.88, wood, x, 0.65, z, still, 0.03);
        box(0.5, 0.26, 0.4, P('#f6ecd2'), x, 0.82, z, still, 0.05);
        box(0.4, 0.2, 0.05, ink, x, 1.02, z - 0.1, still, 0.02);
        for (let i = 0; i < 9; i++) box(0.07, 0.03, 0.07, P(['#ff5a47', '#ffd23c', '#35d0c8'][i % 3]!), x - 0.12 + (i % 3) * 0.12, 0.96, z + 0.02 + Math.floor(i / 3) * 0.09, still, 0.01);
        break;
      case 'door': {
        const out = x > w / 2 ? 1 : -1;
        for (const k of [-1, 1]) {
          block(1, 1.05, 0.12, wall, x, 0, z + k * 0.56, still);
        }
        box(1.6, 0.03, 0.8, P('#7fae3a', 1), x + out * 0.4, 0.02, z, still, 0.01);
        for (let i = 0; i < 6; i++) box(0.9, 0.05, 0.225, P(i % 2 ? '#fffaf0' : st.cloth === '#ffffff' ? '#d8432f' : st.chair), x + out * 0.75, 1.52, z - 0.56 + i * 0.225, still, 0.01).rotation.z = -out * 0.35;
        break;
      }
    }
    live.push(l);
  }

  const road: Passing[] = [];
  surroundings(t, still, st, group, road);
  group.add(melt(still));
  return { group, live, lights: glows, road };
}

/** What lies around the house. */
function surroundings(t: Shift, g: THREE.Group, st: Style, group: THREE.Group, road: Passing[]) {
  const { w, d } = t.ground;
  const rnd = dice(23);
  const land = put(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), P(st.ground, 1), w / 2, t.place.id === 'truck' ? -DROP : -0.04, d / 2, g);
  land.castShadow = false;
  const flat = (a: number, b: number, x: number, z: number, m: THREE.Material, y = -0.03) => {
    const o = put(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2), m, x, y, z, g);
    o.castShadow = false;
  };
  const tree = (x: number, z: number, leaf: [string, string]) => {
    rod(0.1, 0.16, 1.1, P('#8a5a34'), x, 0.5, z, g, 9);
    for (const [a, b, c, r] of [[0, 1.5, 0, 0.72], [0.42, 1.2, 0.12, 0.5], [-0.4, 1.25, -0.08, 0.52], [0, 1.2, 0.42, 0.45]] as const) put(new THREE.IcosahedronGeometry(r, 1), P(rnd() < 0.5 ? leaf[0] : leaf[1], 0.95), x + a, b, z + c, g);
  };
  const pot = (x: number, z: number, m: string) => {
    rod(0.24, 0.17, 0.36, P(m), x, 0.18, z, g, 14);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      const o = put(new THREE.ConeGeometry(0.07, 0.55, 5), P(i % 2 ? '#5fa04a' : '#7fc05a'), x + Math.cos(a) * 0.14, 0.55, z + Math.sin(a) * 0.14, g);
      o.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
  };
  if (t.place.id === 'doener') {
    flat(4.2, 60, w + 4.6, d / 2, P('#333a4c', 1), -0.025);
    flat(60, 3.4, w / 2, d + 2.9, P('#333a4c', 1), -0.024);
    for (let i = 0; i < 14; i++) flat(1.2, 0.14, -4 + i * 2.4, d + 2.9, P('#f6ecd2'), -0.015);
    for (let i = 0; i < 12; i++) flat(0.14, 1.2, w + 4.6, -8 + i * 2.4, P('#f6ecd2'), -0.014);
    for (const [x, z] of [[-1.9, 1], [-2.2, 6.4], [w + 1.5, 8.6], [4, -2], [12, -2.2]] as const) tree(x, z, ['#3f7a5a', '#4f8f62']);
    for (const [x, z] of [[w + 1.6, 5], [-1.6, 9]] as const) {
      rod(0.05, 0.07, 2.3, P('#22282e'), x, 1.15, z, g, 8);
      ball(0.17, new THREE.MeshStandardMaterial({ color: '#ffe9a0', emissive: '#ffd36a', emissiveIntensity: 1.6 }), x, 2.35, z, g);
    }
    // A moped of the house, badly parked.
    const [x, z] = [w + 1.4, 3.7];
    for (const k of [-0.4, 0.4]) hoop(0.2, 0.06, P('#17131c'), x + k, 0.22, z, g);
    box(0.75, 0.16, 0.2, P('#ff5a47'), x, 0.36, z, g, 0.06);
    box(0.36, 0.34, 0.34, P('#ffd23c'), x - 0.35, 0.62, z, g, 0.03);
    rod(0.03, 0.03, 0.5, P('#c3ced6'), x + 0.36, 0.55, z, g, 6).rotation.z = 0.3;
  } else if (t.place.id === 'pizza') {
    for (let i = 0; i < 60; i++) flat(0.9 + rnd() * 0.5, 0.7 + rnd() * 0.4, -5 + rnd() * (w + 10), rnd() < 0.5 ? -4 + rnd() * 3 : d + 0.4 + rnd() * 3.5, P(rnd() < 0.5 ? '#e0b27a' : '#cf9a5e', 1), -0.03 + i * 0.0002);
    for (const [x, z] of [[-1.6, 1.5], [-1.8, 5.2], [w + 0.8, 1.6], [w + 1, 10.4], [6, -1.8], [14, -1.9]] as const) {
      rod(0.07, 0.09, 0.5, P('#8a5a34'), x, 0.25, z, g, 8);
      put(new THREE.ConeGeometry(0.42, 2.6, 12), P('#4a7a44', 0.95), x, 1.6, z, g);
    }
    for (const [x, z] of [[-1.3, 8.6], [w + 0.5, 5]] as const) pot(x, z, '#c8674a');
    // A fountain that nobody asked for.
    turned([[0, 0], [1.1, 0], [1.15, 0.3], [1, 0.32], [0.95, 0.16], [0, 0.16]], P('#e9dcc4'), g).position.set(w + 2.7, 0, 3);
    rod(0.95, 0.95, 0.02, P('#7fd4ee', 0.15), w + 2.7, 0.22, 3, g, 26);
    rod(0.1, 0.16, 0.8, P('#e9dcc4'), w + 2.7, 0.5, 3, g);
    ball(0.2, P('#e8392a', 0.3), w + 2.7, 1.02, 3, g);
  } else if (t.place.id === 'truck') {
    const y = -DROP;
    // What it stands on, and what pulls it.
    box(w, 0.3, d - 0.3, P('#33414f'), w / 2 - 0.5, -0.2, d / 2 - 0.5, g, 0.05);
    const wheel = (x: number, z: number) => {
      const o = new THREE.Group();
      rod(0.52, 0.52, 0.34, P('#1d2226', 0.95), 0, 0, 0, o, 24);
      rod(0.26, 0.26, 0.38, P('#d9e0e4', 0.35), 0, 0, 0, o, 16);
      for (let i = 0; i < 5; i++) ball(0.05, P('#7d8a92'), Math.cos(i * 1.257) * 0.17, 0.2, Math.sin(i * 1.257) * 0.17, o);
      const holder = new THREE.Group();
      holder.add(melt(o));
      o.rotation.x = 0;
      holder.rotation.x = PI2;
      holder.position.set(x, y + 0.5, z);
      g.add(holder);
    };
    for (const x of [1.4, 2.7, 13.6, 14.9, w + 1.2]) for (const z of [-0.25, d - 0.65]) wheel(x, z);
    const front = w + 0.9;
    box(2.4, 2.1, d - 1.6, P('#ff6a4a', 0.4), front, 0.75, d / 2 - 0.5, g, 0.3);
    box(0.5, 0.8, d - 2.3, P('#bfe9f7', 0.1), front + 1.05, 1.25, d / 2 - 0.5, g, 0.1);
    box(1.1, 0.7, 0.06, P('#bfe9f7', 0.1), front + 0.2, 1.25, d - 1.29, g, 0.05);
    box(0.25, 0.35, d - 1.4, P('#c3ced6', 0.3), front + 1.25, -0.35, d / 2 - 0.5, g, 0.1);
    for (const z of [1.4, d - 2.4]) ball(0.22, P('#fff3b0', 0.2), front + 1.22, 0.25, z, g);
    // A sausage on the roof, as one does.
    tube([V(front - 0.8, 2.35, 2.4), V(front, 2.2, 3.6), V(front, 2.2, d - 4.6), V(front - 0.8, 2.35, d - 3.4)], 0.36, P('#a8452a', 0.4), g);
    // The guests jump on from behind.
    const door = t.door();
    box(4.4, 0.12, 2.2, P('#c98a4e'), -2.7, -0.07, door.z, g, 0.03);
    for (const s of [-1, 1]) box(4.4, 0.1, 0.1, P('#d8432f'), -2.7, 0.45, door.z + s * 1.05, g, 0.02);
    for (const x of [-4.6, -2.7, -0.9]) for (const s of [-1, 1]) rod(0.04, 0.04, 0.5, P('#fff6e0'), x, 0.2, door.z + s * 1.05, g, 8);
    for (const s of [-1, 1]) wheel(-2.9, door.z + s * 0.85);
    flat(130, d + 4.6, w / 2, d / 2 - 0.3, P('#5d6670', 1), y + 0.01);
    for (const z of [-2.5, d + 1.7]) flat(130, 0.16, w / 2, z, P('#fff6e0'), y + 0.02);
    const pass = (x: number, make: (o: THREE.Group) => void) => {
      const o = new THREE.Group();
      make(o);
      group.add(melt(o));
      road.push({ o, x });
    };
    for (let i = 0; i < 16; i++) pass(i * 4, (o) => {
      const s = put(new THREE.PlaneGeometry(1.8, 0.2).rotateX(-PI2), P('#fff6e0'), 0, y + 0.025, d + 0.85, o);
      s.castShadow = false;
    });
    for (let i = 0; i < 13; i++) pass(i * 4.9 + rnd() * 2, (o) => {
      const z = i % 4 === 3 ? d + 3 + rnd() : -4 - rnd() * 3.5;
      const r = i % 3 ? 0 : 0.9 + rnd() * 0.3;
      if (i === 5 || i === 10) {
        // A cow that has seen it all.
        box(1.1, 0.6, 0.5, P('#ffffff'), 0, y + 0.75, z, o, 0.15);
        box(0.4, 0.38, 0.36, P('#ffffff'), 0.72, y + 1, z, o, 0.1);
        box(0.16, 0.2, 0.3, P('#ffb3b3'), 0.95, y + 0.93, z, o, 0.05);
        for (const [a, b] of [[-0.25, 0.1], [0.2, -0.1]] as const) ball(0.2, P('#2a2320'), a, y + 0.9, z + b, o, 1, 0.8, 1.1);
        for (const a of [-0.4, 0.4]) for (const b of [-0.15, 0.15]) rod(0.06, 0.06, 0.5, P('#2a2320'), a, y + 0.25, z + b, o, 8);
      } else if (r) put(new THREE.ConeGeometry(r, 2.7, 9), P('#4f8f4a', 0.95), 0, y + 1.8, z, o);
      else for (const [a, b, c, q] of [[0, 1.6, 0, 0.72], [0.42, 1.3, 0.12, 0.5], [-0.4, 1.35, -0.08, 0.52]] as const) put(new THREE.IcosahedronGeometry(q, 1), P(i % 2 ? '#6fb05a' : '#5a9c4c', 0.95), a, y + b, z + c, o);
      if (i !== 5 && i !== 10) rod(0.1, 0.15, 1, P('#8a5a34'), 0, y + 0.5, z, o, 8);
    });
  } else if (t.place.id === 'sushi') {
    for (let i = 0; i < 70; i++) flat(0.8 + rnd() * 0.5, 0.7 + rnd() * 0.4, -5 + rnd() * (w + 10), rnd() < 0.5 ? -4 + rnd() * 3 : d + 0.4 + rnd() * 3.5, P(rnd() < 0.5 ? '#7a6a8c' : '#5f5070', 1), -0.03 + i * 0.0002);
    for (const [x, z] of [[-1.8, 2], [-2, 7.4], [w + 1, 6.6], [5, -1.9], [14.5, -2]] as const) tree(x, z, ['#ff9ec4', '#ffc2da']);
    for (const [x, z] of [[-1.4, 4.6], [w + 0.4, 9.4], [w + 0.3, 0.2], [9.5, -1.2]] as const) {
      rod(0.05, 0.06, 1.7, P('#22282e'), x, 0.85, z, g, 8);
      ball(0.26, new THREE.MeshStandardMaterial({ color: '#ff6a5a', emissive: '#ff3a2a', emissiveIntensity: 0.9 }), x, 1.75, z, g, 1, 1.15, 1);
      for (const k of [-1, 1]) rod(0.12, 0.12, 0.06, P('#22282e'), x, 1.75 + k * 0.29, z, g, 12);
    }
    // The house is easy to find.
    const [x, z] = [w + 1.9, 3.4];
    ball(0.75, P('#ff8a5c', 0.35), x, 1.25, z, g, 1.6, 0.9, 0.6);
    put(new THREE.ConeGeometry(0.6, 0.8, 4), P('#ff8a5c', 0.35), x - 1.4, 1.25, z, g).rotation.z = -PI2;
    ball(0.17, P('#ffffff', 0.2), x + 0.75, 1.5, z + 0.36, g);
    ball(0.08, P('#22282e'), x + 0.8, 1.52, z + 0.5, g);
    rod(0.08, 0.08, 0.9, P('#22282e'), x, 0.3, z, g, 8);
  } else if (t.place.id === 'alm') {
    const [snow, shade] = [P('#ffffff', 0.95), P('#cfe0f2', 0.95)];
    for (let i = 0; i < 26; i++) ball(0.7 + rnd() * 0.9, i % 3 ? snow : shade, i % 2 ? -3 - rnd() * 4 : w + 2 + rnd() * 4, -0.25, rnd() * (d + 6) - 4, g, 1.5, 0.35, 1.2);
    // The mountain it all comes from.
    for (const [x, z, r, h] of [[2, -9, 5, 7], [9, -11, 7, 10], [17, -9, 5, 6.5]] as const) {
      put(new THREE.ConeGeometry(r, h, 7), P('#8a9ab4', 1), x, h / 2 - 1.4, z, g);
      put(new THREE.ConeGeometry(r * 0.56, h * 0.56, 7), snow, x, h * 0.78 - 1.36, z, g);
    }
    for (const [x, z, k] of [[-2, 4.4, 1], [-2.6, 8.8, 1.2], [w + 0.9, 1.4, 1.1], [w + 1.7, 5, 1.3], [w + 0.8, 10.4, 0.9], [4, -2, 1], [15, -2.2, 1.1]] as const) {
      rod(0.12 * k, 0.15 * k, 0.6 * k, P('#7a4a2a'), x, 0.3 * k, z, g, 8);
      for (let i = 0; i < 3; i++) {
        put(new THREE.ConeGeometry((0.85 - i * 0.2) * k, 0.95 * k, 10), P('#3f7a5a', 0.95), x, (0.85 + i * 0.55) * k, z, g);
        put(new THREE.ConeGeometry((0.5 - i * 0.12) * k, 0.52 * k, 10), snow, x, (1.09 + i * 0.55) * k, z, g);
      }
    }
    // Snow lies on the walls, too.
    for (let x = 0; x < w; x++) for (const z of [0, d - 1]) ball(0.5, snow, x + rnd() * 0.3, z ? 0.46 : 1.86, z, g, 1.15, 0.22 + rnd() * 0.14, 0.95);
    // Waits for a table since November.
    const [x, z] = [-1.5, 2.9];
    for (const [r, y] of [[0.42, 0.34], [0.3, 0.9], [0.21, 1.32]] as const) ball(r, snow, x, y, z, g);
    put(new THREE.ConeGeometry(0.05, 0.3, 8), P('#ff8a2a'), x + 0.05, 1.33, z + 0.3, g).rotation.x = PI2;
    for (const k of [-1, 1]) ball(0.03, P('#17131c'), x + k * 0.08, 1.4, z + 0.19, g);
    rod(0.17, 0.19, 0.24, P('#d8323a'), x, 1.58, z, g, 14);
    for (const k of [0, 0.22]) box(0.12, 1.9, 0.04, P(k ? '#ffd23c' : '#ff5a47', 0.4), w + 0.35 + k, 0.85, 7.6, g, 0.02).rotation.z = k ? 0.1 : -0.1;
  } else if (t.place.id === 'bar') {
    const door = t.door();
    const lit = (c: string) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 });
    const [pink, blue, sun, gold] = [lit('#ff4fa0'), lit('#35d8ff'), lit('#ffd23c'), P('#e8b83a', 0.25)];
    // The street, still wet, and a pavement.
    flat(3.4, 60, -3.9, d / 2, P('#262b48', 1), -0.025);
    for (let i = 0; i < 9; i++) flat(0.14, 1.2, -3.9, -4 + i * 2.6, P('#fff6e0'), -0.02);
    for (let i = 0; i < 9; i++) flat(0.5 + rnd(), 0.3 + rnd() * 0.4, i % 2 ? -1 - rnd() * 4 : w + 0.6 + rnd() * 2.5, rnd() * d, new THREE.MeshStandardMaterial({ color: i % 3 ? '#6a4a9a' : '#c04a8a', roughness: 0.1 }), -0.012);
    // Whoever is on the list walks over this.
    flat(5.2, 0.9, 0.9, door.z, P('#c8243f', 0.9), 0.012);
    for (const s of [-1, 1]) {
      for (const x of [-0.9, -1.9, -2.9]) {
        rod(0.035, 0.035, 0.62, gold, x, 0.31, door.z + s * 0.72, g, 8);
        ball(0.06, gold, x, 0.65, door.z + s * 0.72, g);
        rod(0.12, 0.14, 0.04, gold, x, 0.02, door.z + s * 0.72, g, 14);
      }
      for (const x of [-0.9, -1.9]) tube([V(x, 0.56, door.z + s * 0.72), V(x - 0.5, 0.36, door.z + s * 0.72), V(x - 1, 0.56, door.z + s * 0.72)], 0.03, P('#c8243f', 0.8), g);
    }
    // A shelf along the wall with everything the boss has ever been given.
    for (const [a, b] of [[1, 8.4], [11, 18.6]] as const) {
      box(b - a, 0.05, 0.24, P('#7a4a2a'), (a + b) / 2, 1.18, 0.6, g, 0.01);
      for (let x = a + 0.2; x < b - 0.1; x += 0.24) {
        const k = rnd();
        const h = 0.2 + rnd() * 0.12;
        const m = P(['#35a37a', '#d8432f', '#ffc928', '#4f97ff', '#b086ff', '#f2f6f8'][Math.floor(k * 6)]!, 0.2);
        rod(0.065, 0.065, h, m, x, 1.2 + h / 2, 0.6, g, 10);
        rod(0.022, 0.03, 0.12, m, x, 1.26 + h, 0.6, g, 8);
      }
    }
    // The sign: a glass, taller than a man, and it glows.
    // Leans back, because everybody here looks at it from above.
    // On football evenings the screen hangs there, and one of them had to go.
    const neon = limb(t.night === 'fussball' ? new THREE.Group() : g, 9.5, 1.85, -0.1);
    neon.rotation.x = -0.75;
    box(4.6, 1.9, 0.08, P('#1d1838', 0.5), 0, 0.98, -0.08, neon, 0.1);
    for (const s of [-1, 1]) tube([V(-1.35 + s * 0.62, 1.6, 0), V(-1.35 + s * 0.05, 0.9, 0), V(-1.35 + s * 0.05, 0.38, 0), V(-1.35 + s * 0.4, 0.28, 0)], 0.055, pink, neon);
    rod(0.055, 0.055, 1.24, pink, -1.35, 1.6, 0, neon, 8).rotation.z = PI2;
    rod(0.05, 0.05, 0.8, blue, -1.35, 1.36, 0, neon, 8).rotation.z = PI2;
    rod(0.04, 0.04, 1.05, sun, -1.12, 1.5, 0.05, neon, 8).rotation.z = -0.5;
    hoop(0.17, 0.05, sun, -1.95, 1.62, 0.03, neon);
    // And so that nobody asks: B, A, R.
    const stroke = (m: THREE.Material, ...p: [number, number][]) => tube(p.map(([x, y]) => V(x, y, 0)), 0.06, m, neon, false, 40);
    stroke(blue, [0, 0.35], [0, 0.95], [0, 1.55], [0.42, 1.5], [0.42, 1.05], [0.05, 0.96], [0.5, 0.88], [0.5, 0.4], [0, 0.35]);
    stroke(sun, [0.8, 0.35], [0.97, 0.95], [1.1, 1.55], [1.23, 0.95], [1.4, 0.35]);
    rod(0.05, 0.05, 0.38, sun, 1.1, 0.8, 0, neon, 8).rotation.z = PI2;
    stroke(pink, [1.7, 0.35], [1.7, 0.95], [1.7, 1.55], [2.12, 1.48], [2.12, 1.05], [1.75, 0.95], [2.18, 0.35]);
    // Nobody has ever danced here before midnight. Klaus has.
    if (!t.night) for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) {
      const c = ['#ff4fa0', '#35d8ff', '#ffd23c', '#8f6bff'][(i + k * 2) % 4]!;
      flat(0.92, 0.92, 7 + i, 7.5 + k, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.18, roughness: 0.25 }), 0.012);
    }
    // Rail for tired feet.
    rod(0.035, 0.035, w - 3, gold, (w - 1) / 2 - 0.4, 0.2, 5.58, g, 8).rotation.z = PI2;
    for (const [x, z] of [[-1.7, 1.6], [-1.7, 5.4], [w + 0.9, 2.2], [w + 0.9, 8.4]] as const) {
      rod(0.05, 0.07, 2, P('#1b1d30'), x, 1, z, g, 8);
      ball(0.2, lit('#ffe6a8'), x, 2.1, z, g);
    }
    // The houses across the street are asleep, but for a few.
    for (let i = 0; i < 9; i++) {
      const [x, h, c] = [-3 + i * 3.1, 2.4 + rnd() * 2.6, ['#3a3566', '#2f4470', '#4a3566'][i % 3]!];
      box(2.7, h, 2, P(c, 0.95), x, h / 2 - 0.1, -4.6, g, 0.04);
      for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(h / 0.8); b++) box(0.36, 0.42, 0.05, rnd() < 0.4 ? sun : P('#20264a', 0.3), x - 0.8 + a * 0.8, 0.5 + b * 0.8, -3.58, g, 0.01);
    }
    // Waits for somebody who has had enough. Klaus, mostly.
    box(1.15, 0.5, 2.2, P('#ffd21f', 0.35), -3, 0.4, 4.2, g, 0.16);
    box(0.95, 0.42, 1.15, P('#22304a', 0.2), -3, 0.8, 4.15, g, 0.14);
    box(0.4, 0.16, 0.2, sun, -3, 1.08, 4.15, g, 0.03);
    for (const a of [-1, 1]) for (const b of [-1, 1]) rod(0.21, 0.21, 0.16, P('#17131c'), -3 + a * 0.54, 0.2, 4.2 + b * 0.7, g, 16).rotation.z = PI2;
  } else if (t.place.id === 'burg') {
    const [stone, dark] = [P('#9aa0a6', 0.95), P('#7f868d', 0.95)];
    // A moat, with a bridge for whoever is hungry.
    for (const [x, a] of [[-2.7, 3], [w + 1.7, 3]] as const) flat(a, 40, x, d / 2, P('#4a8fb5', 0.15), -0.02);
    for (let i = 0; i < 22; i++) flat(0.5 + rnd() * 0.5, 0.05, i % 2 ? -4 + rnd() * 2.4 : w + 0.6 + rnd() * 2.2, rnd() * (d + 4) - 2, P('#a8d9ee', 0.2), -0.012);
    const door = t.door();
    box(4.4, 0.1, 1.7, P('#a5682f'), -2.8, 0.02, door.z, g, 0.03);
    for (let i = 0; i < 9; i++) box(0.05, 0.11, 1.7, P('#7a4a22'), -4.8 + i * 0.5, 0.025, door.z, g, 0.01);
    for (const s of [-1, 1]) rod(0.025, 0.025, 3.2, P('#4b5a63', 0.4), -1.9, 0.85, door.z + s * 0.8, g, 6).rotation.z = PI2 - 0.45;
    const tower = (x: number, z: number, h: number, c: string) => {
      rod(0.95, 1.05, h, stone, x, h / 2, z, g, 18);
      rod(1.15, 1, 0.3, dark, x, h + 0.1, z, g, 18);
      for (let i = 0; i < 8; i++) box(0.34, 0.34, 0.22, stone, x + Math.sin(i * 0.785) * 1, h + 0.4, z + Math.cos(i * 0.785) * 1, g, 0.03).rotation.y = i * 0.785;
      rod(0.035, 0.035, 1.6, P('#6b4022'), x, h + 0.9, z, g, 6);
      box(0.7, 0.4, 0.03, P(c), x + 0.38, h + 1.45, z, g, 0.01);
    };
    tower(-0.6, -0.7, 2.3, '#7a2f8a');
    tower(w - 0.4, -0.7, 2.3, '#e8392a');
    // The wall has teeth.
    for (let x = 1; x < w - 1; x += 2) if (x !== 9) box(0.62, 0.36, 0.9, stone, x, 1.95, 0, g, 0.03);
    for (let i = 0; i < 9; i++) tree(1 + i * 2.3, -4.6 - rnd() * 2, ['#5a8a3a', '#6fa04a']);
    // Coats of arms, among them a sausage.
    for (const [x, z, c, e] of [[2, 0.52, '#7a2f8a', '#ffd23c'], [17, 0.52, '#e8392a', '#fffaf0']] as const) {
      const o = limb(g, x, 1.2, z);
      box(0.6, 0.5, 0.06, P(c, 0.4), 0, 0.08, 0, o, 0.04);
      put(new THREE.ConeGeometry(0.42, 0.4, 4), P(c, 0.4), 0, -0.34, 0, o).rotation.set(PI2 * 2, Math.PI / 4, 0);
      o.children[1]!.scale.z = 0.1;
      tube([V(-0.2, 0.12, 0.06), V(0, 0, 0.07), V(0.2, 0.12, 0.06)], 0.06, P(e, 0.4), o);
    }
    // Knights park here.
    const [x, z] = [w + 0.1, 9.6];
    rod(0.03, 0.03, 2.6, P('#e8392a'), x, 1.1, z, g, 8).rotation.z = 0.2;
    put(new THREE.ConeGeometry(0.08, 0.3, 8), P('#c3ced6', 0.3), x - 0.29, 2.5, z, g).rotation.z = 0.2;
  } else {
    const cactus = (x: number, z: number, k: number) => {
      rod(0.16 * k, 0.18 * k, 1.3 * k, P('#5a9a4a'), x, 0.65 * k, z, g, 12);
      ball(0.16 * k, P('#5a9a4a'), x, 1.3 * k, z, g);
      for (const s of [-1, 1]) tube([V(x, 0.5 * k + s * 0.08, z), V(x + s * 0.36 * k, 0.52 * k + s * 0.08, z), V(x + s * 0.4 * k, 0.95 * k + s * 0.08, z)], 0.095 * k, P('#6aae58'), g);
      ball(0.08 * k, P('#ff5fb0'), x + 0.05, 1.46 * k, z, g);
    };
    for (const [x, z, k] of [[-2, 1, 1.1], [w + 1.3, 1.6, 1.2], [w + 1.8, 7.8, 0.9], [-1.7, 8.8, 0.8], [7, -1.9, 1.1]] as const) cactus(x, z, k);
    for (let i = 0; i < 16; i++) put(new THREE.IcosahedronGeometry(0.15 + rnd() * 0.3, 0), P('#c98a5a', 1), -5 + rnd() * (w + 10), 0.05, rnd() < 0.5 ? -1.5 - rnd() * 3 : d + 0.6 + rnd() * 2.5, g);
    // Where the bull lives.
    box(2.4, 1.5, 2.6, P('#b8432f'), -2.6, 0.75, 5, g, 0.05);
    for (const s of [-1, 1]) box(2.6, 0.12, 1.7, P('#fff0d8'), -2.6, 1.85, 5 + s * 0.7, g, 0.03).rotation.x = s * 0.55;
    box(0.05, 1.05, 1.1, P('#2a1810'), -1.39, 0.52, 5, g, 0.01);
    for (const [x, z] of [[-1.4, 6.9], [-2, 7.3]] as const) rod(0.42, 0.42, 0.5, P('#f0c95a', 1), x, 0.4, z, g, 18).rotation.x = Math.PI / 2;
  }
}
