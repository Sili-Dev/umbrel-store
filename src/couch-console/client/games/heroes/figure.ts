import * as THREE from 'three';
import { add, box } from '../wrestle/kit.ts';
import type { HeroId } from './cast.ts';
import { bodyOf, charged, type Act, type Battle, type Fighter } from './sim.ts';

// The figures: capsules and balls on a small skeleton that is posed anew with every picture.
// In a figure +z is ahead and +y is up; the feet are at 0.

type V3 = [number, number, number];
const v = (a: V3) => new THREE.Vector3(...a);

export const skin = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.12, ...more });
/** Brighter than white, so the picture blooms there. */
export const glow = (hex: string, strength = 1.7, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(strength), fog: false, ...more });
export const ball = (g: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, s: V3 = [1, 1, 1]) => {
  const b = add(g, new THREE.SphereGeometry(r, 20, 14), m, x, y, z);
  b.scale.set(...s);
  return b;
};
export const rod = (g: THREE.Object3D, a: V3, b: V3, r: number, m: THREE.Material) => {
  const d = v(b).sub(v(a));
  const o = add(g, new THREE.CapsuleGeometry(r, d.length(), 5, 10), m);
  o.position.copy(v(a)).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(UP, d.normalize());
  return o;
};
const UP = new THREE.Vector3(0, 1, 0);

interface Build {
  suit: string;
  pants: string;
  trim: string;
  sleeve?: string;
  face?: string;
  mask?: string;
  /** Width of the shoulders, 1 is ordinary. */
  wide: number;
  metal?: number;
}
const BUILDS: Record<HeroId, Build> = {
  titan: { suit: '#1fa6a0', pants: '#16707a', trim: '#f2f4f8', mask: '#1fa6a0', wide: 1.05, metal: 0.65 },
  vanguard: { suit: '#c22a42', pants: '#3b3f58', trim: '#f2c14b', face: '#f0b68c', mask: '#c22a42', wide: 1.1 },
  thunder: { suit: '#46546a', pants: '#333c52', trim: '#e9b93c', sleeve: '#f0b68c', face: '#f0b68c', wide: 1.2 },
  gamma: { suit: '#5fc447', pants: '#e08a2c', trim: '#4fae3a', face: '#6bd052', wide: 1.6 },
  venom: { suit: '#2a2438', pants: '#221d30', trim: '#4a3f63', face: '#f0b68c', mask: '#2a2438', wide: 0.85 },
  deadeye: { suit: '#7a4c2c', pants: '#443f3c', trim: '#ff9d2e', face: '#e8ab80', wide: 0.95 },
  hex: { suit: '#a3203f', pants: '#5a1838', trim: '#ff3d6e', face: '#f3c3a4', wide: 0.85 },
  web: { suit: '#f4f1ea', pants: '#26304f', trim: '#ff7a1a', mask: '#f4f1ea', wide: 0.85 },
};
/** How somebody carries themselves. */
interface Gait {
  /** Knees bent, and bent forward, when standing and when running. */
  crouch: number;
  lean: number;
  run: number;
  /** Steps per metre, how far the legs go, how much the body bobs and sways. */
  steps: number;
  stride: number;
  bob: number;
  sway: number;
  /** Hands when standing (for a body of width 1), and how far they swing. */
  l: V3;
  r: V3;
  arms: number;
  /** Feet apart. */
  apart: number;
}
const GAITS: Record<HeroId, Gait> = {
  titan: { crouch: 0, lean: 0.02, run: 0.2, steps: 2.4, stride: 0.55, bob: 0.06, sway: 0.05, l: [-0.5, 1.02, 0.18], r: [0.5, 1.02, 0.18], arms: 0.4, apart: 1.1 },
  vanguard: { crouch: 0.08, lean: 0.1, run: 0.3, steps: 2.3, stride: 0.6, bob: 0.07, sway: 0.05, l: [-0.16, 1.28, 0.52], r: [0.5, 1.1, 0.12], arms: 0.35, apart: 1.2 },
  thunder: { crouch: 0.02, lean: 0, run: 0.22, steps: 1.9, stride: 0.66, bob: 0.1, sway: 0.12, l: [-0.56, 0.98, 0.1], r: [0.6, 1.02, 0.28], arms: 0.45, apart: 1.35 },
  gamma: { crouch: 0.14, lean: 0.34, run: 0.5, steps: 1.55, stride: 0.72, bob: 0.17, sway: 0.24, l: [-0.62, 0.52, 0.5], r: [0.62, 0.52, 0.5], arms: 0.55, apart: 1.1 },
  venom: { crouch: 0.24, lean: 0.3, run: 0.62, steps: 3.1, stride: 0.74, bob: 0.03, sway: 0.02, l: [-0.3, 1.05, 0.5], r: [0.5, 0.95, -0.18], arms: 0.16, apart: 1.5 },
  deadeye: { crouch: 0.07, lean: 0.06, run: 0.32, steps: 2.6, stride: 0.6, bob: 0.06, sway: 0.03, l: [-0.36, 1.08, 0.5], r: [0.36, 1.12, 0.16], arms: 0.3, apart: 1.25 },
  hex: { crouch: -0.03, lean: -0.05, run: 0.36, steps: 1.2, stride: 0.16, bob: 0.02, sway: 0.09, l: [-0.72, 1.12, 0.22], r: [0.72, 1.12, 0.22], arms: 0.1, apart: 0.7 },
  web: { crouch: 0.32, lean: 0.42, run: 0.5, steps: 2.9, stride: 0.7, bob: 0.2, sway: 0.05, l: [-0.42, 0.66, 0.55], r: [0.46, 0.7, 0.5], arms: 0.35, apart: 1.9 },
};
const [ARM, FORE, THIGH, SHIN] = [0.42, 0.42, 0.44, 0.46];

/** Where hands and feet want to be, and how the body stands. */
interface Pose {
  l: V3;
  r: V3;
  fl: V3;
  fr: V3;
  hip: number;
  /** Bent forward, turned, tilted. */
  lean: number;
  twist: number;
  roll: number;
  /** The whole figure tips over: 1 lies on its back, -1 flies head first. */
  tip: number;
  lift: number;
}

class Bone {
  readonly mesh: THREE.Mesh;
  private d = new THREE.Vector3();
  constructor(to: THREE.Object3D, long: number, r: number, m: THREE.Material) {
    this.mesh = add(to, new THREE.CapsuleGeometry(r, long, 5, 12), m);
  }
  put(a: THREE.Vector3, b: THREE.Vector3) {
    this.d.copy(b).sub(a);
    this.mesh.position.copy(a).addScaledVector(this.d, 0.5);
    this.mesh.quaternion.setFromUnitVectors(UP, this.d.normalize());
  }
}

/** The joint in the middle of two bones. `bend` is where elbow or knee points to. */
function joint(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, bend: THREE.Vector3, out: THREE.Vector3) {
  const d = b.clone().sub(a);
  let l = d.length();
  if (l > (l1 + l2) * 0.999) {
    d.setLength((l1 + l2) * 0.999);
    b.copy(a).add(d);
    l = d.length();
  }
  d.normalize();
  const x = (l * l + l1 * l1 - l2 * l2) / (2 * l || 1);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = bend.clone().addScaledVector(d, -bend.dot(d)).normalize();
  return out.copy(a).addScaledVector(d, x).addScaledVector(side, h);
}

const mix = (a: Pose, b: Pose, k: number) => {
  for (const n of ['l', 'r', 'fl', 'fr'] as const) for (let i = 0; i < 3; i++) a[n][i]! += (b[n][i]! - a[n][i]!) * k;
  for (const n of ['hip', 'lean', 'twist', 'roll', 'tip', 'lift'] as const) a[n] += (b[n] - a[n]) * k;
};

