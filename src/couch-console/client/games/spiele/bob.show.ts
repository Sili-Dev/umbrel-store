import * as THREE from 'three';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { bend, HALF, JUMP, LONG, middle, PUSH, wall, type Bobsleigh, type Racer } from './bob.ts';
import { crowd } from './crowd.ts';
import { many, UPRIGHT } from './race.show.ts';
import { flat, limb, mood, paint, span, TAN, TEAMS, type Show, type Tools } from './show.ts';

const LIP = HALF + 0.45;

/** A strip along the channel, bent like its walls. */
function ribbon(from: number, to: number, up = 0, a = -40, b = LONG + 45, high = wall) {
  const pos: number[] = [];
  const idx: number[] = [];
  const n = Math.max(1, Math.round((to - from) / 0.65));
  for (let s = a, i = 0; s <= b; s += 2, i++) {
    for (let k = 0; k <= n; k++) {
      const u = from + ((to - from) * k) / n;
      pos.push(middle(s) + u, high(u) + up, -s);
      if (!i || !k) continue;
      const q = i * (n + 1) + k;
      idx.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A channel of ice in the evening, with lamps on both sides. */
export function channel(g: Bobsleigh, t: Tools): Show {
  const group = new THREE.Group();
  /** Everything that runs past. */
  const run = new THREE.Group();
  group.add(run);
  const rng = dice(41);
  const all = mood();
  const side = { side: THREE.DoubleSide } as const;

  const snow = mat('#a9b4ea', { roughness: 0.95 });
  add(run, flat(new THREE.PlaneGeometry(230, LONG + 330)), snow, 0, -0.12, -LONG / 2 - 60, false).receiveShadow = true;
  const ice = picture(128, 256, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 128, 256);
  });
  const glass = mat('#c5e8ff', { ...side, map: ice, roughness: 0.18, metalness: 0.05 });
  add(run, ribbon(-HALF, HALF), glass, 0, 0, 0, false).receiveShadow = true;
  for (const [u, w, c] of [[-3.1, 0.1, '#8cc4ef'], [-1, 0.07, '#9fd0f3'], [1, 0.07, '#9fd0f3'], [3.1, 0.1, '#8cc4ef']] as const) add(run, ribbon(u - w, u + w, 0.02), mat(c, side), 0, 0, 0, false);
  // The banks: snow outside, and a coloured edge on top
  const outer = (u: number) => wall(HALF) * Math.max(0, 1 - (Math.abs(u) - LIP) / 3.2) - 0.1;
  for (const k of [-1, 1]) {
    const [a, b] = [k * LIP, k * (LIP + 3.3)];
    add(run, ribbon(Math.min(a, b), Math.max(a, b), 0, -40, LONG + 45, outer), mat('#d5dcfa', { ...side, roughness: 0.95 }), 0, 0, 0, false).receiveShadow = true;
    const [c, d] = [k * (HALF - 0.05), k * (LIP + 0.1)];
    add(run, ribbon(Math.min(c, d), Math.max(c, d), 0.07, -40, LONG + 45, () => wall(HALF)), mat(k < 0 ? '#ff7a5e' : '#ff7a5e', side), 0, 0, 0, false);
  }
  // Rings on the ice show how fast it goes.
  const marks: THREE.BufferGeometry[] = [];
  for (let s = 40; s < LONG; s += 20) marks.push(ribbon(-HALF, HALF, 0.015, s, s + 2.1));
  for (const m of marks) add(run, m, mat('#aedcfa', side), 0, 0, 0, false).scale.set(1, 1, 1);

  // Arrows in the bends, on the outer wall
  const arrow = new THREE.ShapeGeometry(new THREE.Shape([[-0.5, 0.7], [0.1, 0.7], [0.7, 0], [0.1, -0.7], [-0.5, -0.7], [0.1, 0]].map(([x, y]) => new THREE.Vector2(x, y))));
  const sign = mat('#ff3d7f', side);
  for (let s = 60; s < LONG - 20; s += 7) {
    const k = bend(s) * 440;
    if (Math.abs(k) < 3) continue;
    const o = new THREE.Group();
    // Right turns push to the left wall.
    o.position.set(middle(s) - Math.sign(k) * (LIP + 0.5), wall(HALF) + 0.9, -s);
    add(o, box(2, 1.6, 0.1, 0.04), mat('#ffffff'), 0, 0, -0.06);
    add(o, arrow, sign, -0.05, 0, 0.01, false).scale.x = Math.sign(k);
    add(o, new THREE.CylinderGeometry(0.06, 0.06, 1.4, 8), mat('#6b4a86'), 0, -1.1, -0.1);
    run.add(o);
  }

  // Lamps, trees
  const posts: { x: number; y?: number; z: number }[] = [];
  for (let s = -20; s < LONG + 30; s += 14) for (const k of [-1, 1]) posts.push({ x: middle(s) + k * (LIP + 1.9), z: -s });
  many(run, new THREE.CylinderGeometry(0.07, 0.1, 4.4, 8).translate(0, 2.2, 0), mat('#4b3a78'), posts);
  const bulbs = many(run, new THREE.SphereGeometry(0.34, 14, 10).translate(0, 4.5, 0), new THREE.MeshBasicMaterial({ color: '#ffe6a3' }) as never, posts);
  bulbs.castShadow = false;
  const glow = many(run, flat(new THREE.CircleGeometry(2.1, 24)).translate(0, 0.02, 0), paint('#ffe6a3', { opacity: 0.18 }) as never, posts);
  glow.castShadow = false;
  const trees: { x: number; z: number; s: number; turn: number; up: true }[] = [];
  for (let s = -25; s < LONG + 130; s += 3.4) for (const k of [-1, 1]) if (rng() < 0.7) trees.push({ x: middle(Math.min(s, LONG)) + k * (LIP + 5 + rng() ** 1.5 * 26), z: -s, s: 0.95 + rng() * 0.8, turn: rng() * 6, up: true });
  many(run, new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8).translate(0, 0.5, 0), mat('#5d3f4e'), trees);
  for (let i = 0; i < 3; i++) {
    many(run, new THREE.ConeGeometry(1.5 - i * 0.35, 1.6, 10).translate(0, 1.6 + i * 0.95, 0), mat(i % 2 ? '#275a72' : '#2d6a7c'), trees);
    many(run, new THREE.ConeGeometry(0.95 - i * 0.22, 0.85, 10).translate(0, 2.05 + i * 0.95, 0), mat('#dfe4ff'), trees);
  }

  // Strips that make faster, piles that do not
  const chevron = new THREE.ShapeGeometry(new THREE.Shape([[-0.9, 0], [0, 0.65], [0.9, 0], [0.9, -0.4], [0, 0.25], [-0.9, -0.4]].map(([x, y]) => new THREE.Vector2(x, y))));
  const fire = new THREE.MeshBasicMaterial({ color: '#ff9d1f', ...side });
  for (const f of g.feats) {
    const o = new THREE.Group();
    o.position.set(middle(f.s) + f.u, wall(f.u), -f.s);
    o.rotation.z = Math.atan(0.15 * f.u);
    if (f.kind === 'strip') for (let i = 0; i < 4; i++) {
      const m = add(o, chevron, fire, 0, 0.11, 1.5 - i * 0.95, false);
      m.rotation.x = -Math.PI / 2;
      m.scale.x = f.w;
    } else for (const [x, y, z, r] of [[0, 0.1, 0, 0.75], [0.6, 0.05, 0.2, 0.5], [-0.6, 0.05, -0.1, 0.55], [0.1, 0.45, 0, 0.45]] as const) add(o, new THREE.IcosahedronGeometry(r, 1), mat('#ffffff', { flatShading: true }), x, y, z).scale.y = 0.75;
    run.add(o);
  }
  const men = Array.from({ length: 4 }, () => {
    const o = new THREE.Group();
    const w = mat('#ffffff');
    for (const [y, r] of [[0.5, 0.62], [1.3, 0.45], [1.92, 0.32]] as const) add(o, new THREE.SphereGeometry(r, 20, 14), w, 0, y, 0);
    add(o, new THREE.ConeGeometry(0.07, 0.4, 10).rotateX(Math.PI / 2), mat('#ff8a2e'), 0, 1.92, 0.45);
    for (const x of [-0.11, 0.11]) add(o, new THREE.SphereGeometry(0.045, 8, 8), mat('#1c1722'), x, 2.02, 0.29, false);
    add(o, new THREE.CylinderGeometry(0.34, 0.34, 0.05, 18), mat('#1c1722'), 0, 2.18, 0);
    add(o, new THREE.CylinderGeometry(0.22, 0.24, 0.36, 18), mat('#1c1722'), 0, 2.36, 0);
    run.add(o);
    return o;
  });

  // Start and finish
  const flags = picture(256, 32, (x) => {
    for (let i = 0; i < 32; i++) for (let k = 0; k < 4; k++) {
      x.fillStyle = (i + k) % 2 ? '#14241c' : '#ffffff';
      x.fillRect(i * 8, k * 8, 8, 8);
    }
  });
  const gate = (s: number, col: string, map: THREE.Texture) => {
    const o = new THREE.Group();
    o.position.z = -s;
    o.quaternion.copy(UPRIGHT);
    for (const k of [-1, 1]) add(o, new THREE.CylinderGeometry(0.2, 0.26, 7.4, 14), mat(col), k * (LIP + 0.6), 3.4, 0);
    add(o, box(LIP * 2 + 1.6, 1, 0.2, 0.05), mat('#ffffff', { map }), 0, 6.9, 0);
    run.add(o);
  };
  gate(LONG, '#ff5a47', flags);
  // Only flags at the start: a gate would be in the way of the camera.
  for (const k of [-1, 1]) for (const [i, at] of [0, 9, 18, 27].entries()) {
    add(run, new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), mat('#ffffff'), k * (LIP + 0.8), 3, -at);
    add(run, new THREE.PlaneGeometry(1.1, 0.75), mat(i % 2 ? TEAMS[1].hex : TEAMS[0].hex, side), k * (LIP + 0.8) + 0.58, 4.3, -at);
  }
  add(run, flat(new THREE.PlaneGeometry(HALF * 1.6, 1)), mat('#ffffff', { map: flags.clone() }), 0, 0.12, -LONG, false);
  // From here on one jumps in, and here is the end of it.
  add(run, ribbon(-HALF, HALF, 0.03, JUMP - 0.5, JUMP + 1.6), mat('#7be07a', side), 0, 0, 0, false);
  add(run, ribbon(-HALF, HALF, 0.03, PUSH, PUSH + 2.1), mat('#ff5a47', side), 0, 0, 0, false);
  const people = new THREE.Group();
  people.position.z = -LONG - 24;
  people.quaternion.copy(UPRIGHT);
  const fans = crowd(people, 12, 0, ['#ff7a5e', '#7f7ae0'], rng, 0.6);
  run.add(people);

  // Mountains in the last light, and stars
  const far = new THREE.Group();
  for (const [x, z, r] of [[-70, -128, 24], [-42, -140, 30], [-12, -134, 25], [17, -142, 31], [46, -130, 25], [76, -138, 29], [-100, -136, 28]] as const) {
    add(far, new THREE.ConeGeometry(r, r * 1.1, 7), mat('#6f6fc4', { flatShading: true, fog: false }), x, r * 0.55 - 16, z, false);
    add(far, new THREE.ConeGeometry(r * 0.42, r * 0.46, 7), mat('#ffc9d6', { flatShading: true, fog: false }), x, r * 0.88 - 16, z, false);
  }
  const star = new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false });
  for (let i = 0; i < 70; i++) add(far, new THREE.IcosahedronGeometry(0.12 + rng() * 0.2, 0), star, (rng() - 0.5) * 190, 12 + rng() * 40, -150, false);
  group.add(far);

  // The bobs
  const steel = mat('#dfe7ef', { roughness: 0.2, metalness: 0.4 });
  const dark = mat('#1f2433', { roughness: 0.6 });
  const sleds = g.bobs.map((b) => {
    const o = new THREE.Group();
    const n = b.crew.length;
    const long = n * 0.78 + 0.35;
    const color = mat(TEAMS[b.team].hex, { roughness: 0.25 });
    const stripe = mat('#fff7e0', { roughness: 0.3 });
    add(o, box(long, 0.2, 0.9, 0.08), color, -0.05, 0.26, 0);
    for (const k of [-1, 1]) {
      add(o, box(long, 0.5, 0.12, 0.05), color, -0.05, 0.5, k * 0.5);
      add(o, box(long * 0.96, 0.1, 0.03, 0.01), stripe, -0.05, 0.55, k * 0.57);
      // Runners
      for (const x of [-long * 0.32, long * 0.32]) add(o, box(long * 0.4, 0.07, 0.07, 0.02), steel, x, 0.06, k * 0.42);
    }
    // A round nose
    const nose = add(o, new THREE.SphereGeometry(1, 26, 18), color, long / 2 - 0.1, 0.42, 0);
    nose.scale.set(0.95, 0.34, 0.56);
    add(o, new THREE.SphereGeometry(0.2, 16, 12), stripe, long / 2 + 0.66, 0.46, 0).scale.set(1, 0.8, 1);
    add(o, box(0.1, 0.46, 1.06, 0.04), stripe, -long / 2 - 0.05, 0.52, 0);
    for (const k of [-1, 1]) add(o, new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), dark, -long / 2 - 0.12, 0.85, k * 0.42);
    add(o, new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8).rotateX(Math.PI / 2), dark, -long / 2 - 0.12, 1.12, 0);
    group.add(o);
    return { o, long, rope: add(group, new THREE.CylinderGeometry(0.03, 0.03, 1, 6), dark) };
  });
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  const clouds = Array.from({ length: 9 }, () => {
    const o = new THREE.Group();
    for (let k = 0; k < 6; k++) o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), fog).translateX(Math.cos(k * 2.4) * k * 0.25).translateY(0.5 + (k % 3) * 0.4).translateZ(Math.sin(k * 2.4) * k * 0.25));
    run.add(o);
    return o;
  });
  // Snow in the air
  const bits = 170;
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bits);
  const fall = Array.from({ length: bits }, () => ({ x: (rng() - 0.5) * 50, y: rng() * 12, z: -42 + rng() * 60, s: 0.04 + rng() * 0.05 }));
  flakes.frustumCulled = false;
  group.add(flakes);

  const place = new THREE.Matrix4();
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  let look = middle(0);
  let cut = 0;
  let phase = '';
  return {
    group,
    light: { sky: '#4a4aa8', fog: ['#8f86d6', 60, 185], sun: '#ffd2b8', power: 2.1, ground: '#8a90dd', soft: 1.05, from: [-10, 21, 8], reach: 22 },
    get cut() {
      return cut;
    },
    get flow() {
      return g.camV;
    },
    view(aspect) {
      if (phase === 'break' && g.phase === 'play') {
        cut++;
        look = 0;
      }
      phase = g.phase;
      look += (middle(g.cam + 4) - look) * 0.09;
      const end = g.phase === 'break' || g.phase === 'over';
      const start = g.phase === 'ready' || (g.phase === 'play' && g.cam < PUSH);
      return { x: look, y: 1.4, z: end ? -4 : start ? 0 : -1.5, d: Math.max((HALF + 2.6) / (TAN * aspect) + 7, start ? 19 : 23), pitch: start ? 0.3 : 0.27, swing: start ? 0.35 : 0 };
    },
    update(dt, time, part) {
      const cam = g.cam - g.camV * (1 - part) / 60;
      run.position.z = cam;
      far.position.x = look * 0.7;
      fans(all.tick(dt), time);
      fall.forEach((f, i) => {
        f.y -= dt * 1.1;
        f.z += g.camV * dt;
        f.x += 0.4 * dt;
        if (f.y < 0) f.y = 12;
        if (f.z > 18) f.z -= 60;
        if (Math.abs(f.x - look) > 25) f.x = look - Math.sign(f.x - look) * 24;
        flakes.setMatrixAt(i, place.makeScale(f.s, f.s, f.s).setPosition(f.x, f.y, f.z));
      });
      flakes.instanceMatrix.needsUpdate = true;
      const snowmen = g.feats.filter((f) => f.kind === 'snowman');
      men.forEach((o, i) => {
        const f = snowmen[i];
        // Whoever has been run over is gone.
        o.visible = !!f && !g.bobs.some((x) => x.s > f.s && Math.abs(x.u - f.u) < 1.6);
        if (f) o.position.set(middle(f.s) + f.u, wall(f.u), -f.s);
      });
      clouds.forEach((o, i) => {
        const c = g.clouds[i];
        o.visible = !!c;
        if (c) o.position.set(middle(c.s) + c.u, wall(c.u), -c.s);
      });

      g.bobs.forEach((x, i) => {
        const { o, long, rope } = sleds[i]!;
        const s = x.s - x.v * (1 - part) / 60;
        o.position.set(middle(s) + x.u - x.vu * (1 - part) / 60, x.y + wall(x.u) + (x.spill > 0 ? 0.35 : 0), cam - s);
        const roll = x.spill > 0 ? Math.sign(x.tip) * 1.5 : g.roll(x);
        o.rotation.set(roll, -x.heading, x.y > 0.3 ? 0.12 : 0, 'YXZ');
        const { x: px, z: pz } = o.position;
        const fast = x.v / 20;
        if (x.y < 0.3 && Math.random() < dt * (18 + Math.abs(x.vu) * 22 + (x.spill > 0 ? 70 : 0)) * fast) t.bit(px + (Math.random() - 0.5) * 1.2, wall(x.u) + 0.15, pz + long / 2, [-x.vu * 0.4 + (Math.random() - 0.5) * 2, 1.4 + Math.random() * 1.8, -x.v * 0.5], '#ffffff', 0.17);
        if (x.boost > 0 && Math.random() < dt * 60) t.bit(px + (Math.random() - 0.5) * 0.8, wall(x.u) + 0.4, pz + long / 2, [0, 0.7, -x.v * 0.4], Math.random() < 0.5 ? '#ff8a2e' : '#ffc928', 0.2);
        if (x.runner && Math.random() < dt * 70) t.bit(px + x.runner.side * 0.5, wall(x.u) + 0.1, pz, [x.runner.side * 3 + (Math.random() - 0.5) * 2, 2 + Math.random() * 2, -x.v * 0.6], '#ffd84a', 0.1);
        const last = x.crew.find((p) => p.where === 'drag');
        rope.visible = !!last;
        if (last) {
          limb(last, 'handR', part, a);
          b.set(0, 0.7, 0).add(o.position).setZ(pz + long / 2);
          span(rope, a, b);
          if (Math.random() < dt * 50) t.bit(last.x, 0.3, last.z + 0.6, [(Math.random() - 0.5) * 3, 2, -x.v * 0.5], '#ffffff', 0.2);
        }
      });
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'hit':
          t.burst(x, y, z, 8, '#fff3c4', 5, 0.12);
          break;
        case 'wham':
        case 'bump':
          t.burst(x, y, z, 18, '#ffc928', 8, 0.16);
          t.shake(0.45);
          break;
        case 'boards':
          t.burst(x, 0.6, z, 14, '#ffd84a', 6, 0.1);
          break;
        case 'crash':
          t.burst(x, 0.8, z, 44, '#ffffff', 9, 0.3);
          t.shake(0.6);
          all.cheer(1);
          break;
        case 'poof':
          t.burst(x, y, z, 34, '#ffffff', 8, 0.28);
          t.shake(0.3);
          break;
        case 'land':
          t.burst(x, 0.2, z, 16, '#ffffff', 5, 0.2);
          break;
        case 'gate':
          t.burst(x, y, z, 10, '#ff9d1f', 5, 0.13);
          break;
        case 'hauruck':
          t.burst(x, y - 1.4, z, 16, '#ffc928', 6, 0.15);
          break;
        case 'heave':
          t.burst(x, 0.2, z, 5, '#ffffff', 3, 0.14);
          break;
        case 'fence':
          t.burst(x, y, z, 14, '#ff7a5e', 5, 0.13);
          break;
        case 'spray':
          t.burst(x, 1.6, z - 1, 26, '#8fdcff', 9, 0.15);
          break;
        case 'cloud':
          t.burst(x, 1, z, 20, '#a8c94a', 4, 0.3, -1);
          break;
        case 'puffcloud':
          t.burst(x, y, z, 18, '#ffffff', 4, 0.3, -1);
          break;
        case 'trick':
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.1, 2);
          break;
        case 'goal':
        case 'final':
          all.cheer(e.kind === 'final' ? 9 : 5);
          for (let i = 0; i < 80; i++) t.burst((Math.random() - 0.5) * 14, 4 + Math.random() * 3, (e.kind === 'final' ? -4 : z) - Math.random() * 5, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.14, 3);
      }
    },
    dizzy: (p) => (p as Racer).where === 'spill' || (p as Racer).bob.dizzy > 0,
  };
}
