import { D, inside, W, type House } from './city.ts';
import type { Battle, Fighter } from './sim.ts';

// How computers find their way around houses and water, wherever a place has them.

interface Spot { x: number; z: number }
interface Box extends Spot { hx: number; hz: number }

/** Whether the straight line from a to c touches the box, made larger by `more`. */
export function crosses(h: Box, a: Spot, c: Spot, more = -0.1) {
  let [from, to] = [0, 1];
  for (const [p, q, mid, half] of [[a.x, c.x, h.x, h.hx + more], [a.z, c.z, h.z, h.hz + more]] as const) {
    const d = q - p;
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(p - mid) >= half) return false;
      continue;
    }
    const [t0, t1] = [(mid - half - p) / d, (mid + half - p) / d];
    from = Math.max(from, Math.min(t0, t1));
    to = Math.min(to, Math.max(t0, t1));
  }
  return from < to;
}

interface Net { spots: Spot[]; near: number[][] }
const nets = new WeakMap<Battle, Map<string, Net>>();
/** How far from a corner one walks around it. */
const ROUND = 1.1;

const free = (boxes: Box[], a: Spot, c: Spot, more: number) => !boxes.some((h) => crosses(h, a, c, more));

function net(b: Battle, boxes: Box[], key: string, more: number): Net {
  let all = nets.get(b);
  if (!all) nets.set(b, (all = new Map()));
  let n = all.get(key);
  if (n) return n;
  const spots = boxes.flatMap((h) => [-1, 1].flatMap((s) => [-1, 1].map((t) => ({ x: h.x + s * (h.hx + ROUND), z: h.z + t * (h.hz + ROUND) }))))
    .filter((p) => Math.abs(p.x) < W - 0.5 && Math.abs(p.z) < D - 0.5 && !boxes.some((h) => inside(h, p.x, p.z, more)));
  n = { spots, near: spots.map((p) => spots.flatMap((q, i) => (q !== p && free(boxes, p, q, more) ? [i] : []))) };
  all.set(key, n);
  return n;
}

/** Where to go next on the shortest way to `to`: straight there, or first around a corner. `but` is a house that is no obstacle. */
export function route(b: Battle, f: Fighter, to: Spot, but: House | null = null): Spot {
  const walls = b.houses.filter((h) => h !== but && h.top > f.y + 0.5);
  const water = f.sort === 'villain' || f.y > 1 ? [] : b.holes.filter((h) => h.water);
  const boxes: Box[] = [...walls, ...water].filter((h) => !inside(h, to.x, to.z) && !inside(h, f.x, f.z));
  const more = Math.min(f.r, 0.9) - 0.1;
  if (free(boxes, f, to, more)) return to;
  const { spots, near } = net(b, boxes, boxes.map((h) => `${h.x},${h.z}`).join() + more, more);
  const far = (p: Spot, q: Spot) => Math.hypot(p.x - q.x, p.z - q.z);
  // From the goal backwards, so that the first one we see is the next.
  const long = spots.map((p) => (free(boxes, p, to, more) ? far(p, to) : Infinity));
  const open = new Set(spots.keys());
  while (open.size) {
    let i = -1;
    for (const k of open) if (i < 0 || long[k]! < long[i]!) i = k;
    open.delete(i);
    if (long[i] === Infinity) break;
    for (const k of near[i]!) long[k] = Math.min(long[k]!, long[i]! + far(spots[i]!, spots[k]!));
  }
  let best: Spot = to;
  let least = Infinity;
  spots.forEach((p, i) => {
    const d = far(f, p) + long[i]!;
    // Whoever stands at a corner already goes on to the next one.
    if (d < least && far(f, p) > 0.35 && free(boxes, f, p, more)) [best, least] = [p, d];
  });
  return best;
}
