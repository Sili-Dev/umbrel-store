import * as THREE from 'three';
import { ball, box, dice, hoop, melt, paint, put, rod, turned, tube, V } from '../kutter/parts.ts';
import { FOOD, isSauce, type Part } from './menu.ts';
import { levelOf, state, type Item } from './sim.ts';

// Everything that is carried about, small enough for one hand and one square of a counter.

const pots = new Map<string, THREE.MeshStandardMaterial>();
/** The same colour is the same paint. */
export const P = (color: string, rough = 0.7) => {
  const k = `${color}${rough}`;
  let m = pots.get(k);
  if (!m) pots.set(k, (m = paint(color, { roughness: rough })));
  return m;
};
/** For the end of the game; the next one mixes anew. */
export function washBrushes() {
  for (const m of pots.values()) m.dispose();
  pots.clear();
}
type G = THREE.Object3D;
const { sin, cos, PI } = Math;
const around = (n: number, r: number, f: (x: number, z: number, i: number) => void) => {
  for (let i = 0; i < n; i++) f(cos((i / n) * PI * 2) * r, sin((i / n) * PI * 2) * r, i);
};
const disc = (r: number, h: number, m: THREE.Material, x: number, y: number, z: number, g: G) => rod(r, r, h, m, x, y, z, g, 20);

