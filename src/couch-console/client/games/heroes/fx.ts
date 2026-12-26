import * as THREE from 'three';
import { picture } from '../wrestle/kit.ts';
import { glow } from './figure.ts';

// Flashes, smoke, light and flying pieces. Whatever happens is told by these, never by words.

const PIECES = 260;
type Look = 'star' | 'glow' | 'smoke' | 'slash' | 'note' | 'spiral';
interface Item { o: THREE.Object3D; m: THREE.Material & { opacity: number }; t: number; wait: number; long: number; full: number; step: (k: number, o: THREE.Object3D) => void }
interface Piece { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; t: number; long: number; floor: number; c: THREE.Color }

const round = (c: CanvasRenderingContext2D, stops: [number, string][]) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
};
const LOOKS: Record<Look, (c: CanvasRenderingContext2D) => void> = {
  glow: (c) => round(c, [[0, '#fff'], [0.25, '#ffffffa0'], [1, '#ffffff00']]),
  star: (c) => {
    round(c, [[0, '#fff'], [0.18, '#ffffff90'], [0.55, '#ffffff00']]);
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 ? 11 : i % 4 ? 38 : 63;
      c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    c.fill();
  },
  smoke: (c) => {
    for (const [x, y, r] of [[64, 66, 40], [40, 74, 26], [88, 74, 26], [52, 44, 26], [80, 46, 24]] as const) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#ffffffc0');
      g.addColorStop(1, '#ffffff00');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
  },
  // A sickle, as a swing leaves it in the air.
  slash: (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(64, 64, 60, -2.5, 0.5);
    c.arc(56, 74, 52, 0.36, -2.3, true);
    c.fill();
  },
  note: (c) => {
    c.fillStyle = c.strokeStyle = '#fff';
    c.lineWidth = 9;
    c.beginPath();
    c.ellipse(46, 98, 19, 14, -0.4, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(61, 94);
    c.lineTo(61, 22);
    c.quadraticCurveTo(70, 44, 94, 50);
    c.stroke();
  },
  spiral: (c) => {
    c.strokeStyle = '#fff';
    c.lineCap = 'round';
    for (let s = 0; s < 3; s++) {
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = i * 0.11 + (s * Math.PI * 2) / 3;
        c.lineTo(64 + Math.cos(a) * i * 1.5, 64 + Math.sin(a) * i * 1.5);
      }
      c.lineWidth = 7;
      c.stroke();
    }
  },
};

export class Fx {
  readonly group = new THREE.Group();
  private looks = new Map<Look, THREE.Texture>();
  private items: Item[] = [];
  private pieces: Piece[] = [];
  private stones: THREE.InstancedMesh;
  /** Always there, mostly dark: a new light would make every material anew. */
  private lamps = [0, 1].map(() => ({ l: new THREE.PointLight('#ffffff', 0, 16), fade: 1 }));
  private next = 0;
  private ball = new THREE.SphereGeometry(1, 28, 18);
  private pipe = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
  private disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

