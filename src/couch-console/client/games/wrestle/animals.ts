import type { Char } from './chars.ts';

// What makes each body an animal: extra flesh, fur colours, and the hard parts.
// On the head, lengths are in head radii from its middle; on the trunk in metres from the hip.
// +x is the front, +z the right side.

export type P3 = [number, number, number];
export interface Lump {
  on: 'head' | 'trunk';
  a: P3;
  b?: P3;
  ra: number;
  rb?: number;
  /** Flattened along an axis. */
  squash?: P3;
  /** How softly it melts into the rest. */
  melt?: number;
}
export interface Eye {
  at: P3;
  r: number;
  /** Colour of the lid; it gives them their look. */
  lid: string;
  /** Lids that slope towards the nose look angry. */
  tilt: number;
}
export interface Hard {
  on: 'head' | 'trunk';
  shape: 'cone' | 'ball' | 'box';
  color: string;
  at: P3;
  size: P3;
  turn?: P3;
}
/** A place on the skin, for the paint. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  /** In head radii from the middle of the head. */
  hx: number;
  hy: number;
  hz: number;
  /** 0 at the shoulder, 1 at the hand. Below 0: not an arm. */
  arm: number;
  /** Which lump of the list this belongs to, or -1. */
  lump: number;
  hip: number;
}
export interface Animal {
  /** Thickness of the arms; `flat` makes a wing or a flipper of them. */
  arm: number;
  flat?: number;
  leg: number;
  foot: 'paw' | 'webbed' | 'claw' | 'stump';
  neck: number;
  lumps: Lump[];
  hard: Hard[];
  eyes: Eye;
  /** The line of the mouth: height, half the angle it goes around, how much the corners go up. */
  mouth?: { y: number; wide: number; smile: number; color: string };
  paint(s: Spot): string;
  /** The top of the head, in head radii, for name tag and stars. */
  tall: number;
}

const both = (l: Lump): Lump[] => [-1, 1].map((k) => ({ ...l, a: [l.a[0], l.a[1], l.a[2] * k], b: l.b && [l.b[0], l.b[1], l.b[2] * k] }));
const pair = (x: Hard): Hard[] => [-1, 1].map((k) => ({ ...x, at: [x.at[0], x.at[1], x.at[2] * k], turn: x.turn && [x.turn[0] * k, x.turn[1] * k, x.turn[2]] }));

