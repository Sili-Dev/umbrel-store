import { BALL_WARN, type Block } from './arenas.ts';
import { REST, type Fight, type Fighter, type Input } from './sim.ts';

/** One computer opponent. Not too clever: it reacts late and likes a brawl. */
export function brain(rng: () => number) {
  let think = 0;
  let foe: Fighter | null = null;
  let tap = 0;
  let next: ('punch' | 'grab' | 'jump')[] = [];
  let stray = 0;

  return (f: Fight, me: Fighter, dt: number): Input => {
    const out: Input = { ...REST };
    if (me.state === 'out') return out;
    think -= dt;
    tap -= dt;
    const press = (k: 'punch' | 'grab' | 'jump' | 'special', pause: number) => {
      if (tap > 0) return;
      out[k] = true;
      tap = pause * (0.8 + rng() * 0.5);
    };
    if (me.state === 'held' || me.state === 'ko') {
      press('punch', 0.28);
      return out;
    }
    if (me.state === 'ledge') {
      if (me.t < 2.2) press('jump', 0.4);
      return out;
    }
    if (think <= 0 || !foe || foe.state === 'out') {
      think = 0.7 + rng();
      stray = (rng() - 0.5) * 1.2;
      const dist = (o: Fighter) => Math.hypot(o.x - me.x, o.z - me.z) + rng() * 4 + (o.state === 'held' ? 4 : 0);
      foe = f.alive.filter((o) => o !== me).map((o) => ({ o, d: dist(o) })).sort((a, b) => a.d - b.d)[0]?.o ?? null;
    }
    const safe = (x: number, z: number) => {
      const b = f.floor(x, z, me.y + 0.5);
      return !!b && !b.thin && b.top > me.y - 2 && b.crack === undefined;
    };
    const steer = (x: number, z: number) => {
      const l = Math.hypot(x, z) || 1;
      out.mx = x / l;
      out.mz = z / l;
    };
    /** Towards firm ground: the nearest piece that holds. */
    const home = () => {
// Whoever is in the air looks at where they are flying.
      const [x, z] = me.ground ? [me.x, me.z] : [me.x + me.vx * 0.35, me.z + me.vz * 0.35];
      const far = (b: Block) => (b.round ? Math.hypot(b.x - x, b.z - z) - b.hx : Math.max(Math.abs(b.x - x) - b.hx, Math.abs(b.z - z) - b.hz));
      const b = f.blocks.filter((b) => !b.gone && b.crack === undefined && !b.thin && b.hx > 2 && b.top < me.y + 1.2).sort((a, b) => far(a) - far(b))[0];
      if (b) steer(b.x - me.x, b.z - me.z);
    };

    if (me.holding && me.holding.daze < 45 && f.clock < 60) {
      // Still fresh: no fun to throw them out already. Into the middle, then a slam or a throw.
      steer(-me.x, -me.z);
      if (rng() < dt * 1.6) press('punch', 0.4);
      else if (me.holding.t < 1.6 && [2, 4, 6].every((r) => safe(me.x + Math.cos(me.heading) * r, me.z + Math.sin(me.heading) * r))) press(rng() < 0.5 ? 'jump' : 'grab', 0.5);
      if (me.ground && !safe(me.x + out.mx * 0.9, me.z + out.mz * 0.9)) steer(me.ground.x - me.x, me.ground.z - me.z);
      return out;
    }
    if (me.holding) {
      // To the nearest edge, then over it.
      let best: [number, number] = [Math.cos(me.heading), Math.sin(me.heading)];
      let near = Infinity;
      for (let i = 0; i < 12; i++) {
        const w = (i / 12) * Math.PI * 2;
        for (let r = 1; r < 9; r++) {
          if (safe(me.x + Math.cos(w) * r, me.z + Math.sin(w) * r)) continue;
          if (r < near) {
            near = r;
            best = [Math.cos(w), Math.sin(w)];
          }
          break;
        }
      }
      steer(...best);
      if (near <= 2.5) {
        if (Math.cos(me.heading) * best[0] + Math.sin(me.heading) * best[1] > 0.8) press('grab', 0.5);
      } else if (me.holding.t < 1.2) press(rng() < 0.6 ? 'jump' : 'grab', 0.5);
      else if (rng() < dt * 0.9) press('punch', 0.4);
      if (near <= 1) Object.assign(out, { mx: out.mx * 0.2, mz: out.mz * 0.2 });
      return out;
    }

    // In the air and nothing below: back, and flap if there are wings.
    if (!me.ground) {
      if (!safe(me.x, me.z)) {
        home();
        if (me.char.special === 'flatter' && me.vy < 0) press('special', 0.5);
        return out;
      }
    }
    for (const h of f.hazards) {
      if (h.kind === 'arms' && me.ground) {
        for (let i = 0; i < h.count; i++) {
          const w = h.angle + (i / h.count) * Math.PI * 2;
          const rel = Math.atan2(Math.sin(Math.atan2(me.z, me.x) - w), Math.cos(Math.atan2(me.z, me.x) - w)) * Math.sign(h.speed);
          const time = rel / (Math.abs(h.speed) + (me.ground.spin ?? 0));
          if (time > 0.1 && time < 0.27 && rng() < 0.35) press('jump', 0.3);
        }
      }
      if (h.kind === 'sign' && h.wait <= 0 && h.at < 34 + me.x && h.at > me.x - 1 && Math.abs(me.z - h.z) < h.half + 0.3 && !next.length) {
        // Over to the next lorry.
        const other = f.blocks.filter((b) => b.look === 'truck' && Math.abs(b.z - h.z) > 1).sort((a, b) => Math.abs(a.z - me.z) - Math.abs(b.z - me.z))[0]!;
        const way = Math.sign(other.z - me.z);
        if ((me.z - h.z) * way > h.half - 1) press('jump', 0.5);
        out.mz = way;
        return out;
      }
      if (h.kind === 'press' && h.t > 4.3 && Math.hypot(me.x, me.z) < h.r + 0.8) {
        steer(me.x || 1, me.z || 1);
        return out;
      }
      if (h.kind === 'ball' && h.wait < BALL_WARN * 0.7 && h.at < me.z && Math.abs(me.x - h.x) < 1.8) {
        const way = me.x < h.x ? -1 : 1;
        out.mx = safe(me.x + way * 2.5, me.z) ? way : -way;
        return out;
      }
    }
    if (me.ground?.crack !== undefined) {
      home();
      return out;
    }

    if (foe) {
      const thing = !me.item && f.items.find((i) => i.ground && !(i.kind === 'banana' && i.from) && i.fuse === null && Math.hypot(i.x - me.x, i.z - me.z) < 4 && safe(i.x, i.z));
      const goal = thing || foe;
      const [dx, dz] = [goal.x - me.x, goal.z - me.z];
      const d = Math.hypot(dx, dz);
      const w = Math.atan2(dz, dx) + (d > 3 ? stray : 0);
      steer(Math.cos(w), Math.sin(w));
      // On another platform: over the nearest bridge.
      const bridges = f.blocks.filter((b) => b.look === 'bridge');
      const open = [0.25, 0.5, 0.75].every((k) => safe(me.x + dx * k, me.z + dz * k));
      if (!open && !next.length && me.ground?.belt) steer(-me.x, 0);
      if (!open && !next.length && bridges.length && d > 2) {
        const way = me.ground?.look === 'bridge' && Math.abs(dx) < me.ground.hx ? -Math.sign(me.x) : Math.sign(dx) || 1;
        const b = bridges.filter((b) => (b.x + b.hx * way - me.x) * way > 0.3).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
        if (b) {
          const start = b.x - (b.hx + 0.3) * way;
          if ((me.x - start) * way > 0 || Math.hypot(me.x - start, me.z - b.z) < 0.5) steer(way, (b.z - me.z) * 1.5);
          else steer(start - me.x, b.z - me.z);
        }
      }
      // Up the next step.
      const step = me.ground && f.floor(me.x + out.mx * 0.9, me.z + out.mz * 0.9, me.y + 1.6);
      if (step && !step.thin && step.top > me.y + 0.5 && goal.y > me.y + 0.5) press('jump', 0.6);
      const facing = Math.cos(me.heading - Math.atan2(foe.z - me.z, foe.x - me.x));
      const gap = Math.hypot(foe.x - me.x, foe.z - me.z);
      const level = Math.abs(foe.y - me.y) < 1.4;
      if (gap < 1.1) Object.assign(out, { mx: out.mx * 0.25, mz: out.mz * 0.25 });
      if (next.length) {
        if (tap <= 0) press(next.shift()!, 0.2);
      } else if (level && gap < 1.7 && facing > 0.7) {
        if (me.item) {
          if (rng() < dt * 3) press('punch', 0.7);
        }
        else if ((foe.state === 'ko' && rng() < dt * 3) || rng() < dt * 0.45) press('grab', 0.9);
        else if (tap <= 0 && rng() < dt * 1.3) {
          next = (['punch', 'punch', 'punch'] as const).slice() as typeof next;
          const last = rng();
          next[2] = last < 0.4 ? 'punch' : last < 0.7 ? 'grab' : 'jump';
        }
      } else if (level && gap < 7 && facing > 0.9 && (me.item?.kind === 'bomb' || me.item?.kind === 'banana') && rng() < dt * 1.5) press('punch', 1);
      if (!me.cool && level && rng() < dt * 0.6) {
        const s = me.char.special;
        // They cannot stop before the end.
        const line = (s === 'rutschen' ? [2, 4, 6, 8, 10, 12, 14] : [2, 4, 6, 8, 10, 11]).every((r) => safe(me.x + Math.cos(me.heading) * r, me.z + Math.sin(me.heading) * r));
        const good = {
          zunge: gap > 1.8 && gap < 6 && facing > 0.96,
          sturm: gap < 5 && facing > 0.96 && line,
          rutschen: gap < 5 && facing > 0.9 && line,
          list: gap > 2 && gap < 7,
          tauchen: gap < 6,
          pups: gap < 2.6,
          dusche: gap < 5 && facing > 0.95,
          flatter: false,
        }[s];
        if (good) press('special', 0.8);
      }
      if (gap > 2 && gap < 4 && level && me.ground && safe(foe.x, foe.z) && rng() < dt * 0.35) next = rng() < 0.5 ? ['jump', 'punch'] : ['jump', 'grab'];
    }

    // Never walk over an edge; gaps between floors are jumped when the foe is over there.
    const v = Math.hypot(me.vx, me.vz);
    const look = me.ground?.ice ? 0.6 + v * 0.42 : 0.9;
    const [lx, lz] = v > 2.5 && me.ground?.ice ? [me.vx / v, me.vz / v] : [out.mx, out.mz];
    if (me.ground && (lx || lz) && !safe(me.x + lx * look, me.z + lz * look)) {
      const across = [2.2, 2.8, 3.4].some((r) => safe(me.x + out.mx * r, me.z + out.mz * r));
      if (across && foe && v > 4.2 && (me.vx * out.mx + me.vz * out.mz) / v > 0.9) press('jump', 0.6);
      else {
        const b = me.ground;
        if (b.ice) home();
        else steer(b.x - me.x, b.z - me.z);
      }
    }
    // The belt pulls outwards.
    if (me.ground?.belt && Math.sign(me.ground.belt) === Math.sign(me.x) && Math.abs(me.x) > Math.abs(me.ground.x) + 0.3) out.mx = -Math.sign(me.x);
    return out;
  };
}
