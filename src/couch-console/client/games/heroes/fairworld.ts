import * as THREE from 'three';
import { add, box, picture } from '../wrestle/kit.ts';
import { DISC, type Block, type PropKind } from './city.ts';
import { RAIL, WHEEL } from './fair.ts';
import { glow, rod, skin } from './figure.ts';
import { crate, fuse } from './harbourworld.ts';
import type { Battle } from './sim.ts';
import { thing, World, type Style } from './world.ts';

// The haunted fair: coloured bulbs in green fog, and rides that run although nobody is there.

const ADS: [string, string][] = [['JEDES LOS GEWINNT', '#ffbe1a'], ['WER WAGT, VERLIERT', '#ff4a5a'], ['EINTRITT: DEINE SEELE', '#8dff5a'], ['HEUTE FREIFAHRT', '#c46bff']];
const CARS = ['#d8263f', '#1fa88a', '#7a3fd0', '#e08a1c'];
const BULBS = ['#ffbe1a', '#ff4a5a', '#8dff5a', '#c46bff'];
const stripes = (c: CanvasRenderingContext2D, w: number, h: number, a: string, b: string, wide: number) => {
  for (let x = 0; x < w; x += wide) {
    c.fillStyle = Math.round(x / wide) % 2 ? a : b;
    c.fillRect(x, 0, wide, h);
  }
};

/** Round enough for its size: there are hundreds of them. */
const ball = (g: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, s: [number, number, number] = [1, 1, 1]) => {
  const [w, h] = r < 0.15 ? [8, 6] : r < 0.4 ? [12, 8] : [18, 12];
  add(g, new THREE.SphereGeometry(r, w, h), m, x, y, z).scale.set(...s);
};
/** A bulb: too small for anybody to count its corners. */
const bead = (g: THREE.Object3D, r: number, m: THREE.Material, x: number, y: number, z: number) => {
  add(g, new THREE.SphereGeometry(r, 8, 6), m, x, y, z, false);
};

export class FairWorld extends World {
  // Set up while the base class builds itself, so they must not be cleared afterwards.
  declare private disc: THREE.Group;
  declare private coaster: THREE.Group;
  declare private wheel: THREE.Group;
  declare private turning: THREE.Group;
  declare private cabins: THREE.Group[];
  declare private track: THREE.CatmullRomCurve3;
  declare private haze: THREE.Mesh[];
  declare private bulbs: THREE.MeshBasicMaterial[];
  declare private rolled: number;

