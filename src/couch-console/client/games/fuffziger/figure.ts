import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, box, hoop, paint, put, rod, turned } from '../kutter/parts.ts';
import { CLOTHES, EXTRAS, HAIR, SKIN, STYLES, type Look } from './looks.ts';

// Fifty people at once: everybody is one piece with painted corners, and the feet of all are drawn together.

/** Becomes one geometry; the colours move from the materials into it. */
export function bake(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(m.matrixWorld);
    const mat = m.material as THREE.MeshStandardMaterial;
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) mat.color.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
    m.geometry.dispose();
    mat.dispose();
  });
  const all = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return all;
}
const INK = '#17131c';
function torso(up: THREE.Group, wear: string, skin: string) {
  turned([[0, 0.2], [0.21, 0.2], [0.26, 0.34], [0.23, 0.56], [0.12, 0.72], [0, 0.74]], paint(wear), up, 16);
  ball(0.235, paint(skin), 0.01, 0.92, 0, up);
  ball(0.045, paint(skin), 0.24, 0.89, 0, up);
  for (const s of [-1, 1]) {
    ball(0.032, paint(INK), 0.21, 0.96, s * 0.085, up, 0.7, 1.25, 1);
    ball(0.07, paint(wear), 0.03, 0.5, s * 0.25, up, 1, 2, 1);
    ball(0.058, paint(skin), 0.05, 0.35, s * 0.27, up);
  }
}
const cap = (color: string, up: THREE.Group) => put(new THREE.SphereGeometry(0.256, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), paint(color), -0.02, 1, 0, up);

/** Looks to +x, stands on 0. */
export function guestBody(l: Look) {
  const up = new THREE.Group();
  const [skin, hair, wear] = [SKIN[l.skin]!, HAIR[l.hair]!, CLOTHES[l.wear]!];
  const [style, extra] = [STYLES[l.style]!, EXTRAS[l.extra]!];
  torso(up, wear, skin);
  if (style !== 'glatze' && style !== 'muetze') ball(0.245, paint(hair), -0.05, 0.99, 0, up, 1, 0.95, 1.04);
  if (style === 'dutt') ball(0.13, paint(hair), -0.08, 1.26, 0, up);
  if (style === 'zoepfe') for (const s of [-1, 1]) ball(0.1, paint(hair), -0.03, 0.88, s * 0.28, up, 1, 1.7, 0.9);
  if (style === 'muetze') {
    cap(wear, up);
    rod(0.27, 0.27, 0.09, paint('#fffdf6'), -0.02, 1.01, 0, up);
    ball(0.085, paint('#fffdf6'), -0.02, 1.3, 0, up);
  }
  if (extra === 'brille') for (const s of [-1, 1]) hoop(0.075, 0.018, paint(INK), 0.235, 0.96, s * 0.09, up).rotation.y = Math.PI / 2;
  if (extra === 'bart') ball(0.17, paint(hair), 0.12, 0.8, 0, up, 0.8, 0.8, 1.15);
  if (extra === 'schal') {
    hoop(0.16, 0.065, paint('#e0322a'), 0, 0.7, 0, up).rotation.x = Math.PI / 2;
    box(0.06, 0.28, 0.12, paint('#e0322a'), 0.22, 0.53, 0.1, up, 0.02);
  }
  if (extra === 'tasche') {
    box(0.26, 0.22, 0.1, paint('#8a5228'), 0.02, 0.36, 0.34, up, 0.03);
    hoop(0.26, 0.02, paint('#6b3d1e'), 0, 0.53, 0, up).rotation.set(0.9, 0, 0);
  }
  return bake(up);
}
export function guardBody(color: string) {
  const up = new THREE.Group();
  torso(up, '#1f3f6a', '#f0b98c');
  ball(0.235, paint('#3a2a22'), -0.05, 0.97, 0, up, 0.98, 0.88, 1.03);
  rod(0.32, 0.24, 0.12, paint('#1f3f6a'), -0.02, 1.2, 0, up, 20);
  rod(0.25, 0.25, 0.07, paint(color), -0.02, 1.12, 0, up, 20);
  box(0.18, 0.03, 0.32, paint(INK), 0.26, 1.09, 0, up, 0.01);
  ball(0.055, paint('#ffd23c'), 0.25, 1.21, 0, up);
  ball(0.05, paint('#ffd23c'), 0.22, 0.58, 0.1, up);
  hoop(0.245, 0.035, paint(color), 0, 0.34, 0, up).rotation.x = Math.PI / 2;
  // A moustache nobody would mess with.
  for (const s of [-1, 1]) ball(0.06, paint('#3a2a22'), 0.24, 0.83, s * 0.06, up, 0.6, 0.6, 1.4);
  return bake(up);
}
export function ghostBody(color: string) {
  const up = new THREE.Group();
  turned([[0.3, 0.1], [0.33, 0.3], [0.3, 0.7], [0.24, 0.95], [0.12, 1.1], [0, 1.13]], paint(color), up, 20);
  for (let i = 0; i < 6; i++) ball(0.1, paint(color), Math.cos(i * 1.047) * 0.24, 0.12, Math.sin(i * 1.047) * 0.24, up);
  for (const s of [-1, 1]) ball(0.055, paint(INK), 0.25, 0.85, s * 0.1, up, 0.7, 1.4, 1);
  ball(0.06, paint(INK), 0.29, 0.64, 0, up, 0.6, 1.3, 1);
  return bake(up);
}
export function footShape() {
  const g = new THREE.Group();
  rod(0.05, 0.05, 0.2, paint('#3a4456'), 0, 0.14, 0, g, 8);
  ball(0.08, paint(INK), 0.03, 0.045, 0, g, 1.4, 0.6, 1);
  return bake(g);
}
/** A rolled picture under the arm, or only a poster. */
export function rollShape() {
  const g = new THREE.Group();
  const r = rod(0.075, 0.075, 0.72, paint('#fff3d6'), 0, 0, 0, g, 12);
  const b = rod(0.08, 0.08, 0.08, paint('#e0322a'), 0, 0, 0, g, 12);
  r.rotation.z = b.rotation.z = Math.PI / 2 - 0.25;
  return bake(g);
}