export class HeroFigure {
  readonly group = new THREE.Group();
  /** Turns about the hips when falling or flying. */
  private tilt = new THREE.Group();
  private torso = new THREE.Group();
  readonly head = new THREE.Group();
  readonly hand = new THREE.Group();
  private bones: Bone[] = [];
  private fists: THREE.Mesh[] = [];
  private feet: THREE.Mesh[] = [];
  private pose: Pose | null = null;
  private run = 0;
  private was = { x: 0, z: 0 };
  /** What the body feels: speed gained, curves, and the last landing. */
  private felt = { vx: 0, vz: 0, vy: 0, push: 0, bank: 0, knees: 0, knee: 0, air: false };
  /** How far something is charged, and how often a foot came down. */
  charge = 0;
  steps = 0;
  /** At the end: 1 jumps for joy, 2 claps, 3 only stands there. */
  cheer = 0;
  private wide: number;
  private id: HeroId;
  private cape: THREE.Mesh | null = null;
  private jets: THREE.Mesh[] = [];
  private tool: THREE.Object3D | null = null;
  private beam: THREE.Group;
  private halo: THREE.Mesh;
  private all: THREE.MeshStandardMaterial[] = [];
  private seen = 1;
  private flash = 0;

  constructor(id: HeroId, hex: string) {
    this.id = id;
    const b = BUILDS[id];
    this.wide = b.wide;
    const w = b.wide;
    const m = (c: string, more = {}) => {
      const s = skin(c, { metalness: b.metal ?? 0.12, emissive: c, emissiveIntensity: 0.16, ...more });
      this.all.push(s);
      return s;
    };
    const [suit, pants, trim] = [m(b.suit), m(b.pants), m(b.trim)];
    const sleeve = b.sleeve ? m(b.sleeve) : suit;
    const face = b.face ? m(b.face, { metalness: 0 }) : trim;
    const light = glow(hex);
    this.group.add(this.tilt);
    this.tilt.add(this.torso);

    const t = this.torso;
    ball(t, 0.4, suit, 0, 0.42, 0, [w * 1.05, 0.95, w * 0.72]);
    ball(t, 0.29, pants, 0, 0.02, 0, [w * 1.02, 0.8, w * 0.85]);
    ball(t, 0.12, light, 0, 0.5, 0.27 * w + 0.02, [1, 1, 0.5]);
    for (const s of [-1, 1]) ball(t, 0.17 * Math.max(1, w * 0.9), trim, s * 0.42 * w, 0.62, 0);

    const h = this.head;
    h.position.set(0, w > 1.4 ? 1 : 1.06, 0.03);
    t.add(h);
    const r = 0.36;
    ball(h, r, b.mask ? m(b.mask) : face);
    if (b.mask && b.face) ball(h, r * 0.86, face, 0, -0.07, 0.13, [0.88, 0.84, 0.84]);
    if (id === 'titan') ball(h, r * 0.84, trim, 0, -0.05, 0.12, [0.88, 0.88, 0.86]);
    const slit = id === 'titan' || id === 'web';
    const white = slit ? glow(hex, 1.5) : new THREE.MeshBasicMaterial({ color: '#e9ecf5' });
    const dark = new THREE.MeshBasicMaterial({ color: '#15131c' });
    if (id !== 'deadeye') for (const s of [-1, 1]) {
      if (id === 'web') ball(h, 0.15, dark, s * 0.15, 0.03, r * 0.85, [1, 0.8, 0.5]).rotation.z = s * 0.35;
      const e = ball(h, slit ? 0.1 : 0.085, white, s * 0.14, 0.03, r * (slit ? 1.02 : 0.94), [1, slit ? 0.55 : 1.15, 0.4]);
      e.rotation.z = slit ? s * 0.35 : 0;
      if (!slit) ball(h, 0.042, dark, s * 0.135, 0.02, r * 0.94 + 0.045);
    }
    const hair = (c: string, squash = 0, more: V3 = [1, 1, 1]) => {
      const q = add(h, new THREE.SphereGeometry(r * 1.09, 20, 14, 0, 7, 0, 1.45 - squash), m(c, { roughness: 0.8, metalness: 0 }), 0, 0.03, -0.05);
      q.rotation.x = -0.35;
      q.scale.set(...more);
      return q;
    };
    const brow = (c: string) => {
      for (const s of [-1, 1]) add(h, box(0.2, 0.06, 0.07, 0.02), m(c), s * 0.14, 0.17, r * 0.93).rotation.z = s * 0.4;
    };
    if (id === 'thunder') {
      hair('#f4f4f4');
      ball(h, 0.24, m('#f4f4f4', { roughness: 0.8 }), 0, -0.22, 0.16, [1.15, 0.95, 0.75]);
      brow('#ffffff');
      for (const s of [-1, 1]) rod(h, [s * 0.36, 0.1, 0], [s * 0.5, 0.36, -0.08], 0.05, trim);
    }
    if (id === 'gamma') {
      hair('#e8447a', 0.25);
      brow('#8f1f4a');
      for (const s of [-1, 1]) ball(t, 0.24, suit, s * 0.3, 0.6, 0.2);
    }
    if (id === 'deadeye') {
      hair('#3a2417');
      add(h, box(0.62, 0.14, 0.1, 0.04), dark, 0, 0.04, r * 0.86);
      for (const s of [-1, 1]) ball(h, 0.05, glow(hex), s * 0.14, 0.04, r * 0.86 + 0.06, [1.3, 0.6, 0.4]);
      const q = add(t, new THREE.CylinderGeometry(0.13, 0.1, 0.75, 12), m('#8c5e30'), 0.12, 0.5, -0.36);
      q.rotation.z = -0.4;
      for (let k = 0; k < 3; k++) rod(t, [0.24 + k * 0.05, 0.8, -0.36 + k * 0.05], [0.33 + k * 0.05, 1.02, -0.36 + k * 0.05], 0.02, light);
    }
    if (id === 'hex') {
      hair('#4a1828', -0.25, [1.06, 1.05, 1.1]);
      ball(h, r, this.all.at(-1)!, 0, -0.28, -0.24, [1, 1.3, 0.55]);
      const c = add(h, new THREE.TorusGeometry(0.34, 0.045, 8, 28), light, 0, 0.18, 0.02);
      c.rotation.x = 1.25;
    }
    if (id === 'venom') {
      const q = [[0, 0.16, -0.34], [0.05, 0.05, -0.62], [0, -0.35, -0.72], [0.04, -0.62, -0.6]] as V3[];
      for (let k = 0; k < 3; k++) rod(h, q[k]!, q[k + 1]!, 0.1 - k * 0.025, suit);
      const o = add(h, new THREE.TorusGeometry(0.1, 0.03, 8, 16), light, 0, 0.15, -0.37);
      o.rotation.x = 0.3;
    }
    if (id === 'web') {
      // An orange stripe from the brow to the neck, and an antenna for tingles.
      const o = add(h, new THREE.TorusGeometry(r * 0.99, 0.05, 8, 32, 3.6), trim);
      o.rotation.set(0, Math.PI / 2, 0);
      o.rotation.z = -0.55;
      for (const s of [-1, 1]) {
        rod(h, [s * 0.1, 0.33, 0], [s * 0.2, 0.58, 0.04], 0.018, trim);
        ball(h, 0.055, light, s * 0.2, 0.6, 0.04);
      }
    }
    if (id === 'titan') for (const s of [-1, 1]) ball(h, 0.09, light, s * 0.35, 0, 0, [0.5, 1, 1]);

    if (id === 'thunder' || id === 'hex') {
      const g = new THREE.PlaneGeometry(1, 1.35, 6, 8).translate(0, -0.675, 0);
      const c = m(id === 'thunder' ? '#7b3fb5' : '#7a1835', { side: THREE.DoubleSide, roughness: 0.7 });
      this.cape = add(t, g, c, 0, 0.75, -0.3 * w);
    }

    const [ra, rl] = [0.13 * Math.min(1.8, w * (w > 1.4 ? 1.1 : 1)), 0.15 * Math.min(1.5, w)];
    for (let k = 0; k < 2; k++) this.bones.push(new Bone(this.tilt, ARM, ra, sleeve), new Bone(this.tilt, FORE, ra * 0.95, sleeve), new Bone(this.tilt, THIGH, rl, pants), new Bone(this.tilt, SHIN, rl * 0.92, pants));
    const fist = id === 'gamma' ? 0.27 : 0.17;
    for (const s of [-1, 1]) {
      this.fists.push(ball(this.tilt, fist, b.sleeve || id === 'gamma' ? face : trim));
      const f = ball(this.tilt, 0.17, id === 'gamma' ? face : trim, 0, 0, 0, [w > 1.4 ? 1.3 : 1, 0.72, 1.45]);
      this.feet.push(f);
      if (id === 'titan') {
        const j = add(f, new THREE.ConeGeometry(0.13, 0.7, 12), glow('#8ff4ff', 1.8, { transparent: true, opacity: 0.85 }), 0, -0.45, 0, false);
        j.rotation.x = Math.PI;
        this.jets.push(j);
      }
      if (id === 'venom') {
        const o = add(this.fists.at(-1)!, new THREE.TorusGeometry(0.17, 0.035, 8, 20), light);
        o.rotation.x = s * 0.2;
      }
    }
    this.tool = id === 'vanguard' ? shield() : id === 'thunder' ? hammer() : id === 'deadeye' ? bow() : null;
    if (this.tool) this.hand.add(this.tool);
    this.fists[id === 'thunder' ? 1 : 0]!.add(this.hand);

    this.beam = new THREE.Group();
    const core = add(this.beam, new THREE.CylinderGeometry(0.42, 0.42, 1, 16, 1, true), glow('#ffffff', 2), 0, 0, 0.5, false);
    const outer = add(this.beam, new THREE.CylinderGeometry(0.95, 0.95, 1, 16, 1, true), glow(hex, 1.3, { transparent: true, opacity: 0.4, depthWrite: false }), 0, 0, 0.5, false);
    core.rotation.x = outer.rotation.x = Math.PI / 2;
    this.beam.visible = false;
    this.group.add(this.beam);

    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.85 * Math.max(1, w * 0.8), 0.045, 6, 40).rotateX(Math.PI / 2), glow(hex, 1.3, { transparent: true, opacity: 0.8 }));
    this.group.add(this.halo);
  }

  hit() {
    this.flash = 1;
  }

  private want(f: Fighter, time: number): Pose {
    const w = this.wide;
    const g = GAITS[this.id];
    const breathe = Math.sin(time * (this.id === 'gamma' ? 2.1 : 3) + this.group.id) * (this.id === 'gamma' ? 0.05 : 0.02);
    const apart = 0.2 * w * g.apart;
    const p: Pose = { l: [g.l[0] * w, g.l[1] + breathe, g.l[2]], r: [g.r[0] * w, g.r[1] + breathe, g.r[2]], fl: [-apart, 0.1, 0.12], fr: [apart, 0.1, -0.14], hip: 0.92 - g.crouch + breathe, lean: g.lean, twist: 0, roll: 0, tip: 0, lift: 0 };
    const speed = Math.hypot(f.vx, f.vz);
    if (f.state === 'ko' || f.state === 'out' || f.state === 'down') return { ...p, l: [-0.8 * w, 1.5, 0], r: [0.8 * w, 1.6, 0], fl: [-0.35 * w, 0.1, 0.1], fr: [0.35 * w, 0.15, 0], tip: 1, lift: 0.28 * w };
    if (f.state === 'stun') return { ...p, l: [-0.3 * w, 0.85, 0.1], r: [0.3 * w, 0.85, 0.1], roll: Math.sin(time * 26) * 0.12, lean: 0.15 };
    if (!f.air && speed > 0.6) {
      const a = this.run;
      const s = Math.min(1, speed / (f.hero!.speed * 0.9));
      const leg = (o: number): V3 => [apart * 0.8 * (o ? 1 : -1), 0.1 + Math.max(0, Math.cos(a + o * Math.PI)) * g.stride * 0.75 * s, Math.sin(a + o * Math.PI) * g.stride * s];
      const arm = (o: number, h: V3): V3 => {
        const q = Math.sin(a + (1 - o) * Math.PI) * g.arms * s;
        return [h[0] * w, h[1] + q * 0.3, h[2] + q];
      };
      Object.assign(p, { fl: leg(0), fr: leg(1), l: arm(0, g.l), r: arm(1, g.r), lean: g.lean + (g.run - g.lean) * s, twist: Math.sin(a) * 0.18 * s, roll: Math.sin(a) * g.sway * s, hip: 0.9 - g.crouch * 0.8 + Math.abs(Math.sin(a)) * g.bob * s });
      // The assassin runs with her arms trailing behind her.
      if (this.id === 'venom') Object.assign(p, { l: [-0.42, 1.15, -0.5 * s], r: [0.42, 1.15, -0.55 * s] });
    }
    // The witch hardly touches the ground.
    if (this.id === 'hex' && !f.air) {
      p.hip += 0.1 + Math.sin(time * 2.2) * 0.04;
      p.fl[1] += 0.14 + Math.sin(time * 2.2) * 0.04;
      p.fr[1] += 0.08 + Math.sin(time * 2.2) * 0.04;
      if (speed > 0.6) [p.fl[2], p.fr[2]] = [-0.3, -0.42];
    }
    if (f.air) {
      Object.assign(p, { fl: [-0.24 * w, 0.42, 0.3], fr: [0.24 * w, 0.18, -0.25], l: [-0.75 * w, 1.55, 0.15], r: [0.75 * w, 1.5, 0.15], lean: 0.15 });
      if (f.fly > 0 && this.id === 'titan') Object.assign(p, { l: [-0.4, 0.95, -0.15], r: [0.35, 1.9, 0.65], fl: [-0.15, 0.05, -0.1], fr: [0.15, 0.08, -0.15], tip: -Math.min(0.85, speed / 11) });
      if (f.fly > 0 && this.id === 'hex') Object.assign(p, { l: [-0.9, 1.5, 0.2], r: [0.9, 1.5, 0.2], fl: [-0.12, 0.05, -0.05], fr: [0.12, 0.12, -0.15] });
      if (this.id === 'web' && f.airUsed && f.vy > -6) Object.assign(p, { r: [0.35, 2.2, 0.35], l: [-0.6, 1.2, -0.2], fl: [-0.25, 0.6, 0.45], fr: [0.25, 0.3, 0.5], tip: -0.2 });
      if (this.id === 'thunder' && f.airUsed && f.vy > -6) Object.assign(p, { r: [0.4, 2, 0.7], tip: -0.45 });
      if (f.dive) Object.assign(p, { l: [-0.35 * w, 0.95, 0.55], r: [0.35 * w, 0.95, 0.55], fl: [-0.25, 0.65, -0.2], fr: [0.25, 0.65, -0.2], lean: 0.8 });
    }
    if (f.swing) {
      const s = f.swing;
      const ahead = ((s.x - f.x) * Math.cos(f.heading) + (s.z - f.z) * Math.sin(f.heading)) / Math.max(1, s.long);
      // Hangs on one arm; the legs go forward for the kick.
      Object.assign(p, { r: [0.12, 2.35, 0.1], l: [-0.65, 1.2, -0.35], fl: [-0.2, 0.45, 0.65 - ahead * 0.5], fr: [0.2, 0.3, 0.45 - ahead * 0.6], lean: -0.1, tip: -Math.max(-0.9, Math.min(0.9, ahead)) });
    }
    if (this.cheer) {
      const beat = Math.sin(time * 9 + this.group.id);
      if (this.cheer === 1) Object.assign(p, { l: [-0.55 * w, 2.15 + beat * 0.12, 0.1], r: [0.55 * w, 2.15 - beat * 0.12, 0.1], lift: Math.abs(Math.sin(time * 5)) * 0.3, lean: -0.1 });
      else if (this.cheer === 2) Object.assign(p, { l: [-0.14 - Math.abs(beat) * 0.2, 1.35, 0.6], r: [0.14 + Math.abs(beat) * 0.2, 1.35, 0.6] });
      else Object.assign(p, { l: [-0.42 * w, 1, 0.12], r: [0.42 * w, 1, 0.12], roll: Math.sin(time * 1.6) * 0.05 });
    }
    if (f.climb) {
      const a = f.y * 3.4;
      Object.assign(p, { l: [-0.35, 1.7 + Math.sin(a) * 0.3, 0.45], r: [0.35, 1.7 - Math.sin(a) * 0.3, 0.45], fl: [-0.3, 0.45 - Math.sin(a) * 0.25, 0.4], fr: [0.3, 0.45 + Math.sin(a) * 0.25, 0.4], lean: 0 });
    }
    if (f.carry) Object.assign(p, { l: [-0.5 * w, 2.15, 0.05], r: [0.5 * w, 2.15, 0.05] });
    const a = f.act;
    if (a) {
      const { swing } = bodyOf(f);
      const c = this.charge;
      const out = (a.done || !a.held) && a.t > a.hit * 0.6 && a.t < a.hit + 0.17 * swing;
      if (a.move === 'punch' && a.n) this.blow(p, a, out, w);
      if (a.move === 'force' || a.move === 'throw') {
        const both = this.id === 'titan' || this.id === 'hex' || this.id === 'gamma' || a.move === 'throw';
        if (this.id === 'deadeye') Object.assign(p, { l: [-0.12, 1.5, 0.85], r: out ? [0.4, 1.45, -0.2] : [0.05, 1.5, 0.35], twist: 0.7 });
        else if (both) Object.assign(p, { l: out ? [-0.25, 1.45, 0.95] : [-0.3, 1.9, -0.1], r: out ? [0.25, 1.45, 0.95] : [0.3, 1.9, -0.1], lean: out ? 0.2 : -0.15 });
        else if (this.id === 'vanguard') Object.assign(p, { l: out ? [-0.2, 1.4, 1] : [0.5, 1.3, 0.2], twist: out ? -0.7 : 0.9 });
        else Object.assign(p, { r: out ? [0.12, 1.5, 1] : [0.5, 1.9, -0.35], twist: out ? 0.6 : -0.6 });
      }
      if (a.move === 'finish') {
        if (this.id === 'gamma' || this.id === 'thunder') Object.assign(p, { l: out || a.done ? [-0.25, 0.6, 0.75] : [-0.3, 2.2, 0], r: out || a.done ? [0.25, 0.6, 0.75] : [0.3, 2.2, 0], lean: a.done ? 0.75 : -0.2, hip: a.done ? 0.72 : 1 });
        else if (this.id === 'venom') Object.assign(p, { fr: [0.1, 1.3, 0.85], fl: [-0.1, 0.1, 0], lean: -0.5, twist: a.t * 14 });
        else if (this.id === 'hex') Object.assign(p, { l: [-0.95, 1.7, 0.1], r: [0.95, 1.7, 0.1], lean: -0.15 });
        else Object.assign(p, { l: [-0.15, 1.4, a.done ? 1 : 0.1], r: [0.15, 1.45, a.done ? 1.02 : -0.2], lean: 0.35, fr: [0.25, 0.1, -0.5] });
      }
      if (!a.done && a.held) {
        // Drawn back further and further, until everything trembles.
        const t = c * 0.035;
        const shiver = () => (Math.random() - 0.5) * t;
        p.hip -= 0.05 + c * 0.13;
        p.twist *= 1 + c * 0.6;
        p.lean += a.move === 'punch' ? -0.12 * c : 0;
        for (const h of [p.l, p.r]) for (let k = 0; k < 3; k++) h[k]! += shiver() * 1.6;
        p.fl[2] += 0.18 * c;
        p.fr[2] -= 0.3 * c;
        p.roll += shiver();
      }
      if (a.move === 'ult') {
        if (f.beam > 0) Object.assign(p, { l: [-0.75, 1.1, -0.35], r: [0.75, 1.1, -0.35], lean: -0.12, fl: [-0.35, 0.1, 0.25], fr: [0.35, 0.1, -0.3] });
        else if (this.id === 'venom') Object.assign(p, { l: [-0.6, 1.5, 0.4 + Math.sin(a.t * 25) * 0.4], r: [0.6, 1.5, 0.4 - Math.sin(a.t * 25) * 0.4], fr: [0.2, 0.9, 0.6] });
        else Object.assign(p, { l: [-0.7 * w, 2, 0.1], r: [0.7 * w, 2.05, 0.1], lean: -0.2, hip: 0.96 });
      }
    }
    return p;
  }

  /** Everybody hits in their own way. */
  private blow(p: Pose, a: Act, out: boolean, w: number) {
    const { id } = this;
    const { n } = a;
    // The last of a row, or a charged one.
    const big = n === 3 || (a.held ?? 0) > 0.4;
    if (id === 'gamma') {
      // Wide hooks, then both fists from above.
      if (big) Object.assign(p, out || a.done ? { l: [-0.24, 0.35, 0.95], r: [0.24, 0.35, 0.95], lean: 0.85, hip: 0.68 } : { l: [-0.34, 2.35, -0.25], r: [0.34, 2.35, -0.25], lean: -0.3, hip: 1 });
      else {
        const s = n === 1 ? 1 : -1;
        const fist: V3 = out ? [-0.3 * s, 1.3, 1.05] : [1.25 * s, 1.35, -0.25];
        const rest: V3 = [-0.75 * s, 0.75, 0.35];
        Object.assign(p, { [s > 0 ? 'r' : 'l']: fist, [s > 0 ? 'l' : 'r']: rest, twist: (out ? 0.95 : -0.75) * s, lean: 0.3 });
      }
      return;
    }
    if (id === 'thunder') {
      // The hammer swings right through, last from above.
      if (big) Object.assign(p, out || a.done ? { r: [0.05, 0.5, 1], l: [-0.35, 0.85, 0.4], lean: 0.65, hip: 0.76 } : { r: [0.45, 2.3, -0.35], l: [-0.5, 1.5, 0.45], lean: -0.25, twist: -0.4 });
      else Object.assign(p, { r: n === 1 ? (out ? [-0.45, 1.25, 0.85] : [0.95, 1.55, -0.35]) : out ? [0.85, 1.4, 0.6] : [-0.55, 1.3, 0.35], l: [-0.6, 1, -0.1], twist: (out ? 0.8 : -0.8) * (n === 1 ? 1 : -1) });
      return;
    }
    if (id === 'venom') {
      // Hand, knee, and a kick at head height.
      if (big) Object.assign(p, { fr: out ? [0.1, 1.55, 0.95] : [0.3, 0.45, -0.55], l: [-0.6, 1.3, -0.2], r: [0.5, 1.2, -0.3], lean: out ? -0.75 : 0.35, twist: out ? 0.9 : -0.7, hip: 0.9 });
      else if (n === 2) Object.assign(p, { fr: out ? [0.05, 0.95, 0.85] : [0.25, 0.4, -0.2], l: [-0.4, 1.4, 0.35], r: [0.4, 1.35, 0.2], lean: out ? -0.3 : 0.2 });
      else Object.assign(p, { r: out ? [0.02, 1.35, 1.05] : [0.45, 1.25, -0.3], l: [-0.3, 1.25, 0.2], twist: out ? 0.7 : -0.6, lean: 0.3 });
      return;
    }
    if (id === 'web') {
      // Two quick ones low, then both feet.
      if (big) Object.assign(p, out ? { fl: [-0.16, 1.1, 0.95], fr: [0.16, 1.15, 0.95], l: [-0.6, 0.5, -0.45], r: [0.6, 0.5, -0.45], lean: -1.05, hip: 0.75 } : { l: [-0.4, 0.45, 0.35], r: [0.4, 0.45, 0.35], lean: 0.75, hip: 0.5 });
      else Object.assign(p, { [n === 1 ? 'r' : 'l']: out ? [0, 1.15, 1.05] : [0.45 * (n === 1 ? 1 : -1), 0.9, -0.3], twist: (out ? 0.7 : -0.5) * (n === 1 ? 1 : -1), hip: 0.66, lean: 0.45 });
      return;
    }
    if (id === 'vanguard') {
      // Fist, edge of the shield, and the shield with the whole body behind it.
      if (big) Object.assign(p, { l: out ? [-0.02, 1.4, 1.05] : [-0.1, 1.2, 0.2], r: out ? [0.4, 1.1, -0.3] : [0.2, 1.2, 0.3], lean: out ? 0.5 : -0.15, twist: out ? -0.75 : 0.55, hip: out ? 0.8 : 0.74 });
      else if (n === 2) Object.assign(p, { l: out ? [0.25, 1.45, 0.95] : [-0.9, 1.35, 0], twist: out ? -0.7 : 0.6 });
      else Object.assign(p, { r: out ? [0.05, 1.42, 1.05] : [0.55, 1.3, -0.25], l: [-0.25, 1.3, 0.4], twist: out ? 0.6 : -0.5 });
      return;
    }
    if (id === 'hex') {
      // She does not touch anybody: the air does it.
      if (big) Object.assign(p, { l: out ? [-0.3, 1.45, 1] : [-0.25, 1.3, 0.15], r: out ? [0.3, 1.45, 1] : [0.25, 1.3, 0.15], lean: out ? 0.2 : -0.25 });
      else Object.assign(p, { [n === 1 ? 'r' : 'l']: out ? [0.15 * (n === 1 ? 1 : -1), 1.55, 1] : [0.7 * (n === 1 ? 1 : -1), 1.9, -0.1], twist: (out ? 0.45 : -0.35) * (n === 1 ? 1 : -1), lean: -0.08 });
      return;
    }
    if (id === 'deadeye') {
      // With the bow across the face, then a kick to make room.
      if (big) Object.assign(p, { fr: out ? [0.05, 1, 0.95] : [0.25, 0.55, 0.1], l: [-0.6, 1.3, 0.1], r: [0.5, 1.2, -0.1], lean: out ? -0.5 : 0.15 });
      else Object.assign(p, { l: n === 1 ? (out ? [0.4, 1.4, 0.9] : [-0.9, 1.4, 0]) : out ? [-0.75, 1.4, 0.7] : [0.4, 1.35, 0.4], twist: (out ? -0.7 : 0.7) * (n === 1 ? 1 : -1) });
      return;
    }
    // The armour: straight, straight, and an uppercut with thrust.
    if (big) Object.assign(p, { r: out ? [0.12, 2.05, 0.7] : [0.4 * w, 0.7, -0.25], l: [-0.45 * w, 1.05, 0], lean: out ? -0.18 : 0.35, hip: out ? 1.02 : 0.74, twist: out ? 0.55 : -0.55 });
    else Object.assign(p, { [n === 1 ? 'r' : 'l']: out ? [0.06 * (n === 1 ? 1 : -1), 1.42, 1.08] : [0.5 * w * (n === 1 ? 1 : -1), 1.3, -0.2], twist: (out ? 0.6 : -0.4) * (n === 1 ? 1 : -1) });
  }

  /** Speeding up, braking, curves and landings go through the whole body. */
  private feel(f: Fighter, dt: number, turned: number) {
    const o = this.felt;
    const { mass } = bodyOf(f);
    const ahead = ((f.vx - o.vx) * Math.cos(f.heading) + (f.vz - o.vz) * Math.sin(f.heading)) / Math.max(dt, 0.004);
    const soft = 1 - Math.exp(-dt * 9);
    o.push += (Math.max(-28, Math.min(28, f.air ? 0 : ahead)) - o.push) * soft;
    const speed = Math.hypot(f.vx, f.vz);
    o.bank += (Math.max(-0.45, Math.min(0.45, (turned / Math.max(dt, 0.004)) * speed * 0.009)) - o.bank) * soft;
    if (o.air && !f.air && o.vy < -4) o.knee = Math.min(0.42, -o.vy * 0.022 * Math.sqrt(mass));
    o.knees += (o.knee - o.knees) * (1 - Math.exp(-dt * 30));
    o.knee *= Math.exp((-dt * 7) / mass);
    Object.assign(o, { vx: f.vx, vz: f.vz, vy: f.vy, air: f.air });
    const c = f.act && !f.act.done ? charged(f) : 0;
    this.charge = c > this.charge ? c : Math.max(c, this.charge - dt * 8);
  }

  update(f: Fighter, b: Battle, dt: number, time: number) {
    const moved = Math.hypot(f.x - this.was.x, f.z - this.was.z);
    this.was = { x: f.x, z: f.z };
    if (!f.air) {
      const before = Math.floor(this.run / Math.PI);
      this.run += Math.min(moved, 1) * GAITS[this.id].steps * (f.giant > 0 ? 0.6 : 1);
      if (Math.floor(this.run / Math.PI) !== before && f.state === 'free' && moved > dt * 2) this.steps++;
    }
    const g = this.group;
    g.visible = f.state !== 'out';
    g.position.set(f.x, f.y, f.z);
    const turn = Math.PI / 2 - f.heading;
    const d = Math.atan2(Math.sin(turn - g.rotation.y), Math.cos(turn - g.rotation.y));
    const turned = d * (1 - Math.exp(-dt * 20));
    g.rotation.y += turned;
    this.feel(f, dt, turned);
    const size = f.giant > 0 ? 1.8 : this.id === 'gamma' ? 1.12 + Math.min(0.25, f.rage / 700) : 1.05;
    g.scale.setScalar(g.scale.x + (size - g.scale.x) * (1 - Math.exp(-dt * 8)));

    const want = this.want(f, time);
    if (!this.pose) this.pose = want;
    const { mass, swing } = bodyOf(f);
    mix(this.pose, want, 1 - Math.exp((-dt * (f.act ? 34 : 17)) / (f.act ? swing : Math.sqrt(mass))));
    // The body leans into what it feels; the pose itself stays as it was.
    const p = { ...this.pose };
    if (f.state === 'free' && !f.climb) {
      p.lean += this.felt.push * 0.011;
      p.roll -= this.felt.bank;
      p.hip = Math.max(0.42, p.hip - this.felt.knees);
      p.lean += this.felt.knees * 0.9;
    }
    const w = this.wide;

    // The body turns about the hips, hands and feet are where the pose says.
    this.tilt.position.set(0, p.tip > 0 ? p.lift * p.tip : 0, 0);
    this.tilt.rotation.set(-p.tip * (p.tip > 0 ? 1.5 : -1.5) * (p.tip > 0 ? 1 : 1), 0, 0);
    if (p.tip < 0) {
      this.tilt.rotation.x = -p.tip * 1.35;
      this.tilt.position.y = 0.9 * -p.tip;
    }
    this.torso.position.set(0, p.hip, 0);
    this.torso.rotation.set(p.lean, p.twist, p.roll);
    this.torso.updateMatrix();
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(this.torso.matrix);
    const elbow = new THREE.Vector3();
    [p.l, p.r].forEach((h, k) => {
      const s = k ? 1 : -1;
      const a = at(s * 0.42 * w, 0.6, 0);
      const c = v(h);
      joint(a, c, ARM, FORE, new THREE.Vector3(s * 0.9, -0.7, -0.5), elbow);
      this.bones[k * 4]!.put(a, elbow);
      this.bones[k * 4 + 1]!.put(elbow, c);
      this.fists[k]!.position.copy(c);
    });
    [p.fl, p.fr].forEach((h, k) => {
      const s = k ? 1 : -1;
      const a = at(s * 0.17 * w, -0.02, 0);
      const c = v(h);
      joint(a, c, THIGH, SHIN, new THREE.Vector3(s * 0.15, 0, 1), elbow);
      this.bones[k * 4 + 2]!.put(a, elbow);
      this.bones[k * 4 + 3]!.put(elbow, c);
      this.feet[k]!.position.set(c.x, c.y - 0.02, c.z + 0.07);
      this.feet[k]!.rotation.x = Math.max(0, h[1] - 0.12) * 1.2;
    });
    this.head.rotation.set(-p.lean * 0.7 - (p.tip < 0 ? p.tip * -0.9 : 0), -p.twist * 0.7, Math.sin(time * 1.7 + g.id) * 0.03);
    if (p.tip < 0) this.head.rotation.x = p.tip * 0.9;

    if (this.cape) {
      const speed = Math.hypot(f.vx, f.vz);
      const pos = this.cape.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const row = Math.floor(i / 7) / 8;
        const col = (i % 7) / 6 - 0.5;
        const blow = 0.12 + Math.min(0.9, speed * 0.1 + (f.air ? Math.max(0, -f.vy) * 0.05 : 0));
        pos.setXYZ(i, col * (0.72 + row * 0.55), -row * 1.35 * (1 - blow * 0.35), -row * row * blow * 1.3 - Math.cos(col * 9 + time * 3) * 0.05 * row - Math.sin(time * 9 + row * 5) * 0.05 * row * blow * 3);
      }
      pos.needsUpdate = true;
      this.cape.geometry.computeVertexNormals();
    }
    for (const j of this.jets) {
      j.visible = f.fly > 0;
      j.scale.y = 0.8 + Math.random() * 0.6;
    }
    // Thrown things are not in the hand.
    if (this.tool) this.tool.visible = f.lost <= 0 && !b.shots.some((s) => s.by === f && (s.kind === 'shield' || s.kind === 'hammer'));
    this.beam.visible = f.beam > 0;
    if (this.beam.visible) {
      this.beam.position.set(0, 1.42, 0.35);
      const k = 1 + Math.sin(time * 60) * 0.12;
      this.beam.scale.set(k, k, 40 / g.scale.x);
    }

    // Who is invisible is only a shimmer; who was hit lights up.
    const see = f.hidden > 0 ? 0.13 : 1;
    this.seen += (see - this.seen) * (1 - Math.exp(-dt * 12));
    this.flash = Math.max(0, this.flash - dt * 7);
    const ghost = this.seen < 0.98;
    const pulse = f.safe > 0 && f.state === 'free' ? 0.35 + Math.sin(time * 22) * 0.3 : 0;
    for (const m of this.all) {
      m.transparent = ghost;
      m.opacity = this.seen;
      m.emissiveIntensity = 0.16 + this.flash * 1.6 + pulse + this.charge * (0.45 + Math.sin(time * 40) * 0.2 * this.charge) + (f.hero!.id === 'gamma' ? Math.min(0.5, f.rage / 300) : 0);
    }
    const halo = this.halo;
    halo.position.y = 0.06;
    halo.visible = f.hidden <= 0 && f.state !== 'ko';
    if (f.air) {
      const g = b.floor(f.x, f.z, f.y);
      halo.position.y = g ? (g.top - f.y) / this.group.scale.y + 0.07 : 0;
    }
  }
}

