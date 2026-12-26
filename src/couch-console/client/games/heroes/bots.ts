import { inside } from './city.ts';
import { SURGE } from './harbour.ts';
import { onCarousel } from './jackpot.ts';
import { RAIL, WHEEL } from './fair.ts';
import { SWIRL } from './kraken.ts';
import { rulesOf } from './show.ts';
import { reachOf, walled } from './strikes.ts';
import { VILLAINS } from './villains.ts';
import { gap, HELP, REST, turnTo, type Battle, type Extra, type Fighter, type Input } from './sim.ts';

// The computer plays with the same buttons as everyone else.

export type Brain = (b: Battle, f: Fighter, dt: number) => Input;
type Rng = () => number;
const toward = (f: Fighter, to: { x: number; z: number }) => {
  const a = turnTo(f, to);
  return { mx: Math.cos(a), mz: Math.sin(a) };
};

/** The way to a place, also up to the roofs. */
function walker(rng: Rng) {
  let wait = 0;
  let stuck = 0;
  let away = 0;
  let angle = 0;
  let was = { x: 0, z: 0 };
  return (b: Battle, f: Fighter, to: { x: number; y: number; z: number }, dt: number): { mx: number; mz: number; jump: boolean } => {
    wait -= dt;
    // Held up by something: a few steps elsewhere.
    stuck = Math.hypot(f.x - was.x, f.z - was.z) < 0.6 * dt && !f.act ? stuck + dt : Math.max(0, stuck - dt * 2);
    was = { x: f.x, z: f.z };
    if (stuck > 0.7) [stuck, away, angle] = [0, 0.45, rng() * 6.3];
    if (away > 0) {
      away -= dt;
      const jump = !f.air && wait <= 0;
      if (jump) wait = 0.8;
      return { mx: Math.cos(angle), mz: Math.sin(angle), jump };
    }
    let goal: { x: number; z: number; top?: number } = to;
    const up = to.y - f.y > 1.2;
    if (up) {
      const h = b.houses.find((h) => inside(h, to.x, to.z) && h.top <= to.y + 1.5);
      // Climbers go straight up the wall.
      if (h && f.hero?.id !== 'web') goal = h.steps.find((s) => s.top > f.y + 0.5) ?? to;
    }
    // Around the corner by way of the crossing.
    const wall = b.houses.find((h) => h.top > f.y + 0.5 && !(goal.top !== undefined && goal.top >= h.top) && crosses(h, f, goal) && !(f.hero?.id === 'web' && inside(h, to.x, to.z)));
    if (wall) {
      const inBand = f.z > -4.5 && f.z < 8.6;
      // Straight between the street and a place, along an alley or the crossing.
      const open = (p: { x: number; z: number }) => !b.houses.some((h) => h.top > f.y + 0.5 && crosses(h, p, { x: p.x, z: p.z < 0 ? -4 : 8.2 }, 0.3));
      const edge = goal.z < 0 ? -4 : 8.2;
      if (!inBand) goal = { x: open(f) ? f.x : 0, z: f.z < 0 ? -3.5 : 8 };
      else if (inside(wall, goal.x, goal.z, 0.4) || open(goal)) goal = Math.abs(f.x - goal.x) < 0.5 ? goal : { x: goal.x, z: edge };
      else goal = { x: 0, z: goal.z < -4.5 ? -4 : goal.z > 8.6 ? 8.4 : goal.z };
    }
    goal = dry(b, f, goal);
    const m = toward(f, goal);
    const d = gap(f, goal);
    if (d < 0.3) m.mx = m.mz = 0;
    let jump = false;
    if (!f.air && wait <= 0) {
      const next = { x: f.x + m.mx * 1.5, z: f.z + m.mz * 1.5 };
      jump = (goal.top !== undefined && goal.top > f.y + 0.5 && d < 2.9) || (up && goal.top === undefined && d < 3) || (b.floor(next.x, next.z, f.y) === null && b.floor(f.x, f.z, f.y) !== null);
      if (jump) wait = 0.5;
    }
    // Over the hole or up to the edge: once more in the air.
    if (f.air && f.vy < 0 && !f.fly && f.aloft > 0.3 && b.floor(f.x, f.z, f.y) === null) jump = true;
    return { ...m, jump };
  };
}
/** Not through the water, but over the piers. */
function dry(b: Battle, f: Fighter, goal: { x: number; z: number; top?: number }) {
  if (f.sort === 'villain' || f.air || f.y > 1) return goal;
  const h = b.holes.find((h) => h.water && crosses(h, f, goal, 0));
  if (!h) return goal;
  const piers = b.blocks.filter((k) => k.kind === 'pier' && inside(h, k.x, k.z));
  const edge = h.z < 0 ? h.z + h.hz + 0.8 : h.z - h.hz - 0.8;
  const mine = piers.find((k) => inside(k, f.x, f.z));
  const there = piers.find((k) => inside(k, goal.x, goal.z));
  if (mine) return mine === there ? goal : { x: mine.x, z: edge };
  if (there) return Math.abs(f.x - there.x) < there.hx * 0.7 ? { x: there.x, z: goal.z } : { x: there.x, z: edge };
  // Along the edge, or up to it.
  return { x: goal.x, z: edge };
}
function crosses(h: { x: number; z: number; hx: number; hz: number }, a: { x: number; z: number }, c: { x: number; z: number }, more = -0.1) {
  for (let k = 1; k <= 8; k++) if (inside(h, a.x + ((c.x - a.x) * k) / 8, a.z + ((c.z - a.z) * k) / 8, more)) return true;
  return false;
}

