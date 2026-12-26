import * as THREE from 'three';
import { add, box } from '../wrestle/kit.ts';
import { ball, glow, rod, skin } from './figure.ts';
import { charged, type Battle, type Fighter } from './sim.ts';

// The captain: an old diving suit, and what has moved in with him. In a figure +z is ahead.

const SEA = '#2fe6c0';
const LIMBS = 6;
const JOINTS = 40;
/** Along a limb from the back over two bends to its tip. */
interface Limb {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  d: THREE.Vector3;
}
const ease = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);

export class KrakenFigure {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  private body = new THREE.Group();
  private limbs: Limb[] = [];
  private flesh: THREE.InstancedMesh;
  private cups: THREE.InstancedMesh;
  private shells: THREE.Group[] = [];
  private glass: THREE.MeshBasicMaterial;
  private cracks = new THREE.Group();
  private eyes: THREE.Mesh[] = [];
  private arms: THREE.Group[] = [];
  private all: THREE.MeshStandardMaterial[] = [];
  private grown = 0;
  private flash = 0;
  private spin = 0;

  constructor() {
    const m = (c: string, more: THREE.MeshStandardMaterialParameters = {}) => {
      const s = skin(c, { emissive: c, emissiveIntensity: 0.16, ...more });
      this.all.push(s);
      return s;
    };
    const canvas = m('#5d6a4a', { roughness: 0.85, metalness: 0 });
    const brass = m('#c98a34', { metalness: 0.8, roughness: 0.32 });
    const iron = m('#3d4654', { metalness: 0.6 });
    const weed = m('#1f6b4e', { roughness: 0.9 });
    const d = this.body;
    this.group.add(d);
    ball(d, 0.78, canvas, 0, 1.75, 0, [1.08, 1.05, 0.85]);
    ball(d, 0.66, canvas, 0, 1.15, 0, [1, 0.85, 0.85]);
    add(d, new THREE.TorusGeometry(0.66, 0.1, 10, 32).rotateX(Math.PI / 2), brass, 0, 2.36, 0);
    add(d, new THREE.CylinderGeometry(0.62, 0.86, 0.3, 28), brass, 0, 2.2, 0);
    for (let k = 0; k < 8; k++) ball(d, 0.07, iron, Math.cos((k * Math.PI) / 4) * 0.76, 2.2, Math.sin((k * Math.PI) / 4) * 0.76);
    add(d, box(1.5, 0.2, 1.3, 0.06), iron, 0, 1.22, 0);
    add(d, box(0.4, 0.34, 0.16, 0.05), brass, 0, 1.22, 0.66);
    for (const s of [-1, 1]) {
      rod(d, [s * 0.32, 0.95, 0], [s * 0.4, 0.3, 0], 0.27, canvas);
      ball(d, 0.36, iron, s * 0.42, 0.18, 0.12, [0.95, 0.55, 1.35]);
      const arm = new THREE.Group();
      arm.position.set(s * 0.82, 2, 0.05);
      rod(arm, [0, 0, 0], [s * 0.36, -0.45, 0.12], 0.23, canvas);
      rod(arm, [s * 0.36, -0.45, 0.12], [s * 0.34, -0.75, 0.62], 0.21, canvas);
      ball(arm, 0.27, brass, s * 0.34, -0.8, 0.76);
      d.add(arm);
      this.arms.push(arm);
      // Weed that has grown on him.
      for (let k = 0; k < 3; k++) rod(d, [s * (0.5 + k * 0.12), 2.1 - k * 0.1, 0.45 - k * 0.3], [s * (0.6 + k * 0.14), 1.3 - k * 0.12, 0.62 - k * 0.32], 0.045, weed);
    }
    // An anchor for a club
    const anchor = new THREE.Group();
    rod(anchor, [0, -0.5, 0], [0, 1.3, 0], 0.09, iron);
    add(anchor, new THREE.TorusGeometry(0.62, 0.1, 8, 24, Math.PI).rotateZ(Math.PI), iron, 0, 1.3, 0);
    for (const s of [-1, 1]) add(anchor, new THREE.ConeGeometry(0.2, 0.44, 8), iron, s * 0.62, 1.4, 0);
    add(anchor, box(0.9, 0.11, 0.11, 0.03), iron, 0, -0.25, 0);
    add(anchor, new THREE.TorusGeometry(0.17, 0.05, 8, 18), iron, 0, -0.64, 0);
    anchor.position.set(0.34, -0.8, 0.8);
    anchor.rotation.x = 0.9;
    this.arms[1]!.add(anchor);

    const h = this.head;
    h.position.set(0, 2.92, 0);
    d.add(h);
    ball(h, 0.74, brass);
    this.glass = glow(SEA, 0.75, { transparent: true, opacity: 0.9 });
    ball(h, 0.47, new THREE.MeshBasicMaterial({ color: '#04141a' }), 0, 0, 0.33);
    add(h, new THREE.SphereGeometry(0.5, 24, 16, 0, Math.PI * 2, 0, 1.05).rotateX(Math.PI / 2), this.glass, 0, 0, 0.36, false).renderOrder = 2;
    this.glass.opacity = 0.28;
    add(h, new THREE.TorusGeometry(0.47, 0.09, 10, 32), brass, 0, 0, 0.58);
    for (let k = 0; k < 6; k++) ball(h, 0.05, iron, Math.cos((k * Math.PI) / 3) * 0.48, Math.sin((k * Math.PI) / 3) * 0.48, 0.67);
    for (const s of [-1, 1]) {
      const o = add(h, new THREE.TorusGeometry(0.24, 0.07, 8, 24).rotateY(Math.PI / 2), brass, s * 0.7, 0.05, 0);
      o.scale.x = 0.7;
      ball(h, 0.2, glow(SEA, 0.7), s * 0.66, 0.05, 0, [0.5, 1, 1]);
      const e = ball(h, 0.105, glow('#fff3a0', 2), s * 0.17, 0.05, 0.78, [1, 0.72, 0.4]);
      e.rotation.z = s * 0.45;
      this.eyes.push(e);
    }
    ball(h, 0.17, brass, 0, 0.76, -0.05);
    // Where the glass breaks
    const white = glow('#ffffff', 1.7);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + 0.3;
      const mid = [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.86] as [number, number, number];
      rod(this.cracks, [0, 0, 0.9], mid, 0.014, white);
      rod(this.cracks, mid, [Math.cos(a + 0.25) * 0.42, Math.sin(a + 0.25) * 0.42, 0.74], 0.012, white);
    }
    h.add(this.cracks);

