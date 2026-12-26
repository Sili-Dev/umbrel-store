import { ANIMALS, type P3 } from './animals.ts';
import type { Block } from './arenas.ts';
import type { Char } from './chars.ts';
import type { Aim } from './poses.ts';
import { sizes } from './rig.ts';

// A body made of heavy points and the bones between them. Muscles pull the points
// towards a pose, as hard as `tone` says; with none left it is a sack of potatoes.

export const POINTS = ['hipL', 'hipR', 'shoulderL', 'shoulderR', 'head', 'elbowL', 'elbowR', 'handL', 'handR', 'kneeL', 'kneeR', 'footL', 'footR'] as const;
export type Point = (typeof POINTS)[number];
export const P = Object.fromEntries(POINTS.map((n, i) => [n, i])) as Record<Point, number>;
const N = POINTS.length;
const TORSO = 4;
const MASS = [3, 3, 3, 3, 2.2, 0.8, 0.8, 0.7, 0.7, 1.1, 1.1, 0.9, 0.9];
const TOTAL = MASS.reduce((a, b) => a + b);
const GRAVITY = 24;
const STEPS = 3;
const ROUNDS = 5;

/** Drawn a little larger than the rules say, so that one sees them from the sofa. */
export const LARGE = 1.18;

/** Two points that stay between `min` and `max` times their distance at rest. */
interface Link {
  a: number;
  b: number;
  long: number;
  min: number;
  max: number;
  /** Rubber arms: a strong move may stretch it. */
  limb?: boolean;
}

export interface Drive {
  aim: Aim;
  /** Strength of the muscles, 0 to 1. */
  tone: number;
  /** How firmly the body is held upright at its place, 0 to 1. Without it, it falls. */
  hold: number;
  /** Solid floor around, or null to pass through everything. */
  blocks: Block[] | null;
  /** Slides when it lies; per second. */
  grip: number;
  /** Points that are held where they are. */
  pins?: [Point, P3][];
  /** Where hands reach for, instead of the pose. */
  reach?: [Point, P3][];
}

export interface Place {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export class Ragdoll {
  /** Positions and speeds, three numbers a point. */
  p = new Float64Array(N * 3);
  v = new Float64Array(N * 3);
  /** Before the last step, for a smooth picture between two steps. */
  was = new Float64Array(N * 3);
  size = LARGE;
  /** How much of its strength it has; hits take it, time brings it back. */
  tone = 1;
  walk = 0;
  fresh = true;
  /** What the rules knew after the last step. Whatever differs since then is a shove. */
  mirror = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  radius: number[];
  private links: Link[];
  private goal = new Float64Array(N * 3);
  private before = new Float64Array(N * 3);
  private old = new Float64Array(N * 3);
  private touch: ({ n: P3; v: number } | null)[] = Array.from({ length: N }, () => null);
  private c: Char;

