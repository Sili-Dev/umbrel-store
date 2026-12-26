import * as THREE from 'three';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { crowd } from './crowd.ts';
import { BENCH, BLADE, CORNER, DEPTH, GOAL, TALL, type Hockey, type Skater } from './hockey.ts';
import { clamp } from './play.ts';
import { flat, limb, mood, paint, span, TAN, TEAMS, type Show, type Tools } from './show.ts';

const [RED, BLUE] = [TEAMS[0].hex, TEAMS[1].hex];

/** A rink: a rectangle with round corners. */
function rink(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w + r, -d);
  s.lineTo(w - r, -d);
  s.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  s.lineTo(w, d - r);
  s.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  s.lineTo(-w + r, d);
  s.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-w, -d + r);
  s.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A frozen lake in the mountains. */
export function lake(g: Hockey, t: Tools): Show {
  const group = new THREE.Group();
  const rng = dice(3);
  const all = mood();
  const { long, wide, gate } = g;
  const snow = mat('#f4faff', { roughness: 0.95 });
  add(group, flat(new THREE.PlaneGeometry(130, 80)), snow, 0, -0.04, 0, false).receiveShadow = true;

  // Ice with scratches from the skates
  const ice = picture(512, 512, (c) => {
    c.fillStyle = '#bfe4f7';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = i % 3 ? '#ffffff70' : '#b4dcf060';
      c.lineWidth = 1 + rng() * 2;
      c.beginPath();
      c.arc(rng() * 512, rng() * 512, 30 + rng() * 160, rng() * 6, rng() * 6 + 1);
      c.stroke();
    }
  }, [0.12, 0.12]);
  const plate = add(group, flat(new THREE.ShapeGeometry(rink(long, wide, CORNER), 24)), new THREE.MeshStandardMaterial({ map: ice, roughness: 0.16 }), 0, 0, 0, false);
  plate.receiveShadow = true;
  const strip = (w: number, x: number, d: number, c: string) => add(group, flat(new THREE.PlaneGeometry(w, d)), mat(c, { roughness: 0.3 }), x, 0.012, 0, false);
  const ring = (r: number, x: number, z: number, c: string) => add(group, flat(new THREE.RingGeometry(r - 0.12, r, 56)), mat(c, { roughness: 0.3 }), x, 0.012, z, false);
  strip(0.22, 0, wide * 2, RED);
  for (const k of [-1, 1]) {
    strip(0.2, k * gate * 0.38, wide * 2, BLUE);
    // The line ends where the corner is round.
    const cut = Math.max(0, gate - (long - CORNER));
    strip(0.12, k * gate, (wide - CORNER + Math.sqrt(CORNER ** 2 - cut ** 2)) * 2, RED);
    const crease = add(group, flat(new THREE.CircleGeometry(GOAL + 0.4, 32, k > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI)), mat('#8fc9f0', { roughness: 0.3 }), k * gate, 0.008, 0, false);
    crease.receiveShadow = true;
    for (const z of [-0.5, 0.5]) ring(1.2, k * gate * 0.66, z * wide, RED);
  }
  ring(1.7, 0, 0, BLUE);

  // Boards
  const pts = rink(long + 0.12, wide + 0.12, CORNER + 0.12).getPoints(14);
  pts.forEach((p, i) => {
    const n = pts[(i + 1) % pts.length]!;
    const l = p.distanceTo(n);
    if (l < 0.01) return;
    const [x, z] = [(p.x + n.x) / 2, -(p.y + n.y) / 2];
    for (const [tall, y, c, thick] of [[0.72, 0.36, '#ffffff', 0.14], [0.12, 0.74, RED, 0.2], [0.14, 0.1, '#ffc928', 0.18]] as const) add(group, new THREE.BoxGeometry(l + 0.06, tall, thick), mat(c), x, y, z).rotation.y = Math.atan2(n.y - p.y, n.x - p.x);
  });

  // Goals
  const web = picture(64, 64, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 8;
    c.strokeRect(0, 0, 64, 64);
  }, [9, 6]);
  const net = new THREE.MeshStandardMaterial({ map: web, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  const nets: THREE.Group[] = [];
  for (const k of [-1, 1]) {
    const o = new THREE.Group();
    o.position.x = k * gate;
    const pipe = mat('#ff3b2f', { roughness: 0.3 });
    for (const z of [-GOAL, GOAL]) {
      add(o, new THREE.CylinderGeometry(0.09, 0.09, TALL, 14), pipe, 0, TALL / 2, z);
      add(o, new THREE.PlaneGeometry(DEPTH, TALL), net, (k * DEPTH) / 2, TALL / 2, z, false);
    }
    add(o, new THREE.CylinderGeometry(0.09, 0.09, GOAL * 2 + 0.18, 14).rotateX(Math.PI / 2), pipe, 0, TALL, 0);
    add(o, new THREE.PlaneGeometry(GOAL * 2, TALL).rotateY(Math.PI / 2), net, k * DEPTH, TALL / 2, 0, false);
    add(o, flat(new THREE.PlaneGeometry(DEPTH, GOAL * 2)), net, (k * DEPTH) / 2, TALL, 0, false);
    nets.push(o);
    group.add(o);
  }

  const fans = crowd(group, long + 1, -wide - 3.1, ['#ff9a8c', '#5aa9dc'], rng);
  // The penalty benches
  for (const k of [-1, 1] as const) {
    const [x, z] = g.seat(k);
    add(group, box(2, 0.45, 0.6, 0.08), mat('#c98d52'), x, 0.22, z - 0.4);
    add(group, box(2.2, 1.1, 0.12, 0.05), mat(k < 0 ? RED : BLUE), x, 0.75, z - 0.75);
  }
  // Trees, mountains
  const green = [mat('#2f8f6a'), mat('#277a5b')];
  const trunk = mat('#7a4f2e');
  const far = long + 3;
  for (const [x, z, s] of [[-far - 1, -9, 1.2], [-far - 3, -13, 1.6], [far + 1, -9.5, 1.3], [far + 3.5, -12, 1.7], [far + 5, -5, 1.1], [-far - 5, -4, 1.2], [-far - 2.5, 3, 1], [far + 2.5, 3.5, 1.05], [-8, -17, 1.5], [6, -18, 1.7], [0, -19, 1.4]] as const) {
    const o = new THREE.Group();
    o.position.set(x, 0, z);
    o.scale.setScalar(s);
    add(o, new THREE.CylinderGeometry(0.2, 0.28, 1, 10), trunk, 0, 0.5, 0);
    for (let i = 0; i < 3; i++) {
      add(o, new THREE.ConeGeometry(1.5 - i * 0.35, 1.6, 12), green[i % 2]!, 0, 1.6 + i * 0.95, 0);
      add(o, new THREE.ConeGeometry(0.85 - i * 0.2, 0.75, 12), snow, 0, 2.06 + i * 0.95, 0, false);
    }
    group.add(o);
  }
  for (const [x, z, r] of [[-30, -46, 18], [-6, -56, 23], [24, -48, 19], [48, -54, 21], [-54, -54, 20]] as const) {
    add(group, new THREE.ConeGeometry(r, r * 0.95, 7), mat('#9fc6e2', { flatShading: true }), x, r * 0.4, z, false);
    add(group, new THREE.ConeGeometry(r * 0.43, r * 0.41, 7), mat('#ffffff', { flatShading: true }), x, r * 0.68, z, false);
  }
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 150);
  const fall = Array.from({ length: 150 }, () => ({ x: (rng() - 0.5) * 46, y: rng() * 13, z: -14 + rng() * 24, s: 0.03 + rng() * 0.05, k: rng() * 6 }));
  flakes.frustumCulled = false;
  group.add(flakes);

  // Pucks; one of them may be a fish, and one may not be real.
  const black = mat('#16181d', { roughness: 0.4 });
  const silver = mat('#7fb4d6', { roughness: 0.25 });
  const pucks = Array.from({ length: 5 }, () => {
    const o = new THREE.Group();
    const disc = new THREE.Group();
    add(disc, new THREE.CylinderGeometry(0.26, 0.26, 0.16, 28), black);
    const fish = new THREE.Group();
    add(fish, new THREE.SphereGeometry(0.26, 18, 12), silver).scale.set(1.6, 0.8, 0.7);
    add(fish, new THREE.ConeGeometry(0.24, 0.34, 4).rotateZ(-Math.PI / 2), silver, -0.5, 0, 0).scale.z = 0.4;
    for (const z of [-0.14, 0.14]) add(fish, new THREE.SphereGeometry(0.06, 8, 8), black, 0.24, 0.1, z, false);
    const halo = add(o, flat(new THREE.RingGeometry(0.34, 0.44, 32)), paint('#ff5a47', { opacity: 0.8 }), 0, 0, 0, false);
    o.add(disc, fish);
    o.visible = false;
    group.add(o);
    return { o, disc, fish, halo };
  });

  // Sticks, and pads for the goalkeepers
  const wood = mat('#e0a35c');
  const tape = mat('#22303a');
  const white = mat('#fffdf6');
  const kit = g.players.map((p) => {
    const shaft = add(group, new THREE.CylinderGeometry(0.05, 0.05, 1, 10), wood);
    const blade = add(group, box(p.keeper ? 0.8 : 0.62, p.keeper ? 0.32 : 0.2, 0.09, 0.04), p.keeper ? white : tape);
    const pads = p.keeper ? (['L', 'R'] as const).map((s) => ({ s, o: add(group, box(0.42, 1, 0.5, 0.1).translate(0.12, 0, 0), white) })) : [];
    return { shaft, blade, pads, tip: new THREE.Vector3(p.x, 0.12, p.z), fresh: true };
  });

  // The ring closes when the pass arrives.
  const target = new THREE.Group();
  const inner = new THREE.Mesh(flat(new THREE.RingGeometry(0.62, 0.76, 40)), paint('#ffffff'));
  const closing = new THREE.Mesh(flat(new THREE.RingGeometry(0.9, 1, 48)), paint('#ffffff'));
  target.add(inner, closing);
  group.add(target);

  const machine = new THREE.Group();
  add(machine, box(2, 0.9, 3.2, 0.2), mat('#ffc928'), 0, 0.75, 0);
  add(machine, box(1.7, 0.9, 1.2, 0.2), white, 0, 1.6, -0.7);
  add(machine, box(2.3, 0.3, 0.5, 0.1), mat('#ff5a47'), 0, 0.25, -1.75);
  add(machine, new THREE.SphereGeometry(0.34, 18, 14), mat('#a5d93f'), 0, 1.65, 0.6);
  add(machine, new THREE.CylinderGeometry(0.3, 0.42, 0.7, 16), mat('#4f97ff'), 0, 1.2, 0.6);
  for (const x of [-0.95, 0.95]) for (const z of [-1, 1]) add(machine, new THREE.CylinderGeometry(0.36, 0.36, 0.3, 20).rotateZ(Math.PI / 2), tape, x, 0.36, z);
  machine.visible = false;
  const stink = new THREE.Group();
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 });
  for (let k = 0; k < 8; k++) stink.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 2), fog).translateX(Math.cos(k * 2.4) * k * 0.2).translateY(0.5 + (k % 3) * 0.5).translateZ(Math.sin(k * 2.4) * k * 0.2));
  stink.visible = false;
  group.add(machine, stink);

  const light: Show['light'] = { sky: '#7fc0ec', fog: ['#d3ecfa', 55, 140], sun: '#fff4e0', power: 2.3, ground: '#b9d9ee', soft: 1.05, from: [-10, 22, 12], reach: long + 3 };
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  const place = new THREE.Matrix4();
  let look = 0;
  const shiver = [0, 0];

  function stick(p: Skater, i: number, dt: number, part: number) {
    const u = kit[i]!;
    let [far, off, y] = [BLADE, 0.12, 0.1];
    const act = p.act;
    const q = act ? clamp(act.t / act.long, 0, 1) : 1;
    if (p.state === 'down') [far, off, y] = [1.1, 1.2, 0.08];
    else if (act?.move === 'sweep') [far, off, y] = [1.25, -1.5 + q * 2.3, 0.1 + Math.abs(q - 0.4) * 0.9];
    else if (act?.move === 'poke') [far, off] = [1.05 + Math.sin(q * Math.PI) * 0.75, 0.05];
    else if (p.power !== null && p.power > 0.2) [far, off, y] = [0.95, -1.5, 0.25 + g.bar(p) * 0.9];
    const puck = g.has(p);
    if (puck && y === 0.1) a.set(puck.x, 0.1 + p.y, puck.z);
    else a.set(p.x + Math.cos(p.heading + off) * far, y + p.y, p.z + Math.sin(p.heading + off) * far);
    if (u.fresh || a.distanceTo(u.tip) > 3) u.tip.copy(a);
    u.fresh = false;
    u.tip.lerp(a, 1 - Math.exp(-dt * 32));
    limb(p, 'handR', part, b);
    a.copy(b).sub(u.tip).multiplyScalar(1.22).add(u.tip);
    span(u.shaft, u.tip, a);
    const way = Math.atan2(u.tip.z - p.z, u.tip.x - p.x);
    u.blade.position.set(u.tip.x + Math.cos(way) * 0.16, u.tip.y + 0.03, u.tip.z + Math.sin(way) * 0.16);
    u.blade.rotation.y = -way;
    // Under the ice there is no stick.
    u.shaft.visible = u.blade.visible = !p.brawl && !p.bench && !(act?.move === 'tauchen' && act.t > 0.15);
    for (const { s, o } of u.pads) {
      span(o, limb(p, `foot${s}`, part, a), limb(p, `knee${s}`, part, b));
      o.scale.y *= 1.35;
      o.rotateY(-p.heading);
    }
  }

  return {
    group,
    light,
    view(aspect) {
      const k = g.pucks[0]!;
      look += (k.x - look) * 0.04;
      return { x: look * 0.1, y: 0.8, z: 0.1, d: (long * 0.92) / (TAN * aspect) + wide * 0.75, pitch: 0.54, swing: -0.08 };
    },
    update(dt, time, part) {
      fans(all.tick(dt), time);
      fall.forEach((f, i) => {
        f.y -= dt * 0.9;
        if (f.y < 0) f.y = 13;
        flakes.setMatrixAt(i, place.makeScale(f.s, f.s, f.s).setPosition(f.x + Math.sin(time * 0.7 + f.k) * 0.7, f.y, f.z));
      });
      flakes.instanceMatrix.needsUpdate = true;

      pucks.forEach((u, i) => {
        const k = g.pucks[i];
        u.o.visible = !!k;
        if (!k) return;
        const at = (n: 0 | 1 | 2) => {
          const now = [k.x, k.y, k.z][n]!;
          const was = k.was[n];
          return Math.abs(now - was) > 1.5 ? now : was + (now - was) * part;
        };
        u.o.position.set(at(0), at(1), at(2));
        u.halo.position.y = 0.03 - at(1);
        (u.halo.material as THREE.MeshBasicMaterial).color.set(k.owner ? TEAMS[k.owner.who.team].hex : '#ffffff');
        const fish = g.fish && i === 0;
        u.disc.visible = !fish;
        u.fish.visible = fish;
        const v = Math.hypot(k.vx, k.vz);
        if (fish) u.fish.rotation.set(Math.sin(time * 20) * 0.5, -Math.atan2(k.vz, k.vx) + Math.sin(time * 22) * 0.4, 0);
        if (v > 13 && Math.random() < dt * v * 4) t.burst(k.x, k.y + 0.1, k.z, 1, k.shot === 2 ? '#ff8a2e' : '#ffffff', 0.6, k.shot === 2 ? 0.22 : 0.12, -1);
      });

      g.players.forEach((p, i) => {
        stick(p, i, dt, part);
        const v = Math.hypot(p.vx, p.vz);
        if (p.ground && v > 4 && Math.random() < dt * v * 0.8) t.burst(p.x, 0.05, p.z, 1, '#ffffff', 1.4, 0.08, 5);
        if ((p.trick || p.check) && Math.random() < dt * 40) t.burst(p.x, 0.3, p.z, 1, '#dff4ff', 3, 0.16, 6);
      });

      const w = g.players.find((p) => p.brawl)?.brawl;
      if (w && Math.random() < dt * 40) t.burst((w.pair[0].x + w.pair[1].x) / 2, 0.4 + Math.random() * 1.2, (w.pair[0].z + w.pair[1].z) / 2, 1, '#ffffff', 3, 0.26, 1);

      const mail = g.pucks.find((k) => k.to && !k.owner && k.fake === null);
      const s = mail ? g.due(mail.to!, mail) : null;
      target.visible = g.phase === 'play' && s !== null;
      if (mail && s !== null) {
        target.position.set(mail.to!.x, 0.05, mail.to!.z);
        const now = s < 0.16;
        for (const m of [inner, closing]) (m.material as THREE.MeshBasicMaterial).color.set(now ? '#ffffff' : TEAMS[mail.to!.who.team].hex);
        closing.scale.setScalar(0.76 + Math.max(0, s - 0.05) * 2.4);
        inner.scale.setScalar(now ? 1.2 : 1);
      }

      machine.visible = !!g.machine;
      if (g.machine) {
        machine.position.set(g.machine.x, 0, g.machine.z);
        machine.rotation.y = g.machine.dir > 0 ? Math.PI : 0;
      }
      stink.visible = !!g.cloud;
      if (g.cloud) stink.position.set(g.cloud.side * (gate - 0.8), 0, 0);
      stink.rotation.y = time * 0.5;
      nets.forEach((o, i) => {
        shiver[i] = Math.max(0, shiver[i]! - dt * 1.5);
        o.rotation.z = Math.sin(time * 40) * shiver[i]! * 0.05;
      });
      const shooter = g.phase === 'play' ? g.players.find((p) => p.power !== null && p.power > 0.2) : undefined;
      t.meter(shooter ?? null, shooter ? g.bar(shooter) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'slap':
        case 'direct':
          t.burst(x, 0.2, z, 12, '#ffffff', 5, 0.12);
          if (e.size > 1.2) t.shake(0.35);
          break;
        case 'save':
          t.burst(x, 1, z, 14, '#8fdcff', 6, 0.12);
          all.cheer(0.8);
          break;
        case 'blocked':
        case 'steal':
          t.burst(x, 0.4, z, 8, '#ffc928', 5, 0.1);
          break;
        case 'post':
          t.burst(x, y, z, 14, '#ffc928', 7, 0.12);
          shiver[x > 0 ? 1 : 0] = 1;
          t.shake(0.4);
          break;
        case 'check':
        case 'bump':
          t.burst(x, 0.6, z, 22, '#ffffff', 7, 0.16);
          t.ring(x, 0, z, 1.7, '#ffffff');
          t.shake(0.35);
          break;
        case 'brawl':
          // There go the gloves.
          for (const c of [RED, BLUE, RED, BLUE]) t.burst(x, 1.4, z, 1, c, 7, 0.4, 12);
          t.ring(x, 0, z, 2, '#ffc928');
          all.cheer(4);
          break;
        case 'hit':
          t.burst(x, y, z, 4, '#ffc928', 4, 0.1);
          break;
        case 'bench':
          t.burst(x, 0.4, z, 20, '#ffffff', 6, 0.16);
          t.shake(0.4);
          break;
        case 'slip':
          t.burst(x, 0.2, z, 14, '#ffffff', 5, 0.14);
          break;
        case 'spray':
          t.burst(x, 1.6, z, 24, '#8fdcff', 8, 0.14);
          break;
        case 'cloud':
          t.burst(x, 1, z, 24, '#a8c94a', 4, 0.3, -1);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'goal':
          shiver[x > 0 ? 1 : 0] = 1;
          all.cheer(3);
          t.shake(0.8);
          for (let i = 0; i < 50; i++) t.burst(x, 1.4, z, 1, ['#ffffff', g.goal ? TEAMS[g.goal.team].hex : '#ffc928'][i % 2]!, 9, 0.16, 9);
          break;
        case 'final':
          all.cheer(9);
          for (let i = 0; i < 90; i++) t.burst((Math.random() - 0.5) * 20, 4 + Math.random() * 3, (Math.random() - 0.5) * 8, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    dizzy: (p) => p.state === 'down' && !((p as Skater).bench > 0 && (p as Skater).bench <= BENCH),
  };
}
