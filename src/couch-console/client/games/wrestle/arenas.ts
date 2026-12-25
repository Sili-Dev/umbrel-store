import type { Fight } from './sim.ts';

/** A solid piece of floor: a box, or a drum if `round` (then hx is the radius). */
export interface Block {
  x: number;
  z: number;
  top: number;
  hx: number;
  hz: number;
  h: number;
  round?: boolean;
  /** Slides people along, metres per second. */
  belt?: number;
  /** Turns, radians per second. */
  spin?: number;
  ice?: boolean;
  /** Everything on it slides this way, metres per second. */
  slide?: [number, number];
  /** A rail or a post, not a place to be. */
  thin?: boolean;
  /** What it looks like; see world.ts. */
  look: string;
  /** Moved since the last step. */
  dx: number;
  dz: number;
  /** Seconds since it started to break off. */
  crack?: number;
  gone?: boolean;
}
export interface Ropes {
  hx: number;
  hz: number;
  top: number;
  high: number;
}
/** Things of a map that move and hurt. The picture is drawn from the same numbers. */
export type Hazard =
  | { kind: 'arms'; angle: number; speed: number; length: number; count: number; y: number }
  /** A road sign over one of the lorries, `half` to each side of `z`. `at` is where it is; it comes from the right. */
  | { kind: 'sign'; z: number; half: number; at: number; wait: number }
  /** `t` runs from 0 to PRESS_EVERY; it comes down at the end. */
  | { kind: 'press'; t: number; r: number }
  /** Throws off whoever touches it. `t`: seconds since the last time. */
  | { kind: 'bumper'; x: number; z: number; r: number; t: number }
  /** A cannonball that crosses the deck at `x`, from the back to the front. Visible on the deck while it waits. */
  | { kind: 'ball'; x: number; at: number; wait: number }
  /** The two flippers at the drain. `t` runs from 0 to FLIP_EVERY; they strike at the end. */
  | { kind: 'flip'; t: number; z: number; half: number };
export const PRESS_EVERY = 6;
export const FLIP_EVERY = 3.5;
/** So long one sees where a cannonball will come. */
export const BALL_WARN = 1.4;

export interface Arena {
  id: string;
  name: string;
  about: string;
  /** Below this you are out. */
  deep: number;
  /** How far the camera looks at the start, for a map that has not grown. */
  size: number;
  /** `g` is how much the map has grown, `n` the number of fighters. */
  make(g: number, n: number): { blocks: Block[]; ropes?: Ropes; hazards: Hazard[] };
  spawn(i: number, n: number, g: number): [number, number];
  /** Where the two rows stand in the lobby. */
  rows?(g: number, n: number): [back: number, front: number];
  update?(f: Fight, dt: number): void;
}

/** How much longer and wider a map is for so many fighters. */
export const grow = (n: number) => 1.35 + (0.45 * (Math.max(4, Math.min(8, n)) - 4)) / 4;

const block = (look: string, x: number, z: number, top: number, hx: number, hz: number, h: number, more: Partial<Block> = {}): Block => ({ look, x, z, top, hx, hz, h, dx: 0, dz: 0, ...more });
const circle = (r: number, squash = 1) => (i: number, n: number, g: number): [number, number] => [Math.cos((i / n) * Math.PI * 2 + 0.4) * r * g, Math.sin((i / n) * Math.PI * 2 + 0.4) * r * squash * g];
const rail = (look: string, x: number, z: number, hx: number, hz: number, high: number) => block(look, x, z, high, hx, hz, high, { thin: true });

function floe(g: number): Block[] {
  const out: Block[] = [];
  const wide = 3 * g;
  for (let q = -3; q <= 3; q++)
    for (let r = -3; r <= 3; r++) if (Math.abs(q + r) <= 3) out.push(block('ice', wide * (q + r / 2), wide * r * 0.866, 0, wide / 1.732, 0, 1.4, { round: true, ice: true }));
  return out;
}

/** The lorries: how many, how wide, and where. */
function lorries(g: number, n: number) {
  const count = n >= 6 ? 3 : 2;
  const hz = 2.6 * g * (count === 3 ? 0.88 : 1);
  return { hz, hx: 8.5 * g, lanes: Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * (hz * 2 + 1.7)) };
}
const sway = (t: number, lane: number) => Math.sin(t * 0.55 + (lane === 2 ? 0.9 : 0)) * 1.7 * (lane % 2 ? -1 : 1);

/** How far the two bridges on each side of the big tree are from its middle. */
const BRIDGES = 1.9;
const FAR = 12.6;

