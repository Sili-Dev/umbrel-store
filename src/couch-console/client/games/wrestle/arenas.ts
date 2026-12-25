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
  /** A road sign over one of the lorries. `at` is where it is; it comes from the right. */
  | { kind: 'sign'; lane: -1 | 1; at: number; wait: number }
  /** `t` runs from 0 to PRESS_EVERY; it comes down at the end. */
  | { kind: 'press'; t: number; r: number };
export const PRESS_EVERY = 6;

export interface Arena {
  id: string;
  name: string;
  about: string;
  /** Below this you are out. */
  deep: number;
  /** How far the camera looks at the start. */
  size: number;
  make(): { blocks: Block[]; ropes?: Ropes; hazards: Hazard[] };
  spawn(i: number, n: number): [number, number];
  update?(f: Fight, dt: number): void;
}

const block = (look: string, x: number, z: number, top: number, hx: number, hz: number, h: number, more: Partial<Block> = {}): Block => ({ look, x, z, top, hx, hz, h, dx: 0, dz: 0, ...more });
const circle = (r: number, squash = 1) => (i: number, n: number): [number, number] => [Math.cos((i / n) * Math.PI * 2 + 0.4) * r, Math.sin((i / n) * Math.PI * 2 + 0.4) * r * squash];

const HEX = 4.2;
function floe(): Block[] {
  const out: Block[] = [];
  for (let q = -2; q <= 2; q++)
    for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) out.push(block('ice', HEX * (q + r / 2), HEX * r * 0.866, 0, HEX / 1.732, 0, 1.4, { round: true, ice: true }));
  return out;
}

export const ARENAS: Arena[] = [
  {
    id: 'dach', name: 'Dachring', about: 'Boxring auf dem Hochhaus. Die Seile federn.', deep: -9, size: 11,
    make: () => ({ blocks: [block('roof', 0, 0, 0, 10.5, 8.3, 24), block('ring', 0, 0, 0.9, 7, 5.4, 0.9)], ropes: { hx: 7, hz: 5.4, top: 0.9, high: 1.1 }, hazards: [] }),
    spawn: circle(4.4, 0.8),
  },
  {
    id: 'laster', name: 'Laster-Rallye', about: 'Zwei Zoo-Laster in voller Fahrt. Achtung, Schilder!', deep: -2.7, size: 10,
    make: () => ({
      blocks: [-1, 1].flatMap((s) => [block('truck', 0, s * 3.5, 0, 8.5, 2.6, 1.3), block('cab', 7.2, s * 3.5, 1.2, 1.3, 2.3, 1.2)]),
      hazards: [{ kind: 'sign', lane: 1, at: 60, wait: 7 }],
    }),
    spawn: (i, n) => [-6 + (Math.floor(i / 2) / Math.max(1, Math.ceil(n / 2) - 1)) * 10.5, i % 2 ? 3.5 : -3.5],
    update(f, dt) {
      f.blocks.forEach((b, i) => {
        const side = i < 2 ? 1 : -1;
        const x = Math.sin(f.clock * 0.55) * 1.7 * side + (i % 2 ? 7.2 : 0);
        b.dx = x - b.x;
        b.x = x;
      });
      const s = f.hazards[0]!;
      if (s.kind !== 'sign') return;
      s.wait -= dt;
      if (s.wait > 0) return;
      s.at -= 24 * dt;
      f.sweep((p) => p.z * s.lane > 0.9 && p.y < 3 && Math.abs(p.x - s.at) < 0.9, 46, -1, 0, 13, 5);
      if (s.at < -40) Object.assign(s, { at: 60, wait: 3 + f.rng() * 4, lane: f.rng() < 0.5 ? -1 : 1 });
    },
  },
  {
    id: 'wurst', name: 'Wurstfabrik', about: 'Fließbänder ziehen dich in den Fleischwolf.', deep: -4, size: 11,
    make: () => ({
      blocks: [block('steel', 0, 0, 0, 4.2, 6.6, 1), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => block('belt', sx * 8.2, sz * 4, 0, 4, 2.3, 0.8, { belt: sx * 2.6 })))],
      hazards: [{ kind: 'press', t: 0, r: 1.9 }],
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
    make: () => ({ blocks: floe(), hazards: [] }),
    spawn: circle(5.2),
    update(f, dt) {
      for (const b of f.blocks) {
        if (b.crack === undefined) continue;
        b.crack += dt;
        if (b.crack > 2.2) b.top -= dt * 2.4;
        if (b.top < -4) b.gone = true;
      }
      const whole = f.blocks.filter((b) => b.crack === undefined);
      const due = 1 + Math.floor((f.clock - 14) / 5);
      if (due < 1 || f.blocks.length - whole.length >= due || whole.length <= 3) return;
      const far = Math.max(...whole.map((b) => Math.round(Math.hypot(b.x, b.z))));
      const rim = whole.filter((b) => Math.hypot(b.x, b.z) > far - 1.2);
      rim[Math.floor(f.rng() * rim.length)]!.crack = 0;
    },
  },
  {
    id: 'karussell', name: 'Lava-Karussell', about: 'Spring über die Balken, sonst wird es heiß.', deep: -3.4, size: 10.5,
    make: () => ({
      blocks: [block('disc', 0, 0, 0, 9, 0, 1.2, { round: true, spin: 0.3 }), block('pillar', 0, 0, 2.4, 1.3, 0, 2.4, { round: true })],
      hazards: [{ kind: 'arms', angle: 0.9, speed: -0.7, length: 8.6, count: 2, y: -1 }],
    }),
    spawn: circle(5.8),
    update(f, dt) {
      const a = f.hazards[0]!;
      if (a.kind !== 'arms') return;
      f.blocks[0]!.spin = 0.3 + Math.min(0.5, f.clock / 120);
      a.speed = -Math.min(2.1, 0.7 + f.clock / 50);
      a.angle += a.speed * dt;
      // The bars come up out of the floor after a moment.
      a.y = Math.min(0.5, -1 + Math.max(0, f.clock - 2.5) * 1.5);
      if (a.y < 0.3) return;
      for (let i = 0; i < a.count; i++) {
        const w = a.angle + (i / a.count) * Math.PI * 2;
        const [c, s] = [Math.cos(w), Math.sin(w)];
        // Pushes the way it turns.
        f.sweep((p) => p.y < a.y + 0.35 && p.x * c + p.z * s > 1 && p.x * c + p.z * s < a.length && Math.abs(-p.x * s + p.z * c) < 0.5, 14, s, -c, 6, 6);
      }
    },
  },
];
