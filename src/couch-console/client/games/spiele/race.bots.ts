import { clamp, REST, type Input, type Level } from './play.ts';
import { HALF, LONG, middle, type Race, type Rider, RAMP, STUNT } from './race.ts';

const SKILL = [
  { tuck: 0.1, see: 9, push: 0.5, hard: 0.2, hop: 0.35, stunt: 0.3, extra: 0.25, wobble: 1.6 },
  { tuck: 0.55, see: 13, push: 1.1, hard: 0.4, hop: 0.65, stunt: 0.6, extra: 0.6, wobble: 0.8 },
  { tuck: 0.95, see: 17, push: 2.2, hard: 0.6, hop: 0.9, stunt: 0.9, extra: 1.4, wobble: 0.3 },
] as const;

/** A computer on the mountain. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let lane = 0;
  let think = 0;
  let goal = -1;
  let tuck = false;
  let feat: unknown = null;
  let leap = false;
  return (g: Race, p: Rider): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (g.phase !== 'play' || p.home || p.state === 'down') return out;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    if ((think -= dt) < 0) {
      think = 0.22 + rng() * 0.2;
      tuck = rng() < k.tuck;
      let best = -99;
      const s = p.s + k.see;
      for (let l = -5; l <= 5; l += 1.25) {
        const x = middle(s) + l;
        let w = -Math.abs(x - p.x) * 0.22 - Math.max(0, Math.abs(l) - HALF + 1.6) * 2 + rng() * k.wobble;
        for (const f of g.feats) {
          if (f.s < p.s + 1 || f.s > p.s + k.see + 6) continue;
          const at = f.x - middle(f.s) - l;
          if (f.kind === 'rock' && Math.abs(at) < f.w + 0.9) w -= 4;
          if (f.kind === 'gate' && Math.abs(at) < 1.2) w += 2;
          if (f.kind === 'ramp' && Math.abs(at) < f.w - 0.4) w += 1.4;
          if (f.kind === 'slick' && Math.abs(at) < f.w + 0.3) w -= 0.9;
        }
        for (const c of g.cows) if (c.s > p.s && c.s < p.s + k.see + 6 && Math.abs(c.x + c.v - middle(c.s) - l) < 2) w -= 3;
        if (g.boulder && g.boulder.s < p.s + 3 && Math.abs(g.boulder.x - x) < 2.6) w -= 3;
        for (const c of g.clouds) if (c.by !== p && c.s > p.s && c.s < p.s + 14 && Math.abs(c.x - x) < 2.6) w -= 1.5;
        if (w > best) [best, lane] = [w, l];
      }
    }
    const want = middle(p.s + 5) + lane;
    out.mx = clamp((want - p.x) * 0.55 - p.vx * 0.05, -1, 1) * (p.dizzy > 0 && rng() > 0.3 ? -1 : 1);
    if (tuck && p.power === null && Math.abs(out.mx) < 0.7) out.mz = -1;
    if (p.trick) return out;

    if (!p.ground) {
      // Only what can be finished before the ground is there.
      const u = p.stunt;
      const left = (p.vy + Math.sqrt(Math.max(0, p.vy ** 2 + 34 * p.y))) / 17;
      if (u && (!u.t || u.t >= STUNT) && left > STUNT * (level ? 1 : 0.85) && now(k.stunt * 12)) out.main = true;
      return out;
    }
    if (p.ramp) {
      if (feat !== p.ramp) {
        feat = p.ramp;
        leap = rng() < k.stunt;
      }
      if (leap && p.s - p.ramp.s > RAMP.long * 0.5) out.second = true;
      return out;
    }
    // Straight before a rock: over it, or not.
    const rock = g.feats.find((f) => f.kind === 'rock' && f.s > p.s && f.s - p.s < p.v * 0.24 && Math.abs(f.x - p.x - p.vx * 0.2) < f.w + 0.5) ?? g.cows.find((c) => c.s > p.s && c.s - p.s < p.v * 0.3 && Math.abs(c.x - p.x) < 1.5);
    if (rock && rock !== feat) {
      feat = rock;
      if (rng() < k.hop) {
        out.second = true;
        return out;
      }
    }
    if (p.charge >= 1 && p.s < LONG - 15 && now(k.extra)) {
      const place = g.place(p);
      const kind = p.char.special;
      if (place > 1 || kind === 'pups') out.extra = true;
    }
    const foe = g.near(p, 0, 2.4);
    if (p.power !== null) {
      if ((foe && g.load(p) > goal) || p.power > 1.8 || goal < 0) out.mainUp = true;
      if (foe) out.mx = clamp((foe.x - p.x) * 0.5, -1, 1);
      return out;
    }
    if (foe && !p.lock && now(k.push * 1.6)) {
      out.main = true;
      out.mx = Math.sign(foe.x - p.x);
      goal = rng() < k.hard ? 0.5 + rng() * 0.4 : -1;
    }
    return out;
  };
}