export const ARENAS: Arena[] = [
  {
    id: 'dach', name: 'Dachring', about: 'Boxring auf dem Hochhaus. Die Seile federn.', deep: -9, size: 11,
    make: (g) => ({ blocks: [block('roof', 0, 0, 0, 10.5 * g, 8.3 * g, 24), block('ring', 0, 0, 0.9, 7 * g, 5.4 * g, 0.9)], ropes: { hx: 7 * g, hz: 5.4 * g, top: 0.9, high: 1.1 }, hazards: [] }),
    spawn: circle(4.4, 0.8),
  },
  {
    id: 'laster', name: 'Laster-Rallye', about: 'Zoo-Laster in voller Fahrt. Achtung, Schilder!', deep: -2.7, size: 10,
    make(g, n) {
      const { hx, hz, lanes } = lorries(g, n);
      return {
        blocks: [
          ...lanes.flatMap((z) => [block('truck', 0, z, 0, hx, hz, 1.3), block('cab', hx - 1.3, z, 1.2, 1.3, hz - 0.3, 1.2)]),
          // Boards towards the roadside, on the first lorry and the last.
          ...[lanes[0]!, lanes.at(-1)!].map((z) => rail('board', -1.3, z + Math.sign(z) * (hz - 0.15), hx * 0.5, 0.15, 0.8)),
        ],
        hazards: [{ kind: 'sign', z: lanes[1]!, half: hz, at: 80, wait: 7 }],
      };
    },
    spawn(i, n, g) {
      const { lanes } = lorries(g, n);
      const rows = Math.ceil(n / lanes.length);
      return [(-6 + (Math.floor(i / lanes.length) / Math.max(1, rows - 1)) * 10.5) * g, lanes[i % lanes.length]!];
    },
    rows: (g, n) => lorries(g, n).lanes.slice(-2) as [number, number],
    update(f, dt) {
      const last = f.blocks.length / 2 - 2;
      f.blocks.forEach((b, i) => {
        const lane = b.look !== 'board' ? i >> 1 : b.z < 0 ? 0 : last;
        const x = sway(f.clock, lane) + (b.look === 'cab' ? f.blocks[0]!.hx - 1.3 : b.look === 'board' ? -1.3 : 0);
        b.dx = x - b.x;
        b.x = x;
      });
      const s = f.hazards[0]!;
      if (s.kind !== 'sign') return;
      s.wait -= dt;
      if (s.wait > 0) return;
      s.at -= 24 * dt;
      f.sweep((p) => Math.abs(p.z - s.z) < s.half && p.y < 3 && Math.abs(p.x - s.at) < 0.9, 46, -1, 0, 13, 5);
      const lanes = f.blocks.filter((b) => b.look === 'truck');
      if (s.at < -50) Object.assign(s, { at: 80, wait: 3 + f.rng() * 4, z: lanes[Math.floor(f.rng() * lanes.length)]!.z });
    },
  },
  {
    id: 'wurst', name: 'Wurstfabrik', about: 'Fließbänder ziehen dich in den Fleischwolf.', deep: -4, size: 11,
    make: (g) => ({
      blocks: [block('steel', 0, 0, 0, 4.2 * g, 6.6 * g, 1), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => block('belt', sx * 8.2 * g, sz * 4 * g, 0, 4 * g, 2.3 * g, 0.8, { belt: sx * 2.6 }))),
        // In front and behind only the corners are open.
        ...[-1, 1].map((sz) => rail('bar', 0, sz * (6.6 * g - 0.2), 2.9 * g, 0.2, 0.85))],
      hazards: [{ kind: 'press', t: 0, r: 1.9 * g }],
    }),
    spawn: circle(3.7, 1.35),
    update(f, dt) {
      // Eight seconds towards the grinder, four seconds back.
      const out = f.clock % 12 < 8 ? 2.6 : -2.2;
      for (const b of f.blocks) if (b.belt !== undefined) b.belt = Math.sign(b.x) * out;
      const p = f.hazards[0]!;
      if (p.kind !== 'press') return;
      p.t += dt;
      if (p.t < PRESS_EVERY) return;
      p.t = 0;
      f.shout('press', 0, 0, 0);
      f.sweep((q) => Math.hypot(q.x, q.z) < p.r && q.y < 2.2, 70, 0, 0, 4, 3, true);
    },
  },
  {
    id: 'eis', name: 'Eisscholle', about: 'Spiegelglatt, und sie bricht Stück für Stück weg.', deep: -2.2, size: 11,
    make: (g) => ({ blocks: floe(g), hazards: [] }),
    spawn: circle(5.2),
    update(f, dt) {
      for (const b of f.blocks) {
        if (b.crack === undefined) continue;
        b.crack += dt;
        if (b.crack > 2.2) b.top -= dt * 2.4;
        if (b.top < -4) b.gone = true;
      }
      const whole = f.blocks.filter((b) => b.crack === undefined);
      const due = 1 + Math.floor((f.clock - 14) / 2.4);
      if (due < 1 || f.blocks.length - whole.length >= due || whole.length <= 3) return;
      const far = Math.max(...whole.map((b) => Math.round(Math.hypot(b.x, b.z))));
      const rim = whole.filter((b) => Math.hypot(b.x, b.z) > far - 1.2);
      rim[Math.floor(f.rng() * rim.length)]!.crack = 0;
    },
  },
  {
    id: 'karussell', name: 'Lava-Karussell', about: 'Spring über die Balken, sonst wird es heiß.', deep: -3.4, size: 10.5,
    make: (g) => ({
      blocks: [block('disc', 0, 0, 0, 9 * g, 0, 1.2, { round: true, spin: 0.3 / g }), block('pillar', 0, 0, 2.4, 1.3 * g, 0, 2.4, { round: true })],
      hazards: [{ kind: 'arms', angle: 0.9, speed: -0.7, length: 8.6 * g, count: 2, y: -1 }],
    }),
    spawn: circle(5.8),
    rows: (g) => [2.9 * g, 5 * g],
    update(f, dt) {
      const a = f.hazards[0]!;
      if (a.kind !== 'arms') return;
      // The wider it is, the slower it turns: what counts is how fast the rim is.
      f.blocks[0]!.spin = (0.3 + Math.min(0.5, f.clock / 120)) / f.grow;
      a.speed = -Math.min(2.1, 0.7 + f.clock / 50) / Math.sqrt(f.grow);
      a.angle += a.speed * dt;
      // The bars come up out of the floor after a moment.
      a.y = Math.min(0.5, -1 + Math.max(0, f.clock - 5) * 1.5);
      if (a.y < 0.3) return;
      for (let i = 0; i < a.count; i++) {
        const w = a.angle + (i / a.count) * Math.PI * 2;
        const [c, s] = [Math.cos(w), Math.sin(w)];
        // Pushes the way it turns.
        f.sweep((p) => p.y < a.y + 0.35 && p.x * c + p.z * s > 1 && p.x * c + p.z * s < a.length && Math.abs(-p.x * s + p.z * c) < 0.5, 14, s, -c, 6, 6);
      }
    },
  },
  {
    id: 'schiff', name: 'Piratenschiff', about: 'Es schaukelt, und drüben haben sie Kanonen.', deep: -3.2, size: 11,
    make(g) {
      const [hx, hz] = [10.5 * g, 5.9 * g];
      const blocks = [block('deck', 0, 0, 0, hx, hz, 2.6, { slide: [0, 0] }), block('poop', -hx + 2.2 * g, 0, 1.2, 2.2 * g, hz, 1.2, { slide: [0, 0] }), block('mast', 1.5 * g, 0, 12, 0.5, 0, 12, { round: true, thin: true })];
      // The rail on the long sides, with three gaps each.
      const [from, to] = [-hx + 4.4 * g, hx];
      const part = (to - from) / 3;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) blocks.push(rail('rail', from + part * (i + 0.5), s * (hz - 0.2), part / 2 - 0.8 * g, 0.2, 0.85));
      return { blocks, hazards: [{ kind: 'ball', x: 0, at: -60, wait: 8 }] };
    },
    spawn: (i, n, g) => [(-4 + (Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1)) * 11.5) * g, (i % 2 ? 2.8 : -2.8) * g],
    rows: (g) => [0.9 * g, 3.3 * g],
    update(f, dt) {
      const roll: [number, number] = [Math.sin(f.clock * 0.55) * 1.3, Math.sin(f.clock * 0.8) * 1.1];
      for (const b of f.blocks) if (b.slide) b.slide = roll;
      const c = f.hazards[0]!;
      if (c.kind !== 'ball') return;
      c.wait -= dt;
      if (c.wait > 0) return;
      c.at += 30 * dt;
      f.sweep((p) => Math.abs(p.x - c.x) < 1.2 && Math.abs(p.z - c.at) < 1 && p.y < 2.6, 32, 0, 1, 11, 6);
      // Aimed at someone, but not too well.
      if (c.at > 45) Object.assign(c, { at: -60, wait: BALL_WARN + 2 + f.rng() * 3, x: Math.max(-9 * f.grow, Math.min(9 * f.grow, (f.alive[Math.floor(f.rng() * f.alive.length)]?.x ?? 0) + (f.rng() - 0.5) * 4)) });
    },
  },
  {
    id: 'torte', name: 'Tortenschlacht', about: 'Drei Stockwerke Sahne. Wer oben steht, fällt weich.', deep: -4.4, size: 11,
    make: (g) => ({ blocks: [block('cake', 0, 0, 0, 10.8 * g, 0, 2.2, { round: true }), block('cake', 0, 0, 1.3, 6.3 * g, 0, 1.3, { round: true }), block('cake', 0, 0, 2.6, 3 * g, 0, 1.3, { round: true })], hazards: [] }),
    spawn: (i, n, g) => circle(i % 2 ? 8 : 4.7)(i, n, g),
    rows: (g) => [3.6 * g, 4.8 * g],
  },
  {
    id: 'baum', name: 'Baumhaus', about: 'Drei Plattformen, wacklige Hängebrücken.', deep: -6, size: 15,
    make(g) {
      const [far, mid, side] = [FAR * g, 6.2 * g, 5.1 * g];
      const bridge = (s: number, k: number) => {
        // The ends lie under the planks of the platforms.
        const [a, b] = [Math.sqrt(mid ** 2 - (BRIDGES * g + 1) ** 2) - 0.2, far - Math.sqrt(side ** 2 - (BRIDGES * g + 1) ** 2) + 0.2];
        return block('bridge', (s * (a + b)) / 2, k * BRIDGES * g, -0.02, (b - a) / 2, 0.95, 0.3);
      };
      return {
        blocks: [block('plank', 0, 0, 0, mid, 0, 0.5, { round: true }), block('plank', -far, 0, 0, side, 0, 0.5, { round: true }), block('plank', far, 0, 0, side, 0, 0.5, { round: true }), block('trunk', 0, -5 * g, 20, 0.75 * g, 0, 20, { round: true, thin: true }), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => bridge(s, k)))],
        hazards: [],
      };
    },
    spawn(i, n, g) {
      const at = i % 3;
      const many = Math.ceil((n - at) / 3);
      const w = (Math.floor(i / 3) / many) * Math.PI * 2 + 0.6;
      const r = (at ? 2.2 : 3.4) * g;
      return [[0, -FAR, FAR][at]! * g + Math.cos(w) * r, Math.sin(w) * r];
    },
    rows: (g) => [-0.9 * g, 1.9 * g],
    update(f) {
      f.blocks.forEach((b, i) => {
        if (b.look !== 'bridge') return;
        const z = Math.sign(b.z) * BRIDGES * f.grow + Math.sin(f.clock * 1.4 + i * 1.7) * 0.3;
        b.dz = z - b.z;
        b.z = z;
      });
    },
  },
  {
    id: 'flipper', name: 'Flipper', about: 'Bumper schleudern dich quer über den Tisch.', deep: -5, size: 11,
    make(g) {
      const [hx, hz] = [10 * g, 6 * g];
      const drain = 2.4 * g;
      const gap = 1.1 * g;
      const blocks = [block('table', 0, 0, 0, hx, hz, 1.6, { slide: [0, 0.5] })];
      // In front: a wall on both sides of the drain. Behind: one with holes in the corners. At the sides: a hole in the middle.
      for (const s of [-1, 1]) {
        blocks.push(rail('band', (s * (hx + drain)) / 2, hz - 0.25, (hx - drain) / 2, 0.25, 1.1));
        for (const k of [-1, 1]) blocks.push(rail('band', s * (hx - 0.25), (k * (hz + gap)) / 2, 0.25, (hz - gap) / 2, 1.1));
      }
      blocks.push(rail('band', 0, -hz + 0.25, hx - 2 * gap, 0.25, 1.1));
      const bumpers = [[-4.6, -1.6], [0, -2.7], [4.6, -1.6], [-2.3, 1.5], [2.3, 1.5]].map(([x, z]) => ({ kind: 'bumper' as const, x: x! * g, z: z! * g, r: 0.62 * g, t: 9 }));
      for (const b of bumpers) blocks.push(block('bumper', b.x, b.z, 1.3, b.r, 0, 1.3, { round: true, thin: true }));
      return { blocks, hazards: [...bumpers, { kind: 'flip', t: 0, z: hz, half: drain }] };
    },
    spawn: (i, n, g) => [(-7 + (Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1)) * 14) * g, (i % 2 ? 3.4 : -4.3) * g],
    rows: (g) => [-0.1 * g, 3.4 * g],
    update(f, dt) {
      for (const h of f.hazards) {
        if (h.kind === 'bumper') {
          h.t += dt;
          for (const p of f.alive) {
            const d = Math.hypot(p.x - h.x, p.z - h.z) || 1;
            if (d > h.r + 0.55 || p.y > 1.2 || p.safe || p.state === 'held') continue;
            h.t = 0;
            f.shout('bump', h.x, 1, h.z);
            f.sweep((q) => q === p, 5, (p.x - h.x) / d, (p.z - h.z) / d, 17, 6);
          }
        }
        if (h.kind === 'flip') {
          h.t += dt;
          if (h.t < FLIP_EVERY) continue;
          h.t = 0;
          // Back onto the table with whoever stands there.
          f.sweep((p) => Math.abs(p.x) < h.half && p.z > h.z - 1.9 * f.grow && p.y > -1 && p.y < 1, 6, 0, -1, 20, 7);
        }
      }
    },
  },
];