  constructor(c: Char) {
    this.c = c;
    const s = sizes(c);
    const arm = ANIMALS[c.id]!.arm;
    this.radius = [0.24 * s.g, 0.24 * s.g, 0.21 * s.g, 0.21 * s.g, s.radius * 0.95, arm, arm, arm * 1.2, arm * 1.2, 0.1, 0.1, 0.08, 0.08];
    const spine = s.chest + 0.06 - s.hip;
    const neck = s.crown - s.chest - 0.06;
    const slant = Math.hypot(spine, s.shoulder + s.leg);
    const link = (a: Point, b: Point, long: number, min = 1, max = 1, limb?: boolean): Link => ({ a: P[a], b: P[b], long, min, max, ...(limb && { limb }) });
    this.links = [
      link('hipL', 'hipR', s.leg * 2), link('shoulderL', 'shoulderR', s.shoulder * 2),
      link('hipL', 'shoulderL', Math.hypot(spine, s.shoulder - s.leg), 0.9, 1.08), link('hipR', 'shoulderR', Math.hypot(spine, s.shoulder - s.leg), 0.9, 1.08),
      link('hipL', 'shoulderR', slant, 0.9, 1.08), link('hipR', 'shoulderL', slant, 0.9, 1.08),
      link('head', 'shoulderL', Math.hypot(neck, s.shoulder), 0.9, 1.08), link('head', 'shoulderR', Math.hypot(neck, s.shoulder), 0.9, 1.08),
      // The neck bends, but not all the way.
      link('head', 'hipL', Math.hypot(spine + neck, s.leg), 0.8, 1.1), link('head', 'hipR', Math.hypot(spine + neck, s.leg), 0.8, 1.1),
    ];
    for (const k of ['L', 'R'] as const) {
      const other = k === 'L' ? 'R' : 'L';
      this.links.push(
        link(`shoulder${k}`, `elbow${k}`, s.arm, 0.75, 1.1, true), link(`elbow${k}`, `hand${k}`, s.arm, 0.75, 1.1, true),
        link(`hip${k}`, `knee${k}`, s.thigh, 0.8, 1.1), link(`knee${k}`, `foot${k}`, s.hip - s.thigh - 0.08, 0.8, 1.1),
        // Elbows and knees do not fold flat, legs do not cross, arms stay out of the belly.
        link(`shoulder${k}`, `hand${k}`, s.arm, 0.7, 9), link(`hip${k}`, `foot${k}`, s.hip - 0.08, 0.5, 9),
        link(`knee${k}`, `hip${other}`, s.leg * 2, 0.9, 9), link(`elbow${k}`, `shoulder${other}`, s.shoulder * 2, 1.05, 9), link(`hand${k}`, `hip${k}`, 0.24 * s.g + arm, 1, 9),
      );
    }
    this.links.push(link('kneeL', 'kneeR', 0.18, 1, 9), link('footL', 'footR', 0.18, 1, 9));
  }

  at(n: Point): P3 {
    const i = P[n] * 3;
    return [this.p[i]!, this.p[i + 1]!, this.p[i + 2]!];
  }
  /** Halfway between left and right. */
  mid(n: 'hip' | 'shoulder'): P3 {
    const [a, b] = [this.at(`${n}L`), this.at(`${n}R`)];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  }
  frame() {
    return frameOf(this.p);
  }

  /** All of it moves over there. */
  shift(x: number, y: number, z: number) {
    for (const a of [this.p, this.was, this.goal]) for (let i = 0; i < N * 3; i += 3) [a[i], a[i + 1], a[i + 2]] = [a[i]! + x, a[i + 1]! + y, a[i + 2]! + z];
  }
  shove(x: number, y: number, z: number) {
    for (let i = 0; i < N * 3; i += 3) [this.v[i], this.v[i + 1], this.v[i + 2]] = [this.v[i]! + x, this.v[i + 1]! + y, this.v[i + 2]! + z];
  }
  /** A blow to the upper body. The head flies that way, the feet the other, and the middle stays. */
  jolt(x: number, z: number, hard: number) {
    const share = [-0.35, -0.35, 0.55, 0.55, 1.2, 0.4, 0.4, 0.6, 0.6, -0.7, -0.7, -0.9, -0.9];
    const mean = share.reduce((sum, k, i) => sum + k * MASS[i]!, 0) / TOTAL;
    share.forEach((k, i) => {
      this.v[i * 3] = this.v[i * 3]! + x * hard * (k - mean);
      this.v[i * 3 + 2] = this.v[i * 3 + 2]! + z * hard * (k - mean);
    });
  }
  /** The speed of the whole body. */
  speed(): P3 {
    const out: P3 = [0, 0, 0];
    for (let i = 0; i < N * 3; i++) out[(i % 3) as 0] += (this.v[i]! * MASS[Math.floor(i / 3)]!) / TOTAL;
    return out;
  }

