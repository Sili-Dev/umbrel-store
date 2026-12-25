import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import { ANIMALS } from './animals.ts';
import { BONES, bones, JOINTS, onHead, restPose, sizes, skin, type Bone, type Joint, type P3, type Pose } from './body.ts';
import type { Char } from './chars.ts';
import type { Fight, Fighter } from './sim.ts';

const sphere = new THREE.SphereGeometry(1, 22, 16);
const lidShape = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.33);
const SHAPES = { ball: sphere, cone: new THREE.ConeGeometry(1, 1, 18), box: new THREE.BoxGeometry(1, 1, 1) };
const soft = (color: THREE.ColorRepresentation, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });

function part(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, at: P3, scale: P3 | number, turn: P3 = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(...at);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  mesh.rotation.set(...turn);
  mesh.castShadow = true;
  to.add(mesh);
  return mesh;
}

/** Eyes, beaks, horns, teeth: whatever is not soft. Placed in the resting pose. */
function face(c: Char, head: THREE.Group, trunk: THREE.Group) {
  const an = ANIMALS[c.id]!;
  const s = sizes(c);
  const r = s.radius;
  const paints = new Map<string, THREE.Material>();
  const paint = (color: string, rough?: number) => paints.get(color) ?? paints.set(color, soft(color, rough)).get(color)!;
  for (const x of an.hard) {
    const k = x.on === 'head' ? r : 1;
    part(x.on === 'head' ? head : trunk, SHAPES[x.shape], paint(x.color, 0.35), [x.at[0] * k, x.at[1] * k + (x.on === 'head' ? 0 : s.hip), x.at[2] * k], [x.size[0] * k, x.size[1] * k, x.size[2] * k], x.turn);
  }
  const eyes: THREE.Group[] = [];
  const awake: THREE.Object3D[] = [];
  const crosses: THREE.Object3D[] = [];
  const e = an.eyes;
  for (const k of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(e.at[0] * r, e.at[1] * r, e.at[2] * r * k);
    // They look a little outwards.
    eye.rotation.y = -k * 0.35;
    eye.scale.setScalar(e.r * r);
    part(eye, sphere, paint('#ffffff', 0.15), [0, 0, 0], 1);
    const pupil = part(eye, sphere, paint('#17131c', 0.15), [0.62, 0.02, -k * 0.1], [0.46, 0.56, 0.5]);
    const gleam = part(eye, sphere, paint('#ffffff'), [1.02, 0.3, -k * 0.1 + 0.14], 0.13);
    const lid = part(eye, lidShape, paint(e.lid), [0, 0, 0], 1.12, [-k * e.tilt, 0, -0.2]);
    awake.push(pupil, gleam, lid);
    for (const w of [-1, 1]) crosses.push(part(eye, SHAPES.box, paint('#17131c'), [0.95, 0, 0], [0.16, 1.5, 0.3], [w * 0.8, 0, 0]));
    head.add(eye);
    eyes.push(eye);
  }
  if (an.mouth) {
    const m = an.mouth;
    const line = Array.from({ length: 13 }, (_, i) => {
      const w = (i / 6 - 1) * m.wide;
      const [x, y, z] = onHead(c, m.y + m.smile * (i / 6 - 1) ** 2, w);
      return new THREE.Vector3(x, y - s.crown, z);
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 32, 0.05 * r, 6), paint(m.color));
    head.add(tube);
  }
  return { eyes, awake, crosses, size: e.r * r };
}

