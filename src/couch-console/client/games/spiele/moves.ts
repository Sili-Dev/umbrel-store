import type { P3 } from '../wrestle/animals.ts';
import { aim as fightAim, lerp, pulse, type Aim } from '../wrestle/poses.ts';
import { sizes } from '../wrestle/rig.ts';
import type { Athlete } from './play.ts';

// How the animals hold themselves while they play. Running, cheering and the specials come from the wrestling.

const OWN = ['dig', 'set', 'smash', 'block', 'dive', 'toss', 'miss', 'hook', 'upper', 'dodge', 'sweep', 'poke', 'check'] as const;
type OwnMove = (typeof OWN)[number];
/** What someone does all the time: arms up at the net, fists, gloves before the face, dizzy, a stick in both hands,
 * the ball above the head, dribbling, down in the snow, about to throw, a fist pulled back. */
export type Stance = 'wall' | 'fists' | 'guard' | 'dizzy' | 'stick' | 'windup' | 'keeper' | 'lift' | 'dribble' | 'duck' | 'cock' | 'load';
const isOwn = (m: string): m is OwnMove => (OWN as readonly string[]).includes(m);

/** `ready`: the ball is on its way to this one. */
export function aim(p: Athlete, time: number, cheer: boolean, ready: boolean, stance: Stance | null = null): Aim {
  const { act } = p;
  const own = act && isOwn(act.move) ? act.move : null;
  const a = fightAim({ ...p, state: 'free', act: own || !act ? null : { ...act, move: act.move as 'punch', long: 9, done: true, hit: new Set() } }, time, cheer);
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
    case 'hook': {
      // Pulled back long enough to be seen.
      const k = lerp(0, 1, (t - 0.22) / 0.12);
      const left = p.chain % 2 === 1 ? -1 : 1;
      const hand: P3 = [lerp(0.15, 0.85, k), s.chest + 0.2, left * lerp(0.75, -0.12, k)];
      const elbow: P3 = [lerp(0, 0.45, k), s.chest + 0.15, left * lerp(0.6, 0.42, k)];
      const face: P3 = [0.35, s.crown - 0.12, left * -0.16];
      if (left > 0) Object.assign(pose, { handR: hand, elbowR: elbow, handL: face });
      else Object.assign(pose, { handL: hand, elbowL: elbow, handR: face });
      lean(0.2 * k);
      return { ...a, firm: 2.4, spin: left * lerp(0.4, -0.35, k) };
    }
    case 'upper': {
      const k = lerp(0, 1, (t - 0.32) / 0.13);
      Object.assign(pose, { handR: [lerp(-0.05, 0.62, k), lerp(s.hip, s.crown + 0.35, k), lerp(0.42, 0.02, k)], elbowR: [lerp(-0.25, 0.4, k), lerp(s.hip + 0.1, s.chest + 0.15, k), 0.36], handL: [0.35, s.crown - 0.12, -0.16] });
      lean(lerp(0.12, -0.05, k), lerp(0.24, 0, k));
      return { ...a, firm: 2.4, spin: lerp(0.45, -0.4, k), lift: 0.12 * k };
    }
    case 'dodge': {
      const k = pulse(t, 0.06, 0.18, 0.14);
      arms([0.35, s.crown - 0.3, 0.17]);
      lean(-0.3 * k, 0.22 * k);
      return { ...a, firm: 2 };
    }
    case 'sweep':
    case 'poke': {
      // Both hands on the stick.
      const k = lerp(0, 1, t / 0.1);
      const far = own === 'poke' ? 0.75 : 0.6;
      Object.assign(pose, { handR: [lerp(-0.25, far, k), lerp(s.chest + 0.05, s.chest - 0.3, k), lerp(0.5, -0.05, k)], elbowR: [lerp(-0.2, 0.3, k), s.chest - 0.1, 0.42], handL: [lerp(0.1, 0.4, k), s.chest - 0.05, lerp(0.2, -0.3, k)] });
      lean(lerp(0, 0.35, k));
      return { ...a, firm: 2.2 };
    }
    case 'check':
      arms([0.35, s.chest - 0.05, 0.12], [0.3, s.chest, 0.4]);
      lean(0.45, 0.1);
      return { ...a, firm: 2.4, pitch: 0.25 };
    case null:
      if (act) return a;
      if (stance === 'fists') {
        const sway = Math.sin(time * 5 + p.who.id) * 0.03;
        arms([0.42, s.chest + 0.12 + sway, 0.17], [0.18, s.chest - 0.12, 0.36]);
        return a;
      }
      if (stance === 'guard') {
        arms([0.4, s.crown - 0.02, 0.13], [0.3, s.chest - 0.02, 0.24]);
        lean(0.08, 0.1);
        return { ...a, firm: 2 };
      }
      if (stance === 'load') {
        const w = Math.sin(time * 38) * 0.025;
        Object.assign(pose, { handR: [-0.42 + w, s.chest + 0.02, 0.5 + w], elbowR: [-0.55, s.chest - 0.12, 0.42], handL: [0.45, s.crown - 0.15, -0.14], elbowL: [0.25, s.chest - 0.05, -0.32] });
        lean(-0.1, 0.12);
        return { ...a, firm: 2.2, spin: 0.4 };
      }
      if (stance === 'dizzy') {
        const w = Math.sin(time * 7);
        arms([0.12, s.chest - 0.35, 0.4 + w * 0.08]);
        pose.head[2] += w * 0.16;
        pose.chest[2] += w * 0.07;
        lean(-0.08);
        return { ...a, firm: 0.8 };
      }
      if (stance === 'stick' || stance === 'windup') {
        const up = stance === 'windup';
        Object.assign(pose, { handR: up ? [-0.3, s.chest + 0.1, 0.55] : [0.45, s.chest - 0.35, 0.22], elbowR: up ? [-0.25, s.chest, 0.6] : [0.12, s.chest - 0.3, 0.42], handL: up ? [0.15, s.chest, 0.25] : [0.3, s.chest - 0.1, -0.12] });
        lean(0.2, 0.08);
        return a;
      }
      if (stance === 'keeper') {
        arms([0.35, s.chest - 0.25, 0.6], [0.1, s.chest - 0.2, 0.5]);
        lean(0.2, 0.14);
        return { ...a, firm: 1.8 };
      }
      if (stance === 'lift') {
        arms([0.22, s.crown + 0.35, 0.18], [0.25, s.crown - 0.1, 0.4]);
        if (p.ground) lean(0, 0.1);
        return { ...a, firm: 2 };
      }
      if (stance === 'dribble') {
        const k = Math.abs(Math.sin(time * 8.5));
        Object.assign(pose, { handR: [0.5, lerp(s.hip - 0.1, s.chest - 0.1, k), 0.4], elbowR: [0.15, s.chest - 0.25, 0.5], handL: [0.35, s.chest - 0.15, -0.45] });
        lean(0.16, 0.1);
        return a;
      }
      if (stance === 'duck') {
        const w = Math.sin(time * 13) * 0.07;
        arms([0.42 + w, 0.3 + w, 0.14], [0.3, 0.5, 0.36]);
        lean(0.32, 0.42);
        return { ...a, firm: 2 };
      }
      if (stance === 'cock') {
        Object.assign(pose, { handR: [-0.35, s.crown + 0.25, 0.42], elbowR: [-0.25, s.chest + 0.2, 0.55], handL: [0.55, s.chest + 0.15, -0.2], elbowL: [0.28, s.chest, -0.36] });
        lean(-0.14);
        return { ...a, firm: 1.6 };
      }
      if (!p.ground) {
        // Winding up; at the net both arms go up by themselves.
        if (stance === 'wall') arms([0.28, s.crown + 0.6, 0.24], [0.15, s.crown + 0.15, 0.3]);
        else Object.assign(pose, { handR: [-0.3, s.crown + 0.35, 0.35], elbowR: [-0.15, s.crown, 0.5], handL: [0.5, s.crown + 0.3, -0.25], elbowL: [0.25, s.crown, -0.35] });
      } else if (ready) {
        arms([0.5, s.chest - 0.3, 0.2], [0.15, s.chest - 0.28, 0.36]);
        lean(0.12, 0.09);
      }
  }
  return a;
}

