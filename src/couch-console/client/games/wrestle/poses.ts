import type { P3 } from './animals.ts';
import { sizes, type Pose } from './rig.ts';
import type { Fighter } from './sim.ts';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
/** Up fast, then down again: 0 → 1 → 0. */
export const pulse = (t: number, a: number, b: number, c: number) => (t < a ? t / a : t < b ? 1 : Math.max(0, 1 - (t - b) / c));

export interface Aim {
  /** Forward, up and right of the feet. */
  pose: Pose;
  /** The whole body leans forward, turns, is higher than it stands. */
  pitch: number;
  spin: number;
  /** Turned around the long axis of the body. */
  twist?: number;
  lift: number;
  /** How hard the muscles pull. */
  firm: number;
}

/** What a pose depends on. Other games have animals that are no fighters. */
export type Doer = Pick<Fighter, 'char' | 'vx' | 'vz' | 'ground' | 'air' | 'state' | 'item' | 'chain' | 'glide' | 'act'> & { who: { id: number }; holding: unknown; body: { walk: number } };

/** What the muscles of a fighter are trying to do. */
export function aim(f: Doer, time: number, cheer: boolean): Aim {
  const s = sizes(f.char);
  const speed = Math.hypot(f.vx, f.vz);
  const a = f.act;
  let [pitch, spin, lift, firm] = [0, 0, 0, 1];
  const w = f.body.walk;
  const go = f.ground ? Math.min(1, speed / 4) : 0;
  const breath = Math.sin(time * 3 + f.who.id) * 0.015;
  const bob = Math.abs(Math.sin(w)) * 0.06 * go;
  const sway = Math.sin(w) * 0.05 * go;
  const pose: Pose = {
    hip: [0, s.hip + bob, sway],
    chest: [0.05 * go, s.chest + bob + breath, sway * 0.5],
    head: [0.1 * go + 0.03, s.crown + bob * 0.8 + breath, -sway],
    elbowL: [-0.02 + Math.sin(w) * 0.2 * go, s.chest - 0.2, -s.shoulder - 0.17],
    handL: [0.2 + Math.sin(w) * 0.3 * go, s.chest - 0.3, -s.shoulder - 0.14],
    elbowR: [-0.02 - Math.sin(w) * 0.2 * go, s.chest - 0.2, s.shoulder + 0.17],
    handR: [0.2 - Math.sin(w) * 0.3 * go, s.chest - 0.3, s.shoulder + 0.14],
    kneeL: [0.05 - Math.sin(w) * 0.18 * go, s.hip - s.thigh + 0.02, -s.leg * 1.2],
    footL: [-Math.sin(w) * 0.36 * go, 0.08 + Math.max(0, -Math.cos(w)) * 0.2 * go, -s.leg * 1.3],
    kneeR: [0.05 + Math.sin(w) * 0.18 * go, s.hip - s.thigh + 0.02, s.leg * 1.2],
    footR: [Math.sin(w) * 0.36 * go, 0.08 + Math.max(0, Math.cos(w)) * 0.2 * go, s.leg * 1.3],
  };
  const arms = (hand: P3, elbow: P3 = [hand[0] * 0.45, lerp(s.chest, hand[1], 0.5), hand[2] + 0.12]) => {
    Object.assign(pose, { handR: hand, handL: [hand[0], hand[1], -hand[2]], elbowR: elbow, elbowL: [elbow[0], elbow[1], -elbow[2]] });
  };
  const flail = (n: number) => Math.sin(time * 19 + n * 2) * 0.16;

  if (f.state === 'ledge') {
    arms([0.36, 1.55, 0.22], [0.12, 1.3, 0.26]);
    pose.footL = [flail(1), 0.05, -0.14];
    pose.footR = [flail(3), 0.05, 0.14];
    return { pose, pitch, spin, lift, firm };
  }
  if (f.state === 'held') {
    arms([flail(1) * 2, s.chest - 0.1 + flail(5), 0.55]);
    pose.footL = [flail(2) * 2, 0.05, -0.2];
    pose.footR = [flail(4) * 2, 0.05, 0.2];
    return { pose, pitch: 1.5, spin: -Math.PI / 2, lift: -s.hip + 0.5, firm };
  }
  if (f.state === 'down' || f.state === 'ko' || f.state === 'out') {
    // What a slack body tends to; where it lies is up to the physics.
    const kick = f.state === 'ko' ? 0 : 1.5;
    arms([0.12 + flail(1) * kick, s.chest - 0.12, 0.52]);
    Object.assign(pose, { kneeL: [0.12, s.hip - s.thigh, -0.2], kneeR: [0.08, s.hip - s.thigh, 0.2], footL: [flail(2) * kick, 0.1, -0.26], footR: [flail(4) * kick, 0.1, 0.26] });
    return { pose, pitch, spin, lift, firm };
  }
  if (!f.ground && f.air > 0.05 && !a) {
    arms([0.1 + flail(1), s.crown + 0.15 + flail(2), 0.5]);
    Object.assign(pose, { kneeL: [0.22, s.hip - 0.12, -0.18], kneeR: [0.16, s.hip - 0.2, 0.18], footL: [0.05, s.hip - 0.4, -0.2], footR: [-0.12, s.hip - 0.45, 0.2] });
  }
  if (f.holding) arms([0.12, s.crown + 0.28, 0.3], [0.05, s.crown - 0.12, 0.44]);
  if (f.item && !a) Object.assign(pose, { handR: [0.4, s.chest - 0.02, s.shoulder + 0.12], elbowR: [0.12, s.chest - 0.16, s.shoulder + 0.2] });
  if (cheer) {
    const k = Math.abs(Math.sin(time * 6));
    arms([0.05, s.crown + 0.35 + k * 0.2, 0.42]);
    lift = k * 0.35;
    return { pose, pitch, spin, lift, firm };
  }
  if (!a) return { pose, pitch, spin, lift, firm };

  const t = a.t;
  const lean = (x: number) => {
    pose.chest[0] += x * 0.5;
    pose.head[0] += x;
  };
  switch (a.move) {
    case 'punch': {
      const k = pulse(t, 0.07, 0.15, 0.12);
      const left = f.chain % 2 === 1;
      const reach: P3 = [lerp(0.1, 1.02, k), s.chest + 0.12, left ? -0.08 : 0.08];
      const mid: P3 = [lerp(0, 0.5, k), s.chest + 0.05, left ? -0.24 : 0.24];
      if (left) Object.assign(pose, { handL: reach, elbowL: mid });
      else Object.assign(pose, { handR: reach, elbowR: mid });
      lean(0.24 * k);
      firm = 2.2;
      break;
    }
    case 'uppercut': {
      const k = lerp(0, 1, (t - 0.05) / 0.12);
      Object.assign(pose, { handR: [lerp(0.35, 0.5, k), lerp(0.4, s.crown + 0.65, k), 0.12], elbowR: [0.3, lerp(0.6, s.crown + 0.1, k), 0.22] });
      lift = 0.25 * pulse(t, 0.17, 0.25, 0.2);
      spin = -0.6 * k;
      firm = 2.4;
      break;
    }
    case 'suplex': {
      const k = pulse(t, 0.18, 0.4, 0.2);
      arms([lerp(0.6, -0.5, k), lerp(s.chest, s.crown + 0.4, k), 0.24]);
      lean(-0.75 * k);
      pose.head[1] -= 0.25 * k;
      firm = 2;
      break;
    }
    case 'kick':
      arms([-0.3, s.crown, 0.5]);
      pose.footR = [0.3, 0.05, 0.1];
      pitch = -t * 11;
      lift = 0.3;
      firm = 1.6;
      break;
    case 'elbow':
      Object.assign(pose, { elbowR: [0.5, s.chest, 0.2], handR: [0.25, s.crown - 0.1, 0.1] });
      pitch = lerp(0, 1.35, t / 0.15);
      lift = f.ground ? -s.hip + 0.25 : 0.1;
      firm = 1.6;
      break;
    case 'dive':
      arms([0.12, s.crown + 0.6, 0.16]);
      pose.footL = [0, 0, -0.1];
      pose.footR = [0, 0, 0.1];
      pitch = 1.4;
      lift = f.ground ? -s.hip + 0.25 : 0;
      firm = 1.5;
      break;
    case 'grab': {
      const k = pulse(t, 0.08, 0.2, 0.2);
      arms([lerp(0.2, 0.85, k), s.chest + 0.05, lerp(0.3, 0.14, k)]);
      lean(0.3 * k);
      firm = 1.8;
      break;
    }
    case 'throw': {
      const k = lerp(0, 1, t / 0.12);
      arms([lerp(-0.1, 0.8, k), lerp(s.crown + 0.3, s.chest + 0.1, k), 0.25]);
      lean(lerp(-0.2, 0.45, k));
      firm = 1.8;
      break;
    }
    case 'butt':
      lean(0.7 * pulse(t, 0.1, 0.14, 0.15));
      firm = 2;
      break;
    case 'slam':
      arms([0.35, s.crown + 0.2, 0.3]);
      lean(0.2);
      pose.footL = [-0.2, 0.25, -0.2];
      break;
    case 'swing':
    case 'smash': {
      const at = a.move === 'smash' ? 0.2 : 0.1;
      const k = lerp(0, 1, (t - at * 0.5) / (at * 0.7));
      if (a.move === 'smash') arms([lerp(-0.45, 0.95, k), lerp(s.crown + 0.5, s.chest - 0.3, k), 0.16]);
      else Object.assign(pose, { handR: [lerp(-0.4, 0.95, k), s.chest + 0.1, lerp(0.85, -0.2, k)], elbowR: [lerp(-0.2, 0.5, k), s.chest, 0.4] });
      lean(lerp(-0.2, 0.35, k));
      firm = 2;
      break;
    }
    case 'zunge':
      lean(t < 0.1 ? -0.2 : 0.3);
      arms([-0.1, s.chest - 0.3, 0.45]);
      firm = 2;
      break;
    case 'sturm':
      // Horn down, and off.
      pitch = 0.45;
      lean(0.25);
      pose.head[1] -= 0.22;
      arms([-0.35, s.chest - 0.1, 0.4]);
      firm = 2;
      break;
    case 'rutschen':
      pitch = 1.5;
      arms([-0.05, s.hip + 0.1, 0.62]);
      pose.footL = [-0.12, 0, -0.14];
      pose.footR = [-0.12, 0, 0.14];
      // The nose looks ahead, not at the floor.
      pose.head = [-0.42, s.crown - 0.2, 0];
      lift = -s.hip + 0.34 * s.g;
      firm = 2;
      break;
    case 'list':
      lean(0.35);
      arms([0.75, s.chest, 0.2]);
      firm = 3;
      break;
    case 'tauchen':
      if (t < 1.3) {
        // Only the fin on the back stays above.
        arms([0, s.crown + 0.4, 0.2]);
        pitch = 1.5;
        lift = -s.hip - lerp(0, 0.42, t / 0.12);
        firm = 2.5;
      } else {
        arms([0.3, s.crown + 0.3, 0.5]);
        pitch = -0.3;
        firm = 2.5;
      }
      break;
    case 'dusche':
      lean(-0.12 + Math.sin(t * 40) * 0.03);
      arms([0.25, s.chest - 0.2, 0.55]);
      firm = 1.5;
      break;
    case 'pups':
      lean(0.8);
      pose.head[1] -= 0.45;
      pose.hip[0] -= 0.25;
      arms([0.3, 0.4, 0.3]);
      break;
    case 'flatter':
      arms([0, s.chest + 0.1 + Math.sin(t * 60) * 0.5, 0.85]);
      firm = 3;
      break;
  }
  if (f.glide && !f.ground) arms([0, s.chest + 0.1 + Math.sin(time * 40) * 0.5, 0.85]);
  return { pose, pitch, spin, lift, firm };
}
