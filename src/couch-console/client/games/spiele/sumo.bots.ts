import { angle, clamp, REST, type Input, type Level } from './play.ts';
import { BAND, WARN, type Rikishi, type Sumo } from './sumo.ts';

const SKILL = [
  { go: 0.7, hold: 0.12, hard: 0.25, wrong: 0.8, edge: 0.7, up: 1.6, extra: 0.3, throw: 0.4 },
  { go: 1.8, hold: 0.42, hard: 0.6, wrong: 0.25, edge: 1.25, up: 4, extra: 0.8, throw: 0.7 },
  { go: 3.4, hold: 0.85, hard: 0.85, wrong: 0.06, edge: 1.75, up: 6.5, extra: 2, throw: 1.2 },
] as const;

/** A computer in a fat suit. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let think = 0;
  let foe: Rikishi | null = null;
  let goal = 0;
  let seen: Rikishi | null = null;
  let off = 0;
  return (g: Sumo, p: Rikishi): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (g.phase !== 'play') return out;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    if (p.where === 'fall') return { ...out, extra: now(k.extra * 3) };
    if (p.where === 'mat') return { ...out, main: p.pillow <= 0 && now(k.throw) };
    if (p.state === 'down') return { ...out, main: now(k.up) };

    const r = Math.hypot(p.x, p.z);
    const edge = g.r - (g.left < WARN + 0.6 ? BAND : 0);
    const far = (o: Rikishi) => Math.hypot(o.x - p.x, o.z - p.z);
    if ((think -= dt) < 0 || !foe || foe.where !== 'ring') {
      think = 0.5 + rng() * 0.5;
      // Close by, near the edge or lying down: an easy one.
      const cost = (o: Rikishi) => far(o) - Math.hypot(o.x, o.z) * 0.5 - (o.state === 'down' ? 1 : 0) + rng() * 1.5;
      foe = g.rivals(p).map((o) => ({ o, c: cost(o) })).sort((a, b) => a.c - b.c)[0]?.o ?? null;
      off = (rng() - 0.5) * k.wrong;
    }
    const walk = (x: number, z: number, n = 1) => {
      const l = Math.hypot(x, z) || 1;
      const m = Math.min(1, l) * n * (p.dizzy > 0 && rng() > 0.4 ? -1 : 1);
      [out.mx, out.mz] = [(x / l) * m, (z / l) * m];
    };
    const threat = g.threat(p);
    if (threat !== seen) {
      seen = threat;
      if (threat?.dash && !p.lock && rng() < k.hold) {
        out.second = true;
        return out;
      }
    }
    if (p.brace !== null || p.trick) {
      if (p.trick?.kind === 'flatter' && foe) walk(foe.x - p.x, foe.z - p.z);
      return out;
    }
    // Back to the middle first.
    const close = r > edge - k.edge;
    if (close && p.power === null) walk(-p.x, -p.z);
    if (!foe) return out;
    const d = far(foe);
    const to = Math.atan2(foe.z - p.z, foe.x - p.x) + off;
    if (p.charge >= 1 && d < 4.5 && now(k.extra)) out.extra = true;
    // Where one would end up without hitting anyone
    const over = Math.hypot(p.x + Math.cos(to) * 2.4, p.z + Math.sin(to) * 2.4) > edge + 0.4;
    const outward = (Math.cos(to) * foe.x + Math.sin(to) * foe.z) / (Math.hypot(foe.x, foe.z) || 1);
    if (p.power !== null) {
      [out.mx, out.mz] = [Math.cos(to), Math.sin(to)];
      if (close && over) return { ...out, mx: -p.x / r, mz: -p.z / r, mainUp: true };
      const reach = 1.6 + g.load(p) * 1.9;
      if ((g.load(p) >= goal || p.power > 1.9) && d < reach && Math.abs(angle(p.heading, to)) < 0.6) out.mainUp = true;
      return out;
    }
    if (!close) {
      // Comes from the inside, so that the push goes outwards.
      const l = Math.hypot(foe.x, foe.z) || 1;
      const s = clamp(l - 1.5, 0, 9) / l;
      if (d > 1.9) walk(foe.x * s - p.x, foe.z * s - p.z, d > 3 ? 1 : 0.8);
      else walk(foe.x - p.x, foe.z - p.z, 0.5);
    }
    if (d < 3.2 && !p.lock && (!over || d < 1.8) && outward > -0.5 && now(k.go)) {
      out.main = true;
      goal = rng() < k.hard ? 0.4 + rng() * 0.6 : 0;
    }
    return out;
  };
}
