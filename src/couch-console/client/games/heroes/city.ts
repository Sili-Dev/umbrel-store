// The crossing on Broadway. +x is right, +z is towards the camera, y is up. In metres.

import type { Dent } from './wreck.ts';

/** Half the size of the map: 44 by 32, for any number of people. */
export const W = 22;
export const D = 16;
export const ROOF_DROP = 2.5;

export interface Block {
  kind: 'house' | 'awning' | 'crane' | 'chunk';
  x: number;
  z: number;
  hx: number;
  hz: number;
  top: number;
  /** Walls that stop people. The others are only stood on, and jumped through from below. */
  solid: boolean;
  /** How far it moved in the last step. */
  dx: number;
  dy: number;
  dz: number;
  /** Which house an awning belongs to. */
  house?: number;
}
export interface House extends Block {
  /** From the street up to the roof, one jump each. The last one is on the roof. */
  steps: { x: number; z: number; top: number }[];
  /** Metres it still has to sink. */
  sink: number;
  broken: boolean;
  /** What its walls still stand, how many storeys it has lost, and where pieces are missing. */
  hp: number;
  stage: number;
  dents: Dent[];
}
export interface Hole {
  x: number;
  z: number;
  hx: number;
  hz: number;
  /** A slab that broke out; it comes back. */
  slab?: boolean;
}
/** A lamp or neon sign. Whoever stands at (x, z) can drain it. */
export interface Light {
  x: number;
  y: number;
  z: number;
  kind: 'lamp' | 'sign';
  /** Seconds until it burns again; 0 is on. */
  off: number;
}
export type PropKind = 'taxi' | 'lamp' | 'board' | 'tank' | 'rubble';
export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  turn: number;
  home: { x: number; y: number; z: number; turn: number };
  /** `gone` comes back after `t` seconds, `drive` is a taxi on its way back. */
  state: 'stand' | 'held' | 'fly' | 'fall' | 'gone' | 'drive';
  t: number;
  /** Where it falls to. */
  fall?: { x: number; z: number; by: unknown };
}

const block = (kind: Block['kind'], x: number, z: number, hx: number, hz: number, top: number, solid = false): Block => ({ kind, x, z, hx, hz, top, solid, dx: 0, dy: 0, dz: 0 });
export const platform = block;

export function buildCity() {
  const houses: House[] = [];
  const awnings: Block[] = [];
  /** `side` is where the street is, `at` the places of the awnings, two metres higher each. */
  const house = (x: number, z: number, hx: number, hz: number, top: number, side: 1 | -1, at: number[]) => {
    const face = z + side * hz;
    const steps = at.map((ax, i) => ({ x: ax, z: face + side * 0.9, top: 2 * (i + 1) }));
    for (const s of steps) awnings.push({ ...block('awning', s.x, s.z, 1.6, 0.9, s.top), house: houses.length });
    const last = at.at(-1)!;
    houses.push({ ...block('house', x, z, hx, hz, top, true), steps: [...steps, { x: last, z: face - side * 1.6, top }], sink: 0, broken: false, hp: 210, stage: 0, dents: [] });
  };
  house(-14, -10.5, 7.5, 5, 6, 1, [-18.5, -15.2]);
  house(14, -10.5, 7.5, 5, 8, 1, [18.6, 15.2, 11.8]);
  house(-15.5, 12.8, 6, 3.2, 4, -1, [-13]);
  house(15.5, 12.8, 6, 3.2, 4, -1, [13]);

  const lights: Light[] = [];
  const lamp = (x: number, z: number) => lights.push({ x, y: 0, z, kind: 'lamp', off: 0 });
  const sign = (x: number, y: number, z: number) => lights.push({ x, y, z, kind: 'sign', off: 0 });
  for (const x of [-19.5, -9.5, 9.2, 19.8]) lamp(x, -2.2);
  for (const x of [-19.5, -7.2, 7.2, 19.5]) lamp(x, 7.4);
  for (const [x, z] of [[-4.6, -13.5], [4.6, -13.5], [-4.6, -7], [4.6, -7], [-7, 13.5], [7, 13.5]] as const) lamp(x, z);
  sign(-19, 6, -6.8), sign(-9, 6, -6.8), sign(-14, 6, -13.6);
  sign(19, 8, -6.8), sign(9, 8, -6.8), sign(14, 8, -13.6);
  sign(-19.5, 4, 11.4), sign(-11, 4, 14.2), sign(19.5, 4, 11.4), sign(11, 4, 14.2);

  const props: Prop[] = [];
  const prop = (kind: PropKind, x: number, y: number, z: number, turn = 0) => props.push({ kind, x, y, z, turn, home: { x, y, z, turn }, state: 'stand', t: 0 });
  prop('taxi', -14, 0, 5.2), prop('taxi', 12.5, 0, 0.4, Math.PI), prop('taxi', 16.8, 0, 5.2), prop('taxi', -12.5, 0, 0.4, Math.PI), prop('taxi', 1.8, 0, -11, -Math.PI / 2);
  prop('lamp', -5.6, 0, -4), prop('lamp', 5.6, 0, -4, Math.PI), prop('lamp', -5.6, 0, 8.4), prop('lamp', 5.6, 0, 8.4, Math.PI);
  prop('board', -12, 6, -6.3), prop('board', 16, 8, -6.3), prop('board', -16, 4, 14.6), prop('board', 16, 4, 14.6);
  prop('tank', -17.5, 6, -11), prop('tank', 11, 8, -11.5), prop('tank', 18, 4, 13);
  return { houses, blocks: [...houses, ...awnings] as Block[], lights, props, holes: [] as Hole[] };
}
export const inside = (b: { x: number; z: number; hx: number; hz: number }, x: number, z: number, more = 0) => Math.abs(x - b.x) < b.hx + more && Math.abs(z - b.z) < b.hz + more;