  /** Where the feet would be, and which way it would look, if it stood up from how it lies now. */
  read(): Place {
    const { up, front } = this.frame();
    const [x, y, z] = this.mid('hip');
    const tall = Math.max(0, up[1]);
    return {
      x, z,
      y: y - this.size * (this.radius[0]! + (sizes(this.c).hip - this.radius[0]!) * tall),
      heading: Math.atan2(front[2] * up[1] - up[2] * front[1], front[0] * up[1] - up[0] * front[1]),
    };
  }

  /** The pose in the world. */
  private target(to: Place, { pose, pitch, spin, lift, twist = 0 }: Aim) {
    const s = sizes(this.c);
    const yaw = to.heading + spin;
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const [ct, st] = [Math.cos(twist), Math.sin(twist)];
    const set = (n: number, [ahead, h, right]: P3, out = 0, more = 0) => {
      const y0 = h + more - s.hip;
      const fx = ahead * ct - (right + out) * st;
      const rt = ahead * st + (right + out) * ct;
      const fwd = fx * cp + y0 * sp;
      this.goal[n * 3] = to.x + (fwd * cy - rt * sy) * this.size;
      this.goal[n * 3 + 1] = to.y + (s.hip + lift + y0 * cp - fx * sp) * this.size;
      this.goal[n * 3 + 2] = to.z + (fwd * sy + rt * cy) * this.size;
    };
    set(P.hipL, pose.hip, -s.leg);
    set(P.hipR, pose.hip, s.leg);
    set(P.shoulderL, pose.chest, -s.shoulder, 0.06);
    set(P.shoulderR, pose.chest, s.shoulder, 0.06);
    for (const n of ['head', 'elbowL', 'elbowR', 'handL', 'handR', 'kneeL', 'kneeR', 'footL', 'footR'] as const) set(P[n], pose[n]);
  }

  step(dt: number, to: Place, d: Drive) {
    const { p, v, goal, before, old } = this;
    before.set(goal);
    this.target(to, d.aim);
    for (const [n, at] of d.reach ?? []) goal.set(at, P[n] * 3);
    if (this.fresh || !p.every(Number.isFinite) || !v.every(Number.isFinite)) {
      p.set(goal);
      this.was.set(goal);
      before.set(goal);
      v.fill(0);
      if (dt > 0) this.fresh = false;
    }
    if (dt <= 0) return;
    this.was.set(p);

    const h = dt / STEPS;
    const near = d.blocks?.filter((b) => !b.gone && Math.abs(b.x - p[0]!) < b.hx + 3 && Math.abs(b.z - p[2]!) < (b.round ? b.hx : b.hz) + 3) ?? [];
    const wide = d.aim.firm > 1.5 ? 1.5 : 1.12;
    const k = 230 * d.aim.firm * d.tone;
    const c = 1.1 * Math.sqrt(k);
    const g = frameOf(goal);
    for (let n = 0; n < STEPS; n++) {
      const a = frameOf(p);
      // The torso is kept upright from outside; limbs pull against the torso they hang on.
      const back: P3 = [0, 0, 0];
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        const torso = i < TORSO;
        const leg = i >= P.kneeL;
        const [ga, aa] = leg ? [g.hip, a.hip] : [g.chest, a.chest];
        const rel: P3 = [goal[o]! - ga[0], goal[o + 1]! - ga[1], goal[o + 2]! - ga[2]];
        const [f, u, r] = [dot(rel, g.front), dot(rel, g.up), dot(rel, g.right)];
        // Feet on the floor and hands that hold on go where they should, whatever the body does.
        const own = torso ? 0 : 1 - d.hold * (leg ? 0.85 : 0.3);
        const gain = torso ? d.hold : 1;
        const kk = k * gain;
        const cc = c * Math.sqrt(gain);
        const m = MASS[i]!;
        for (const x of [0, 1, 2] as const) {
          const hang = aa[x] + a.front[x] * f + a.up[x] * u + a.right[x] * r;
          const want = goal[o + x]! * (1 - own) + hang * own;
          const pace = ((goal[o + x]! - before[o + x]!) / dt) * 0.85 * (1 - own) + a.speed(v, x) * own;
          const dv = ((want - p[o + x]!) * kk * h + (pace - v[o + x]!) * cc * h) / (1 + cc * h + kk * h * h);
          v[o + x] = v[o + x]! + dv;
          back[x] -= dv * m * own;
        }
        // Muscles that hold a pose carry the weight too.
        v[o + 1] = v[o + 1]! - GRAVITY * h * (1 - d.hold * Math.min(1, d.tone * 1.5));
      }
      for (let i = 0; i < TORSO * 3; i++) v[i] = v[i]! + back[(i % 3) as 0] / (MASS[0]! * TORSO);

      old.set(p);
      for (let i = 0; i < N * 3; i++) p[i] = p[i]! + v[i]! * h;
      this.touch.fill(null);
      for (let q = 0; q < ROUNDS; q++) {
        this.bones(wide);
        for (const [n, at] of d.pins ?? []) p.set(at, P[n] * 3);
        for (let i = 0; i < N; i++) for (const b of near) this.solid(i, b, v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!);
      }
      const slide = Math.max(0, 1 - d.grip * h);
      for (let i = 0; i < N; i++) {
        const o = i * 3;
        for (let x = 0; x < 3; x++) v[o + x] = Math.max(-40, Math.min(40, (p[o + x]! - old[o + x]!) / h));
        const t = this.touch[i];
        if (!t) continue;
        // Out of the floor, but not thrown up by it.
        const vn = v[o]! * t.n[0] + v[o + 1]! * t.n[1] + v[o + 2]! * t.n[2];
        const to = Math.min(Math.max(vn, 0), Math.max(0, -t.v) * 0.25);
        for (const x of [0, 1, 2] as const) v[o + x] = (v[o + x]! - vn * t.n[x]) * slide + to * t.n[x];
      }
    }
  }

