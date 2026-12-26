import { COURSE, FLIP, HALF, LOAD, SPIN, type Freestyle, type Skier } from './freestyle.ts';
import { clamp, REST, type Input, type Level } from './play.ts';

const SKILL = [
  { hard: 0.2, late: 0.3, flip: 0.45, spin: 0.35, grab: 0.25, steady: 0.55, miss: 0.35, hop: 0.6, turn: 0.15, duck: 0.15, throws: 0.25, aim: 1.4 },
  { hard: 0.5, late: 0.15, flip: 0.75, spin: 0.6, grab: 0.5, steady: 0.85, miss: 0.13, hop: 0.86, turn: 0.45, duck: 0.4, throws: 0.4, aim: 0.8 },
  { hard: 0.8, late: 0.06, flip: 0.95, spin: 0.85, grab: 0.8, steady: 1, miss: 0.04, hop: 0.97, turn: 0.8, duck: 0.75, throws: 0.6, aim: 0.3 },
] as const;

/** A computer on skis, or in the lift. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let row = -1;
  let lane = 0;
  let leap = true;
  let edge = 0;
  let held = false;
  let grabbed = false;
  /** What to do in the air: whether to turn over, how far around, and to which side. */
  let plan = { flips: 0, half: 0, side: 1, grab: false, back: false, sloppy: false };
  let flying = false;
  let ball: unknown = null;
  return (g: Freestyle, p: Skier): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    const now = (n: number) => rng() < n * dt;
    if (p !== g.rider) {
      if (g.phase === 'vote' && p.mark === null && g.t > 0.8 && now(1.2)) out.mark = clamp(Math.round(g.now.points / 13 + 1 + (rng() - 0.5) * 3), 1, 10);
      if (g.phase === 'play' && g.t > 2 && p.balls && !p.lock && now(k.throws * (g.rider.on ? 1.6 : 0.7))) {
        out.main = true;
        out.mx = (rng() - 0.5) * k.aim;
      }
      held = grabbed = false;
      return out;
    }
    if (g.phase !== 'play' || p.state === 'down') {
      held = grabbed = flying = false;
      return out;
    }
    const press = () => {
      out.main = true;
      held = true;
    };
    const free = () => {
      out.mainUp = true;
      held = false;
    };
    if (g.useful(p) && now(p.on || !p.ground ? 2.5 : 0.25)) out.extra = true;
    if (p.on) {
      flying = false;
      if (Math.abs(p.tilt) > 0.12) out.mx = clamp(-p.tilt * 2.6, -1, 1) * k.steady;
      if (!p.lock && Math.abs(p.tilt) < 0.4 && p.on.s + p.on.long - p.s > 4 && now(k.turn * 2.6)) out.second = true;
      return out;
    }
    if (!p.ground) {
      const left = g.left(p);
      if (!flying) {
        flying = true;
        const time = left - 0.35;
        const flips = rng() < k.flip ? (time > 14 / FLIP && rng() < k.hard ? 2 : time > 6.9 / FLIP ? 1 : 0) : 0;
        const half = rng() < k.spin ? 1 + Math.floor(rng() * clamp((time * SPIN) / Math.PI - 0.4, 0, 3)) : 0;
        plan = { flips, half: time * SPIN > Math.PI * 1.1 ? half : 0, side: rng() < 0.5 ? -1 : 1, grab: rng() < k.grab && time > 0.6, back: rng() < 0.4, sloppy: rng() < k.miss };
      }
      const over = plan.flips * 2 * Math.PI;
      if (!held && over && p.flip < 0.2) {
        press();
        if (plan.back) out.mz = 1;
      } else if (held && (p.flip + p.whirl / 9 > over - 0.25 + (plan.sloppy ? 1.6 : 0) || !over)) free();
      if (Math.abs(p.yaw - p.from) + Math.abs(p.spin) * 0.16 < plan.half * Math.PI - 0.1) out.mx = plan.side;
      if (plan.grab && !grabbed && left > 0.7 && p.air > 0.25) out.second = grabbed = true;
      if (grabbed && left < (plan.sloppy ? 0.02 : 0.25)) {
        out.secondUp = true;
        grabbed = false;
      }
      return out;
    }
    flying = false;
    // Hold the button only as long as the ground is there.
    const next = g.ahead(p);
    if (next && next.s !== row) {
      row = next.s;
      const all = COURSE.filter((f) => f.s === row).sort((a, b) => a.worth - b.worth);
      lane = (rng() < k.hard ? all.at(-1)! : all[Math.floor(rng() * all.length)]!).x;
      leap = rng() < k.hop;
      edge = 0.05 + rng() * k.late;
    }
    const ramp = COURSE.find((f) => f.kind === 'kicker' && p.s >= f.s && p.s < f.s + f.long && Math.abs(p.x - f.x) < f.w + 0.2);
    if (ramp) {
      if (!held) press();
      else if (ramp.s + ramp.long - p.s < p.v * edge) free();
      return out;
    }
    if (!next) {
      if (held) free();
      return out;
    }
    out.mx = clamp((clamp(lane, -HALF, HALF) - p.x) * 0.7 - p.vx * 0.08, -1, 1);
    const way = (next.s - p.s) / p.v;
    if (next.kind === 'kicker') {
      if (!held && way < LOAD + 0.3) press();
    } else if (leap) {
      if (!held && way < 0.85 && way > 0.3) press();
      else if (held && way < 0.27) free();
    } else if (held) free();
    const b = g.balls.find((b) => b.t > 0.35);
    if (b && b !== ball) {
      ball = b;
      if (rng() < k.duck) {
        out.second = true;
        grabbed = true;
      }
    } else if (!b && grabbed) {
      out.secondUp = true;
      grabbed = false;
    }
    return out;
  };
}