  constructor() {
    this.stones = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.85 }), PIECES);
    this.stones.frustumCulled = false;
    this.stones.castShadow = true;
    this.stones.count = 0;
    for (let i = 0; i < PIECES; i++) this.stones.setColorAt(i, new THREE.Color('#ffffff'));
    this.group.add(this.stones, ...this.lamps.map((o) => o.l));
  }
  private look(n: Look) {
    let t = this.looks.get(n);
    if (!t) this.looks.set(n, (t = picture(128, 128, LOOKS[n])));
    return t;
  }
  private put(o: THREE.Object3D, m: Item['m'], long: number, step: Item['step'], wait = 0) {
    o.visible = !wait;
    this.group.add(o);
    this.items.push({ o, m, t: -wait, wait, long, full: m.opacity, step });
    step(0, o);
    if (this.items.length > 90) this.drop(this.items.shift()!);
  }
  private drop(i: Item) {
    this.group.remove(i.o);
    i.m.dispose();
  }

  /** A picture that always faces the camera and grows from `a` to `b`. */
  sprite(look: Look, x: number, y: number, z: number, a: number, b: number, hex: string, long: number, o: { spin?: number; turn?: number; rise?: number; to?: [number, number, number]; wait?: number; dull?: boolean; bright?: number; alpha?: number } = {}) {
    const m = new THREE.SpriteMaterial({ map: this.look(look), color: new THREE.Color(hex).multiplyScalar(o.dull ? 1 : (o.bright ?? 1.25)), transparent: true, opacity: o.alpha ?? 1, depthWrite: false, fog: false, blending: o.dull ? THREE.NormalBlending : THREE.AdditiveBlending, rotation: o.turn ?? 0 });
    const s = new THREE.Sprite(m);
    this.put(s, m, long, (k) => {
      const e = 1 - (1 - k) ** 3;
      s.scale.setScalar(a + (b - a) * e);
      s.position.set(x + (o.to?.[0] ?? 0) * e, y + (o.to?.[1] ?? 0) * e + (o.rise ?? 0) * k, z + (o.to?.[2] ?? 0) * e);
      m.rotation = (o.turn ?? 0) + (o.spin ?? 0) * k;
    }, o.wait);
  }
  /** A wave of pressure. */
  dome(x: number, y: number, z: number, r: number, hex: string, long = 0.4, flat = 1, alpha = 0.34) {
    const m = glow(hex, 1.5, { transparent: true, opacity: alpha, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending });
    const o = new THREE.Mesh(this.ball, m);
    o.position.set(x, y, z);
    this.put(o, m, long, (k) => {
      const s = r * (0.15 + 0.85 * (1 - (1 - k) ** 3));
      o.scale.set(s, s * flat, s);
    });
  }
  /** Light that shoots up from the floor. */
  pillar(x: number, y: number, z: number, r: number, high: number, hex: string, long = 0.6, wait = 0) {
    const m = glow(hex, 1.8, { transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const o = new THREE.Mesh(this.pipe, m);
    this.put(o, m, long, (k) => {
      const up = high * Math.min(1, 0.2 + k * 4);
      o.position.set(x, y + up / 2, z);
      o.scale.set(r * (1 - k * 0.75), up, r * (1 - k * 0.75));
    }, wait);
  }
  /** A burn or a pattern on the floor. */
  floor(look: Look, x: number, y: number, z: number, r: number, hex: string, long: number, spin = 0, bright = 1.4) {
    const m = new THREE.MeshBasicMaterial({ map: this.look(look), color: new THREE.Color(hex).multiplyScalar(bright), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const o = new THREE.Mesh(this.disc, m);
    o.position.set(x, y + 0.14, z);
    this.put(o, m, long, (k) => {
      o.scale.setScalar(r * (0.4 + 0.6 * Math.min(1, k * 6)));
      o.rotation.y = spin * k;
    });
  }
  smoke(x: number, y: number, z: number, n: number, wide: number, hex = '#6a6a92', size = 1.6, long = 1.1) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.3 + Math.random();
      this.sprite('smoke', x, y + 0.3, z, size * 0.4, size * (1 + Math.random() * 0.8), hex, long * (0.7 + Math.random() * 0.6), { dull: true, alpha: 0.55, spin: Math.random() - 0.5, rise: 0.8, to: [Math.cos(a) * wide, Math.random() * 0.7, Math.sin(a) * wide] });
    }
  }
  light(x: number, y: number, z: number, hex: string, power = 200, long = 0.35) {
    const o = this.lamps[this.next++ % this.lamps.length]!;
    o.l.color.set(hex);
    o.l.position.set(x, y + 0.6, z);
    o.l.intensity = Math.min(170, power * 0.4);
    o.fade = 3.5 / long;
  }
  /** Pieces of wall or street that tumble, bounce and stay for a moment. */
  rubble(x: number, y: number, z: number, n: number, hexes: string[], speed: number, size: number, o: { way?: [number, number]; spread?: number; floor?: number; up?: number; flat?: boolean } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.pieces.length >= PIECES) this.pieces.shift();
      const a = Math.random() * 6.3;
      const f = speed * (0.35 + Math.random() * 0.8);
      const s = size * (0.45 + Math.random() * 0.9);
      const w = o.spread ?? 0.4;
      this.pieces.push({
        p: new THREE.Vector3(x + (Math.random() - 0.5) * 2 * w, y + Math.random() * 0.3, z + (Math.random() - 0.5) * 2 * w),
        v: new THREE.Vector3(Math.cos(a) * f * 0.6 + (o.way?.[0] ?? 0) * f, (o.up ?? 0.9) * f, Math.sin(a) * f * 0.6 + (o.way?.[1] ?? 0) * f),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0),
        w: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, 0),
        s: new THREE.Vector3(s * (0.8 + Math.random() * 0.7), s * (o.flat ? 0.3 : 0.6 + Math.random() * 0.5), s),
        t: 0, long: 1.6 + Math.random() * 1.8, floor: o.floor ?? 0, c: new THREE.Color(hexes[i % hexes.length]),
      });
    }
  }

  update(dt: number) {
    this.items = this.items.filter((i) => {
      i.t += dt;
      if (i.t < 0) return true;
      if (i.t >= i.long) {
        this.drop(i);
        return false;
      }
      const k = i.t / i.long;
      i.o.visible = true;
      i.m.opacity = i.full * (1 - k * k);
      i.step(k, i.o);
      return true;
    });
    for (const o of this.lamps) o.l.intensity *= Math.exp(-dt * o.fade);
    const [m, q, s] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
    this.pieces = this.pieces.filter((p) => (p.t += dt) < p.long);
    this.pieces.forEach((p, i) => {
      p.v.y -= 24 * dt;
      p.p.addScaledVector(p.v, dt);
      const low = p.floor + p.s.y * 0.5;
      if (p.p.y < low && p.v.y < 0) {
        p.p.y = low;
        p.v.set(p.v.x * 0.6, -p.v.y * 0.32, p.v.z * 0.6);
        p.w.multiplyScalar(0.5);
      }
      p.r.x += p.w.x * dt;
      p.r.y += p.w.y * dt;
      this.stones.setMatrixAt(i, m.compose(p.p, q.setFromEuler(p.r), s.copy(p.s).multiplyScalar(Math.min(1, (p.long - p.t) * 3))));
      this.stones.setColorAt(i, p.c);
    });
    this.stones.count = this.pieces.length;
    this.stones.instanceMatrix.needsUpdate = true;
    if (this.stones.instanceColor) this.stones.instanceColor.needsUpdate = true;
  }
  clear() {
    for (const i of this.items) this.drop(i);
    this.items = [];
    this.pieces = [];
    this.stones.count = 0;
    for (const o of this.lamps) o.l.intensity = 0;
  }
}
