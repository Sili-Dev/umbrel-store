// What places consist of, and the crossing on Broadway. +x is right, +z is towards the camera, y is up. In metres.

import type { Dent } from './wreck.ts';

/** Half the size of the map: 44 by 32, for any number of people. */
export const W = 22;
export const D = 16;
export const ROOF_DROP = 2.5;
/** The carousel of the fair. */
export const DISC = { x: 0, z: -2.8, r: 4.3 };
/** Where the crane of Broadway swings to and fro: over the avenue behind. */
export const CRANE = { x: 9.7, z: -9.5, far: 2.6 };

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
  /** A slab that broke: rubble one stumbles through, nobody falls. It is mended after a while. */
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

/** Broadway: a department store right in the middle, the avenue passes it on the right and goes on at the left in front. */
export function buildCity(): Plan {
  const { house, lamp, sign, prop, done } = kit();
  house(0, -3.5, -12, 8.5, 3.5, 8, 1, [-9.5, -6.1, -2.7]);
  house(1, -19, -6.25, 2.5, 2.75, 10, 1, [-20, -18, -20, -18]);
  house(2, 16.8, -10, 2.4, 3.2, 5, 1, [18, 15.4]);
  house(3, 6, 11.4, 2.5, 1.9, 5, -1, [7.4, 4.6]);
  house(1, -12.5, 13.25, 5, 2.25, 4, -1, [-10]);
  house(2, 19.1, 9, 2.4, 2.4, 3, -1, [19.1]);

  for (const [x, z] of [[-14.2, -13.5], [-14.2, -5], [6.8, -14], [12.6, -6], [20.6, -14], [2.4, -5.8], [-19.5, 7.6], [-5.6, 9.4], [0.6, 14.6], [11.6, 13.6], [13.2, 6.6], [19.5, -3.4]] as const) lamp(x, z);
  sign(-10.5, 8, -9.8), sign(3, 8, -9.8), sign(-3.5, 8, -14), sign(-19, 10, -4.6);
  sign(16.8, 5, -8), sign(16.8, 5, -12.2), sign(6, 5, 12.4), sign(-16, 4, 12.2), sign(-9, 4, 14.4), sign(19.1, 3, 10.2);

  prop('taxi', -14, 0, 5.4), prop('taxi', 12.5, 0, 0.4, Math.PI), prop('taxi', 9.4, 0, -11.5, -Math.PI / 2), prop('taxi', -11.5, 0, 0.2, Math.PI), prop('taxi', -2.6, 0, 11.8, Math.PI / 2);
  prop('lamp', 5.6, 0, -4.6), prop('lamp', 13.4, 0, -3.4, Math.PI), prop('lamp', -6.4, 0, 8.6), prop('lamp', 2.6, 0, 8.8, Math.PI);
  prop('board', -6.5, 8, -9.2), prop('board', 17.2, 5, -9.9), prop('board', -13.5, 4, 14.7);
  prop('tank', -0.8, 8, -12.4), prop('tank', -19.4, 10, -7.2), prop('tank', -15.6, 4, 14.4);
  return done();
}
export const inside = (b: { x: number; z: number; hx: number; hz: number }, x: number, z: number, more = 0) => Math.abs(x - b.x) < b.hx + more && Math.abs(z - b.z) < b.hz + more;
