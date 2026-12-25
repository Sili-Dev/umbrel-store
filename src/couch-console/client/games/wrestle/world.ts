import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PRESS_EVERY, type Block } from './arenas.ts';
import type { Fight } from './sim.ts';

// What the maps look like. All that moves is read from the fight.

const mat = (color: THREE.ColorRepresentation, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more });
const box = (x: number, y: number, z: number, r = 0.1) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.1, y / 2.1, z / 2.1));

function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
function add(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  to.add(mesh);
  return mesh;
}
/** A steady stream of numbers, so a map looks the same every time. */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

interface Look {
  sky: [string, string];
  sun: string;
  from: [number, number, number];
  ground: string;
  /** Colour of what splashes when someone falls. */
  splash: string;
  /** How far the camera looks down. */
  pitch: number;
}
const LOOKS: Record<string, Look> = {
  dach: { sky: ['#4a3f8f', '#ff9e6b'], sun: '#ffd2a0', from: [-9, 16, 8], ground: '#6b5ba8', splash: '#fffdf6', pitch: 0.5 },
  laster: { sky: ['#4fb0f5', '#dff4ff'], sun: '#fff3d6', from: [-8, 18, 9], ground: '#8fce5a', splash: '#e8dcb8', pitch: 0.4 },
  wurst: { sky: ['#3f5a63', '#7fa39f'], sun: '#fff3dd', from: [-5, 18, 7], ground: '#7d9a94', splash: '#e8837a', pitch: 0.5 },
  eis: { sky: ['#3f9be0', '#d8f2ff'], sun: '#fffbe8', from: [8, 16, 7], ground: '#7fc4ea', splash: '#e8f8ff', pitch: 0.5 },
  karussell: { sky: ['#2c1536', '#a8344a'], sun: '#ffd0a0', from: [-7, 18, 6], ground: '#ff6a3a', splash: '#ff9a2e', pitch: 0.54 },
};

export interface World {
  group: THREE.Group;
  look: Look;
  update(f: Fight, dt: number, time: number): void;
}

export function buildWorld(f: Fight): World {
  const group = new THREE.Group();
  const look = LOOKS[f.arena.id]!;
  const ticks: ((f: Fight, dt: number, time: number) => void)[] = [];
  const rng = dice(77);

  const sky = add(group, new THREE.SphereGeometry(190, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: picture(8, 256, (c) => {
    const g = c.createLinearGradient(0, 60, 0, 150);
    g.addColorStop(0, look.sky[0]);
    g.addColorStop(1, look.sky[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 256);
  }) }), 0, 0, 0, false);
  sky.receiveShadow = false;

  const pieces = f.blocks.map((b) => {
    const g = new THREE.Group();
    MAKE[b.look]!(g, b, ticks);
    g.position.set(b.x, b.top, b.z);
    group.add(g);
    return g;
  });
  ticks.push((f, _dt, time) => {
    f.blocks.forEach((b, i) => {
      const g = pieces[i]!;
      const shake = b.crack !== undefined && b.crack < 2.2 ? Math.sin(time * 45) * 0.05 : 0;
      g.position.set(b.x + shake, b.top, b.z);
      g.visible = !b.gone;
      if (b.crack !== undefined) g.rotation.z = Math.min(0.12, b.crack * 0.03);
    });
  });
  AROUND[f.arena.id]!(group, f, ticks, rng);

  return { group, look, update: (f, dt, time) => ticks.forEach((t) => t(f, dt, time)) };
}

type Ticks = ((f: Fight, dt: number, time: number) => void)[];

const stripes = (a: string, b: string, n: number) => picture(n * 16, 8, (c) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = i % 2 ? b : a;
    c.fillRect(i * 16, 0, 16, 8);
  }
});