export function shield() {
  const g = new THREE.Group();
  for (const [r, c, z] of [[0.52, '#f2c14b', 0.12], [0.36, '#b3263a', 0.16], [0.17, '#ffffff', 0.2]] as const) {
    const q = add(g, new THREE.CylinderGeometry(r, r, 0.08, 6), r < 0.2 ? glow('#ff8a94', 1.4) : skin(c, { metalness: 0.6, roughness: 0.3, emissive: c, emissiveIntensity: 0.15 }), 0, 0, z);
    q.rotation.x = Math.PI / 2;
  }
  return g;
}
export function hammer() {
  const g = new THREE.Group();
  rod(g, [0, -0.15, 0], [0, 0.6, 0], 0.045, skin('#7a4a2b'));
  add(g, box(0.62, 0.36, 0.36, 0.05), skin('#aab4c8', { metalness: 0.7, roughness: 0.3, emissive: '#8f9ab5', emissiveIntensity: 0.2 }), 0, 0.72, 0);
  for (const s of [-1, 1]) add(g, box(0.05, 0.38, 0.38, 0.02), glow('#ffe14d', 1.5), s * 0.27, 0.72, 0);
  return g;
}
function bow() {
  const g = new THREE.Group();
  const b = add(g, new THREE.TorusGeometry(0.6, 0.035, 8, 24, Math.PI), glow('#ffb95e', 1.4), 0, 0, -0.05);
  b.rotation.set(0, -Math.PI / 2, Math.PI / 2, 'YXZ');
  rod(g, [0, -0.6, -0.05], [0, 0.6, -0.05], 0.01, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  return g;
}

/** A taxi, 3.4 metres long, standing on 0, front to +x. */
export function taxi() {
  const g = new THREE.Group();
  const y = skin('#ffc81f', { emissive: '#ffb000', emissiveIntensity: 0.18, metalness: 0.4 });
  const glass = skin('#202a48', { metalness: 0.8, roughness: 0.15 });
  add(g, box(3.2, 0.62, 1.5, 0.16), y, 0, 0.66, 0);
  add(g, box(1.7, 0.55, 1.32, 0.18), glass, -0.12, 1.18, 0);
  add(g, box(1.5, 0.1, 1.3, 0.04), y, -0.12, 1.46, 0);
  add(g, box(0.6, 0.2, 0.26, 0.05), glow('#fff3c0', 1.3), -0.12, 1.6, 0);
  const tyre = skin('#1b1b24', { roughness: 0.9 });
  for (const a of [-1, 1]) for (const s of [-0.72, 0.72]) add(g, new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16).rotateX(Math.PI / 2), tyre, a, 0.36, s);
  for (const s of [-0.48, 0.48]) {
    ball(g, 0.12, glow('#fff3c0', 2), 1.6, 0.7, s);
    ball(g, 0.09, glow('#ff3030', 1.6), -1.6, 0.7, s);
  }
  return g;
}
export function tank() {
  const g = new THREE.Group();
  const wood = skin('#9a5b48', { roughness: 0.8 });
  const iron = skin('#59607a', { metalness: 0.6 });
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) rod(g, [x, 0, z], [x, 1, z], 0.06, iron);
  add(g, new THREE.CylinderGeometry(1, 1, 1.7, 20), wood, 0, 1.85, 0);
  for (const y of [1.3, 1.85, 2.4]) add(g, new THREE.TorusGeometry(1.01, 0.04, 6, 28).rotateX(Math.PI / 2), iron, 0, y, 0);
  add(g, new THREE.ConeGeometry(1.15, 0.8, 20), skin('#3f3a68'), 0, 3.1, 0);
  return g;
}

