import { REST, type Input, type Level } from './play.ts';
import { CATCH, HANDS, type Snowfight, type Thrower } from './snow.ts';

const SKILL = [
  { legs: 0.75, throw: 0.55, hard: 0.35, late: 0.2, duck: 0.2, catch: 0.05, range: 7, extra: 0.3 },
  { legs: 0.9, throw: 0.95, hard: 0.55, late: 0.12, duck: 0.45, catch: 0.2, range: 7.5, extra: 0.7 },
  { legs: 1, throw: 1.6, hard: 0.75, late: 0.06, duck: 0.7, catch: 0.45, range: 8, extra: 1.5 },
] as const;

/** A computer in the snow. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let release = -1;
  let seen: unknown = null;
  let react = 0;
  let load = false;
  let orbit = rng() < 0.5 ? -1 : 1;
  return (g: Snowfight, p: Thrower): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (g.phase !== 'play' || !g.able(p) || p.trick) return out;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    const go = (x: number, z: number, near = 0.6) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.25) return;
      const v = (Math.min(1, d / near) / d) * k.legs;
      [out.mx, out.mz] = [dx * v, dz * v];
    };

    // What comes flying is caught, or flies over it, or hits.
    const c = g.coming(p);
    if (c && c.b !== seen) {
      seen = c.b;
      const r = rng();
      react = r < k.catch ? CATCH * 0.7 : r < k.catch + k.duck ? CATCH + 0.12 : -1;
    }
    if (p.duck !== null) {
      const over = !c || c.s > 0.5;
      if (p.balls >= HANDS || !load) if (over) out.secondUp = true;
      if (p.balls >= HANDS) load = false;
      return out;
    }
    if (c && react > 0 && c.s < react) {
      out.second = true;
      react = -1;
      return out;
    }

    const foes = g.players.filter((o) => o.side !== p.side && g.able(o));
    const foe = foes.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const d = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99;
    const friend = g.players.filter((o) => o !== p && o.side === p.side && o.frozen > 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];

    if (p.power !== null) {
      if (foe) [out.mx, out.mz] = [((foe.x - p.x) / d) * 0.4, ((foe.z - p.z) / d) * 0.4];
      if (release < 0 || g.bar(p) > release) out.mainUp = true;
      return out;
    }
    if (!p.balls) {
      // Behind the nearest wall, then new ones.
      const w = g.walls.filter((w) => w.left > 0 && w.hz > w.hx).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      const dir = foe && w ? Math.sign(w.x - foe.x) || p.side : p.side;
      if (w && Math.hypot(w.x + dir * 0.9 - p.x, w.z - p.z) > 0.8 && Math.hypot(w.x - p.x, w.z - p.z) < 4 && d > 2) go(w.x + dir * 0.9, w.z);
      else if (!p.duckLock) {
        out.second = true;
        load = true;
      }
      return out;
    }
    if (p.charge >= 1 && foe && now(k.extra) && (p.char.special !== 'zunge' || d < 7.5) && (!['sturm', 'rutschen'].includes(p.char.special) || d < 5)) {
      out.extra = true;
      [out.mx, out.mz] = [(foe.x - p.x) / d, (foe.z - p.z) / d];
      return out;
    }
    if (friend && Math.hypot(friend.x - p.x, friend.z - p.z) < 9 && (p.slot + g.players.indexOf(friend)) % 3 !== 2) go(friend.x + p.side * 1.1, friend.z);
    else if (foe) {
      // Not too near, not too far, and never quite still.
      if (now(0.5)) orbit = -orbit;
      const want = k.range * 0.72;
      const [ux, uz] = [(p.x - foe.x) / d, (p.z - foe.z) / d];
      go(foe.x + ux * want - uz * orbit * 2, foe.z + uz * want + ux * orbit * 2, 1.2);
      if (Math.abs(p.z) > g.wide - 1) orbit = Math.sign(ux * -p.z) || orbit;
    }
    const hidden = foe && g.walls.some((w) => w.left > 3 && Math.abs(w.x - (p.x + foe.x) / 2) < Math.abs(p.x - foe.x) / 2 && Math.hypot(w.x - foe.x, w.z - foe.z) < 1.3);
    if (foe && d < k.range && now(hidden ? k.throw * 0.4 : k.throw)) {
      out.main = true;
      [out.mx, out.mz] = [(foe.x - p.x) / d, (foe.z - p.z) / d];
      release = rng() < k.hard ? 0.87 + (rng() + rng() - 1) * k.late * 2.4 : -1;
    }
    return out;
  };
}