const MAKE: Record<string, (g: THREE.Group, b: Block, ticks: Ticks) => void> = {
  roof(g, b) {
    const wall = (rx: number) => mat('#ffffff', { map: windows('#7a5f9e', rx, 8) });
    const top = mat('#ffffff', { map: picture(256, 256, (c) => {
      c.fillStyle = '#8d86a8';
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#837c9f';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) c.fillRect(i * 32, j * 32, 32, 32);
    }) });
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [wall(7), wall(7), top, top, wall(9), wall(9)], 0, -b.h / 2, 0);
    // A painted edge, so that one sees where it ends.
    const edge = mat('#ffc928');
    for (const s of [-1, 1]) {
      add(g, box(b.hx * 2, 0.12, 0.3), edge, 0, 0, s * (b.hz - 0.15));
      add(g, box(0.3, 0.12, b.hz * 2), edge, s * (b.hx - 0.15), 0, 0);
    }
  },
  ring(g, b) {
    const top = mat('#ffffff', { map: picture(512, 400, (c) => {
      c.fillStyle = '#fff4dc';
      c.fillRect(0, 0, 512, 400);
      c.strokeStyle = '#4f97ff';
      c.lineWidth = 26;
      c.strokeRect(13, 13, 486, 374);
      c.fillStyle = '#ff5a47';
      c.beginPath();
      c.arc(256, 200, 92, 0, 7);
      c.fill();
      c.fillStyle = '#ffc928';
      c.beginPath();
      for (let i = 0; i < 10; i++) c.lineTo(256 + Math.cos((i / 10) * Math.PI * 2 - Math.PI / 2) * (i % 2 ? 30 : 74), 200 + Math.sin((i / 10) * Math.PI * 2 - Math.PI / 2) * (i % 2 ? 30 : 74));
      c.fill();
    }) });
    const skirt = mat('#ffffff', { map: stripes('#ff5a47', '#fffdf6', 20) });
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [skirt, skirt, top, top, skirt, skirt], 0, -b.h / 2, 0);
    const colors = ['#ff5a47', '#fffdf6', '#4f97ff'];
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      add(g, new THREE.CylinderGeometry(0.16, 0.16, 1.5, 12), mat('#d9dde6', { metalness: 0.3, roughness: 0.3 }), x * b.hx, 0.75, z * b.hz);
      add(g, box(0.5, 1.1, 0.5, 0.18), mat(x * z > 0 ? '#ff5a47' : '#4f97ff'), x * (b.hx - 0.12), 0.72, z * (b.hz - 0.12));
    }
    colors.forEach((c, i) => {
      const y = 0.4 + i * 0.36;
      const m = mat(c, { roughness: 0.4 });
      for (const s of [-1, 1]) {
        add(g, new THREE.CylinderGeometry(0.055, 0.055, b.hx * 2, 8).rotateZ(Math.PI / 2), m, 0, y, s * b.hz);
        add(g, new THREE.CylinderGeometry(0.055, 0.055, b.hz * 2, 8).rotateX(Math.PI / 2), m, s * b.hx, y, 0);
      }
    });
  },
  truck(g, b, ticks) {
    // A wagon for moving zoo animals: planks on top, barred windows, hay inside.
    const one = b.z < 0;
    const wall = mat(one ? '#2fb5a8' : '#ffb52e', { roughness: 0.55 });
    const frame = mat(one ? '#1d7f7a' : '#e8662e', { roughness: 0.55 });
    const top = mat('#ffffff', { map: picture(512, 160, (c) => {
      const r = dice(one ? 9 : 21);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = ['#e0b27a', '#d6a56b', '#e8bd88', '#cf9c61'][Math.floor(r() * 4)]!;
        c.fillRect(i * 32, 0, 32, 160);
        c.fillStyle = '#a87646';
        c.fillRect(i * 32, 0, 3, 160);
        for (const y of [10, 146]) { c.beginPath(); c.arc(i * 32 + 17, y, 3, 0, 7); c.fill(); }
      }
    }) });
    add(g, new THREE.BoxGeometry(b.hx * 2, 1.9, b.hz * 2), [wall, wall, top, wall, wall, wall], 0, -0.95, 0);
    for (const s of [-1, 1]) {
      for (const y of [-0.08, -1.84]) add(g, box(b.hx * 2 + 0.1, 0.2, 0.2, 0.05), frame, 0, y, s * b.hz);
      for (let x = -b.hx + 1.9; x < b.hx - 2; x += 3.2) {
        add(g, box(2, 1, 0.08, 0.04), mat('#5a3d2a'), x, -0.95, s * (b.hz + 0.01), false);
        add(g, box(1.9, 0.34, 0.1, 0.05), mat('#ffd86a'), x, -1.28, s * (b.hz + 0.02), false);
        for (let k = -3; k <= 3; k++) add(g, new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8), mat('#fffdf6'), x + k * 0.3, -0.95, s * (b.hz + 0.09), false);
      }
      add(g, box(0.12, 1.7, b.hz - 0.25, 0.05), frame, -b.hx - 0.03, -0.98, s * (b.hz / 2));
    }
    add(g, new THREE.BoxGeometry(b.hx * 2, 0.25, 2), mat('#3b3f4d'), 0, -2.05, 0);
    wheels(g, [-7, -5.7, 3, 6.6, 8.6], b.hz - 0.4, ticks);
  },
  cab(g, b) {
    const white = mat(b.z < 0 ? '#ff7a59' : '#4f97ff', { roughness: 0.35 });
    const grey = mat('#fff4dc', { roughness: 0.6 });
    const glass = mat('#26323f', { roughness: 0.1 });
    add(g, box(b.hx * 2, 3.1, b.hz * 2, 0.35), white, 0, -1.7, 0);
    add(g, box(b.hx * 2 - 0.1, 0.32, b.hz * 2 - 0.1, 0.14), grey, 0, -0.14, 0);
    add(g, box(1.3, 1.5, b.hz * 2 - 0.3, 0.3), white, 1.5, -2.6, 0);
    add(g, box(0.12, 1, b.hz * 2 - 0.7, 0.05), glass, b.hx, -1.1, 0);
    for (const s of [-1, 1]) {
      add(g, box(1.2, 0.8, 0.1, 0.05), glass, 0.35, -1.1, s * b.hz);
      add(g, new THREE.SphereGeometry(0.2, 14, 10), mat('#fff6c8', { emissive: '#ffe58a', emissiveIntensity: 0.7 }), 2.1, -2.6, s * 1.5);
      const pipe = add(g, new THREE.CylinderGeometry(0.14, 0.14, 2.6, 12), mat('#c9ced9', { metalness: 0.6, roughness: 0.25 }), -b.hx - 0.02, -0.1, s * (b.hz + 0.18));
      add(pipe, new THREE.CylinderGeometry(0.19, 0.19, 0.3, 12), mat('#777d8c'), 0, 1.3, 0);
    }
  },
  steel(g, b) {
    const top = mat('#ffffff', { map: picture(256, 400, (c) => {
      c.fillStyle = '#aeb9c4';
      c.fillRect(0, 0, 256, 400);
      c.strokeStyle = '#97a3b0';
      c.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 400); c.stroke(); }
      for (let i = 0; i <= 6; i++) { c.beginPath(); c.moveTo(0, i * 66.6); c.lineTo(256, i * 66.6); c.stroke(); }
      // Where the press comes down.
      c.save();
      c.beginPath();
      c.arc(128, 200, 60, 0, 7);
      c.arc(128, 200, 47, 0, 7, true);
      c.clip();
      for (let i = -20; i < 20; i++) {
        c.fillStyle = i % 2 ? '#ffc928' : '#26262e';
        c.beginPath();
        c.moveTo(i * 16, 100); c.lineTo(i * 16 + 16, 100); c.lineTo(i * 16 + 216, 300); c.lineTo(i * 16 + 200, 300);
        c.fill();
      }
      c.restore();
    }), metalness: 0.15, roughness: 0.5 });
    const side = mat('#6f7c8a', { metalness: 0.3, roughness: 0.45 });
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [side, side, top, side, side, side], 0, -b.h / 2, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, new THREE.CylinderGeometry(0.4, 0.5, 5, 12), side, x * 2.8, -3, z * 4.8);
  },
  belt(g, b, ticks) {
    const map = picture(64, 32, (c) => {
      c.fillStyle = '#3f4653';
      c.fillRect(0, 0, 64, 32);
      c.fillStyle = '#5b6474';
      c.fillRect(0, 0, 8, 32);
      c.fillStyle = '#ffc928';
      c.beginPath();
      c.moveTo(24, 6); c.lineTo(40, 16); c.lineTo(24, 26); c.lineTo(30, 16);
      c.fill();
    }, [6, 3]);
    const side = mat('#e86b5e');
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [side, side, mat('#ffffff', { map, roughness: 0.9 }), side, side, side], 0, -b.h / 2, 0);
    const inwards = b.x < 0;
    if (inwards) map.repeat.x = -6;
    ticks.push((f, dt) => {
      const now = f.blocks.find((q) => q.x === b.x && q.z === b.z)!.belt! * Math.sign(b.x);
      map.repeat.x = (now > 0 ? 6 : -6) * Math.sign(b.x);
      map.offset.x = (map.offset.x - (Math.abs(now) * dt * 6) / (b.hx * 2)) % 1;
    });
    for (const s of [-1, 1]) add(g, box(b.hx * 2, 0.16, 0.16, 0.05), mat('#d9dde6'), 0, -0.02, s * b.hz);
    for (const x of [-2.6, 0, 2.6]) add(g, new THREE.CylinderGeometry(0.2, 0.2, 4, 10), mat('#6f7c8a'), x, -2.6, 0);
    // The grinder at the end: two spiked rollers.
    const steel = mat('#cfd6de', { metalness: 0.45, roughness: 0.3 });
    for (const [i, x] of [0.8, 2.3].entries()) {
      const roll = new THREE.Group();
      roll.position.set(Math.sign(b.x) * (b.hx + x), -1.3, 0);
      add(roll, new THREE.CylinderGeometry(0.6, 0.6, b.hz * 2, 16).rotateX(Math.PI / 2), steel);
      for (let k = 0; k < 24; k++) {
        const a = (k * 137.5 * Math.PI) / 180;
        const spike = add(roll, new THREE.ConeGeometry(0.13, 0.36, 8), steel, Math.cos(a) * 0.72, Math.sin(a) * 0.72, (k / 23 - 0.5) * (b.hz * 2 - 0.4));
        spike.rotation.z = a - Math.PI / 2;
      }
      g.add(roll);
      ticks.push((_f, dt) => (roll.rotation.z += dt * (i ? 5 : -5) * Math.sign(b.x)));
    }
  },
  ice(g, b) {
    const r = b.hx - 0.06;
    const top = mat('#e6f8ff', { roughness: 0.18 });
    const side = mat('#8fd3f2', { roughness: 0.25 });
    add(g, new THREE.CylinderGeometry(r, r * 0.86, b.h, 6), [side, top, side], 0, -b.h / 2, 0);
    const line = add(g, new THREE.CircleGeometry(r * 0.72, 6, Math.PI / 6).rotateX(-Math.PI / 2), mat('#f7fdff', { roughness: 0.6 }), 0, 0.012, 0, false);
    line.rotation.y = b.x * 7 + b.z;
    line.scale.set(0.9, 1, 0.55);
  },
  disc(g, b, ticks) {
    const map = picture(512, 512, (c) => {
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#fff0d0' : '#ff5a47';
        c.beginPath();
        c.moveTo(256, 256);
        c.arc(256, 256, 256, (i / 16) * Math.PI * 2, ((i + 1) / 16) * Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#ffc928';
      c.lineWidth = 14;
      for (const r of [247, 130]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); }
    });
    const side = mat('#8a2f50');
    add(g, new THREE.CylinderGeometry(b.hx, b.hx - 0.5, b.h, 56), [side, mat('#ffffff', { map, roughness: 0.5 }), side], 0, -b.h / 2, 0);
    add(g, new THREE.CylinderGeometry(2, 3.4, 5, 24), mat('#4a2440'), 0, -3.5, 0);
    for (let i = 0; i < 24; i++) add(g, new THREE.SphereGeometry(0.16, 10, 8), mat('#fff2b0', { emissive: '#ffd04a', emissiveIntensity: 1.2 }), Math.cos((i / 24) * Math.PI * 2) * b.hx, -0.35, Math.sin((i / 24) * Math.PI * 2) * b.hx, false);
    ticks.push((f, dt) => {
      if (!f.over && f.countdown <= 0) g.rotation.y -= f.blocks[0]!.spin! * dt;
    });
  },
  pillar(g, b) {
    const m = mat('#ffffff', { map: stripes('#ffc928', '#ff8cc0', 12) });
    const top = mat('#ff5a47');
    add(g, new THREE.CylinderGeometry(b.hx, b.hx, b.h, 28), [m, top, top], 0, -b.h / 2, 0);
    add(g, new THREE.TorusGeometry(b.hx, 0.12, 10, 32).rotateX(Math.PI / 2), mat('#fffdf6'), 0, -0.05, 0);
  },
};

