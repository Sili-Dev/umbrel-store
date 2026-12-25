import type { Input, Kart, Race } from './sim.ts';

/** Follows its lane, slows for tight bends, and waits a moment before using an item. */
export function botInput(race: Race, k: Kart, rng: () => number, dt: number): Input {
  const { track } = race;
  if (rng() < dt * 0.4) k.bot.lane = (rng() - 0.5) * 9;
  let lane = k.bot.lane;
  const ahead = (x: { x: number; z: number }) => track.delta(track.locate(x.x, x.z, k.s + 12).s, k.s);
  for (const p of race.puddles) {
    if (Math.hypot(p.x - k.x, p.z - k.z) > 22 || ahead(p) < 0) continue;
    const lat = track.locate(p.x, p.z, k.s).lat;
    if (Math.abs(lat - lane) < 2.6) lane = lat > 0 ? lat - 3.5 : lat + 3.5;
  }
  const look = 8 + Math.max(0, k.speed) * 0.35;
  const goal = track.at(k.s + look, lane);
  const want = Math.atan2(goal.z - k.z, goal.x - k.x) - k.heading;
  const off = Math.atan2(Math.sin(want), Math.cos(want));

  // Keeps the field together around the people.
  const people = race.karts.filter((x) => x.racer.human && x.time === null);
  if (people.length) {
    const lead = k.dist - people.reduce((n, x) => n + x.dist, 0) / people.length;
    k.bot.skill += (0.94 - Math.max(-0.1, Math.min(0.12, lead / 500)) - k.bot.skill) * dt * 0.3;
  }

  let use = false;
  if (k.item) {
    k.bot.wait -= dt;
    const gaps = race.karts.filter((x) => x !== k).map((x) => x.dist - k.dist);
    const sensible = k.item === 'ball' ? gaps.some((g) => g > 4 && g < 60) : k.item === 'puddle' ? gaps.some((g) => g < -4 && g > -50) : true;
    use = k.bot.wait <= 0 && (sensible || k.bot.wait < -6);
  }
  return { steer: Math.max(-1, Math.min(1, off * 2.4)), drift: false, brake: Math.abs(off) > 0.9 && k.speed > 16, use };
}
