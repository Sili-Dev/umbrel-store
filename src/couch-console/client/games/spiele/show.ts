import * as THREE from 'three';
import { P, type Point } from '../wrestle/ragdoll.ts';
import type { Athlete, Shout } from './play.ts';

// What a place for a sport has to offer. The stage does everything else.

export const TEAMS = [{ name: 'Rot', hex: '#ff5a47' }, { name: 'Blau', hex: '#4f97ff' }] as const;
/** The tangent of half the angle of view. */
export const TAN = Math.tan((30 * Math.PI) / 360);

export interface View {
  x: number;
  y: number;
  z: number;
  /** How far away, how much from above, how much from the side. */
  d: number;
  pitch: number;
  swing: number;
}
export interface Show {
  group: THREE.Group;
  light: { sky: string; fog: [string, number, number]; sun: string; power: number; ground: string; soft: number; from: [number, number, number]; reach: number };
  view(aspect: number): View;
  update(dt: number, time: number, part: number): void;
  react(e: Shout): void;
  /** Everything runs past at this speed, and what flies about goes along. */
  readonly flow?: number;
  /** With every new number the camera jumps instead of flying there. */
  readonly cut?: number;
  /** The colour of what someone wears: that of the team if not said. */
  suit?(p: Athlete): string | number;
  dizzy?(p: Athlete): boolean;
  hidden?(p: Athlete): boolean;
  /** How high the ground is below someone. */
  floor?(p: Athlete): number;
  /** Has the coloured ring on the ground. Everyone if not said. */
  disc?(p: Athlete): boolean;
}
/** What the stage does for a show. */
export interface Tools {
  burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number, weight?: number): void;
  /** One bit that flies just so. */
  bit(x: number, y: number, z: number, v: [number, number, number], color: string, size: number): void;
  ring(x: number, y: number, z: number, size: number, color: string): void;
  shake(hard: number): void;
  /** The bar below whoever holds a button. */
  meter(p: { x: number; z: number } | null, full: number): void;
  /** Something written at a place. */
  label(cls: string, x: number, y: number, z: number): HTMLElement;
}
export type Make<G> = (game: G, tools: Tools) => Show;

export const paint = (color: string, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, ...more });
/** Lies flat on the ground. */
export const flat = (geo: THREE.BufferGeometry) => geo.rotateX(-Math.PI / 2);

/** A part of a body, between the last two steps. */
export function limb(p: Athlete, n: Point, part: number, out = new THREE.Vector3()) {
  const i = P[n] * 3;
  const { p: now, was } = p.body;
  const at = (k: number) => was[i + k]! + (now[i + k]! - was[i + k]!) * part;
  return out.set(at(0), at(1), at(2));
}
/** A stick from here to there; its geometry is one high. */
const UP = new THREE.Vector3(0, 1, 0);
export function span(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.scale.set(1, d.length() || 0.01, 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}
/** The crowd is happy for some seconds whenever it says so. */
export function mood() {
  let left = 0;
  return { cheer: (s: number) => (left = Math.max(left, s)), tick: (dt: number) => (left = Math.max(0, left - dt)) };
}