/** On skis or on a bike. `load`: how far a blow is charged. */
export function ride(p: Athlete & { steer: number; tuck: number; stunt: { t: number; n: number } | null; power: number | null; home: unknown }, time: number, kind: 'ski' | 'bike', cheer: boolean, load: number): Aim {
  if (p.state === 'down' || cheer) return aim(p, time, cheer, false);
  const own = p.act && (p.act.move === 'shove' || p.act.move === 'whack') ? p.act : null;
  const a = fightAim({ ...p, vx: 0, vz: 0, air: 0, state: 'free', act: own || !p.act ? null : { ...p.act, move: p.act.move as 'punch', long: 9, done: true, hit: new Set() } }, time, false);
  // The specials look the same everywhere.
  if (p.act && !own && ['tauchen', 'flatter', 'rutschen', 'zunge'].includes(p.act.move)) return a;
  const s = sizes(p.char);
  const { pose } = a;
  const bike = kind === 'bike';
  const low = bike ? 0.1 + p.tuck * 0.12 : 0.16 + p.tuck * 0.16;
  const fro = bike ? 0.24 + p.tuck * 0.12 : 0.16 + p.tuck * 0.26;
  const jolt = p.ground ? Math.sin(time * 23 + p.who.id) * 0.012 : 0;
  // Into the bend.
  const side = p.steer * 0.2;
  pose.hip = [bike ? -0.16 : -0.1, s.hip - low + jolt, -side * 0.4];
  pose.chest = [fro * 0.6, s.chest - low * 1.2 + jolt, side * 0.5];
  pose.head = [fro + 0.08, s.crown - low * 1.5 + jolt, side];
  if (bike) {
    const w = p.ground && p.tuck < 0.5 && !p.home ? time * 11 + p.who.id : 0;
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      const foot: P3 = [0.05 + Math.cos(w + (k > 0 ? Math.PI : 0)) * 0.14, 0.02 + Math.sin(w + (k > 0 ? Math.PI : 0)) * 0.14, k * 0.2];
      pose[`foot${n}`] = foot;
      pose[`knee${n}`] = [0.24, foot[1] + s.thigh + 0.06, k * 0.22];
      pose[`hand${n}`] = [0.6, s.chest - 0.24, k * 0.34];
      pose[`elbow${n}`] = [0.28, s.chest - 0.2, k * 0.46];
    }
  } else {
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      pose[`foot${n}`] = [0, 0.08, k * 0.2];
      pose[`knee${n}`] = [0.2, s.hip - s.thigh - low * 0.3, k * 0.2];
      pose[`hand${n}`] = p.tuck > 0.5 ? [0.45, s.chest - 0.3, k * 0.16] : [0.36, s.chest - 0.36, k * 0.42];
      pose[`elbow${n}`] = [0.1, s.chest - 0.34, k * 0.42];
    }
  }
  const lift = bike ? 0.44 : 0.05;
  const [n, k] = p.chain % 2 === 1 ? (['L', -1] as const) : (['R', 1] as const);
  if (own) {
    const t = own.t / own.long;
    const out = own.move === 'whack' ? lerp(0, 1, t / 0.3) : pulse(t, 0.25, 0.5, 0.5);
    pose[`hand${n}`] = own.move === 'whack' ? [0.25, lerp(s.crown + 0.6, s.chest - 0.1, out), k * lerp(0.2, 1.05, out)] : [0.15, s.chest, k * lerp(0.3, 1.05, out)];
    pose[`elbow${n}`] = [0.05, s.chest + 0.05, k * lerp(0.35, 0.6, out)];
    pose.chest[2] += k * 0.15 * out;
    pose.head[2] += k * 0.12 * out;
    return { ...a, lift, firm: 2.4 };
  }
  if (load > 0) {
    pose.handR = [-0.15 + Math.sin(time * 38) * 0.02, s.crown + 0.45 * load + 0.1, 0.42];
    pose.elbowR = [-0.12, s.chest + 0.25, 0.5];
  }
  if (!p.ground && p.stunt?.t) return { ...a, lift, firm: 1.6, pitch: -Math.min(1, p.stunt.t / 0.62) * Math.PI * 2 };
  return { ...a, lift, firm: 1.7 };
}