export function heroBrain(rng: Rng): Brain {
  const walk = walker(rng);
  let think = 0;
  let target: Fighter | null = null;
  let place: { x: number; y: number; z: number } | null = null;
  let mood = rng();
  let tap = 0;
  let last = -1;
  let dodge = 0;
  let hold = 0;
  let away = 0;
  /** Now and then it draws back properly. */
  const draw = (key: 'punch' | 'power', often: number) => {
    if (rng() > often) return {};
    hold = 0.4 + rng() * 1.1;
    return { held: { [key]: true } };
  };
  return (b, f, dt) => {
    if (b.show?.held?.f === f) return { ...REST, punch: rng() < dt * 4 };
    if (hold > 0) {
      hold = f.act?.key && !f.act.done ? hold - dt : 0;
      if (hold > 0) {
        // It follows, and lets go when it is worth it.
        const near = target ? gap(f, target) - target.r : 9;
        if (target && f.act!.key === 'punch' && near < reachOf(f) - 0.4 && f.act!.held! > 0.6) hold = 0;
        return { ...REST, ...(target && near > 1.2 && toward(f, target)), held: { [f.act!.key!]: hold > 0 } };
      }
    }
    think -= dt;
    tap -= dt;
    dodge -= dt;
    const foes = b.foes(f);
    // A light that gives nothing (any more) is not worth waiting for.
    if (place && 'off' in place && (b.dark > 0 || f.ult >= 100)) think = 0;
    if (think <= 0) {
      think = 0.35 + rng() * 0.5;
      mood = rng();
      place = null;
      const cost = (e: Fighter) => gap(f, e) + Math.abs(e.y - f.y) * 1.5 + (e.hidden > 0 ? 20 : 0) + (e.safe > 0.5 ? 8 : 0) + (e.sort === 'fan' ? 3 : 0) - (e.sort === 'villain' ? (b.show?.reel ? 14 : 5) : 0) + rng() * 5;
      target = foes.map((e) => ({ e, c: cost(e) })).sort((p, q) => p.c - q.c)[0]?.e ?? null;
      if (b.mode === 'boss') {
        const down = b.fighters.find((e) => e.sort === 'hero' && e.state === 'ko' && gap(e, f) < 24 && e.t > 1 && !b.fighters.some((o) => o !== f && o !== e && o.sort === 'hero' && o.state === 'free' && gap(o, e) < gap(f, e) - 0.5));
        if (down) place = down;
      }
      // Nobody near, or hurt: a light first.
      if (!place && f.ult < 100 && !b.dark && (mood < 0.22 || (f.hp < f.max * 0.35 && mood < 0.6) || (target && gap(target, f) > 9 && mood < 0.6))) {
        const l = b.lights.filter((l) => !l.off).map((l) => ({ l, d: gap(l, f) + Math.abs(l.y - f.y) * 2 })).sort((p, q) => p.d - q.d)[0];
        if (l && l.d < 14) {
          place = l.l;
          think = 2.6;
        }
      }
    }
    const i: Input = { ...REST };
    if (f.swing) return { ...i, ...toward(f, place ?? target ?? { x: 0, z: 2 }), held: { jump: f.swing.t < 0.9 } };
    if (f.act && !f.act.done) return i;

    // Out of the way of what is announced.
    if (dodge <= 0) {
      for (const r of b.rings) if (r.by.team !== f.team && r.r > 0 && gap(f, r) - r.r < 1.6 && gap(f, r) > r.r && !f.air) {
        dodge = 0.5;
        if (rng() < 0.62) return { ...i, jump: true };
      }
      for (const s of b.surges) if (s.by.team !== f.team && !f.air && f.y < SURGE.high && (f.x - s.x) * s.dir > 0 && (f.x - s.x) * s.dir < 2.6) {
        dodge = 0.5;
        if (rng() < 0.62) return { ...i, jump: true };
      }
      const w = b.show?.whip;
      const m = b.fighters.find((e) => e.sort === 'villain');
      if (w && m && !f.air && gap(f, m) < 13.5 && f.y < m.y + 1.3) {
        const off = Math.atan2(Math.sin(turnTo(m, f) - w.a), Math.cos(turnTo(m, f) - w.a));
        if (off > 0 && off < 0.9 && w.t > 0.9) {
          dodge = 0.6;
          if (rng() < 0.62) return { ...i, jump: true };
        }
      }
      if (m && b.show!.pulse > 0 && gap(f, m) < m.r + 3.4) {
        // Some see it coming in time.
        if (mood < 0.6) {
          const a = turnTo(m, f);
          return { ...i, mx: Math.cos(a), mz: Math.sin(a) };
        }
      }
      // In, a few blows, and out again before it has had enough.
      away -= dt;
      if (m && away <= 0 && b.show!.crowd > 1.9 && m.state === 'free' && b.show!.open <= 0 && gap(f, m) < m.r + 2.4) away = rng() < 0.75 ? 0.6 : 0;
      if (m && away > 0 && gap(f, m) < m.r + 4.5) {
        const a = turnTo(m, f) + (f.who.id % 2 ? 0.5 : -0.5);
        return { ...i, mx: Math.cos(a), mz: Math.sin(a), power: f.cool <= 0 && gap(f, m) > m.r + 3 };
      }
      if (m?.act && !m.act.done && m.act.move === 'sweep' && gap(f, m) < 6.5 && rng() < 0.5) {
        dodge = 0.7;
        const a = turnTo(m, f);
        return { ...i, mx: Math.cos(a), mz: Math.sin(a), jump: !f.air && rng() < 0.4 };
      }
      const flee = !m?.act || m.act.done ? 0 : m.act.move === 'drag' ? 11 : m.act.move === 'swirl' ? SWIRL.far : m.act.move === 'grab' ? 9 : 0;
      if (m && flee && gap(f, m) < flee && mood < 0.75) {
        const a = turnTo(m, f);
        return { ...i, mx: Math.cos(a), mz: Math.sin(a) };
      }
      const z = b.zones.find((z) => z.wait > 0 && (z.kind === 'rift' || z.kind === 'scrapfall' || z.kind === 'arm' || z.kind === 'coin' || z.kind === 'bomb') && z.by.team !== f.team && gap(f, z) < z.r + 0.6 && Math.abs(z.y - f.y) < 3);
      if (z && mood < 0.75) {
        const a = gap(f, z) > 0.1 ? turnTo(z, f) : f.heading;
        return { ...i, mx: Math.cos(a), mz: Math.sin(a) };
      }
      const s = b.show?.ring;
      if (s && f.hero?.metal && gap(f, s) < s.r + 1 && mood < 0.6) {
        const a = turnTo(s, f);
        return { ...i, mx: Math.cos(a), mz: Math.sin(a) };
      }
      for (const x of b.shots) if ((x.kind === 'bumper' || x.kind === 'horse') && x.by.team !== f.team && !f.air && gap(x, f) < 3 && (f.x - x.x) * x.vx + (f.z - x.z) * x.vz > 0) {
        dodge = 0.5;
        if (rng() < 0.6) return { ...i, jump: true };
      }
      const e = b.event;
      const lane = e?.kind === 'coaster' ? RAIL.z : e?.kind === 'wheel' ? WHEEL.z : null;
      if (e && lane !== null && mood < 0.75 && f.y < 2 && Math.abs(f.z - lane) < 2.5 && (e.ride === undefined || ((f.x - e.ride) * e.dir > -4 && Math.abs(f.x - e.ride) < 16))) return { ...i, mz: f.z > lane ? 1 : -1 };
      if (e?.kind === 'carousel' && mood < 0.8 && f.y < 1 && onCarousel(f)) return { ...i, mz: 1, mx: f.x > 0 ? 0.3 : -0.3 };
      if (e?.kind === 'cargo' && mood < 0.7 && Math.abs(f.z - e.z) < 2.4 && f.y < 2 && (!e.block || ((f.x - e.block.x) * e.block.dx > 0 && Math.abs(f.x - e.block.x) < 7))) return { ...i, mz: f.z > e.z ? 1 : -1 };
      if (e?.kind === 'pier' && e.warn > 0 && e.block && inside(e.block, f.x, f.z)) return { ...i, mz: e.z < 0 ? 1 : -1 };
      if (e && e.warn > 0 && e.kind === 'subway' && Math.abs(f.z - e.z) < 3 && f.y < 2) return { ...i, mx: 0, mz: f.z > e.z ? 1 : -1 };
    }

    if (place) {
      const down = 'state' in place;
      if (gap(f, place) < (down ? 1.4 : 1.2) && Math.abs(place.y - f.y) < 1.2) {
        think = Math.max(think, down ? HELP : 0.2);
        if (!down && 'off' in place && (place as { off: number }).off > 0) think = 0;
        // Still hits whoever comes close.
        if (!target || gap(target, f) > 2.4 || down) return i;
      } else {
        const w = walk(b, f, place, dt);
        return { ...i, ...w };
      }
    }
    if (!target || target.state === 'ko' || target.state === 'out') return i;
    const e = target;
    const d = gap(f, e) - e.r;
    const level = Math.abs(e.y - f.y) < 2.2 || (e.y < f.y && e.y + e.h > f.y);
    if (f.ult >= 100 && (d < 9 || f.hero?.id === 'thunder' || f.hero?.id === 'vanguard') && mood < 0.75 && !e.safe) return { ...i, ult: true };
    if (f.carry) {
      if (d < 13 && tap <= 0 && mood < 0.8) {
        tap = 0.4;
        return { ...i, power: true, ...draw('power', 0.35) };
      }
      return { ...i, ...walk(b, f, e, dt) };
    }
    if (f.cool <= 0 && f.lost <= 0 && tap <= 0 && !f.combo) {
      const far = { titan: 14, vanguard: 13, thunder: 11, gamma: 12, venom: 6.5, deadeye: 15, hex: 13, web: 11 }[f.hero!.id];
      // With others, on what is lit up already.
      const eager = e.mark && e.mark.by !== f ? 0.95 : 0.55;
      if (d < far && mood < eager && !(d < 1.5 && f.hero!.id === 'gamma')) {
        tap = 0.5 + rng() * 0.6;
        return { ...i, power: true, ...(d > 4 && draw('power', 0.35)) };
      }
    }
    // Whoever reaches further strikes from there, but not through houses.
    const reach = reachOf(f) - 0.2;
    if (d < reach && level && (d < 1.7 || !walled(b, f, e))) {
      if (tap <= 0) {
        tap = 0.2 + rng() * 0.2;
        const go = toward(f, e);
        if (f.combo === 2 && last === 2 && mood < 0.6 && d < 2) return { ...i, ...go, power: true };
        last = f.combo + 1;
        return { ...i, ...go, punch: true, ...draw('punch', f.combo === 2 || e.state === 'stun' ? 0.3 : 0.06) };
      }
      return i;
    }
    // Draws back on the way there.
    if (d < reach + 3.3 && d > reach + 0.8 && level && !f.air && tap <= 0 && rng() < dt * 0.9) return { ...i, ...toward(f, e), punch: true, ...draw('punch', 1) };
    // From above
    if (f.air && !f.fly && e.y < f.y - 1.2 && d < 3.5 && mood < 0.6 && f.aloft > 0.3) return { ...i, punch: true };
    const w = walk(b, f, e, dt);
    if (!w.jump && tap <= 0 && d > 5 && rng() < dt * 0.5) return { ...i, ...w, jump: true };
    if (f.air && !f.fly && f.aloft > 0.3 && f.vy < 3 && !f.airUsed && (e.y > f.y + 2 || d > 7) && rng() < dt * 5) return { ...i, ...w, jump: true };
    return { ...i, ...w };
  };
}

