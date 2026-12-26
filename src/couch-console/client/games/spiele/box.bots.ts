import { type Boxer, type Boxing, FULL, PARRY, COUNT } from './box.ts';
import { REST, type Input, type Level } from './play.ts';

/** Friendly, sporty, merciless. `see`: seconds until it notices a punch. */
const SKILL = [
  { see: 0.3, parry: 0.04, guard: 0.35, dodge: 0.1, pause: 0.85, extra: 0.3, up: 0.5, load: 0.12, wise: 0.1 },
  { see: 0.2, parry: 0.11, guard: 0.5, dodge: 0.16, pause: 0.5, extra: 0.6, up: 0.75, load: 0.22, wise: 0.45 },
  { see: 0.12, parry: 0.24, guard: 0.6, dodge: 0.25, pause: 0.3, extra: 0.95, up: 0.95, load: 0.3, wise: 0.85 },
] as const;

/** A computer that boxes. `rise`: gets stronger from bout to bout, for one person alone. */
export function brain(rng: () => number, level: Level, rise = false) {
  let wait = 0.6;
  let combo = 0;
  let seen: object | null = null;
  let plan: { what: 'parry' | 'guard' | 'dodge' | 'none'; at: number } | null = null;
  let hold = 0;
  let side = 1;
  let turn = 0;
  let was = 0;
  let beat = 0;
  let flick = false;
  let goal = 0;
  let last = '';
  return (g: Boxing, p: Boxer): Input => {
    const out: Input = { ...REST };
    const f = p.foe;
    if (!f || g.phase !== 'box') return out;
    const k = SKILL[rise ? Math.max(0, Math.min(2, level - 1 + g.round)) as Level : level];
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (p.state === 'down') {
      const n = Math.floor(p.beat / COUNT);
      if (n > beat || n === 0) {
        if (n > 0 && rng() < k.up) out.main = true;
        beat = n;
      }
      return out;
    }
    beat = 0;
    const [dx, dz] = [f.x - p.x, f.z - p.z];
    const d = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / d, dz / d];
    const go = (a: number, s: number) => {
      const w = p.confused > 0 && Math.sin(g.time * 3) > -0.6 ? -1 : 1;
      [out.mx, out.mz] = [(ux * a - uz * s) * w, (uz * a + ux * s) * w];
    };
    if ((turn -= dt) < 0) {
      side = rng() < 0.5 ? -1 : 1;
      turn = 0.8 + rng() * 1.6;
    }
    if (flick) {
      flick = false;
      go(-0.3, side);
      return out;
    }
    // A punch is on its way: what to do about it?
    const punch = f.punch && !f.punch.hit && !f.punch.held ? f.punch : null;
    if (punch && punch !== seen) {
      seen = punch;
      const left = punch.wind - punch.t;
      const r = rng();
      const quick = left > k.see * (0.7 + rng() * 0.6);
      plan = d > 2.3 ? null : quick && r < k.parry ? { what: 'parry', at: g.time + left - PARRY * (0.3 + rng() * 0.6) } : quick && r < k.parry + k.dodge ? { what: 'dodge', at: g.time + left - 0.12 } : r < k.parry + k.dodge + k.guard * (p.shield > 0.4 ? 1 : 0.4) && left > PARRY + 0.04 ? { what: 'guard', at: g.time + Math.min(k.see * 0.5, left - PARRY - 0.03) } : null;
      // No guard holds a full one.
      if (plan?.what === 'guard' && g.load(f) >= FULL && rng() < k.wise) plan = { what: 'dodge', at: g.time + left - 0.12 };
    }
    if (plan && g.time >= plan.at) {
      if (plan.what === 'dodge') {
        // The flick: one step at rest, then all the way.
        flick = true;
      } else {
        if (!p.guard) out.second = true;
        hold = g.time + (plan.what === 'parry' ? 0.28 : 0.6 + rng() * 0.5);
      }
      plan = null;
      return out;
    }
    if (p.guard) {
      go(-0.2, side * 0.3);
      if (g.time > hold) out.secondUp = true;
      return out;
    }
    if (p.punch?.held) {
      // Pulled back: closer, and then let go.
      const now = p.punch.load > goal && (d < 1.85 || p.punch.load > goal + 0.7);
      if (now) out.mainUp = true;
      go(now ? (last === 'hook' ? 0 : 1) : d > 1.7 ? 0.9 : 0, now ? (last === 'hook' ? side : 0) : side * 0.4);
      return out;
    }
    if (p.stun > 0 || p.punch || p.trick) return out;
    // Up with the gloves for a while, just in case.
    if (d < 2 && p.shield > 0.6 && p.counter <= 0 && rng() < k.guard * dt * 0.7) {
      out.second = true;
      hold = g.time + 0.5 + rng() * 0.6;
      return out;
    }
    if (f.state === 'down') {
      go(d < 2.5 ? -0.6 : 0, 0.2 * side);
      return out;
    }
    if (p.charge >= 1 && d < 3.4 && rng() < k.extra * dt * 3) {
      out.extra = true;
      return out;
    }
    const open = p.counter > 0 || f.stun > 0.2;
    if (open) wait = Math.min(wait, 0.05);
    // The other one pulls back: quickly into it.
    if (f.punch?.held && f.punch.load > k.see && d < 1.9 && rng() < k.wise * dt * 9) wait = -1;
    wait -= dt;
    const tired = p.winded || (p.breath < 0.3 && !open);
    go(tired ? (d < 2.4 ? -0.7 : 0) : d > 1.75 ? 0.9 : d < 1.35 ? -0.4 : 0.05, side * 0.45);
    // From further away there is time to pull back.
    if (d > 2 && d < 3.2 && f.state === 'free' && p.breath > 0.6 && rng() < k.load * dt * 4) {
      last = rng() < 0.5 ? 'hook' : 'upper';
      goal = 0.85 + rng() * 0.25;
      out.main = true;
      return out;
    }
    if (wait < 0 && !tired && d < 1.85) {
      const r = rng();
      const upper = f.guard ? r < 0.6 : r < 0.18 || (open && f.stun > 0.35);
      let kind = f.punch?.held ? (r < k.wise ? 'hook' : 'jab') : upper ? 'upper' : r < 0.55 ? 'hook' : 'jab';
      // Not the same again.
      if (kind === last && !f.punch?.held && rng() < 0.35 + k.wise * 0.6) kind = kind === 'jab' ? 'hook' : 'jab';
      last = kind;
      if (kind === 'upper') go(1, 0);
      else if (kind === 'hook') go(0, side);
      else [out.mx, out.mz] = [0, 0];
      out.main = true;
      const pull = !f.punch?.held && p.breath > 0.5 && rng() < (f.guard || f.stun > 0.45 ? k.load * 2 : k.load);
      goal = pull ? 0.5 + rng() * 0.5 : 0;
      if (!pull) out.mainUp = true;
      wait = combo > 0 ? 0.05 : k.pause * (0.5 + rng());
      combo = combo > 0 ? combo - 1 : rng() < 0.45 ? 1 + Math.floor(rng() * 2) : 0;
    }
    return out;
  };
}
