import { breakPier, surge } from './harbour.ts';
import { inside, W } from './city.ts';
import { cap, gap, turnTo, type Battle, type Fighter } from './sim.ts';
import { drawIn, hurl, lift, WHIP, type Rules, type Show } from './show.ts';

// Käpt'n Kraken, a diver who has been down there for too long.

/** From how far he grabs, for how many seconds, and what the others have to do to him until he lets go. */
export const GRAB = { far: 7.5, long: 3, stands: (heroes: number) => 16 + 7 * heroes };
/** The maelstrom: how far it reaches, how long it pulls. */
export const SWIRL = { far: 15, long: 3.4 };
/** Seconds between an arm being announced and coming. */
export const ARM_WARN = 1;

/** Whoever is held wriggles: that helps a little. */
export function wriggle(b: Battle, f: Fighter) {
  const h = b.show?.held;
  if (h?.f !== f) return;
  h.hp -= 2.5;
  if (h.hp <= 0) free(b, b.show!);
}
function free(b: Battle, s: Show) {
  const f = s.held?.f;
  s.held = null;
  if (!f || f.state === 'ko') return;
  Object.assign(f, { state: 'free', t: 0, safe: 0.7, vy: 3, air: true });
  b.shout('free', f.x, f.y + 1, f.z);
}

