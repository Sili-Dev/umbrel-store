import { clamp, REST, type Input, type Level } from './play.ts';
import { edge, LONG, MEET, ramp, ridge, steep, trail, TRAILS } from './mountain.ts';
import { type Race, type Rider, STUNT } from './race.ts';

const SKILL = [
  { tuck: 0.1, see: 9, pedal: 0.25, line: [0.65, 0.95], wild: 0.05, hop: 0.35, stunt: 0.3, extra: 0.25, wobble: 1.6 },
  { tuck: 0.55, see: 13, pedal: 0.6, line: [0.35, 0.75], wild: 0.15, hop: 0.65, stunt: 0.6, extra: 0.6, wobble: 0.8 },
  { tuck: 0.95, see: 17, pedal: 0.95, line: [0.15, 0.45], wild: 0.2, hop: 0.9, stunt: 0.9, extra: 1.4, wobble: 0.3 },
] as const;

/** A computer on the mountain. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  /** Where to go: across, which trail, and since which fork. */
  let lane: number | null = null;
  let line = 1;
  let part = -1;
  let wild = false;
  let think = 0;
  let rest = 0;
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
      // At every fork it takes another one, or none at all.
      const now = MEET.findLastIndex((m) => p.s > m - 25);
      if (now !== part) {
        part = now;
        const r = rng();
        line = r < k.line[0] ? 0 : r < k.line[1] ? 1 : 2;
        wild = rng() < k.wild;
      }
      const home = wild ? (trail(line, s) + trail(1, s)) / 2 : trail(line, s);
      const { half } = TRAILS[line]!;
      for (let l = -7; l <= 7; l += 1.25) {
        const x = p.x + l + (home - p.x) * 0.5;
        let w = -Math.abs(x - p.x) * 0.16 - Math.max(0, Math.abs(x - home) - half * 0.5) * (wild ? 0.25 : 0.7) - Math.max(0, Math.abs(x - ridge(s)) - edge(s) + 1.5) * 2 + rng() * k.wobble;
        for (const f of g.feats) {
          if (f.s > p.s + k.see + 6) break;
          if (f.s < p.s + 1) continue;
          // Where one is going to be at that point.
          const at = f.x - (p.x + (x - p.x) * clamp((f.s - p.s) / k.see, 0, 1));
          if ((f.kind === 'rock' || f.kind === 'tree') && Math.abs(at) < f.w + 0.8) w -= 4.5;
          if (f.kind === 'bush' && Math.abs(at) < f.w + 0.5) w -= 1;
          if (f.kind === 'gate' && Math.abs(at) < 1.1) w += 2;
          if (f.kind === 'ramp' && Math.abs(at) < f.w - 0.4) w += 1.4;
          if (f.kind === 'slick' && Math.abs(at) < f.w + 0.3) w -= 0.9;
        }
        for (const c of g.cows) if (c.s > p.s && c.s < p.s + k.see + 6 && Math.abs(c.x + c.v - x) < 2) w -= 3;
        if (g.boulder && g.boulder.s < p.s + 3 && Math.abs(g.boulder.x - x) < 2.6) w -= 3;
        for (const c of g.clouds) if (c.by !== p && c.s > p.s && c.s < p.s + 14 && Math.abs(c.x - x) < 2.6) w -= 1.5;
        if (w > best) [best, lane] = [w, x];
      }
    }
    out.mx = clamp(((lane ?? p.x) - p.x) * 0.42 - p.vx * 0.04, -1, 1) * (p.dizzy > 0 && rng() > 0.3 ? -1 : 1);
    if (tuck && steep(p.s) > 0.4 && Math.abs(out.mx) < 0.7) out.mz = -1;
    if (p.trick) return out;

    if (!p.ground) {
      // Only what can be finished before the ground is there.
      const u = p.stunt;
      const left = (p.vy + Math.sqrt(Math.max(0, p.vy ** 2 + 34 * p.up))) / 17;
      if (u && (!u.t || u.t >= STUNT) && left > STUNT * (level ? 1 : 0.85) && now(k.stunt * 12)) out.main = true;
      return out;
    }
    if (p.ramp) {
      if (feat !== p.ramp) {
        feat = p.ramp;
        leap = rng() < k.stunt;
      }
      if (leap && p.s - p.ramp.s > ramp(p.ramp).long * 0.5) out.second = true;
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
    // Pedal where it is flat, and stop before the breath is gone.
    rest -= dt;
    const even = steep(p.s) < 0.45 || p.s > LONG - 60;
    if (p.held) {
      if (p.breath < 0.12 * k.pedal || !even) {
        out.mainUp = true;
        rest = 1 + (1 - k.pedal) * 3;
      }
    } else if (even && rest < 0 && p.breath > 0.45 && now(k.pedal * 6)) out.main = true;
    return out;
  };
}
