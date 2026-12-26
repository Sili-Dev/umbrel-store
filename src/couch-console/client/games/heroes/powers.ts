import { inside, type Prop } from './city.ts';
import { COMBOS, KINDS, type ComboId } from './cast.ts';
import { bodyOf, cap, gap, mid, turnTo, type Battle, type Fighter, type Input } from './sim.ts';
import { smash } from './wreck.ts';
import { villainCombo } from './show.ts';

// What each hero can do. Everything works without a target, too.

const ahead = (f: Fighter, d: number) => ({ x: f.x + Math.cos(f.heading) * d, z: f.z + Math.sin(f.heading) * d });

/** The second jump. */
export function airMove(b: Battle, f: Fighter, i: Input) {
  const id = f.hero!.id;
  if (f.fly > 0) {
    // Once more ends it.
    f.fly = 0;
    return;
  }
  if (f.swing || f.airUsed >= (id === 'web' ? 5 : 1)) return;
  f.airUsed++;
  if (Math.hypot(i.mx, i.mz) > 0.2) f.heading = Math.atan2(i.mz, i.mx);
  const go = (flat: number, up: number, long: number) => Object.assign(f, { vx: Math.cos(f.heading) * flat, vz: Math.sin(f.heading) * flat, vy: up * Math.sqrt(bodyOf(f).fall), dash: long });
  if (id === 'titan') f.fly = 2;
  if (id === 'hex') f.fly = 2.4;
  if (id === 'vanguard') {
    go(16, 6, 0.32);
    b.blast(f, f.x, f.y, f.z, 1.6, 7, { push: 8 });
  }
  if (id === 'thunder') go(13, 12, 0.45);
  if (id === 'gamma') go(11, 17, 0.5);
  if (id === 'venom') {
    go(7, 11, 0.25);
    f.hidden = b.dark > 0 ? 4 : 2;
  }
  if (id === 'web') {
    // A thread to somewhere ahead and above; hold on to swing, let go to fly.
    const a = ahead(f, 6.5);
    const s = { x: cap(a.x, -23, 23), y: cap(f.y + 8, 9, 17), z: cap(a.z, -17, 17), t: 0, long: 0, hits: new Set<Fighter>() };
    s.long = Math.hypot(s.x - f.x, s.y - f.y, s.z - f.z);
    Object.assign(f, { swing: s, dash: 0, dive: false, vx: f.vx + Math.cos(f.heading) * 5, vz: f.vz + Math.sin(f.heading) * 5, vy: Math.max(f.vy, -2) });
    b.shout('thread', f.x, f.y + 1.5, f.z);
    return;
  }
  if (id === 'deadeye') {
    // To a roof it can see, else simply up.
    const h = b.houses.filter((h) => h.top > f.y - 2 && !inside(h, f.x, f.z)).map((h) => ({ h, d: gap(f, h), dot: Math.cos(turnTo(f, h) - f.heading) })).filter((o) => o.d < 22 && o.dot > 0.3).sort((p, q) => q.dot - p.dot)[0]?.h;
    if (h) {
      const to = { x: cap(f.x + Math.cos(turnTo(f, h)) * 12, h.x - h.hx + 1.2, h.x + h.hx - 1.2), z: cap(f.z, h.z - h.hz + 1.2, h.z + h.hz - 1.2) };
      const up = Math.sqrt(2 * 26 * Math.max(1.5, h.top - f.y + 1.6));
      const long = up / 26 + Math.sqrt((2 * 1.6) / 26);
      Object.assign(f, { vx: (to.x - f.x) / long, vz: (to.z - f.z) / long, vy: up, dash: long, heading: turnTo(f, to) });
      b.shout('rope', f.x, f.y + 1.5, f.z, 1, { to: [to.x, h.top + 1, to.z] });
    } else go(9, 13, 0.3);
  }
  b.shout('air', f.x, f.y, f.z, 1, { hex: f.hero!.hex, id });
}

const near = (b: Battle, f: Fighter, r: number, ok: (p: Prop) => boolean) =>
  b.props.filter((p) => p.state === 'stand' && ok(p) && gap(p, f) < r && Math.abs(p.y - f.y) < 2.5).sort((p, q) => gap(p, f) - gap(q, f))[0];

