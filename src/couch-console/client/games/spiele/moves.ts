import type { P3 } from '../wrestle/animals.ts';
import { aim as fightAim, lerp, pulse, type Aim } from '../wrestle/poses.ts';
import { sizes } from '../wrestle/rig.ts';
import type { Player } from './volley.ts';

// How the animals hold themselves while they play. Running, cheering and the specials come from the wrestling.

const OWN = ['dig', 'set', 'smash', 'block', 'dive', 'toss', 'miss'] as const;
export type OwnMove = (typeof OWN)[number];
/** Moves whose poses the wrestling already has. */
export type OldMove = 'zunge' | 'tauchen' | 'rutschen' | 'dusche';
const isOwn = (m: string): m is OwnMove => (OWN as readonly string[]).includes(m);

/** `ready`: the ball is on its way to this one. */
export function aim(p: Player, time: number, cheer: boolean, ready: boolean): Aim {
  const { act } = p;
  const own = act && isOwn(act.move) ? act.move : null;
  const a = fightAim({ ...p, state: 'free', act: own || !act ? null : { ...act, move: act.move as OldMove, long: 9, done: true, hit: new Set() } }, time, cheer);
  if (cheer) return a;
  const s = sizes(p.char);
  const { pose } = a;
  const arms = (hand: P3, elbow: P3 = [hand[0] * 0.45, lerp(s.chest, hand[1], 0.5), hand[2] + 0.12]) => {
    Object.assign(pose, { handR: hand, handL: [hand[0], hand[1], -hand[2]], elbowR: elbow, elbowL: [elbow[0], elbow[1], -elbow[2]] });
  };
  const lean = (x: number, down = 0) => {
    pose.chest[0] += x * 0.5;
    pose.head[0] += x;
    for (const n of ['hip', 'chest', 'head'] as const) pose[n][1] -= down;
  };
  if (p.state === 'down') {
    // On the belly in the sand.
    arms([0.1, s.crown + 0.35, 0.3]);
    return { ...a, pitch: 1.45, lift: -s.hip + 0.24 * s.g, firm: 1 };
  }
  const t = act?.t ?? 0;
  switch (own) {
    case 'toss':
      pose.handL = [0.5, s.chest + 0.1, -0.12];
      pose.elbowL = [0.2, s.chest - 0.1, -0.35];
      Object.assign(pose, { handR: [-0.35, s.crown + 0.2, 0.5], elbowR: [-0.2, s.chest + 0.15, 0.5] });
      return a;
    case 'dig': {
      const k = pulse(t, 0.05, 0.12, 0.25);
      arms([0.72, lerp(s.chest - 0.35, s.chest + 0.15, k), 0.09], [0.35, s.chest - 0.25, 0.2]);
      lean(0.18, lerp(0.16, 0, k));
      return { ...a, firm: 2 };
    }
    case 'set': {
      const k = pulse(t, 0.05, 0.14, 0.25);
      arms([lerp(0.2, 0.32, k), lerp(s.crown + 0.2, s.crown + 0.55, k), 0.2], [0.2, s.crown - 0.1, 0.38]);
      return { ...a, firm: 2 };
    }
    case 'smash': {
      const k = lerp(0, 1, t / 0.09);
      Object.assign(pose, { handR: [lerp(-0.2, 0.75, k), lerp(s.crown + 0.6, s.chest + 0.1, k), 0.1], elbowR: [lerp(-0.1, 0.4, k), lerp(s.crown + 0.25, s.chest + 0.1, k), 0.25], handL: [0.1, s.chest - 0.3, -0.5] });
      lean(lerp(-0.2, 0.45, k));
      return { ...a, firm: 2.4, pitch: lerp(-0.15, 0.3, k) };
    }
    case 'block':
      arms([0.28, s.crown + 0.7, 0.24], [0.15, s.crown + 0.2, 0.3]);
      return { ...a, firm: 1.8 };
    case 'dive':
      arms([0.15, s.crown + 0.55, 0.12]);
      pose.footL = [0, 0, -0.1];
      pose.footR = [0, 0, 0.1];
      return { ...a, pitch: 1.35, lift: -s.hip + 0.45, firm: 1.6 };
    case 'miss':
      arms([0.6, s.chest - 0.2, 0.4]);
      lean(0.35);
      return a;
    case null:
      if (act) return a;
      if (!p.ground) {
        // Winding up; at the net both arms go up by themselves.
        if (p.wall) arms([0.28, s.crown + 0.6, 0.24], [0.15, s.crown + 0.15, 0.3]);
        else Object.assign(pose, { handR: [-0.3, s.crown + 0.35, 0.35], elbowR: [-0.15, s.crown, 0.5], handL: [0.5, s.crown + 0.3, -0.25], elbowL: [0.25, s.crown, -0.35] });
      } else if (ready) {
        arms([0.5, s.chest - 0.3, 0.2], [0.15, s.chest - 0.28, 0.36]);
        lean(0.12, 0.09);
      }
  }
  return a;
}