  private bones(wide: number) {
    const { p } = this;
    for (const l of this.links) {
      const [a, b] = [l.a * 3, l.b * 3];
      const [x, y, z] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
      const d = Math.hypot(x, y, z) || 1e-6;
      const long = l.long * this.size;
      const want = Math.min(Math.max(d, long * l.min), long * (l.limb ? Math.max(wide, l.max) : l.max));
      if (want === d) continue;
      const [ma, mb] = [MASS[l.a]!, MASS[l.b]!];
      const k = (d - want) / d / (ma + mb);
      p[a] = p[a]! + x * k * mb;
      p[a + 1] = p[a + 1]! + y * k * mb;
      p[a + 2] = p[a + 2]! + z * k * mb;
      p[b] = p[b]! - x * k * ma;
      p[b + 1] = p[b + 1]! - y * k * ma;
      p[b + 2] = p[b + 2]! - z * k * ma;
    }
  }

  /** Keeps a point out of a block. */
  private solid(i: number, b: Block, vx: number, vy: number, vz: number) {
    const { p } = this;
    const o = i * 3;
    const r = this.radius[i]! * this.size;
    const [x, y, z] = [p[o]! - b.x, p[o + 1]! - b.top, p[o + 2]! - b.z];
    if (y >= r || y <= -b.h - r) return;
    // How far outside the rim, and which way is out.
    let [side, nx, nz] = [0, 0, 0];
    if (b.round) {
      const d = Math.hypot(x, z) || 1e-6;
      [side, nx, nz] = [d - b.hx, x / d, z / d];
    } else {
      const [dx, dz] = [Math.abs(x) - b.hx, Math.abs(z) - b.hz];
      if (dx > 0 && dz > 0) {
        side = Math.hypot(dx, dz);
        [nx, nz] = [(Math.sign(x) * dx) / side, (Math.sign(z) * dz) / side];
      } else if (dx > dz) [side, nx] = [dx, Math.sign(x) || 1];
      else [side, nz] = [dz, Math.sign(z) || 1];
    }
    if (side >= r) return;
    let n: P3;
    let deep: number;
    if (side <= 0) {
      // Inside: up, unless the side is much nearer.
      if (-y < 0.5 || -y < -side) [n, deep] = [[0, 1, 0], r - y];
      else [n, deep] = [[nx, 0, nz], r - side];
    } else if (y <= 0) [n, deep] = [[nx, 0, nz], r - side];
    else {
      const d = Math.hypot(side, y);
      if (d >= r) return;
      [n, deep] = [[(nx * side) / d, y / d, (nz * side) / d], r - d];
    }
    p[o] = p[o]! + n[0] * deep;
    p[o + 1] = p[o + 1]! + n[1] * deep;
    p[o + 2] = p[o + 2]! + n[2] * deep;
    this.touch[i] = { n, v: vx * n[0] + vy * n[1] + vz * n[2] };
  }