/** The power button. */
export function force(b: Battle, f: Fighter) {
  const { id, kind } = f.hero!;
  const at = b.aim(f, 18);
  // Without the hammer, shield or armour there is only a small shove.
  if (f.lost > 0) {
    b.shout('miss', f.x, f.y + 1.4, f.z);
    f.cool = 1;
    return;
  }
  const full = f.charge >= 1;
  if (id === 'titan') {
    const end = at && gap(f, at) < 16 ? { x: at.x, y: mid(at), z: at.z } : { ...ahead(f, 14), y: f.y + 1.4 };
    const o = ahead(f, 0.6);
    b.shout('beam', o.x, f.y + 1.45, o.z, 1, { to: [end.x, end.y, end.z], hex: f.hero!.hex });
    if (at && gap(f, at) < 16) {
      const weak = at.state !== 'free' || at.confuse > 0;
      if (b.hurt(at, 18 * (1 + f.charge), f, { shot: true, power: kind, push: 7 }) && weak) b.shout('weak', at.x, at.y + at.h, at.z);
      soak(b, f, at);
    }
    // Fully charged it goes through whoever stands in the way.
    if (full) for (const e of b.foes(f)) if (e !== at && gap(f, e) < 16 && Math.abs(Math.sin(turnTo(f, e) - f.heading)) * gap(f, e) < 1 + e.r && Math.cos(turnTo(f, e) - f.heading) > 0) b.hurt(e, 24, f, { shot: true, push: 9 });
  }
  if (id === 'vanguard') b.shoot('shield', f, at, 21, { dmg: 12, bounces: full ? 5 : 3, power: kind, r: 0.6, steer: 6 });
  if (id === 'thunder') b.shoot('hammer', f, at, 20, { dmg: 11, power: kind, r: 0.8, t: 0.7, down: true, n: full ? 1 : 0 });
  if (id === 'venom') b.shoot('shock', f, b.aim(f, 9), 22, { dmg: 13, stun: full ? 2.6 : 1.3, power: kind, t: 0.5, steer: 8 });
  if (id === 'deadeye') {
    for (let k = 0; k < (full ? 3 : 1); k++) {
      const s = b.shoot('arrow', f, at, 27 + k * 2, { dmg: [9, 11, 11][f.arrow]! * (full ? 0.55 : 1), n: f.arrow, power: kind, steer: 9, ...(f.arrow === 1 && { stun: 1.1 }) });
      s.y += k * 0.25;
      f.arrow = (f.arrow + 1) % 3;
    }
  }
  if (id === 'gamma') {
    const p = near(b, f, 3.4, () => true) ?? b.rubble(f.x, f.y, f.z);
    p.state = 'held';
    f.carry = p;
    f.cool = 0;
    b.shout('lift', f.x, f.y, f.z);
  }
  if (id === 'hex') {
    const p = near(b, f, 9, (p) => p.kind !== 'tank');
    if (p) {
      b.throwProp(p, f, at, kind, 0.9);
      b.shout('lift', p.x, p.y, p.z, 1, { hex: f.hero!.hex });
    } else
      for (let k = full ? -2 : -1; k <= (full ? 2 : 1); k++) {
        const s = b.shoot('rock', f, at, 15 + k, { dmg: full ? 7 : 9.5, power: kind, steer: 5 });
        s.x += Math.sin(f.heading) * k * 1.4;
        s.z -= Math.cos(f.heading) * k * 1.4;
        s.y += 0.5 + Math.abs(k) * 0.4;
      }
  }
  if (id === 'web') {
    const p = at && near(b, f, 7, (p) => p.kind === 'board' || p.kind === 'lamp');
    if (p) {
      b.shout('rope', f.x, f.y + 1.5, f.z, 1, { to: [p.x, p.y + 2, p.z] });
      b.throwProp(p, f, at, kind);
    } else b.shoot('web', f, at, 24, { dmg: 10, stun: 1.9, n: full ? 1 : 0, power: kind, steer: 6 });
  }
}
/** Water carries lightning on. */
function soak(b: Battle, f: Fighter, e: Fighter) {
  if (e.wet <= 0) return;
  for (const o of b.foes(f)) {
    if (o === e || o.wet <= 0 || gap(o, e) > 9) continue;
    b.shout('beam', e.x, e.y + 0.3, e.z, 0.6, { to: [o.x, o.y + 0.5, o.z], hex: '#ffe14d' });
    b.hurt(o, 8, f, { push: 3 });
  }
}