  protected override get style(): Style {
    return { neon: ['#8dff5a', '#c46bff', '#ffbe1a', '#ff4a5a', '#5af0ff'], signs: ['LOSE', 'GRUSEL', 'KASSE', 'POPCORN', 'SPIEGEL', 'HAU DRAUF', 'ZUCKER', 'BUDE', 'GLÜCK', 'SPUK'], walls: ['#1c2a22', '#2e1c40', '#4a1c26', '#3a2a14'], roof: '#2b2140' };
  }
  protected override get air() {
    return { long: 0.07, speed: 0.9, hex: '#b8ff9a', strength: 0.75 };
  }
  protected override thing(kind: PropKind, i: number) {
    if (kind === 'taxi') return bumperCar(CARS[i % CARS.length]!);
    if (kind === 'crate') return prizes(i);
    if (kind === 'horse') return horse(i);
    return thing(kind, i, ADS);
  }
  protected override wall(i: number, w: number, h: number) {
    const [cw, ch] = [Math.round(w * 40), Math.round(h * 40)];
    const front = w > 11;
    const seed = Array.from({ length: 40 }, () => this.rng());
    const draw = (lit: boolean) => (c: CanvasRenderingContext2D) => {
      const pairs = [['#1f3a2a', '#14241c'], ['#3d2460', '#241540'], ['#7a2030', '#b9a78c'], ['#6e4a12', '#2c1f38']] as const;
      if (lit) {
        c.fillStyle = '#000';
        c.fillRect(0, 0, cw, ch);
      } else {
        stripes(c, cw, ch, pairs[i]![0], pairs[i]![1], 40);
        const g = c.createLinearGradient(0, 0, 0, ch);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(4,2,12,.6)');
        c.fillStyle = g;
        c.fillRect(0, 0, cw, ch);
        // Many years in the rain
        for (const s of seed) {
          c.fillStyle = 'rgba(0,0,0,.18)';
          c.fillRect(s * cw, ((s * 7919) % 1) * ch * 0.5, 4, ch * 0.5);
        }
      }
      // Bulbs along the top
      for (let x = 14; x < cw; x += 26) {
        c.fillStyle = lit || (x / 26) % 3 > 1 ? BULBS[(Math.round(x / 26) + i) % 4]! : '#54465a';
        c.beginPath();
        c.arc(x, 32, 6, 0, 7);
        c.fill();
      }
      const mid = cw / 2;
      if (i === 0 && front) {
        // The mouth of the ghost train
        c.fillStyle = lit ? '#0b2a12' : '#cfd8c0';
        c.beginPath();
        c.ellipse(mid, ch * 0.62, 150, ch * 0.5, 0, 0, 7);
        c.fill();
        c.fillStyle = '#030604';
        c.beginPath();
        c.ellipse(mid, ch * 0.86, 84, ch * 0.36, 0, 0, 7);
        c.fill();
        for (const s of [-1, 1]) {
          c.fillStyle = '#030604';
          c.beginPath();
          c.ellipse(mid + s * 62, ch * 0.33, 36, 30, s * 0.3, 0, 7);
          c.fill();
          c.fillStyle = '#8dff5a';
          c.beginPath();
          c.arc(mid + s * 60, ch * 0.34, 12, 0, 7);
          c.fill();
        }
        c.fillStyle = lit ? '#3a4a30' : '#f2efdc';
        for (let k = -3; k <= 3; k++) {
          c.beginPath();
          c.moveTo(mid + k * 21 - 10, ch * (0.53 + Math.abs(k) * 0.025));
          c.lineTo(mid + k * 21 + 10, ch * (0.53 + Math.abs(k) * 0.025));
          c.lineTo(mid + k * 21, ch * 0.68);
          c.fill();
        }
      } else if (i === 1 && front) {
        // Mirrors, and somebody in each of them
        for (let k = 0; k < 6; k++) {
          const x = 46 + (k * (cw - 92)) / 5;
          c.fillStyle = lit ? '#2a1848' : '#8f86c8';
          c.beginPath();
          c.ellipse(x, ch * 0.62, 34, ch * 0.29, 0, 0, 7);
          c.fill();
          c.fillStyle = lit ? '#c46bff' : '#130a24';
          const wide = 7 + (k % 3) * 5;
          c.beginPath();
          c.ellipse(x, ch * 0.7, wide, ch * 0.13, 0, 0, 7);
          c.arc(x, ch * 0.5, 9, 0, 7);
          c.fill();
        }
      } else {
        // Open counters
        for (let x = 40; x + 90 < cw; x += 130) {
          c.fillStyle = lit ? '#7a4a10' : '#e0a040';
          c.fillRect(x, ch * 0.42, 96, ch * 0.34);
          c.fillStyle = lit ? '#1c0f04' : '#2a1808';
          for (let k = 0; k < 4; k++) c.fillRect(x + 8 + k * 23, ch * 0.55, 13, ch * 0.21);
          if (!lit) {
            c.fillStyle = '#8d7a62';
            c.fillRect(x - 6, ch * 0.76, 108, 10);
          }
        }
      }
    };
    return { map: picture(cw, ch, draw(false)), emissiveMap: picture(cw, ch, draw(true)) };
  }