function pineapple(g: G) {
  ball(0.19, P('#f2b01e'), 0, 0.22, 0, g, 0.9, 1.2, 0.9);
  for (let r = 0; r < 4; r++) around(7, 0.17 - Math.abs(r - 1.4) * 0.025, (x, z) => ball(0.03, P('#c67a12'), x, 0.1 + r * 0.085, z, g));
  around(6, 0.05, (x, z, i) => {
    const l = put(new THREE.ConeGeometry(0.035, 0.24, 5), P('#3f8f3a'), x, 0.5, z, g);
    l.rotation.set(z * 7, 0, -x * 7);
    l.scale.y = 1 + (i % 2) * 0.25;
  });
}
function lettuce(g: G) {
  ball(0.2, P('#a8d95a'), 0, 0.2, 0, g);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    ball(0.14, P(i % 2 ? '#6fb53a' : '#8fce4a'), cos(a) * 0.13, 0.15 + (i % 3) * 0.05, sin(a) * 0.13, g, 1, 1.05, 0.5).rotation.y = -a + PI / 2;
  }
}
/** Raw things, as they come out of the crate. */
const RAW: Record<string, (g: G) => void> = {
  brot: (g) => {
    ball(0.27, P('#e0a050'), 0, 0.1, 0, g, 1, 0.42, 1);
    const rnd = dice(3);
    for (let i = 0; i < 14; i++) ball(0.012, P('#fff3cf'), (rnd() - 0.5) * 0.36, 0.2, (rnd() - 0.5) * 0.36, g);
  },
  salat: lettuce,
  zwiebel: (g) => {
    ball(0.17, P('#8a3fae', 0.4), 0, 0.17, 0, g, 1, 0.9, 1);
    put(new THREE.ConeGeometry(0.06, 0.16, 10), P('#d9b3ea'), 0, 0.36, 0, g);
  },
  tomate: (g) => {
    ball(0.18, P('#e8392a', 0.3), 0, 0.17, 0, g, 1, 0.88, 1);
    around(5, 0.05, (x, z) => (ball(0.05, P('#3f8f3a'), x, 0.325, z, g, 1.3, 0.25, 0.6).rotation.y = -Math.atan2(z, x)));
  },
  kartoffel: (g) => {
    ball(0.18, P('#c99a55', 0.9), -0.05, 0.14, 0, g, 1.25, 0.8, 0.9);
    ball(0.13, P('#b98a45', 0.9), 0.17, 0.1, 0.1, g, 1.2, 0.8, 0.9);
  },
  teig: (g) => ball(0.21, P('#f6e6c0', 0.9), 0, 0.15, 0, g, 1, 0.75, 1),
  kaese: (g) => {
    const w = put(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 24, 1, false, 0, 1.2), P('#ffc93a', 0.5), -0.14, 0.12, -0.12, g);
    w.scale.setScalar(1.15);
    for (const [x, y, z, r] of [[0.1, 0.18, 0.02, 0.04], [0, 0.26, 0.03, 0.035], [-0.02, 0.1, 0.1, 0.03]] as const) ball(r, P('#e3a21c'), x, y, z, g);
  },
  salami: (g) => {
    rod(0.11, 0.11, 0.44, P('#a8322c', 0.5), 0, 0.12, 0, g).rotation.z = PI / 2;
    for (const s of [-1, 1]) ball(0.11, P('#8a2620'), s * 0.22, 0.12, 0, g, 0.5, 1, 1);
  },
  pilze: (g) => {
    for (const [x, z, k] of [[-0.1, 0, 1], [0.12, 0.07, 0.8], [0.05, -0.13, 0.7]] as const) {
      rod(0.05 * k, 0.065 * k, 0.17 * k, P('#fff3e0'), x, 0.08 * k, z, g, 10);
      ball(0.13 * k, P('#8a5a3c'), x, 0.17 * k, z, g, 1, 0.68, 1);
    }
  },
  ananas: pineapple,
  nudeln: (g) => {
    const rnd = dice(9);
    for (let i = 0; i < 16; i++) rod(0.012, 0.012, 0.62, P('#f4cf6a'), (rnd() - 0.5) * 0.1, 0.07 + rnd() * 0.08, (rnd() - 0.5) * 0.1, g, 5).rotation.set(PI / 2, 0, (rnd() - 0.5) * 0.14);
    hoop(0.085, 0.022, P('#e8452f'), 0, 0.1, 0, g);
  },
  fleisch: (g) => steak(g, '#d8434a', '#fff0e6'),
  reis: (g) => {
    // A little sack, open at the top.
    ball(0.2, P('#e6d3a8', 0.95), 0, 0.15, 0, g, 1, 0.85, 1);
    ball(0.13, P('#ffffff', 0.9), 0, 0.29, 0, g, 1, 0.5, 1);
    hoop(0.135, 0.022, P('#d8432f'), 0, 0.27, 0, g).rotation.x = PI / 2;
  },
  lachs: (g) => {
    ball(0.2, P('#ff8a5c', 0.4), 0, 0.12, 0, g, 1.5, 0.55, 0.75);
    put(new THREE.ConeGeometry(0.15, 0.2, 4), P('#6f8fa8', 0.4), -0.34, 0.12, 0, g).rotation.set(0, 0, -PI / 2);
    ball(0.12, P('#6f8fa8', 0.4), 0.24, 0.13, 0, g, 1, 0.75, 0.9);
    for (const s of [-1, 1]) ball(0.03, P('#ffffff', 0.3), 0.29, 0.18, s * 0.08, g);
  },
  nori: (g) => {
    for (let i = 0; i < 4; i++) box(0.42, 0.018, 0.34, P(i % 2 ? '#1f4a3a' : '#17382d', 0.9), 0, 0.03 + i * 0.03, 0, g, 0.004).rotation.y = i * 0.16;
  },
  gurke: (g) => {
    rod(0.09, 0.09, 0.46, P('#3f8f3a', 0.5), 0, 0.11, 0, g).rotation.z = PI / 2;
    for (const s of [-1, 1]) ball(0.09, P('#2f7a30', 0.5), s * 0.23, 0.11, 0, g, 0.7, 1, 1);
  },
  avocado: (g) => {
    ball(0.19, P('#3a5a2a', 0.8), 0, 0.17, 0, g, 1, 1, 1);
    ball(0.12, P('#466a32', 0.8), 0.1, 0.27, 0, g, 1, 1, 1);
  },
  garnele: (g) => shrimp(g, '#ff9a8a', '#ffd0c4'),
  wurst: (g) => sausages(g, '#f0a08a'),
  spaetzle: (g) => {
    // Dough in a bowl, on its way to becoming small.
    turned([[0, 0.02], [0.14, 0.02], [0.24, 0.16], [0.25, 0.2], [0.22, 0.2], [0.13, 0.06]], P('#3f7fd0', 0.4), g);
    ball(0.2, P('#ffe08a', 0.7), 0, 0.17, 0, g, 1, 0.5, 1);
  },
  roesti: (g) => {
    ball(0.19, P('#c99a55', 0.9), -0.04, 0.14, 0, g, 1.25, 0.8, 0.9);
    ball(0.12, P('#f3e3a2', 0.7), 0.12, 0.19, 0.04, g, 0.8, 0.8, 0.8);
  },
  speck: (g) => {
    for (const [y, c] of [[0.06, '#a8322c'], [0.12, '#fff0e6'], [0.18, '#c8483e'], [0.23, '#fff0e6']] as const) box(0.46, 0.06, 0.28, P(c, 0.5), 0, y, 0, g, 0.015);
  },
  fondue: (g) => fondue(g, '#ffe9a8'),
  schmarrn: (g) => {
    for (const [x, z] of [[-0.12, 0], [0.12, 0.06], [0.02, -0.14]] as const) ball(0.11, P(x > 0.1 ? '#e8c39a' : '#fff3e0', 0.5), x, 0.12, z, g, 1, 1.25, 1);
  },
  keule: (g) => drumstick(g, '#f0a08a'),
  ruebe: (g) => {
    ball(0.18, P('#c04a8a', 0.6), 0, 0.17, 0, g, 1, 0.95, 1);
    ball(0.15, P('#fff0dc', 0.7), 0, 0.1, 0, g, 1, 0.8, 1);
    for (const a of [-0.5, 0, 0.5]) put(new THREE.ConeGeometry(0.035, 0.24, 6), P('#5fa04a'), a * 0.14, 0.42, 0, g).rotation.z = -a;
  },
  fladen: (g) => ball(0.21, P('#ead9b0', 0.9), 0, 0.15, 0, g, 1, 0.75, 1),
  holz: (g) => {
    for (const [x, y] of [[-0.11, 0.1], [0.11, 0.1], [0, 0.27]] as const) {
      rod(0.1, 0.1, 0.46, P('#8a5a34', 0.95), x, y, 0, g, 12).rotation.x = PI / 2;
      for (const s of [-1, 1]) rod(0.085, 0.085, 0.02, P('#ecc890', 0.9), x, y, s * 0.23, g, 12).rotation.x = PI / 2;
    }
  },
  shake: (g) => {
    // A bottle that the boss fills himself, and what goes with it.
    turned([[0, 0.01], [0.11, 0.01], [0.12, 0.26], [0.045, 0.36], [0.045, 0.5], [0, 0.5]], P('#35a37a', 0.25), g, 18).position.set(-0.1, 0, 0);
    box(0.02, 0.13, 0.16, P('#fff6e0'), 0.015, 0.16, 0, g, 0.01);
    rod(0.05, 0.05, 0.06, P('#d8432f'), -0.1, 0.52, 0, g, 12);
    const s = new THREE.Group();
    s.scale.setScalar(0.75);
    s.position.set(0.15, 0, 0.05);
    shaker(s);
    g.add(s);
  },
  eis: (g) => {
    box(0.36, 0.28, 0.3, P('#bfe9fa', 0.1), 0, 0.15, 0, g, 0.05).rotation.y = 0.3;
    box(0.2, 0.02, 0.14, P('#ffffff', 0.1), 0.02, 0.29, 0.02, g, 0.005).rotation.y = 0.3;
  },
  zitrone: (g) => {
    ball(0.16, P('#ffd91f', 0.45), 0, 0.16, 0, g, 1.25, 0.95, 0.95);
    ball(0.05, P('#f2c40e', 0.45), 0.2, 0.16, 0, g);
    ball(0.07, P('#4f9f3a'), -0.18, 0.24, 0, g, 1.4, 0.3, 0.8).rotation.z = 0.4;
  },
  beere: (g) => {
    for (const [x, y, z, k] of [[-0.12, 0.09, 0, 0], [0.05, 0.09, 0.12, 1], [0.08, 0.09, -0.1, 0], [0.2, 0.09, 0.04, 1], [0, 0.21, 0.02, 1], [0.11, 0.2, 0.03, 0]] as const) {
      ball(0.1, P(k ? '#d6205a' : '#7a2fa0', 0.4), x, y, z, g);
      if (k) ball(0.045, P('#4f9f3a'), x, y + 0.09, z, g, 1.4, 0.4, 1.4);
    }
  },
  kaffee: (g) => {
    ball(0.2, P('#a5764a', 0.95), 0, 0.16, 0, g, 1, 0.9, 0.85);
    hoop(0.12, 0.03, P('#8a5e38', 0.95), 0, 0.31, 0, g).rotation.x = PI / 2;
    crumbs(g, 9, 0.1, 0.31, 3, (x, y, z) => ball(0.035, P('#3a2014', 0.5), x, y, z, g, 1.3, 0.8, 0.9));
  },
  sahne: (g) => {
    rod(0.12, 0.12, 0.36, P('#4f97ff', 0.3), 0, 0.19, 0, g, 18);
    rod(0.122, 0.122, 0.1, P('#ffffff', 0.3), 0, 0.2, 0, g, 18);
    ball(0.12, P('#ffffff', 0.3), 0, 0.37, 0, g, 1, 0.5, 1);
    put(new THREE.ConeGeometry(0.045, 0.14, 10), P('#ffffff', 0.4), 0, 0.48, 0, g);
  },
  hack: (g) => {
    ball(0.2, P('#e0606a', 0.6), 0, 0.14, 0, g, 1.1, 0.7, 1);
    crumbs(g, 10, 0.16, 0.2, 5, (x, y, z) => ball(0.045, P('#f2a0a4', 0.6), x, y, z, g));
  },
};
const berry = (g: G, x: number, y: number, z: number, c: string) => ball(0.075, P(c, 0.4), x, y, z, g);
/** A sheet of glass has no colour of its own, but from the sofa it needs one. */
const pane = () => {
  let m = pots.get('glass');
  if (!m) pots.set('glass', (m = new THREE.MeshStandardMaterial({ color: '#d8f4ff', roughness: 0.08, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })));
  return m;
};
/** A glass with whatever is in it; it stands on 0. */
export function glass(g: G, on: readonly Part[] = [], y = 0, dirty = false) {
  const o = new THREE.Group();
  o.position.y = y;
  g.add(o);
  const has = (p: Part) => on.includes(p);
  turned([[0, 0.03], [0.13, 0.03], [0.2, 0.46]], pane(), o, 22);
  rod(0.14, 0.15, 0.03, P('#eefaff', 0.2), 0, 0.015, 0, o, 20);
  hoop(0.2, 0.012, P('#ffffff', 0.2), 0, 0.46, 0, o).rotation.x = PI / 2;
  if (dirty) {
    rod(0.13, 0.125, 0.04, P('#d98a3c', 0.3), 0, 0.055, 0, o, 18);
    rod(0.012, 0.012, 0.5, P('#ff5a47'), 0.05, 0.3, 0, o, 6).rotation.z = -0.35;
    ball(0.04, P('#e0322a', 0.4), 0.17, 0.4, 0.08, o, 0.5, 1, 1);
  }
  if (!on.length) return o;
  const wet = has('beere') ? '#ff6fb0' : has('kaffee') ? '#6b3c20' : has('shake') ? '#ffb02e' : has('bier') ? '#f2a31c' : has('ananas') ? '#ffe25a' : has('zitrone') ? '#f6f08a' : has('eis') ? '#cfeefa' : '#fff6ec';
  const full = on.length > 1 || has('bier') || has('shake') || has('kaffee');
  const top = full ? 0.38 : 0.2;
  rod(0.125 + top * 0.14, 0.125, top - 0.03, P(wet, 0.25), 0, 0.03 + (top - 0.03) / 2, 0, o, 22);
  if (has('bier')) crumbs(o, 14, 0.13, top + 0.01, 7, (x, h, z) => ball(0.05, P('#fff8e6', 0.8), x, h, z, o, 1, 0.8, 1));
  if (has('eis')) for (const [x, z, a] of [[-0.06, 0.05, 0.4], [0.07, -0.03, 1.1], [0, 0.1, 2]] as const) box(0.11, 0.11, 0.11, P('#ffffff', 0.1), x, top + 0.03, z, o, 0.02).rotation.set(a, a * 1.7, 0.3);
  if (has('sahne')) for (const [r, h] of [[0.16, 0.02], [0.12, 0.09], [0.07, 0.15]] as const) ball(r, P('#ffffff', 0.7), 0, top + h, 0, o, 1, 0.5, 1);
  if (has('beere')) for (const [x, z] of [[-0.09, 0.09], [0.02, 0.14]] as const) berry(o, x, top + 0.09, z, '#d6205a');
  // On the rim, where one sees it.
  if (has('zitrone')) {
    rod(0.12, 0.12, 0.03, P('#ffd91f', 0.4), 0.19, 0.5, 0.02, o, 20).rotation.set(PI / 2, 0, 0.3);
    rod(0.095, 0.095, 0.034, P('#fff7a8', 0.4), 0.19, 0.5, 0.02, o, 20).rotation.set(PI / 2, 0, 0.3);
  }
  if (has('ananas')) {
    const w = put(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12, 1, false, 0, 1.1), P('#ffd21f', 0.5), -0.24, 0.42, 0, o);
    w.rotation.set(PI / 2, 0, 0.5);
    for (const k of [-1, 0, 1]) put(new THREE.ConeGeometry(0.025, 0.17, 5), P('#3f8f3a'), -0.2 + k * 0.035, 0.66, 0, o).rotation.z = -k * 0.4;
  }
  if (has('schirm')) {
    rod(0.01, 0.01, 0.42, P('#c98a4e'), -0.03, 0.6, -0.08, o, 5).rotation.z = 0.25;
    const u = put(new THREE.ConeGeometry(0.2, 0.11, 10), P('#ff3f8a', 0.6), -0.08, 0.8, -0.08, o);
    u.rotation.z = 0.25;
    ball(0.02, P('#ffd23c'), -0.1, 0.87, -0.08, o);
  } else if (full && !has('kaffee')) rod(0.014, 0.014, 0.5, P('#35c0b0'), 0.02, 0.42, -0.08, o, 6).rotation.z = -0.3;
  return o;
}
function shaker(g: G) {
  turned([[0, 0.01], [0.13, 0.01], [0.17, 0.3], [0.16, 0.32], [0.09, 0.44], [0.09, 0.5], [0, 0.52]], P('#c3ced6', 0.2), g, 22);
  hoop(0.165, 0.014, P('#ffd23c', 0.3), 0, 0.31, 0, g).rotation.x = PI / 2;
}
function drumstick(g: G, skin: string) {
  ball(0.2, P(skin, 0.45), -0.08, 0.17, 0, g, 1.2, 0.85, 0.9);
  ball(0.12, P(skin, 0.45), 0.1, 0.16, 0, g, 1.3, 0.8, 0.8);
  rod(0.04, 0.04, 0.24, P('#fff6e4', 0.6), 0.28, 0.16, 0, g, 10).rotation.z = PI / 2;
  for (const s of [-1, 1]) ball(0.055, P('#fff6e4', 0.6), 0.4, 0.16, s * 0.04, g);
}
function fondue(g: G, cheese: string) {
  turned([[0, 0.02], [0.17, 0.02], [0.23, 0.1], [0.22, 0.2], [0.19, 0.2], [0.18, 0.1]], P('#d8432f', 0.35), g);
  rod(0.19, 0.19, 0.03, P(cheese, 0.25), 0, 0.17, 0, g, 22);
  rod(0.025, 0.025, 0.24, P('#7a4a2a'), 0.31, 0.16, 0, g, 8).rotation.z = PI / 2 + 0.2;
}
function shrimp(g: G, shell: string, light: string) {
  for (const [x, z, k] of [[-0.09, -0.07, 1], [0.1, 0.09, 0.9]] as const) {
    for (let i = 0; i < 6; i++) {
      const a = i * 0.62;
      ball((0.075 - i * 0.007) * k, P(i % 2 ? light : shell, 0.5), x + cos(a) * 0.13 * k, 0.07, z + sin(a) * 0.13 * k, g);
    }
    const tail = put(new THREE.ConeGeometry(0.06 * k, 0.12 * k, 3), P('#e8392a', 0.5), x + cos(3.6) * 0.14 * k, 0.07, z + sin(3.6) * 0.14 * k, g);
    tail.rotation.set(PI / 2, 0, 0.4);
  }
}
function sausages(g: G, skin: string) {
  for (const s of [-1, 1]) {
    tube([V(-0.24, 0.1, s * 0.08), V(-0.1, 0.09, s * 0.12), V(0.1, 0.09, s * 0.12), V(0.24, 0.1, s * 0.08)], 0.075, P(skin, 0.4), g);
    for (const e of [-1, 1]) ball(0.073, P(skin, 0.4), e * 0.24, 0.1, s * 0.08, g);
  }
}
function steak(g: G, meat: string, fat: string) {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.02);
  s.bezierCurveTo(-0.26, 0.22, 0.05, 0.24, 0.2, 0.14);
  s.bezierCurveTo(0.32, 0.04, 0.2, -0.14, 0.06, -0.1);
  s.bezierCurveTo(-0.04, -0.07, -0.18, -0.16, -0.22, 0.02);
  const cut = (k: number, h: number, m: THREE.Material, y: number) => {
    const o = put(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }), m, 0, y, 0, g);
    o.rotation.x = -PI / 2;
    o.scale.set(k, k, 1);
  };
  cut(1.12, 0.07, P(fat), 0.03);
  cut(0.98, 0.09, P(meat, 0.45), 0.035);
  hoop(0.045, 0.02, P('#fff3e0'), 0.09, 0.145, 0, g).rotation.x = PI / 2;
}
const crumbs = (g: G, n: number, r: number, y: number, seed: number, f: (x: number, y: number, z: number, i: number) => THREE.Object3D) => {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) {
    const [a, d] = [rnd() * 7, Math.sqrt(rnd()) * r];
    f(cos(a) * d, y + (1 - d / r) * 0.1 * rnd(), sin(a) * d, i).rotation.set(rnd() * 0.5, rnd() * 6, rnd() * 0.5);
  }
};
/** Cut and cooked things in a small heap; the same on a board and on a plate. */
const HEAP: Record<Part, (g: G) => void> = {
  brot: (g) => {
    ball(0.25, P('#e0a050'), -0.03, 0.05, 0, g, 1, 0.24, 1);
    ball(0.25, P('#eab96c'), -0.09, 0.2, 0, g, 0.95, 0.24, 1).rotation.z = 0.55;
  },
  salat: (g) => crumbs(g, 13, 0.17, 0.04, 5, (x, y, z, i) => ball(0.085, P(['#6fb53a', '#8fce4a', '#a8d95a'][i % 3]!), x, y, z, g, 1.2, 0.35, 0.9)),
  zwiebel: (g) => crumbs(g, 9, 0.16, 0.05, 8, (x, y, z, i) => hoop(0.05 + (i % 3) * 0.012, 0.013, P(i % 2 ? '#9a4fc0' : '#f0dcfa'), x, y, z, g)),
  tomate: (g) => around(5, 0.11, (x, z, i) => {
    disc(0.085, 0.03, P('#e8392a', 0.35), x, 0.04 + i * 0.006, z, g);
    disc(0.055, 0.034, P('#ff8a6a', 0.35), x, 0.042 + i * 0.006, z, g);
  }),
  teig: (g) => {
    disc(0.36, 0.05, P('#eebf78', 0.9), 0, 0.04, 0, g);
    hoop(0.34, 0.045, P('#d99a4c', 0.9), 0, 0.06, 0, g).rotation.x = PI / 2;
    disc(0.3, 0.02, P('#e0532f'), 0, 0.07, 0, g);
  },
  kaese: (g) => crumbs(g, 22, 0.16, 0.03, 13, (x, y, z) => box(0.13, 0.022, 0.024, P('#ffd45a'), x, y, z, g, 0.008)),
  salami: (g) => around(5, 0.12, (x, z, i) => {
    disc(0.08, 0.025, P('#c23a34'), x, 0.035 + i * 0.006, z, g);
    for (const a of [0, 2, 4]) disc(0.014, 0.03, P('#ffd9cc'), x + cos(a) * 0.04, 0.036 + i * 0.006, z + sin(a) * 0.04, g);
  }),
  pilze: (g) => crumbs(g, 8, 0.15, 0.04, 21, (x, y, z) => ball(0.07, P('#d8b592'), x, y, z, g, 1.2, 0.3, 0.8)),
  ananas: (g) => crumbs(g, 9, 0.16, 0.05, 2, (x, y, z) => box(0.1, 0.07, 0.07, P('#ffd21f'), x, y, z, g, 0.015)),
  nudeln: (g) => {
    const rnd = dice(17);
    for (let i = 0; i < 6; i++) {
      const o = hoop(0.09 + rnd() * 0.08, 0.022, P(i % 2 ? '#f4cf6a' : '#ffe092'), (rnd() - 0.5) * 0.08, 0.05 + i * 0.024, (rnd() - 0.5) * 0.08, g);
      o.rotation.set(PI / 2 + (rnd() - 0.5) * 0.6, 0, 0);
    }
  },
  doener: (g) => crumbs(g, 15, 0.15, 0.04, 4, (x, y, z, i) => box(0.14, 0.022, 0.07, P(i % 2 ? '#a5622e' : '#c98245'), x, y, z, g, 0.01)),
  pommes: (g) => crumbs(g, 17, 0.14, 0.06, 6, (x, y, z) => box(0.2, 0.034, 0.034, P('#ffcf3f'), x, y, z, g, 0.006)),
  scharf: (g) => {
    tube([V(-0.16, 0.12, 0.08), V(-0.05, 0.16, -0.08), V(0.03, 0.17, 0.08), V(0.12, 0.14, -0.06), V(0.18, 0.1, 0.05)], 0.02, P('#d3140c', 0.25), g);
  },
  // Everything else lies on it.
  reis: (g) => crumbs(g, 26, 0.17, 0.05, 31, (x, y, z) => ball(0.05, P('#ffffff', 0.9), x, y, z, g, 1.3, 0.75, 0.8)),
  lachs: (g) => {
    for (const [i, s] of [-1, 0, 1].entries()) {
      box(0.32, 0.05, 0.1, P('#ff8a5c', 0.35), 0, 0.07 + i * 0.012, s * 0.11, g, 0.02).rotation.y = 0.12;
      for (const x of [-0.09, 0, 0.09]) box(0.016, 0.054, 0.1, P('#ffd9c4', 0.5), x, 0.071 + i * 0.012, s * 0.11, g, 0.004).rotation.y = 0.5;
    }
  },
  nori: (g) => {
    for (const s of [-1, 1]) box(0.36, 0.02, 0.13, P('#17382d', 0.9), 0, 0.06 + s * 0.008, s * 0.08, g, 0.004).rotation.y = s * 0.2;
  },
  gurke: (g) => around(6, 0.12, (x, z, i) => {
    disc(0.075, 0.028, P('#2f7a30', 0.5), x, 0.04 + i * 0.006, z, g);
    disc(0.06, 0.032, P('#c9ef9a', 0.5), x, 0.041 + i * 0.006, z, g);
  }),
  avocado: (g) => around(5, 0.09, (x, z, i) => {
    const o = ball(0.12, P('#4f7a34', 0.7), x, 0.05 + i * 0.012, z, g, 1.1, 0.28, 0.5);
    const n = ball(0.105, P('#e2ef8a', 0.6), x, 0.063 + i * 0.012, z, g, 1.1, 0.28, 0.45);
    o.rotation.y = n.rotation.y = i * 1.2;
  }),
  garnele: (g) => shrimp(g, '#e8a23c', '#ffd98a'),
  wurst: (g) => sausages(g, '#a8452a'),
  hack: (g) => {
    disc(0.23, 0.08, P('#6b3a22', 0.7), 0, 0.07, 0, g);
    for (const z of [-0.09, 0, 0.09]) box(0.36, 0.012, 0.02, P('#3a2014'), 0, 0.113, z, g, 0.003);
  },
  spaetzle: (g) => crumbs(g, 22, 0.16, 0.04, 19, (x, y, z, i) => ball(0.045, P(i % 2 ? '#ffd76a' : '#ffe9a0', 0.6), x, y, z, g, 1.7, 0.7, 0.8)),
  roesti: (g) => {
    disc(0.25, 0.06, P('#d9942e', 0.8), 0, 0.05, 0, g);
    crumbs(g, 20, 0.22, 0.08, 11, (x, _, z, i) => box(0.15, 0.022, 0.026, P(i % 3 ? '#f0b84a' : '#a8641e', 0.8), x, 0.088, z, g, 0.005));
  },
  speck: (g) => crumbs(g, 9, 0.15, 0.05, 23, (x, y, z, i) => box(0.17, 0.024, 0.055, P(i % 3 ? '#b03a30' : '#ffe3d4', 0.5), x, y, z, g, 0.008)),
  fondue: (g) => fondue(g, '#ffc93a'),
  schmarrn: (g) => crumbs(g, 11, 0.17, 0.05, 29, (x, y, z, i) => box(0.13, 0.055, 0.11, P(i % 3 ? '#f4c25a' : '#c9822e', 0.8), x, y, z, g, 0.02)),
  puder: (g) => crumbs(g, 22, 0.27, 0.13, 37, (x, y, z) => ball(0.022, P('#ffffff', 0.9), x, y, z, g)),
  keule: (g) => drumstick(g, '#a5582a'),
  ruebe: (g) => crumbs(g, 12, 0.16, 0.05, 41, (x, y, z, i) => box(0.09, 0.08, 0.09, P(['#ff9a3c', '#c04a8a', '#fff0dc'][i % 3]!, 0.6), x, y, z, g, 0.02)),
  fladen: (g) => {
    disc(0.28, 0.045, P('#e8b868', 0.9), 0, 0.035, 0, g);
    crumbs(g, 9, 0.22, 0.06, 43, (x, _, z) => ball(0.035, P('#9a5a22', 0.9), x, 0.056, z, g, 1.2, 0.2, 1));
  },
  wasabi: (g) => {
    ball(0.075, P('#9ad64a', 0.6), 0.2, 0.09, 0.14, g, 1, 0.9, 1);
    ball(0.045, P('#b5e86a', 0.6), 0.2, 0.15, 0.14, g);
  },
  curry: (g) => {
    ball(0.21, P('#c8381a', 0.25), 0, 0.1, 0, g, 1.1, 0.3, 0.8);
    crumbs(g, 8, 0.16, 0.14, 7, (x, y, z) => ball(0.016, P('#ffc93a'), x, y, z, g));
  },
  shake: shaker,
  eis: (g) => crumbs(g, 10, 0.16, 0.06, 47, (x, y, z) => box(0.11, 0.1, 0.11, P('#d6f3ff', 0.1), x, y, z, g, 0.02)),
  zitrone: (g) => around(5, 0.12, (x, z, i) => {
    disc(0.09, 0.03, P('#ffd91f', 0.4), x, 0.04 + i * 0.006, z, g);
    disc(0.072, 0.034, P('#fff7a8', 0.4), x, 0.041 + i * 0.006, z, g);
  }),
  beere: (g) => {
    disc(0.22, 0.03, P('#ff4f94', 0.3), 0, 0.03, 0, g);
    crumbs(g, 9, 0.16, 0.05, 53, (x, y, z, i) => ball(0.055, P(i % 2 ? '#d6205a' : '#7a2fa0', 0.4), x, y, z, g, 1.2, 0.6, 1));
  },
  kaffee: (g) => {
    turned([[0, 0.02], [0.24, 0.03], [0.25, 0.05], [0, 0.05]], P('#ffffff', 0.3), g);
    turned([[0, 0.05], [0.1, 0.05], [0.16, 0.2], [0.17, 0.27], [0.15, 0.27], [0.12, 0.12]], P('#ffffff', 0.3), g);
    disc(0.145, 0.02, P('#5a3018', 0.3), 0, 0.24, 0, g);
    hoop(0.06, 0.02, P('#ffffff', 0.3), 0.21, 0.17, 0, g);
  },
  sahne: (g) => crumbs(g, 8, 0.12, 0.07, 9, (x, y, z) => ball(0.08, P('#ffffff', 0.7), x, y, z, g)),
  bier: (g) => disc(0.2, 0.03, P('#f2a31c', 0.2), 0, 0.03, 0, g),
  schirm: (g) => put(new THREE.ConeGeometry(0.2, 0.11, 10), P('#ff3f8a', 0.6), 0, 0.1, 0, g),
  'steak-rare': (g) => steak(g, '#9c3b38', '#c98a5a'),
  'steak-medium': (g) => steak(g, '#7f4526', '#b8763f'),
  'steak-well': (g) => steak(g, '#4f3020', '#7d5230'),
};
/** On a pizza: flat, and all over it. */
function topping(p: Part, g: G, seed: number) {
  const rnd = dice(seed);
  for (let i = 0; i < 7; i++) {
    const [a, d] = [(i / 7) * PI * 2 + seed, i ? 0.13 + rnd() * 0.12 : 0.02];
    const [x, z, y] = [cos(a) * d, sin(a) * d, 0.095];
    if (p === 'kaese') for (let k = 0; k < 2; k++) ball(0.075, P('#ffd45a'), x + rnd() * 0.05, 0.075, z + rnd() * 0.05, g, 1.2, 0.22, 1);
    else if (p === 'tomate') disc(0.055, 0.02, P('#e8392a', 0.35), x, y, z, g);
    else if (p === 'salami') disc(0.062, 0.02, P('#b5302a'), x, y, z, g);
    else if (p === 'pilze') ball(0.055, P('#e6cdb0'), x, y, z, g, 1.2, 0.3, 0.8);
    else if (p === 'ananas') box(0.075, 0.04, 0.055, P('#ffe01f'), x, y + 0.01, z, g, 0.01).rotation.y = rnd() * 6;
  }
}
function pie(g: G, on: readonly Part[], dough: 'raw' | 'done' | 'black') {
  const [base, rim, top] = { raw: ['#f6e6c0', '#f0dcae', '#d8593a'], done: ['#eebf78', '#d99a4c', '#d8482a'], black: ['#2a2320', '#1d1816', '#241c19'] }[dough] as [string, string, string];
  disc(0.36, 0.05, P(base, 0.9), 0, 0.04, 0, g);
  hoop(0.34, 0.045, P(rim, 0.9), 0, 0.055, 0, g).rotation.x = PI / 2;
  disc(0.31, 0.02, P(top), 0, 0.065, 0, g);
  if (dough !== 'black') on.forEach((p, i) => topping(p, g, i + 1));
}
/** Enamel: light, with a blue rim, because counters, table cloths and rice are all nearly white. */
export const GLAZE = { rim: '#2f5f9e', body: '#fffaf0', well: '#9dbcd2' };
export function plate(g: G, y = 0, dirty = false) {
  const o = new THREE.Group();
  o.position.y = y;
  g.add(o);
  turned([[0, 0.02], [0.24, 0.02], [0.4, 0.07], [0.41, 0.09], [0.24, 0.045], [0, 0.045]], P(GLAZE.body, 0.3), o);
  hoop(0.395, 0.026, P(GLAZE.rim, 0.35), 0, 0.08, 0, o).rotation.x = PI / 2;
  disc(0.255, 0.012, P(GLAZE.well, 0.35), 0, 0.046, 0, o);
  if (dirty) {
    ball(0.09, P('#b5562a'), 0.06, 0.05, 0.04, o, 1.4, 0.2, 0.9);
    ball(0.05, P('#7fae3a'), -0.1, 0.05, -0.06, o, 1.2, 0.3, 1);
  }
  return o;
}
/** What the models depend on: another look needs another model. */
export function look(i: Item) {
  if (i.k === 'dreck') return `dreck${i.n}${i.glass}`;
  if (i.k === 'teller') return `teller${i.on}${i.glass}`;
  return `${i.k}/${state(i)}/${i.cut}/${i.on}/${i.k === 'fleisch' ? levelOf(i.heat) : ''}`;
}
export function itemModel(i: Item): THREE.Group {
  const g = new THREE.Group();
  if (i.glass && i.k === 'dreck') {
    disc(0.36, 0.04, P('#7a4a2a', 0.6), 0, 0.02, 0, g);
    for (let n = 0; n < i.n; n++) glass(g, [], 0.03, true).position.set(i.n > 1 ? cos(n * 1.571 + 0.78) * 0.19 : 0, 0.03, i.n > 1 ? sin(n * 1.571 + 0.78) * 0.19 : 0);
  } else if (i.glass) glass(g, i.on);
  else if (i.k === 'dreck') for (let n = 0; n < i.n; n++) plate(g, n * 0.075, true);
  else if (i.k === 'teller') {
    const o = plate(g);
    const rest = i.on.filter((p) => p !== 'teig');
    if (i.on.includes('teig')) pie(o, rest, 'done');
    else {
      const wide = rest.filter((p) => !isSauce(p));
      wide.forEach((p, k) => {
        const s = new THREE.Group();
        const n = wide.length;
        const a = (k / n) * PI * 2 + 0.6;
        s.position.set(n > 1 ? cos(a) * 0.15 : 0, 0.03 + k * 0.012, n > 1 ? sin(a) * 0.13 : 0);
        s.scale.setScalar(n > 2 ? 0.82 : n > 1 ? 0.9 : 1.1);
        HEAP[p](s);
        o.add(s);
      });
      for (const p of rest) if (isSauce(p)) HEAP[p](o);
    }
  } else {
    const s = state(i);
    if (i.k === 'teig' && i.cut) pie(g, i.on, s === 'black' ? 'black' : s === 'done' ? 'done' : 'raw');
    else if (s === 'black') crumbs(g, 10, 0.16, 0.05, 3, (x, y, z) => ball(0.09, P('#1f1a18', 1), x, y, z, g, 1, 0.7, 1));
    else if (i.k === 'fleisch') {
      const l = levelOf(i.heat);
      if (l) HEAP[`steak-${l}`](g);
      else RAW.fleisch!(g);
      if (i.cut && !l) g.scale.set(1.15, 0.7, 1.15);
    } else if (i.k === 'kartoffel') {
      if (s === 'raw') RAW.kartoffel!(g);
      else if (s === 'done') HEAP.pommes(g);
      else crumbs(g, 15, 0.14, 0.06, 6, (x, y, z) => box(0.2, 0.04, 0.04, P('#f3e3a2'), x, y, z, g, 0.006));
    } else if (FOOD[i.k].heat) {
      (s === 'done' ? HEAP[i.k as Part] : RAW[i.k]!)(g);
      if (i.cut && s !== 'done') g.scale.set(1.15, 0.6, 1.15);
    } else if (!FOOD[i.k].cut) (RAW[i.k] ?? HEAP[i.k as Part])(g);
    else (i.cut ? HEAP[i.k as Part] : RAW[i.k]!)(g);
  }
  return melt(g);
}
/** What a crate is filled with. */
export function raw(food: string, g: G) {
  for (const [x, z, k] of food === 'fleisch' || food === 'nudeln' ? [[0, -0.16, 0.8], [0, 0.14, 0.8]] as const : [[-0.18, -0.15, 0.8], [0.18, -0.13, 0.75], [0, 0.17, 0.85]] as const) {
    const s = new THREE.Group();
    s.position.set(x, 0, z);
    s.scale.setScalar(k);
    s.rotation.y = x * 5 + z * 3;
    RAW[food]!(s);
    g.add(s);
  }
}