/** Blow, blow, power. */
export function finish(b: Battle, f: Fighter) {
  const { id, kind, hex } = f.hero!;
  const strong = (f.lost > 0 ? 0.6 : 1) * (1 + f.charge * 0.7);
  const hit = (d: number, r: number, dmg: number, o: { push?: number; up?: number; down?: boolean; stun?: number }) => {
    const p = ahead(f, d);
    b.shout('finish', p.x, f.y + 1, p.z, 1.3, { hex, id });
    smash(b, p.x, f.y + 1, p.z, (12 + 24 * f.charge) * bodyOf(f).mass, bodyOf(f).mass > 1.35 ? 1.6 : 0, f);
    return b.blast(f, p.x, f.y, p.z, r * (1 + f.charge * 0.3), dmg * strong, { power: kind, ...o });
  };
  const lunge = (s: number, long: number) => Object.assign(f, { vx: Math.cos(f.heading) * s, vz: Math.sin(f.heading) * s, dash: long });
  if (id === 'titan') lunge(15, 0.18), hit(1.6, 1.6, 19, { push: 15, up: 6, down: true });
  if (id === 'vanguard') lunge(12, 0.15), hit(1.4, 1.7, 17, { push: 18, down: true });
  if (id === 'thunder') hit(1, 2.9, 17, { push: 10, up: 6, down: true });
  if (id === 'gamma') hit(0.8, 3.3, 18, { push: 9, up: 9, down: true });
  if (id === 'venom') lunge(11, 0.16), hit(1.2, 1.6, 21, { up: 5, down: true });
  if (id === 'deadeye') hit(1.7, 1.9, 19, { push: 14, up: 5, down: true });
  if (id === 'hex') hit(0, 3.2, 16, { push: 17, up: 5, down: true });
  if (id === 'web') hit(1.2, 1.9, 17, { push: 20, up: 9, down: true });
}

/** The big one. */
export function ultimate(b: Battle, f: Fighter) {
  const { id, kind, hex } = f.hero!;
  b.shout('ult', f.x, f.y + 1, f.z, 2, { hex, id });
  f.safe = Math.max(f.safe, 0.5);
  const at = b.aim(f, 40, true);
  if (at) f.heading = turnTo(f, at);
  const place = at ?? { ...ahead(f, 6), y: f.y };
  if (id === 'titan') {
    f.beam = 1.5;
    b.begin(f, 'ult', 1.5, 0);
  } else b.begin(f, 'ult', id === 'venom' ? 1.5 : 0.7, 0);
  if (id === 'vanguard') b.shoot('shield', f, at, 27, { dmg: 26, bounces: b.mode === 'boss' ? 5 : 9, power: kind, r: 0.9, steer: 30, down: true, t: 3, ghost: true, n: 1 });
  if (id === 'thunder') b.zones.push({ kind: 'storm', x: 0, y: 0, z: 0, r: 0, wait: 0.3, long: 5, every: 0.42, next: 0, dmg: 8, by: f, power: kind, roam: true });
  if (id === 'gamma') {
    f.giant = 10;
    f.hp = Math.min(f.max, f.hp + 40);
    b.blast(f, f.x, f.y, f.z, 4, 14, { push: 13, down: true, power: kind });
  }
  if (id === 'deadeye') b.zones.push({ kind: 'arrows', x: place.x, y: place.y, z: place.z, r: 5, wait: 0.5, long: 3, every: 0.25, next: 0, dmg: 8, by: f, power: kind });
  if (id === 'hex')
    for (const e of [...b.foes(f)]) {
      if (gap(e, f) > 22) continue;
      if (b.hurt(e, e.sort === 'villain' ? 50 : 30, f, { power: kind })) e.confuse = e.sort === 'villain' ? 2 : 5;
    }
  if (id === 'web') b.zones.push({ kind: 'net', x: place.x, y: place.y, z: place.z, r: 7.5, wait: 0.35, long: 0.05, every: 9, next: 0, dmg: b.mode === 'boss' ? 40 : 30, by: f, power: kind, stun: 2.6 });

  // Two of them right after each other
  const l = b.lastUlt;
  if (b.mode === 'boss' && l && l.by !== f && b.clock - l.t < 3) {
    const m = b.fighters.find((e) => e.sort === 'villain');
    b.lastUlt = null;
    if (m) {
      b.shout('team', m.x, m.y + 3, m.z, 2.4);
      b.setOff(comboOf(l.by, f), m, l.by, f, 3);
    }
  } else b.lastUlt = { by: f, t: b.clock };
}
const comboOf = (a: Fighter, c: Fighter) => (Object.keys(COMBOS) as ComboId[]).find((k) => {
  const [x, y] = COMBOS[k].of;
  return (x === a.hero!.kind && y === c.hero!.kind) || (y === a.hero!.kind && x === c.hero!.kind);
})!;