    // Shells: with the second act they close around him, and come off one by one.
    const lime = m('#8f7f9c', { roughness: 0.7 });
    const pearl = m('#d9b8c8', { roughness: 0.4 });
    const shell = (x: number, y: number, z: number, ry: number, s: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      const half = new THREE.SphereGeometry(0.78, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
      add(g, half, lime).scale.set(1, 1.15, 0.55);
      for (let k = -2; k <= 2; k++) {
        const r = add(g, new THREE.TorusGeometry(0.76, 0.05, 6, 20, Math.PI).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2), pearl, k * 0.24, 0, 0);
        r.scale.set(1, 1.12 - Math.abs(k) * 0.12, 0.6 - Math.abs(k) * 0.05);
      }
      for (let k = 0; k < 4; k++) add(g, new THREE.ConeGeometry(0.12, 0.2, 7).rotateX(Math.PI / 2), pearl, Math.cos(k * 2.3) * 0.4, Math.sin(k * 2.3) * 0.5, 0.42);
      g.userData.s = s;
      d.add(g);
      this.shells.push(g);
    };
    shell(-0.85, 2.15, 0.1, -1.2, 0.85);
    shell(0.85, 2.15, 0.1, 1.2, 0.85);
    shell(0, 1.2, 0.62, 0, 0.8);
    shell(0, 1.9, -0.7, Math.PI, 1.1);
    shell(0, 1.85, 0.72, 0, 0.95);

