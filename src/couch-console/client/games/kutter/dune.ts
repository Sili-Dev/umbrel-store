import * as THREE from 'three';
import { CHECKPOINT, DITCH, EDGE, GOAL, ground, LENGTH, sm, softness } from './land.ts';
import { ball, box, dice, limb, melt, paint, painted, put, rod, tube, V, type Paints } from './parts.ts';

const { sin, cos, PI, abs } = Math;
const FROM = -14;
const TO = LENGTH + 14;
const DEEP = 7;

/** What the signs at the way show. */
type Sign = 'plank' | 'anchor' | 'gap' | 'slow' | 'sea';
const SIGNS: [number, Sign][] = [[37.5, 'plank'], [53, 'anchor'], [87, 'gap'], [101, 'anchor'], [130.5, 'slow'], [168, 'sea']];
const PICTURES: Record<Sign, (g: CanvasRenderingContext2D) => void> = {
  plank: (g) => {
    g.strokeRect(50, 74, 156, 22);
    g.moveTo(90, 74); g.lineTo(90, 96); g.moveTo(166, 74); g.lineTo(166, 96);
    g.moveTo(128, 22); g.lineTo(128, 56); g.moveTo(112, 42); g.lineTo(128, 58); g.lineTo(144, 42);
  },
  anchor: (g) => {
    g.moveTo(128, 36); g.lineTo(128, 104); g.moveTo(106, 50); g.lineTo(150, 50);
    g.moveTo(92, 78); g.quadraticCurveTo(98, 106, 128, 106); g.quadraticCurveTo(158, 106, 164, 78);
    g.moveTo(137, 27); g.arc(128, 27, 9, 0, PI * 2);
  },
  gap: (g) => {
    g.moveTo(36, 60); g.lineTo(98, 60); g.lineTo(108, 106); g.lineTo(148, 106); g.lineTo(158, 60); g.lineTo(220, 60);
    g.moveTo(84, 38); g.lineTo(172, 38);
  },
  slow: (g) => {
    g.moveTo(44, 34); g.lineTo(204, 100);
    g.moveTo(150, 40); g.arc(136, 40, 14, 0, PI * 2);
    g.moveTo(180, 28); g.lineTo(180, 56); g.moveTo(196, 28); g.lineTo(196, 56);
  },
  sea: (g) => {
    for (const y of [48, 82]) {
      g.moveTo(44, y);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(54 + i * 42, y - 24, 65 + i * 42, y), g.quadraticCurveTo(75 + i * 42, y + 20, 86 + i * 42, y);
    }
  },
};
function sign(M: Paints, what: Sign) {
  const g = new THREE.Group();
  rod(0.09, 0.11, 2.3, M.dark, 0, 1, 0, g, 10);
  box(1.75, 0.95, 0.1, M.wood, 0, 1.9, 0.08, g, 0.05);
  const face = painted(256, 128, (c) => {
    c.strokeStyle = '#12717c';
    c.lineWidth = 11;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    PICTURES[what](c);
    c.stroke();
  });
  melt(g);
  put(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: 0.8 }), 0, 1.9, 0.14, g).castShadow = false;
  return g;
}

