import * as THREE from 'three';
import { add, box, dice, picture } from '../wrestle/kit.ts';
import { D, W, type Block, type House, type Prop, type PropKind } from './city.ts';
import { glow, skin, tank, taxi } from './figure.ts';
import type { Battle } from './sim.ts';
import type { PlaceId } from './villains.ts';
import type { Dent, Slab } from './wreck.ts';

// What the crossing looks like: a rainy night full of neon.

const NEON = ['#ff3d9a', '#4dffc3', '#ffb02e', '#58e8ff', '#c46bff'];
const SIGNS = ['PIZZA', 'HOTEL', 'JAZZ', 'DINER', 'KINO', 'BAR', 'DONUTS', '24 H', 'TATTOO', 'BAGELS'];
const ADS: [string, string][] = [['DIE OPER RUFT', '#ff4fd8'], ['MAGNETE KAUFEN!', '#ff5a47'], ['TAXI? TAXI!', '#ffc928'], ['CAPE-REINIGUNG', '#58e8ff']];

/** Windows of a house; each is a separate picture, lit by itself. */
export function facade(w: number, h: number, wall: string, rng: () => number) {
  const [nx, ny] = [Math.max(1, Math.round(w / 1.25)), Math.max(1, Math.round(h / 1.5))];
  const draw = (lights: boolean) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = lights ? '#000' : wall;
    c.fillRect(0, 0, nx * 48, ny * 60);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const r = seeds[i * ny + j]!;
        c.fillStyle = r > 0.56 ? ['#ffcf7a', '#7ae7ff', '#ff8ad8', '#ffe2b0'][Math.floor(r * 97) % 4]! : lights ? '#05060c' : '#0c1022';
        c.fillRect(i * 48 + 11, j * 60 + 13, 26, 34);
      }
  };
  const seeds = Array.from({ length: nx * ny }, () => rng());
  return { map: picture(nx * 48, ny * 60, draw(false)), emissiveMap: picture(nx * 48, ny * 60, draw(true)) };
}
export function board(text: string, hex: string, w = 512, h = 128) {
  return picture(w, h, (c) => {
    c.fillStyle = '#0b0d1c';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = hex;
    c.lineWidth = 8;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.font = `${h * 0.6}px 'Lilita One', sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h * 0.54, w - 60);
  });
}
export const signMat = (map: THREE.Texture) => {
  const m = new THREE.MeshBasicMaterial({ map, fog: false });
  m.color.setScalar(1.6);
  return m;
};

function trafficLamp() {
  const g = new THREE.Group();
  const iron = skin('#3a4260', { metalness: 0.6 });
  add(g, new THREE.CylinderGeometry(0.07, 0.1, 3.4, 10), iron, 0, 1.7, 0);
  add(g, box(1.3, 0.09, 0.09, 0.03), iron, 0.6, 3.3, 0);
  add(g, box(0.36, 0.95, 0.32, 0.08), skin('#1b1f33'), 1.15, 2.9, 0);
  [['#ff4040', 3.18], ['#ffc928', 2.9], ['#4dff7a', 2.62]].forEach(([c, y], i) => add(g, new THREE.SphereGeometry(0.1, 12, 8), i === 1 ? skin('#5a4a1a') : glow(c as string, 1.6), 1.15, y as number, 0.15, false));
  return g;
}
export function thing(kind: PropKind, i = 0, ads = ADS): THREE.Group {
  if (kind === 'taxi') return taxi();
  if (kind === 'tank') return tank();
  if (kind === 'lamp') return trafficLamp();
  const g = new THREE.Group();
  if (kind === 'board') {
    const iron = skin('#3a4260', { metalness: 0.6 });
    for (const x of [-1.3, 1.3]) add(g, box(0.12, 1.3, 0.12, 0.03), iron, x, 0.65, 0);
    add(g, box(3.6, 1.5, 0.2, 0.05), iron, 0, 1.85, 0);
    const [text, hex] = ads[i % ads.length]!;
    add(g, new THREE.PlaneGeometry(3.4, 1.3), signMat(board(text, hex, 512, 196)), 0, 1.85, 0.12, false);
  } else {
    const stone = skin('#5d6480', { roughness: 0.95, metalness: 0 });
    for (let k = 0; k < 3; k++) {
      const s = add(g, new THREE.DodecahedronGeometry(0.42 - k * 0.09), stone, Math.cos(k * 2.1) * 0.3, 0.3 + (k % 2) * 0.12, Math.sin(k * 2.1) * 0.3);
      s.rotation.set(k, k * 2, 0);
    }
  }
  return g;
}

/** Whether a house is between the camera and somebody's chest. */
function hidden(h: House, from: THREE.Vector3, f: { x: number; y: number; z: number; h: number }) {
  const at = [f.x, f.y + Math.min(f.h, 2) * 0.6, f.z];
  let [a, c] = [0, 1];
  for (const [p, q, lo, hi] of [[at[0]!, from.x, h.x - h.hx - 0.6, h.x + h.hx + 0.6], [at[1]!, from.y, 0, h.top], [at[2]!, from.z, h.z - h.hz, h.z + h.hz]] as const) {
    const d = q - p || 1e-6;
    a = Math.max(a, Math.min((lo - p) / d, (hi - p) / d));
    c = Math.min(c, Math.max((lo - p) / d, (hi - p) / d));
  }
  return a < c;
}

const RAIN = 420;

/** Colours of the walls, for the houses and for what breaks out of them. */
export const WALLS: Record<PlaceId, string[]> = { broadway: ['#3c4478', '#523c78', '#2d5976', '#5e3b6a'], harbour: ['#4a5a66', '#7a2f35', '#3f6f78', '#7a4a3c'], fair: ['#2f5a40', '#5a3a8a', '#8a2a3a', '#8a6020'] };
export interface Style {
  neon: string[];
  signs: string[];
  walls: string[];
  /** Along the edge of the roofs. */
  roof: string;
}

export class World {
  protected get style(): Style {
    return { neon: NEON, signs: SIGNS, walls: ['#2a2f58', '#3b2857', '#1f3f55', '#432a4c'], roof: '#39406e' };
  }
  /** What drifts through the air: how long each streak is, how fast it falls, and its colour. */
  protected get air() {
    return { long: 0.75, speed: 30, hex: '#9fb4ff', strength: 0.3 };
  }
  protected thing(kind: PropKind, i: number) {
    return thing(kind, i);
  }
  /** The four walls of a house, by its look. */
  protected wall(i: number, w: number, h: number) {
    return facade(w, h, this.style.walls[i]!, this.rng);
  }
  /** Whatever else moves. */
  protected more(_dt: number, _time: number) {}
  readonly group = new THREE.Group();
  readonly rain: THREE.LineSegments;
  protected battle: Battle;
  protected windows: THREE.MeshStandardMaterial[] = [];
  protected houses: { h: House; g: THREE.Group; from: number; mats: THREE.Material[]; seen: number; dents: Map<Dent, THREE.Group>; ruin: THREE.Group; stage: number }[] = [];
  protected slabs = new Map<Slab, THREE.Mesh>();
  protected cracks: THREE.Texture[] = [];
  protected blocks = new Map<Block, THREE.Object3D>();
  protected props = new Map<Prop, THREE.Object3D>();
  protected lights: { bulb: THREE.MeshBasicMaterial; on: THREE.Color; at: THREE.Group; ring: THREE.Mesh; cone: THREE.Mesh | null; level: number }[] = [];
  protected holes: THREE.Group[] = [];
  protected train: THREE.Group;
  protected whip: THREE.Group;
  /** Off in the lobby and at the end: what stands in front would hide the heroes. */
  front = true;
  protected field: THREE.Group;
  protected warn: THREE.Mesh;
  protected rng = dice(77);

  constructor(b: Battle) {
    this.battle = b;
    const { group: g, rng, style } = this;
    this.ground();
    b.houses.forEach((h, i) => this.house(h, i));
    this.skyline();
    let n = 0;
    b.lights.forEach((l, i) => {
      const hex = l.kind === 'lamp' ? '#ffd9a0' : style.neon[i % style.neon.length]!;
      const bulb = l.kind === 'lamp' ? glow(hex, 1.9) : signMat(board(style.signs[n++ % style.signs.length]!, hex, 384, 128));
      const at = new THREE.Group();
      at.position.set(l.x, l.y, l.z);
      const iron = skin('#3a4260', { metalness: 0.6 });
      let cone: THREE.Mesh | null = null;
      if (l.kind === 'lamp') {
        add(at, new THREE.CylinderGeometry(0.06, 0.1, 3.3, 8), iron, 0, 1.65, 0);
        add(at, new THREE.SphereGeometry(0.24, 14, 10), bulb, 0, 3.45, 0, false);
        cone = add(at, new THREE.ConeGeometry(1.7, 3.3, 24, 1, true), glow(hex, 0.5, { transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, 1.7, 0, false);
      } else {
        for (const x of [-0.85, 0.85]) add(at, box(0.09, 1.3, 0.09, 0.02), iron, x, 0.6, 0);
        add(at, box(2.5, 0.95, 0.14, 0.04), iron, 0, 1.6, 0);
        add(at, new THREE.PlaneGeometry(2.4, 0.8), bulb, 0, 1.6, 0.09, false);
      }
      const ring = add(at, new THREE.RingGeometry(1.62, 1.72, 40).rotateX(-Math.PI / 2), glow(hex, 1, { transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.04, 0, false);
      g.add(at);
      this.lights.push({ at, bulb, on: bulb.color.clone(), ring, cone, level: 1 });
    });

    this.train = subway(5);
    this.whip = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const c = subway(1);
      c.position.x = 3.2 + i * 2.9;
      this.whip.add(c);
    }
    this.field = new THREE.Group();
    for (let k = 0; k < 4; k++) add(this.field, new THREE.TorusGeometry(1, 0.012, 6, 72).rotateX(Math.PI / 2), glow('#ff4fd8', 1.8, { transparent: true }), 0, 0, 0, false);
    add(this.field, new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glow('#ff4fd8', 0.6, { transparent: true, opacity: 0.16, depthWrite: false }), 0, 0.05, 0, false);
    this.warn = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), glow('#ff5a30', 1.6, { transparent: true, depthWrite: false }));
    g.add(this.train, this.whip, this.field, this.warn);

    const pos = new Float32Array(RAIN * 6);
    for (let i = 0; i < RAIN; i++) {
      const [x, y, z] = [(rng() - 0.5) * 62, rng() * 24, (rng() - 0.5) * 46];
      pos.set([x, y, z, x + 0.05, y + this.air.long, z], i * 6);
    }
    this.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: this.air.hex, transparent: true, opacity: this.air.strength }));
    this.rain.frustumCulled = false;
    g.add(this.rain);
  }

  protected ground() {
    const g = this.group;
    // Streets, pavements and stripes on one picture; the holes are cut out where they open.
    const S = 24;
    const map = picture(56 * S, 44 * S, (c) => {
      const r = (x0: number, z0: number, x1: number, z1: number, color: string) => {
        c.fillStyle = color;
        c.fillRect((x0 + 28) * S, (z0 + 22) * S, (x1 - x0) * S, (z1 - z0) * S);
      };
      r(-28, -22, 28, 22, '#252b4a');
      for (let x = -28; x < 28; x += 2) r(x, -22, x + 0.06, 22, '#1d2240');
      for (let z = -22; z < 22; z += 2) r(-28, z, 28, z + 0.06, '#1d2240');
      // The street across, the avenue behind on the right and in front on the left.
      const [back, front] = [[6, 13.4], [-6.4, 2.6]] as const;
      r(-28, -1.8, 28, 7, '#12162a');
      r(back[0], -22, back[1], -1.8, '#12162a');
      r(front[0], 7, front[1], 22, '#12162a');
      const curb = '#4a5486';
      r(-28, -1.85, back[0], -1.73, curb), r(back[1], -1.85, 28, -1.73, curb);
      r(-28, 6.95, front[0], 7.07, curb), r(front[1], 6.95, 28, 7.07, curb);
      for (const x of back) r(x - 0.06, -22, x + 0.06, -1.8, curb);
      for (const x of front) r(x - 0.06, 7, x + 0.06, 22, curb);
      for (let x = -27; x < 28; x += 3) if (x < -8 || x > 15) r(x - 0.8, 2.5, x + 0.8, 2.7, '#d9a92c');
      for (let z = -21; z < -5; z += 3) r(9.6, z - 0.8, 9.8, z + 0.8, '#d9a92c');
      for (let z = 11; z < 22; z += 3) r(-2, z - 0.8, -1.8, z + 0.8, '#d9a92c');
      for (let k = -3; k <= 3; k++) {
        r(9.7 + k - 0.28, -3.7, 9.7 + k + 0.28, -2, '#aab4e0');
        r(-1.9 + k * 1.2 - 0.32, 7.3, -1.9 + k * 1.2 + 0.32, 9, '#aab4e0');
        for (const x of [-8.6, 14.4]) r(x, 2.6 + k * 1.1 - 0.3, x + 1.7, 2.6 + k * 1.1 + 0.3, '#aab4e0');
      }
      // Puddles
      for (let i = 0; i < 26; i++) {
        c.fillStyle = 'rgba(70, 90, 190, .13)';
        c.beginPath();
        c.ellipse(this.rng() * 56 * S, this.rng() * 44 * S, (0.5 + this.rng() * 1.6) * S, (0.3 + this.rng() * 0.7) * S, 0, 0, 7);
        c.fill();
      }
    });
    add(g, new THREE.PlaneGeometry(56, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.32, metalness: 0.35 })).castShadow = false;
    const far = add(g, new THREE.PlaneGeometry(240, 200).rotateX(-Math.PI / 2), skin('#0d1022', { roughness: 0.9 }), 0, -0.06, -30, false);
    far.receiveShadow = false;
  }

  protected house(h: House, i: number) {
    const b = this.battle;
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    const tall = h.top + 0.02;
    const mats: THREE.Material[] = [];
    const side = (w: number) => {
      const m = new THREE.MeshStandardMaterial({ ...this.wall(h.look, w, tall), emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.7 });
      this.windows.push(m);
      mats.push(m);
      return m;
    };
    const [fx, fz] = [side(h.hz * 2), side(h.hx * 2)];
    const roof = skin(this.style.roof, { roughness: 0.55, metalness: 0.2 });
    mats.push(roof);
    // It goes on below, so it can be seen sinking.
    add(g, new THREE.BoxGeometry(h.hx * 2, tall, h.hz * 2), [fx, fx, roof, roof, fz, fz], 0, tall / 2, 0);
    const edge = skin('#5a63a0', { metalness: 0.3 });
    mats.push(edge);
    // Low edges, so one sees where it goes down.
    for (const s of [-1, 1]) {
      add(g, box(h.hx * 2 + 0.2, 0.16, 0.2, 0.04), edge, 0, h.top + 0.05, s * h.hz);
      add(g, box(0.2, 0.16, h.hz * 2 + 0.2, 0.04), edge, s * h.hx, h.top + 0.05, 0);
    }
    const tube = glow(this.style.neon[i % this.style.neon.length]!, 1.4);
    mats.push(tube);
    add(g, box(h.hx * 2, 0.07, 0.07, 0.02), tube, 0, h.top - 0.35, (h.z < 0 ? 1 : -1) * (h.hz + 0.06), false);
    add(g, box(1.5, 0.7, 1.1, 0.08), edge, h.hx * 0.1, h.top + 0.35, -h.hz * 0.15).visible = false;
    this.group.add(g);
    // Broken edges, for when the top has come down.
    const ruin = new THREE.Group();
    ruin.visible = false;
    ruin.position.y = h.top;
    const brick = skin(WALLS[b.place][h.look]!, { roughness: 0.9 });
    mats.push(brick);
    for (let k = 0; k < 34; k++) {
      const along = this.rng() * 2 - 1;
      const s = k % 2 ? 1 : -1;
      const wide = k % 3 > 0;
      const o = add(ruin, box(0.5 + this.rng() * 0.9, 0.3 + this.rng() * 1.1, 0.4 + this.rng() * 0.3, 0.05), brick, wide ? along * h.hx : s * h.hx, this.rng() * 0.3, wide ? s * h.hz : along * h.hz);
      o.rotation.set(this.rng() * 0.6 - 0.3, wide ? 0 : Math.PI / 2, this.rng() * 0.7 - 0.35);
    }
    g.add(ruin);
    this.houses.push({ h, g, from: h.top, mats, seen: 1, dents: new Map(), ruin, stage: 0 });
  }

  protected skyline() {
    const mat = [0, 1, 2].map((i) => {
      const m = new THREE.MeshStandardMaterial({ ...facade(10, 18, ['#1a1f42', '#26193f', '#152c40'][i]!, this.rng), emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.8 });
      this.windows.push(m);
      return m;
    });
    const top = skin('#1c2144');
    const tower = (x: number, z: number, w: number, h: number, i: number) => {
      const geo = new THREE.BoxGeometry(w, h, w);
      add(this.group, geo, [mat[i % 3]!, mat[i % 3]!, top, top, mat[i % 3]!, mat[i % 3]!], x, h / 2, z);
    };
    [[-27, -23, 9, 20], [-17, -24, 9, 15], [-9, -25, 6, 22], [1, -25, 7, 17], [19, -24, 9, 23], [28, -23, 8, 16], [-31, -10, 9, 13], [31, -10, 9, 15], [-31, 3, 8, 9], [32, 4, 8, 10], [-36, -26, 9, 27], [37, -27, 9, 25]].forEach(([x, z, w, h], i) => tower(x!, z!, w!, h!, i));
    // The one everybody knows, at the end of the street.
    const e = mat[0]!;
    for (const [w, h, y] of [[8, 26, 13], [5.6, 7, 29], [3.2, 4, 34]] as const) add(this.group, new THREE.BoxGeometry(w, h, w), [e, e, top, top, e, e], 11, y, -52, false);
    add(this.group, new THREE.CylinderGeometry(0.1, 0.3, 7, 8), glow('#ff3d7f', 1.6), 11, 39, -52, false);
  }

  protected hole(x: number, z: number, hx: number, hz: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(g, new THREE.PlaneGeometry(hx * 2, hz * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#02030a' }), 0, 0.03, 0, false);
    const rim = glow('#ff7a2e', 1.4);
    for (const s of [-1, 1]) {
      add(g, box(hx * 2 + 0.2, 0.1, 0.16, 0.03), rim, 0, 0.05, s * hz, false);
      add(g, box(0.16, 0.1, hz * 2 + 0.2, 0.03), rim, s * hx, 0.05, 0, false);
    }
    this.group.add(g);
    return g;
  }
  /** A piece is missing in the wall: dark inside, with a jagged edge. */
  private dent(d: Dent, h: House, from: number) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const r = 0.7 + this.rng() * 0.45;
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    const flat = new THREE.ShapeGeometry(shape);
    add(g, flat.clone().scale(1.22, 1.22, 1), skin('#8088b8', { roughness: 0.95 }), 0, 0, 0.02, false);
    add(g, flat, new THREE.MeshBasicMaterial({ color: '#05060f' }), 0, 0, 0.04, false);
    const iron = skin('#a0623c', { metalness: 0.5 });
    for (let i = 0; i < 3; i++) add(g, box(0.05, 0.6, 0.05, 0.01), iron, (i - 1) * 0.4, 0.4 - this.rng() * 0.3, 0.1).rotation.x = 0.5;
    if (this.rng() < 0.6) add(g, box(0.5, 0.12, 0.02, 0.01), glow('#ff9a40', 1.5), 0.1, -0.35, 0.05, false);
    // Never beyond the edge of the wall.
    const fit = (v: number, half: number) => Math.max(-half + d.size * 1.3, Math.min(half - d.size * 1.3, v));
    g.position.set(d.nx ? d.x - h.x + d.nx * 0.02 : fit(d.x - h.x, h.hx), from - Math.max(d.down, d.size * 1.1), d.nz ? d.z - h.z + d.nz * 0.02 : fit(d.z - h.z, h.hz));
    g.rotation.y = Math.atan2(d.nx, d.nz);
    return g;
  }
  private crack(level: number) {
    return (this.cracks[level] ??= picture(128, 128, (c) => {
      c.strokeStyle = '#04050c';
      c.lineCap = 'round';
      for (let i = 0; i < 5 + level * 4; i++) {
        let a = i * 2.4 + level;
        let [x, y] = [64, 64];
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          a += (this.rng() - 0.5) * 1.3;
          x += Math.cos(a) * 14;
          y += Math.sin(a) * 14;
          c.lineTo(x, y);
        }
        c.lineWidth = 1.5 + level * 1.1;
        c.stroke();
      }
    }));
  }
  private streets() {
    const b = this.battle;
    for (const [s, o] of this.slabs) if (!b.slabs.includes(s) || s.hole) {
      this.group.remove(o);
      o.geometry.dispose();
      this.slabs.delete(s);
    }
    for (const s of b.slabs) {
      if (s.hole || s.worn < 0.15) continue;
      let o = this.slabs.get(s);
      if (!o) {
        o = add(this.group, new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), s.x, 0.02, s.z, false);
        o.rotation.y = this.rng() * 6;
        this.slabs.set(s, o);
      }
      const map = this.crack(s.worn > 0.6 ? 2 : s.worn > 0.35 ? 1 : 0);
      const m = o.material as THREE.MeshBasicMaterial;
      if (m.map !== map) [m.map, m.needsUpdate] = [map, true];
    }
  }
  /** Where a slab broke: a shallow heap of rubble, clearly not a hole. */
  protected pit(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const shape = new THREE.Shape();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 0.95 + this.rng() * 0.25;
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    add(g, new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), skin('#6a5f58', { roughness: 1 }), 0, 0.03, 0, false);
    const tar = ['#7d7f92', '#5d6076', '#94826e'].map((c) => skin(c, { roughness: 0.95 }));
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const far = 0.25 + Math.sqrt(i / 13) * 0.95;
      const o = add(g, box(0.3 + this.rng() * 0.35, 0.16, 0.25 + this.rng() * 0.3, 0.03), tar[i % 3]!, Math.cos(a) * far, 0.08, Math.sin(a) * far);
      o.rotation.set(this.rng() * 0.5 - 0.25, a, this.rng() * 0.5 - 0.25);
    }
    this.group.add(g);
    return g;
  }
  protected platform(b: Block) {
    const g = new THREE.Group();
    if (b.kind === 'awning') {
      const hex = NEON[(b.house ?? 0) % NEON.length]!;
      const cloth = skin(hex, { emissive: hex, emissiveIntensity: 0.18, roughness: 0.6 });
      const iron = skin('#3a4260', { metalness: 0.6 });
      add(g, box(b.hx * 2, 0.14, b.hz * 2, 0.05), iron, 0, -0.07, 0);
      for (let k = 0; k < 5; k++) add(g, box(b.hx * 0.38, 0.3, 0.07, 0.03), k % 2 ? cloth : skin('#e8ecff', { emissive: '#aab4e0', emissiveIntensity: 0.2 }), (k - 2) * b.hx * 0.4, -0.18, (b.z < 0 ? 1 : 1) * b.hz);
      add(g, box(b.hx * 2, 0.05, 0.05, 0.01), glow(hex, 1.5), 0, 0.01, b.hz, false);
    }
    if (b.kind === 'crane') {
      const y = skin('#ffb52e', { emissive: '#ff9500', emissiveIntensity: 0.2 });
      add(g, box(b.hx * 2, 0.35, b.hz * 2, 0.06), y, 0, -0.18, 0);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        const r = add(g, new THREE.CylinderGeometry(0.03, 0.03, 11, 6), y, x * b.hx * 0.45, 5, z * b.hz * 0.45);
        r.rotation.set(z * -0.09, 0, x * 0.1);
      }
      for (const s of [-1, 1]) add(g, box(b.hx * 2, 0.06, 0.06, 0.02), glow('#ffc928', 1.5), 0, 0.02, s * b.hz, false);
    }
    if (b.kind === 'chunk') {
      add(g, box(b.hx * 2, 0.4, b.hz * 2, 0.08), skin('#2b3156', { roughness: 0.5 }), 0, -0.2, 0);
      const rock = skin('#3a3350', { roughness: 0.95 });
      for (let k = 0; k < 6; k++) add(g, new THREE.DodecahedronGeometry(0.7 - (k % 3) * 0.14), rock, ((k % 3) - 1) * b.hx * 0.6, -0.65, (k < 3 ? -1 : 1) * b.hz * 0.4);
      for (let k = -1; k <= 1; k++) add(g, box(0.9, 0.03, 0.16, 0.01), glow('#ffc928', 1.1), k * 1.6, 0.02, 0, false);
      const t = add(g, new THREE.TorusGeometry(1.5, 0.06, 8, 40).rotateX(Math.PI / 2), glow('#ff4fd8', 1.8), 0, -1.1, 0, false);
      t.scale.set(1.3, 1, 0.8);
    }
    this.group.add(g);
    return g;
  }

  update(dt: number, time: number, seeFrom: THREE.Vector3) {
    const b = this.battle;
    const ahead = (z: number) => !this.front && z > 7.5;
    // In a blackout only the heroes glow.
    const dark = b.dark > 0;
    const share = b.lights.filter((l) => !l.off).length / b.lights.length;
    const lit = dark ? 0.03 : 0.35 + share * 0.45;
    for (const m of this.windows) m.emissiveIntensity += (lit * (dark && Math.random() < 0.02 ? 6 : 1) - m.emissiveIntensity) * Math.min(1, dt * 9);

    b.lights.forEach((l, i) => {
      const v = this.lights[i]!;
      const drained = b.fighters.find((f) => f.light === l);
      let want = l.off || dark ? 0.06 : 1;
      if (drained) want = 0.4 + Math.random() * 0.9;
      v.at.position.y = l.y;
      v.at.visible = !ahead(l.z);
      v.level += (want - v.level) * Math.min(1, dt * 14);
      v.bulb.color.copy(v.on).multiplyScalar(v.level);
      if (v.cone) v.cone.visible = v.level > 0.3;
      const m = v.ring.material as THREE.MeshBasicMaterial;
      m.opacity = l.off || dark ? 0 : drained ? 0.95 : 0.35 + Math.sin(time * 3 + i) * 0.12;
      v.ring.scale.setScalar(drained ? 1 - (drained.drain / 1.5) * 0.7 : 1);
    });

    for (const o of this.houses) {
      o.g.visible = !ahead(o.h.z);
      o.g.position.y = o.h.top - o.from + (o.h.sink > 0 ? Math.sin(time * 70) * 0.06 : 0);
      // A house lets one see who is behind it, from wherever one looks.
      const hides = b.fighters.some((f) => f.state !== 'out' && f.y < o.h.top - 0.3 && f.sort !== 'fan' && hidden(o.h, seeFrom, f));
      o.seen += ((hides ? 0.3 : 1) - o.seen) * Math.min(1, dt * 7);
      for (const m of o.mats) {
        m.transparent = o.seen < 0.98;
        m.opacity = o.seen;
        m.depthWrite = o.seen > 0.6;
      }
    }
    for (const o of this.houses) {
      for (const d of o.h.dents) {
        let g = o.dents.get(d);
        if (!g) {
          o.dents.set(d, (g = this.dent(d, o.h, o.from)));
          o.g.add(g);
        }
        g.scale.setScalar(d.size);
        g.visible = o.seen > 0.6;
      }
      for (const [d, g] of o.dents) if (!o.h.dents.includes(d)) {
        o.g.remove(g);
        o.dents.delete(d);
      }
      o.ruin.visible = o.h.stage > 0;
    }
    this.streets();

    for (const [k, o] of this.blocks) if (!b.blocks.includes(k)) {
      this.group.remove(o);
      this.blocks.delete(k);
    }
    for (const k of b.blocks) {
      if (k.kind === 'house') continue;
      let o = this.blocks.get(k);
      if (!o) this.blocks.set(k, (o = this.platform(k)));
      o.position.set(k.x, k.top, k.z);
      if (k.kind === 'awning') o.visible = !ahead(k.z);
    }
    b.props.forEach((p, i) => {
      let o = this.props.get(p);
      if (!o) {
        this.props.set(p, (o = this.thing(p.kind, i)));
        this.group.add(o);
      }
      o.visible = p.state !== 'gone' && !ahead(p.z);
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0, p.turn, 0);
      if (p.state === 'fly') o.rotation.set(p.turn * 0.7, p.turn, p.turn * 0.4);
      if (p.state === 'fall') {
        const k = 1 - p.t / 0.75;
        o.position.set(p.x + (p.fall!.x - p.x) * k * k, p.y + Math.sin(k * 2.2) * 0.8 - k * k * (p.y * 0.6), p.z + (p.fall!.z - p.z) * k * k);
        o.rotation.set(0, p.turn, -k * k * 1.7);
      }
    });
    for (const [p, o] of this.props) if (!b.props.includes(p)) {
      this.group.remove(o);
      this.props.delete(p);
    }

    while (this.holes.length > b.holes.length) this.group.remove(this.holes.pop()!);
    b.holes.forEach((h, i) => {
      const o = this.holes[i];
      if (o && (h.water || (o.position.x === h.x && o.position.z === h.z))) return;
      if (o) this.group.remove(o);
      this.holes[i] = h.water ? new THREE.Group() : h.slab ? this.pit(h.x, h.z) : this.hole(h.x, h.z, h.hx, h.hz);
    });

    const e = b.event;
    this.train.visible = e?.train !== undefined;
    if (e?.train !== undefined) {
      this.train.position.set(e.train, 0.1, e.z);
      this.train.rotation.y = e.dir > 0 ? Math.PI : 0;
    }
    this.warn.visible = !!e && e.warn > 0;
    if (e && e.warn > 0) {
      const r = e.kind === 'roof' || e.kind === 'pier' ? 5 : e.kind === 'crane' ? 3 : e.kind === 'carousel' ? 4.6 : 3.6;
      const at = e.kind === 'tank' ? { x: e.x * 0.4, y: 0, z: 2 } : { x: e.x, y: e.house?.top ?? 0, z: e.z };
      this.warn.position.set(at.x, at.y + 0.08, at.z);
      this.warn.scale.setScalar(r * (1 + Math.sin(time * 12) * 0.06));
      (this.warn.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(time * 12) * 0.4;
    }

    const s = b.show;
    this.field.visible = !!s?.ring;
    if (s?.ring) {
      this.field.position.set(s.ring.x, s.ring.y + 0.1, s.ring.z);
      this.field.children.forEach((o, i) => {
        // They run inwards, the way the pull goes.
        const p = i < 4 ? 1 - ((time * 0.9 + i / 4) % 1) : 1;
        o.scale.setScalar(s.ring!.r * p);
        if (i < 4) o.position.y = (1 - p) * 3;
      });
    }
    this.more(dt, time);
    this.whip.visible = !!s?.whip && b.villain === 'magna';
    const m = s?.whip && b.fighters.find((f) => f.sort === 'villain');
    if (s?.whip && m) {
      const up = Math.max(0, 1 - s.whip.t) * 4;
      this.whip.position.set(m.x, m.y + 0.2 + up, m.z);
      this.whip.rotation.y = -s.whip.a;
      this.whip.children.forEach((c, i) => {
        c.position.set(3.2 + i * 2.9, 0, -Math.sin(i * 0.5) * i * 0.3);
        c.rotation.y = i * 0.12;
      });
    }

    if (this.rain.visible) {
      const pos = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute;
      const a = pos.array as Float32Array;
      const { long, speed } = this.air;
      for (let i = 0; i < a.length; i += 6) {
        a[i + 1]! -= dt * speed;
        if (a[i + 1]! < 0) a[i + 1]! += 24;
        a[i + 4] = a[i + 1]! + long;
      }
      pos.needsUpdate = true;
    }
  }
}

function subway(cars: number) {
  const g = new THREE.Group();
  const steel = skin('#b4bdd2', { metalness: 0.7, roughness: 0.3 });
  const win = glow('#ffe9a8', 1.4);
  for (let i = 0; i < cars; i++) {
    const c = new THREE.Group();
    c.position.x = i * 2.95;
    add(c, box(2.8, 2, 1.8, 0.2), steel, 0, 1.15, 0);
    for (const s of [-1, 1]) {
      for (const x of [-0.8, 0, 0.8]) add(c, box(0.55, 0.65, 0.05, 0.02), win, x, 1.45, s * 0.9, false);
      add(c, box(2.8, 0.14, 0.05, 0.02), glow('#ff4fd8', 1.3), 0, 0.75, s * 0.91, false);
    }
    if (!i && cars > 1) for (const z of [-0.5, 0.5]) add(c, new THREE.SphereGeometry(0.16, 12, 8), glow('#fff8dd', 2.4), -1.4, 0.8, z, false);
    g.add(c);
  }
  return g;
}
export const BOUNDS = { W, D };
