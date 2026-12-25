import * as THREE from 'three';
import { ANIMALS, type Lump, type P3 } from './animals.ts';
import type { Char } from './chars.ts';

// The soft body: one closed skin around a few bones, grown from a distance field.
// In the resting pose it faces +x, stands at the origin and holds its arms out.

export type { P3 };
export const JOINTS = ['hip', 'chest', 'head', 'elbowL', 'handL', 'elbowR', 'handR', 'kneeL', 'footL', 'kneeR', 'footR'] as const;
export type Joint = (typeof JOINTS)[number];
export type Pose = Record<Joint, P3>;
/** From joint to joint. Shoulders and hips sit beside chest and hip. */
export const BONES = ['belly', 'neck', 'skull', 'armL', 'fistL', 'armR', 'fistR', 'thighL', 'shinL', 'thighR', 'shinR'] as const;
export type Bone = (typeof BONES)[number];

/** Measures for a character, in metres. */
export function sizes(c: Char) {
  const { girth: g, height: h, head } = c.build;
  return { g, h, head, hip: 0.56 * h, chest: 1.05 * h, crown: 1.5 * h, radius: 0.32 * head, shoulder: 0.2 * g, leg: 0.13 * g, arm: 0.3, thigh: 0.27 * h };
}

export function restPose(c: Char): Pose {
  const s = sizes(c);
  const arm = (k: number): [P3, P3] => [[0, s.chest + 0.06, k * (s.shoulder + s.arm)], [0, s.chest + 0.06, k * (s.shoulder + s.arm * 2)]];
  const leg = (k: number): [P3, P3] => [[0, s.hip - s.thigh, k * s.leg * 1.15], [0.03, 0.08, k * s.leg * 1.2]];
  const [elbowL, handL] = arm(-1);
  const [elbowR, handR] = arm(1);
  const [kneeL, footL] = leg(-1);
  const [kneeR, footR] = leg(1);
  return { hip: [0, s.hip, 0], chest: [0, s.chest, 0], head: [0, s.crown, 0], elbowL, handL, elbowR, handR, kneeL, footL, kneeR, footR };
}

/** Both ends of every bone in a pose; `side` is the direction to the right of the body. */
export function bones(c: Char, p: Pose, side: P3): Record<Bone, [P3, P3]> {
  const s = sizes(c);
  const beside = (a: P3, k: number, up: number): P3 => [a[0] + side[0] * k, a[1] + side[1] * k + up, a[2] + side[2] * k];
  return {
    belly: [p.hip, p.chest],
    neck: [p.chest, p.head],
    skull: [p.head, [p.head[0] * 1.35 - p.chest[0] * 0.35, p.head[1] * 1.35 - p.chest[1] * 0.35, p.head[2] * 1.35 - p.chest[2] * 0.35]],
    armL: [beside(p.chest, -s.shoulder, 0.06), p.elbowL],
    fistL: [p.elbowL, p.handL],
    armR: [beside(p.chest, s.shoulder, 0.06), p.elbowR],
    fistR: [p.elbowR, p.handR],
    thighL: [beside(p.hip, -s.leg, 0), p.kneeL],
    shinL: [p.kneeL, p.footL],
    thighR: [beside(p.hip, s.leg, 0), p.kneeR],
    shinR: [p.kneeR, p.footR],
  };
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
function capsule(x: number, y: number, z: number, [a, b]: [P3, P3], ra: number, rb: number) {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t);
}

/** Distance to a lump, given where it is in metres. */
function lump(x: number, y: number, z: number, l: { a: P3; b: P3; ra: number; rb: number; squash?: P3 }) {
  const q = l.squash;
  if (!q) return capsule(x, y, z, [l.a, l.b], l.ra, l.rb);
  const by = (p: P3): P3 => [p[0] / q[0], p[1] / q[1], p[2] / q[2]];
  const [a, b] = [by(l.a), by(l.b)];
  return capsule(x / q[0], y / q[1], z / q[2], [a, b], l.ra, l.rb) * Math.min(...q);
}