export function villainBrain(rng: Rng): Brain {
  const walk = walker(rng);
  let think = 0;
  let target: Fighter | null = null;
  let rest = 1.5;
  let hold = 0;
  return (b, f, dt) => {
    hold -= dt;
    think -= dt;
    rest -= dt;
    if (think <= 0 || !target || target.state === 'ko' || target.state === 'out') {
      think = 1.5 + rng() * 2.5;
      target = b.foes(f).map((e) => ({ e, c: gap(f, e) + rng() * 10 + Math.abs(e.y - f.y) })).sort((p, q) => p.c - q.c)[0]?.e ?? null;
    }
    const i: Input = { ...REST };
    if (f.act?.key === 'punch' && hold > 0) return { ...i, held: { punch: true } };
    if (!target || f.act) return i;
    const near = b.foes(f).filter((e) => gap(e, f) < (b.show!.act === 2 ? 6 : 4.4) && e.y < f.y + f.h);
    if (rest <= 0) {
      const w = b.show!.wait;
      const around = b.foes(f).filter((e) => gap(e, f) < 11 && e.state === 'free');
      if (around.length && rng() < 0.45) {
        const can = (Object.keys(VILLAINS[b.villain].extras) as Extra[]).filter((k) => w[k]! <= 0 && rulesOf(b.villain).wise(b, f, k, near.length));
        if (can.length) {
          rest = 1.4 + rng();
          return { ...i, more: can[Math.floor(rng() * can.length)]! };
        }
      }
      if (f.ult >= 100) {
        rest = 1;
        return { ...i, ult: true };
      }
      if (near.length && rng() < 0.75) {
        rest = 0.9 + rng() * 0.9;
        if (rng() < 0.3) hold = 1.1 + rng() * 0.6;
        return { ...i, punch: true, held: { punch: hold > 0 } };
      }
      if (f.cool <= 0) {
        rest = 0.9 + rng() * 0.9;
        return { ...i, power: true };
      }
      if (b.show!.leapWait <= 0 && (gap(target, f) > 7 || target.y > f.y + 3)) {
        rest = 1.2;
        return { ...i, jump: true };
      }
    }
    if (gap(target, f) < f.r + 2.4) return i;
    const w = walk(b, f, { x: target.x, y: f.y, z: target.z }, dt);
    return { ...i, mx: w.mx * 0.8, mz: w.mz * 0.8 };
  };
}

export function fanBrain(rng: Rng): Brain {
  const walk = walker(rng);
  let bite = 1;
  return (b, f, dt) => {
    bite -= dt;
    const e = b.foes(f).sort((p, q) => gap(p, f) + Math.abs(p.y - f.y) * 2 - gap(q, f) - Math.abs(q.y - f.y) * 2)[0];
    if (!e) return REST;
    if (gap(e, f) < 1.5 + e.r && Math.abs(e.y - f.y) < 1.6) {
      f.heading = turnTo(f, e);
      if (bite > 0) return REST;
      bite = 1.3 + rng();
      return { ...REST, punch: true };
    }
    const w = walk(b, f, e, dt);
    return { ...REST, ...w, jump: w.jump };
  };
}

export function brainFor(f: Fighter, rng: Rng) {
  return f.sort === 'villain' ? villainBrain(rng) : f.sort === 'fan' ? fanBrain(rng) : heroBrain(rng);
}
