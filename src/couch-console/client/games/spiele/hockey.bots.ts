import { type Hockey, type Puck, type Skater } from './hockey.ts';
import { angle, REST, type Input, type Level } from './play.ts';

const SKILL = [
  { legs: 0.8, poke: 0.6, check: 0.12, range: 6.5, look: 0.5, late: 0.16, direct: 0.2, aim: 0.4, extra: 0.3, fists: 3.5 },
  { legs: 0.92, poke: 1.1, check: 0.32, range: 8.5, look: 1.2, late: 0.09, direct: 0.5, aim: 0.7, extra: 0.7, fists: 5 },
  { legs: 1, poke: 1.9, check: 0.6, range: 9.5, look: 2.2, late: 0.045, direct: 0.8, aim: 0.95, extra: 1.5, fists: 6.5 },
] as const;

/** A computer on skates. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let release = 0;
  let pass: Puck | null = null;
  let plan = 0;
  let corner = 1;
  let weave = 0;
  return (g: Hockey, p: Skater): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (p.brawl) {
      out.main = rng() < k.fists * dt;
      return out;
    }
    if (g.phase !== 'play' || p.state === 'down') return out;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    const go = (x: number, z: number, near = 1.4) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.2) return;
      const v = (Math.min(1, d / near) / d) * k.legs;
      [out.mx, out.mz] = [dx * v, dz * v];
    };
    const front = -p.side;
    const foes = g.skaters.filter((o) => o.side !== p.side && g.able(o));
    const mine = g.has(p);
    const gx = front * g.gate;

    if (mine) {
      if (p.power !== null) {
        // Aims while it waits for the right moment.
        [out.mx, out.mz] = [front * 0.5, corner * 0.8];
        if (plan === 0) out.mainUp = true;
        else if (p.power > release) out.mainUp = true;
        return out;
      }
      weave = weave || (rng() < 0.5 ? -1 : 1);
      const d = Math.hypot(gx - p.x, p.z);
      const ahead = foes.map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z), off: Math.abs(angle(Math.atan2(-p.z * 0.5, gx - p.x), Math.atan2(o.z - p.z, o.x - p.x))) })).filter((f) => f.off < 1.1).sort((a, b) => a.d - b.d)[0];
      const tight = ahead && ahead.d < 2.6;
      // Around whoever is in the way, otherwise to the goal.
      let z = d > 6 ? p.z * 0.6 + weave * 1.4 : p.z * 0.7;
      if (tight) z = p.z + (Math.sign(p.z - ahead.o.z) || weave) * 3;
      go(gx - front * 2.4, z);
      const wide = Math.abs(p.z) / Math.max(0.5, Math.abs(gx - p.x));
      if (p.charge >= 1 && now(k.extra) && (d < 10 || p.char.special === 'pups' || p.char.special === 'list') && p.char.special !== 'zunge') out.extra = true;
      else if (d < k.range + g.size - 2 && wide < 1.3 && now(tight ? 2 : 4.5)) {
        out.main = true;
        plan = 1;
        const keeper = g.keeper(p.who.team ? 0 : 1);
        corner = keeper && rng() < k.aim ? (keeper.z > 0 ? -1 : 1) : rng() < 0.5 ? -1 : 1;
        release = 0.76 + (rng() + rng() - 1) * k.late * 2.6 - (tight ? 0.3 : 0);
      } else if (now((tight ? k.look * 2 : k.look * 0.5) * (d < 6 ? 0.4 : 1))) {
        // Someone who is nearer to the goal, or at least free.
        const mates = g.skaters.filter((o) => o.side === p.side && o !== p && g.able(o));
        const good = mates.map((o) => {
          const m = Math.hypot(o.x - p.x, o.z - p.z);
          const open = Math.min(5, ...foes.map((f) => Math.hypot(f.x - o.x, f.z - o.z)));
          const lane = foes.some((f) => {
            const s = ((f.x - p.x) * (o.x - p.x) + (f.z - p.z) * (o.z - p.z)) / (m * m || 1);
            return s > 0.1 && s < 0.95 && Math.hypot(p.x + (o.x - p.x) * s - f.x, p.z + (o.z - p.z) * s - f.z) < 0.9;
          });
          return { o, m, n: open + (o.x - p.x) * front * 0.35 - (lane ? 4 : 0) - (m < 2.5 ? 4 : 0) };
        }).sort((a, b) => b.n - a.n)[0];
        if (good && good.n > (tight ? 0.5 : 3)) {
          [out.mx, out.mz] = [(good.o.x - p.x) / good.m, (good.o.z - p.z) / good.m];
          out.main = true;
          plan = 0;
        } else if (tight && !p.slyLock) out.second = true;
      }
      return out;
    }
    weave = 0;

    const near = g.near(p);
    const d = Math.hypot(near.x - p.x, near.z - p.z);
    // A pass for me: meet it, and perhaps shoot at once.
    const mail = g.pucks.find((q) => q.to === p && !q.owner);
    if (mail) {
      go(...g.meet(p, mail), 0.8);
      if (pass !== mail) {
        pass = mail;
        plan = rng() < k.direct && Math.abs(gx - p.x) < 9 ? 0.06 + rng() * k.late * 2 : -1;
      }
      const s = g.due(p, mail);
      if (plan > 0 && s !== null && s < plan) {
        out.main = true;
        [out.mx, out.mz] = [front * 0.4, p.z > 0 ? -0.9 : 0.9];
        plan = -1;
      }
      return out;
    }
    pass = null;
    if (p.charge >= 1 && now(k.extra)) {
      const kind = p.char.special;
      const lost = near.owner ? near.owner.side !== p.side : true;
      if ((kind === 'zunge' && lost && d < 6.5) || (kind === 'sturm' && lost && d < 6 && near.owner) || (kind === 'dusche' && d < 5) || (kind === 'tauchen' && lost && d < 6) || (kind === 'rutschen' && lost && d < 5)) {
        out.extra = true;
        [out.mx, out.mz] = [(near.x - p.x) / d, (near.z - p.z) / d];
        return out;
      }
    }
    if (p === g.chaser[p.who.team]) {
      const [x, z] = g.meet(p, near);
      // Behind a goal line there is a goal in the way.
      go(x, z, 0.5);
      const o = near.owner;
      if (o && o.side !== p.side && !o.keeper) {
        const [ox, oz] = [o.x + o.vx * 0.25, o.z + o.vz * 0.25];
        go(ox, oz, 0.5);
        if (d < 1.8 && now(k.poke)) out.main = true;
        else if (!g.rival(p) && Math.hypot(o.x - p.x, o.z - p.z) < 2.6 && now(k.check)) {
          out.second = true;
          [out.mx, out.mz] = [(o.x - p.x) / 2, (o.z - p.z) / 2];
        }
      }
      return out;
    }
    go(...g.post(p));
    // Not much to do here: a word to whoever is near, or an answer.
    if (p.dare ? now(0.8) : now(0.24 / g.size) && g.rival(p)) out.second = true;
    return out;
  };
}
