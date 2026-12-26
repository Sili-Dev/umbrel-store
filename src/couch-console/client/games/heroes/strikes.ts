import { inside } from './city.ts';
import type { HeroId } from './cast.ts';
import { bodyOf, gap, mid, turnTo, type Battle, type Fighter } from './sim.ts';
import { smash } from './wreck.ts';

// The first button: everyone hits in a way of their own. One, two, and the third knocks over; held it is charged.

interface Way {
  /** How wide it sweeps: the cosine to the side that still counts. -1 is all around. */
  arc: number;
  /** Times the damage: whoever hits from afar hits less hard. Found by letting computers play. */
  share: number;
  /** How far it pushes, light and heavy. */
  push: [number, number];
  /** Steps forward with the blow. */
  step: number;
}
const WAYS: Record<HeroId, Way> = {
  titan: { arc: 0.75, share: 0.95, push: [2.5, 9], step: 3.2 },
  vanguard: { arc: 0.3, share: 1.05, push: [6, 14], step: 3.2 },
  thunder: { arc: -0.3, share: 0.85, push: [2.5, 9], step: 3.2 },
  gamma: { arc: -1, share: 1.15, push: [3, 9], step: 3.2 },
  venom: { arc: 0.3, share: 0.95, push: [0, 9], step: 3.2 },
  deadeye: { arc: 0.3, share: 0.7, push: [2, 9], step: 0 },
  hex: { arc: 0.8, share: 0.95, push: [2.5, 7], step: 0 },
  web: { arc: 0.6, share: 0.85, push: [0, 10], step: 0 },
};
/** Times the damage from behind, or out of nowhere. */
export const AMBUSH = 1.7;

/** How far the edge of a target may be from the middle of whoever hits. */
export const reachOf = (f: Fighter) => (f.hero?.strike.reach ?? 1.35) * (f.giant > 0 ? 1.7 : 1) + f.r + f.charge * 0.5;

/** A house stands between them. */
export function walled(b: Battle, f: Fighter, e: Fighter) {
  for (let k = 1; k < 8; k++) {
    const [x, y, z] = [f.x + ((e.x - f.x) * k) / 8, mid(f) + ((mid(e) - mid(f)) * k) / 8, f.z + ((e.z - f.z) * k) / 8];
    if (b.houses.some((h) => y < h.top && inside(h, x, z))) return true;
  }
  return false;
}

export function strike(b: Battle, f: Fighter, n: number) {
  const { id, hex, power, strike: own } = f.hero!;
  const way = WAYS[id];
  const c = f.charge;
  const heavy = n === 3 || c > 0.4;
  if (c > 0.4) f.combo = 3;
  const dmg = ((n === 3 ? 9 : 5) + c * 15) * power * way.share;
  const reach = reachOf(f);
  const ahead = (d: number) => ({ x: f.x + Math.cos(f.heading) * d, z: f.z + Math.sin(f.heading) * d });
  const fist = ahead(1);
  const go = (speed: number, long: number) => Object.assign(f, { vx: Math.cos(f.heading) * speed, vz: Math.sin(f.heading) * speed, dash: long });
  const show = (to: { x: number; z: number }, y: number) => b.shout('strike', fist.x, f.y + 1.3, fist.z, heavy ? 1.5 : 1, { hex, id, to: [to.x, y, to.z] });

  if (id === 'deadeye') {
    const at = b.aim(f, own.reach + 1, true);
    // The charge already counts in the blow; shooting would count it once more.
    b.shoot('arrow', f, at, 26, { dmg: dmg / (1 + c), n: 3, r: 0.4, t: own.reach / 26, steer: 7, down: heavy });
    show(ahead(2), f.y + 1.3);
    return;
  }

  const hit: Fighter[] = [];
  let nearest = Infinity;
  for (const e of [...b.foes(f)]) {
    const d = gap(f, e) - e.r;
    if (d > reach || e.y > f.y + f.h || e.y + e.h < f.y || (d > 0.3 && Math.cos(turnTo(f, e) - f.heading) < way.arc) || (d > 1.9 && walled(b, f, e))) continue;
    nearest = Math.min(nearest, d);
    const away = turnTo(f, e);
    const ambush = id === 'venom' && (f.hidden > 0 || Math.cos(turnTo(e, f) - e.heading) < -0.2);
    // The thread pulls instead of pushing.
    const pull = id === 'web' && !heavy;
    const ok = b.hurt(e, dmg * (ambush ? AMBUSH : 1), f, {
      push: pull ? Math.max(0, d - 0.8) * 7 : way.push[heavy ? 1 : 0] + (heavy ? c * 9 : 0),
      ...(pull && { from: { x: e.x + Math.cos(away), z: e.z + Math.sin(away) } }),
      ...(heavy && { up: (id === 'hex' ? 9 : 5) + c * 3, down: true }),
    });
    if (!ok) continue;
    hit.push(e);
    if (ambush) b.shout('weak', e.x, e.y + e.h, e.z);
  }
  const first = hit[0];
  const end = first ?? { ...ahead(reach), y: f.y, h: 2 };
  show(end, end.y + Math.min(end.h, 3) * 0.55);

  if (id === 'titan' && nearest < Infinity && nearest > 1.4) go(20, (nearest - 1) / 20);
  else if (id === 'venom' && !heavy && first && first.sort !== 'villain') go(14, 0.15);
  else if (way.step) go(way.step + c * 11, 0.08 + c * 0.06);

  // The hammer passes a spark on.
  if (id === 'thunder' && heavy && first) {
    const next = b.foes(f).filter((e) => !hit.includes(e) && gap(e, first) < 7).sort((p, q) => gap(p, first) - gap(q, first))[0];
    if (next) {
      b.shout('beam', first.x, mid(first), first.z, 0.8, { to: [next.x, mid(next), next.z], hex: '#ffe14d' });
      b.hurt(next, dmg * 0.6, f, { from: first, push: 4 });
    }
  }
  // Bare walls and, from heavy fists, the street give way, too.
  if (heavy) {
    const { mass } = bodyOf(f);
    const at = ahead(1.4);
    smash(b, at.x, f.y + 1.2, at.z, ((n === 3 ? 9 : 5) + c * 22) * mass, mass > 1.35 ? 0.6 + c * 1.6 : 0, f);
  }
  if (!hit.length) b.shout('miss', fist.x, f.y + 1.3, fist.z);
}
