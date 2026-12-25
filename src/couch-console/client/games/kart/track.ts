/** Half the width of the road, and how far from its middle the walls stand. */
export const ROAD = 7.5;
export const WALL = 12;

const STEP = 1;
const POINTS: Line = [
  [-110, 0], [-40, 0], [40, 0], [115, 2], [168, 28], [176, 84], [136, 118], [86, 100], [40, 78],
  [4, 104], [-6, 152], [-52, 178], [-98, 152], [-96, 104], [-88, 62], [-126, 48], [-168, 60], [-196, 34], [-170, 4],
];

type Line = [number, number][];

/** The same closed line with a point every metre. */
function resample(line: Line): Line {
  const ring = [...line, line[0]!];
  const sums = [0];
  for (let i = 1; i < ring.length; i++) sums.push(sums[i - 1]! + Math.hypot(ring[i]![0] - ring[i - 1]![0], ring[i]![1] - ring[i - 1]![1]));
  const total = sums.at(-1)!;
  const count = Math.round(total / STEP);
  const out: Line = [];
  for (let i = 0, k = 0; i < count; i++) {
    const s = (i / count) * total;
    while (sums[k + 1]! < s) k++;
    const t = (s - sums[k]!) / (sums[k + 1]! - sums[k]! || 1);
    out.push([ring[k]![0] + (ring[k + 1]![0] - ring[k]![0]) * t, ring[k]![1] + (ring[k + 1]![1] - ring[k]![1]) * t]);
  }
  return out;
}
/** Every point becomes the mean of its neighbours. */
function smooth(line: Line, reach: number): Line {
  const n = line.length;
  return line.map((_, i) => {
    let x = 0;
    let z = 0;
    for (let o = -reach; o <= reach; o++) {
      const p = line[(i + o + n) % n]!;
      x += p[0];
      z += p[1];
    }
    return [x / (2 * reach + 1), z / (2 * reach + 1)];
  });
}

/** A closed line through POINTS, measured in metres from the start line. Right of the line is positive. */
export class Track {
  length = 0;
  private xs: number[] = [];
  private zs: number[] = [];
  private angles: number[] = [];

  constructor() {
    const raw: Line = [];
    const n = POINTS.length;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((o) => POINTS[(i + o + n) % n]!) as [number, number][];
      for (let j = 0; j < 60; j++) {
        const t = j / 60;
        const spline = (k: 0 | 1) => 0.5 * (2 * b![k] + (c![k] - a![k]) * t + (2 * a![k] - 5 * b![k] + 4 * c![k] - d![k]) * t * t + (3 * b![k] - a![k] - 3 * c![k] + d![k]) * t ** 3);
        raw.push([spline(0), spline(1)]);
      }
    }
    // The spline kinks where points are close together: iron that out.
    let line = resample(raw);
    for (let pass = 0; pass < 2; pass++) line = resample(smooth(line, 8));
    // The race starts on the long straight.
    const start = line.findIndex(([x, z], i) => Math.abs(z) < 2 && x > -45 && line[(i + 1) % line.length]![0] > x);
    line = [...line.slice(start), ...line.slice(0, start)];
    this.xs = line.map((p) => p[0]);
    this.zs = line.map((p) => p[1]);
    const count = line.length;
    this.length = count * STEP;
    for (let i = 0; i < count; i++) {
      const a = (i - 1 + count) % count;
      const b = (i + 1) % count;
      this.angles.push(Math.atan2(this.zs[b]! - this.zs[a]!, this.xs[b]! - this.xs[a]!));
    }
  }

  wrap(s: number) {
    return ((s % this.length) + this.length) % this.length;
  }
  /** The short way from b to a. */
  delta(a: number, b: number) {
    const d = this.wrap(a - b);
    return d > this.length / 2 ? d - this.length : d;
  }

  at(s: number, lat: number) {
    const w = this.wrap(s) / STEP;
    const i = Math.floor(w) % this.xs.length;
    const j = (i + 1) % this.xs.length;
    const t = w - Math.floor(w);
    const turn = this.angles[j]! - this.angles[i]!;
    const heading = this.angles[i]! + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
    return {
      x: this.xs[i]! + (this.xs[j]! - this.xs[i]!) * t - Math.sin(heading) * lat,
      z: this.zs[i]! + (this.zs[j]! - this.zs[i]!) * t + Math.cos(heading) * lat,
      heading,
    };
  }

  /** Where a point is, looking only near `hint`: nobody can jump to another part of the track. */
  locate(x: number, z: number, hint: number) {
    const n = this.xs.length;
    const from = Math.round(this.wrap(hint) / STEP);
    let best = Infinity;
    let i = from % n;
    for (let o = -25; o <= 25; o++) {
      const k = (from + o + n) % n;
      const d = (this.xs[k]! - x) ** 2 + (this.zs[k]! - z) ** 2;
      if (d < best) {
        best = d;
        i = k;
      }
    }
    const a = this.angles[i]!;
    const dx = x - this.xs[i]!;
    const dz = z - this.zs[i]!;
    return { s: this.wrap(i * STEP + dx * Math.cos(a) + dz * Math.sin(a)), lat: -dx * Math.sin(a) + dz * Math.cos(a), heading: a };
  }
}