const fields = new Map<string, ReturnType<typeof makeField>>();
/** The shape of a body: how far a point is from its skin, and from each part. */
function makeField(c: Char) {
  const s = sizes(c);
  const an = ANIMALS[c.id]!;
  const b = bones(c, restPose(c), [0, 0, 1]);
  const { g } = s;
  const lumps = an.lumps.map((l: Lump) => {
    const [k, y0] = l.on === 'head' ? [s.radius, s.crown] : [1, s.hip];
    // Squashed lumps are measured in their own space, so the middle has to stay where it is.
    const at = (p: P3): P3 => [p[0] * k, p[1] * k + y0, p[2] * k];
    return { on: l.on, a: at(l.a), b: at(l.b ?? l.a), ra: l.ra * k, rb: (l.rb ?? l.ra) * k, squash: l.squash, melt: l.melt ?? 0.1 };
  });
  const flat: P3 | undefined = an.flat ? [an.flat, 1.25, 1] : undefined;
  const limb = (x: number, y: number, z: number, n: Bone, ra: number, rb: number) => lump(x, y, z, { a: b[n][0], b: b[n][1], ra, rb, squash: flat });
  const parts: [Bone, (x: number, y: number, z: number) => number, number][] = [
    ['belly', (x, y, z) => smin(capsule(x, y, z, b.belly, 0.26 * g, 0.21 * g), Math.hypot((x - 0.04 * g) * 0.95, y - s.hip - 0.1, z * 0.95) - 0.285 * g, 0.12), 0.1],
    ['neck', (x, y, z) => capsule(x, y, z, b.neck, an.neck, an.neck * 0.95), 0.12],
    ['skull', (x, y, z) => Math.hypot(x, y - s.crown, z) - s.radius * 0.97, 0.08],
  ];
  for (const k of ['L', 'R'] as const) {
    parts.push([`arm${k}`, (x, y, z) => limb(x, y, z, `arm${k}`, an.arm * 1.15, an.arm), 0.11]);
    parts.push([`fist${k}`, (x, y, z) => {
      const d = limb(x, y, z, `fist${k}`, an.arm, flat ? an.arm * 0.8 : an.arm);
      const h = b[`fist${k}`][1];
      return flat ? d : smin(d, Math.hypot(x - h[0], y - h[1], z - h[2]) - an.arm * 1.35, 0.06);
    }, 0.05]);
    parts.push([`thigh${k}`, (x, y, z) => capsule(x, y, z, b[`thigh${k}`], an.leg * 1.25, an.leg), 0.08]);
    const f = b[`shin${k}`][1];
    parts.push([`shin${k}`, (x, y, z) => {
      let d = capsule(x, y, z, b[`shin${k}`], an.leg, an.leg * 0.92);
      if (an.foot === 'webbed') d = smin(d, lump(x, y, z, { a: [f[0] + 0.02, 0.06, f[2]], b: [f[0] + 0.16, 0.05, f[2] * 1.15], ra: 0.12, rb: 0.16, squash: [1, 0.42, 1] }), 0.05);
      else if (an.foot === 'claw') for (const w of [-0.55, 0, 0.55]) d = smin(d, capsule(x, y, z, [[f[0], 0.06, f[2]], [f[0] + 0.2 * Math.cos(w), 0.045, f[2] + 0.2 * Math.sin(w)]], 0.06, 0.045), 0.03);
      else if (an.foot === 'stump') d = smin(d, capsule(x, y, z, [[f[0], 0.1, f[2]], [f[0] + 0.06, 0.08, f[2]]], an.leg * 1.02, an.leg * 0.95), 0.05);
      else d = smin(d, capsule(x, y, z, [[f[0], 0.09, f[2]], [f[0] + 0.12, 0.08, f[2]]], 0.105, 0.09), 0.06);
      return d;
    }, 0.05]);
  }
  const all = (x: number, y: number, z: number) => {
    let d = 9;
    for (const [, f, melt] of parts) d = smin(d, f(x, y, z), melt);
    for (const l of lumps) d = smin(d, lump(x, y, z, l), l.melt);
    return d;
  };
  return { all, parts, lumps };
}
function fieldOf(c: Char) {
  let f = fields.get(c.id);
  if (!f) fields.set(c.id, (f = makeField(c)));
  return f;
}