  protected override ground() {
    const g = this.group;
    const S = 24;
    const map = picture(56 * S, 44 * S, (c) => {
      const r = (x0: number, z0: number, x1: number, z1: number, color: string) => {
        c.fillStyle = color;
        c.fillRect((x0 + 28) * S, (z0 + 22) * S, (x1 - x0) * S, (z1 - z0) * S);
      };
      r(-28, -22, 28, 22, '#1d2420');
      const blot = (n: number, color: string, least: number, most: number) => {
        c.fillStyle = color;
        for (let i = 0; i < n; i++) {
          c.beginPath();
          c.ellipse(this.rng() * 56 * S, this.rng() * 44 * S, (least + this.rng() * most) * S, (least + this.rng() * most) * S * 0.6, this.rng() * 3, 0, 7);
          c.fill();
        }
      };
      // Trodden grass, and the path between the booths
      blot(160, 'rgba(38, 62, 40, .35)', 0.4, 1.8);
      r(-28, -2.6, 28, 7.6, '#2a2430');
      // Around the carousel, and from there out between the booths
      c.fillStyle = '#2a2430';
      c.beginPath();
      c.arc((DISC.x + 28) * S, (DISC.z + 22) * S, 8 * S, 0, 7);
      c.fill();
      r(6.8, -22, 10, 0, '#2a2430'), r(-9.6, -22, -6, 0, '#2a2430'), r(-9.4, 4, -3.2, 22, '#2a2430'), r(4.4, 4, 11, 22, '#2a2430');
      blot(90, 'rgba(12, 10, 20, .28)', 0.3, 1.4);
      blot(34, 'rgba(150, 255, 120, .06)', 0.6, 2);
      // Lost tickets and confetti
      for (let i = 0; i < 420; i++) {
        c.fillStyle = ['#ffbe1a', '#ff4a5a', '#c46bff', '#d8d0c0'][i % 4]! + (i % 3 ? '66' : 'aa');
        c.fillRect(this.rng() * 56 * S, this.rng() * 44 * S, 5, 3);
      }
      // Where the coaster comes through
      r(-28, RAIL.z - 1.45, 28, RAIL.z + 1.45, '#141018');
      for (let x = -28; x < 28; x += 1.2) for (const s of [-1, 1]) {
        c.fillStyle = Math.round(x / 1.2) % 2 ? '#8a6a10' : '#17131c';
        c.fillRect((x + 28) * S, (RAIL.z + s * 1.4 - 0.09 + 22) * S, 1.2 * S, 0.18 * S);
      }
      // Under the carousel
      c.fillStyle = '#0e0a16';
      c.beginPath();
      c.arc((DISC.x + 28) * S, (DISC.z + 22) * S, (DISC.r + 0.35) * S, 0, 7);
      c.fill();
    });
    add(g, new THREE.PlaneGeometry(56, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.15 })).castShadow = false;
    add(g, new THREE.PlaneGeometry(240, 200).rotateX(-Math.PI / 2), skin('#0f1613', { roughness: 1 }), 0, -0.06, -30, false).receiveShadow = false;

