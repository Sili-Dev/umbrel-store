import * as THREE from 'three';
import type { ItemKind } from './sim.ts';

// Items as models. In a hand, +x points forward and +y up.

const m = (color: string, roughness = 0.45) => new THREE.MeshStandardMaterial({ color, roughness });
const ball = new THREE.SphereGeometry(1, 18, 12);
const put = (g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, at: [number, number, number], scale: number | [number, number, number] = 1, turn: [number, number, number] = [0, 0, 0]) => {
  const x = new THREE.Mesh(geo, mat);
  x.position.set(...at);
  if (typeof scale === 'number') x.scale.setScalar(scale);
  else x.scale.set(...scale);
  x.rotation.set(...turn);
  x.castShadow = true;
  g.add(x);
  return x;
};

export function thing(kind: ItemKind): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case 'chicken': {
      const y = m('#ffd84a', 0.3);
      const o = m('#ff8a2e');
      put(g, ball, y, [0.55, 0.12, 0], [0.42, 0.24, 0.24]);
      put(g, new THREE.CapsuleGeometry(0.09, 0.5, 4, 10), y, [1.05, 0.2, 0], 1, [0, 0, -1.2]);
      put(g, ball, y, [1.32, 0.32, 0], 0.15);
      put(g, new THREE.ConeGeometry(0.07, 0.2, 8), o, [1.5, 0.32, 0], 1, [0, 0, -Math.PI / 2]);
      for (const x of [1.24, 1.34]) put(g, ball, m('#e8352b'), [x, 0.48, 0], [0.07, 0.09, 0.04]);
      for (const z of [-0.1, 0.1]) put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6), o, [0.05, 0.05, z], 1, [0, 0, Math.PI / 2]);
      break;
    }
    case 'chair': {
      const red = m('#ff5a47');
      const steel = m('#d5dbe2', 0.25);
      put(g, new THREE.BoxGeometry(0.7, 0.08, 0.72), red, [0.7, 0.35, 0], 1, [0, 0, 0.15]);
      put(g, new THREE.BoxGeometry(0.08, 0.5, 0.72), red, [1.02, 0.85, 0], 1, [0, 0, -0.15]);
      for (const z of [-0.36, 0.36]) {
        put(g, new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), steel, [0.72, 0.4, z], 1, [0, 0, -0.45]);
        put(g, new THREE.CylinderGeometry(0.04, 0.04, 1, 8), steel, [0.72, 0.06, z], 1, [0, 0, 0.6]);
      }
      break;
    }
    case 'bomb': {
      put(g, ball, m('#2b2d38', 0.2), [0.2, 0.4, 0], 0.4);
      put(g, new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), m('#777d8c'), [0.2, 0.82, 0]);
      put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), m('#fff0c8'), [0.26, 0.98, 0], 1, [0, 0, -0.4]);
      const spark = put(g, new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), [0.33, 1.14, 0]);
      spark.name = 'spark';
      break;
    }
    case 'banana': {
      const y = m('#ffdf3a');
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        put(g, ball, y, [Math.cos(a) * 0.26, 0.08, Math.sin(a) * 0.26], [0.32, 0.05, 0.12], [0, -a, 0]);
      }
      put(g, new THREE.ConeGeometry(0.13, 0.42, 10), y, [0, 0.24, 0]);
      put(g, ball, m('#6b4a1e'), [0, 0.46, 0], 0.05);
      break;
    }
    case 'sausage': {
      put(g, new THREE.CapsuleGeometry(0.17, 0.75, 6, 14), m('#c9553f', 0.3), [0, 0.3, 0], 1, [0, 0, 1.4]);
      put(g, new THREE.CapsuleGeometry(0.2, 0.55, 6, 14), m('#e8b469'), [0, 0.18, 0], [1, 1, 1.4], [0, 0, 1.4]);
      for (let i = 0; i < 5; i++) put(g, ball, m('#ffd02e'), [-0.32 + i * 0.16, 0.47, i % 2 ? 0.05 : -0.05], 0.07);
      break;
    }
    case 'soda': {
      put(g, new THREE.CylinderGeometry(0.24, 0.24, 0.7, 20), m('#8fe04a', 0.2), [0, 0.38, 0]);
      put(g, new THREE.CylinderGeometry(0.245, 0.245, 0.22, 20), m('#fffdf6'), [0, 0.4, 0]);
      for (const y of [0.02, 0.75]) put(g, new THREE.CylinderGeometry(0.21, 0.24, 0.06, 20), m('#d5dbe2', 0.2), [0, y, 0]);
      put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), m('#ff5a47'), [0.08, 0.98, 0], 1, [0, 0, -0.25]);
      break;
    }
  }
  return g;
}

export function parachute(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.SphereGeometry(1.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.3);
  const two = [new THREE.Color('#ff5a47'), new THREE.Color('#fffdf6')];
  const p = shape.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) two[Math.floor(((Math.atan2(p.getZ(i), p.getX(i)) + Math.PI) / (Math.PI * 2)) * 8) % 2]!.toArray(col, i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(col, 3));
  put(g, shape, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), [0, 1.5, 0]);
  const cord = new THREE.LineBasicMaterial({ color: '#13271f' });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(Math.cos(a) * 1.05, 1.75, Math.sin(a) * 1.05)]), cord));
  }
  return g;
}
