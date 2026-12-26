import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import { CHARS } from '../wrestle/chars.ts';
import { Figure } from '../wrestle/figure.ts';
import { add, box, dice, mat, picture, waves, type Ticks } from '../wrestle/kit.ts';
import { crowd } from './crowd.ts';
import { HIGH, LANE, METRES, tip, type Diver, type Diving } from './dive.ts';
import { aim } from './moves.ts';
import { athlete, FLOOR } from './play.ts';
import { flat, limb, mood, TAN, TEAMS, type Show, type Tools } from './show.ts';

const DECK = 0.28;
const BACK = -0.9;
const FRONT = 10;
const DEEP = { arena: { deep: -50 } };

/** The open-air pool with its tower, on a hot day. */
export function pool(g: Diving, t: Tools): Show {
  const group = new THREE.Group();
  const ticks: Ticks = [];
  const rng = dice(17);
  const all = mood();
  const wide = (g.players.length * LANE) / 2 + 1.6;

  // Water, and what is under it
  const tiles = picture(128, 128, (c) => {
    c.fillStyle = '#4cc3e6';
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#8fe0f3';
    c.lineWidth = 5;
    for (let i = 0; i <= 128; i += 32) {
      c.strokeRect(i, -4, 32, 140);
      c.strokeRect(-4, i, 140, 32);
    }
  }, [Math.round(wide), 6]);
  add(group, flat(new THREE.PlaneGeometry(wide * 2, FRONT - BACK)), mat('#ffffff', { map: tiles }), 0, -3.6, (FRONT + BACK) / 2, false);
  add(group, new THREE.PlaneGeometry(wide * 2, 4), mat('#ffffff', { map: tiles.clone() }), 0, -1.7, BACK, false);
  const water = add(group, flat(new THREE.PlaneGeometry(wide * 2, FRONT - BACK, 40, 20)), mat('#22b4dc', { transparent: true, opacity: 0.72, roughness: 0.12, flatShading: true }), 0, 0, (FRONT + BACK) / 2, false);
  waves(water, ticks, 0.035, 1.6);

  // The edge, and grass behind it
  const stone = mat('#f4ead6', { roughness: 0.8 });
  const grass = mat('#86cc5c', { roughness: 1 });
  add(group, box(wide * 2 + 5, 0.6, 6, 0.1), stone, 0, DECK - 0.3, BACK - 3);
  for (const k of [-1, 1]) add(group, box(2.5, 0.6, FRONT - BACK, 0.1), stone, k * (wide + 1.25), DECK - 0.3, (FRONT + BACK) / 2);
  add(group, box(wide * 2 + 5, 0.6, 1.4, 0.1), stone, 0, DECK - 0.3, FRONT + 0.7);
  add(group, flat(new THREE.PlaneGeometry(160, 70)), grass, 0, 0.05, BACK - 5 - 35, false);
  for (const k of [-1, 1]) add(group, flat(new THREE.PlaneGeometry(60, 60)), grass, k * (wide + 2.4 + 30), 0.05, 20, false);
  add(group, flat(new THREE.PlaneGeometry(wide * 2 + 5, 30)), grass, 0, 0.04, FRONT + 16, false);

  // The tower: a floor for each round, with all the boards
  const steel = mat('#ffffff', { roughness: 0.4 });
  const red = mat('#ff7a4d', { roughness: 0.5 });
  const boards = HIGH.map((h, k) => {
    const z = tip(k);
    add(group, box(wide * 2 - 0.6, 0.3, 2.6, 0.08), k % 2 ? steel : red, 0, h - 0.32, z - 3.9);
    for (const x of [-wide + 0.5, wide - 0.5]) add(group, new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), steel, x, h + 0.25, z - 2.8);
    add(group, new THREE.CylinderGeometry(0.05, 0.05, wide * 2 - 1, 8).rotateZ(Math.PI / 2), red, 0, h + 0.75, z - 5);
    const sign = picture(256, 96, (c) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, 256, 96);
      c.fillStyle = '#14241c';
      c.font = "400 74px 'Lilita One', sans-serif";
      c.textAlign = 'center';
      c.fillText(`${METRES[k]} m`, 128, 74);
    });
    add(group, new THREE.PlaneGeometry(1.7, 0.64), mat('#ffffff', { map: sign }), 0, h - 0.95, z - 2.58, false);
    return g.players.map((p) => {
      const o = new THREE.Group();
      o.position.set(g.x(p), h - 0.06, z - 2.7);
      add(o, box(1.15, 0.1, 2.75, 0.04), mat(g.together ? TEAMS[p.who.team].hex : pawnHex(p.who.color), { roughness: 0.6 }), 0, 0, 1.37);
      add(o, box(1.17, 0.11, 0.35, 0.04), steel, 0, 0.002, 2.5);
      group.add(o);
      return o;
    });
  });
  const top = HIGH.at(-1)!;
  for (const x of [-wide + 0.6, wide - 0.6]) for (const z of [-3.2, -4.8]) add(group, new THREE.CylinderGeometry(0.2, 0.26, top, 14), steel, x, top / 2 - 0.3, z + 0.6);

  // Behind it: people, trees, hills and clouds
  const fans = crowd(group, Math.max(11, wide + 1), BACK - 8, ['#5aa9dc', '#fffdf6'], rng);
  const trunk = mat('#8a5a34');
  const leaves = [mat('#3f9f4d', { flatShading: true }), mat('#59b04f', { flatShading: true })];
  for (let i = 0; i < 26; i++) {
    const s = 1.2 + rng() * 1.1;
    const o = new THREE.Group();
    o.position.set(-50 + i * 4 + rng() * 2, 0, -18 - rng() * 14);
    o.scale.setScalar(s);
    add(o, new THREE.CylinderGeometry(0.22, 0.3, 1.8, 8), trunk, 0, 0.9, 0);
    for (const [x, y, r] of [[0, 2.6, 1.3], [0.8, 2.1, 0.85], [-0.7, 2.2, 0.9]] as const) add(o, new THREE.IcosahedronGeometry(r, 1), leaves[i % 2]!, x, y, 0);
    group.add(o);
  }
  for (const [x, r] of [[-46, 24], [-8, 30], [38, 27], [70, 22]] as const) add(group, new THREE.SphereGeometry(r, 24, 16), mat('#a3d88a', { roughness: 1 }), x, -r * 0.62, -72, false);
  const cloud = mat('#ffffff', { roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const o = new THREE.Group();
    for (let k = 0; k < 4; k++) add(o, new THREE.IcosahedronGeometry(1.5 + rng() * 1.3, 2), cloud, k * 2 - 3, rng() * 0.8, 0, false).scale.y = 0.6;
    o.position.set(-48 + i * 12, 9 + rng() * 14, -58);
    ticks.push((_f, dt) => (o.position.x = o.position.x > 60 ? -60 : o.position.x + dt * 0.4));
    group.add(o);
  }
  // Parasols beside the pool
  for (const [x, z, col] of [[-wide - 5, 2, '#ff5a47'], [wide + 5, 3, '#ffc928'], [-wide - 6, 8, '#4f97ff'], [wide + 6.4, 8.5, '#ff8cc0']] as const) {
    add(group, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), steel, x, 1.2, z);
    for (let i = 0; i < 8; i++) add(group, new THREE.ConeGeometry(1.5, 0.6, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), mat(i % 2 ? col : '#fffdf6', { side: THREE.DoubleSide }), x, 2.5, z);
    add(group, box(0.9, 0.12, 2, 0.05), mat(col), x + 1.4, 0.35, z);
  }

  // The jury, made of those who do not dive
  const free = CHARS.map((_, i) => i).filter((c) => !g.players.some((p) => p.who.char === c));
  const jury = [0, 1, 2].map((i) => {
    const p = Object.assign(athlete({ id: -90 - i, name: '', color: 0, human: false, char: free[i] ?? (i * 3 + 1) % 8, team: 0 }), { x: (i - 1) * 2.5, y: DECK + 0.45, z: BACK - 1.5, heading: Math.PI / 2 });
    const f = new Figure(p.char, '#37474f');
    group.add(f.group);
    add(group, box(1.9, 0.45, 1.6, 0.08), red, p.x, DECK + 0.22, p.z);
    const sign = new THREE.Group();
    add(sign, box(1.25, 0.95, 0.08, 0.04), steel, 0, 0, 0);
    add(sign, box(1.05, 0.75, 0.04, 0.02), mat('#14241c'), 0, 0, 0.04);
    group.add(sign);
    const el = t.label('mark', p.x, DECK + 3.1, p.z + 0.4);
    return { p, f, sign, el, up: 0 };
  });
  const scores = g.players.map((p) => {
    const el = t.label('gain', g.x(p), 2.5, 5);
    el.style.setProperty('--pawn', pawnHex(p.who.color));
    el.hidden = true;
    return el;
  });

  // Gulls and bananas
  const pests = g.players.map(() => {
    const o = new THREE.Group();
    const [gull, peel] = [new THREE.Group(), new THREE.Group()];
    const white = mat('#ffffff');
    add(gull, new THREE.SphereGeometry(0.2, 14, 10), white, 0, 0.32, 0).scale.set(0.8, 0.8, 1.3);
    add(gull, new THREE.SphereGeometry(0.13, 12, 10), white, 0, 0.54, -0.2);
    add(gull, new THREE.ConeGeometry(0.05, 0.18, 8).rotateX(-Math.PI / 2), mat('#ffb300'), 0, 0.52, -0.38);
    for (const k of [-1, 1]) add(gull, box(0.06, 0.16, 0.42, 0.03), mat('#9fb0c0'), k * 0.17, 0.34, 0.05);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const s = add(peel, box(0.12, 0.05, 0.38, 0.02), mat('#ffd42e'), Math.sin(a) * 0.17, 0.06, Math.cos(a) * 0.17);
      s.rotation.y = a;
    }
    add(peel, new THREE.ConeGeometry(0.07, 0.24, 8), mat('#ffd42e'), 0, 0.15, 0);
    o.add(gull, peel);
    group.add(o);
    return { o, gull, peel };
  });
  const ring = new THREE.Group();
  for (let i = 0; i < 8; i++) add(ring, new THREE.TorusGeometry(0.95, 0.24, 12, 8, Math.PI / 4).rotateX(Math.PI / 2).rotateY((i * Math.PI) / 4), mat(i % 2 ? '#ffffff' : '#ff5a47', { roughness: 0.35 }));
  group.add(ring);

  const mean = (f: (p: Diver) => number) => g.players.reduce((n, p) => n + f(p), 0) / g.players.length;
  const [a] = [new THREE.Vector3()];
  let cut = 0;
  let phase = '';
  let shown = '';
  return {
    group,
    light: { sky: '#6cc6ef', fog: ['#c6eaf7', 60, 170], sun: '#fff1d0', power: 2.5, ground: '#7fcbe0', soft: 1, from: [-9, 30, 16], reach: Math.max(15, wide + 4) },
    get cut() {
      return cut;
    },
    view(aspect) {
      if (g.phase !== phase) {
        // Not a flight through the whole pool, but the next picture.
        if (g.phase === 'replay' || g.phase === 'marks' || (phase === 'marks' && g.phase === 'board')) cut++;
        phase = g.phase;
      }
      const d = Math.max((wide - 0.2) / (TAN * aspect) + 4, 21);
      if (g.reel) {
        const { p } = g.reel;
        return { x: p.x, y: Math.max(1.4, p.y + 1.1), z: p.z, d: 11, pitch: 0.12, swing: 0.75 };
      }
      if (g.phase === 'marks' || g.phase === 'over') return { x: 0, y: 1.7, z: 2, d: d * 0.92, pitch: 0.24, swing: 0 };
      const flying = g.players.filter((p) => p.place === 'air');
      if (g.phase !== 'fly' && flying.length < g.players.length / 2) return { x: 0, y: g.high + 0.5, z: tip(g.round), d, pitch: 0.2, swing: 0.22 };
      // The camera is always a little late, so it looks ahead of them.
      const y = Math.max(1.6, mean((p) => Math.max(0, p.y) + (p.place === 'air' ? Math.min(0, p.vy) / 2.4 : 0)) + 1);
      return { x: 0, y, z: 2.4, d: d + 1.5, pitch: 0.22, swing: 0.42 };
    },
    update(dt, time, part) {
      for (const k of ticks) k(null as never, dt, time);
      fans(all.tick(dt), time);
      const now = boards[g.round]!;
      boards.forEach((row, r) => row.forEach((o, i) => {
        const p = g.players[i]!;
        const loaded = r === g.round && p.place === 'board';
        // It shivers for a moment after the jump.
        const shiver = r === g.round && p.place === 'air' ? Math.sin(p.air * 38) * 0.13 * Math.exp(-p.air * 4) : 0;
        o.rotation.x = -((loaded ? g.bend : 0) + shiver) / 2.4;
        o.rotation.z = loaded ? -p.tilt * 0.1 : 0;
      }));
      pests.forEach(({ o, gull, peel }, i) => {
        const p = g.players[i]!;
        o.visible = p.pest;
        gull.visible = g.mishap === 'gulls';
        peel.visible = g.mishap === 'bananas';
        o.position.set(now[i]!.position.x + (gull.visible ? 0.3 : 0), g.high + g.bend, tip(g.round) + (gull.visible ? -0.05 : -0.1));
        gull.rotation.y = Math.PI + Math.sin(time * 3 + i) * 0.5;
      });
      ring.visible = !!g.ring;
      if (g.ring) {
        ring.position.set(g.ring.x, 0.08 + Math.sin(time * 1.8) * 0.04, tip(g.round) + 3.4);
        ring.rotation.set(Math.sin(time * 1.3) * 0.05, time * 0.3, 0);
      }

      const marks = g.phase === 'marks';
      const best = [...g.players].sort((x, y) => (y.leaps.at(-1)?.points ?? 0) - (x.leaps.at(-1)?.points ?? 0))[0]!.leaps.at(-1);
      jury.forEach((j, i) => {
        const up = marks && g.t > 0.4 + i * 0.35;
        if (up && j.up < 0.1) j.up = 0.1;
        j.up += ((up ? 1 : 0) - j.up) * (1 - Math.exp(-dt * 12));
        j.p.body.step(Math.min(dt, 1 / 30), j.p, { aim: aim(j.p, time + i, false, false, up ? 'lift' : null), tone: 1, hold: 1, blocks: [{ ...FLOOR, top: j.p.y }], grip: 5 });
        j.f.update(j.p, DEEP, dt, time, 1);
        j.sign.position.set(j.p.x, DECK + 0.6 + j.up * 2.5, j.p.z + 0.4 + (1 - j.up) * 0.35);
        j.sign.visible = j.up > 0.08;
        j.el.hidden = j.up < 0.85;
      });
      const key = `${g.phase}${g.round}`;
      if (key !== shown) {
        shown = key;
        if (marks && best) jury.forEach((j, i) => (j.el.textContent = String(best.marks[i]).replace('.', ',')));
        g.players.forEach((p, i) => (scores[i]!.innerHTML = `<b>${p.leaps.at(-1)?.points ?? ''}</b>`));
      }
      scores.forEach((el) => (el.hidden = !marks || g.t < 1.4));

      for (const p of g.players) {
        if (p.place === 'water' && p.wet < 0.7 && Math.random() < dt * 30) t.bit(p.x + (Math.random() - 0.5), 0.1, p.z + (Math.random() - 0.5), [0, 1 + Math.random(), 0], '#ffffff', 0.12);
        if (p.trick?.kind === 'pups') t.bit(p.x, p.y + 0.6, p.z, [(Math.random() - 0.5) * 2, -3, 0], '#a8c94a', 0.24);
        if (p.trick?.kind === 'flatter' && Math.random() < dt * 20) t.bit(p.x, p.y + 1, p.z, [(Math.random() - 0.5) * 4, 1, 0], '#ffffff', 0.13);
        if (p.place === 'air' && p.small && p.spin > 7 && Math.random() < dt * 26) {
          limb(p, 'footR', part, a);
          t.bit(a.x, a.y, a.z, [0, 0.5, 0], '#fff3c4', 0.1);
        }
      }
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'splash':
          t.burst(x, 0.2, z, Math.round(10 + e.size * 22), '#e4f8ff', 4 + e.size * 4, 0.16);
          t.ring(x, 0, z, 1.2 + e.size, '#ffffff');
          break;
        case 'flop':
        case 'bomb':
          t.burst(x, 0.2, z, 60, '#e4f8ff', 11, 0.24);
          t.burst(x, 0.2, z, 24, '#7fdcf5', 8, 0.2);
          t.ring(x, 0, z, 3.4, '#ffffff');
          t.shake(0.5);
          all.cheer(1.5);
          break;
        case 'jump':
          t.burst(x, y - 2.2, z, 5, '#ffffff', 3, 0.1);
          break;
        case 'hit':
          t.burst(x, y, z, 7, '#fff3c4', 5, 0.11);
          break;
        case 'guard':
          t.burst(x, y - 0.4, z, 8, '#8fdcff', 5, 0.11);
          break;
        case 'twist':
          t.burst(x, y - 1, z, 5, '#ffc928', 3, 0.1);
          break;
        case 'stunt':
          t.burst(x, 1, z, 22, '#ffc928', 7, 0.14);
          all.cheer(2);
          break;
        case 'gull':
          t.burst(x, y, z, 9, '#ffffff', 5, 0.12, 4);
          break;
        case 'spray':
          t.burst(x, y - 0.8, z, 30, '#8fdcff', 9, 0.15);
          break;
        case 'cloud':
          t.burst(x, y - 1.4, z, 20, '#a8c94a', 4, 0.3, -1);
          break;
        case 'trick':
        case 'tongue':
        case 'flutter':
          t.burst(x, y - 1, z, 14, '#ffc928', 5, 0.13, 2);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'marks':
          all.cheer(2.4);
          break;
        case 'final':
          all.cheer(9);
          for (let i = 0; i < 80; i++) t.burst((Math.random() - 0.5) * 18, 5 + Math.random() * 3, 1 + Math.random() * 5, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    suit: (p) => (g.together ? TEAMS[p.who.team].hex : p.who.color),
    dizzy: (p) => (p as Diver).place === 'water' && g.phase !== 'replay' && (p as Diver).leaps.at(-1)?.how === 'flop',
    hidden: (p) => !!g.reel && g.reel.p !== p,
  };
}
