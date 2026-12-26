// What places consist of, and the crossing on Broadway. +x is right, +z is towards the camera, y is up. In metres.

import type { Dent } from './wreck.ts';

/** Half the size of the map: 44 by 32, for any number of people. */
export const W = 22;
export const D = 16;
export const ROOF_DROP = 2.5;
/** The carousel of the fair. */
export const DISC = { x: 0, z: -10.4, r: 4.3 };

export interface Block {
  kind: 'house' | 'awning' | 'crane' | 'chunk' | 'cargo' | 'pier' | 'raft' | 'gondola';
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
  /** Which house a step belongs to. */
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
  /** Which of the four kinds of walls of its place it has. */
  look: number;
}
export interface Hole {
  x: number;
  z: number;
  hx: number;
  hz: number;
  /** A slab that broke out; it comes back. */
  slab?: boolean;
  /** One gets wet instead of falling for ever; and there are those who like it there. */
  water?: boolean;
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
export type PropKind = 'taxi' | 'lamp' | 'board' | 'tank' | 'rubble' | 'crate' | 'horse';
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

export interface Plan {
  houses: House[];
  blocks: Block[];
  lights: Light[];
  props: Prop[];
  holes: Hole[];
}
/** What all places are put together from. */
export function kit() {
  const plan: Plan = { houses: [], blocks: [], lights: [], props: [], holes: [] };
  const steppers: Block[] = [];
  return {
    plan,
    /** `side` is where the street is, `at` the places of the steps, two metres higher each. A house reaches the edge of the map or leaves room to walk behind it. */
    house(look: number, x: number, z: number, hx: number, hz: number, top: number, side: 1 | -1, at: number[]) {
      const face = z + side * hz;
      const steps = at.map((ax, i) => ({ x: ax, z: face + side * 0.9, top: 2 * (i + 1) }));
      for (const s of steps) steppers.push({ ...block('awning', s.x, s.z, 1.6, 0.9, s.top), house: plan.houses.length });
      const last = at.at(-1)!;
      plan.houses.push({ ...block('house', x, z, hx, hz, top, true), steps: [...steps, { x: last, z: face - side * 1.6, top }], sink: 0, broken: false, hp: 210, stage: 0, dents: [], look });
    },
    lamp: (x: number, z: number) => plan.lights.push({ x, y: 0, z, kind: 'lamp', off: 0 }),
    sign: (x: number, y: number, z: number) => plan.lights.push({ x, y, z, kind: 'sign', off: 0 }),
    prop: (kind: PropKind, x: number, y: number, z: number, turn = 0) => plan.props.push({ kind, x, y, z, turn, home: { x, y, z, turn }, state: 'stand', t: 0 }),
    done(): Plan {
      plan.blocks = [...plan.houses, ...steppers, ...plan.blocks];
      return plan;
    },
  };
}

/** Broadway: a department store over half the block, a narrow tower, and low corner houses with alleys between them. */
export function buildCity(): Plan {
  const { house, lamp, sign, prop, done } = kit();
  house(0, -13.5, -10.5, 8, 5, 8, 1, [-18.6, -15.2, -11.8]);
  house(1, 8, -11.3, 2.8, 4.2, 10, 1, [7, 9, 7, 9]);
  house(2, 17.3, -10.5, 4.2, 5, 5, 1, [19.4, 16.2]);
  house(3, -18.2, 12.8, 3.3, 3.2, 4, -1, [-18.2]);
  house(2, -10.2, 13.2, 2.6, 2.8, 3, -1, [-10.2]);
  house(1, 14.5, 13, 7, 3, 4, -1, [12]);

  for (const x of [-19.5, -9.5, 9.2, 19.8]) lamp(x, -2.2);
  for (const x of [-19.5, -7.2, 7.2, 19.5]) lamp(x, 7.4);
  for (const [x, z] of [[-4.6, -13.5], [11.95, -12.5], [-4.6, -7], [4.4, -7], [-13.85, 13], [6.4, 13.5]] as const) lamp(x, z);
  sign(-19.5, 8, -6.8), sign(-7.5, 8, -6.8), sign(-13.5, 8, -13.6), sign(8, 10, -8.6);
  sign(20, 5, -6.8), sign(14.8, 5, -13.6);
  sign(-19.6, 4, 11.4), sign(-10.2, 3, 14.4), sign(19.5, 4, 11.4), sign(11, 4, 14.4);

  prop('taxi', -14, 0, 5.2), prop('taxi', 12.5, 0, 0.4, Math.PI), prop('taxi', 16.8, 0, 5.2), prop('taxi', -12.5, 0, 0.4, Math.PI), prop('taxi', 1.8, 0, -11, -Math.PI / 2);
  prop('lamp', -5.6, 0, -4), prop('lamp', 5.6, 0, -4, Math.PI), prop('lamp', -5.6, 0, 8.4), prop('lamp', 5.6, 0, 8.4, Math.PI);
  prop('board', -12, 8, -6.3), prop('board', 16.6, 5, -6.3), prop('board', -17.2, 4, 14.6), prop('board', 16, 4, 14.6);
  prop('tank', -17.5, 8, -11), prop('tank', 18.4, 5, -11.5), prop('tank', 18, 4, 13);
  return done();
}
export const inside = (b: { x: number; z: number; hx: number; hz: number }, x: number, z: number, more = 0) => Math.abs(x - b.x) < b.hx + more && Math.abs(z - b.z) < b.hz + more;
