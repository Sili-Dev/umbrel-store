import { NET, sideOf, TAKE, type Input, type Level, type Player, type Volley } from './volley.ts';

/** How well the three levels play: friendly, sporty, merciless. */
const SKILL = [
  { late: 0.2, miss: 0.13, smash: 0.35, block: 0.2, legs: 0.8, aim: 0.35 },
  { late: 0.13, miss: 0.06, smash: 0.65, block: 0.45, legs: 0.92, aim: 0.65 },
  { late: 0.065, miss: 0.025, smash: 0.9, block: 0.75, legs: 1, aim: 0.95 },
] as const;

/** A computer player. Sees what people see and presses the same buttons. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let flight = -1;
  let plan = { smash: false, miss: false, late: 0, block: false, goal: [0, 0] as [number, number], extra: false };
  let pressed = false;
  let wait = 0;
  const bell = () => (rng() + rng() + rng() - 1.5) / 0.75;

  return (g: Volley, p: Player): Input => {
    const out: Input = { mx: 0, mz: 0, ball: false, up: false, jump: false, extra: false, help: false };
    const b = g.ball;
    if (g.phase === 'serve' && p === g.server) {
      if (g.power === null) {
        wait = 0.62 + rng() * 0.35 * (3 - level);
        out.ball = g.t > 1.1;
      } else if (g.power > wait) out.up = true;
      out.mz = (rng() - 0.5) * 1.6;
      return out;
    }
    if (b.flight !== flight) {
      flight = b.flight;
      pressed = false;
      // Where nobody stands on the other side.
      const others = g.players.filter((o) => o.side !== p.side);
      const goal = rng() < k.aim ? ([-0.8, 0, 0.8] as const).flatMap((x) => ([-0.85, 0, 0.85] as const).map((z) => [x, z] as [number, number]))
        .map((s) => ({ s, d: Math.min(...others.map((o) => Math.hypot(-p.side * g.long * (0.58 - s[0] * p.side * 0.33) - o.x, s[1] * g.wide * 0.86 - o.z))) }))
        .sort((m, n) => n.d - m.d)[Math.floor(rng() * 2)]!.s : ([rng() - 0.5, rng() - 0.5] as [number, number]);
      plan = { smash: rng() < k.smash, miss: rng() < k.miss, late: bell() * k.late, block: rng() < k.block, goal, extra: rng() < 0.6 };
    }
    const go = (x: number, z: number) => {
      const [dx, dz] = [x - p.x, z - p.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.1) return;
      const v = (Math.min(1, d / 0.6) / d) * k.legs;
      [out.mx, out.mz] = [dx * v, dz * v];
    };
    const [hx, hz] = g.home(p);
    const s = g.phase === 'rally' ? g.ring() : null;
    if (p.charge >= 1 && plan.extra && ['ram', 'fake', 'stink'].includes({ sturm: 'ram', list: 'fake', pups: 'stink' }[p.char.special as string] ?? '')) out.extra = true;

    if (s && p === g.turn) {
      const real = g.spot()!;
      // Nobody runs after a ball that goes out, if they notice.
      const outside = Math.abs(real.x) > g.long + 0.5 || Math.abs(real.z) > g.wide + 0.5;
      const leave = outside && b.last?.side !== p.side && rng() < 0.9 && level > 0;
      const high = plan.smash && g.touches === 2 && Math.abs(s.x) < 4 && Math.sign(b.x) === p.side;
      const d = Math.hypot(real.x - p.x, real.z - p.z);
      if (p.charge >= 1 && plan.extra) {
        const lost = d > 1.2 + g.speed(p) * real.t;
        const kind = p.char.special;
        if (lost && real.t < 0.8 && ['zunge', 'tauchen', 'rutschen'].includes(kind)) out.extra = true;
        if (kind === 'dusche' && g.touches > 0 && real.t < 0.6) out.extra = true;
      }
      if (high || !p.ground) {
        const top = g.spot(NET + 1.05);
        if (p.ground) {
          go(top?.x ?? s.x, top?.z ?? s.z);
          if (top && top.t < 0.36 + plan.late * 0.6 && Math.hypot(top.x - p.x, top.z - p.z) < 1.2) {
            if (p.char.special === 'flatter' && p.charge >= 1) out.extra = true;
            else out.jump = true;
          }
          // Too late for a jump: play it from the ground.
          if (!top) plan.smash = false;
        } else {
          go(b.x, b.z);
          if (!pressed && Math.abs(p.vy) < 2 + Math.abs(plan.late) * 14) {
            out.ball = pressed = true;
          }
        }
      } else if (!leave) {
        go(s.x, s.z);
        if (!pressed && !plan.miss && (d > 1.9 && real.t < 0.34 ? true : real.t < Math.max(0.035, 0.05 + plan.late))) out.ball = pressed = true;
      }
      // At the moment of the hit the stick aims.
      if (p.want || out.ball) [out.mx, out.mz] = plan.goal;
      return out;
    }

    // Someone over there is about to smash: up, both arms.
    const foe = g.phase === 'rally' && Math.sign(b.x) !== p.side ? g.turn : null;
    const front = g.size === 2 ? g.team(p.who.team).reduce((m, n) => (Math.abs(m.z - b.z) < Math.abs(n.z - b.z) ? m : n)) === p : p.slot < (g.size === 3 ? 1 : 2);
    if (foe && front && plan.block && g.touches === 2 && Math.abs(b.x) < 3.5) {
      go(sideOf(p.who.team) * 0.75, b.z);
      if (!foe.ground && foe.vy < 5.5 && p.ground && Math.abs(p.z - b.z) < 1.1 && b.y > TAKE) out.jump = true;
      return out;
    }
    go(hx, hz);
    return out;
  };
}