export const ANIMALS: Record<Char['id'], Animal> = {
  kalle: {
    arm: 0.085, leg: 0.115, foot: 'webbed', neck: 0.24, tall: 1.4,
    lumps: [
      // A broad, flat head that is mostly mouth.
      { on: 'head', a: [0.25, -0.12, -0.5], b: [0.25, -0.12, 0.5], ra: 0.78, squash: [1.12, 0.82, 1] },
      ...both({ on: 'head', a: [0.15, 0.68, 0.6], ra: 0.42, melt: 0.05 }),
    ],
    hard: [...pair({ on: 'head', shape: 'ball', color: '#2c7a2e', at: [1.09, 0.12, 0.13], size: [0.05, 0.04, 0.05] })],
    eyes: { at: [0.3, 0.78, 0.62], r: 0.36, lid: '#3f9f35', tilt: 0.15 },
    mouth: { y: -0.22, wide: 1.25, smile: 0.2, color: '#235a26' },
    paint: (s) => (s.hy < -0.3 && s.hy > -1.6 && s.hx > 0.1 && s.arm < 0 ? '#e4f2a4' : s.arm > 0.86 || s.y < 0.1 ? '#8fd14a' : Math.sin(s.x * 17 + 1) * Math.sin(s.y * 13) * Math.sin(s.z * 15 + 2) > 0.42 ? '#3a9a34' : '#5cc23f'),
  },
  bertha: {
    arm: 0.15, leg: 0.175, foot: 'stump', neck: 0.33, tall: 1.2,
    lumps: [
      // The head hangs low and long in front.
      { on: 'head', a: [0.3, -0.12, 0], b: [1.25, -0.42, 0], ra: 0.86, rb: 0.6 },
      { on: 'head', a: [1.45, -0.42, 0], ra: 0.5, squash: [0.8, 0.85, 1.2] },
      ...both({ on: 'head', a: [-0.25, 0.75, 0.55], b: [-0.3, 1.2, 0.72], ra: 0.22, rb: 0.12, squash: [0.75, 1, 1], melt: 0.05 }),
      { on: 'trunk', a: [-0.12, 0.42, 0], ra: 0.36 },
      { on: 'trunk', a: [-0.38, 0.05, 0], b: [-0.52, -0.16, 0], ra: 0.06, rb: 0.055, melt: 0.05 },
    ],
    hard: [
      { on: 'head', shape: 'cone', color: '#fff3d8', at: [1.55, 0.35, 0], size: [0.24, 1.25, 0.24], turn: [0, 0, -0.32] },
      { on: 'head', shape: 'cone', color: '#fff3d8', at: [1.05, 0.42, 0], size: [0.2, 0.6, 0.2], turn: [0, 0, -0.1] },
      ...pair({ on: 'head', shape: 'ball', color: '#5d4a42', at: [1.82, -0.32, 0.27], size: [0.06, 0.09, 0.08] }),
    ],
    eyes: { at: [0.78, 0.36, 0.58], r: 0.22, lid: '#8d786b', tilt: 0.5 },
    mouth: { y: -0.68, wide: 0.55, smile: -0.06, color: '#5d4a42' },
    paint: (s) => (s.lump === 1 ? '#c2ab9b' : s.arm > 0.9 || s.y < 0.09 ? '#7b675c' : Math.abs(Math.sin(s.y * 14 + s.x * 3)) < 0.1 && s.x < 0.05 ? '#96806f' : '#ab9484'),
  },
  fiete: {
    arm: 0.09, leg: 0.105, foot: 'paw', neck: 0.17, tall: 1.75,
    lumps: [
      { on: 'head', a: [0.5, -0.2, 0], b: [1.5, -0.34, 0], ra: 0.52, rb: 0.17 },
      // Fluffy cheeks make the face a triangle.
      ...both({ on: 'head', a: [0.12, -0.3, 0.55], b: [-0.02, -0.5, 1.0], ra: 0.5, rb: 0.14 }),
      ...both({ on: 'head', a: [-0.05, 0.6, 0.52], b: [-0.12, 1.55, 0.72], ra: 0.36, rb: 0.1, squash: [0.6, 1, 1], melt: 0.05 }),
      { on: 'trunk', a: [-0.2, -0.05, 0], b: [-0.5, 0.05, 0], ra: 0.09, rb: 0.18 },
      { on: 'trunk', a: [-0.5, 0.05, 0], b: [-0.78, 0.42, 0], ra: 0.19, rb: 0.2 },
      { on: 'trunk', a: [-0.78, 0.42, 0], b: [-0.8, 0.78, 0], ra: 0.2, rb: 0.06 },
    ],
    hard: [{ on: 'head', shape: 'ball', color: '#1d1a22', at: [1.66, -0.3, 0], size: [0.15, 0.13, 0.17] }],
    eyes: { at: [0.72, 0.2, 0.42], r: 0.24, lid: '#e0651a', tilt: 0.55 },
    mouth: { y: -0.52, wide: 0.6, smile: 0.16, color: '#7a2f12' },
    paint(s) {
      if (s.lump === 7) return '#fffaf0';
      if (s.lump === 3 || s.lump === 4) return s.hy > 1.12 ? '#2b2028' : s.hx > 0.02 ? '#ffe3c8' : '#f47c25';
      if (s.arm > 0.45 || (s.y < 0.24 && s.lump < 5)) return '#2b2028';
      if (s.hy > -1.3 && s.hy < -0.24 && s.hx > -0.2 && s.lump < 5) return '#fffaf0';
      return '#f47c25';
    },
  },
  haihold: {
    arm: 0.1, flat: 0.55, leg: 0.12, foot: 'webbed', neck: 0.3, tall: 1.25,
    lumps: [
      // Nose first, the mouth is underneath.
      { on: 'head', a: [0.1, 0.12, 0], b: [1.75, 0.3, 0], ra: 0.95, rb: 0.2, squash: [1, 0.85, 1] },
      { on: 'head', a: [0.35, -0.72, 0], ra: 0.62, squash: [1.05, 0.6, 1.05] },
      { on: 'trunk', a: [-0.18, 0.55, 0], b: [-0.62, 0.86, 0], ra: 0.24, rb: 0.07, squash: [1, 1, 0.36], melt: 0.05 },
      { on: 'trunk', a: [-0.2, -0.05, 0], b: [-0.72, -0.14, 0], ra: 0.2, rb: 0.09 },
      { on: 'trunk', a: [-0.7, -0.14, 0], b: [-1.0, 0.26, 0], ra: 0.12, rb: 0.055, squash: [1, 1, 0.55], melt: 0.04 },
      { on: 'trunk', a: [-0.7, -0.14, 0], b: [-0.9, -0.38, 0], ra: 0.11, rb: 0.055, squash: [1, 1, 0.55], melt: 0.04 },
    ],
    hard: [
      // The open mouth with its teeth.
      { on: 'head', shape: 'ball', color: '#8f2438', at: [0.72, -0.34, 0], size: [0.55, 0.3, 0.68] },
      ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((z): Hard => ({ on: 'head', shape: 'cone', color: '#ffffff', at: [1.22 - z * z * 0.95, -0.26, z], size: [0.08, 0.24, 0.09], turn: [Math.PI, 0, 0] })),
      ...[-0.4, -0.2, 0, 0.2, 0.4].map((z): Hard => ({ on: 'head', shape: 'cone', color: '#ffffff', at: [1.02 - z * z * 0.9, -0.5, z], size: [0.07, 0.2, 0.08] })),
      ...[0, 1, 2].flatMap((i) => pair({ on: 'head', shape: 'box', color: '#3c6288', at: [-0.12 - i * 0.2, -0.42, 0.93 - i * 0.05], size: [0.05, 0.36, 0.08], turn: [0, 0, 0.2] })),
    ],
    eyes: { at: [0.62, 0.42, 0.66], r: 0.2, lid: '#4a7aa8', tilt: 0.7 },
    paint: (s) => (s.lump < 2 && s.x > 0.02 && s.arm < 0 && s.hy < 0.02 && s.hy > -4.4 && Math.abs(s.z) < 0.24 ? '#f7fbff' : s.arm > 0.92 ? '#4a7aa8' : '#6a9cc9'),
  },
  paul: {
    arm: 0.095, leg: 0.11, foot: 'paw', neck: 0.2, tall: 1.25,
    lumps: [
      { on: 'head', a: [0.5, -0.22, 0], b: [1.22, -0.34, 0], ra: 0.55, rb: 0.22 },
      ...both({ on: 'head', a: [-0.05, 0.72, 0.62], ra: 0.3, squash: [0.6, 1, 1], melt: 0.05 }),
      // A plume of a tail, up over the back.
      { on: 'trunk', a: [-0.2, -0.02, 0], b: [-0.55, 0.2, 0], ra: 0.12, rb: 0.2 },
      { on: 'trunk', a: [-0.55, 0.2, 0], b: [-0.68, 0.72, 0], ra: 0.22, rb: 0.27 },
      { on: 'trunk', a: [-0.68, 0.72, 0], b: [-0.42, 1.12, 0], ra: 0.27, rb: 0.16 },
    ],
    hard: [{ on: 'head', shape: 'ball', color: '#ff9db0', at: [1.42, -0.27, 0], size: [0.12, 0.11, 0.16] }],
    eyes: { at: [0.72, 0.18, 0.44], r: 0.25, lid: '#26242e', tilt: 0.05 },
    mouth: { y: -0.52, wide: 0.7, smile: 0.2, color: '#d9d6e2' },
    paint(s) {
      const width = s.lump >= 3 ? 0.13 : 0.085;
      if (Math.abs(s.z) < width && (s.lump >= 3 || (s.hy > 0.1 && s.hx < 0.95) || (s.x < -0.08 && s.arm < 0))) return '#ffffff';
      return s.lump === 0 && s.hy < -0.3 ? '#4b4857' : '#33303d';
    },
  },
  moni: {
    arm: 0.135, leg: 0.17, foot: 'stump', neck: 0.28, tall: 1.2,
    lumps: [
      { on: 'head', a: [0.15, 0.15, 0], ra: 0.98 },
      // The trunk, one piece after the other.
      { on: 'head', a: [0.8, -0.05, 0], b: [1.25, -0.5, 0], ra: 0.42, rb: 0.32 },
      { on: 'head', a: [1.25, -0.5, 0], b: [1.45, -1.1, 0], ra: 0.32, rb: 0.25, melt: 0.05 },
      { on: 'head', a: [1.45, -1.1, 0], b: [1.8, -1.42, 0], ra: 0.25, rb: 0.21, melt: 0.05 },
      { on: 'head', a: [1.8, -1.42, 0], b: [2.2, -1.25, 0], ra: 0.21, rb: 0.22, melt: 0.05 },
      ...both({ on: 'head', a: [-0.2, 0.1, 1.42], ra: 0.86, squash: [0.2, 1, 0.9], melt: 0.05 }),
      { on: 'trunk', a: [-0.36, 0.05, 0], b: [-0.5, -0.24, 0], ra: 0.055, rb: 0.05, melt: 0.04 },
    ],
    hard: [
      ...pair({ on: 'head', shape: 'cone', color: '#fffaf0', at: [1.05, -0.72, 0.46], size: [0.13, 0.75, 0.13], turn: [0, 0, -2.2] }),
      { on: 'head', shape: 'ball', color: '#5c6a80', at: [2.38, -1.17, 0], size: [0.07, 0.12, 0.12] },
      ...[-1, 0, 1].map((k): Hard => ({ on: 'head', shape: 'ball', color: '#6f4a3a', at: [0.1, 1.15 - Math.abs(k) * 0.06, k * 0.12], size: [0.09, 0.2, 0.06], turn: [k * 0.4, 0, 0] })),
    ],
    eyes: { at: [0.94, 0.32, 0.5], r: 0.22, lid: '#8193ad', tilt: 0.12 },
    paint: (s) => ((s.lump === 5 || s.lump === 6) && s.hx > -0.2 && Math.hypot(s.hy - 0.1, Math.abs(s.hz) - 1.45) < 0.6 ? '#ffb3c4' : s.arm > 0.92 || s.y < 0.08 ? '#e9edf5' : '#9fb1ca'),
  },
  harry: {
    arm: 0.15, flat: 0.42, leg: 0.07, foot: 'claw', neck: 0.19, tall: 1.55,
    lumps: [
      // An egg with a chest.
      { on: 'trunk', a: [0.08, 0.2, 0], ra: 0.36, squash: [1.05, 1.02, 0.95] },
      { on: 'trunk', a: [-0.22, 0.1, 0], b: [-0.62, 0.52, 0], ra: 0.22, rb: 0.075, squash: [1, 1, 0.8] },
      ...both({ on: 'trunk', a: [-0.22, 0.08, 0.06], b: [-0.6, 0.36, 0.2], ra: 0.18, rb: 0.065 }),
    ],
    hard: [
      ...([[0.55, 0.98, 0.26], [0.12, 1.2, 0.34], [-0.36, 1.04, 0.28]] as P3[]).map(([x, y, q]): Hard => ({ on: 'head', shape: 'ball', color: '#e8352b', at: [x, y, 0], size: [q, q * 1.35, 0.15] })),
      { on: 'head', shape: 'cone', color: '#ffa928', at: [1.28, -0.02, 0], size: [0.3, 0.85, 0.32], turn: [0, 0, -1.65] },
      { on: 'head', shape: 'cone', color: '#ef8a1c', at: [1.12, -0.22, 0], size: [0.18, 0.55, 0.26], turn: [0, 0, -1.8] },
      ...pair({ on: 'head', shape: 'ball', color: '#e8352b', at: [0.92, -0.66, 0.15], size: [0.13, 0.32, 0.12], turn: [0.15, 0, 0] }),
    ],
    eyes: { at: [0.68, 0.26, 0.6], r: 0.3, lid: '#efe3c8', tilt: 0.3 },
    paint: (s) => (s.y < 0.32 && s.lump < 0 && s.arm < 0 && s.y < s.hip - 0.16 ? '#ffa928' : s.arm > 0.62 ? '#e0b888' : s.lump >= 1 && s.x < -0.45 ? '#c98a4e' : '#fff8ea'),
  },
  inge: {
    arm: 0.13, flat: 0.42, leg: 0.1, foot: 'webbed', neck: 0.32, tall: 1.2,
    lumps: [
      // One smooth pear from head to foot.
      { on: 'trunk', a: [0.02, 0.02, 0], b: [0, 0.6, 0], ra: 0.42, rb: 0.3 },
      { on: 'trunk', a: [-0.28, -0.2, 0], b: [-0.5, -0.36, 0], ra: 0.12, rb: 0.055, squash: [1, 1, 1.3] },
    ],
    hard: [
      { on: 'head', shape: 'cone', color: '#ff9a2e', at: [1.22, -0.08, 0], size: [0.2, 0.75, 0.3], turn: [0, 0, -1.68] },
      ...[-1, 0, 1].map((k): Hard => ({ on: 'head', shape: 'cone', color: '#ffd23a', at: [-0.05 - Math.abs(k) * 0.05, 1.08, k * 0.16], size: [0.07, 0.42, 0.07], turn: [k * 0.5, 0, 0.5] })),
    ],
    eyes: { at: [0.76, 0.2, 0.44], r: 0.25, lid: '#27324c', tilt: 0.1 },
    paint(s) {
      if (s.y < 0.13) return '#ff9a2e';
      if (s.arm >= 0) return '#27324c';
      if (s.hy > -0.62) return s.hx > 0.3 && Math.hypot(s.hy - 0.02, Math.abs(s.hz) - 0.38) < 0.52 ? '#ffffff' : '#27324c';
      return s.x > 0.03 && Math.abs(s.z) < 0.27 ? '#ffffff' : '#27324c';
    },
  },
};
