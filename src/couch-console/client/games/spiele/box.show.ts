import * as THREE from 'three';
import { h, pawnHex } from '../../lib/dom.ts';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { FULL, BOUTS, GAP, RING, type Boxer, type Boxing } from './box.ts';
import { crowd } from './crowd.ts';
import { flat, limb, mood, TAN, TEAMS, type Show, type Tools } from './show.ts';

const LOW = -1;

/** A hall with as many rings as there are fights. */
export function hall(g: Boxing, t: Tools): Show {
  const group = new THREE.Group();
  const rng = dice(5);
  const all = mood();
  const rings = g.bouts.length;
  const cols = rings === 1 ? 1 : 2;
  const rows = Math.ceil(rings / cols);
  const half = ((cols - 1) * GAP[0]) / 2 + RING;
  const deep = ((rows - 1) * GAP[1]) / 2 + RING;

  const planks = picture(256, 256, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ['#4b2a6e', '#53307a', '#472768', '#502d74'][i % 4]!;
      c.fillRect(0, i * 32, 256, 31);
    }
  }, [10, 10]);
  add(group, flat(new THREE.PlaneGeometry(110, 80)), mat('#ffffff', { map: planks, roughness: 0.6 }), 0, LOW, 0, false).receiveShadow = true;
  const wall = -deep - 9;
  add(group, new THREE.PlaneGeometry(110, 34), mat('#3a1f58'), 0, 10, wall, false);
  // Flags on the wall
  for (let i = 0; i < 9; i++) {
    const [w, tall] = [2.6, 4.2 + (i % 2) * 0.8];
    add(group, box(w, tall, 0.1, 0.05), mat([TEAMS[0].hex, '#ffc928', TEAMS[1].hex, '#a5d93f'][i % 4]!), (i - 4) * 5, 8.4 - tall / 2, wall + 0.2, false);
    add(group, new THREE.CircleGeometry(0.75, 28), mat('#fffdf6'), (i - 4) * 5, 7, wall + 0.3, false);
  }
  const fans = crowd(group, half + 5, -deep - 3, ['#7f4a99', '#6b3a86'], rng, LOW);

  // Lamps over every ring; their light is the sun of the stage.
  const lamps: THREE.MeshBasicMaterial[] = [];
  const steel = mat('#2a1a3d', { roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * (half / 2 + 1);
    add(group, new THREE.CylinderGeometry(0.35, 0.6, 0.7, 20), steel, x, 9.2, wall + 3, false);
    const glow = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
    lamps.push(glow);
    add(group, new THREE.SphereGeometry(0.48, 20, 12), glow, x, 8.85, wall + 3, false);
  }

  const canvas = mat('#f7ecd3', { roughness: 0.9 });
  const skirt = mat('#e6295c');
  const gold = mat('#ffc928', { roughness: 0.35 });
  const places = g.bouts.map((b) => {
    const at = new THREE.Group();
    at.position.set(b.x, 0, b.z);
    group.add(at);
    const wide = RING * 2 + 1.1;
    add(at, box(wide, 1, wide, 0.14), skirt, 0, -0.56, 0);
    add(at, box(wide - 0.2, 0.1, wide - 0.2, 0.04), canvas, 0, -0.05, 0);
    add(at, flat(new THREE.RingGeometry(1.15, 1.3, 48)), mat('#ff8a5c'), 0, 0.012, 0, false);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const c = mat(z < 0 ? TEAMS[x < 0 ? 0 : 1].hex : '#fffdf6');
      add(at, new THREE.CylinderGeometry(0.12, 0.12, 1.95, 18), c, x * RING, 0.97, z * RING);
      add(at, new THREE.SphereGeometry(0.18, 18, 14), gold, x * RING, 2, z * RING);
      add(at, box(0.3, 1.3, 0.3, 0.12), c, x * (RING - 0.14), 1.05, z * (RING - 0.14)).rotation.y = Math.PI / 4;
    }
    // The ropes swing when someone falls into them.
    const ropes: THREE.Mesh[] = [];
    [0.55, 1.1, 1.65].forEach((y, i) => {
      const c = mat(['#fffdf6', TEAMS[0].hex, TEAMS[1].hex][i]!, { roughness: 0.5 });
      for (const k of [-1, 1]) {
        ropes.push(add(at, new THREE.CylinderGeometry(0.04, 0.04, RING * 2, 8).rotateZ(Math.PI / 2), c, 0, y, k * RING));
        ropes.push(add(at, new THREE.CylinderGeometry(0.04, 0.04, RING * 2, 8).rotateX(Math.PI / 2), c, k * RING, y, 0));
      }
    });
    const banana = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const skin = add(banana, new THREE.SphereGeometry(0.1, 10, 8), mat('#ffd93b'), Math.cos(i * 1.57) * 0.16, 0.06, Math.sin(i * 1.57) * 0.16);
      skin.scale.set(2.4, 0.5, 0.8);
      skin.rotation.y = -i * 1.57;
    }
    add(banana, new THREE.CylinderGeometry(0.04, 0.06, 0.16, 8), mat('#8a6a1f'), 0, 0.16, 0);
    banana.visible = false;
    at.add(banana);
    return { at, ropes, banana, swing: 0, sign: t.label('duel', b.x, -0.5, b.z + RING + 0.55), shown: '' };
  });

  const gloves = g.players.map((p) => (['handL', 'handR'] as const).map((n) => {
    const o = new THREE.Group();
    const color = g.together ? TEAMS[p.who.team].hex : pawnHex(p.who.color);
    const skin = mat(new THREE.Color(color).multiplyScalar(0.8), { roughness: 0.25 });
    add(o, new THREE.SphereGeometry(0.27, 22, 16), skin);
    add(o, new THREE.SphereGeometry(0.12, 14, 10), skin, 0.08, 0.1, n === 'handL' ? 0.22 : -0.22);
    add(o, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18).rotateZ(Math.PI / 2), mat('#fffdf6'), -0.24, 0, 0);
    group.add(o);
    return { o, n, size: 1 };
  }));
  const light: Show['light'] = { sky: '#2a1442', fog: ['#2a1442', 45, 100], sun: '#fff2da', power: 2.8, ground: '#8a5aa8', soft: 1, from: [-7, 20, 11], reach: Math.max(half, deep) + 3 };
  const hand = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  let bright = 1;

  return {
    group,
    light,
    view(aspect) {
      const pitch = rows > 1 ? 0.62 : cols > 1 ? 0.4 : 0.32;
      const high = (Math.sin(pitch) * (deep * 2 + 1) + 3.4) / 2 / TAN;
      const [a, b] = g.bouts[0]!.pair;
      return { x: rings === 1 ? (a.x + b.x) * 0.12 : 0, y: rows > 1 ? -0.4 : 0.7, z: 0, d: Math.max((half + 1.2) / (TAN * aspect) + deep, high) * 1.06, pitch, swing: rings === 1 ? -0.16 : -0.05 };
    },
    update(dt, time, part) {
      bright += ((g.dark > 0 ? 0.06 : 1) - bright) * Math.min(1, dt * 9);
      light.power = 2.8 * bright;
      light.soft = 0.12 + 0.88 * bright;
      for (const m of lamps) m.color.set('#fff3c4').multiplyScalar(0.12 + bright * 0.88);
      fans(all.tick(dt), time);
      g.bouts.forEach((b, i) => {
        const r = places[i]!;
        r.swing = Math.max(0, r.swing - dt * 2);
        r.ropes.forEach((o, k) => (o.position.y = [0.55, 1.1, 1.65][Math.floor(k / 4)]! + Math.sin(time * 38 + k) * r.swing * 0.06));
        r.banana.visible = !!b.banana;
        if (b.banana) r.banana.position.set(b.banana.x - b.x, 0, b.banana.z - b.z);
        const key = `${b.points}|${b.pair.map((p) => p.who.id)}`;
        if (key === r.shown) return;
        r.shown = key;
        r.sign.replaceChildren(...b.pair.map((p, k) => h('b', { style: { '--pawn': pawnHex(p.who.color) } }, String(b.points[k]))));
      });
      g.players.forEach((p, i) => {
        for (const [k, u] of gloves[i]!.entries()) {
          u.o.visible = !!p.bout;
          if (!p.bout) continue;
          limb(p, u.n, part, hand);
          limb(p, k ? 'elbowR' : 'elbowL', part, elbow);
          const [dx, dy, dz] = [hand.x - elbow.x, hand.y - elbow.y, hand.z - elbow.z];
          const l = Math.hypot(dx, dy, dz) || 1;
          const load = p.punch?.hit === false ? g.load(p) : 0;
          u.size += ((p.giant > 0 && k ? 2.3 : 1) + (k ? load * 0.75 : 0) - u.size) * Math.min(1, dt * 10);
          u.o.scale.setScalar(u.size);
          u.o.position.set(hand.x + (dx / l) * 0.1 * u.size, hand.y + (dy / l) * 0.1, hand.z + (dz / l) * 0.1 * u.size);
          u.o.rotation.set(0, -Math.atan2(dz, dx), Math.asin(dy / l), 'YXZ');
        }
        if (p.confused > 0 && Math.random() < dt * 14) t.burst(p.x, 1.2 + Math.random(), p.z, 1, '#a8c94a', 1, 0.2, -1);
        // A charged fist can be seen from afar.
        const load = p.punch?.hit === false ? g.load(p) : 0;
        if (load > 0.15 && Math.random() < dt * 50 * load) {
          limb(p, 'handR', part, hand);
          t.burst(hand.x, hand.y, hand.z, 1, load >= FULL ? '#ff6a2b' : '#ffc928', 1.2, 0.1 + load * 0.08, -2);
        }
        // Whoever strikes back now hits twice as hard: it glows.
        if (p.counter > 0 && Math.random() < dt * 30) t.burst(p.x, 0.4 + Math.random() * 1.6, p.z, 1, '#ffc928', 1.4, 0.09, -2);
      });
      const own = rings === 1 && g.phase === 'box' ? g.players.find((p) => p.who.id > 0 && p.punch?.held && p.punch.load > 0) : undefined;
      t.meter(own ?? null, own ? g.load(own) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'hit':
          t.burst(x, y, z, 6, '#fff3c4', 5, 0.1);
          break;
        case 'wham':
          t.burst(x, y, z, 16, '#ffc928', 8, 0.14);
          if (rings < 3) t.shake(0.4);
          all.cheer(0.7);
          break;
        case 'loaded':
          t.ring(x, y - 0.6, z, 1.1, '#ff6a2b');
          break;
        case 'combo':
          t.burst(x, y - 0.8, z, 26, '#ff8cc0', 8, 0.15);
          t.ring(x, 0, z, 2, '#ff8cc0');
          all.cheer(1.5);
          break;
        case 'parry':
          t.burst(x, y, z, 16, '#8fdcff', 7, 0.12);
          t.ring(x, y - 0.4, z, 1.5, '#8fdcff');
          break;
        case 'crack':
          t.burst(x, y, z, 14, '#ffffff', 6, 0.13);
          break;
        case 'down':
        case 'slip':
          t.ring(x, 0, z, 1.8, '#fffdf6');
          t.shake(rings < 3 ? 0.8 : 0.3);
          all.cheer(2);
          break;
        case 'out':
          all.cheer(3);
          break;
        case 'ropes': {
          const at = g.bouts.findIndex((b) => Math.abs(b.x - x) < RING && Math.abs(b.z - z) < RING);
          if (places[at]) places[at]!.swing = 1;
          break;
        }
        case 'spray':
          t.burst(x, 1.6, z, 30, '#8fdcff', 8, 0.14);
          break;
        case 'cloud':
          t.burst(x, 1, z, 34, '#a8c94a', 4, 0.32, -1);
          break;
        case 'puffcloud':
        case 'dig':
          t.burst(x, 0.8, z, 20, '#ffffff', 4, 0.24, 2);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'final':
          all.cheer(3);
          if (g.round === BOUTS - 1) for (let i = 0; i < 90; i++) t.burst((Math.random() - 0.5) * half * 2.4, 4 + Math.random() * 3, (Math.random() - 0.5) * deep * 2, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    suit: (p) => (g.together ? TEAMS[p.who.team].hex : p.who.color),
    hidden: (p) => !(p as Boxer).bout,
    dizzy: (p) => {
      const b = p as Boxer;
      return (b.state === 'down' && !b.slip) || b.stun > 0.5 || b.confused > 0;
    },
  };
}
