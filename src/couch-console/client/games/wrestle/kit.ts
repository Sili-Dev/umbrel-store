import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Block } from './arenas.ts';
import type { Fight } from './sim.ts';

// What all maps are built with.

export const mat = (color: THREE.ColorRepresentation, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more });
export const box = (x: number, y: number, z: number, r = 0.1) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.1, y / 2.1, z / 2.1));

export function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
export function add(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  to.add(mesh);
  return mesh;
}
/** A steady stream of numbers, so a map looks the same every time. */
export function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export interface Look {
  sky: [string, string];
  sun: string;
  from: [number, number, number];
  ground: string;
  /** Colour of what splashes when someone falls. */
  splash: string;
  /** How far the camera looks down. */
  pitch: number;
}
export type Ticks = ((f: Fight, dt: number, time: number) => void)[];

/** Builds what a block looks like. The group sits in the middle of its top. */
export type Make = (g: THREE.Group, b: Block, ticks: Ticks) => void;
/** Builds what is around the floor. */
export type Around = (g: THREE.Group, f: Fight, ticks: Ticks, rng: () => number) => void;

export const stripes = (a: string, b: string, n: number) => picture(n * 16, 8, (c) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? b : a;
    c.fillRect(i * 16, 0, 16, 8);
  }
});

export function waves(m: THREE.Mesh, ticks: Ticks, high: number, fast: number) {
  const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  ticks.push((_f, _dt, t) => {
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.6 + t * fast) * high + Math.sin(p.getZ(i) * 0.8 + t * fast * 1.3) * high);
    p.needsUpdate = true;
  });
}