function wheels(g: THREE.Group, xs: number[], z: number, ticks: Ticks) {
  const tyre = new THREE.CylinderGeometry(0.62, 0.62, 0.5, 20).rotateX(Math.PI / 2);
  const hub = box(0.5, 0.16, 0.56, 0.05);
  const all = xs.flatMap((x) => [-1, 1].map((s) => {
    const w = add(g, tyre, mat('#2b2d38'), x, -2.15, s * z);
    add(w, hub, mat('#cfd6de'));
    return w;
  }));
  ticks.push((_f, dt) => all.forEach((w) => (w.rotation.z -= dt * 16)));
}
function windows(color: string, rx: number, ry: number): THREE.CanvasTexture {
  const r = dice(color.length * 31 + rx);
  return picture(256, 256, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = r() < 0.55 ? '#ffd98a' : '#4b3d7c';
      c.fillRect(i * 64 + 14, j * 64 + 12, 36, 40);
    }
  }, [rx / 3, ry / 3]);
}

const AROUND: Record<string, (g: THREE.Group, f: Fight, ticks: Ticks, rng: () => number) => void> = {
  dach(g, _f, ticks, rng) {
    const colors = ['#7a5f9e', '#5f5aa0', '#9a6a9c', '#c97f8f', '#4f5c9e'];
    const walls = colors.map((c) => mat('#ffffff', { map: windows(c, 4, 12) }));
    for (let i = 0; i < 54; i++) {
      const a = rng() * Math.PI * 2;
      const d = 27 + rng() * 60;
      const [x, z] = [Math.cos(a) * d * 1.3, Math.sin(a) * d - 10];
      if (z > 14 && Math.abs(x) < 34) continue;
      const w = 7 + rng() * 7;
      // Low ones in front, tall ones behind.
      const top = z > 0 ? -10 - rng() * 10 : -8 + rng() * 14 + d * 0.06;
      const m = walls[i % 5]!;
      const roof = mat(colors[(i + 1) % 5]!);
      add(g, new THREE.BoxGeometry(w, 60, w), [m, m, roof, roof, m, m], x, top - 30, z, false);
      if (i % 3 === 0) add(g, new THREE.CylinderGeometry(1.4, 1.4, 2.4, 12), mat('#b5744f'), x, top + 2.4, z, false);
      if (i % 4 === 1) add(g, new THREE.CylinderGeometry(0.1, 0.1, 6, 6), mat('#e8e4f5'), x, top + 3, z, false);
    }
    add(g, new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), mat('#5b4a8c'), 0, -45, 0, false);
    add(g, new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffe3b0', fog: false }), -30, 6, -150, false);
    // A small blimp goes round.
    const blimp = new THREE.Group();
    add(blimp, new THREE.SphereGeometry(1, 24, 16), mat('#ff5a47'), 0, 0, 0, false).scale.set(5, 1.9, 1.9);
    add(blimp, box(2, 0.7, 0.9), mat('#fffdf6'), 0, -2, 0, false);
    for (const s of [-1, 1]) add(blimp, box(1.4, 1.6, 0.15), mat('#ffc928'), -4.4, s * 1.1, 0, false);
    g.add(blimp);
    ticks.push((_f, _dt, t) => blimp.position.set(((t * 2.2) % 120) - 60, 9 + Math.sin(t * 0.5), -48));
  },
  laster(g, _f, ticks, rng) {
    const land = mat('#8fce5a');
    add(g, new THREE.PlaneGeometry(500, 300).rotateX(-Math.PI / 2), land, 0, -2.82, 0, false);
    add(g, new THREE.PlaneGeometry(500, 19).rotateX(-Math.PI / 2), mat('#6d7180'), 0, -2.77, 0, false);
    for (const z of [-9.1, 9.1]) add(g, new THREE.PlaneGeometry(500, 0.3).rotateX(-Math.PI / 2), mat('#fffdf6'), 0, -2.75, z, false);
    // Whatever passes by: [thing, distance after which it comes again].
    const passing: [THREE.Object3D, number][] = [];
    const pass = (o: THREE.Object3D, i: number, n: number, z: number, span = 220) => {
      o.position.set((i / n) * span - span / 2, -2.8, z);
      g.add(o);
      passing.push([o, span]);
    };
    for (let i = 0; i < 28; i++) {
      const dash = new THREE.Group();
      add(dash, new THREE.PlaneGeometry(3.4, 0.28).rotateX(-Math.PI / 2), mat('#fffdf6'), 0, 0.06, 0, false);
      pass(dash, i, 28, 0);
    }
    for (let i = 0; i < 16; i++) {
      const hill = new THREE.Group();
      const s = 9 + rng() * 14;
      add(hill, new THREE.SphereGeometry(1, 24, 12), mat(['#7dbf4c', '#6fb045', '#a3d86a'][i % 3]!), 0, 0, 0, false).scale.set(s * 1.7, s * 0.55, s);
      pass(hill, i, 16, -42 - rng() * 36, 330);
    }
    const wood = mat('#8a5a3a');
    for (let i = 0; i < 14; i++) {
      const tree = new THREE.Group();
      const s = 1 + rng() * 0.5;
      add(tree, new THREE.CylinderGeometry(0.22, 0.34, 4 * s, 8), wood, 0, 2 * s, 0);
      const leaf = mat(['#3f9a4e', '#58b356', '#ff9fc4'][i % 3]!);
      for (const [x, y, q] of [[0, 4.8, 1.9], [-1.1, 4, 1.3], [1.1, 4.1, 1.4]] as const) add(tree, new THREE.SphereGeometry(q * s, 16, 12), leaf, x * s, y * s, 0);
      pass(tree, i, 14, -14.5 - rng() * 3);
    }
    for (let i = 0; i < 40; i++) {
      const bush = new THREE.Group();
      const s = 0.5 + rng() * 0.9;
      for (const k of [-0.6, 0, 0.7]) add(bush, new THREE.SphereGeometry(s * (1 - Math.abs(k) * 0.3), 12, 9), mat(['#3f9a4e', '#58b356'][i % 2]!), k * s * 1.3, s * 0.5, k, false);
      pass(bush, i, 40, i % 3 ? -12.5 - rng() * 22 : 11.5 + rng() * 5);
    }
    ticks.push((f, dt) => passing.forEach(([o, span]) => {
      o.position.x -= dt * (f.over ? 10 : 22);
      if (o.position.x < -span / 2) o.position.x += span;
    }));
    const sign = new THREE.Group();
    const board = mat('#ffffff', { map: picture(512, 256, (c) => {
      c.fillStyle = '#2f7de0';
      c.fillRect(0, 0, 512, 256);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 12;
      c.strokeRect(14, 14, 484, 228);
      c.fillStyle = '#ffffff';
      c.font = "90px 'Lilita One', sans-serif";
      c.textAlign = 'center';
      c.fillText('Kopf weg!', 256, 158);
    }), side: THREE.DoubleSide });
    add(sign, box(0.3, 9, 0.3), mat('#aab2bf'), 0, 1.4, 4.2);
    add(sign, box(0.3, 0.3, 6.6), mat('#aab2bf'), 0, 3.4, 1);
    const face = add(sign, new THREE.BoxGeometry(0.2, 2.5, 4.8), [board, board, mat('#1f5cb0'), mat('#1f5cb0'), mat('#1f5cb0'), mat('#1f5cb0')], 0, 1.6, 0.3);
    face.castShadow = true;
    g.add(sign);
    ticks.push((f) => {
      const s = f.hazards[0]!;
      if (s.kind !== 'sign') return;
      sign.visible = s.wait <= 0;
      sign.position.set(s.at, 0, s.lane * 3.5);
      sign.scale.z = s.lane;
    });
  },
  wurst(g, _f, ticks, rng) {
    const tiles = picture(128, 128, (c) => {
      c.fillStyle = '#86aaa3';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#95b8b1';
      for (const [x, y] of [[4, 4], [68, 4], [4, 68], [68, 68]]) c.fillRect(x!, y!, 56, 56);
    }, [26, 8]);
    add(g, new THREE.PlaneGeometry(90, 28), mat('#ffffff', { map: tiles }), 0, 6, -22, false);
    // The dough down there.
    const dough = add(g, new THREE.PlaneGeometry(90, 60, 60, 40).rotateX(-Math.PI / 2), mat('#d9736d', { roughness: 0.35 }), 0, -4.4, 2, false);
    waves(dough, ticks, 0.25, 0.6);
    const meat = mat('#b8483a', { roughness: 0.4 });
    const tip = mat('#8f3428');
    for (let k = 0; k < 9; k++) {
      const line = new THREE.Group();
      line.position.set(-32 + k * 8, 13.5, -18.5 + (k % 2) * 2);
      for (let i = 0; i < 5; i++) {
        add(line, new THREE.CapsuleGeometry(0.55, 1.5, 6, 14), meat, 0, -i * 2.7, 0, false);
        add(line, new THREE.SphereGeometry(0.18, 8, 6), tip, 0, -i * 2.7 - 1.35, 0, false);
      }
      g.add(line);
      ticks.push((_f, _dt, t) => (line.rotation.z = Math.sin(t * 1.1 + k) * 0.06));
    }
    for (const s of [-1, 1]) {
      add(g, new THREE.CylinderGeometry(3, 2.4, 7, 28), mat('#c9d2da', { metalness: 0.4, roughness: 0.3 }), s * 17, -0.5, -14, false);
      add(g, new THREE.CylinderGeometry(0.5, 0.5, 60, 12).rotateZ(Math.PI / 2), mat('#e8a23a'), 0, 5 + s * 1.2, -20.5, false);
    }
    const head = new THREE.Group();
    const steel = mat('#d5dbe2', { metalness: 0.4, roughness: 0.3 });
    add(head, new THREE.CylinderGeometry(1.9, 1.9, 0.9, 36), steel, 0, 0.45, 0);
    add(head, new THREE.CylinderGeometry(1.92, 1.92, 0.22, 36), mat('#ffffff', { map: stripes('#ffc928', '#26262e', 24) }), 0, 0.25, 0);
    add(head, new THREE.CylinderGeometry(0.55, 0.55, 16, 18), steel, 0, 8.8, 0);
    const lamp = mat('#ff3b30', { emissive: '#ff2a1a' });
    add(head, new THREE.SphereGeometry(0.4, 14, 10), lamp, 0, 1.2, 0.9);
    g.add(head);
    ticks.push((f, _dt, t) => {
      const p = f.hazards[0]!;
      if (p.kind !== 'press') return;
      const left = PRESS_EVERY - p.t;
      // Down with a bang, then slowly up again.
      const y = left < 0.16 ? (left / 0.16) * 6.5 : p.t < 0.5 ? 0 : p.t < 2 ? ((p.t - 0.5) / 1.5) * 6.5 : 6.5;
      head.position.y = y + (left < 1.3 && left > 0.16 ? Math.sin(t * 60) * 0.06 : 0);
      lamp.emissiveIntensity = left < 1.6 ? (Math.sin(t * 22) > 0 ? 2.5 : 0) : 0;
    });
    void rng;
  },
  eis(g, _f, ticks, rng) {
    const sea = add(g, new THREE.PlaneGeometry(260, 200, 70, 50).rotateX(-Math.PI / 2), mat('#2f8fd0', { roughness: 0.22 }), 0, -1.15, -20, false);
    waves(sea, ticks, 0.14, 1.1);
    const snow = mat('#f3fbff', { roughness: 0.5, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const s = 3 + rng() * 6;
      const berg = add(g, new THREE.IcosahedronGeometry(1, 1), snow, -62 + i * 8.3 + rng() * 4, -1.4, -24 - rng() * 45, false);
      berg.scale.set(s, s * (0.7 + rng()), s);
      berg.rotation.y = rng() * 6;
    }
    // Spectators on small floes.
    for (let i = 0; i < 7; i++) {
      const spot = new THREE.Group();
      const x = -15 + i * 5;
      spot.position.set(x + rng(), -0.8, -14.5 - rng() * 3);
      add(spot, new THREE.CylinderGeometry(1.5, 1.3, 0.6, 7), snow, 0, 0, 0, false);
      const p = new THREE.Group();
      p.position.y = 0.3;
      add(p, new THREE.SphereGeometry(0.5, 16, 12), mat('#26324a'), 0, 0.6, 0).scale.set(0.95, 1.4, 0.9);
      add(p, new THREE.SphereGeometry(0.42, 16, 12), mat('#ffffff'), 0, 0.55, 0.14).scale.set(0.85, 1.3, 0.9);
      add(p, new THREE.ConeGeometry(0.1, 0.3, 8).rotateX(Math.PI / 2), mat('#ff9a2e'), 0, 1, 0.52);
      for (const s of [-1, 1]) add(p, new THREE.SphereGeometry(0.06, 8, 6), mat('#17131c'), s * 0.15, 1.12, 0.4);
      spot.add(p);
      g.add(spot);
      ticks.push((_f, _dt, t) => {
        spot.position.y = -0.8 + Math.sin(t * 1.3 + i) * 0.1;
        p.position.y = 0.3 + Math.max(0, Math.sin(t * 6 + i * 1.7)) * 0.35;
      });
    }
  },
  karussell(g, _f, ticks, rng) {
    const map = picture(256, 256, (c) => {
      c.fillStyle = '#ff6a1e';
      c.fillRect(0, 0, 256, 256);
      const r = dice(5);
      for (let i = 0; i < 60; i++) {
        c.fillStyle = ['#ffb52e', '#e8401e', '#ff8a24'][i % 3]!;
        const [x, y, s] = [r() * 256, r() * 256, 8 + r() * 24];
        for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
          c.beginPath();
          c.ellipse(x + dx, y + dy, s * 1.6, s * 0.7, r() * 0.4, 0, 7);
          c.fill();
        }
      }
    }, [9, 7]);
    const lava = add(g, new THREE.PlaneGeometry(240, 180, 60, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map }), 0, -3.6, -10, false);
    waves(lava, ticks, 0.3, 0.8);
    ticks.push((_f, dt) => (map.offset.x += dt * 0.02));
    const rock = mat('#3d2238', { flatShading: true });
    for (let i = 0; i < 34; i++) {
      const a = rng() * Math.PI * 2;
      const d = 19 + rng() * 45;
      const s = 1.5 + rng() * 4;
      const z = Math.sin(a) * d - 8;
      if (z > 8) continue;
      add(g, new THREE.IcosahedronGeometry(1, 0), rock, Math.cos(a) * d * 1.4, -3.8, z, false).scale.set(s, s * (0.6 + rng() * 1.3), s);
    }
    for (const [x, s] of [[-34, 15], [30, 20]] as const) {
      add(g, new THREE.CylinderGeometry(s * 0.22, s, s * 1.15, 9), rock, x, s * 0.4, -58, false);
      add(g, new THREE.CylinderGeometry(s * 0.2, s * 0.21, 0.5, 9), new THREE.MeshBasicMaterial({ color: '#ffb52e' }), x, s * 0.98, -58, false);
    }
    const h = _f.hazards[0]!;
    if (h.kind !== 'arms') return;
    const arms = new THREE.Group();
    const wood = mat('#ffffff', { map: stripes('#4f97ff', '#fffdf6', 12), roughness: 0.4 });
    for (let i = 0; i < h.count; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = -(i / h.count) * Math.PI * 2;
      add(arm, new THREE.CylinderGeometry(0.34, 0.34, h.length, 18).rotateZ(Math.PI / 2), wood, h.length / 2, 0, 0);
      add(arm, new THREE.SphereGeometry(0.46, 18, 12), mat('#ff5a47'), h.length, 0, 0);
      arms.add(arm);
    }
    g.add(arms);
    ticks.push((f) => {
      const q = f.hazards[0]!;
      if (q.kind !== 'arms') return;
      arms.position.y = q.y;
      arms.rotation.y = -q.angle;
    });
  },
};

function waves(m: THREE.Mesh, ticks: Ticks, high: number, fast: number) {
  const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
  ticks.push((_f, _dt, t) => {
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.6 + t * fast) * high + Math.sin(p.getZ(i) * 0.8 + t * fast * 1.3) * high);
    p.needsUpdate = true;
  });
}