  /** Two bodies push each other away wherever they touch. */
  static bump(a: Ragdoll, b: Ragdoll, wa: number, wb: number) {
    if (Math.abs(a.p[0]! - b.p[0]!) > 3.2 || Math.abs(a.p[2]! - b.p[2]!) > 3.2 || Math.abs(a.p[1]! - b.p[1]!) > 3.2) return;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const [o, q] = [i * 3, j * 3];
        const r = (a.radius[i]! * a.size + b.radius[j]! * b.size) * 0.95;
        const [x, y, z] = [b.p[q]! - a.p[o]!, b.p[q + 1]! - a.p[o + 1]!, b.p[q + 2]! - a.p[o + 2]!];
        const d2 = x * x + y * y + z * z;
        if (d2 >= r * r || d2 < 1e-9) continue;
        const d = Math.sqrt(d2);
        const n: P3 = [x / d, y / d, z / d];
        const [ma, mb] = [MASS[i]! * wa, MASS[j]! * wb];
        const deep = ((r - d) * 0.4) / (ma + mb);
        const vn = (b.v[q]! - a.v[o]!) * n[0] + (b.v[q + 1]! - a.v[o + 1]!) * n[1] + (b.v[q + 2]! - a.v[o + 2]!) * n[2];
        const hit = vn < 0 ? (-vn * 1.1) / (ma + mb) : 0;
        for (const k of [0, 1, 2] as const) {
          a.p[o + k] = a.p[o + k]! - n[k] * deep * mb;
          b.p[q + k] = b.p[q + k]! + n[k] * deep * ma;
          a.v[o + k] = a.v[o + k]! - n[k] * hit * mb;
          b.v[q + k] = b.v[q + k]! + n[k] * hit * ma;
        }
      }
  }
}

const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Middle of hips and shoulders, and the three directions of a torso. */
export function frameOf(p: ArrayLike<number>) {
  const half = (a: number, b: number): P3 => [(p[a]! + p[b]!) / 2, (p[a + 1]! + p[b + 1]!) / 2, (p[a + 2]! + p[b + 2]!) / 2];
  const hip = half(0, 3);
  const chest = half(6, 9);
  const up = unit([chest[0] - hip[0], chest[1] - hip[1], chest[2] - hip[2]]);
  const w: P3 = [p[9]! - p[6]! + p[3]! - p[0]!, p[10]! - p[7]! + p[4]! - p[1]!, p[11]! - p[8]! + p[5]! - p[2]!];
  const k = dot(w, up);
  const right = unit([w[0] - up[0] * k, w[1] - up[1] * k, w[2] - up[2] * k]);
  const front: P3 = [up[1] * right[2] - up[2] * right[1], up[2] * right[0] - up[0] * right[2], up[0] * right[1] - up[1] * right[0]];
  const speed = (v: Float64Array, x: number) => (v[x]! + v[3 + x]! + v[6 + x]! + v[9 + x]!) / 4;
  return { hip, chest, up, right, front, speed };
}