export const krakenRules: Rules = {
  speed: [4.7, 3.7, 5.6],
  grip: [6, 2.4, 8],
  turn: [7, 2.8, 10],
  force: 1,
  size: [[1.5, 4.8], [2.4, 8.4], [1.7, 5.2]],
  fans: [[-3, -6], [3, -6], [-6.5, 9.6], [6.5, 9.6]],
  // Water and electricity.
  weak: (b, m, power) => (power === 'energie' && (m.wet > 0 || b.tide > 0.4) ? 1.6 : 1),
  wise: (b, m, k) => (k === 'grab' ? !b.show!.held && b.foes(m).some((e) => gap(e, m) < GRAB.far - 1 && e.y < m.y + m.h) : k === 'flood' ? b.flood <= 0 : true),
  release: free,
  step(b, m, s, dt) {
    if (m.y < -0.5) m.wet = 1;
    // Piers do not carry him.
    for (const p of [...b.blocks]) if (p.kind === 'pier' && inside(p, m.x, m.z, m.r * 0.6)) breakPier(b, p);
    if (m.act?.move === 'swirl' && !m.act.done) drawIn(b, m, SWIRL.far, (f) => (f.y > 3 ? 0 : 4 + m.act!.t * 1.1), dt);
    const h = s.held;
    if (!h) return;
    if (h.f.state === 'ko' || !b.fighters.includes(h.f)) {
      s.held = null;
      return;
    }
    if (m.state !== 'free') return free(b, s);
    const before = Math.floor(h.t * 2);
    h.t -= dt;
    const far = m.r + 1.7;
    Object.assign(h.f, { x: cap(m.x + Math.cos(m.heading) * far, -W + 1, W - 1), z: m.z + Math.sin(m.heading) * far, y: m.y + m.h * 0.62 + Math.sin(b.clock * 5) * 0.3, vx: 0, vy: 0, vz: 0, air: true, on: null, fly: 0, state: 'stun', t: 0.3, act: null });
    if (h.t > 0) {
      if (Math.floor(h.t * 2) !== before) {
        b.shout('squeeze', h.f.x, h.f.y + 1, h.f.z);
        b.hurt(h.f, 6, m, { soft: true });
      }
      return;
    }
    // Away with him, best into somebody else.
    s.held = null;
    const e = b.foes(m).filter((o) => o !== h.f).sort((p, q) => gap(p, m) - gap(q, m))[0];
    const a = e ? turnTo(m, e) : m.heading;
    m.heading = a;
    b.shout('fling', h.f.x, h.f.y, h.f.z);
    b.hurt(h.f, 14, m, { from: { x: h.f.x - Math.cos(a), z: h.f.z - Math.sin(a) }, push: 22, up: 5, down: true });
    h.f.dash = 0.4;
  },
  done(b, m, s, a) {
    if (a.move === 'pull') hurl(b, m, s.act === 2 ? 3 : 2);
    if (a.move === 'grab') {
      const e = b.foes(m).filter((f) => f.sort === 'hero' && !f.safe && gap(f, m) < GRAB.far && f.y < m.y + m.h && Math.cos(turnTo(m, f) - m.heading) > 0.2).sort((p, q) => gap(p, m) - gap(q, m))[0];
      if (!e) return b.shout('miss', m.x + Math.cos(m.heading) * 4, m.y + 2, m.z + Math.sin(m.heading) * 4);
      b.drop(e);
      Object.assign(e, { swing: null, beam: 0, dive: false, hidden: 0 });
      s.held = { f: e, t: GRAB.long, hp: GRAB.stands(s.heroes) };
      b.shout('grab', e.x, e.y + 1, e.z, 1.4, { to: [m.x, m.y + m.h * 0.5, m.z] });
    }
    if (a.move === 'flood') {
      b.flood = 9;
      b.shout('flood', m.x, m.y + 2, m.z, 2);
      const dir = m.x < 0 ? 1 : -1;
      surge(b, dir, m, 15);
      if (s.act === 3) surge(b, dir === 1 ? -1 : 1, m, 13, 2);
    }
    if (a.move === 'swirl') {
      b.shout('geyser', m.x, m.y, m.z, m.r + 4.4);
      b.blast(m, m.x, m.y, m.z, m.r + 4.4, 30, { push: 14, up: 14, down: true });
      s.crowd = s.pulse = 0;
    }
  },
  extra(b, m, s, more, heroes) {
    if (more === 'grab') {
      b.begin(m, 'grab', 1.2, 0.7);
      b.shout('reach', m.x, m.y + 3, m.z);
    }
    if (more === 'arms') {
      b.begin(m, 'arms', 1.3, 0.4);
      b.shout('arms', m.x, m.y, m.z, 1.4);
      const most = 2 + s.act + Math.floor(heroes.length / 2);
      for (let k = 0; k < most; k++) {
        const e = heroes[k % Math.max(1, heroes.length)] ?? m;
        const far = k < heroes.length ? 0.4 : 3.4;
        const [x, z] = [cap(e.x + (b.rng() - 0.5) * 2 * far, -21, 21), cap(e.z + (b.rng() - 0.5) * 2 * far, -15, 15)];
        b.zones.push({ kind: 'arm', x, y: b.floor(x, z, 99, true)?.top ?? 0, z, r: 1.7, wait: ARM_WARN + k * 0.14, long: 0.05, every: 9, next: 0, dmg: 16, by: m, power: null, down: true });
      }
    }
    if (more === 'flood') {
      b.begin(m, 'flood', 1.5, 0.8);
      b.shout('horn', m.x, m.y + 4, m.z, 1.6);
    }
  },
  power(b, m, s) {
    if (s.act > 1 && s.whipWait <= 0) {
      s.whipWait = 12;
      s.whip = { a: m.heading + Math.PI * 0.6, t: 0, hits: new Set() };
      b.shout('whip', m.x, m.y + 4, m.z, 1.7, { id: 'kraken' });
      return b.begin(m, 'whip', WHIP.warn + WHIP.round, 0.1);
    }
    b.shout('hoist', m.x, m.y + 4, m.z);
    b.begin(m, 'pull', 1.2, 0.7);
  },
  ult(b, m) {
    b.begin(m, 'swirl', SWIRL.long + 0.8, SWIRL.long);
    b.flood = Math.max(b.flood, 6);
    b.shout('swirl', m.x, m.y + 1, m.z, 2.2);
  },
  act(b, _m, s) {
    if (s.act < 3) return;
    b.flood = 14;
    lift(b, 'raft', [[-11, 2.6, 1.5], [11, 2.6, 1.7], [0, 5.5, 1.4], [-3, -2.5, 1.8]], false);
  },
};
