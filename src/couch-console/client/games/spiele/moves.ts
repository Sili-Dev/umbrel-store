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

/** On a bike. */
export function ride(p: Athlete & { steer: number; tuck: number; stunt: { t: number; n: number } | null; hard: boolean; home: unknown }, time: number, cheer: boolean): Aim {
  if (p.state === 'down' || cheer) return aim(p, time, cheer, false);
  const a = fightAim({ ...p, vx: 0, vz: 0, air: 0, state: 'free', act: p.act && { ...p.act, move: p.act.move as 'punch', long: 9, done: true, hit: new Set() } }, time, false);
  // The specials look the same everywhere.
  if (p.act && ['tauchen', 'flatter', 'rutschen', 'zunge'].includes(p.act.move)) return a;
  const s = sizes(p.char);
  const { pose } = a;
  // Standing on the pedals, swinging from side to side
  const sway = p.hard ? Math.sin(time * 19 + p.who.id) * 0.13 : 0;
  const low = p.hard ? 0 : 0.1 + p.tuck * 0.12;
  const fro = p.hard ? 0.34 : 0.24 + p.tuck * 0.12;
  const jolt = p.ground ? Math.sin(time * 23 + p.who.id) * 0.012 : 0;
  // Into the bend.
  const side = p.steer * 0.2;
  pose.hip = [p.hard ? 0 : -0.16, s.hip - low + jolt, -side * 0.4 + sway * 0.6];
  pose.chest = [fro * 0.6, s.chest - low * 1.2 + jolt, side * 0.5 + sway];
  pose.head = [fro + 0.08, s.crown - low * 1.5 + jolt, side + sway * 0.7];
  const w = p.ground && p.tuck < 0.5 && !p.home ? time * (p.hard ? 19 : 11) + p.who.id : 0;
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    const foot: P3 = [0.05 + Math.cos(w + (k > 0 ? Math.PI : 0)) * 0.14, 0.02 + Math.sin(w + (k > 0 ? Math.PI : 0)) * 0.14, k * 0.2];
    pose[`foot${n}`] = foot;
    pose[`knee${n}`] = [0.24, foot[1] + s.thigh + 0.06, k * 0.22];
    pose[`hand${n}`] = [0.6, s.chest - 0.24, k * 0.34];
    pose[`elbow${n}`] = [0.28, s.chest - 0.2, k * 0.46];
  }
  if (!p.ground && p.stunt?.t) return { ...a, lift: 0.44, firm: 1.6, pitch: -Math.min(1, p.stunt.t / 0.62) * Math.PI * 2 };
  return { ...a, lift: 0.44, firm: 1.7 };
}

/** On skis over kickers and rails, or waiting in the lift. */
export function freeride(p: Athlete & { place: string; steer: number; tuck: number; crouch: number | null; on: unknown; tilt: number; flip: number; way: number; whirl: number; grabbing: boolean; small: boolean; duck: number }, time: number, cheer: boolean): Aim {
  if (p.state === 'down') return aim(p, time, false, false);
  const s = sizes(p.char);
  if (p.place === 'lift') {
    const act = p.act && { ...p.act, move: 'punch' as const, long: 9, done: true, hit: new Set<never>() };
    const a = fightAim({ ...p, vx: 0, vz: 0, air: 0, state: 'free', act }, time, cheer);
    const w = Math.sin(time * 2.2 + p.who.id * 2);
    a.pose.hip = [-0.1, s.hip, 0];
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      a.pose[`knee${n}`] = [0.36, s.hip - 0.02, k * 0.17];
      a.pose[`foot${n}`] = [0.42 + w * k * 0.09, s.hip - s.thigh - 0.12, k * 0.17];
    }
    return a;
  }
  const a = fightAim({ ...p, vx: 0, vz: 0, air: 0, state: 'free', act: null }, time, cheer);
  if (cheer) return a;
  const { pose } = a;
  const load = p.crouch === null ? 0 : Math.min(1, p.crouch / 0.4);
  const flying = !p.ground && !p.on;
  const low = flying ? (p.small ? 0.2 : 0.06) : 0.14 + p.tuck * 0.14 + load * 0.16;
  const fro = flying ? 0.08 : 0.14 + p.tuck * 0.24;
  const side = p.on ? p.tilt * 0.55 : p.steer * 0.2;
  const jolt = p.ground ? Math.sin(time * 23 + p.who.id) * 0.012 : 0;
  pose.hip = [-0.1, s.hip - low + jolt, -side * 0.3];
  pose.chest = [fro * 0.6, s.chest - low * 1.2 + jolt, side * 0.5];
  pose.head = [fro + 0.08, s.crown - low * 1.5 + jolt, side];
  const row = p.on ? Math.sin(time * 15) * Math.min(1, Math.abs(p.tilt) * 1.6) * 0.3 : 0;
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    pose[`foot${n}`] = [0, flying && p.small ? 0.22 : 0.06, k * (p.on ? 0.3 : 0.2)];
    pose[`knee${n}`] = [0.22, s.hip - s.thigh - low * 0.3, k * 0.22];
    pose[`hand${n}`] = p.on || (flying && !p.small) ? [0.12, s.chest + 0.1 + row * k, k * 0.72] : p.tuck > 0.5 || p.small ? [0.45, s.chest - 0.32, k * 0.16] : [0.34 - load * 0.5, s.chest - 0.34, k * 0.44];
    pose[`elbow${n}`] = p.on || (flying && !p.small) ? [0.05, s.chest + 0.04, k * 0.46] : [0.1 - load * 0.2, s.chest - 0.32, k * 0.44];
  }
  if (p.grabbing && flying) {
    // One hand at the ski, the other one up
    pose.footR = [-0.1, 0.34, 0.24];
    pose.kneeR = [0.36, s.hip - 0.05, 0.3];
    pose.handR = [-0.02, 0.42, 0.4];
    pose.elbowR = [0.05, s.hip + 0.05, 0.5];
    pose.handL = [0, s.crown + 0.35, -0.5];
  }
  if (p.glide) for (const [n, k] of [['L', -1], ['R', 1]] as const) pose[`hand${n}`] = [0, s.chest + 0.1 + Math.sin(time * 40) * 0.4, k * 0.95];
  return { ...a, lift: 0.05, firm: 2, pitch: p.flip * p.way };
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

