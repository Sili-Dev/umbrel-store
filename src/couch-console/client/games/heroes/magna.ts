import { smash } from './wreck.ts';
import { cap, gap } from './sim.ts';
import { drawIn, hurl, lift, PULSE, WHIP, type Rules } from './show.ts';

// Magna Carta, the magnetic diva of Broadway.

export const RING_WARN = 2;
export const RING = 9;
export const HOLD = 3;
/** From how far the pull reaches, and how long it lasts. */
export const DRAG = { far: 12, long: 1.5 };

export const magnaRules: Rules = {
  speed: [5.2, 4, 6.2],
  grip: [7, 2.6, 9],
  turn: [9, 3, 12],
  force: 1,
  size: [[1.3, 4.4], [2.2, 8], [1.3, 4.4]],
  fans: [[-4, -14.5], [4, -14.5]],
  wise: (b, _m, k, near) => (k !== 'rain' || b.show!.act > 1) && (k !== 'drag' || !near),
  release(b, s) {
    s.ring = null;
    if (!s.stolen) return;
    s.stolen.lost = 0;
    b.shout('free', s.stolen.x, s.stolen.y + 2, s.stolen.z);
    s.stolen = null;
  },
  step(b, m, s, dt) {
    if (s.stolen && s.stolen.lost <= 0) s.stolen = null;
    // The magnetic field follows her until it snaps shut.
    if (s.ring) {
      Object.assign(s.ring, { x: m.x, y: m.y, z: m.z });
      if (m.state !== 'free') s.ring = null;
      else if ((s.ring.t -= dt) <= 0) {
        s.ring = null;
        const e = b.fighters.filter((f) => f.team === 0 && f.hero?.metal && f.state !== 'ko' && f.state !== 'out' && !f.safe && gap(f, m) < RING).sort((p, q) => gap(p, m) - gap(q, m))[0];
        if (e) {
          e.lost = HOLD;
          s.stolen = e;
          b.shots = b.shots.filter((x) => !(x.by === e && (x.kind === 'hammer' || x.kind === 'shield')));
          b.shout('steal', e.x, e.y + 2, e.z, 1.5, { to: [m.x, m.y + 3, m.z] });
        }
      }
    }
    if (m.act?.move === 'drag' && !m.act.done) drawIn(b, m, DRAG.far, (f) => (f.hero!.metal ? 7.4 : 5.6), dt);
  },
  done(b, m, s, a) {
    if (a.move === 'drag') {
      b.shout('pulse', m.x, m.y, m.z, m.r + PULSE.far + 0.6);
      b.blast(m, m.x, m.y, m.z, m.r + PULSE.far + 0.6, 22, { push: 17, up: 7, down: true });
      s.crowd = s.pulse = 0;
    }
    if (a.move === 'quake') {
      b.shout('quake', m.x, m.y, m.z, s.act === 2 ? 2.4 : 1.8);
      smash(b, m.x, m.y, m.z, 30, 3.4, m);
      b.rings.push({ x: m.x, y: m.y, z: m.z, r: 1, max: 13, speed: 11, dmg: 15, by: m, hits: new Set() });
    }
    if (a.move === 'pull') hurl(b, m, s.act === 2 ? 3 : 2);
  },
  extra(b, m, _s, more, heroes) {
    if (more === 'quake') {
      b.begin(m, 'quake', 1.3, 0.75);
      b.shout('rumble', m.x, m.y, m.z);
      // The street opens where they stand now.
      for (const e of heroes.filter((e) => gap(e, m) < 14).slice(0, 4)) if (e.y < 0.6) b.zones.push({ kind: 'rift', x: Math.floor(e.x / 2) * 2 + 1, y: 0, z: Math.floor(e.z / 2) * 2 + 1, r: 1.5, wait: 1, long: 0.05, every: 9, next: 0, dmg: 12, by: m, power: null, down: true });
    }
    if (more === 'drag') {
      b.begin(m, 'drag', DRAG.long + 0.5, DRAG.long);
      b.shout('drag', m.x, m.y + 2, m.z, DRAG.far);
    }
    if (more === 'rain') {
      b.begin(m, 'rain', 1.3, 0.2);
      b.shout('rain', m.x, m.y + 4, m.z);
      for (let k = 0; k < 5 + Math.min(5, heroes.length); k++) {
        const e = heroes[k % Math.max(1, heroes.length)] ?? m;
        const far = k < heroes.length ? 0.8 : 4;
        const [x, z] = [cap(e.x + (b.rng() - 0.5) * 2 * far, -21, 21), cap(e.z + (b.rng() - 0.5) * 2 * far, -15, 15)];
        b.zones.push({ kind: 'scrapfall', x, y: b.floor(x, z, 99, true)?.top ?? 0, z, r: 2.1, wait: 1 + k * 0.22, long: 0.05, every: 9, next: 0, dmg: 17, by: m, power: null, down: true });
      }
    }
  },
  power(b, m, s) {
    if (s.ringWait <= 0 && !s.stolen && b.fighters.some((f) => f.team === 0 && f.hero?.metal && f.state === 'free' && gap(f, m) < RING + 2)) {
      s.ringWait = 15;
      s.ring = { x: m.x, y: m.y, z: m.z, r: RING, t: RING_WARN };
      b.shout('ring', m.x, m.y + 4, m.z, 1.6);
      return b.begin(m, 'ring', 0.6, 0.3);
    }
    if (s.act === 3 && s.whipWait <= 0) {
      s.whipWait = 11;
      s.whip = { a: m.heading + Math.PI * 0.6, t: 0, hits: new Set() };
      b.shout('whip', m.x, m.y + 4, m.z, 1.7);
      return b.begin(m, 'whip', WHIP.warn + WHIP.round, 0.1);
    }
    b.shout('pull', m.x, m.y + 4, m.z);
    b.begin(m, 'pull', 1.2, 0.7);
  },
  ult(b, m) {
    b.begin(m, 'aria', 2.4, 0.5);
    b.shout('aria', m.x, m.y + 5, m.z, 2.2);
    // Three waves; whoever is in the air when one comes is safe.
    for (let k = 0; k < 3; k++) b.rings.push({ x: m.x, y: m.y, z: m.z, r: -5 - k * 6.5, max: 22, speed: 9.5, dmg: 13, by: m, hits: new Set() });
  },
  act(b, _m, s) {
    if (s.act === 3) lift(b, 'chunk', [[-11, 2.6, 2.2], [11, 2.6, 2.4], [-2, 12, 2], [9.7, -9.5, 2.5]]);
  },
};