    const skinny = m('#6a2560', { roughness: 0.28, metalness: 0.1 });
    this.flesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), skinny, LIMBS * JOINTS);
    this.cups = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glow('#ff9fc4', 0.95), LIMBS * JOINTS);
    this.flesh.castShadow = true;
    this.flesh.frustumCulled = this.cups.frustumCulled = false;
    this.group.add(this.flesh, this.cups);
    for (let k = 0; k < LIMBS; k++) this.limbs.push({ a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(0, 2, 0), c: new THREE.Vector3(0, 2, 0), d: new THREE.Vector3(0, 0, 0) });
  }
  hit() {
    this.flash = 1;
  }

  update(f: Fighter, b: Battle, dt: number, time: number) {
    const s = b.show!;
    const g = this.group;
    g.position.set(f.x, f.y, f.z);
    const turn = Math.PI / 2 - f.heading;
    g.rotation.y += Math.atan2(Math.sin(turn - g.rotation.y), Math.cos(turn - g.rotation.y)) * ease(9, dt);
    this.grown += ((s.act === 2 ? 1 : s.act === 3 ? 0.25 : 0) - this.grown) * ease(2.4, dt);
    const k = this.grown;
    const big = 1.42 + k * 0.62;
    const a = f.act;
    const dead = f.state === 'ko';
    const weak = f.state === 'stun';
    const loaded = a && !a.done ? charged(f) : 0;
    const moving = Math.hypot(f.vx, f.vz) > 0.5;
    this.spin = a?.move === 'swirl' && !a.done ? this.spin + dt * (3 + a.t * 3.4) : this.spin * Math.exp(-dt * 5);

    // The giant stands on his arms and hangs between them.
    const d = this.body;
    d.scale.setScalar(big);
    const lift = dead ? 0 : k * 3.1 + (moving ? Math.abs(Math.sin(time * 5)) * 0.14 : Math.sin(time * 1.7) * 0.05) + (a?.move === 'flood' && !a.done ? 0.9 : 0);
    d.position.y += (lift - d.position.y) * ease(8, dt);
    d.rotation.x = dead ? -1.35 : weak ? 0.3 + Math.sin(time * 17) * 0.05 : a?.move === 'sweep' && a.done ? 0.35 : moving ? 0.12 : 0;
    d.rotation.z = Math.sin(time * 1.1) * 0.04 + (moving ? Math.sin(time * 5) * 0.07 : 0);
    d.rotation.y = (s.turn > 0 ? time * 5 : 0) + this.spin;
    this.head.rotation.x = a?.move === 'flood' || a?.move === 'swirl' ? -0.45 : 0;
    this.arms.forEach((o, i) => {
      const n = i ? 1 : -1;
      const up = a?.move === 'sweep' ? (a.done ? 0.9 : -2.2 - loaded * 0.5) : a?.move === 'flood' || a?.move === 'pull' ? -2.1 : moving ? Math.sin(time * 5 + i * Math.PI) * 0.5 : 0;
      o.rotation.x += (up * (a?.move === 'sweep' && !i ? 0.3 : 1) - o.rotation.x) * ease(15, dt);
      o.rotation.z = n * 0.08 * Math.sin(time * 2);
    });

    this.shells.forEach((p, i) => {
      const on = s.turn > 0 && s.act === 2 ? 1 - s.turn / 3 > i / 5 : i >= 5 - s.plates;
      const size = p.scale.x + ((on ? (p.userData.s as number) : 0.001) - p.scale.x) * ease(9, dt);
      p.scale.setScalar(size);
      p.visible = size > 0.05;
    });
    const open = s.open > 0;
    this.cracks.visible = open || dead;
    this.glass.color.set(open ? '#ff5a4a' : SEA).multiplyScalar(open ? 1.5 + Math.sin(time * 15) * 0.7 : 0.75 + s.pulse * 1.5);
    this.glass.opacity = open ? 0.55 : 0.28;
    for (const e of this.eyes) e.scale.y = weak || dead ? 0.12 : Math.sin(time * 0.9) > 0.985 ? 0.1 : 0.72;

    this.reach(f, b, dt, time, big, dead || weak);
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const m of this.all) m.emissiveIntensity = 0.16 + this.flash * 0.9 + (s.pulse > 0 ? 0.8 + Math.sin(time * 50) * 0.6 : 0) + loaded * (0.5 + Math.sin(time * 40) * 0.2);
  }

  /** Where the six arms go. */
  private reach(f: Fighter, b: Battle, dt: number, time: number, big: number, limp: boolean) {
    const s = b.show!;
    const a = f.act;
    const k = this.grown;
    const inv = this.group.rotation.y;
    const local = (x: number, y: number, z: number) => new THREE.Vector3(x - f.x, y - f.y, z - f.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -inv);
    const o = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const next = new THREE.Vector3();
    this.limbs.forEach((l, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      const at = side * (0.75 + row * 0.75) + this.spin;
      const root = new THREE.Vector3(Math.sin(at) * 0.5 * big, this.body.position.y + (1.3 - row * 0.12) * big, Math.cos(at) * 0.45 * big - 0.2);
      const wave = time * 2.1 + i * 1.9;
      const wide = 2.6 + k * 1.7 + (row === 1 ? 0.5 : 0);
      const step = Math.max(0, Math.sin(time * 5 + i * 2.1)) * Math.min(1, Math.hypot(f.vx, f.vz) / 3);
      let tip = new THREE.Vector3(Math.sin(at) * wide, 0.12 + step * 0.7, Math.cos(at) * wide + Math.sin(wave) * 0.2);
      let bend = 1.5 + k * 1.2 + Math.sin(wave) * 0.2;
      let rate = 9;
      if (limp) bend = 0.4;
      else if (s.held && i === 1) {
        tip = local(s.held.f.x, s.held.f.y + 1, s.held.f.z);
        bend = 1;
        rate = 26;
      } else if (s.whip && i === 1) {
        const far = Math.min(13, 4 + s.whip.t * 14);
        const low = Math.max(0, 1 - s.whip.t) * 4;
        tip = local(f.x + Math.cos(s.whip.a) * far, f.y + 0.45 + low, f.z + Math.sin(s.whip.a) * far);
        bend = 0.1 + low * 0.5;
        rate = 40;
      } else if (a?.move === 'grab' && row === 0) {
        tip = a.done ? new THREE.Vector3(side * 0.5, 1.6, 6.4) : new THREE.Vector3(side * 2.4, 5.4 + k * 2, -1.4);
        rate = a.done ? 24 : 8;
      } else if (a?.move === 'sweep' && row < 2) {
        const w = a.done ? -1.1 + Math.min(1, (a.t - a.hit) * 4) * 2.4 : -1.5;
        tip = new THREE.Vector3(Math.sin(w * side) * (s.act === 2 ? 6 : 4.2), a.done ? 0.9 + row : 3 + row, Math.cos(w) * (s.act === 2 ? 6 : 4.2));
        rate = 22;
      } else if (a?.move === 'arms') {
        // Down into the ground, to come up elsewhere.
        tip = new THREE.Vector3(Math.sin(at) * 2.2, a.t < 0.35 ? 4.5 : -1.6, Math.cos(at) * 2.2);
        bend = 3;
        rate = 16;
      } else if (a?.move === 'pull' || a?.move === 'flood') {
        tip = new THREE.Vector3(Math.sin(at) * 3.4, 5.6 + k * 3 + Math.sin(time * 9 + i) * 0.5, Math.cos(at) * 2.6);
        rate = a.done ? 18 : 8;
      } else if (a?.move === 'swirl') {
        tip = new THREE.Vector3(Math.sin(at) * 5.4, 1.4 + Math.sin(wave) * 0.4, Math.cos(at) * 5.4);
        bend = 0.8;
        rate = 30;
      } else if (row === 2 || a) bend += 0.2;
      else {
        // At rest the front ones weave in the air.
        tip.set(Math.sin(at) * (2.2 + k), 2.1 + k * 2.6 + Math.sin(wave) * 0.6, Math.cos(at) * 1.6 + 0.8 + Math.cos(wave * 0.8) * 0.5);
        if (k > 0.6 && row === 1) tip.y = 0.1;
      }
      const w = ease(rate, dt);
      l.a.lerp(root, ease(30, dt));
      l.d.lerp(tip, w);
      const up = Math.max(root.y, tip.y) + bend * 0.5;
      l.b.lerp(p.set(root.x + (tip.x - root.x) * 0.25 + Math.sin(at) * 0.6, up + bend * 0.5, root.z + (tip.z - root.z) * 0.25), w);
      l.c.lerp(p.set(root.x + (tip.x - root.x) * 0.8 + Math.cos(wave) * 0.4, (tip.y + up) / 2, root.z + (tip.z - root.z) * 0.8 + Math.sin(wave * 1.3) * 0.4), w);
      const thick = 0.5 * (1 + k * 0.45);
      for (let n = 0; n < JOINTS; n++) {
        const t = n / (JOINTS - 1);
        spot(l, t, p);
        spot(l, Math.min(1, t + 0.03), next);
        const r = thick * (1.05 - t * 0.82);
        this.flesh.setMatrixAt(i * JOINTS + n, o.makeScale(r, r, r).setPosition(p));
        // Suckers sit below, and in the middle of each piece.
        const c = n % 2 ? r * 0.4 : 0.001;
        this.cups.setMatrixAt(i * JOINTS + n, o.makeScale(c, c, c).setPosition(p.x + Math.sin(at + 1.5) * r * 0.45, p.y - r * 0.72, p.z + Math.cos(at + 1.5) * r * 0.45));
      }
    });
    this.flesh.instanceMatrix.needsUpdate = this.cups.instanceMatrix.needsUpdate = true;
  }
}
function spot({ a, b, c, d }: Limb, t: number, to: THREE.Vector3) {
  const u = 1 - t;
  return to.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
}