function sand() {
  const [nx, nz] = [1050, 44];
  const [w, d] = [TO - FROM, EDGE * 2];
  const top = new THREE.PlaneGeometry(w, d, nx, nz);
  top.rotateX(-PI / 2);
  top.translate(FROM + w / 2, 0, 0);
  const rnd = dice(3);
  const [light, dark, wet, k] = [new THREE.Color('#f9cf86'), new THREE.Color('#e2a357'), new THREE.Color('#c98647'), new THREE.Color()];
  const ripple = (x: number, z: number) => sin(x * 6 + sin(z * 1.7) * 1.6 + z * 1.2) * sm(1.8, 2.8, abs(z));
  const height = (x: number, z: number) => ground(x, z) + 0.02 * ripple(x, z) + softness(x) * 0.05 * sin(x * 5) * cos(z * 4);
  const p = top.attributes.position!;
  const colours: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    p.setY(i, height(x, z));
    k.copy(light).lerp(dark, Math.min(1, 0.12 + 0.1 * ripple(x, z) + rnd() * 0.12));
    // Soft sand is darker, so one can see it coming.
    k.lerp(wet, softness(x) * (0.55 + 0.25 * sin(x * 4 + z * 3)));
    colours.push(k.r, k.g, k.b);
  }
  top.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  top.computeVertexNormals();
  const g = new THREE.Group();
  put(top, paint('#fff', { vertexColors: true, roughness: 0.96 }), 0, 0, 0, g).castShadow = false;

  // Cut open like a cake, towards the sofa.
  const layers = ([['#d98e47', 0], ['#e6ae60', 0.3], ['#cf8240', 0.34], ['#efbd74', 0.62], ['#dd984f', 0.66], ['#f4c983', 1]] as const).map(([c, t]) => [new THREE.Color(c), t] as const);
  const [pos, col, index]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= nx; i++) {
    const x = FROM + (w * i) / nx;
    const y = height(x, EDGE);
    layers.forEach(([c, t], j) => {
      pos.push(x, y - DEEP + DEEP * (t + (j && j < 5 ? 0.03 * sin(x * 0.4 + (j > 2 ? 2 : 0)) : 0)), EDGE);
      col.push(c.r, c.g, c.b);
      if (i && j) {
        const a = i * 6 + j;
        const b = a - 6;
        index.push(b - 1, a - 1, b, b, a - 1, a);
      }
    });
  }
  const cut = new THREE.BufferGeometry();
  cut.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cut.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cut.setIndex(index);
  cut.computeVertexNormals();
  put(cut, paint('#fff', { vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0, g).castShadow = false;
  // The wooden frame of the sandbox follows below.
  const plank = new THREE.PlaneGeometry(w, 0.8, nx / 5, 1);
  const q = plank.attributes.position!;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i) + FROM + w / 2;
    q.setXYZ(i, x, height(x, EDGE) - DEEP + q.getY(i), EDGE + 0.15);
    plank.attributes.uv!.setX(i, x / 4);
  }
  plank.computeVertexNormals();
  put(plank, M0(), 0, 0, 0, g).castShadow = false;
  return g;
}
const M0 = () => paint('#b97a42');

