import * as THREE from 'three';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { crowd } from './crowd.ts';
import { FENCE, HALF, LONG, middle, RAMP, REACH, type Race, type Ride, type Rider } from './race.ts';
import { flat, limb, mood, paint, span, TAN, TEAMS, type Show, type Tools } from './show.ts';

/** How steep it looks: whatever grows here stands upright, and the ground does not. */
const SLOPE = 0.3;
const LOOKS = {
  ski: { land: '#b9cdf2', track: '#d6e4fa', edge: '#7ba9e6', leaf: ['#2a7a63', '#236a58'], cap: '#ffffff', rock: '#7d8ba6', hill: '#9db9e6', top: '#ffffff', dust: '#ffffff', sky: '#6db4ee', fog: '#cfe4fa', soft: '#a9c4ec' },
  bike: { land: '#7dbb55', track: '#c9945c', edge: '#9a6a3c', leaf: ['#e8892f', '#3f9448'], cap: '#f0b03a', rock: '#8b8375', hill: '#7fa877', top: '#b9cdae', dust: '#d9ab74', sky: '#8fd0f0', fog: '#dcecd2', soft: '#a88a5a' },
} as const;
export const UPRIGHT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SLOPE);

/** Many of the same thing in one go. */
export function many(group: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, at: { x: number; y?: number; z: number; s?: number; turn?: number; up?: boolean }[]) {
  const o = new THREE.InstancedMesh(geo, m, Math.max(1, at.length));
  const [mx, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
  o.count = at.length;
  at.forEach((p, i) => {
    q.setFromAxisAngle(up, p.turn ?? 0);
    if (p.up) q.premultiply(UPRIGHT);
    const s = p.s ?? 1;
    o.setMatrixAt(i, mx.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(s, s, s)));
  });
  o.castShadow = true;
  o.receiveShadow = true;
  o.frustumCulled = false;
  group.add(o);
  return o;
}
/** An arrow that points on. */
const chevron = () => new THREE.Shape([[-0.8, 0], [0, 0.6], [0.8, 0], [0.8, -0.35], [0, 0.25], [-0.8, -0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
/** A band along the course, from one side to the other. */
function band(from: number, to: number, y: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let s = -45, i = 0; s <= LONG + 40; s += 2, i++) {
    for (const o of [from, to]) pos.push(middle(s) + o, y, -s);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The mountain, in winter or in autumn. */
export const mountain = (kind: Ride) => (g: Race, t: Tools): Show => {
  const group = new THREE.Group();
  /** Everything that runs past. */
  const run = new THREE.Group();
  group.add(run);
  const ski = kind === 'ski';
  const c = LOOKS[kind];
  const rng = dice(ski ? 21 : 33);
  const all = mood();
  const side = { side: THREE.DoubleSide } as const;

  const spots = picture(256, 256, (x) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = i % 2 ? '#00000010' : '#0000001c';
      x.beginPath();
      x.ellipse(rng() * 256, rng() * 256, 2 + rng() * 7, 1 + rng() * 4, rng() * 3, 0, 7);
      x.fill();
    }
  }, [22, 110]);
  const land = add(run, flat(new THREE.PlaneGeometry(200, LONG + 330)), mat(c.land, { map: spots, roughness: 0.95 }), 0, -0.06, -LONG / 2 - 60, false);
  land.receiveShadow = true;
  add(run, band(-HALF - 0.45, HALF + 0.45, -0.03), mat(c.edge, { ...side, roughness: 0.95 }), 0, 0, 0, false).receiveShadow = true;
  add(run, band(-HALF, HALF, 0), mat(c.track, { ...side, roughness: 0.95 }), 0, 0, 0, false).receiveShadow = true;
  // Tracks of those who were here before
  for (const o of [-4.1, -1.7, 0.9, 3.4]) add(run, band(o, o + (ski ? 0.12 : 0.22), 0.012), mat(ski ? '#b4cbf0' : '#b17e49', side), 0, 0, 0, false).receiveShadow = true;

  // Woods
  const trees: { x: number; z: number; s: number; turn: number; up: true }[] = [];
  for (let s = -25; s < LONG + 130; s += 3.1) for (const k of [-1, 1]) if (rng() < 0.72) {
    trees.push({ x: middle(Math.min(s, LONG)) + k * (FENCE + 2.2 + rng() ** 1.5 * 26), z: -s, s: 0.95 + rng() * 0.8, turn: rng() * 6, up: true });
  }
  const trunk = mat('#7a4f2e');
  // The same instance for all parts: they are moved in the geometry.
  many(run, new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8).translate(0, 0.5, 0), trunk, trees);
  if (ski) {
    for (let i = 0; i < 3; i++) {
      many(run, new THREE.ConeGeometry(1.5 - i * 0.35, 1.6, 10).translate(0, 1.6 + i * 0.95, 0), mat(c.leaf[i % 2]!), trees);
      many(run, new THREE.ConeGeometry(0.95 - i * 0.22, 0.85, 10).translate(0, 2.05 + i * 0.95, 0), mat(c.cap), trees);
    }
  } else {
    const [a, b] = [trees.filter((_, i) => i % 3), trees.filter((_, i) => i % 3 === 0)];
    for (const [list, col] of [[a, c.leaf[1]], [b, c.leaf[0]]] as const) for (const [x, y, z, r] of [[0, 2.3, 0, 1.25], [0.7, 1.9, 0.3, 0.8], [-0.6, 2, -0.4, 0.85], [0.1, 3.2, 0.1, 0.85]] as const) many(run, new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), mat(col, { flatShading: true }), list);
  }
  // Poles and nets, wooden posts and rails
  const posts: { x: number; z: number; up: true }[] = [];
  for (let s = -30; s < LONG + 20; s += 5) for (const k of [-1, 1]) posts.push({ x: middle(s) + k * (FENCE + 0.45), z: -s, up: true });
  many(run, new THREE.CylinderGeometry(0.07, 0.07, 1.15, 8).translate(0, 0.55, 0), mat(ski ? '#ff5a47' : '#a8693a'), posts);
  for (const k of [-1, 1]) {
    const pts = posts.filter((_, i) => i % 2 === (k < 0 ? 0 : 1)).map((p) => new THREE.Vector3(p.x, 0, p.z));
    for (const y of [0.5, 0.95]) add(run, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(y))), pts.length * 2, 0.045, 5), mat(ski ? '#ffb03a' : '#c98d52'), 0, 0, 0, false);
  }

  // What lies on the course
  const of = (k: string) => g.feats.filter((f) => f.kind === k);
  const stones = of('rock');
  if (ski) {
    many(run, new THREE.IcosahedronGeometry(1, 1).scale(1, 0.85, 0.8), mat(c.rock, { flatShading: true }), stones.map((f) => ({ x: f.x, z: -f.s, s: f.w, y: 0.12, turn: f.s })));
    many(run, new THREE.IcosahedronGeometry(0.8, 1).scale(1, 0.42, 0.8).translate(0, 0.66, 0), mat('#ffffff'), stones.map((f) => ({ x: f.x, z: -f.s, s: f.w, y: 0.12, turn: f.s })));
  } else {
    const [a, b] = [stones.filter((_, i) => i % 2), stones.filter((_, i) => i % 2 === 0)];
    many(run, new THREE.IcosahedronGeometry(1, 1).scale(1, 0.8, 0.8), mat(c.rock, { flatShading: true }), a.map((f) => ({ x: f.x, z: -f.s, s: f.w, y: 0.1, turn: f.s })));
    many(run, new THREE.CylinderGeometry(0.75, 0.95, 0.9, 12).translate(0, 0.4, 0), trunk, b.map((f) => ({ x: f.x, z: -f.s, s: f.w })));
    many(run, new THREE.CylinderGeometry(0.62, 0.7, 0.06, 14).translate(0, 0.87, 0), mat('#e3b277'), b.map((f) => ({ x: f.x, z: -f.s, s: f.w })));
  }
  for (const f of of('ramp')) {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(RAMP.long, 0), new THREE.Vector2(RAMP.long, RAMP.high)]);
    const o = add(run, new THREE.ExtrudeGeometry(s, { depth: f.w * 2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-f.w, 0, 0), mat(ski ? '#6fa6ec' : '#7d4f2c'), f.x, 0, -f.s);
    const top = add(o, new THREE.PlaneGeometry(f.w * 2 - 0.3, 0.3), mat('#ff5a47', side), 0, RAMP.high * 0.93 + 0.03, -RAMP.long * 0.93, false);
    top.rotation.x = -Math.PI / 2 + Math.atan(RAMP.high / RAMP.long);
    for (const k of [0.25, 0.55]) {
      const arrow = add(o, new THREE.ShapeGeometry(chevron()), mat('#ffc928', side), 0, RAMP.high * k + 0.04, -RAMP.long * k, false);
      arrow.rotation.x = -Math.PI / 2 + Math.atan(RAMP.high / RAMP.long);
    }
  }
  for (const [i, f] of of('gate').entries()) {
    const col = i % 2 ? '#4f97ff' : '#ff5a47';
    for (const k of [-1, 1]) {
      const o = new THREE.Group();
      o.position.set(f.x + k * (f.w + 0.15), 0, -f.s);
      o.quaternion.copy(UPRIGHT);
      add(o, new THREE.CylinderGeometry(0.05, 0.05, 1.7, 8), mat(col), 0, 0.85, 0);
      add(o, new THREE.PlaneGeometry(0.7, 0.5), mat(col, side), -k * 0.36, 1.4, 0);
      run.add(o);
    }
    // Arrows to ride over
    for (const [k, a] of [0.9, 0.6, 0.35].entries()) {
      add(run, flat(new THREE.ShapeGeometry(chevron())), paint('#ffb300', { opacity: a }), f.x, 0.03, -f.s + 0.6 - k * -0.85, false);
    }
  }
  for (const f of of('slick')) {
    const o = add(run, flat(new THREE.CircleGeometry(1, 28)), mat(ski ? '#8fd6ff' : '#6d4526', { roughness: ski ? 0.05 : 0.35 }), f.x, 0.02, -f.s - 1.5, false);
    o.scale.set(f.w, 1, 2);
    const p = add(run, flat(new THREE.CircleGeometry(0.62, 22)), mat(ski ? '#c4ecff' : '#83562f', { roughness: 0.1 }), f.x + 0.3, 0.026, -f.s - 1.1, false);
    p.scale.set(f.w, 1, 1.6);
  }

  // Start and finish
  const cloth = picture(256, 32, (x) => {
    for (let i = 0; i < 32; i++) for (let k = 0; k < 4; k++) {
      x.fillStyle = (i + k) % 2 ? '#14241c' : '#ffffff';
      x.fillRect(i * 8, k * 8, 8, 8);
    }
  });
  const goal = new THREE.Group();
  goal.position.z = -LONG;
  goal.quaternion.copy(UPRIGHT);
  for (const k of [-1, 1]) add(goal, new THREE.CylinderGeometry(0.2, 0.26, 6.6, 14), mat('#ff5a47'), k * (HALF + 0.6), 3.3, 0);
  add(goal, box(HALF * 2 + 1.6, 1, 0.2, 0.05), mat('#ffffff', { map: cloth }), 0, 6.3, 0);
  run.add(goal);
  add(run, flat(new THREE.PlaneGeometry(HALF * 2, 1.1)), mat('#ffffff', { map: cloth.clone() }), 0, 0.03, -LONG, false);
  const people = new THREE.Group();
  people.position.z = -LONG - 17;
  people.quaternion.copy(UPRIGHT);
  const fans = crowd(people, 11, 0, ['#ff8a5c', '#5aa9dc'], rng);
  run.add(people);
  const start = new THREE.Group();
  start.quaternion.copy(UPRIGHT);
  start.position.z = -2;
  for (const k of [-1, 1]) add(start, new THREE.CylinderGeometry(0.16, 0.2, 5.2, 12), mat('#4f97ff'), k * (HALF + 0.6), 2.6, 0);
  add(start, box(HALF * 2 + 1.6, 0.7, 0.2, 0.05), mat('#ffc928'), 0, 5.2, 0);
  run.add(start);

  // Far away, and never nearer
  const far = new THREE.Group();
  for (const [x, z, r] of [[-70, -128, 24], [-42, -140, 30], [-12, -134, 25], [17, -142, 31], [46, -130, 25], [76, -138, 29], [-100, -136, 28]] as const) {
    add(far, new THREE.ConeGeometry(r, r * 1.1, 7), mat(c.hill, { flatShading: true, fog: false }), x, r * 0.55 - 16, z, false);
    add(far, new THREE.ConeGeometry(r * 0.42, r * 0.46, 7), mat(c.top, { flatShading: true, fog: false }), x, r * 0.88 - 16, z, false);
  }
  group.add(far);

  // Skis and poles, or a bike
  const dark = mat('#22303a', { roughness: 0.5 });
  const steel = mat('#cfd8e2', { roughness: 0.3 });
  const gear = g.players.map((p) => {
    const paintwork = mat(new THREE.Color(g.together ? TEAMS[p.who.team].hex : ['#ff5a47', '#4f97ff', '#ffc928', '#a5d93f', '#ff963a', '#b086ff', '#35d0c8', '#ff8cc0'][p.who.color % 8]!), { roughness: 0.35 });
    if (ski) {
      const skis = (['L', 'R'] as const).map((n) => {
        const o = new THREE.Group();
        add(o, box(2.3, 0.07, 0.23, 0.03), paintwork, 0.1, 0, 0);
        add(o, box(0.36, 0.07, 0.22, 0.03), paintwork, 1.36, 0.08, 0).rotation.z = 0.5;
        group.add(o);
        return { n, o };
      });
      const poles = (['L', 'R'] as const).map((n) => ({ n, o: add(group, new THREE.CylinderGeometry(0.025, 0.025, 1, 6), dark) }));
      return { skis, poles, bike: null, pump: null, tip: new THREE.Vector3() };
    }
    const o = new THREE.Group();
    const body = new THREE.Group();
    o.add(body);
    const wheels = [-0.52, 0.62].map((x) => {
      const w = new THREE.Group();
      w.position.set(x, 0.42, 0);
      add(w, new THREE.TorusGeometry(0.36, 0.075, 8, 24), dark);
      for (let i = 0; i < 4; i++) add(w, new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), steel, 0, 0, 0, false).rotation.z = (i * Math.PI) / 4;
      body.add(w);
      return w;
    });
    const tube = (a: [number, number], b: [number, number], r = 0.045) => span(add(body, new THREE.CylinderGeometry(r, r, 1, 8), paintwork), new THREE.Vector3(...a, 0), new THREE.Vector3(...b, 0));
    tube([-0.52, 0.42], [0.02, 0.42]);
    tube([0.02, 0.42], [-0.18, 0.92]);
    tube([0.02, 0.42], [0.42, 0.9]);
    tube([-0.14, 0.82], [0.42, 0.92]);
    tube([-0.52, 0.42], [-0.15, 0.82], 0.03);
    tube([0.62, 0.42], [0.42, 1.12]);
    add(body, box(0.34, 0.08, 0.2, 0.03), dark, -0.2, 0.96, 0);
    add(body, new THREE.CylinderGeometry(0.03, 0.03, 0.74, 8).rotateX(Math.PI / 2), dark, 0.42, 1.14, 0);
    group.add(o);
    return { skis: [], poles: [], bike: { o, body, wheels }, pump: add(group, new THREE.CylinderGeometry(0.05, 0.05, 1, 8), steel), tip: new THREE.Vector3() };
  });

  // Cows, boulders, clouds
  const cows = Array.from({ length: 4 }, () => {
    const o = new THREE.Group();
    const [w, b] = [mat('#ffffff'), mat('#2a2a30')];
    add(o, box(1.7, 0.95, 0.85, 0.3), w, 0, 1.05, 0);
    for (const [x, y, z] of [[-0.4, 1.25, 0.36], [0.35, 1, 0.38], [-0.1, 1.45, -0.1], [0.4, 1.3, -0.36]] as const) add(o, new THREE.SphereGeometry(0.28, 12, 8), b, x, y, z, false).scale.set(1, 0.8, 0.5);
    add(o, box(0.6, 0.6, 0.55, 0.18), w, 1.05, 1.5, 0);
    add(o, box(0.28, 0.34, 0.5, 0.12), mat('#ffb0b8'), 1.38, 1.4, 0);
    for (const z of [-0.2, 0.2]) {
      add(o, new THREE.SphereGeometry(0.055, 8, 8), b, 1.36, 1.68, z, false);
      add(o, new THREE.ConeGeometry(0.07, 0.24, 8), mat('#f2d9a0'), 0.98, 1.9, z);
      for (const x of [-0.55, 0.55]) add(o, new THREE.CylinderGeometry(0.11, 0.11, 0.7, 8), w, x, 0.35, z * 1.4);
    }
    add(o, new THREE.SphereGeometry(0.12, 10, 8), mat('#ffc928'), 0.95, 1.12, 0);
    group.add(o);
    return o;
  });
  const boulder = add(group, new THREE.IcosahedronGeometry(1.7, 2), mat(ski ? '#ffffff' : c.rock, { flatShading: true }));
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  const clouds = Array.from({ length: 9 }, () => {
    const o = new THREE.Group();
    for (let k = 0; k < 6; k++) o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), fog).translateX(Math.cos(k * 2.4) * k * 0.25).translateY(0.5 + (k % 3) * 0.4).translateZ(Math.sin(k * 2.4) * k * 0.25));
    group.add(o);
    return o;
  });
  // Snow, or leaves
  const bits = 170;
  const flakes = new THREE.InstancedMesh(ski ? new THREE.SphereGeometry(1, 6, 5) : new THREE.PlaneGeometry(2.6, 1.7), new THREE.MeshBasicMaterial({ color: ski ? '#ffffff' : '#e8892f', side: THREE.DoubleSide }), bits);
  const fall = Array.from({ length: bits }, () => ({ x: (rng() - 0.5) * 50, y: rng() * 12, z: -42 + rng() * 60, k: rng() * 6, s: 0.04 + rng() * 0.05 }));
  flakes.frustumCulled = false;
  group.add(flakes);

  const place = new THREE.Matrix4();
  const spinner = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const [a, b, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function equip(p: Rider, i: number, dt: number, part: number) {
    const u = gear[i]!;
    const under = p.act?.move === 'tauchen' && p.act.t > 0.15;
    const down = p.state === 'down';
    const armed = p.power !== null || p.act?.move === 'whack';
    for (const { n, o } of u.skis) {
      limb(p, `foot${n}`, part, a);
      o.visible = !under;
      o.position.set(a.x, Math.max(p.y + 0.05, a.y - 0.05), a.z);
      const flip = !p.ground && p.stunt?.t ? Math.min(1, p.stunt.t / 0.62) * Math.PI * 2 : 0;
      if (down) o.rotation.set(n === 'L' ? 0.6 : -0.5, -p.heading + (n === 'L' ? 0.8 : -0.7), 0.4);
      else o.rotation.set(0, -p.heading + p.steer * (n === 'L' ? 0.1 : -0.1), flip + (p.ramp ? 0.33 : p.ground ? 0 : 0.15), 'YXZ');
    }
    for (const { n, o } of u.poles) {
      limb(p, `hand${n}`, part, a);
      limb(p, `elbow${n}`, part, b);
      o.visible = !under;
      // Raised to strike it is a club, otherwise it points back.
      const right = p.chain % 2 === 1 ? 'L' : 'R';
      if (armed && n === (p.act?.move === 'whack' ? right : 'R')) d.copy(a).sub(b).normalize().multiplyScalar(1.25).add(a);
      else d.set(a.x - Math.cos(p.heading) * 0.75, Math.max(0.05 + p.y, a.y - 0.75), a.z - Math.sin(p.heading) * 0.75);
      span(o, a, d);
      o.scale.set(1.3, o.scale.y, 1.3);
    }
    if (u.bike) {
      const { o, body, wheels } = u.bike;
      o.visible = !under;
      if (down) {
        // The bike slides along on its side.
        o.position.set(p.x - Math.cos(p.heading) * 0.9, 0.12, p.z + 0.9);
        o.rotation.set(1.35, -p.heading + 0.7, 0, 'YXZ');
      } else {
        o.position.set(p.x, p.y, p.z);
        const flip = !p.ground && p.stunt?.t ? Math.min(1, p.stunt.t / 0.62) * Math.PI * 2 : 0;
        o.rotation.set(p.steer * 0.3, -p.heading, p.ramp ? 0.33 : 0, 'YXZ');
        body.position.y = 0.9;
        body.rotation.z = flip;
        for (const m of body.children) if (!m.userData.low) {
          m.position.y -= 0.9;
          m.userData.low = true;
        }
      }
      for (const w of wheels) w.rotation.z -= (p.v / 0.42) * dt;
    }
    if (u.pump) {
      u.pump.visible = armed && !under;
      const n = p.act?.move === 'whack' && p.chain % 2 === 1 ? 'L' : 'R';
      limb(p, `hand${n}`, part, a);
      limb(p, `elbow${n}`, part, b);
      span(u.pump, a, d.copy(a).sub(b).normalize().multiplyScalar(0.95).add(a));
    }
  }

  let look = middle(0);
  return {
    group,
    light: { sky: c.sky, fog: [c.fog, 55, 175], sun: ski ? '#fff3dd' : '#ffe9c0', power: ski ? 1.9 : 2.5, ground: c.soft, soft: ski ? 0.85 : 1, from: [-10, 21, 8], reach: REACH + 6 },
    view(aspect) {
      look += (middle(g.cam + 5) - look) * 0.07;
      return { x: look, y: 2.2, z: g.phase === 'over' ? -3 : -0.5, d: Math.max((HALF + 4) / (TAN * aspect) + 10, 29), pitch: 0.28, swing: 0 };
    },
    get flow() {
      return g.camV;
    },
    update(dt, time, part) {
      // The bodies are drawn between two steps, and so is the ground.
      const cam = g.cam - g.camV * (1 - part) / 60;
      run.position.z = cam;
      far.position.x = look * 0.6;
      fans(all.tick(dt), time);
      flakes.count = bits;
      fall.forEach((f, i) => {
        f.y -= dt * 1.1;
        f.z += g.camV * dt;
        f.x += (g.gust ? Math.sin(g.time * 1.3) * 9 : 0.4) * dt;
        if (f.y < 0) f.y = 12;
        if (f.z > 18) f.z -= 60;
        if (Math.abs(f.x - look) > 25) f.x = look - Math.sign(f.x - look) * 24;
        spinner.setFromEuler(euler.set(time * 2 + f.k, time * 3 + f.k, 0));
        flakes.setMatrixAt(i, place.compose(a.set(f.x, f.y, f.z), spinner, b.setScalar(f.s)));
      });
      flakes.instanceMatrix.needsUpdate = true;

      g.players.forEach((p, i) => {
        equip(p, i, dt, part);
        const under = p.trick?.kind === 'tauchen';
        const spray = p.ground || under ? (Math.abs(p.vx) * 0.12 + p.v * 0.03) * (Math.abs(p.x - middle(p.s)) > HALF ? 2.5 : 1) : 0;
        if (Math.random() < dt * 24 * spray) t.bit(p.x - Math.sign(p.vx) * 0.3, p.y + 0.15, p.z + 0.4, [-p.vx * 0.3 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, -p.v * 0.5], c.dust, 0.13);
        if (p.boost > 0 && Math.random() < dt * 40) t.bit(p.x + (Math.random() - 0.5) * 0.6, p.y + 0.3, p.z + 0.6, [0, 0.6, -p.v * 0.4], Math.random() < 0.5 ? '#ff8a2e' : '#ffc928', 0.17);
        if (under && Math.random() < dt * 60) t.bit(p.x, 0.2, p.z, [(Math.random() - 0.5) * 4, 3, -p.v * 0.6], c.dust, 0.22);
        const k = g.load(p);
        if (k > 0.1 && Math.random() < dt * 40 * k) {
          limb(p, 'handR', part, a);
          t.bit(a.x, a.y + 0.4, a.z, [0, 1, -p.v], k >= 1 ? '#ff6a2b' : '#ffc928', 0.14);
        }
      });
      cows.forEach((o, i) => {
        const k = g.cows[i];
        o.visible = !!k && g.cam - k.s < 25;
        if (!k) return;
        o.position.set(k.x, Math.abs(Math.sin(time * 7 + i)) * 0.06, cam - k.s);
        o.quaternion.copy(UPRIGHT);
        o.rotateY(k.v > 0 ? 0 : Math.PI);
      });
      boulder.visible = !!g.boulder;
      if (g.boulder) {
        boulder.position.set(g.boulder.x, 1.6, cam - g.boulder.s);
        boulder.rotation.x -= (g.boulder.v / 1.7) * dt;
        if (Math.random() < dt * 40) t.burst(g.boulder.x, 0.3, cam - g.boulder.s, 1, c.dust, 4, 0.25, 7);
      }
      clouds.forEach((o, i) => {
        const k = g.clouds[i];
        o.visible = !!k;
        if (k) o.position.set(k.x, 0, cam - k.s);
      });
      const own = g.players.filter((p) => p.who.id > 0 && g.load(p) > 0);
      t.meter(own.length === 1 ? own[0]! : null, own.length === 1 ? g.load(own[0]!) : 0);
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'hit':
          t.burst(x, y, z, 7, '#fff3c4', 5, 0.11);
          break;
        case 'wham':
          t.burst(x, y, z, 16, '#ffc928', 8, 0.15);
          t.shake(0.35);
          break;
        case 'guard':
          t.burst(x, y - 0.4, z, 8, '#8fdcff', 5, 0.11);
          break;
        case 'down':
          t.burst(x, y, z, 24, c.dust, 7, 0.24);
          break;
        case 'crash':
        case 'bump':
        case 'moo':
          t.burst(x, 0.8, z, 14, '#ffc928', 7, 0.13);
          t.shake(0.4);
          break;
        case 'land':
          t.burst(x, 0.1, z, 9, c.dust, 4, 0.18);
          break;
        case 'stunt':
          t.burst(x, 1, z, 18, '#ffc928', 6, 0.13);
          all.cheer(1);
          break;
        case 'gate':
          t.burst(x, 0.6, z, 8, '#ffc928', 5, 0.11);
          break;
        case 'dig':
          t.burst(x, y, z, 26, c.dust, 8, 0.24);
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
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'goal':
          t.shake(0.5);
          all.cheer(6);
          for (let i = 0; i < 80; i++) t.burst((Math.random() - 0.5) * 14, 4 + Math.random() * 2, z - 2, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 5, 0.15, 4);
          break;
        case 'home':
          all.cheer(2);
          break;
        case 'final':
          all.cheer(9);
          for (let i = 0; i < 80; i++) t.burst((Math.random() - 0.5) * 16, 4 + Math.random() * 3, -4 - Math.random() * 6, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
      }
    },
    suit: (p) => (g.together ? TEAMS[p.who.team].hex : p.who.color),
    dizzy: (p) => p.state === 'down' || (p as Rider).dizzy > 0,
  };
};
