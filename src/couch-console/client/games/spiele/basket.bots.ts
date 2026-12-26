import { type Basketball, type Baller, NEAR } from './basket.ts';
import { angle, REST, type Input, type Level } from './play.ts';

const SKILL = [
  { legs: 0.8, grab: 0.45, block: 0.25, look: 0.35, late: 0.2, far: 6, shoot: 0.7, oop: 0.15, extra: 0.3 },
  { legs: 0.92, grab: 0.8, block: 0.5, look: 0.7, late: 0.12, far: 7.2, shoot: 1.1, oop: 0.45, extra: 0.7 },
  { legs: 1, grab: 1.3, block: 0.8, look: 1.1, late: 0.065, far: 8, shoot: 1.6, oop: 0.75, extra: 1.5 },
] as const;

/** A computer in the cage. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let release = 0;
  let plan = 0;
  let mail = false;
  let weave = 0;
  let jump: unknown = null;
  return (g: Basketball, p: Baller): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (g.phase !== 'play' || p.state === 'down' || p.slam) return out;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    const go = (x: number, z: number, near = 0.8) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.2) return;
      const v = (Math.min(1, d / near) / d) * k.legs;
      [out.mx, out.mz] = [dx * v, dz * v];
    };
    const b = g.ball;
    const foes = g.players.filter((o) => o.side !== p.side && g.able(o));
    const gap = (o: { x: number; z: number }) => Math.min(9, ...foes.map((f) => Math.hypot(f.x - o.x, f.z - o.z)));
    const [rx, rz] = g.ring(p.who.team);

    if (b.owner === p) {
      if (p.power !== null) {
        out.mainUp = plan === 0 || g.bar(p) > release;
        if (plan === 0) [out.mx, out.mz] = p.stick;
        return out;
      }
      const d = g.far(p);
      const free = gap(p);
      weave = weave || (rng() < 0.5 ? -1 : 1);
      const ahead = foes.map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z), off: Math.abs(angle(Math.atan2(rz - p.z, rx - p.x), Math.atan2(o.z - p.z, o.x - p.x))) })).filter((f) => f.off < 1).sort((a, c) => a.d - c.d)[0];
      let z = rz + weave * Math.min(2, d * 0.2);
      if (ahead && ahead.d < 2.4) z = p.z + (Math.sign(p.z - ahead.o.z) || weave) * 3;
      if (d > 1.6) go(rx + p.side * 0.8, z);
      const hurry = g.held.t > 10 ? 3 : 1;
      const kind = p.char.special;
      if (p.charge >= 1 && now(k.extra) && kind !== 'zunge' && (kind !== 'dusche' || d > 5) && (kind !== 'flatter' || d > 3)) out.extra = true;
      else if ((d < NEAR * 0.85 && now(4)) || (d > NEAR + 0.3 && d < k.far && free > 1.5 && now(k.shoot * hurry * (free > 2.6 ? 1.6 : 0.6)))) {
        out.main = true;
        plan = 1;
        release = 0.86 + (rng() + rng() - 1) * k.late * 2.6;
      } else if (now(free < 1.7 ? k.look * 2 : k.look)) {
        const mates = g.players.filter((o) => o.side === p.side && o !== p && g.able(o)).map((o) => ({ o, n: Math.min(4, gap(o)) - g.far(o) * 0.3 + (g.far(o) < 3.6 ? 1.2 : 0) })).sort((a, c) => c.n - a.n);
        const best = mates[0];
        if (best && best.n > Math.min(4, free) - d * 0.3) {
          const m = Math.hypot(best.o.x - p.x, best.o.z - p.z) || 1;
          [out.mx, out.mz] = [(best.o.x - p.x) / m, (best.o.z - p.z) / m];
          out.main = true;
          plan = 0;
        } else if (free < 1.8 && !p.slyLock) out.second = true;
      }
      return out;
    }
    weave = 0;

    if (b.to === p && !b.owner) {
      go(...g.meet(p), 0.6);
      if (!mail) plan = rng() < k.oop ? 0.05 + rng() * k.late * 1.6 : -1;
      mail = true;
      const s = g.due(p);
      if (plan > 0 && s !== null && s < plan && g.far(p) < 7) {
        out.main = true;
        plan = -1;
      }
      return out;
    }
    mail = false;
    const o = b.owner;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (p.charge >= 1 && now(k.extra)) {
      const kind = p.char.special;
      const lost = !!o && o.side !== p.side;
      if (lost && ((kind === 'zunge' && d < 6.5) || ((kind === 'sturm' || kind === 'rutschen') && d < 5) || kind === 'list' || (kind === 'dusche' && d < 4.5) || (kind === 'pups' && Math.abs(o.x - p.side * g.long) < 9))) {
        out.extra = true;
        [out.mx, out.mz] = [(b.x - p.x) / (d || 1), (b.z - p.z) / (d || 1)];
        return out;
      }
    }
    // Up to the block, once for every shot.
    const up = g.players.find((f) => f.side !== p.side && (f.slam || f.power !== null || (b.shot && b.last === f)) && Math.hypot(f.x - p.x, f.z - p.z) < 2.3);
    if (up && jump !== up && (up.slam ? up.slam.t > 0.08 : up.power === null || up.power > 0.45)) {
      jump = up;
      if (rng() < k.block) out.second = true;
    } else if (!up) jump = null;
    if (p === g.chaser[p.who.team]) {
      if (o && o.side !== p.side) {
        // Between the ball and the own ring.
        const [hx, hz] = g.ring(p.who.team ? 0 : 1);
        const m = Math.hypot(hx - o.x, hz - o.z) || 1;
        go(o.x + o.vx * 0.2 + ((hx - o.x) / m) * 1.05, o.z + o.vz * 0.2 + ((hz - o.z) / m) * 1.05, 0.5);
        if (d < 1.6 && !p.lock && now(k.grab)) out.main = true;
      } else {
        go(...g.meet(p), 0.5);
        if (!o && b.y > 2.2 && b.vy < 0 && d < 1.3 && p.ground && now(4)) out.second = true;
      }
      return out;
    }
    go(...g.post(p));
    return out;
  };
}
