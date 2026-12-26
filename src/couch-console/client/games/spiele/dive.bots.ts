import { BEAT, JUMP, type Diver, type Diving } from './dive.ts';
import { clamp, REST, type Input, type Level } from './play.ts';

const SKILL = [
  { start: 0.26, steady: 0.5, shove: 0.16, wait: 0.1, off: 0.75, twist: 0.12, extra: 0.4, lazy: 0.35 },
  { start: 0.15, steady: 0.8, shove: 0.35, wait: 0.5, off: 0.4, twist: 0.4, extra: 0.8, lazy: 0.12 },
  { start: 0.07, steady: 1, shove: 0.7, wait: 0.9, off: 0.2, twist: 0.75, extra: 1.5, lazy: 0 },
] as const;
/** Seconds for a whole turn. */
const WHOLE = 0.73;

/** A computer on the board. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let round = -1;
  let at = 0;
  let back = false;
  let greedy = false;
  let lazy = false;
  let off = 0;
  let twists = 0;
  let pest = 0;
  return (g: Diving, p: Diver): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    const now = (n: number) => rng() < n * dt;
    if (g.round !== round) {
      // A new plan for every jump.
      round = g.round;
      at = JUMP + (rng() + rng() - 1) * k.start * 1.6;
      back = rng() < 0.4;
      greedy = rng() < k.wait;
      lazy = rng() < k.lazy;
      off = (rng() - 0.5) * k.off;
      twists = rng() < k.twist ? (rng() < 0.35 ? 2 : 1) : 0;
      pest = 0.5 + rng() * (3 - level);
    }
    if (g.phase !== 'board' && g.phase !== 'fly') return out;
    if (p.place === 'board') {
      if (Math.abs(p.tilt) > 0.15) out.mx = clamp(-p.tilt * 2.5, -1, 1) * k.steady;
      if (p.pest && (pest -= dt) < 0) out.second = true;
      const foe = g.near(p);
      if (!p.pest && foe && !p.lock && g.t > 1 && now(k.shove * (Math.abs(foe.tilt) > 0.3 ? 2 : 1))) {
        out.second = true;
        out.mx = Math.sign(foe.lane - p.lane);
      }
      if (g.useful(p) && g.t > 1.5 && now(k.extra * 0.5)) out.extra = true;
      if (g.t >= at && g.t > JUMP - BEAT / 2) {
        out.main = true;
        if (back) out.mz = 1;
      }
      return out;
    }
    if (p.place !== 'air') return out;
    if (Math.abs(p.tilt) > 0.08) out.mx = clamp(-p.tilt * 2.5, -1, 1) * k.steady;
    const left = g.left(p);
    if (g.useful(p) && left > 0.5 && now(k.extra * 2.5)) out.extra = true;
    if (twists && !p.twist && !p.wanted && left > 0.75) {
      twists--;
      out.second = true;
    }
    if (p.small) {
      const more = left - WHOLE > 0.45;
      // Head first, that is after an odd number of half turns.
      const calm = p.turn + Math.max(0, p.spin - 1.3) / 9 + 1.3 * left + off;
      const good = Math.round(calm / Math.PI) % 2 === 1 && Math.abs(calm - Math.round(calm / Math.PI) * Math.PI) < 0.13;
      if (lazy || (good && (!greedy || !more)) || left < 0.12 + rng() * 0.05) out.mainUp = true;
    }
    return out;
  };
}
