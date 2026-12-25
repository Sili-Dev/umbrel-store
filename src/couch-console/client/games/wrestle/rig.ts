import type { P3 } from './animals.ts';
import type { Char } from './chars.ts';

// The skeleton: joints, bones and measures. Knows nothing of pictures.
// In the resting pose it faces +x, stands at the origin and holds its arms out.

export type { P3 };
export const JOINTS = ['hip', 'chest', 'head', 'elbowL', 'handL', 'elbowR', 'handR', 'kneeL', 'footL', 'kneeR', 'footR'] as const;
export type Joint = (typeof JOINTS)[number];
export type Pose = Record<Joint, P3>;
/** From joint to joint. Shoulders and hips sit beside chest and hip. */
export const BONES = ['belly', 'neck', 'skull', 'armL', 'fistL', 'armR', 'fistR', 'thighL', 'shinL', 'thighR', 'shinR'] as const;
export type Bone = (typeof BONES)[number];

/** Measures for a character, in metres. */
export function sizes(c: Char) {
  const { girth: g, height: h, head } = c.build;
  return { g, h, head, hip: 0.56 * h, chest: 1.05 * h, crown: 1.5 * h, radius: 0.32 * head, shoulder: 0.2 * g, leg: 0.13 * g, arm: 0.3, thigh: 0.27 * h };
}

export function restPose(c: Char): Pose {
  const s = sizes(c);
  const arm = (k: number): [P3, P3] => [[0, s.chest + 0.06, k * (s.shoulder + s.arm)], [0, s.chest + 0.06, k * (s.shoulder + s.arm * 2)]];
  const leg = (k: number): [P3, P3] => [[0, s.hip - s.thigh, k * s.leg * 1.15], [0.03, 0.08, k * s.leg * 1.2]];
  const [elbowL, handL] = arm(-1);
  const [elbowR, handR] = arm(1);
  const [kneeL, footL] = leg(-1);
  const [kneeR, footR] = leg(1);
  return { hip: [0, s.hip, 0], chest: [0, s.chest, 0], head: [0, s.crown, 0], elbowL, handL, elbowR, handR, kneeL, footL, kneeR, footR };
}

/** Both ends of every bone in a pose; `side` is the direction to the right of the body. */
export function bones(c: Char, p: Pose, side: P3): Record<Bone, [P3, P3]> {
  const s = sizes(c);
  const beside = (a: P3, k: number, up: number): P3 => [a[0] + side[0] * k, a[1] + side[1] * k + up, a[2] + side[2] * k];
  return {
    belly: [p.hip, p.chest],
    neck: [p.chest, p.head],
    skull: [p.head, [p.head[0] * 1.35 - p.chest[0] * 0.35, p.head[1] * 1.35 - p.chest[1] * 0.35, p.head[2] * 1.35 - p.chest[2] * 0.35]],
    armL: [beside(p.chest, -s.shoulder, 0.06), p.elbowL],
    fistL: [p.elbowL, p.handL],
    armR: [beside(p.chest, s.shoulder, 0.06), p.elbowR],
    fistR: [p.elbowR, p.handR],
    thighL: [beside(p.hip, -s.leg, 0), p.kneeL],
    shinL: [p.kneeL, p.footL],
    thighR: [beside(p.hip, s.leg, 0), p.kneeR],
    shinR: [p.kneeR, p.footR],
  };
}