/** Those that take a while. */
export function stepUlts(b: Battle, dt: number) {
  for (const f of [...b.fighters]) {
    if (f.beam > 0) {
      const before = Math.floor(f.beam / 0.15);
      f.beam = Math.max(0, f.beam - dt);
      const at = b.aim(f, 40, true);
      if (at) {
        // The beam follows, but slowly enough to run from it.
        const d = Math.atan2(Math.sin(turnTo(f, at) - f.heading), Math.cos(turnTo(f, at) - f.heading));
        f.heading += cap(d, -1.6 * dt, 1.6 * dt);
      }
      if (Math.floor(f.beam / 0.15) !== before)
        for (const e of [...b.foes(f)]) {
          const [dx, dz] = [e.x - f.x, e.z - f.z];
          const along = dx * Math.cos(f.heading) + dz * Math.sin(f.heading);
          const side = Math.abs(-dx * Math.sin(f.heading) + dz * Math.cos(f.heading));
          if (along > 0 && side < 1.3 + e.r) b.hurt(e, 7, f, { soft: true, push: 4, power: f.hero!.kind });
        }
    }
    const a = f.act;
    if (a?.move === 'ult' && f.hero?.id === 'venom' && Math.floor(a.t / 0.28) >= a.n && a.n < 5) {
      a.n++;
      f.safe = Math.max(f.safe, 0.4);
      const list = b.foes(f).filter((e) => gap(e, f) < 16);
      // One after the other; if there is only one, from another side each time.
      const e = list.length ? list[(a.n - 1) % list.length] : null;
      if (!e) continue;
      const w = a.n * 2.2;
      b.shout('puff', f.x, f.y + 1, f.z, 1, { hex: f.hero.hex });
      Object.assign(f, { x: e.x + Math.cos(w) * (e.r + 0.8), z: e.z + Math.sin(w) * (e.r + 0.8), y: e.y + 0.1, vx: 0, vz: 0, vy: 0 });
      f.heading = turnTo(f, e);
      b.hurt(e, 18, f, { power: f.hero.kind, stun: 0.9 });
    }
  }
}

/** Two kinds of power meet on `e`. */
export function igniteCombo(b: Battle, id: ComboId, e: Fighter, a: Fighter, c: Fighter, size: number) {
  const { of } = COMBOS[id];
  a.stat.combos++;
  c.stat.combos++;
  const base = 30 * size;
  const y = Math.max(e.y, 0);
  b.shout('combo', e.x, e.y + Math.min(e.h, 5) + 0.6, e.z, 1.7 + size * 0.2, { hex: KINDS[of[0]].hex });
  b.shout(`combo-${id}`, e.x, y, e.z, size);
  // The hit itself does not count as a power again.
  const others = b.foes(c).filter((o) => o !== e);
  if (e.sort === 'villain') villainCombo(b, e, of.includes('energie'), size);
  b.hurt(e, base, c, { soft: true });
  if (e.state === 'ko' || b.over) return;
  if (id === 'spannung')
    for (const o of others) {
      b.shout('beam', e.x, mid(e), e.z, 1, { to: [o.x, mid(o), o.z], hex: '#ffe14d' });
      b.hurt(o, base, c, { push: 6, down: true });
    }
  if (id === 'donner') for (const o of others) if (gap(o, e) < 7) b.hurt(o, base, c, { from: e, push: 14, up: 7, down: true });
  if (id === 'stromnetz') {
    b.stun(e, 2);
    for (const o of others) if (gap(o, e) < 7) b.hurt(o, base * 0.7, c, { stun: 2.5 });
  }
  if (id === 'geist') for (let k = 0; k < 3 * size; k++) Object.assign(b.shoot('ghost', k % 2 ? a : c, e, 12 + k, { dmg: 9, ghost: true, steer: 4, t: 3 }), { vy: 9 });
  if (id === 'beben') for (const o of others) if (!o.air) b.hurt(o, base, c, { up: 8, down: true });
  if (id === 'schleuder') {
    const p = b.props.find((p) => (p.kind === 'taxi' || p.kind === 'crate' || p.kind === 'horse') && p.state === 'stand') ?? b.rubble(c.x, c.y, c.z);
    Object.assign(p, { x: c.x, y: c.y + 2, z: c.z });
    Object.assign(b.throwProp(p, c, e, null, 1.1 * size), { ghost: true, steer: 9 });
  }
  if (id === 'meteor')
    for (let k = 0; k < 3 + size; k++) {
      const w = k * 2.4;
      b.zones.push({ kind: 'meteor', x: e.x + Math.cos(w) * k * 0.8, y, z: e.z + Math.sin(w) * k * 0.6, r: 2.6, wait: 0.5 + k * 0.25, long: 0.05, every: 9, next: 0, dmg: 10 * Math.sqrt(size), by: c, power: null, down: true });
    }
  if (id === 'kokon') {
    b.stun(e, 3.3);
    b.hurt(e, base * 0.5, c, { soft: true });
  }
  if (id === 'marionette') {
    e.confuse = 2;
    // The strings pull the arms: everyone around gets it.
    for (const o of others) if (gap(o, e) < 9) b.hurt(o, base * 1.6, c, { from: e, push: 12, down: true });
    b.hurt(e, base * 0.3, c, { soft: true });
  }
  if (id === 'albtraum') {
    e.confuse = 2;
    b.hurt(e, base * 0.4, c, { soft: true });
    for (const o of others) o.confuse = 4;
  }
}
