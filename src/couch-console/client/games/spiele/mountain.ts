import { clamp } from './play.ts';

// The open mountain: how the ground lies, where the trails are, and what stands around.
// `s` is how far down one is, `x` is across. Heights are above the slope, which itself is tilted.

export const LONG = 1100;
/** How far one can ride to each side. */
export const SIDE = 21;
/** From the summit past the meadows and through the woods into the village: where each part begins. */
export const [MEADOW, WOODS, VILLAGE] = [210, 500, 930];
/** Between two of these the trails go apart, and here they meet. */
export const MEET = [40, 365, 700, 1010];
/** Easy and winding, in between, and straight down over everything. */
export const TRAILS = [
  { name: 'Blau', hex: '#4f97ff', half: 2.9, pace: 1 },
  { name: 'Rot', hex: '#ff5a47', half: 2.2, pace: 1.03 },
  { name: 'Schwarz', hex: '#22303a', half: 1.7, pace: 1.09 },
] as const;
/** Riding over grass and roots is slower, but a short cut may be worth it. */
export const ROUGH = 0.86;

export const between = (s: number, a: number, b: number) => clamp((s - a) / (b - a), 0, 1);
const soft = (k: number) => k * k * (3 - 2 * k);

/** The line that everything follows. */
export const ridge = (s: number) => between(s, 25, 90) * (1 - between(s, LONG - 80, LONG - 10)) * (7 * Math.sin(s / 75) + 2 * Math.sin(s / 31));
/** How far apart the trails are, 0 to 1, and which side is the easy one. */
export function fork(s: number) {
  const i = MEET.findIndex((m, k) => s >= m && s < (MEET[k + 1] ?? 0));
  if (i < 0) return { wide: 0, flip: 1 };
  const u = (s - MEET[i]!) / (MEET[i + 1]! - MEET[i]!);
  return { wide: soft(clamp(Math.min(u, 1 - u) / 0.27, 0, 1)), flip: i % 2 ? -1 : 1 };
}
/** Where the middle of a trail is. */
export function trail(i: number, s: number) {
  const { wide, flip } = fork(s);
  const off = i === 0 ? -11.5 * flip + 3.2 * Math.sin(s / 21) : i === 1 ? 3.6 * Math.sin(s / 27 + 1) : 12 * flip + 1.2 * Math.sin(s / 33);
  return ridge(s) + wide * off;
}
/** The trail one is on, or null. The harder one wins where they meet. */
export function on(x: number, s: number) {
  // Around the summit and in the village everything is trodden down.
  if (s < 30 || s > LONG - 45) return 0;
  for (const i of [2, 1, 0]) if (Math.abs(x - trail(i, s)) < TRAILS[i]!.half + 0.25) return i;
  return null;
}
export const nearest = (x: number, s: number) => [0, 1, 2].sort((a, b) => Math.abs(x - trail(a, s)) - Math.abs(x - trail(b, s)))[0]!;
/** From the ridge to where the mountain is too wild to ride. */
export const edge = (s: number) => 8 + (SIDE - 8) * soft(between(s, 15, 80)) * (1 - soft(between(s, LONG - 85, LONG - 25)));
/** How steep it is there, 0 to 1. The summit and the village are flat. */
export const steep = (s: number) => between(s, 0, 60) * between(LONG - 30 - s, 0, 110) * (0.55 + 0.45 * Math.sin(s / 48 + 0.6));
/** Humps and hollows. */
export function ground(x: number, s: number) {
  const k = between(s, 30, 95) * between(LONG - 55 - s, 0, 80);
  return k ? k * (1.25 * Math.sin(s / 16 + x / 10) + 0.7 * Math.sin(s / 9.5 - x / 7 + 2) + 1.3 * Math.sin(x / 8.5 + s / 60)) : 0;
}

/** rock: jump or go around. tree: go around. bush: slower. ramp: up. gate: faster. slick: mud. */
export interface Feat {
  kind: 'rock' | 'tree' | 'bush' | 'ramp' | 'gate' | 'slick';
  s: number;
  x: number;
  w: number;
  /** Only ramps on the black trail. */
  big?: boolean;
}
export const ramp = (f: Feat) => (f.big ? { long: 4.4, high: 1.7, up: 8.4 } : { long: 3, high: 1.05, up: 6.6 });

export function course(rng: () => number): Feat[] {
  const out: Feat[] = [];
  const kinds = [
    { gate: 0.5, ramp: 0.2, slick: 0.2, step: 19 },
    { gate: 0.32, ramp: 0.34, slick: 0.14, step: 16 },
    { gate: 0.3, ramp: 0.38, slick: 0, step: 14 },
  ];
  kinds.forEach((k, i) => {
    let last = '';
    for (let s = 52 + i * 5; s < LONG - 60; s += k.step + rng() * 7) {
      // Where they meet, one of them is enough.
      if (i !== 1 && fork(s).wide < 0.5) continue;
      const r = rng();
      let kind: Feat['kind'] = r < k.gate ? 'gate' : r < k.gate + k.ramp ? 'ramp' : r < k.gate + k.ramp + k.slick ? 'slick' : 'rock';
      if (kind === last) kind = kind === 'rock' ? 'gate' : 'rock';
      last = kind;
      const half = TRAILS[i]!.half;
      const x = trail(i, s) + (rng() - 0.5) * half * (kind === 'rock' ? 1.7 : 0.6);
      if (kind === 'ramp') out.push({ kind, s, x, w: Math.min(half, 1.9), big: i === 2 });
      else out.push({ kind, s, x, w: kind === 'rock' ? 0.55 + rng() * 0.25 : kind === 'gate' ? 1.4 : 1.4 });
    }
  });
  // Off the trails, one per field at most, so there is always a way through.
  for (let s = 62; s < LONG - 70; s += 6.5) for (let o = -SIDE; o < SIDE; o += 6) {
    const x = ridge(s) + o + rng() * 4.5;
    const at = s + rng() * 5;
    if ([0, 1, 2].some((i) => Math.abs(x - trail(i, at)) < TRAILS[i]!.half + 1.5)) continue;
    const r = rng();
    const woods = s > WOODS && s < VILLAGE;
    const [tree, rock, bush] = woods ? [0.5, 0.56, 0.72] : s < MEADOW ? [0, 0.34, 0.36] : s < WOODS ? [0.09, 0.17, 0.32] : [0.12, 0.15, 0.3];
    if (r < tree) out.push({ kind: 'tree', s: at, x, w: 0.45 });
    else if (r < rock) out.push({ kind: 'rock', s: at, x, w: 0.6 + rng() * 0.5 });
    else if (r < bush) out.push({ kind: 'bush', s: at, x, w: 0.8 });
  }
  return out.sort((a, b) => a.s - b.s);
}