/** The point on the skin of the head at a height and an angle around it. */
export function onHead(c: Char, up: number, angle: number): P3 {
  const s = sizes(c);
  const { all } = fieldOf(c);
  const y = s.crown + up * s.radius;
  for (let r = 1.1; r > 0.05; r -= 0.01) if (all(Math.cos(angle) * r, y, Math.sin(angle) * r) < 0) return [Math.cos(angle) * r, y, Math.sin(angle) * r];
  return [0, y, 0];
}

const cache = new Map<string, THREE.BufferGeometry>();

/** The skin with its fur and its weights, once per character. */
export function skin(c: Char): THREE.BufferGeometry {
  const known = cache.get(c.id);
  if (known) return known;
  const s = sizes(c);
  const an = ANIMALS[c.id]!;
  const { all, parts, lumps } = fieldOf(c);
  const reach = Math.max(1.1, s.shoulder + s.arm * 2 + 0.25);
  const geo = surface(all, [-1.2, -0.12, -reach], [1.05, s.crown + s.radius * an.tall + 0.16, reach], 0.042);

  // Every point follows the bones it is close to, and has the colour of its place.
  const pos = geo.getAttribute('position');
  const index: number[] = [];
  const weight: number[] = [];
  const color = new Float32Array(pos.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const far = parts.map(([n, f]) => ({ n, d: f(x, y, z) }));
    let mine = -1;
    let least = Math.min(...far.map((p) => p.d)) + 0.02;
    lumps.forEach((l, k) => {
      const d = lump(x, y, z, l);
      far.push({ n: l.on === 'head' ? 'skull' : 'belly', d });
      if (d < least) [least, mine] = [d, k];
    });
    const by = new Map<Bone, number>();
    for (const { n, d } of far) by.set(n, Math.max(by.get(n) ?? 0, 1 / Math.max(0.03, d + 0.05) ** 4));
    const near = [...by].sort((p, q) => q[1] - p[1]).slice(0, 4);
    const sum = near.reduce((n, e) => n + e[1], 0);
    for (const [n, w] of near) {
      index.push(BONES.indexOf(n));
      weight.push(w / sum);
    }
    const isArm = near[0]![0].startsWith('arm') || near[0]![0].startsWith('fist');
    const arm = isArm ? Math.max(0, (Math.abs(z) - s.shoulder) / (s.arm * 2 + an.arm)) : -1;
    tint.set(an.paint({ x, y, z, hx: x / s.radius, hy: (y - s.crown) / s.radius, hz: z / s.radius, arm, lump: mine, hip: s.hip })).toArray(color, i * 3);
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  cache.set(c.id, geo);
  return geo;
}

/** Surface nets: a smooth mesh where the field is zero. */
function surface(f: (x: number, y: number, z: number) => number, lo: P3, hi: P3, size: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k]! - lo[k]!) / size) + 1) as P3;
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * size, lo[1] + j * size, lo[2] + k * size);
  const id = new Int32Array(v.length).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const tri: number[] = [];
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as P3);
  const edges: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const val = corner.map((c) => v[at(i + c[0], j + c[1], k + c[2])]!);
        const p: P3 = [0, 0, 0];
        let hits = 0;
        for (const [a, b] of edges) {
          if (val[a]! < 0 === val[b]! < 0) continue;
          const t = val[a]! / (val[a]! - val[b]!);
          for (const m of [0, 1, 2]) p[m]! += corner[a]![m]! + (corner[b]![m]! - corner[a]![m]!) * t;
          hits++;
        }
        if (!hits) continue;
        id[at(i, j, k)] = pos.length / 3;
        const [x, y, z] = [lo[0] + (i + p[0] / hits) * size, lo[1] + (j + p[1] / hits) * size, lo[2] + (k + p[2] / hits) * size];
        pos.push(x, y, z);
        const e = 0.01;
        const g = new THREE.Vector3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
        nor.push(g.x, g.y, g.z);
      }
  const step = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const o = at(i, j, k);
        for (const m of [0, 1, 2]) {
          if (v[o]! < 0 === v[o + step[m]!]! < 0) continue;
          const [p, q] = [step[(m + 1) % 3]!, step[(m + 2) % 3]!];
          const [a, b, c, d] = [id[o]!, id[o - p]!, id[o - p - q]!, id[o - q]!];
          if (v[o]! < 0) tri.push(a, b, c, a, c, d);
          else tri.push(a, c, b, a, d, c);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(tri);
  return g;
}