/** One of her fans: a round robot of scrap with a glow stick. */
export class FanFigure {
  readonly group = new THREE.Group();
  readonly head = this.group;
  private feet: THREE.Mesh[] = [];
  private body = new THREE.Group();
  private run = 0;
  private was = { x: 0, z: 0 };
  constructor() {
    const iron = skin('#8a92ad', { metalness: 0.7, roughness: 0.35, emissive: '#5a6080', emissiveIntensity: 0.25 });
    const g = this.body;
    this.group.add(g);
    ball(g, 0.46, iron, 0, 0.78, 0, [1, 1.05, 1]);
    for (const s of [-1, 1]) ball(g, 0.1, glow('#ff4fd8', 1.8), s * 0.17, 0.9, 0.4, [1, 1.3, 0.5]);
    const t = add(g, new THREE.TorusGeometry(0.47, 0.05, 8, 24).rotateX(Math.PI / 2), glow('#ff4fd8', 1.2), 0, 0.66, 0);
    t.castShadow = false;
    rod(g, [0.45, 0.8, 0.1], [0.66, 1.3, 0.2], 0.05, glow('#ff8ae6', 1.6));
    rod(g, [-0.45, 0.8, 0.1], [-0.66, 1.2, 0.2], 0.05, iron);
    // A little magnet on the head, like hers.
    const h = add(g, new THREE.TorusGeometry(0.15, 0.05, 8, 16, Math.PI), skin('#e2203f'), 0, 1.36, 0);
    h.rotation.z = Math.PI;
    for (const s of [-1, 1]) this.feet.push(ball(this.group, 0.15, iron, s * 0.2, 0.12, 0, [1, 0.7, 1.3]));
  }
  hit() {}
  update(f: Fighter, _b: Battle, _dt: number, time: number) {
    this.run += Math.hypot(f.x - this.was.x, f.z - this.was.z) * 4;
    this.was = { x: f.x, z: f.z };
    this.group.position.set(f.x, f.y, f.z);
    this.group.rotation.y = Math.PI / 2 - f.heading;
    this.body.position.y = Math.abs(Math.sin(this.run)) * 0.1;
    this.body.rotation.x = f.act && !f.act.done ? -0.5 : f.act ? 0.6 : 0;
    this.body.rotation.z = f.state !== 'free' ? Math.sin(time * 24) * 0.2 : Math.sin(this.run) * 0.1;
    this.feet.forEach((e, k) => (e.position.z = Math.sin(this.run + k * Math.PI) * 0.2));
  }
}