/** The fur, and over it the wrestling suit in the colour of the player. */
function suit(c: Char, tint: THREE.Color) {
  const s = sizes(c);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  const trim = tint.clone().lerp(new THREE.Color('#ffffff'), 0.75);
  m.onBeforeCompile = (p) => {
    Object.assign(p.uniforms, { uTint: { value: tint }, uTrim: { value: trim }, uBody: { value: new THREE.Vector4(s.hip, s.chest, s.shoulder, s.g) } });
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    p.fragmentShader = p.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nuniform vec3 uTint;\nuniform vec3 uTrim;\nuniform vec4 uBody;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float hip = uBody.x, chest = uBody.y, g = uBody.w;
          float z = abs(vRest.z);
          // Below the arms, and not on the tail.
          float trunk = step(z, uBody.z + 0.13) * step(-0.33 * g, vRest.x) * step(vRest.y, chest + 0.24);
          float neckline = chest - 0.13 + smoothstep(0.03, 0.12, z / g) * 0.08;
          float straps = 1.0 - smoothstep(0.045, 0.055, abs(z - 0.125 * g));
          float low = hip - 0.17 + z * 0.12;
          float body = step(low, vRest.y) * max(step(vRest.y, neckline), straps);
          float edge = max(step(vRest.y, low + 0.045), step(neckline - 0.045, vRest.y) * (1.0 - straps));
          float belt = 1.0 - smoothstep(0.042, 0.05, abs(vRest.y - hip - 0.1));
          vec3 cloth = mix(uTint, uTrim, max(edge, belt));
          diffuseColor.rgb = mix(diffuseColor.rgb, cloth, trunk * body);
          float wrist = uBody.z + 0.36;
          float band = 1.0 - smoothstep(0.05, 0.06, abs(z - wrist));
          float isArm = step(chest - 0.25, vRest.y) * step(vRest.y, chest + 0.2) * step(-0.24, vRest.x) * step(vRest.x, 0.24);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint, band * isArm);
        }`);
  };
  return m;
}

const v = (p: P3) => new THREE.Vector3(...p);
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
/** Up fast, then down again: 0 → 1 → 0. */
const pulse = (t: number, a: number, b: number, c: number) => (t < a ? t / a : t < b ? 1 : Math.max(0, 1 - (t - b) / c));

/** Drawn a little larger than they are, so that one sees them from the sofa. */
const LARGE = 1.18;

/** A fighter as one sees it: a skin on joints that are pulled towards a pose by springs. */
export class Figure {
  group = new THREE.Group();
  private c: Char;
  private rest: Record<Bone, [P3, P3]>;
  private bones = BONES.map(() => new THREE.Bone());
  private at: Record<Joint, { p: THREE.Vector3; v: THREE.Vector3; goal: THREE.Vector3 }>;
  private face: ReturnType<typeof face>;
  private head = new THREE.Group();
  private trunk = new THREE.Group();
  private stars = new THREE.Group();
  private tongue: THREE.Group;
  private walk = 0;
  private fresh = true;
  private scale = LARGE;
  private flash = 0;
  private body: THREE.SkinnedMesh;
  private skinMat: THREE.MeshStandardMaterial;
  /** Where the right hand is, for what it holds. */
  hand = new THREE.Object3D();

  constructor(c: Char, color: number | string) {
    this.c = c;
    const tint = new THREE.Color(typeof color === 'number' ? pawnHex(color) : color);
    this.skinMat = suit(c, tint);
    this.rest = bones(c, restPose(c), [0, 0, 1]);
    const inverse = BONES.map((n) => new THREE.Matrix4().makeTranslation(...this.rest[n][0]).invert());
    this.body = new THREE.SkinnedMesh(skin(c), this.skinMat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.body.frustumCulled = false;
    for (const b of this.bones) b.matrixAutoUpdate = false;
    this.body.add(...this.bones);
    this.body.bind(new THREE.Skeleton(this.bones, inverse), new THREE.Matrix4());
    this.group.add(this.body, this.hand, this.stars);
    // Bone matrices start at the joint; the clothes are placed relative to that.
    this.face = face(c, this.head, this.trunk);
    this.trunk.position.y = -this.rest.belly[0][1];
    this.bones[BONES.indexOf('skull')]!.add(this.head);
    this.bones[BONES.indexOf('belly')]!.add(this.trunk);
    const star = soft('#ffd02e');
    for (let i = 0; i < 4; i++) part(this.stars, new THREE.OctahedronGeometry(0.1), star, [Math.cos((i * Math.PI) / 2) * 0.45, 0, Math.sin((i * Math.PI) / 2) * 0.45], 1);
    this.tongue = new THREE.Group();
    const pink = soft('#ff6f8e', 0.25);
    part(this.tongue, new THREE.CylinderGeometry(0.075, 0.1, 1, 12).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), pink, [0, 0, 0], 1);
    part(this.tongue, sphere, pink, [1, 0, 0], 0.17);
    this.group.add(this.tongue);
    this.at = Object.fromEntries(JOINTS.map((j) => [j, { p: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3() }])) as typeof this.at;
  }

  /** Where the mouth is, or the end of the trunk. */
  mouth(out: THREE.Vector3) {
    const far = this.c.id === 'moni' ? [2.45, -1.15] : [0.95, -0.25];
    return this.head.localToWorld(out.set(far[0]! * sizes(this.c).radius, far[1]! * sizes(this.c).radius, 0));
  }
  hit() {
    this.flash = 0.12;
  }
  top(out: THREE.Vector3) {
    return out.copy(this.at.head.p).setY(this.at.head.p.y + (sizes(this.c).radius * ANIMALS[this.c.id]!.tall + 0.18) * this.scale);
  }

  /** The pose the body would like to be in: forward, up, right of the feet. */
  private pose(f: Fighter, dt: number, time: number, cheer: boolean): { pose: Pose; pitch: number; spin: number; lift: number; firm: number } {
    const s = sizes(this.c);
    const speed = Math.hypot(f.vx, f.vz);
    const a = f.act;
    let [pitch, spin, lift, firm] = [0, 0, 0, 1];
    if (f.ground) this.walk += Math.min(speed, 8) * dt * 2.1;
    const w = this.walk;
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
      arms([flail(1), s.chest - 0.1, 0.62]);
      pose.footL = [flail(2), 0.05, -0.2];
      pose.footR = [flail(4), 0.05, 0.2];
      return { pose, pitch: 1.5, spin: -Math.PI / 2, lift: -s.hip + 0.15, firm: 0.6 };
    }
    if (f.state === 'ko' || f.state === 'down') {
      arms([0, s.chest + 0.15, 0.62]);
      pose.footL = [0.05, 0.08, -0.3];
      pose.footR = [-0.05, 0.08, 0.3];
      const up = f.state === 'down' && f.ground && f.t < 0.3;
      return { pose, pitch: up ? -0.7 : f.ground ? -1.5 : -1.5 - f.air * 6, spin, lift: up ? -0.2 : f.ground ? -s.hip + 0.24 * s.g : 0, firm: 0.3 };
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

  update(f: Fighter, fight: Fight, dt: number, time: number) {
    const out = f.state === 'out';
    this.group.visible = !out || f.y > fight.arena.deep - 6;
    if (!this.group.visible) return;
    this.scale += ((f.giant ? 1.6 : LARGE) - this.scale) * Math.min(1, dt * 8);
    const s = this.scale;
    const { pose, pitch, spin, lift, firm } = this.pose(f, dt, time, fight.over && fight.winner === f);
    const yaw = f.heading + spin;
    const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
    const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
    const mid = sizes(this.c).hip;

    // Springs. A knocked-out body has slack ones.
    const steps = 2;
    const h = Math.min(dt, 0.034) / steps;
    const k = 230 * firm;
    const d = 2 * Math.sqrt(k) * (firm < 0.5 ? 0.75 : 0.5);
    for (const j of JOINTS) {
      const q = this.at[j];
      const [fx, up, rt] = pose[j];
      const y0 = up - mid;
      const fwd = fx * cp + y0 * sp;
      const y = mid + lift + y0 * cp - fx * sp;
      const goal = new THREE.Vector3(f.x + (fwd * cy - rt * sy) * s, f.y + y * s, f.z + (fwd * sy + rt * cy) * s);
      if (this.fresh || goal.distanceToSquared(q.p) > 36) {
        q.p.copy(goal);
        q.v.set(0, 0, 0);
        q.goal.copy(goal);
      }
      const move = goal.clone().sub(q.goal).divideScalar(Math.max(dt, 0.001)).multiplyScalar(0.8);
      for (let n = 0; n < steps; n++) {
        const at = q.goal.clone().lerp(goal, (n + 1) / steps);
        q.v.addScaledVector(at.sub(q.p), k * h).addScaledVector(move.clone().sub(q.v), Math.min(1, d * h));
        q.p.addScaledVector(q.v, h);
      }
      q.goal.copy(goal);
      if (f.ground && !fight.under(f)) {
        const low = f.ground.top + (j === 'head' ? 0.26 : j === 'chest' || j === 'hip' ? 0.2 : 0.07) * s;
        if (q.p.y < low) {
          q.p.y = low;
          q.v.y = Math.max(0, q.v.y);
        }
      }
    }
    this.fresh = false;

    // Bones from joint to joint, stretched where the joints are further apart than at rest.
    const now = bones(this.c, Object.fromEntries(JOINTS.map((j) => [j, this.at[j].p.toArray()])) as Pose, [-sy * s, 0, cy * s]);
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    BONES.forEach((n, i) => {
      const rest = v(this.rest[n][1]).sub(v(this.rest[n][0]));
      const dir = v(now[n][1]).sub(v(now[n][0]));
      const long = n === 'skull' ? 1 : Math.max(0.55, dir.length() / (rest.length() * s || 1));
      const r = rest.clone().normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(r.clone().applyQuaternion(turn), dir.normalize()).multiply(turn);
      const e = long - 1;
      // Longer is thinner, but not much.
      const thin = 1 / Math.sqrt(Math.min(1.6, Math.max(0.8, long)));
      const g = (a: number, b: number) => (a === b ? thin : 0);
      const x = 1 + e - thin;
      const m = new THREE.Matrix4().set(
        s * (g(0, 0) + x * r.x * r.x), s * x * r.x * r.y, s * x * r.x * r.z, 0,
        s * x * r.y * r.x, s * (g(1, 1) + x * r.y * r.y), s * x * r.y * r.z, 0,
        s * x * r.z * r.x, s * x * r.z * r.y, s * (g(2, 2) + x * r.z * r.z), 0, 0, 0, 0, 1);
      const b = this.bones[i]!;
      b.matrix.makeRotationFromQuaternion(q).multiply(m).setPosition(...now[n][0]);
      b.matrixWorldNeedsUpdate = true;
      if (n === 'fistR') {
        this.hand.position.set(...now[n][1]);
        this.hand.quaternion.copy(turn);
        this.hand.scale.setScalar(s);
      }
    });

    const asleep = f.state === 'ko';
    for (const x of this.face.awake) x.visible = !asleep;
    for (const x of this.face.crosses) x.visible = asleep;
    // They blink.
    for (const e of this.face.eyes) e.scale.y = this.face.size * (!asleep && (time + f.who.id * 0.7) % 3.4 < 0.1 ? 0.12 : 1);
    this.stars.visible = asleep;
    this.top(this.stars.position);
    this.stars.rotation.y = time * 5;
    this.tongue.visible = f.act?.move === 'zunge';
    if (f.act?.move === 'zunge') {
      const k = pulse(f.act.t, 0.12, 0.17, 0.3);
      this.mouth(this.tongue.position);
      this.tongue.rotation.y = -f.heading;
      const long = Math.max(0.01, 5.6 * k);
      this.tongue.children[0]!.scale.set(long, s, s);
      this.tongue.children[1]!.position.x = long;
      this.tongue.children[1]!.scale.setScalar(0.17 * s);
    }
    this.flash = Math.max(0, this.flash - dt);
    this.skinMat.emissive.setScalar(this.flash > 0 ? 0.55 : 0);
  }
}
