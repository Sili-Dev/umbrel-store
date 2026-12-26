import * as THREE from 'three';
import { add, box, dice, mat } from '../wrestle/kit.ts';
import { flat, limb, mood, span, TAN, TEAMS, type Show, type Tools } from './show.ts';
import { COLD, FROZEN, HANDS, high, RADIUS, type Snowfight, type Thrower } from './snow.ts';

const [RED, BLUE] = [TEAMS[0].hex, TEAMS[1].hex];
const MANY = 60;

/** A clearing in a village at night, with lights and a lot of snow. */
export function village(g: Snowfight, t: Tools): Show {
  const group = new THREE.Group();
  const rng = dice(9);
  const all = mood();
  const { long, wide } = g;
  const snow = mat('#a9bbea', { roughness: 0.95 });
  const white = mat('#ffffff', { roughness: 0.9 });
  const heap = mat('#c6d3f6', { roughness: 0.95 });
  const coal = mat('#22303a');
  const carrot = mat('#ff8a2e');
  add(group, flat(new THREE.PlaneGeometry(150, 90)), snow, 0, -0.03, 0, false).receiveShadow = true;
  // Trodden snow, and whose half it is
  for (const k of [-1, 1]) add(group, flat(new THREE.PlaneGeometry(long - 0.1, wide * 2)), mat(k < 0 ? '#c0a9d2' : '#93b4ec', { roughness: 0.95 }), (k * long) / 2, 0, 0, false).receiveShadow = true;
  add(group, flat(new THREE.PlaneGeometry(0.14, wide * 2)), mat('#ffc928'), 0, 0.012, 0, false);
  // Heaps around it
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const [x, z] = [Math.max(-1, Math.min(1, Math.cos(a) * 1.35)) * (long + 0.75), Math.max(-1, Math.min(1, Math.sin(a) * 1.35)) * (wide + 0.7)];
    add(group, new THREE.SphereGeometry(0.6 + rng() * 0.35, 14, 10), heap, x, z > 0 ? -0.25 : -0.05, z).scale.y = 0.7;
  }

  // Huts with warm windows
  const glow = new THREE.MeshBasicMaterial({ color: '#ffd56b' });
  const wood = [mat('#a3603a'), mat('#8a4f33'), mat('#b87446')];
  for (const [i, x] of [-15, -8.5, -1.5, 5.5, 12.5].entries()) {
    const o = new THREE.Group();
    o.position.set(x, 0, -wide - 6 - (i % 2) * 1.8);
    add(o, box(4.4, 2.8, 3.4, 0.08), wood[i % 3]!, 0, 1.4, 0);
    const roof = new THREE.Shape([new THREE.Vector2(-2.8, 0), new THREE.Vector2(2.8, 0), new THREE.Vector2(0, 2.2)]);
    add(o, new THREE.ExtrudeGeometry(roof, { depth: 4, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 3 }), heap, 0, 2.75, -2);
    add(o, box(0.6, 1.4, 0.6, 0.05), mat('#c65b4a'), 1.4, 4.4, 0);
    for (const k of [-1.2, 1.2]) add(o, box(0.95, 0.95, 0.08, 0.04), glow, k, 1.6, 1.72, false);
    add(o, box(0.85, 1.7, 0.1, 0.04), mat(['#ff5a47', '#4f97ff', '#5fae6b'][i % 3]!), 0, 0.85, 1.72);
    group.add(o);
  }
  const green = [mat('#2a7a63'), mat('#236a58')];
  for (const [x, z, s] of [[-long - 3.4, -5, 1.2], [-long - 5.5, -1, 1.4], [-long - 4, 3.5, 1.05], [long + 3.4, -5, 1.25], [long + 5.6, -1.5, 1.45], [long + 4, 3.4, 1.05], [-19, -15, 1.9], [-5, -17, 2], [9, -17, 1.8], [20, -15, 2]] as const) {
    const o = new THREE.Group();
    o.position.set(x, 0, z);
    o.scale.setScalar(s);
    add(o, new THREE.CylinderGeometry(0.2, 0.28, 1, 10), wood[1]!, 0, 0.5, 0);
    for (let i = 0; i < 3; i++) {
      add(o, new THREE.ConeGeometry(1.5 - i * 0.35, 1.6, 12), green[i % 2]!, 0, 1.6 + i * 0.95, 0);
      add(o, new THREE.ConeGeometry(0.95 - i * 0.2, 0.8, 12), heap, 0, 2.06 + i * 0.95, 0, false);
    }
    group.add(o);
  }
  for (const [x, z, r] of [[-34, -50, 19], [-8, -58, 24], [24, -52, 21], [50, -56, 22], [-58, -56, 22]] as const) {
    add(group, new THREE.ConeGeometry(r, r * 0.95, 7), mat('#6a7fc0', { flatShading: true }), x, r * 0.4, z, false);
    add(group, new THREE.ConeGeometry(r * 0.43, r * 0.41, 7), mat('#e6edff', { flatShading: true }), x, r * 0.68, z, false);
  }
  add(group, new THREE.CircleGeometry(3.2, 40), new THREE.MeshBasicMaterial({ color: '#fff7d6', fog: false }), -17, 21, -68, false);
  // Lights on a string above it all
  const bulbs: THREE.Mesh[] = [];
  const colors = ['#ffc928', '#ff5a47', '#6fd3ff', '#a5d93f'].map((color) => new THREE.MeshBasicMaterial({ color }));
  const back = -wide - 1.9;
  const string: THREE.Vector3[] = [];
  for (let i = 0; i <= 28; i++) {
    const u = (i / 28) * 4;
    string.push(new THREE.Vector3((i / 28 - 0.5) * (long * 2 + 3), 3.5 - Math.sin((u % 1) * Math.PI) * 0.75, back));
    if (i % 7 === 0) add(group, new THREE.CylinderGeometry(0.07, 0.09, 3.6, 10), wood[1]!, string[i]!.x, 1.8, back);
  }
  add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(string), 100, 0.02, 5), coal, 0, 0, 0, false);
  string.forEach((p, i) => bulbs.push(add(group, new THREE.SphereGeometry(0.12, 12, 10), colors[i % 4]!, p.x, p.y - 0.13, p.z, false)));

  // Walls get lower with every hit
  const walls = g.walls.map((w) => {
    const o = new THREE.Group();
    o.position.set(w.x, 0, w.z);
    const m = mat('#dbe9ff', { roughness: 0.85 });
    const n = Math.round(Math.max(w.hx, w.hz) * 2 / 0.6);
    for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
      const at = ((i + 0.5) / n - 0.5) * Math.max(w.hx, w.hz) * 2;
      const [sx, sz] = w.hz > w.hx ? [w.hx * 2, (w.hz * 2) / n] : [(w.hx * 2) / n, w.hz * 2];
      add(o, box(sx * (0.96 + rng() * 0.1), 0.38, sz * 0.96, 0.1), (row + i) % 2 ? m : white, w.hz > w.hx ? 0 : at, 0.18 + row * 0.36, w.hz > w.hx ? at : 0);
    }
    group.add(o);
    return { o, tall: 1.1 };
  });

  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(RADIUS, 14, 10), white, MANY);
  balls.frustumCulled = false;
  balls.castShadow = true;
  group.add(balls);
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 220);
  const fall = Array.from({ length: 220 }, () => ({ x: (rng() - 0.5) * 46, y: rng() * 13, z: -14 + rng() * 24, s: 0.03 + rng() * 0.05, k: rng() * 6 }));
  flakes.frustumCulled = false;
  group.add(flakes);

  // Whoever is hit three times: snow around the body, the head looks out.
  const men = g.players.map((p) => {
    const o = new THREE.Group();
    const belly = add(o, new THREE.SphereGeometry(0.78, 24, 18), white);
    const chest = add(o, new THREE.SphereGeometry(0.56, 24, 18), white);
    const scarf = add(o, new THREE.TorusGeometry(0.4, 0.11, 10, 24).rotateX(Math.PI / 2), mat(TEAMS[p.who.team].hex));
    const front = new THREE.Group();
    for (const y of [-0.12, 0.1]) add(front, new THREE.SphereGeometry(0.06, 10, 8), coal, 0.55, y, 0, false);
    const arms = [-1, 1].map((k) => ({ k, m: add(o, new THREE.CylinderGeometry(0.03, 0.045, 1, 7), wood[1]!) }));
    const sun = add(o, flat(new THREE.RingGeometry(1.05, 1.25, 40, 1, 0, Math.PI * 2)), new THREE.MeshBasicMaterial({ color: '#ffc928' }), 0, 0.04, 0, false);
    o.add(front);
    group.add(o);
    const hand = add(group, new THREE.SphereGeometry(0.19, 14, 10), white);
    return { o, belly, chest, scarf, front, arms, sun, hand, grow: 0 };
  });

  // The big ball, and the snowman nobody has built
  const roller = add(group, new THREE.IcosahedronGeometry(1, 3), mat('#ffffff', { flatShading: true }));
  const giant = new THREE.Group();
  add(giant, new THREE.SphereGeometry(0.95, 24, 18), white, 0, 0.75, 0);
  add(giant, new THREE.SphereGeometry(0.68, 24, 18), white, 0, 1.85, 0);
  add(giant, new THREE.SphereGeometry(0.5, 24, 18), white, 0, 2.7, 0);
  add(giant, new THREE.ConeGeometry(0.11, 0.55, 12).rotateZ(-Math.PI / 2), carrot, 0.68, 2.7, 0);
  for (const z of [-0.18, 0.18]) {
    add(giant, new THREE.SphereGeometry(0.075, 10, 8), coal, 0.43, 2.86, z, false);
    add(giant, box(0.06, 0.05, 0.24, 0.02), coal, 0.42, 3, z, false).rotation.x = Math.sign(z) * 0.5;
  }
  for (const y of [1.65, 1.9, 2.1]) add(giant, new THREE.SphereGeometry(0.07, 10, 8), coal, 0.65, y, 0, false);
  add(giant, new THREE.CylinderGeometry(0.62, 0.62, 0.07, 24), coal, 0, 3.12, 0);
  add(giant, new THREE.CylinderGeometry(0.38, 0.4, 0.55, 24), coal, 0, 3.4, 0);
  add(giant, new THREE.CylinderGeometry(0.41, 0.41, 0.12, 24), mat('#b086ff'), 0, 3.2, 0);
  const cloud = new THREE.Group();
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  for (let k = 0; k < 11; k++) cloud.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 2), fog).translateX(Math.cos(k * 2.4) * k * 0.17).translateY(0.4 + (k % 3) * 0.5).translateZ(Math.sin(k * 2.4) * k * 0.17));
  group.add(giant, cloud);

  const place = new THREE.Matrix4();
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  function dress(p: Thrower, i: number, dt: number, part: number) {
    const u = men[i]!;
    u.grow = p.frozen > 0 ? Math.min(1, u.grow + dt * 6) : 0;
    u.o.visible = u.grow > 0;
    limb(p, 'handR', part, a);
    u.hand.position.copy(a);
    u.hand.visible = g.phase !== 'over' && p.balls > 0 && p.frozen <= 0 && p.state === 'free' && !p.trick && !p.act;
    // Held long enough it gets bigger.
    u.hand.scale.setScalar(p.power !== null ? 1 + g.bar(p) * 0.6 : p.duck !== null ? 0.7 + p.form * 0.5 : 0.85);
    if (!u.o.visible) return;
    limb(p, 'hipL', part, a).add(limb(p, 'hipR', part, b)).multiplyScalar(0.5);
    limb(p, 'shoulderL', part, b).add(limb(p, 'shoulderR', part, new THREE.Vector3())).multiplyScalar(0.5);
    const s = u.grow * (1 - p.thaw * 0.35) * (0.8 + p.char.build.girth * 0.2);
    // It shakes shortly before it breaks.
    const shake = p.frozen < 1.2 || p.thaw > 0 ? Math.sin(g.time * 45) * 0.04 : 0;
    u.o.position.set(shake, 0, 0);
    u.belly.position.set(a.x, 0.55, a.z);
    u.belly.scale.setScalar(s);
    u.chest.position.set(b.x, Math.min(b.y - 0.12, 1.35), b.z);
    u.chest.scale.setScalar(s);
    u.scarf.position.set(b.x, b.y + 0.12, b.z);
    u.scarf.scale.setScalar(s);
    u.front.position.copy(u.chest.position);
    u.front.rotation.y = -p.heading;
    u.front.scale.setScalar(s);
    for (const { k, m } of u.arms) {
      const [x, z] = [-Math.sin(p.heading) * k, Math.cos(p.heading) * k];
      span(m, a.copy(u.chest.position).add(new THREE.Vector3(x * 0.4, 0, z * 0.4)), new THREE.Vector3(b.x + x * 1.2, b.y + 0.25, b.z + z * 1.2));
    }
    // How long still
    u.sun.position.set(p.x, 0.04, p.z);
    u.sun.scale.setScalar(0.85 + (p.frozen / FROZEN) * 0.5);
    (u.sun.material as THREE.MeshBasicMaterial).color.set(p.thaw > 0 ? '#ffc928' : '#8fdcff');
  }

  let look = 0;
  return {
    group,
    light: { sky: '#24357a', fog: ['#5870c4', 45, 130], sun: '#e8edff', power: 1.75, ground: '#7f90dc', soft: 0.85, from: [-9, 21, 12], reach: long + 3 },
    view(aspect) {
      const mid = g.players.reduce((n, p) => n + p.x, 0) / g.players.length;
      look += (mid - look) * 0.03;
      return { x: look * 0.1, y: 0.9, z: 0, d: (long * 0.95) / (TAN * aspect) + wide * 0.8, pitch: 0.52, swing: 0.05 };
    },
    update(dt, time, part) {
      const joy = all.tick(dt);
      bulbs.forEach((o, i) => o.scale.setScalar(0.85 + Math.max(0, Math.sin(time * (joy ? 12 : 2.5) + i * 1.7)) * 0.45));
      fall.forEach((f, i) => {
        f.y -= dt * (g.wind ? 3 : 0.9);
        f.z += g.wind * dt * 1.4;
        if (f.y < 0) f.y = 13;
        if (Math.abs(f.z + 2) > 12) f.z = -2 - Math.sign(f.z + 2) * 12;
        flakes.setMatrixAt(i, place.makeScale(f.s, f.s, f.s).setPosition(f.x + Math.sin(time * 0.7 + f.k) * 0.7, f.y, f.z));
      });
      flakes.instanceMatrix.needsUpdate = true;

      balls.count = Math.min(MANY, g.balls.length);
      g.balls.slice(0, MANY).forEach((k, i) => {
        const s = k.grade === 2 ? 1.5 : 1;
        const at = (now: number, was: number) => was + (now - was) * part;
        balls.setMatrixAt(i, place.makeScale(s, s, s).setPosition(at(k.x, k.was[0]), at(k.y, k.was[1]), at(k.z, k.was[2])));
        if (Math.random() < dt * (k.grade === 2 ? 60 : 14)) t.burst(k.x, k.y, k.z, 1, k.grade === 2 ? '#8fdcff' : '#ffffff', 0.5, k.grade === 2 ? 0.16 : 0.08, 1);
      });
      balls.instanceMatrix.needsUpdate = true;
      walls.forEach((u, i) => {
        const tall = high(g.walls[i]!);
        u.tall += (tall - u.tall) * (1 - Math.exp(-dt * 10));
        u.o.visible = u.tall > 0.04;
        u.o.scale.y = u.tall / 1.1;
      });
      g.players.forEach((p, i) => {
        dress(p, i, dt, part);
        if (p.duck !== null && p.balls < HANDS && Math.random() < dt * 18) t.burst(p.x + Math.cos(p.heading) * 0.5, 0.2, p.z + Math.sin(p.heading) * 0.5, 1, '#ffffff', 1.6, 0.1, 6);
        if (p.cold > 0 && p.cold < COLD && p.frozen <= 0 && Math.random() < dt * p.cold * 5) t.burst(p.x, p.y + 1.6, p.z, 1, '#bfe4ff', 0.8, 0.09, 2);
        if (p.trick && ['sturm', 'rutschen', 'tauchen'].includes(p.trick.kind) && Math.random() < dt * 50) t.burst(p.x, 0.3, p.z, 1, '#ffffff', 3, 0.2, 6);
      });
      const r = g.roller;
      roller.visible = !!r;
      if (r) {
        roller.position.set(r.x, r.size * 0.92, r.z);
        roller.scale.setScalar(r.size);
        roller.rotation.x += (r.dir * dt * 3.4) / r.size;
        if (Math.random() < dt * 30) t.burst(r.x, 0.2, r.z, 1, '#ffffff', 3, 0.18, 6);
      }
      const s = g.snowman;
      giant.visible = !!s;
      if (s) {
        giant.position.set(s.x, Math.abs(Math.sin(time * 5)) * 0.12, s.z);
        giant.rotation.set(0, -s.heading, Math.sin(time * 5) * 0.06);
        giant.scale.setScalar(Math.min(1, (13 - s.left) * 3, s.left * 3));
      }
      cloud.visible = !!g.cloud;
      if (g.cloud) cloud.position.set(g.cloud.x, 0, g.cloud.z);
      cloud.rotation.y = time * 0.5;
      const aims = g.phase === 'play' ? g.players.find((p) => p.who.id > 0 && p.power !== null && p.power > 0.16) : undefined;
      t.meter(aims ?? null, aims ? g.bar(aims) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'puff':
          t.burst(x, y, z, 7, '#ffffff', 3.5, 0.13);
          break;
        case 'snow':
          t.burst(x, y, z, 16, '#ffffff', 5, 0.17);
          break;
        case 'wham':
          t.burst(x, y, z, 30, '#ffffff', 8, 0.22);
          t.shake(0.3);
          all.cheer(0.6);
          break;
        case 'catch':
          t.burst(x, 1, z, 14, '#ffc928', 5, 0.12);
          t.ring(x, 0, z, 1.4, '#ffc928');
          break;
        case 'crumble':
          t.burst(x, y, z, e.size > 1 ? 30 : 9, '#dbe9ff', e.size > 1 ? 7 : 4, 0.2);
          break;
        case 'freeze':
          t.burst(x, 1, z, 34, '#ffffff', 7, 0.25);
          t.ring(x, 0, z, 2.2, '#8fdcff');
          t.shake(0.4);
          all.cheer(1.2);
          break;
        case 'thaw':
          t.burst(x, 1, z, 26, '#ffffff', 7, 0.2);
          t.burst(x, 1, z, 10, '#ffc928', 5, 0.12);
          break;
        case 'bump':
          t.burst(x, 0.6, z, 20, '#ffffff', 7, 0.2);
          t.shake(0.35);
          break;
        case 'dig':
          t.burst(x, 0.3, z, 34, '#ffffff', 9, 0.22);
          t.ring(x, 0, z, 2, '#ffffff');
          t.shake(0.4);
          break;
        case 'spray':
          t.burst(x, 1.6, z, 20, '#8fdcff', 7, 0.14);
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
        case 'final':
          all.cheer(9);
          for (let i = 0; i < 90; i++) t.burst((Math.random() - 0.5) * 20, 4 + Math.random() * 3, (Math.random() - 0.5) * 8, 1, [RED, '#ffc928', BLUE, '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    dizzy: (p) => p.state === 'down' || (p as Thrower).dizzy > 0,
  };
}