/** Magna Carta herself, and the giant she builds around her. */
export class MagnaFigure {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  private diva = new THREE.Group();
  private arms: THREE.Group[] = [];
  private suit = new THREE.Group();
  private plates: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private core: THREE.Mesh;
  private orbit = new THREE.Group();
  private sparks: THREE.Mesh[] = [];
  private grown = 0;
  private all: THREE.MeshStandardMaterial[] = [];
  private flash = 0;
  private catch: { shield: THREE.Group; hammer: THREE.Group; armour: THREE.Mesh };

  constructor() {
    const m = (c: string, more = {}) => {
      const s = skin(c, { emissive: c, emissiveIntensity: 0.22, ...more });
      this.all.push(s);
      return s;
    };
    const pink = glow('#ff4fd8', 1.7);
    const d = this.diva;
    this.group.add(d, this.suit, this.orbit);
    d.scale.setScalar(1.55);
    // The gown
    const line: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) line.push(new THREE.Vector2(0.3 + (i / 14) ** 1.8 * 0.85, 1.45 - (i / 14) * 1.42));
    const gown = m('#8a24b5', { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide });
    add(d, new THREE.LatheGeometry(line, 32), gown);
    add(d, new THREE.TorusGeometry(1.14, 0.06, 8, 48).rotateX(Math.PI / 2), pink, 0, 0.05, 0, false);
    ball(d, 0.4, gown, 0, 1.6, 0, [0.95, 0.95, 0.72]);
    ball(d, 0.12, pink, 0, 1.66, 0.27, [1, 1, 0.5]);
    const face = m('#ffc9b0', { metalness: 0 });
    const glove = m('#2a2140', { roughness: 0.25 });
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.4, 1.8, 0);
      rod(arm, [0, 0, 0], [s * 0.42, 0.1, 0.05], 0.1, face);
      rod(arm, [s * 0.42, 0.1, 0.05], [s * 0.72, 0.52, 0.2], 0.105, glove);
      ball(arm, 0.17, glove, s * 0.76, 0.6, 0.23);
      const o = add(arm, new THREE.TorusGeometry(0.14, 0.03, 6, 20), pink, s * 0.6, 0.34, 0.13, false);
      o.rotation.set(1, 0, s * -0.6);
      d.add(arm);
      this.arms.push(arm);
    }
    const h = this.head;
    h.position.set(0, 2.42, 0.04);
    d.add(h);
    ball(h, 0.42, face);
    const dark = new THREE.MeshBasicMaterial({ color: '#15131c' });
    for (const s of [-1, 1]) {
      ball(h, 0.1, new THREE.MeshBasicMaterial({ color: '#f4f4ff' }), s * 0.17, 0.05, 0.38, [1, 1.15, 0.4]);
      ball(h, 0.05, dark, s * 0.16, 0.04, 0.43);
      ball(h, 0.11, m('#b04dff'), s * 0.17, 0.13, 0.36, [1.1, 0.5, 0.5]);
      const b = add(h, box(0.24, 0.05, 0.08, 0.02), dark, s * 0.18, 0.23, 0.38);
      b.rotation.z = s * 0.35;
      ball(h, 0.08, pink, s * 0.42, -0.18, 0);
    }
    ball(h, 0.1, m('#e2203f'), 0, -0.21, 0.36, [1.5, 0.6, 0.5]);
    // Her hair is a magnet.
    const red = m('#e2203f', { roughness: 0.25 });
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([v([0, 0.38, -0.08]), v([s * 0.5, 0.5, -0.08]), v([s * 0.64, 0.95, -0.08]), v([s * 0.6, 1.35, -0.08])]);
      add(h, new THREE.TubeGeometry(c, 20, 0.21, 14), red);
      add(h, new THREE.CylinderGeometry(0.22, 0.22, 0.3, 18), m('#e8eef8', { metalness: 0.7 }), s * 0.59, 1.47, -0.08);
    }
    for (let k = 0; k < 3; k++) this.sparks.push(add(h, new THREE.TorusGeometry(0.58, 0.022, 5, 20, Math.PI), pink, 0, 1.65 + k * 0.1, -0.08, false));

    // The giant: legs and a glowing core that stay, and five plates that come off.
    this.core = ball(this.suit, 1.15, glow('#ff4fd8', 1.9), 0, 4.1, 0);
    const car = (g: THREE.Object3D, x: number, y: number, z: number, r: V3) => {
      const t = taxi();
      t.position.set(x, y, z);
      t.rotation.set(...r);
      g.add(t);
    };
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      car(leg, 0, 0, 0, [0, -Math.PI / 2 + s * 0.2, 0]);
      car(leg, 0, 1.45, -0.1, [0, -Math.PI / 2 - s * 0.25, 0]);
      leg.position.x = s * 1.5;
      this.suit.add(leg);
      this.legs.push(leg);
    }
    const plate = (x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      this.suit.add(g);
      this.plates.push(g);
      return g;
    };
    const iron = m('#7f88a3', { metalness: 0.7 });
    const back = plate(0, 5, -0.7);
    car(back, 0, 0, 0, [0, 0, 0]);
    car(back, 0, -1.5, 0.1, [0, 0.12, 0]);
    for (const s of [-1, 1]) {
      const arm = plate(s * 2.2, 5.1, 0.2);
      car(arm, s * 0.6, -0.4, 0, [0, s > 0 ? 0 : Math.PI, s * 0.35]);
      car(arm, s * 2.5, -1.4, 0.7, [0.2, s > 0 ? -0.5 : Math.PI + 0.5, s * 0.9]);
      const t = tank();
      t.position.set(s * 3.4, -2.6, 1.8);
      t.rotation.set(Math.PI * 0.62, 0, s * 0.3);
      arm.add(t);
    }
    const chest = plate(0, 3.7, 1.3);
    car(chest, 0, 0, 0, [0.15, 0.04, 0]);
    const belt = plate(0, 5.1, 1.2);
    add(belt, box(4.4, 1.1, 0.3, 0.08), iron);
    add(belt, box(4, 0.75, 0.1, 0.04), glow('#ff4fd8', 1.3), 0, 0, 0.16, false);
    // In this order they fly off.
    this.plates.push(this.plates.shift()!);

    this.catch = { shield: shield(), hammer: hammer(), armour: new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), skin('#1fa6a0', { metalness: 0.7, emissive: '#1fa6a0', emissiveIntensity: 0.4 })) };
    for (const o of Object.values(this.catch)) {
      o.scale.setScalar(1.6);
      this.group.add(o);
    }
    const bits = skin('#9aa3b8', { metalness: 0.7, roughness: 0.3, emissive: '#666f8a', emissiveIntensity: 0.3 });
    for (let i = 0; i < 16; i++) {
      const o = add(this.orbit, box(0.2 + (i % 4) * 0.12, 0.14 + (i % 3) * 0.08, 0.16, 0.03), bits);
      o.userData.a = i * 0.39;
    }
  }
  hit() {
    this.flash = 1;
  }

  update(f: Fighter, b: Battle, dt: number, time: number) {
    const s = b.show!;
    const g = this.group;
    g.position.set(f.x, f.y, f.z);
    const turn = Math.PI / 2 - f.heading;
    g.rotation.y += Math.atan2(Math.sin(turn - g.rotation.y), Math.cos(turn - g.rotation.y)) * (1 - Math.exp(-dt * 9));
    this.grown += ((s.act === 2 ? 1 : 0) - this.grown) * (1 - Math.exp(-dt * 2.4));
    const k = this.grown;
    const dead = f.state === 'ko';
    const float = 0.5 + Math.sin(time * 2) * 0.16;
    this.diva.position.set(0, dead ? 0 : (1 - k) * float + k * 5.7, 0);
    const weak = f.state === 'stun' ? 1 : 0;
    this.diva.rotation.set(dead ? -1.4 : weak * (0.3 + Math.sin(time * 18) * 0.05), s.turn > 0 ? time * 9 : 0, Math.sin(time * 1.3) * 0.05);
    this.suit.visible = k > 0.03;
    this.suit.scale.setScalar(Math.max(0.01, k));
    this.core.scale.setScalar(s.open > 0 ? 1.15 + Math.sin(time * 14) * 0.15 : 0.9);
    const walk = Math.hypot(f.vx, f.vz) > 0.5 ? Math.sin(time * 3.6) : 0;
    this.suit.rotation.z = walk * 0.07;
    this.legs.forEach((l, i) => l.position.set(l.position.x, Math.max(0, walk * (i ? 1 : -1)) * 0.5, walk * (i ? 0.7 : -0.7)));

    const a = f.act;
    this.plates.forEach((p, i) => {
      const on = s.turn > 0 ? 1 - s.turn / 3 > i / 5 : i >= 5 - s.plates;
      p.scale.setScalar(p.scale.x + ((on ? 1 : 0.001) - p.scale.x) * (1 - Math.exp(-dt * 9)));
      p.visible = p.scale.x > 0.05;
    });
    // Arms: up for magic, round for the blow.
    const loaded = a && !a.done ? charged(f) : 0;
    const sweep = a?.move === 'sweep' ? (a.done ? 1 : -1 - loaded * 0.5) : 0;
    const high = a && (a.move === 'pull' || a.move === 'ring' || a.move === 'aria' || a.move === 'whip' || a.move === 'drag' || a.move === 'rain') ? 1 : 0;
    // For the quake she rises, and comes down with everything.
    const stomp = a?.move === 'quake' ? (a.done ? -0.35 * Math.max(0, 1 - (a.t - a.hit) * 3) : Math.sin((a.t / a.hit) * Math.PI * 0.85) * 2.2) : 0;
    this.diva.position.y += stomp;
    this.suit.position.y = Math.max(0, stomp * 0.7);
    this.arms.forEach((o, i) => {
      const n = i ? 1 : -1;
      const z = n * (high * 0.55 + Math.sin(time * 2.4 + i) * 0.12);
      o.rotation.z += (z - o.rotation.z) * (1 - Math.exp(-dt * 10));
      o.rotation.y += (sweep * 0.9 - o.rotation.y) * (1 - Math.exp(-dt * 14));
    });
    this.suit.rotation.y += (sweep * 0.7 - this.suit.rotation.y) * (1 - Math.exp(-dt * 10));
    this.head.rotation.x = a?.move === 'aria' ? -0.4 : 0;
    this.sparks.forEach((o, i) => {
      const p = (time * 1.6 + i / 3) % 1;
      o.position.y = 1.55 + p * 0.5;
      o.scale.setScalar(1 - p * 0.6);
    });
    this.orbit.visible = !dead;
    this.orbit.position.y = k * 4;
    for (const o of this.orbit.children) {
      const w = (o.userData.a as number) + time * (1.1 + high * 3);
      const r = (2.1 + Math.sin(w * 3) * 0.3) * (1 + k * 0.9);
      o.position.set(Math.cos(w) * r, 2 + Math.sin(w * 2.3) * 0.7, Math.sin(w) * r);
      o.rotation.set(w, w * 1.7, 0);
    }
    const metal = s.stolen?.hero?.id;
    const spin = time * 3;
    for (const [n, o] of [['vanguard', this.catch.shield], ['thunder', this.catch.hammer], ['titan', this.catch.armour]] as const) {
      o.visible = metal === n;
      o.position.set(Math.cos(spin) * 2.6, 4 + k * 4, Math.sin(spin) * 2.6);
      o.rotation.y = -spin;
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const m of this.all) m.emissiveIntensity = 0.22 + this.flash * 0.9 + (s.pulse > 0 ? 0.9 + Math.sin(time * 50) * 0.7 : 0) + loaded * (0.5 + Math.sin(time * 40) * 0.2);
  }
}