/** In a fat suit: legs apart, arms beside the belly. */
export function squat(p: Athlete & { roll: number; brace: number | null; dash: unknown; where: string }, time: number, cheer: boolean, load: number): Aim {
  const s = sizes(p.char);
  const special = p.act && !['belly', 'throw'].includes(p.act.move) ? p.act : null;
  const thrown = p.act?.move === 'throw' ? { ...p.act, move: 'punch' as const } : null;
  const act = special ?? thrown;
  const a = fightAim({ ...p, state: 'free', act: act && { ...act, move: act.move as 'punch', long: 9, done: true, hit: new Set() } }, time, cheer);
  const { pose } = a;
  if (p.state === 'down') {
    // A ball with arms and legs
    const w = (n: number) => Math.sin(time * 17 + n * 2) * 0.12;
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      pose[`hand${n}`] = [0.1 + w(k), s.chest + 0.05 + w(k + 5), k * 0.85];
      pose[`elbow${n}`] = [0.05, s.chest, k * 0.6];
      pose[`knee${n}`] = [0.12, s.hip - s.thigh, k * 0.34];
      pose[`foot${n}`] = [0.1 + w(k + 2), 0.02, k * 0.42];
    }
    return { ...a, pitch: p.roll, lift: 0.62 - s.hip, firm: 1.6 };
  }
  if (cheer || act) return a;
  const low = p.brace !== null ? 0.17 : 0.07 + load * 0.12;
  for (const n of ['hip', 'chest', 'head'] as const) pose[n][1] -= low;
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    pose[`foot${n}`][2] = k * 0.32;
    pose[`knee${n}`][2] = k * 0.36;
    pose[`hand${n}`] = [0.3, s.chest - 0.12 - low, k * 0.72];
    pose[`elbow${n}`] = [0.05, s.chest - 0.02 - low, k * 0.58];
  }
  if (p.brace !== null) {
    // Palms out
    const k = Math.min(1, p.brace / 0.08);
    for (const [n, side] of [['L', -1], ['R', 1]] as const) {
      pose[`hand${n}`] = [lerp(0.3, 0.86, k), s.chest, side * 0.26];
      pose[`elbow${n}`] = [lerp(0, 0.45, k), s.chest - 0.08, side * 0.46];
      pose[`foot${n}`][0] = side * 0.2;
    }
    pose.chest[0] += 0.12;
    pose.head[0] += 0.2;
    return { ...a, firm: 2.4 };
  }
  if (p.act?.move === 'belly') {
    const k = pulse(p.act.t, 0.06, 0.26, 0.2);
    for (const [n, side] of [['L', -1], ['R', 1]] as const) pose[`hand${n}`] = [lerp(0.2, -0.45, k), s.chest + 0.2, side * 0.72];
    pose.hip[0] += 0.24 * k;
    pose.chest[0] += 0.12 * k;
    return { ...a, firm: 2.4, lift: 0.16 * k };
  }
  if (load > 0) {
    const w = Math.sin(time * 38) * 0.02 * load;
    for (const [n, side] of [['L', -1], ['R', 1]] as const) pose[`hand${n}`] = [-0.25 * load + w, s.chest - 0.1, side * 0.74];
    pose.chest[0] -= 0.14 * load;
    pose.head[0] -= 0.1 * load;
    return { ...a, firm: 2 };
  }
  return a;
}

