import * as THREE from 'three';
import { deck, HULL, halfWidth, rim } from './land.ts';
import { ball, box, dice, hoop, limb, melt, paint, painted, put, rod, shape, tube, turned, V, type Paints } from './parts.ts';
import { AXLES, TRACK, WHEEL } from './sim.ts';

const { PI, sin, cos, abs, sign } = Math;
const keel = (u: number) => 0.95 * u ** 6 + 0.12 * (1 - u) ** 4;
/** A point on the hull: `u` along it, `a` from one side round the keel to the other. */
function hull(u: number, a: number) {
  const c = abs(cos(a)) ** 0.62;
  const s = sign(sin(a)) * abs(sin(a)) ** 0.72;
  return V(HULL.back + 5 * u + 0.55 * u ** 4 * (1 - c), rim(u) + (keel(u) - rim(u)) * c, halfWidth(u) * s);
}
function coat() {
  const rnd = dice(7);
  return painted(1024, 512, (g) => {
    const [w, h] = [1024, 512];
    g.fillStyle = '#105f6b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8452f';
    g.fillRect(0, 0, w, h * 0.17);
    g.fillRect(0, h * 0.83, w, h * 0.17);
    g.fillStyle = '#fff3da';
    for (const y of [0.17, 0.825]) g.fillRect(0, h * y - 4, w, 10);
    g.strokeStyle = '#0b2a33';
    g.globalAlpha = 0.32;
    g.lineWidth = 2.5;
    for (let i = 1; i < 14; i++) {
      g.beginPath();
      g.moveTo(0, (h * i) / 14);
      g.lineTo(w, (h * i) / 14);
      for (let j = 0; j < 4; j++) {
        const x = rnd() * w;
        g.moveTo(x, (h * i) / 14);
        g.lineTo(x, (h * (i + 1)) / 14);
      }
      g.stroke();
    }
    // Where the paint is gone.
    g.globalAlpha = 1;
    for (let i = 0; i < 46; i++) {
      const [x, y, r] = [rnd() * w, (rnd() < 0.5 ? rnd() * 0.17 : 0.83 + rnd() * 0.17) * h, 3 + rnd() * 9];
      g.fillStyle = rnd() < 0.7 ? '#d9a066' : '#fff3da';
      g.beginPath();
      for (let j = 0; j < 8; j++) {
        const q = r * (0.5 + rnd() * 0.7);
        g.lineTo(x + cos((j * PI) / 4) * q * 1.9, y + sin((j * PI) / 4) * q * 0.6);
      }
      g.fill();
    }
  });
}

