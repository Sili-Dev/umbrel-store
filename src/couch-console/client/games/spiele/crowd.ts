import * as THREE from 'three';
import { add, box, mat } from '../wrestle/kit.ts';

const COLORS = ['#ff5a47', '#4f97ff', '#ffc928', '#a5d93f', '#b086ff', '#35d0c8', '#ff8cc0', '#ff963a'];

/** Three rows of people behind the field, `half` wide to each side. Call what comes back every picture: `joy` above 0 lets them jump. */
export function crowd(group: THREE.Object3D, half: number, back: number, colors: [string, string], rng: () => number, low = 0) {
  const fans: { x: number; y: number; z: number; k: number }[] = [];
  for (let r = 0; r < 3; r++) {
    add(group, box(half * 2, 0.8, 1.35), mat(colors[r % 2]!), 0, low + 0.35 + r * 0.8, back - r * 1.35);
    for (let x = -half + 0.7; x < half - 0.5; x += 0.98) if (rng() > 0.13) fans.push({ x: x + (r % 2) * 0.35, y: low + 0.75 + r * 0.8, z: back - r * 1.35, k: rng() });
  }
  const skin = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const many = (geo: THREE.BufferGeometry) => {
    const m = new THREE.InstancedMesh(geo, skin, fans.length);
    fans.forEach((f, i) => m.setColorAt(i, new THREE.Color(COLORS[Math.floor(f.k * 8)]!)));
    m.castShadow = true;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };
  const [bodies, heads] = [many(new THREE.CapsuleGeometry(0.24, 0.34, 4, 10)), many(new THREE.SphereGeometry(0.22, 14, 10))];
  const place = new THREE.Matrix4();
  return (joy: number, time: number) => {
    const hop = Math.min(1, joy);
    fans.forEach((f, i) => {
      const y = f.y + (hop > 0 ? Math.abs(Math.sin(time * 7 + f.k * 9)) * 0.32 * hop : Math.sin(time * 2 + f.k * 9) * 0.02);
      bodies.setMatrixAt(i, place.makeTranslation(f.x, y + 0.4, f.z));
      heads.setMatrixAt(i, place.makeTranslation(f.x, y + 0.98, f.z));
    });
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  };
}
