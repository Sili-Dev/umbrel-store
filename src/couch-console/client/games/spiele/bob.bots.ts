import { clamp, REST, type Input, type Level } from './play.ts';
import { BEAT, bend, HALF, JUMP, type Bobsleigh, type Racer } from './bob.ts';

const SKILL = [
  { beat: 0.55, off: 0.16, lag: 0.34, wobble: 0.5, lean: 0.75, duck: 0.15, push: 0.5, join: 0.3, extra: 0.2, up: 2.5, jump: 0.75 },
  { beat: 0.8, off: 0.1, lag: 0.2, wobble: 0.28, lean: 0.9, duck: 0.5, push: 1.1, join: 0.65, extra: 0.6, up: 4, jump: 0.93 },
  { beat: 0.97, off: 0.05, lag: 0.08, wobble: 0.1, lean: 1, duck: 0.95, push: 2, join: 0.95, extra: 1.6, up: 6, jump: 1 },
] as const;

/** A computer in the crew. It presses the same buttons as people. */
export function brain(rng: () => number, level: Level) {
  const k = SKILL[level];
  let was = 0;
  let beat = 0;
  let next = -1;
  let jump = 0;
  let run = -1;
  let think = 0;
  let to = 0;
  let mood = 0;
  let mx = 0;
  let call = -1;
  return (g: Bobsleigh, p: Racer): Input => {
    const out: Input = { ...REST };
    const dt = Math.max(0, g.time - was);
    was = g.time;
    if (g.phase !== 'play' || p.bob.home) return out;
    const { bob: b } = p;
    /** Happens about `n` times a second. */
    const now = (n: number) => rng() < n * dt;
    if (run !== g.run) {
      run = g.run;
      [beat, next, call] = [0, -1, -1];
      jump = rng() < k.jump ? JUMP + 1 + rng() * 7 : 99;
    }
    if (p.where === 'push') {
      if (b.s >= JUMP) return { ...out, main: b.s > jump };
      const n = Math.floor(g.clock / BEAT) + 1;
      if (n !== beat) {
        beat = n;
        next = rng() < k.beat ? n * BEAT + (rng() - 0.5) * 2 * k.off : -1;
        // Not before this beat is over
        if (next > 0 && next < g.clock) next = g.clock;
      }
      if (next > 0 && g.clock >= next && b.s < JUMP - 0.5) {
        next = -1;
        out.main = true;
      }
      return out;
    }
    if (p.where !== 'in') return { ...out, main: now(k.up) };

    if ((think -= dt) < 0) {
      think = 0.25 + rng() * 0.25;
      mood = (rng() - 0.5) * 2 * k.wobble;
      // Over the next strip, around whatever lies there.
      const f = g.feats.find((o) => o.s > b.s + 3 && o.s < b.s + 32);
      to = 0;
      if (f?.kind === 'strip') to = f.u;
      else if (f?.kind === 'pile') to = b.u > f.u ? f.u + 2.4 : f.u - 2.4;
      else if (f) {
        const all = g.feats.filter((o) => o.kind === 'snowman');
        to = [-3, -1, 1, 3].find((u) => all.every((o) => o.u !== u)) ?? 0;
      }
      to = clamp(to, -HALF + 1.6, HALF - 1.6);
    }
    const want = clamp(g.need(b, to) * k.lean + mood, -1, 1) * (b.dizzy > 0 && rng() > 0.35 ? -1 : 1);
    mx += (want - mx) * (1 - Math.exp(-dt / k.lag));
    out.mx = mx;
    const o = g.beside(b);
    const calm = !o && Math.abs(bend(b.s + b.v * 0.5) * b.v * b.v) < 2;
    if (calm !== p.duck && now(k.duck * 8)) out[calm ? 'second' : 'secondUp'] = true;
    if (p.charge >= 1 && now(k.extra) && (g.order()[0] !== b || p.char.special !== 'list')) out.extra = true;
    if (p.lock) return out;
    if (o && now(k.push)) out.main = true;
    // Someone calls, and the others join in.
    const caller = b.crew.find((m) => m !== p && m.pushT < 0.3);
    if (caller && b.hauruck <= 0 && p.pushT > 0.5) {
      if (call < 0) call = rng() < k.join ? 0.1 + rng() * 0.16 : 9;
      if ((call -= dt) < 0) {
        out.main = true;
        call = -1;
      }
    } else call = -1;
    // One of the computers does the calling, if nobody else does.
    if (!caller && calm && b.hauruck <= 0 && now(k.push * 0.25)) out.main = true;
    return out;
  };
}