/** From the board into the water. */
export function plunge(p: Athlete & { place: string; tilt: number; tuck: number; turn: number; way: number; twist: number; wet: number }, time: number, cheer: boolean): Aim {
  const own = p.act?.move === 'shove' ? p.act : null;
  const a = fightAim({ ...p, vx: 0, vz: 0, air: 0, state: 'free', act: null }, time, false);
  const s = sizes(p.char);
  const { pose } = a;
  const side = p.tilt;
  if (p.place === 'water') {
    // Treading water, or waving.
    const w = Math.sin(time * 5 + p.who.id);
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      pose[`hand${n}`] = cheer ? [0.15, s.crown + 0.45 + Math.sin(time * 9 + k) * 0.15, k * 0.4] : [0.35 + w * k * 0.12, s.chest + 0.05, k * 0.62];
      pose[`elbow${n}`] = [0.15, s.chest + 0.02, k * 0.45];
      pose[`foot${n}`] = [w * k * 0.2, 0.05, k * 0.18];
    }
    return { ...a, firm: 1.6, pitch: p.turn ? p.turn * p.way : 0 };
  }
  if (p.place === 'board') {
    // Arms out to both sides, and they row when it gets close.
    const row = Math.sin(time * 14) * Math.min(1, Math.abs(side) * 2) * 0.3;
    pose.chest[2] += side * 0.24;
    pose.head[2] += side * 0.42;
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      pose[`hand${n}`] = [0.12, s.chest + 0.08 + row * k - side * k * 0.3, k * 0.7 + side * 0.2];
      pose[`elbow${n}`] = [0.05, s.chest + 0.02, k * 0.45 + side * 0.15];
    }
    if (own) {
      const k = p.chain % 2 === 1 ? -1 : 1;
      const n = k < 0 ? 'L' : 'R';
      const out = pulse(own.t / own.long, 0.25, 0.5, 0.5);
      pose[`hand${n}`] = [0.15, s.chest, k * lerp(0.4, 1.35, out)];
      pose[`elbow${n}`] = [0.05, s.chest + 0.05, k * lerp(0.35, 0.75, out)];
      pose.head[2] += k * 0.25 * out;
      pose.chest[2] += k * 0.2 * out;
    }
    return { ...a, firm: 1.8 };
  }
  const t = p.tuck;
  const mix = (x: P3, y: P3): P3 => [lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)];
  // Stretched like an arrow, or knees at the chin.
  pose.chest = mix([0, s.chest, side * 0.2], [0.16, s.chest - 0.08, 0]);
  pose.head = mix([0, s.crown, side * 0.35], [0.36, s.crown - 0.24, 0]);
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    pose[`hand${n}`] = mix([0.06, s.crown + 0.62, k * 0.1 + side * 0.4], [0.55, s.hip + 0.02, k * 0.2]);
    pose[`elbow${n}`] = mix([0.04, s.crown + 0.12, k * 0.3 + side * 0.3], [0.32, s.chest - 0.2, k * 0.42]);
    pose[`knee${n}`] = mix([0, s.hip - s.thigh, k * 0.1 - side * 0.15], [0.48, s.hip + 0.1, k * 0.17]);
    pose[`foot${n}`] = mix([-0.05, 0, k * 0.08 - side * 0.35], [0.36, s.hip - 0.3, k * 0.15]);
  }
  return { ...a, firm: 2.2, pitch: p.turn * p.way, twist: p.twist * Math.PI * 2 };
}
