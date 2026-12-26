import * as THREE from 'three';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { ARC, BEHIND, HOOP, RADIUS, RIM, type Baller, type Basketball } from './basket.ts';
import { crowd } from './crowd.ts';
import { flat, limb, mood, paint, TAN, TEAMS, type Show, type Tools } from './show.ts';

const [RED, BLUE] = [TEAMS[0].hex, TEAMS[1].hex];

/** A cage between the houses, in the evening sun. */
export function cage(g: Basketball, t: Tools): Show {
  const group = new THREE.Group();
  const rng = dice(7);
  const all = mood();
  const { long, wide } = g;

  // Asphalt, and a court somebody has painted
  const grain = picture(256, 256, (c) => {
    c.fillStyle = '#6b6f86';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? '#7d819a66' : '#5a5e7466';
      c.fillRect(rng() * 256, rng() * 256, 1 + rng() * 3, 1 + rng() * 3);
    }
  }, [18, 12]);
  add(group, flat(new THREE.PlaneGeometry(130, 80)), mat('#ffffff', { map: grain, roughness: 0.95 }), 0, -0.04, 0, false).receiveShadow = true;
  add(group, flat(new THREE.PlaneGeometry(long * 2, wide * 2)), mat('#2f8f9d', { roughness: 0.8 }), 0, 0, 0, false).receiveShadow = true;
  const lines = mat('#fff6df', { roughness: 0.7 });
  const strip = (w: number, d: number, x: number, z: number) => add(group, flat(new THREE.PlaneGeometry(w, d)), lines, x, 0.014, z, false);
  for (const z of [-1, 1]) strip(long * 2, 0.12, 0, z * (wide - 0.1));
  for (const x of [-1, 0, 1]) strip(0.12, wide * 2, x * (long - 0.1), 0);
  add(group, flat(new THREE.CircleGeometry(1.7, 40)), mat('#ffb03a', { roughness: 0.8 }), 0, 0.008, 0, false).receiveShadow = true;
  add(group, flat(new THREE.RingGeometry(1.64, 1.76, 48)), lines, 0, 0.016, 0, false);
  for (const k of [-1, 1]) {
    const x = k * (long - BEHIND);
    // The half circle for three points ends at the fence; it is where the rules say.
    const s = new THREE.Shape();
    const e = wide - 0.16;
    const inner: [number, number][] = [];
    const outer: [number, number][] = [];
    for (let i = 0; i <= 60; i++) {
      const a = Math.PI / 2 + (i / 60) * Math.PI;
      for (const [r, to] of [[ARC - 0.06, inner], [ARC + 0.06, outer]] as const) {
        const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
        if (Math.abs(pz) < e) to.push([px, pz]);
      }
    }
    [...outer, ...inner.reverse()].forEach(([px, pz], i) => (i ? s.lineTo(px * k, pz) : s.moveTo(px * k, pz)));
    const arc = add(group, flat(new THREE.ShapeGeometry(s)), mat('#fff6df', { roughness: 0.7, side: THREE.DoubleSide }), x, 0.016, 0, false);
    arc.castShadow = false;
    add(group, flat(new THREE.PlaneGeometry(4.6, 3.6)), mat(k < 0 ? RED : BLUE, { roughness: 0.8 }), k * (long - 2.42), 0.008, 0, false).receiveShadow = true;
    strip(0.12, 3.6, k * (long - 4.7), 0);
    for (const z of [-1.8, 1.8]) strip(4.6, 0.12, k * (long - 2.4), z);
  }

  // The fence, low in front so that nobody is hidden
  const wire = picture(64, 64, (c) => {
    c.strokeStyle = '#eef2ff';
    c.lineWidth = 6;
    c.beginPath();
    for (const [a, b, d, e] of [[0, 0, 64, 64], [64, 0, 0, 64]] as const) {
      c.moveTo(a, b);
      c.lineTo(d, e);
    }
    c.stroke();
  }, [1, 1]);
  const fence = (w: number, tall: number, x: number, z: number, turn: number) => {
    const m = wire.clone();
    m.repeat.set(w * 1.5, tall * 1.5);
    const o = add(group, new THREE.PlaneGeometry(w, tall), new THREE.MeshStandardMaterial({ map: m, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }), x, tall / 2, z, false);
    o.rotation.y = turn;
  };
  const steel = mat('#46507a', { roughness: 0.4 });
  const [L, W] = [long + 0.25, wide + 0.25];
  fence(L * 2, 2.6, 0, -W, 0);
  add(group, new THREE.CylinderGeometry(0.06, 0.06, L * 2, 8).rotateZ(Math.PI / 2), steel, 0, 2.6, -W);
  for (const k of [-1, 1]) {
    fence(W * 2, 2.6, k * L, 0, Math.PI / 2);
    add(group, new THREE.CylinderGeometry(0.06, 0.06, W * 2, 8).rotateX(Math.PI / 2), steel, k * L, 2.6, 0);
    for (const z of [-W, 0, W]) add(group, new THREE.CylinderGeometry(0.08, 0.08, 2.7, 10), steel, k * L, 1.35, z);
    add(group, new THREE.CylinderGeometry(0.08, 0.08, 2.7, 10), steel, k * L * 0.5, 1.35, -W);
  }
  add(group, box(L * 2, 0.3, 0.2, 0.05), mat('#ffb03a'), 0, 0.15, W);

  // Hoops
  const cord = picture(64, 64, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(64, 64);
    c.moveTo(64, 0);
    c.lineTo(0, 64);
    c.stroke();
  }, [9, 3]);
  const nets: THREE.Mesh[] = [];
  const hoops = [-1, 1].map((k) => {
    const o = new THREE.Group();
    o.position.x = k * (long - BEHIND);
    add(o, new THREE.CylinderGeometry(0.13, 0.16, HOOP + 0.6, 16), steel, k * (BEHIND - 0.25), (HOOP + 0.6) / 2, 0);
    add(o, box(0.95, 0.12, 0.12, 0.04), steel, k * 1.05, HOOP + 0.45, 0);
    add(o, box(0.1, 1.35, 2.1, 0.04), mat('#fffdf6', { roughness: 0.4 }), k * 0.62, HOOP + 0.5, 0);
    for (const [h, w, y, z] of [[0.09, 0.95, 0.75, 0], [0.09, 0.95, 0.16, 0], [0.66, 0.09, 0.46, -0.44], [0.66, 0.09, 0.46, 0.44]] as const) add(o, new THREE.BoxGeometry(0.03, h, w), mat(k < 0 ? RED : BLUE), k * 0.56, HOOP + y, z, false);
    add(o, new THREE.TorusGeometry(RIM, 0.05, 10, 36).rotateX(Math.PI / 2), mat('#ff6a2b', { roughness: 0.35 }), 0, HOOP, 0);
    add(o, box(0.2, 0.08, 0.2, 0.03), mat('#ff6a2b'), k * 0.52, HOOP, 0);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(RIM, RIM * 0.62, 0.62, 20, 1, true).translate(0, -0.31, 0), new THREE.MeshStandardMaterial({ map: cord, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }));
    net.position.y = HOOP;
    o.add(net);
    nets.push(net);
    group.add(o);
    return o;
  });

  const fans = crowd(group, long + 0.5, -wide - 2.2, ['#8d6bd1', '#ff8a5c'], rng);

  // Houses with lit windows
  const wall = (base: string) => picture(128, 256, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 128, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      c.fillStyle = rng() < 0.6 ? '#ffe08a' : '#00000038';
      c.fillRect(9 + x * 30, 10 + y * 31, 19, 19);
    }
  });
  const fronts = ['#c4567a', '#7a58b8', '#4e68b8', '#d97758'].map((c) => mat('#ffffff', { map: wall(c), roughness: 0.9 }));
  const roof = mat('#3f3a66');
  for (let i = 0; i < 15; i++) {
    const [w, tall] = [5.5 + rng() * 2, 9 + rng() * 11];
    const [x, z] = [(i - 7) * 7.2, -wide - 14 - rng() * 5 - (i % 2) * 5];
    add(group, new THREE.BoxGeometry(w, tall, 5), [fronts[i % 4]!, fronts[i % 4]!, roof, roof, fronts[i % 4]!, fronts[i % 4]!], x, tall / 2, z, false);
    if (i % 3 === 0) {
      add(group, new THREE.CylinderGeometry(0.9, 0.9, 1.6, 14), mat('#a8693a'), x, tall + 1.2, z, false);
      add(group, new THREE.ConeGeometry(1.05, 0.8, 14), roof, x, tall + 2.4, z, false);
    }
  }
  add(group, new THREE.CircleGeometry(7, 48), new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: false }), 17, 15, -70, false);
  // Lamps, and what stands around
  for (const k of [-1, 1]) {
    const x = k * (long + 2.2);
    add(group, new THREE.CylinderGeometry(0.1, 0.13, 7, 12), steel, x, 3.5, -wide);
    add(group, box(1.5, 0.22, 0.6, 0.08), steel, x - k * 0.6, 7, -wide);
    add(group, box(1.2, 0.08, 0.45, 0.03), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), x - k * 0.65, 6.86, -wide, false);
    add(group, new THREE.CylinderGeometry(0.42, 0.36, 1.1, 18), mat('#5fae6b'), x + k * 0.6, 0.55, 1.8);
    add(group, new THREE.CylinderGeometry(0.46, 0.46, 0.12, 18), steel, x + k * 0.6, 1.14, 1.8);
    add(group, new THREE.CylinderGeometry(0.2, 0.24, 0.9, 14), mat('#ff5a47'), x - k * 0.7, 0.45, 4);
    add(group, new THREE.SphereGeometry(0.22, 14, 10), mat('#ff5a47'), x - k * 0.7, 0.92, 4);
  }

  // The ball
  const skin = picture(256, 128, (c) => {
    c.fillStyle = '#f5832a';
    c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#3a2016';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(0, 64);
    c.lineTo(256, 64);
    for (const x of [0, 64, 128, 192, 256]) {
      c.moveTo(x, 0);
      c.lineTo(x, 128);
    }
    c.stroke();
  });
  const ball = add(group, new THREE.SphereGeometry(RADIUS, 28, 20), new THREE.MeshStandardMaterial({ map: skin, roughness: 0.6 }));
  const mark = add(group, flat(new THREE.RingGeometry(0.2, 0.3, 28)), paint('#ffffff', { opacity: 0.6 }), 0, 0.03, 0, false);

  const target = new THREE.Group();
  const inner = new THREE.Mesh(flat(new THREE.RingGeometry(0.62, 0.76, 40)), paint('#ffffff'));
  const closing = new THREE.Mesh(flat(new THREE.RingGeometry(0.9, 1, 48)), paint('#ffffff'));
  target.add(inner, closing);
  group.add(target);
  const water = add(group, flat(new THREE.CircleGeometry(1.15, 36)), mat('#7fd0ff', { roughness: 0.05, transparent: true, opacity: 0.8 }), 0, 0.022, 0, false);
  water.scale.z = 0.8;
  const stink = new THREE.Group();
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  for (let k = 0; k < 8; k++) stink.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), fog).translateX(Math.cos(k * 2.4) * k * 0.16).translateY((k % 3) * 0.35).translateZ(Math.sin(k * 2.4) * k * 0.16));
  group.add(stink);

  const shiver = [0, 0];
  const hand = new THREE.Vector3();
  let look = 0;
  return {
    group,
    light: { sky: '#ff9f7a', fog: ['#ffb596', 45, 130], sun: '#ffe2bd', power: 2.5, ground: '#8a6fae', soft: 1.05, from: [-11, 20, 13], reach: long + 3 },
    view(aspect) {
      look += (g.ball.x - look) * 0.04;
      return { x: look * 0.1, y: 1.35, z: 0, d: (long * 0.95) / (TAN * aspect) + wide * 0.8, pitch: 0.44, swing: -0.06 };
    },
    update(dt, time, part) {
      fans(all.tick(dt), time);
      const b = g.ball;
      const at = (now: number, was: number) => (Math.abs(now - was) > 1.5 ? now : was + (now - was) * part);
      ball.position.set(at(b.x, b.was[0]), at(b.y, b.was[1]), at(b.z, b.was[2]));
      const o = b.owner;
      if (o?.slam) {
        limb(o, 'handR', part, hand);
        ball.position.lerp(hand.setY(hand.y + 0.15), 0.7);
      }
      ball.rotation.x += dt * (b.vz * 1.5 + (o ? 3 : 0));
      ball.rotation.z -= dt * b.vx * 1.5;
      const far = 1 + Math.max(0, b.y - 1) * 0.35;
      mark.position.set(ball.position.x, 0.03, ball.position.z);
      mark.scale.setScalar(far);
      if ((b.shot?.grade === 2 || o?.slam) && Math.random() < dt * 60) t.burst(ball.position.x, ball.position.y, ball.position.z, 1, Math.random() < 0.5 ? '#ff8a2e' : '#ffc928', 0.8, 0.2, -1);
      for (const p of g.players) {
        // Someone who is hot burns a little.
        if (g.hot(p) && Math.random() < dt * 16) t.burst(p.x, p.y + 0.3 + Math.random() * 1.4, p.z, 1, Math.random() < 0.5 ? '#ff6a2b' : '#ffc928', 0.7, 0.15, -3);
        if (p.trick && Math.random() < dt * 40) t.burst(p.x, 0.2, p.z, 1, '#c9c4d8', 2.5, 0.16, 5);
      }
      const s = b.to && !o ? g.due(b.to) : null;
      target.visible = g.phase === 'play' && s !== null;
      if (b.to && s !== null) {
        target.position.set(b.to.x, 0.05, b.to.z);
        const now = s < 0.16;
        for (const m of [inner, closing]) (m.material as THREE.MeshBasicMaterial).color.set(now ? '#ffffff' : TEAMS[b.to.who.team].hex);
        closing.scale.setScalar(0.76 + Math.max(0, s - 0.05) * 2.4);
        inner.scale.setScalar(now ? 1.2 : 1);
      }
      hoops.forEach((h, i) => {
        h.position.z = g.shift;
        shiver[i] = Math.max(0, shiver[i]! - dt * 1.6);
        nets[i]!.scale.set(1 - shiver[i]! * 0.2, 1 + Math.sin(time * 26) * shiver[i]! * 0.35, 1 - shiver[i]! * 0.2);
        h.rotation.z = Math.sin(time * 34) * shiver[i]! * 0.02;
      });
      water.visible = !!g.puddle;
      if (g.puddle) water.position.set(g.puddle.x, 0.022, g.puddle.z);
      stink.visible = !!g.cloud;
      if (g.cloud) stink.position.set(g.cloud.side * (long - BEHIND), HOOP - 0.3, g.shift);
      stink.rotation.y = time * 0.5;
      const aims = g.phase === 'play' ? g.players.find((p) => p.power !== null && p.power > 0.18) : undefined;
      t.meter(aims ?? null, aims ? g.bar(aims) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'shoot':
          if (e.size > 1.1) t.burst(x, y, z, 10, '#ffc928', 4, 0.1);
          break;
        case 'steal':
          t.burst(x, 1, z, 8, '#ffc928', 5, 0.1);
          break;
        case 'block':
          t.burst(x, y, z, 16, '#ffffff', 7, 0.13);
          all.cheer(1.5);
          t.shake(0.3);
          break;
        case 'dunk':
          t.burst(x, y, z, 30, '#ff8a2e', 9, 0.18);
          t.ring(x, 0, z, 2.4, '#ffc928');
          t.shake(0.9);
          break;
        case 'rim':
          shiver[x > 0 ? 1 : 0] = 0.5;
          break;
        case 'fence':
          t.burst(x, y, z, 6, '#dfe6f5', 4, 0.07);
          break;
        case 'bump':
        case 'trip':
          t.burst(x, 0.5, z, 14, '#c9c4d8', 6, 0.15);
          t.shake(0.25);
          break;
        case 'slip':
          t.burst(x, 0.2, z, 22, '#7fd0ff', 6, 0.13);
          break;
        case 'spray':
          t.burst(x, 1.6, z, 24, '#8fdcff', 8, 0.14);
          break;
        case 'cloud':
          t.burst(x, 1, z, 24, '#a8c94a', 4, 0.3, -1);
          break;
        case 'puffcloud':
          t.burst(x, y, z, 20, '#ffffff', 4, 0.3, -1);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'hot':
          t.burst(x, 1.2, z, 24, '#ff6a2b', 6, 0.18, -2);
          break;
        case 'goal':
          shiver[x > 0 ? 1 : 0] = 1;
          all.cheer(2.4);
          for (let i = 0; i < 30; i++) t.burst(x, HOOP, z, 1, ['#ffffff', g.goal ? TEAMS[g.goal.team].hex : '#ffc928'][i % 2]!, 7, 0.14, 9);
          break;
        case 'final':
          all.cheer(9);
          for (let i = 0; i < 90; i++) t.burst((Math.random() - 0.5) * 20, 4 + Math.random() * 3, (Math.random() - 0.5) * 8, 1, [RED, '#ffc928', BLUE, '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    dizzy: (p) => (p as Baller).state === 'down',
  };
}
