import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import { ball, hoop, limb, melt, paint, put, rod, turned, type Paints } from './parts.ts';

const COATS: [body: string, wing: string][] = [['#26343f', '#1a252e'], ['#fff8ec', '#9fb6c2'], ['#ffd9d0', '#f0a99d'], ['#2f6a63', '#1f4b47']];

export type BirdModel = ReturnType<typeof birdModel>;
/** Looks to +x and stands on 0. The sou'wester has the colour of the player. */
export function birdModel(M: Paints, char: number, color: number) {
  const group = new THREE.Group();
  const up = limb(group);
  const [body, wing] = COATS[char]!.map((c) => paint(c, { roughness: 0.8 })) as [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  const hatPaint = paint(pawnHex(color), { roughness: 0.42, side: THREE.DoubleSide });
  const curve = new THREE.SplineCurve(([[0, 0.2], [0.3, 0.24], [0.45, 0.48], [0.43, 0.75], [0.34, 1], [0.33, 1.18], [0.27, 1.38], [0.12, 1.5], [0, 1.52]] as const).map((p) => new THREE.Vector2(...p)));
  turned(curve.getPoints(28).map((p) => [Math.max(0, p.x), p.y]), body, up);
  ball(0.38, M.white, 0.12, 0.62, 0, up, 0.95, 1.12, 0.93);
  ball(0.2, wing, -0.46, 0.42, 0, up, 1.2, 0.4, 0.9).rotation.z = -0.5;
  const slate = paint('#54707c');
  if (char === 0) {
    for (const s of [-1, 1]) ball(0.21, M.white, 0.14, 1.2, s * 0.15, up, 1, 1.05, 0.85);
    for (const [x, sx, m] of [[0.36, 1, slate], [0.43, 1, M.yellow], [0.49, 1, M.orange], [0.55, 0.85, M.red]] as const) ball(0.2, m, x, 1.13, 0, up, sx, 1, 0.5);
  } else if (char === 1) {
    ball(0.16, M.yellow, 0.42, 1.15, 0, up, 1.7, 0.62, 0.6).rotation.z = -0.12;
    ball(0.045, M.red, 0.62, 1.07, 0, up);
  } else if (char === 2) {
    ball(0.3, M.orange, 0.62, 1.2, 0, up, 1.5, 0.17, 0.55).rotation.z = -0.1;
    ball(0.3, M.yellow, 0.56, 1.07, 0, up, 1.3, 0.62, 0.5).rotation.z = -0.05;
    for (const s of [-1, 1]) ball(0.09, M.blush, 0.22, 1.12, s * 0.25, up, 1, 0.7, 0.5);
  } else {
    ball(0.2, M.yellow, 0.2, 1.08, 0, up, 1, 0.9, 0.95);
    ball(0.12, M.orange, 0.55, 1.17, 0, up, 2.6, 0.5, 0.6);
    ball(0.055, M.orange, 0.85, 1.12, 0, up, 0.8, 1.4, 0.8);
  }
  const eyes = limb(up, 0.255, 1.29, 0);
  for (const s of [-1, 1]) {
    if (char === 3) ball(0.085, M.white, -0.02, 0, s * 0.165, eyes);
    ball(0.062, M.black, char === 3 ? 0.03 : 0, 0, s * 0.17, eyes);
    ball(0.02, M.white, 0.055, 0.025, s * 0.18, eyes);
  }
  const hat = limb(up, -0.05, 1.39, 0);
  hat.rotation.z = 0.34;
  put(new THREE.SphereGeometry(0.345, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatPaint, 0, 0, 0, hat).scale.y = 0.95;
  const brim = new THREE.RingGeometry(0.3, 0.52, 32, 3);
  brim.rotateX(-Math.PI / 2);
  const p = brim.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const r = Math.hypot(x, p.getZ(i));
    p.setY(i, -(r - 0.3) * 0.4 + 0.4 * (r - 0.3) * Math.max(0, x));
    if (x < 0) p.setX(i, x * 1.22);
  }
  brim.computeVertexNormals();
  put(brim, hatPaint, 0, 0, 0, hat);
  hoop(0.345, 0.028, hatPaint, 0, 0.02, 0, hat).rotation.x = Math.PI / 2;
  const wings = [-1, 1].map((s) => {
    const g = limb(up, -0.02, 0.95, s * 0.37);
    ball(0.3, wing, 0, -0.25, 0, g, 0.6, 1, 0.27);
    return g;
  });
  const feet = [-1, 1].map((s) => {
    const g = limb(group, 0, 0, s * 0.17);
    rod(0.045, 0.045, 0.26, M.orange, 0, 0.15, 0, g, 8);
    for (const a of [-0.45, 0, 0.45]) ball(0.1, M.orange, 0.11 * Math.cos(a), 0.035, 0.11 * Math.sin(a), g, 1.25, 0.33, 0.5).rotation.y = -a;
    return g;
  });
  const buoy = limb(group, 0, 0.62, 0);
  for (let i = 0; i < 8; i++) {
    const t = put(new THREE.TorusGeometry(0.56, 0.15, 8, 6, Math.PI / 4 + 0.01), i % 2 ? M.white : M.red, 0, 0, 0, buoy);
    t.rotation.set(Math.PI / 2, 0, (i * Math.PI) / 4);
  }
  melt(group);
  return { group, up, eyes, hat, wings, feet, buoy };
}