export type CutterModel = ReturnType<typeof cutter>;
export function cutter(M: Paints) {
  const group = new THREE.Group();
  group.rotation.order = 'YZX';
  const [n, m] = [48, 32];
  {
    const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const p = hull(i / n, -PI / 2 + (PI * j) / m);
      pos.push(p.x, p.y, p.z);
      uv.push(i / n, j / m);
      if (i && j) {
        const a = i * (m + 1) + j;
        const b = a - m - 1;
        index.push(b - 1, b, a - 1, b, a, a - 1);
      }
    }
    put(shape(pos, uv, index), paint('#fff', { map: coat(), roughness: 0.55, side: THREE.DoubleSide }), 0, 0, 0, group);
    const back = [HULL.back, 0.8, 0];
    const fan: number[] = [];
    for (let j = 0; j <= m; j++) {
      const p = hull(0, -PI / 2 + (PI * j) / m);
      back.push(p.x, p.y, p.z);
      if (j) fan.push(0, j, j + 1);
    }
    put(shape(back, back.slice(0, (back.length / 3) * 2), fan), paint('#e8452f', { side: THREE.DoubleSide }), 0, 0, 0, group);
    const [dp, du, di]: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i <= 30; i++) {
      const u = (i / 30) * 0.97;
      for (const k of [-1, 1]) {
        dp.push(HULL.back + 0.02 + 5 * u, deck(HULL.back + 5 * u), k * halfWidth(u) * 0.97);
        du.push(u * 3, k * 0.6);
      }
      if (i) di.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    put(shape(dp, du, di), paint('#fff', { map: M.wood.map!, side: THREE.DoubleSide }), 0, 0, 0, group);
    const rail: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) rail.push(hull(i / 16, PI / 2));
    for (let i = 15; i >= 0; i--) rail.push(hull(i / 16, -PI / 2));
    tube(rail, 0.085, M.wood, group, true, 120);
  }
  for (const z of [-1, 1]) {
    ball(0.2, M.white, -1.2, 1.06, z * 1.17, group, 1, 1, 0.7);
    hoop(0.2, 0.05, M.rope, -1.2, 1.06, z * 1.22, group);
  }
  // Wheelhouse
  const cab = new THREE.Group();
  cab.position.set(-1.25, 1.08, 0);
  group.add(cab);
  for (const z of [-1, 1]) {
    box(1.35, 0.62, 0.09, M.white, 0, 0.31, z * 0.72, cab);
    box(1.4, 0.07, 0.14, M.teal, 0, 0.64, z * 0.72, cab);
    for (const x of [-0.63, 0.63]) box(0.12, 1.66, 0.12, M.white, x, 0.83, z * 0.71, cab);
    for (let i = 0; i < 8; i++) put(new THREE.TorusGeometry(0.2, 0.065, 8, 6, PI / 4 + 0.01), i % 2 ? M.white : M.red, 0, 0.32, z * 0.8, cab).rotation.z = (i * PI) / 4;
  }
  for (const x of [-0.65, 0.65]) box(0.09, 0.62, 1.5, M.white, x, 0.31, 0, cab);
  box(1.85, 0.17, 1.95, M.teal, 0.03, 1.74, 0, cab, 0.08).rotation.z = -0.05;
  box(1.5, 0.12, 1.55, M.teal, 0.03, 1.85, 0, cab, 0.06).rotation.z = -0.05;
  rod(0.1, 0.1, 0.6, M.iron, -0.5, 2.14, 0.45, cab);
  rod(0.16, 0.16, 0.09, M.iron, -0.5, 2.44, 0.45, cab);
  ball(0.12, M.yellow, 0.6, 2, -0.4, cab, 1.5, 1, 1);
  const helm = limb(group, -0.77, 1.8, 0);
  helm.rotation.y = PI / 2;
  hoop(0.2, 0.03, M.dark, 0, 0, 0, helm);
  for (let i = 0; i < 4; i++) rod(0.018, 0.018, 0.56, M.dark, 0, 0, 0, helm, 6).rotation.z = (i * PI) / 4;
  // Mast and flag
  rod(0.06, 0.09, 3.3, M.dark, 0.3, 2.7, -0.55, group);
  rod(0.045, 0.045, 1.5, M.dark, 0.78, 2.9, -0.55, group).rotation.z = -0.95;
  ball(0.1, M.yellow, 0.3, 4.38, -0.55, group);
  for (const e of [V(2.75, 2, 0), V(-2.3, 1.5, 0.7), V(-2.3, 1.5, -0.7)]) {
    const s = V(0.3, 4.2, -0.55);
    tube([s, s.clone().lerp(e, 0.5).add(V(0, -0.06, 0)), e], 0.015, M.rope, group, false, 10);
  }
  const cloth = new THREE.PlaneGeometry(0.95, 0.55, 12, 3);
  cloth.translate(0.475, 0, 0);
  const pole = limb(group, 0.34, 4.05, -0.55);
  put(cloth, paint('#ffc22e', { side: THREE.DoubleSide }), 0, 0, 0, pole);
  // Winch
  const winch = limb(group, HULL.winch, 1.62, 0);
  for (const z of [-0.32, 0.32]) {
    box(0.4, 0.5, 0.07, M.iron, 0, -0.08, z, winch);
    rod(0.27, 0.27, 0.05, M.red, 0, 0, z * 0.8, winch).rotation.x = PI / 2;
  }
  const drum = limb(winch);
  rod(0.15, 0.15, 0.5, M.rope, 0, 0, 0, drum).rotation.x = PI / 2;
  for (let i = 0; i < 6; i++) hoop(0.16, 0.032, M.rope, 0, 0, -0.17 + i * 0.068, drum);
  for (const z of [-1, 1]) {
    box(0.05, 0.4, 0.05, M.iron, 0, z * 0.16, z * 0.45, drum);
    rod(0.045, 0.045, 0.22, M.wood, 0, z * 0.34, z * 0.55, drum).rotation.x = PI / 2;
  }
  rod(0.03, 0.03, 0.9, M.iron, 0, 0, 0, drum).rotation.x = PI / 2;
  box(0.4, 0.34, 0.4, M.wood, -0.1, 1.24, 0.72, group, 0.04).rotation.y = 0.2;
  // Wheels on springs
  const coil = Array.from({ length: 51 }, (_, i) => V(0.13 * cos((i / 50) * PI * 9), i / 50, 0.13 * sin((i / 50) * PI * 9)));
  const wheels = AXLES.flatMap((x) => [-1, 1].map((s) => {
    const wheel = limb(group, x, 0, s * TRACK);
    turned([[0.3, -0.17], [0.5, -0.2], [0.57, -0.13], [WHEEL, 0], [0.57, 0.13], [0.5, 0.2], [0.3, 0.17]], M.tyre, wheel, 32).geometry.rotateX(PI / 2);
    rod(0.33, 0.33, 0.24, M.yellow, 0, 0, 0, wheel, 24).rotation.x = PI / 2;
    rod(0.12, 0.14, 0.36, M.red, 0, 0, 0, wheel).rotation.x = PI / 2;
    for (let i = 0; i < 5; i++) for (const q of [-1, 1]) put(new THREE.SphereGeometry(0.035, 6, 5), M.iron, 0.23 * cos(i * PI * 0.4), 0.23 * sin(i * PI * 0.4), q * 0.125, wheel);
    for (let i = 0; i < 16; i++) box(0.09, 0.07, 0.3, M.tyre, WHEEL * cos((i * PI) / 8), WHEEL * sin((i * PI) / 8), 0, wheel, 0.02).rotation.z = (i * PI) / 8 + PI / 2;
    const spring = limb(group, x, 0, s * 0.72);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 90, 0.032, 5), M.iron, 0, 0, 0, spring);
    const axle = limb(group, x, 0, s * 0.62);
    rod(0.06, 0.06, 1.25, M.iron, 0, 0, 0, axle, 8).rotation.x = PI / 2;
    return { wheel, spring, axle, x, z: s * TRACK };
  }));
  // Boards over a leak, one pair for each that was mended.
  const patches = Array.from({ length: 4 }, (_, i) => {
    const s = i % 2 ? -1 : 1;
    const p = limb(group, 0, 1, s * 1.2);
    box(0.75, 0.15, 0.06, M.wood, 0, 0, 0, p).rotation.z = 0.5;
    box(0.75, 0.15, 0.06, M.wood, 0, 0, s * 0.05, p).rotation.z = -0.55;
    p.visible = false;
    return p;
  });
  melt(group);
  const sheet = pole.children[0] as THREE.Mesh;
  const still = (sheet.geometry.attributes.position!.array as Float32Array).slice();
  return { group, helm, drum, wheels, patches, sheet, still };
}

export function anchorModel(M: Paints) {
  const g = new THREE.Group();
  tube([V(0, -0.5, 0), V(0, 0.1, 0), V(0, 0.75, 0)], 0.07, M.iron, g, false, 8);
  tube([V(-0.5, -0.05, 0), V(-0.32, -0.4, 0), V(0, -0.52, 0), V(0.32, -0.4, 0), V(0.5, -0.05, 0)], 0.07, M.iron, g, false, 20);
  tube([V(0, 0.5, -0.35), V(0, 0.5, 0), V(0, 0.5, 0.35)], 0.05, M.iron, g, false, 6);
  hoop(0.13, 0.035, M.iron, 0, 0.87, 0, g);
  return melt(g);
}
/** Two boards on three slats, as wide as the cutter. */
export function plankModel(M: Paints, long: number) {
  const g = new THREE.Group();
  for (const z of [-1, 1]) for (const q of [-0.17, 0.17]) box(long * 2, 0.08, 0.31, M.wood, 0, 0, z * TRACK + q, g, 0.03);
  for (const x of [-1.2, 0, 1.2]) box(0.22, 0.06, 3.3, M.dark, x, -0.05, 0, g, 0.02);
  return melt(g);
}