    // The carousel: a painted disc, a mast, and a crown of bulbs so high that nobody is hidden.
    this.disc = new THREE.Group();
    this.disc.position.set(DISC.x, 0.05, DISC.z);
    const top = picture(512, 512, (c) => {
      for (let k = 0; k < 16; k++) {
        c.fillStyle = k % 2 ? '#7a1f3a' : '#c9b184';
        c.beginPath();
        c.moveTo(256, 256);
        c.arc(256, 256, 254, (k / 16) * Math.PI * 2, ((k + 1) / 16) * Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#ffbe1a';
      c.lineWidth = 12;
      for (const r of [246, 92]) {
        c.beginPath();
        c.arc(256, 256, r, 0, 7);
        c.stroke();
      }
    });
    add(this.disc, new THREE.CircleGeometry(DISC.r, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: top, roughness: 0.45, emissiveMap: top, emissive: '#ffffff', emissiveIntensity: 0.16 }), 0, 0, 0, false);
    const gold = skin('#c9952c', { metalness: 0.7, roughness: 0.3 });
    const crown = new THREE.Group();
    add(crown, new THREE.CylinderGeometry(0.16, 0.42, 6.2, 14), gold, 0, 3.1, 0);
    add(crown, new THREE.TorusGeometry(2.5, 0.09, 8, 48).rotateX(Math.PI / 2), gold, 0, 5.7, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      rod(crown, [0, 6.2, 0], [Math.cos(a) * 2.5, 5.7, Math.sin(a) * 2.5], 0.05, gold);
    }
    ball(crown, 0.34, glow('#ffbe1a', 1.6), 0, 6.4, 0);
    this.disc.add(fuse(crown));
    this.bulbs = BULBS.map((hex) => glow(hex, 1.8));
    const shine = new THREE.Group();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      bead(shine, 0.12, this.bulbs[k % 4]!, Math.cos(a) * DISC.r, 0.06, Math.sin(a) * DISC.r);
      if (k % 2) bead(shine, 0.13, this.bulbs[k % 4]!, Math.cos(a) * 2.5, 5.62, Math.sin(a) * 2.5);
    }
    this.disc.add(fuse(shine));
    g.add(this.disc);
  }

  protected override skyline() {
    const g = this.group;
    // The coaster: flat through the fair, then up at both ends and round behind it.
    const p = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    this.track = new THREE.CatmullRomCurve3([p(-24, 0.16, RAIL.z), p(-12, 0.16, RAIL.z), p(0, 0.16, RAIL.z), p(12, 0.16, RAIL.z), p(24, 0.16, RAIL.z), p(31, 3, 3), p(34, 9, -8), p(31, 15, -20), p(20, 17, -30), p(10, 9, -33), p(0, 18, -34), p(-10, 9, -33), p(-20, 17, -30), p(-31, 15, -20), p(-34, 9, -8), p(-31, 3, 3)], true, 'catmullrom', 0.4);
    const iron = skin('#a3243c', { metalness: 0.4, roughness: 0.4, emissive: '#a3243c', emissiveIntensity: 0.35 });
    const bone = skin('#6e6478', { roughness: 0.8 });
    const n = 260;
    const [left, right]: THREE.Vector3[][] = [[], []];
    const ties = new THREE.Group();
    for (let k = 0; k < n; k++) {
      const at = this.track.getPointAt(k / n);
      const way = this.track.getTangentAt(k / n);
      const side = new THREE.Vector3(-way.z, 0, way.x).normalize().multiplyScalar(0.62);
      left!.push(at.clone().add(side)), right!.push(at.clone().sub(side));
      if (k % 2 === 0) rod(ties, at.clone().add(side).toArray(), at.clone().sub(side).toArray(), 0.05, bone);
      if (k % 9 === 0 && at.y > 2) for (const s of [-1.1, 1.1]) rod(ties, [at.x, at.y, at.z], [at.x + side.x * s * 2, 0, at.z + side.z * s * 2], 0.1, bone);
    }
    for (const line of [left!, right!]) add(ties, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true), 320, 0.07, 6, true), iron, 0, 0, 0);
    g.add(fuse(ties));
    this.coaster = new THREE.Group();
    for (let k = 0; k < 4; k++) this.coaster.add(skullCar(k));
    g.add(this.coaster);

    // The big wheel at its place behind the hall of mirrors.
    this.wheel = new THREE.Group();
    this.turning = new THREE.Group();
    this.wheel.add(this.turning);
    const steel = skin('#5a4a78', { metalness: 0.6, emissive: '#5a4a78', emissiveIntensity: 0.3 });
    const rim = new THREE.Group();
    for (const z of [-0.6, 0.6]) {
      add(rim, new THREE.TorusGeometry(WHEEL.r, 0.13, 8, 64), steel, 0, 0, z);
      add(rim, new THREE.TorusGeometry(WHEEL.r * 0.55, 0.07, 8, 48), steel, 0, 0, z);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        rod(rim, [0, 0, z], [Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, z], 0.05, steel);
        bead(rim, 0.13, this.bulbs[k % 4]!, Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, z * 1.25);
        bead(rim, 0.09, this.bulbs[(k + 1) % 4]!, Math.cos(a) * WHEEL.r * 0.55, Math.sin(a) * WHEEL.r * 0.55, z * 1.2);
      }
    }
    add(rim, new THREE.CylinderGeometry(0.5, 0.5, 1.7, 18).rotateX(Math.PI / 2), skin('#ffbe1a', { metalness: 0.5 }), 0, 0, 0);
    this.turning.add(fuse(rim));
    this.cabins = Array.from({ length: 8 }, (_, k) => {
      const c = new THREE.Group();
      const m = skin(CARS[k % 4]!, { emissive: CARS[k % 4]!, emissiveIntensity: 0.35 });
      add(c, box(0.95, 0.55, 0.9, 0.15), m, 0, -0.85, 0);
      add(c, new THREE.ConeGeometry(0.72, 0.4, 12), m, 0, -0.05, 0);
      for (const s of [-0.38, 0.38]) rod(c, [s, -0.6, 0], [s, -0.2, 0], 0.035, steel);
      const o = fuse(c);
      this.wheel.add(o);
      return o;
    });
    this.rolled = 0;
    g.add(this.wheel);
    const legs = new THREE.Group();
    for (const z of [-1.1, 1.1]) for (const s of [-1, 1]) rod(legs, [16, 9.4, -20 + z], [16 + s * 4, 0, -20 + z * 1.8], 0.2, steel);
    g.add(fuse(legs));

    // A big top, dead trees, a fence, and a moon that is too large.
    const tent = new THREE.Group();
    tent.position.set(-19, 0, -27);
    const cloth = picture(512, 64, (c) => stripes(c, 512, 64, '#6e1a34', '#b7a07a', 32));
    const canvas = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9, emissiveMap: cloth, emissive: '#ffffff', emissiveIntensity: 0.22 });
    add(tent, new THREE.CylinderGeometry(9, 9.4, 5, 32, 1, true), canvas, 0, 2.5, 0);
    add(tent, new THREE.ConeGeometry(9.8, 7, 32, 1, true), canvas, 0, 8.5, 0);
    bead(tent, 0.4, this.bulbs[0]!, 0, 12.2, 0);
    for (let k = 0; k < 18; k++) bead(tent, 0.18, this.bulbs[k % 4]!, Math.cos(k * 0.349) * 9.7, 5.1, Math.sin(k * 0.349) * 9.7);
    g.add(fuse(tent));
    const bark = skin('#120f18', { roughness: 1 });
    const wood = new THREE.Group();
    for (const [x, z, s] of [[-27, -14, 1.1], [27.5, -13, 1.2], [-28, 12, 0.9], [28, 13, 1], [4, -24, 1.3], [-6.5, -25, 1]] as const) {
      const branch = (from: THREE.Vector3, a: number, long: number, r: number, left: number) => {
        const to = from.clone().add(new THREE.Vector3(Math.sin(a) * long, Math.cos(a) * long, (this.rng() - 0.5) * long * 0.7));
        rod(wood, from.toArray(), to.toArray(), r, bark);
        if (left) for (const t of [-0.5, 0.45]) branch(to, a + t + (this.rng() - 0.5) * 0.4, long * 0.7, r * 0.62, left - 1);
      };
      branch(new THREE.Vector3(x, 0, z), (this.rng() - 0.5) * 0.3, 3 * s, 0.32 * s, 3);
    }
    for (let x = -27; x <= 27; x += 1.5) {
      add(wood, new THREE.ConeGeometry(0.09, 2.4, 6), bark, x, 1.2, -17.8);
      if (x < 26) add(wood, box(1.5, 0.08, 0.06, 0.02), bark, x + 0.75, 1.5, -17.8);
    }
    g.add(fuse(wood));
    const moon = picture(256, 256, (c) => {
      const s = c.createRadialGradient(128, 128, 60, 128, 128, 128);
      s.addColorStop(0, 'rgba(216,255,170,.55)');
      s.addColorStop(1, 'rgba(160,255,120,0)');
      c.fillStyle = s;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#e4f0b8';
      c.beginPath();
      c.arc(128, 128, 66, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(120,140,90,.35)';
      for (const [x, y, r] of [[108, 112, 16], [146, 140, 20], [138, 100, 9], [112, 152, 11]] as const) c.beginPath(), c.arc(x, y, r, 0, 7), c.fill();
    });
    add(g, new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: moon, transparent: true, fog: false, depthWrite: false }), 17, 27, -80, false);

    // Fog that crawls over the ground.
    const mist = picture(256, 128, (c) => {
      for (const [x, y, r] of [[90, 64, 60], [150, 60, 58], [124, 74, 52], [60, 70, 40], [196, 68, 44]] as const) {
        const s = c.createRadialGradient(x, y, 0, x, y, r);
        s.addColorStop(0, 'rgba(255,255,255,.4)');
        s.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = s;
        c.fillRect(0, 0, 256, 128);
      }
    });
    this.haze = Array.from({ length: 9 }, (_, k) => {
      const o = add(g, new THREE.PlaneGeometry(17, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mist, color: k % 2 ? '#5f9a5a' : '#6a5a9a', transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.4 + k * 0.03, -13 + k * 3.4, false);
      o.receiveShadow = false;
      return o;
    });
  }

  protected override platform(b: Block) {
    const g = new THREE.Group();
    const gold = skin('#c9952c', { metalness: 0.7, roughness: 0.3 });
    if (b.kind === 'awning') {
      const n = 7;
      for (let k = 0; k < n; k++) {
        const m = skin(k % 2 ? '#c9b184' : '#8a2038', { roughness: 0.8, emissive: k % 2 ? '#c9b184' : '#8a2038', emissiveIntensity: 0.15 });
        const w = (b.hx * 2) / n;
        add(g, box(w, 0.12, b.hz * 2, 0.02), m, -b.hx + (k + 0.5) * w, -0.07, 0);
        add(g, new THREE.CylinderGeometry(w / 2, w / 2, 0.06, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(-Math.PI / 2), m, -b.hx + (k + 0.5) * w, -0.12, b.hz);
      }
      for (let k = 0; k <= n; k++) bead(g, 0.08, this.bulbs[k % 4]!, -b.hx + (k * b.hx * 2) / n, 0, b.hz);
    } else if (b.kind === 'gondola') {
      // A cabin of the big wheel, hanging from nothing.
      const m = skin('#7a3fd0', { emissive: '#7a3fd0', emissiveIntensity: 0.25 });
      add(g, box(b.hx * 2, 0.3, b.hz * 2, 0.14), m, 0, -0.16, 0);
      const plank = ['#4a2a6e', '#3a2058'].map((c) => skin(c, { roughness: 0.8 }));
      for (let k = 0; k < 8; k++) add(g, box((b.hx * 1.9) / 8 - 0.04, 0.06, b.hz * 1.84, 0.02), plank[k % 2]!, -b.hx * 0.95 + ((k + 0.5) * b.hx * 1.9) / 8, 0, 0);
      add(g, new THREE.TorusGeometry(b.hz * 0.6, 0.06, 6, 28).rotateX(Math.PI / 2), gold, 0, 0.03, 0, false);
      add(g, box(b.hx * 1.7, 0.5, b.hz * 1.6, 0.24), skin('#3b2060'), 0, -0.5, 0);
      for (const s of [-1, 1]) {
        add(g, box(b.hx * 2, 0.08, 0.08, 0.03), gold, 0, 0.03, s * b.hz);
        add(g, box(0.08, 0.08, b.hz * 2, 0.03), gold, s * b.hx, 0.03, 0);
        for (let k = -2; k <= 2; k++) bead(g, 0.1, this.bulbs[(k + 2) % 4]!, k * b.hx * 0.48, -0.15, s * b.hz * 1.02);
      }
      add(g, new THREE.TorusGeometry(1.2, 0.05, 8, 32).rotateX(Math.PI / 2), glow('#8dff5a', 1.8), 0, -0.95, 0, false);
    } else return super.platform(b);
    this.group.add(fuse(g));
    return g;
  }

  protected override more(dt: number, time: number) {
    const b: Battle = this.battle;
    const e = b.event;
    const dark = b.dark > 0;
    const mad = b.spin > 1.5;
    this.disc.rotation.y = -b.disc;
    this.bulbs.forEach((m, i) => m.color.set(BULBS[i]!).multiplyScalar(dark ? 0.12 : (Math.sin(time * (mad ? 14 : 3) + i * 1.57) > 0 ? 2 : 0.75)));

    // Cars follow each other along the rails; when none is due they rattle about up there behind the fair.
    const ride = e?.kind === 'coaster' ? e.ride : undefined;
    const long = this.track.getLength();
    this.coaster.children.forEach((c, i) => {
      if (ride !== undefined && e) {
        const x = ride - e.dir * (1.3 + i * 2.65);
        c.visible = Math.abs(x) < 34;
        c.position.set(x, 0.16 + Math.max(0, Math.abs(x) - 24) ** 1.35 * 0.25, RAIL.z);
        c.rotation.set(0, e.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(time * 40 + i) * 0.02);
        return;
      }
      const t = 0.42 + ((time * 0.028) % 0.45) - (i * 2.65) / long;
      const at = this.track.getPointAt(t);
      c.visible = true;
      c.position.copy(at);
      c.lookAt(at.clone().add(this.track.getTangentAt(t)));
    });

    const loose = e?.kind === 'wheel' ? e.ride : undefined;
    if (loose !== undefined) {
      this.wheel.position.set(loose, WHEEL.r + 0.1 + Math.abs(Math.sin(loose * 1.4)) * 0.2, WHEEL.z);
      this.rolled = -loose / WHEEL.r;
      this.wheel.rotation.x = Math.sin(time * 3) * 0.05;
    } else {
      const shake = e?.kind === 'wheel' && e.warn > 0 ? 1 : 0;
      this.wheel.position.set(16 + Math.sin(time * 31) * 0.15 * shake, 9.4 + Math.sin(time * 43) * 0.12 * shake, -20);
      this.wheel.rotation.x = 0;
      this.rolled += dt * (0.12 + shake * 2.4);
    }
    this.turning.rotation.z = this.rolled;
    this.cabins.forEach((c, k) => {
      const a = this.rolled + (k / 8) * Math.PI * 2 + 0.2;
      c.position.set(Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0);
      // Rolling, they are flung about.
      c.rotation.z = loose !== undefined ? a + 1.2 : Math.sin(time * 1.4 + k) * 0.12;
    });
    this.haze.forEach((o, k) => {
      // Large and see-through is slow to draw: gone when the machine has to save.
      o.visible = this.rain.visible;
      o.position.x = ((time * (0.5 + (k % 3) * 0.22) + k * 13) % 62) - 31;
      (o.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(time * 0.5 + k * 2) * 0.09;
    });
  }
}

/** One car of the coaster; the first has a face. Ahead is +z. */
function skullCar(k: number) {
  const g = new THREE.Group();
  const m = skin(k % 2 ? '#3b2060' : '#8a1f38', { metalness: 0.4, roughness: 0.3, emissive: k % 2 ? '#3b2060' : '#8a1f38', emissiveIntensity: 0.3 });
  const gold = skin('#d9a02c', { metalness: 0.7, roughness: 0.3 });
  add(g, box(1.7, 0.8, 2.3, 0.25), m, 0, 0.65, 0);
  add(g, box(1.4, 0.7, 0.3, 0.12), gold, 0, 1.2, -0.7);
  add(g, box(1.78, 0.09, 2.36, 0.04), gold, 0, 0.9, 0);
  for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.16, 14).rotateZ(Math.PI / 2), skin('#18141f'), s * 0.8, 0.25, z);
  if (k) {
    // Passengers who have been on it for a long time
    const pale = glow('#a8ffc0', 0.75, { transparent: true, opacity: 0.6 });
    for (const s of [-0.38, 0.38]) ball(g, 0.3, pale, s, 1.45, -0.15, [1, 1.25, 1]);
  } else {
    const bone = skin('#e8e2c8', { roughness: 0.6, emissive: '#e8e2c8', emissiveIntensity: 0.2 });
    ball(g, 0.95, bone, 0, 1.2, 0.95, [1, 1.05, 0.85]);
    add(g, box(1.1, 0.42, 0.7, 0.14), bone, 0, 0.45, 1.35);
    for (const s of [-1, 1]) {
      ball(g, 0.27, skin('#0a060e'), s * 0.36, 1.3, 1.62, [1, 1.1, 0.5]);
      ball(g, 0.12, glow('#ff3a2a', 2.6), s * 0.36, 1.3, 1.76);
    }
    for (let i = -2; i <= 2; i++) add(g, box(0.15, 0.26, 0.1, 0.03), skin('#fffbe6'), i * 0.19, 0.72, 1.72);
  }
  return fuse(g);
}
/** In the place of a taxi: front to +x. */
export function bumperCar(hex: string) {
  const g = new THREE.Group();
  const m = skin(hex, { metalness: 0.45, roughness: 0.25, emissive: hex, emissiveIntensity: 0.25 });
  add(g, box(2.5, 0.35, 1.8, 0.17), skin('#17131c', { roughness: 0.9 }), 0, 0.3, 0);
  add(g, box(2.2, 0.6, 1.5, 0.25), m, 0, 0.68, 0);
  add(g, box(0.5, 0.7, 1.2, 0.16), skin('#2a2038'), -0.55, 1.15, 0);
  add(g, box(0.6, 0.2, 1.2, 0.1), glow('#fff2c0', 0.7), 0.8, 0.95, 0);
  rod(g, [-1, 0.8, 0], [-1.15, 3, 0], 0.045, skin('#8a8298', { metalness: 0.7 }));
  ball(g, 0.14, glow('#9ad8ff', 2.2), -1.15, 3.05, 0);
  for (const s of [-1, 1]) {
    ball(g, 0.17, glow('#fff3c0', 2), 1.14, 0.72, s * 0.45);
    add(g, box(2.3, 0.07, 0.05, 0.02), glow('#ffbe1a', 1.5), 0, 0.52, s * 0.9, false);
  }
  const wheel = add(g, new THREE.TorusGeometry(0.25, 0.05, 8, 18).rotateY(Math.PI / 2), skin('#17131c'), 0.35, 1.15, 0);
  wheel.rotation.z = 0.5;
  return fuse(g);
}
/** A box full of prizes nobody ever won. */
function prizes(i: number) {
  const g = new THREE.Group();
  g.add(crate(['#6a2a50', '#2f5a4a', '#7a5a1c'][i % 3]!));
  for (let k = 0; k < 4; k++) {
    const m = skin(['#c98a5a', '#b05a8a', '#7a9ad0', '#d0b070'][(k + i) % 4]!, { roughness: 1 });
    const x = -0.85 + k * 0.56;
    ball(g, 0.3, m, x, 1.95, 0), ball(g, 0.24, m, x, 2.35, 0.05);
    for (const s of [-1, 1]) ball(g, 0.09, m, x + s * 0.17, 2.55, 0), ball(g, 0.04, glow('#ff4a3a', 2), x + s * 0.09, 2.38, 0.27);
  }
  return fuse(g);
}
/** A horse of the carousel, on its pole; front to +x. */
export function horse(i = 0) {
  const g = new THREE.Group();
  const coat = skin(['#d8d2c4', '#3a3046', '#b8a88c', '#8a8298'][i % 4]!, { roughness: 0.4, emissive: '#8dff5a', emissiveIntensity: 0.05 });
  const red = skin('#a3243c', { emissive: '#a3243c', emissiveIntensity: 0.25 });
  const gold = skin('#d9a02c', { metalness: 0.7, roughness: 0.3 });
  ball(g, 0.46, coat, 0, 1.25, 0, [1.55, 0.9, 0.8]);
  rod(g, [0.5, 1.4, 0], [0.88, 2.05, 0], 0.2, coat);
  ball(g, 0.24, coat, 1.05, 2.12, 0, [1.5, 0.85, 0.75]);
  for (const s of [-1, 1]) {
    rod(g, [0.5, 1.1, s * 0.2], [0.85, 0.72, s * 0.22], 0.09, coat), rod(g, [0.85, 0.72, s * 0.22], [0.66, 0.42, s * 0.22], 0.075, coat);
    rod(g, [-0.5, 1.1, s * 0.2], [-0.85, 0.7, s * 0.22], 0.1, coat), rod(g, [-0.85, 0.7, s * 0.22], [-1.1, 0.42, s * 0.22], 0.075, coat);
    ball(g, 0.055, glow('#8dff5a', 2.4), 1.12, 2.2, s * 0.17);
    add(g, new THREE.ConeGeometry(0.06, 0.2, 6), coat, 0.88, 2.38, s * 0.09);
  }
  for (let k = 0; k < 5; k++) ball(g, 0.13, red, 0.42 + k * 0.1, 1.72 + k * 0.14, 0, [1, 1, 0.5]);
  rod(g, [-0.68, 1.35, 0], [-1.05, 0.95, 0], 0.1, red);
  add(g, box(0.6, 0.14, 0.82, 0.06), red, -0.05, 1.64, 0);
  rod(g, [0, 0, 0], [0, 3.1, 0], 0.045, gold);
  ball(g, 0.1, gold, 0, 3.15, 0);
  return fuse(g);
}
/** A sheet, two eyes and a mouth; ahead is +z. */
export function spook() {
  const g = new THREE.Group();
  const sheet = glow('#b8ffc8', 0.85, { transparent: true, opacity: 0.72 });
  const hole = new THREE.MeshBasicMaterial({ color: '#06140c' });
  ball(g, 0.5, sheet, 0, 0.2, 0, [1, 1.1, 0.9]);
  add(g, new THREE.CylinderGeometry(0.48, 0.62, 0.8, 18, 1, true), sheet, 0, -0.25, 0, false);
  for (let k = 0; k < 7; k++) ball(g, 0.17, sheet, Math.cos(k * 0.9) * 0.5, -0.66, Math.sin(k * 0.9) * 0.5);
  for (const s of [-1, 1]) {
    ball(g, 0.11, hole, s * 0.19, 0.3, 0.42, [1, 1.5, 0.5]);
    ball(g, 0.15, sheet, s * 0.6, -0.05, 0.25, [1.5, 0.8, 1]);
  }
  ball(g, 0.13, hole, 0, -0.02, 0.46, [1, 1.6, 0.5]);
  return fuse(g);
}