/** In a bob, beside it, or behind it. */
export function sled(p: Athlete & { where: string; lean: number; duck: boolean; roll: number }, time: number, cheer: boolean, speed: number): Aim {
  const s = sizes(p.char);
  const kind = p.act?.move ?? '';
  if (p.where === 'spill') return aim({ ...p, act: null }, time, false, false);
  if (p.where === 'push') {
    const a = fightAim({ ...p, vx: speed, vz: 0, act: null }, time, false);
    const k = kind === 'heave' ? pulse(p.act!.t, 0.08, 0.14, 0.14) : 0;
    Object.assign(a.pose, { handL: [0.6, s.chest - 0.3, -0.2], handR: [0.6, s.chest - 0.3, 0.2] });
    a.pose.chest[0] += 0.2 + k * 0.15;
    a.pose.head[0] += 0.3 + k * 0.25;
    if (kind === 'trip') a.pose.head[1] -= 0.25;
    return { ...a, firm: 2 };
  }
  const a = fightAim({ ...p, vx: 0, vz: 0, act: null, state: 'free' }, time, false);
  const { pose } = a;
  if (p.where === 'drag') {
    // Flat behind it, holding on
    for (const [n, k] of [['L', -1], ['R', 1]] as const) {
      pose[`hand${n}`] = [0.1, s.crown + 0.5, k * 0.16];
      pose[`elbow${n}`] = [0.06, s.crown + 0.1, k * 0.3];
      pose[`foot${n}`] = [Math.sin(time * 20 + k) * 0.15, 0.05, k * 0.25];
    }
    return { ...a, pitch: 1.35, lift: 0.45 - s.hip, firm: 2 };
  }
  const low = p.duck ? 0.22 : 0;
  const jolt = Math.sin(time * 27 + p.who.id) * 0.012 * Math.min(1, speed / 12);
  const seat = 0.36 + jolt;
  const side = p.lean;
  pose.hip = [-0.08, seat, side * 0.03];
  pose.chest = [0.02 + low * 0.9, seat + (s.chest - s.hip) - low * 0.7, side * 0.24];
  pose.head = [0.1 + low * 1.5, seat + (s.crown - s.hip) - low * 1.5, side * 0.5];
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    pose[`foot${n}`] = [0.42, 0.1, k * 0.17];
    pose[`knee${n}`] = [0.3, 0.42, k * 0.24];
    pose[`hand${n}`] = cheer ? [0.05, seat + s.crown - s.hip + 0.45 + Math.sin(time * 9 + k) * 0.15, k * 0.4] : [0.36, seat + 0.32 - low * 0.4, k * 0.4 + side * 0.12];
    pose[`elbow${n}`] = [0.1, seat + 0.3, k * 0.46 + side * 0.15];
  }
  if (kind === 'shove') {
    const [n, k] = p.chain % 2 === 1 ? (['L', -1] as const) : (['R', 1] as const);
    const out = pulse(p.act!.t / p.act!.long, 0.25, 0.5, 0.5);
    pose[`hand${n}`] = [0.15, seat + 0.5, k * lerp(0.4, 1.2, out)];
    pose[`elbow${n}`] = [0.05, seat + 0.5, k * lerp(0.4, 0.7, out)];
    pose.chest[2] += k * 0.16 * out;
    pose.head[2] += k * 0.2 * out;
  } else if (kind === 'flatter') {
    for (const [n, k] of [['L', -1], ['R', 1]] as const) pose[`hand${n}`] = [0, seat + 0.6 + Math.sin(time * 40) * 0.4, k * 0.95];
  }
  // Everything turns with the bob.
  const [c, r] = [Math.cos(p.roll), Math.sin(p.roll)];
  for (const n of Object.keys(pose) as (keyof typeof pose)[]) {
    const [x, h, z] = pose[n];
    pose[n] = [x, h * c - z * r, z * c + h * r];
  }
  return { ...a, firm: 2.2 };
}
