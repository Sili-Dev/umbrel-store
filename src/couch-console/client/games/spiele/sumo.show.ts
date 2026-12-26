import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import { onHead } from '../wrestle/body.ts';
import { add, box, dice, mat, picture, type Ticks } from '../wrestle/kit.ts';
import { frameOf, LARGE } from '../wrestle/ragdoll.ts';
import { sizes } from '../wrestle/rig.ts';
import { crowd } from './crowd.ts';
import { flat, limb, mood, TAN, TEAMS, type Show, type Tools } from './show.ts';
import { BAND, LOW, WARN, type Rikishi, type Sumo } from './sumo.ts';

/** A hall with paper lanterns, and the ring of clay in the middle. */
export function dohyo(g: Sumo, t: Tools): Show {
  const group = new THREE.Group();
  const ticks: Ticks = [];
  const rng = dice(23);
  const all = mood();
  const { size } = g;
  const wall = -size - 7.5;

  // Straw mats
  const tatami = picture(256, 256, (c) => {
    c.fillStyle = '#c9cf8c';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#b9bf7a';
    c.lineWidth = 1;
    for (let i = 0; i < 256; i += 5) c.strokeRect(-2, i, 262, 5);
    c.strokeStyle = '#3f6b4f';
    c.lineWidth = 9;
    c.strokeRect(0, 0, 256, 128);
    c.strokeRect(-128, 128, 256, 128);
  }, [13, 13]);
  add(group, flat(new THREE.PlaneGeometry(76, 60)), mat('#ffffff', { map: tatami, roughness: 0.95 }), 0, -LOW, 0, false).receiveShadow = true;

  // The wall: curtains, sliding doors, lanterns
  add(group, new THREE.PlaneGeometry(90, 26), mat('#5a2233'), 0, 9, wall, false);
  const paper = mat('#fff3d6', { roughness: 0.9 });
  const wood = mat('#7a4126', { roughness: 0.6 });
  for (let i = -5; i <= 5; i++) {
    add(group, new THREE.PlaneGeometry(3.7, 5), paper, i * 4.1, 2.6, wall + 0.05, false);
    for (const k of [-1.95, -0.65, 0.65, 1.95]) add(group, box(0.14, 5.1, 0.1, 0.02), wood, i * 4.1 + k, 2.6, wall + 0.1, false);
    for (const y of [0.1, 1.4, 2.7, 4, 5.1]) add(group, box(3.9, 0.12, 0.1, 0.02), wood, i * 4.1, y, wall + 0.1, false);
  }
  const cloth = picture(256, 128, (c) => {
    c.fillStyle = '#6a3fa0';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 106, 256, 9);
    for (const [x, r] of [[64, 30], [192, 30]] as const) {
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.arc(x + Math.cos(i * 1.257 - 1.57) * 17, 52 + Math.sin(i * 1.257 - 1.57) * 17, r * 0.42, 0, 7);
        c.fill();
      }
    }
  }, [9, 1]);
  add(group, new THREE.PlaneGeometry(90, 2.6), mat('#ffffff', { map: cloth }), 0, 6.8, wall + 0.25, false);
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
  const shade = new THREE.MeshBasicMaterial({ color: '#ff6a4d' });
  for (let i = -6; i <= 6; i++) {
    const o = new THREE.Group();
    add(o, new THREE.SphereGeometry(0.55, 20, 14), i % 2 ? lamp : shade, 0, -0.9, 0, false).scale.y = 1.2;
    for (const y of [-0.25, -1.55]) add(o, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), mat('#2b1a1a'), 0, y, 0, false);
    o.position.set(i * 3.2, 9.4 - Math.abs(Math.sin(i * 1.05)) * 0.7, wall + 1.6);
    ticks.push((_f, _dt, time) => (o.rotation.z = Math.sin(time * 1.1 + i) * 0.06));
    group.add(o);
  }
  const fans = crowd(group, size + 7, wall + 4.2, ['#b9443f', '#d8a24a'], rng, -LOW);
  // Two big drums
  for (const k of [-1, 1]) {
    const o = new THREE.Group();
    o.position.set(k * (size + 4.8), -LOW, -size * 0.55);
    o.rotation.y = -k * 0.5;
    add(o, new THREE.CylinderGeometry(1.25, 1.25, 1.5, 28).rotateX(Math.PI / 2), mat('#a62f2f', { roughness: 0.4 }), 0, 2, 0);
    add(o, new THREE.CylinderGeometry(1.12, 1.12, 1.56, 28).rotateX(Math.PI / 2), paper, 0, 2, 0);
    for (const x of [-0.8, 0.8]) add(o, box(0.22, 1.4, 1.3, 0.05), wood, x, 0.6, 0);
    group.add(o);
  }

  // The ring, band by band; the outer ones fall off.
  const clay = ['#e6bd84', '#dbae72'];
  const bands: { o: THREE.Group; m: THREE.MeshStandardMaterial; at: number }[] = [];
  const count = Math.ceil((size - 1.1) / BAND);
  for (let i = 0; i <= count; i++) {
    const outer = size - i * BAND;
    const inner = i === count ? 0 : outer - BAND;
    const m = mat(clay[i % 2]!, { roughness: 0.95 }).clone();
    const o = new THREE.Group();
    const profile = [[inner, -LOW], [outer - 0.04, -LOW], [outer, -0.06], [outer - 0.06, 0], [inner, 0]].map(([x, y]) => new THREE.Vector2(Math.max(0.001, x!), y!));
    const drum = add(o, new THREE.LatheGeometry(profile, 72), m, 0, 0, 0);
    drum.receiveShadow = true;
    group.add(o);
    bands.push({ o, m, at: 0 });
  }
  const straw = mat('#c79a45', { roughness: 1 });
  const rope = new THREE.Group();
  add(rope, new THREE.TorusGeometry(1, 0.012, 8, 96).rotateX(Math.PI / 2), straw, 0, 0, 0).receiveShadow = true;
  group.add(rope);
  const lines = [-0.55, 0.55].map((x) => add(group, box(0.13, 0.02, 1, 0.005), mat('#ffffff'), x, 0.01, 0, false));

  const soaps = Array.from({ length: 4 }, () => {
    const o = new THREE.Group();
    add(o, flat(new THREE.CircleGeometry(1, 30)), mat('#bfeaff', { transparent: true, opacity: 0.75, roughness: 0.03 }), 0, 0.016, 0, false);
    for (let i = 0; i < 9; i++) add(o, new THREE.SphereGeometry(0.06 + rng() * 0.09, 12, 8), mat('#ffffff', { transparent: true, opacity: 0.85, roughness: 0.05 }), Math.cos(i * 2.4) * (0.2 + i * 0.08), 0.05, Math.sin(i * 2.4) * (0.2 + i * 0.08), false);
    group.add(o);
    return o;
  });
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  const clouds = Array.from({ length: 4 }, () => {
    const o = new THREE.Group();
    for (let k = 0; k < 9; k++) o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), fog).translateX(Math.cos(k * 2.4) * k * 0.17).translateY(0.5 + (k % 3) * 0.4).translateZ(Math.sin(k * 2.4) * k * 0.17));
    group.add(o);
    return o;
  });
  const puffy = box(0.8, 0.26, 0.8, 0.12);
  const pillows = Array.from({ length: 24 }, (_, i) => {
    const o = add(group, puffy, mat(['#b04ad0', '#ff5a47', '#4f97ff', '#ffc928'][i % 4]!, { roughness: 0.9 }));
    o.visible = false;
    return o;
  });

  // The fat suits
  const cream = mat('#ffd9b0', { roughness: 0.65 });
  const black = mat('#241c22', { roughness: 0.4 });
  const suits = g.players.map((p) => {
    const s = sizes(p.char);
    const o = new THREE.Group();
    const belt = mat(g.together ? TEAMS[p.who.team].hex : pawnHex(p.who.color), { roughness: 0.45 });
    const wide = 0.52 + (s.g - 1) * 0.16;
    add(o, new THREE.SphereGeometry(1, 28, 20), cream, 0.06, 0.02, 0).scale.set(wide * 1.08, 0.53, wide * 1.16);
    add(o, new THREE.SphereGeometry(0.05, 10, 8), mat('#d99a6c'), 0.06 + wide * 1.07, 0.08, 0, false);
    // A broad belt around the hips, with an apron of strings
    const ring = add(o, new THREE.CylinderGeometry(1, 0.86, 0.26, 32, 1, true), belt, 0.06, -0.24, 0);
    ring.scale.set(wide * 1.06, 1, wide * 1.14);
    (ring.material as THREE.Material).side = THREE.DoubleSide;
    add(o, box(0.1, 0.3, 0.3, 0.04), belt, 0.06 + wide * 0.92, -0.36, 0);
    add(o, box(0.2, 0.24, 0.42, 0.08), belt, 0.06 - wide * 1.02, -0.2, 0);
    group.add(o);
    const knot = new THREE.Group();
    const top = onHead(p.char, s.crown + s.radius * 0.96, 0)[1] - s.crown;
    add(knot, new THREE.SphereGeometry(0.13, 14, 10), black, -0.06, top + 0.02, 0).scale.set(1.2, 0.7, 1);
    add(knot, new THREE.CapsuleGeometry(0.055, 0.16, 4, 10).rotateZ(1.2), black, 0, top + 0.14, 0);
    knot.scale.setScalar(LARGE);
    group.add(knot);
    return { o, knot };
  });

  const basis = new THREE.Matrix4();
  const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const q = new THREE.Quaternion();
  const a = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  let round = 0;
  const cam = { x: 0, z: 0 };
  return {
    group,
    light: { sky: '#3a1622', fog: ['#4a1e2c', 34, 80], sun: '#ffe2b0', power: 2.7, ground: '#b98a6a', soft: 1, from: [-7, 20, 11], reach: size + 6 },
    view(aspect) {
      const close = g.phase === 'break' || g.phase === 'over';
      const w = g.winner;
      cam.x += (((close && w?.x) || 0) - cam.x) * 0.06;
      cam.z += (((close && w?.z) || 0) - cam.z) * 0.06;
      const wide = close ? 4 : size + 1.8;
      return { x: cam.x, y: close ? 1.1 : 0.1, z: cam.z + (close ? 0 : 0.4), d: Math.max(wide / (TAN * aspect) + (close ? 3 : size * 0.55), close ? 12 : (size * 1.15) / TAN / 1.25), pitch: close ? 0.3 : 0.62, swing: close ? 0.25 : 0 };
    },
    update(dt, time, part) {
      for (const k of ticks) k(null as never, dt, time);
      fans(all.tick(dt), time);
      if (round !== g.round) {
        round = g.round;
        for (const b of bands) b.at = 0;
      }
      const tilt = q.setFromAxisAngle(a.set(g.lean.z, 0, -g.lean.x).normalize(), Math.hypot(g.lean.x, g.lean.z) * 0.1);
      bands.forEach((b, i) => {
        const off = i < g.gone;
        const warn = !off && i === g.gone && g.left < WARN;
        b.at = off ? b.at + dt : 0;
        b.o.visible = b.at < 0.9;
        b.o.position.set(warn ? Math.sin(time * 57) * 0.03 : 0, off ? -14 * b.at * b.at : warn ? Math.sin(time * 43) * 0.015 - 0.03 : 0, warn ? Math.cos(time * 51) * 0.03 : 0);
        b.o.quaternion.copy(tilt);
        b.m.color.set(warn && Math.sin(time * 18) > 0 ? '#ff6a4d' : clay[i % 2]!);
      });
      rope.scale.set(g.r - 0.1, 7, g.r - 0.1);
      rope.quaternion.copy(tilt);
      for (const l of lines) l.visible = g.lean.x === 0;
      soaps.forEach((o, i) => {
        const s = g.soap[i];
        o.visible = !!s && Math.hypot(s.x, s.z) + s.r * 0.6 < g.r;
        if (s) {
          o.position.set(s.x, 0, s.z);
          o.scale.set(s.r, 1, s.r);
        }
      });
      clouds.forEach((o, i) => {
        const c = g.clouds[i];
        o.visible = !!c;
        if (c) o.position.set(c.x, 0, c.z);
      });
      pillows.forEach((o, i) => {
        const b = g.pillows[i];
        o.visible = !!b;
        if (!b) return;
        o.position.set(b.x, b.y, b.z);
        o.rotation.set(time * 6 + i, time * 4, 0);
      });
      g.players.forEach((p, i) => dress(p, i, part, time));
      for (const p of g.players) {
        const k = g.load(p);
        if (k > 0.1 && Math.random() < dt * 40 * k) t.bit(p.x + (Math.random() - 0.5) * 1.2, 0.1, p.z + (Math.random() - 0.5) * 1.2, [0, 1.5 + k, 0], k >= 1 ? '#ff6a2b' : '#ffc928', 0.13);
        if (p.dash && Math.random() < dt * 50) t.bit(p.x, 0.15, p.z, [(Math.random() - 0.5) * 2, 0.8, (Math.random() - 0.5) * 2], '#e9cfa4', 0.18);
        if (p.trick?.kind === 'tauchen' && Math.random() < dt * 60) t.bit(p.x, 0.1, p.z, [(Math.random() - 0.5) * 3, 2.5, (Math.random() - 0.5) * 3], '#c89a5c', 0.2);
        if (p.trick?.kind === 'dusche' && p.trick.t > 0.15) for (let n = 0; n < 3; n++) t.bit(p.x + p.trick.mx, 1.5, p.z + p.trick.mz, [p.trick.mx * 13 + (Math.random() - 0.5) * 3, 1 + Math.random(), p.trick.mz * 13 + (Math.random() - 0.5) * 3], '#8fdcff', 0.16);
      }
      const own = g.players.filter((p) => p.who.id > 0 && g.load(p) > 0);
      t.meter(own.length === 1 ? own[0]! : null, own.length === 1 ? g.load(own[0]!) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'clash':
          t.burst(x, 1, z, 9, '#fff3c4', 5, 0.12);
          break;
        case 'wham':
          t.burst(x, 1, z, 18, '#ffc928', 8, 0.16);
          t.ring(x, 0.6, z, 1.6, '#ffffff');
          t.shake(0.4);
          break;
        case 'guard':
          t.burst(x, 1, z, 9, '#8fdcff', 5, 0.11);
          break;
        case 'parry':
          t.burst(x, 1.1, z, 16, '#8fdcff', 8, 0.14);
          t.ring(x, 0.5, z, 1.8, '#8fdcff');
          break;
        case 'topple':
        case 'land':
          t.burst(x, y, z, 14, '#e9cfa4', 5, 0.2);
          if (e.kind === 'land') t.shake(0.35);
          break;
        case 'ringout':
          t.shake(0.35);
          all.cheer(1.6);
          break;
        case 'rubble':
          t.shake(0.45);
          for (let i = 0; i < 40; i++) t.burst(Math.cos(i * 0.157) * (g.r + 0.3), -0.2, Math.sin(i * 0.157) * (g.r + 0.3), 1, i % 2 ? '#dbae72' : '#b98a52', 3, 0.24);
          break;
        case 'pillow':
          t.burst(x, y, z, 10, '#ffffff', 3, 0.12, 4);
          break;
        case 'stomp':
        case 'dig':
          t.burst(x, 0.2, z, 30, '#e9cfa4', 8, 0.22);
          t.ring(x, 0, z, 2.7, '#ffffff');
          t.shake(0.45);
          break;
        case 'spray':
          t.burst(x, 1.6, z, 12, '#8fdcff', 6, 0.14);
          break;
        case 'cloud':
          t.burst(x, 1, z, 24, '#a8c94a', 6, 0.3, -1);
          break;
        case 'puffcloud':
          t.burst(x, y, z, 18, '#ffffff', 4, 0.3, -1);
          break;
        case 'trick':
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.1, 2);
          break;
        case 'point':
        case 'final':
          all.cheer(e.kind === 'final' ? 9 : 3);
          for (let i = 0; i < 60; i++) t.burst(x + (Math.random() - 0.5) * 8, 4 + Math.random() * 2, z + (Math.random() - 0.5) * 5, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    suit: (p) => (g.together ? TEAMS[p.who.team].hex : p.who.color),
    dizzy: (p) => (p as Rikishi).dizzy > 0 || ((p as Rikishi).where === 'fall' && p.y < -LOW + 0.1),
  };

  /** Puts the suit around the body, wherever that is. */
  function dress(p: Rikishi, i: number, part: number, time: number) {
    const { o, knot } = suits[i]!;
    const at = p.body.p.map((x, k) => p.body.was[k]! + (x - p.body.was[k]!) * part);
    const { hip, chest, up, front, right } = frameOf(at);
    basis.makeBasis(v(front), v(up), v(right));
    o.quaternion.setFromRotationMatrix(basis);
    o.position.copy(v(hip)).lerp(v(chest), 0.5);
    // It wobbles.
    const w = Math.sin(time * 16 + i) * Math.min(0.06, Math.hypot(p.vx, p.vz) * 0.008);
    const fat = 1.12 + g.load(p) * 0.1;
    o.scale.set(fat + w, 1.12 - w, fat + w);
    o.visible = knot.visible = p.trick?.kind !== 'tauchen';
    limb(p, 'head', part, knot.position);
    // The knot sits on the head, and that leans with the neck.
    const neck = knot.position.clone().sub(v(chest)).normalize();
    knot.quaternion.setFromUnitVectors(v(up).normalize().lengthSq() ? v(up) : UP, neck).multiply(o.quaternion);
  }
}
