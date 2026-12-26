import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Painted wood: the colours, a few shapes, and how many of them become one.

export function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const paint = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.68, ...o });
function grain(base: string, dark: string) {
  const rnd = dice(11);
  const t = painted(256, 256, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = dark;
    for (let i = 0; i < 34; i++) {
      g.globalAlpha = 0.1 + rnd() * 0.25;
      g.lineWidth = 1 + rnd() * 2;
      const y = rnd() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + rnd() * 14 - 7, 170, y + rnd() * 14 - 7, 256, y);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const paints = () => ({
  wood: paint('#fff', { map: grain('#c98a4e', '#7a4a22') }),
  dark: paint('#fff', { map: grain('#8f5a30', '#4e2d14') }),
  white: paint('#fff6e4'),
  red: paint('#e8452f'),
  teal: paint('#12717c'),
  yellow: paint('#ffc22e'),
  tyre: paint('#2b3740', { roughness: 0.9 }),
  iron: paint('#4b5a63', { roughness: 0.45, metalness: 0.5 }),
  black: paint('#16232a', { roughness: 0.3 }),
  orange: paint('#f08a2c'),
  rope: paint('#e9cf9a', { roughness: 0.95 }),
  leaf: paint('#6f9a4a', { side: THREE.DoubleSide }),
  rock: paint('#a99a8e', { roughness: 0.95, flatShading: true }),
  blush: paint('#f49a8e'),
});
export type Paints = ReturnType<typeof paints>;

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = THREE.Material;
type To = THREE.Object3D | undefined;
export function put<M extends Mat>(geo: THREE.BufferGeometry, m: M, x = 0, y = 0, z = 0, to?: To) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  to?.add(o);
  return o;
}
export const box = (w: number, h: number, d: number, m: Mat, x: number, y: number, z: number, to?: To, r = 0.05) => put(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, to);
export const rod = (a: number, b: number, h: number, m: Mat, x: number, y: number, z: number, to?: To, s = 16) => put(new THREE.CylinderGeometry(a, b, h, s), m, x, y, z, to);
export const ball = (r: number, m: Mat, x: number, y: number, z: number, to?: To, sx = 1, sy = 1, sz = 1) => {
  const o = put(new THREE.SphereGeometry(r, 20, 14), m, x, y, z, to);
  o.scale.set(sx, sy, sz);
  return o;
};
export const hoop = (r: number, t: number, m: Mat, x: number, y: number, z: number, to?: To) => put(new THREE.TorusGeometry(r, t, 8, 24), m, x, y, z, to);
export const tube = (pts: THREE.Vector3[], r: number, m: Mat, to?: To, closed = false, n = 32) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n, r, 7, closed), m, 0, 0, 0, to);
export const turned = (pts: [number, number][], m: Mat, to?: To, s = 28) => put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), s), m, 0, 0, 0, to);
/** A group that moves by itself, so it is not melted into the rest. */
export function limb(to: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.userData.limb = true;
  to.add(g);
  return g;
}
export function shape(pos: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Everything in a group that has the same colour becomes one piece; limbs are melted on their own. */
export function melt<T extends THREE.Object3D>(root: T): T {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const by = new Map<Mat, THREE.BufferGeometry[]>();
  const limbs: THREE.Object3D[] = [];
  const gone: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D) => {
    for (const c of o.children) {
      if (c.userData.limb) {
        limbs.push(c);
        continue;
      }
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, m.matrixWorld));
        const list = by.get(m.material as Mat) ?? [];
        list.push(g);
        by.set(m.material as Mat, list);
        m.geometry.dispose();
      }
      walk(c);
    }
  };
  walk(root);
  // A limb inside a plain group stays where it is; plain groups directly below can go.
  for (const c of root.children) if (!c.userData.limb && !limbs.some((l) => { for (let p = l.parent; p; p = p.parent) if (p === c) return true; return false; })) gone.push(c);
  root.remove(...gone);
  for (const [m, list] of by) {
    put(mergeGeometries(list), m, 0, 0, 0, root);
    for (const g of list) g.dispose();
  }
  for (const l of limbs) melt(l);
  return root;
}