/** An arm that shoots out of the ground, standing on 0. */
export function limb(high = 4.2) {
  const g = new THREE.Group();
  const flesh = skin('#7c2f66', { roughness: 0.32, emissive: '#7c2f66', emissiveIntensity: 0.3 });
  const cup = glow('#ff9fc4', 1);
  for (let k = 0; k < 16; k++) {
    const t = k / 15;
    const r = 0.46 * (1.05 - t * 0.85);
    const [x, y] = [Math.sin(t * 3.4) * 0.8 * t, t * high];
    ball(g, r, flesh, x, y, 0);
    if (k % 2) ball(g, r * 0.4, cup, x, y, r * 0.8);
  }
  return g;
}

/** One of his crew: a small squid that walks on its arms. */
export class SquidFigure {
  readonly group = new THREE.Group();
  readonly head = this.group;
  private body = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private run = 0;
  private was = { x: 0, z: 0 };
  constructor() {
    const flesh = skin('#a8487f', { roughness: 0.3, emissive: '#a8487f', emissiveIntensity: 0.3 });
    const g = this.body;
    this.group.add(g);
    ball(g, 0.42, flesh, 0, 0.85, 0, [1, 1.1, 0.95]);
    add(g, new THREE.ConeGeometry(0.4, 0.8, 16), flesh, 0, 1.4, -0.08).rotation.x = -0.2;
    for (const s of [-1, 1]) {
      const fin = ball(g, 0.24, flesh, s * 0.3, 1.5, -0.12, [1, 0.6, 0.25]);
      fin.rotation.z = s * 0.5;
      ball(g, 0.14, new THREE.MeshBasicMaterial({ color: '#f4fff8' }), s * 0.18, 0.92, 0.33, [1, 1.15, 0.5]);
      ball(g, 0.075, glow(SEA, 1.4), s * 0.17, 0.9, 0.41, [1, 1.2, 0.5]);
    }
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      const l = rod(this.group, [Math.cos(a) * 0.22, 0.6, Math.sin(a) * 0.22], [Math.cos(a) * 0.52, 0.06, Math.sin(a) * 0.52], 0.085, flesh);
      this.legs.push(l);
    }
  }
  hit() {}
  update(f: Fighter, _b: Battle, _dt: number, time: number) {
    this.run += Math.hypot(f.x - this.was.x, f.z - this.was.z) * 5;
    this.was = { x: f.x, z: f.z };
    this.group.position.set(f.x, f.y, f.z);
    this.group.rotation.y = Math.PI / 2 - f.heading;
    this.body.position.y = Math.abs(Math.sin(this.run)) * 0.12 + Math.sin(time * 3 + f.who.id) * 0.03;
    this.body.scale.set(1 + Math.sin(this.run * 2) * 0.05, 1 - Math.sin(this.run * 2) * 0.07, 1);
    this.body.rotation.x = f.act && !f.act.done ? -0.5 : f.act ? 0.7 : 0.1;
    this.body.rotation.z = f.state !== 'free' ? Math.sin(time * 24) * 0.25 : Math.sin(this.run) * 0.12;
    this.legs.forEach((l, k) => (l.position.y = 0.33 + Math.max(0, Math.sin(this.run + k * 2.1)) * 0.16));
  }
}