export function dune(M: Paints) {
  const group = new THREE.Group();
  group.add(sand());
  const rnd = dice(23);
  const on = (o: THREE.Object3D, x: number, z: number, up = 0) => {
    o.position.set(x, ground(x, z) + up, z);
    group.add(o);
    return o;
  };
  // Grass that sways, in the back and right in front.
  const tufts: THREE.Object3D[] = [];
  for (let x = 2; x < LENGTH; x += 4.5 + rnd() * 5) {
    const g = new THREE.Group();
    for (let i = 0; i < 11; i++) {
      const b = put(new THREE.ConeGeometry(0.045, 0.8 + rnd() * 0.7, 4), M.leaf, (rnd() - 0.5) * 0.35, 0.35, (rnd() - 0.5) * 0.35, g);
      b.scale.z = 0.4;
      b.rotation.set((rnd() - 0.5) * 0.9, rnd() * 3, (rnd() - 0.5) * 0.9);
    }
    g.scale.setScalar(0.7 + rnd() * 0.6);
    tufts.push(on(melt(g), x, rnd() < 0.6 ? -5.2 - rnd() * 1.3 : 5.9 + rnd() * 0.6));
  }
  const things = new THREE.Group();
  for (let x = 4; x < LENGTH; x += 5 + rnd() * 8) {
    const z = rnd() < 0.5 ? -5.4 - rnd() : 5.6 + rnd() * 0.7;
    const at = V(x, ground(x, z), z);
    if (rnd() < 0.55) {
      const s = 0.2 + rnd() * 0.35;
      const r = put(new THREE.IcosahedronGeometry(s, 1), M.rock, at.x, at.y + s * 0.2, at.z, things);
      r.scale.set(1.2, 0.75, 1);
      r.rotation.y = x;
    } else {
      const star = new THREE.Shape();
      for (let i = 0; i < 10; i++) star[i ? 'lineTo' : 'moveTo']((i % 2 ? 0.12 : 0.3) * cos((i * PI) / 5), (i % 2 ? 0.12 : 0.3) * sin((i * PI) / 5));
      const s = put(new THREE.ExtrudeGeometry(star, { depth: 0.04, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 2 }), rnd() < 0.5 ? M.red : M.orange, at.x, at.y + 0.05, at.z, things);
      s.rotation.set(-PI / 2, 0, rnd() * 3);
    }
  }
  group.add(melt(things));
  for (const [x, what] of SIGNS) on(sign(M, what), x, -4.9).rotation.set(0, 0.12, -0.05);

  // Clouds of wood hang on strings.
  const clouds: THREE.Object3D[] = [];
  for (let x = -6; x < LENGTH + 20; x += 11 + rnd() * 9) {
    const g = new THREE.Group();
    for (const [a, b, r] of [[0, 0, 0.7], [0.75, -0.12, 0.5], [-0.78, -0.14, 0.52], [0.25, 0.38, 0.5], [1.2, -0.25, 0.3], [-1.25, -0.27, 0.3]] as const) ball(r, M.white, a, b, 0, g, 1.15, 0.85, 0.65);
    rod(0.014, 0.014, 22, M.rope, 0, 11.4, 0, g, 4);
    melt(g);
    for (const c of g.children) c.castShadow = false;
    g.position.set(x, ground(Math.min(x, LENGTH), 0) + 8 + rnd() * 3, -7.5 - rnd() * 4);
    g.scale.setScalar(1 + rnd() * 0.7);
    group.add(g);
    clouds.push(g);
  }
  // Hills far away, just in one colour each.
  const far = [paint('#e6cfa8', { roughness: 1 }), paint('#c9cdb8', { roughness: 1 })];
  for (let i = 0; i < 16; i++) {
    const x = -20 + i * 15 + rnd() * 6;
    const h = ball(9, far[i % 2]!, x, ground(Math.max(0, Math.min(LENGTH, x)), 0) - 12 + rnd() * 2, i % 2 ? -46 : -36, group, 1.6 + rnd() * 0.6, 0.9 + rnd() * 0.3, 0.6);
    h.castShadow = h.receiveShadow = false;
  }

  // The flag half way goes up when the cutter has come past.
  const pole = on(new THREE.Group(), CHECKPOINT, -4);
  rod(0.07, 0.09, 4.4, M.dark, 0, 2.2, 0, pole, 10);
  ball(0.13, M.yellow, 0, 4.45, 0, pole);
  const flag = limb(pole, 0, 0.9, 0);
  const cloth = new THREE.Shape([[0, 0], [1.6, 0.42], [0, 0.85]].map((p) => new THREE.Vector2(...(p as [number, number]))));
  put(new THREE.ExtrudeGeometry(cloth, { depth: 0.04, bevelEnabled: false }), M.red, 0, 0, 0, flag);
  melt(pole);

  // The finish: two masts with pennants between them.
  const gate = new THREE.Group();
  gate.position.set(GOAL + 1.5, ground(GOAL + 1.5, 0), 0);
  for (const z of [-4.6, 4.6]) {
    rod(0.1, 0.14, 6, M.dark, 0, 3, z, gate, 10);
    ball(0.2, M.yellow, 0, 6.1, z, gate);
  }
  const line = Array.from({ length: 13 }, (_, i) => V(0, 5.8 - 1.1 * sin((i / 12) * PI), -4.6 + (9.2 * i) / 12));
  tube(line, 0.03, M.rope, gate);
  line.slice(1, -1).forEach((p, i) => put(new THREE.ConeGeometry(0.3, 0.6, 3), [M.red, M.teal, M.yellow][i % 3]!, 0, p.y - 0.34, p.z, gate).rotation.set(PI, 0, 0));
  group.add(melt(gate));
  // A row of posts warns of the ditch.
  for (const x of [DITCH - 2.4, DITCH + 2.4]) for (const z of [-4.7, 4.9]) {
    const o = on(new THREE.Group(), x, z);
    rod(0.09, 0.1, 1.1, M.white, 0, 0.5, 0, o, 8);
    rod(0.095, 0.095, 0.25, M.red, 0, 0.75, 0, o, 8);
    melt(o);
  }
  return { group, flag, tufts, clouds };
}
