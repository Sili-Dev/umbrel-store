import * as THREE from 'three';
import { ball, box, dice, hoop, limb, melt, painted, put, rod, tube, turned, V } from '../kutter/parts.ts';
import { P, plate, raw } from './food.ts';
import type { MenuId } from './menu.ts';
import { DISHES, seatsOf, type Shift, type Station } from './sim.ts';

/** Height of everything one can put something on. */
export const TOP = 0.72;
/** Height of a table and of a chair. */
export const TABLE = 0.56;
export const CHAIR = 0.3;

interface Style { kitchen: [string, string]; dining: 'wood' | 'tiles' | 'planks'; dine: [string, string]; brick: [string, string]; cap: string; counter: string; top: string; cloth: string; chair: string; ground: string; sky: string; fog: string; sun: string; power: number; soft: number; shade: string }
export const STYLES: Record<MenuId, Style> = {
  doener: { kitchen: ['#f4efe2', '#9fd6d2'], dining: 'tiles', dine: ['#e9d3b0', '#d9b98c'], brick: ['#e0694a', '#c85339'], cap: '#7d2f2a', counter: '#2f8f8c', top: '#dff1ea', cloth: '#ffcf3f', chair: '#d8432f', ground: '#4a5268', sky: '#26304f', fog: '#26304f', sun: '#ffe2b8', power: 2.3, soft: 1.25, shade: '#5d6ea8' },
  pizza: { kitchen: ['#fff3d6', '#f2cf8e'], dining: 'planks', dine: ['#b8683f', '#a65932'], brick: ['#f0c27a', '#dfa85a'], cap: '#a8432f', counter: '#3f8a4e', top: '#fff6e4', cloth: '#ffffff', chair: '#3f8a4e', ground: '#d8a56a', sky: '#ffc58a', fog: '#ffd2a0', sun: '#ffd9a0', power: 2.8, soft: 1.15, shade: '#c98a6a' },
  steak: { kitchen: ['#e8dcc8', '#c9b598'], dining: 'wood', dine: ['#a9713f', '#935d31'], brick: ['#a5683a', '#8d552c'], cap: '#5a3218', counter: '#8a4b2c', top: '#e9c896', cloth: '#d8432f', chair: '#6b4022', ground: '#e8b878', sky: '#8fd6ee', fog: '#ffe6bd', sun: '#fff0cc', power: 2.9, soft: 1.2, shade: '#e0a870' },
};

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

export interface Live { s: Station; spit?: THREE.Object3D; stack?: THREE.Object3D[]; glow?: THREE.MeshStandardMaterial; flaps?: THREE.Object3D[] }
/** Where an item lies on a station. */
export const lies = (s: Station) => (s.kind === 'heat' ? { fry: TOP + 0.1, oven: TOP + 0.1, pot: TOP + 0.2, grill: TOP + 0.1 }[s.heat!] : s.kind === 'board' ? TOP + 0.05 : TOP + 0.01);

/** The whole place, melted into a few pieces, and the parts of it that move. */
export function room(t: Shift) {
  const st = STYLES[t.place.id];
  const { w, d, sign } = t.ground;
  const group = new THREE.Group();
  const still = new THREE.Group();
  const wall = bricks(st.brick);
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
          plate(g, 0, true);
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
        l.stack = Array.from({ length: DISHES }, (_, i) => {
          const g = new THREE.Group();
          plate(g);
          melt(g).position.set(x, TOP + i * 0.055, z);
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
      case 'sauce':
        counter(x, z);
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
        plate(g, 0, true);
        g.position.set(x, 1.28, z);
        g.rotation.z = 0.9;
        still.add(g);
        break;
      }
      case 'table': {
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
        if (t.place.id === 'pizza') for (let i = 0; i < 8; i++) box(0.09, 0.008, 0.09, P('#d8432f'), x + Math.cos(i * 0.785) * 0.36, TABLE + 0.008, z + Math.sin(i * 0.785) * (long ? 0.56 : 0.36), still, 0.002);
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

  surroundings(t, still, st);
  group.add(melt(still));
  return { group, live, lights: glows };
}

/** What lies around the house. */
function surroundings(t: Shift, g: THREE.Group, st: Style) {
  const { w, d } = t.ground;
  const rnd = dice(23);
  const land = put(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), P(st.ground, 1), w / 2, -0.04, d / 2, g);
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
