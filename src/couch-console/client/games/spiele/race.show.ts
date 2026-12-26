import * as THREE from 'three';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { bender } from './bend.ts';
import { crowd } from './crowd.ts';
import { FENCE, HALF, LONG, middle, RAMP, REACH, steep, type Race, type Rider } from './race.ts';
import { clamp } from './play.ts';
import { flat, mood, paint, span, TAN, TEAMS, type Show, type Tools } from './show.ts';

/** How steep it looks: whatever grows here stands upright, and the ground does not. */
const SLOPE = 0.3;
const DUST = '#d9ab74';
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
/** From the summit past the meadows and through the woods into the village: where each part begins. */
const [MEADOW, WOODS, VILLAGE] = [210, 520, 940];
const between = (s: number, a: number, b: number) => clamp((s - a) / (b - a), 0, 1);
/** Rough ground, always the same at the same place. */
const rough = (a: number, b: number) => {
  const n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
/** How high the mountain is `o` beside the middle of the course. A wall on one side, a deep valley on the other. */
function rise(s: number, o: number) {
  const q = Math.abs(o) - FENCE;
  if (q <= 0) return 0;
  const k = Math.sign(o);
  // Everything falls away around the summit, and the village is flat.
  const top = 1 - between(s, 120, 250);
  const wild = 1 - between(s, WOODS, VILLAGE - 40) * 0.55 - between(s, VILLAGE - 90, VILLAGE) * 0.43;
  const wave = clamp(Math.sin(s / 82 + 1.2) * 1.7, -1, 1) * k;
  const w = (wave * (1 - top) - top) * wild;
  const far = w > 0 ? Math.min(30, 0.42 * q ** 1.28) : 0.6 * q ** 1.18;
  return w * far + (rough(Math.round(s), Math.round(o)) - 0.5) * Math.min(1, q / 5) * (1 + q * 0.07) * wild;
}
const COLUMNS = [0, 1.4, 3.4, 6.2, 10, 15, 22, 32, 46, 70, 110];
const tint = (list: [number, string][]) => {
  const c = list.map(([s, hex]) => ({ s, c: new THREE.Color(hex) }));
  return (s: number, out = new THREE.Color()) => {
    const i = c.findIndex((x) => x.s > s);
    if (i <= 0) return out.copy(c[i < 0 ? c.length - 1 : 0]!.c);
    return out.copy(c[i - 1]!.c).lerp(c[i]!.c, (s - c[i - 1]!.s) / (c[i]!.s - c[i - 1]!.s));
  };
};
const GROUND = tint([[90, '#a39a90'], [MEADOW, '#9fb866'], [MEADOW + 90, '#8fcf55'], [WOODS, '#74b34a'], [WOODS + 90, '#5d9c46'], [VILLAGE - 60, '#6fae4c'], [VILLAGE + 30, '#92cf5c']]);
const TRACK = tint([[110, '#cfc4b4'], [MEADOW + 40, '#d3a873'], [WOODS + 60, '#b98350'], [VILLAGE, '#cfa06a']]);
const EDGE = tint([[110, '#8f867c'], [MEADOW + 40, '#a87745'], [WOODS + 60, '#83592f'], [VILLAGE, '#9a6a3c']]);

/** A surface along the course: `cols` across, coloured by where it is. */
function sheet(cols: number[], step: number, y: (s: number, o: number) => number, color: (s: number, o: number, h: number, c: THREE.Color) => void) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const n = cols.length;
  for (let s = -60, i = 0; s <= LONG + 150; s += step, i++) for (let k = 0; k < n; k++) {
    const h = y(s, cols[k]!);
    pos.push(middle(Math.min(s, LONG)) + cols[k]!, h, -s);
    color(s, cols[k]!, h, c);
    col.push(c.r, c.g, c.b);
    if (!i || !k) continue;
    const q = i * n + k;
    idx.push(q - n - 1, q - n, q, q - n - 1, q, q - 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The mountain. */
export function mountain(g: Race, t: Tools): Show {
  const group = new THREE.Group();
  /** Everything that runs past. */
  const run = new THREE.Group();
  group.add(run);
  const rng = dice(33);
  const all = mood();
  const side = { side: THREE.DoubleSide } as const;
  const painted = (more: THREE.MeshStandardMaterialParameters = {}) => mat('#ffffff', { ...side, vertexColors: true, roughness: 0.95, ...more });

  // The slopes, and the track on them
  const [stone, snow] = [new THREE.Color('#8f8880'), new THREE.Color('#f6f9ff')];
  for (const k of [-1, 1]) {
    const cols = COLUMNS.map((q) => k * (FENCE + q));
    if (k < 0) cols.reverse();
    add(run, sheet(cols, 5, rise, (s, o, h, c) => {
      GROUND(s, c);
      const n = rough(Math.round(s) + 7, Math.round(o));
      const wall = Math.abs(h) / (Math.abs(o) - FENCE + 3);
      if (s < WOODS + 60 && wall > 0.62 && n < 0.75) c.lerp(stone, 0.85);
      if (s < MEADOW + 30 && n > 0.45 + between(s, 60, MEADOW + 30) * 0.5) c.copy(snow);
      c.multiplyScalar(0.9 + n * 0.16);
    }), painted({ flatShading: true }), 0, -0.04, 0, false).receiveShadow = true;
  }
  add(run, sheet([-FENCE, -HALF, HALF, FENCE], 2, () => -0.04, (s, _o, _h, c) => GROUND(s, c)), painted(), 0, 0, 0, false).receiveShadow = true;
  add(run, sheet([-HALF - 0.45, HALF + 0.45], 2, () => -0.02, (s, _o, _h, c) => EDGE(s, c)), painted(), 0, 0, 0, false).receiveShadow = true;
  add(run, sheet([-HALF, HALF], 2, () => 0, (s, _o, _h, c) => TRACK(s, c)), painted(), 0, 0, 0, false).receiveShadow = true;
  // Tracks of those who were here before
  for (const o of [-4.1, -1.7, 0.9, 3.4]) add(run, sheet([o, o + 0.22], 2, () => 0.012, (s, _o, _h, c) => EDGE(s, c).lerp(TRACK(s), 0.5)), painted(), 0, 0, 0, false).receiveShadow = true;

  // What grows there
  type Spot = { x: number; y: number; z: number; s: number; turn: number; up: true };
  const spot = (s: number, o: number, size: number): Spot => ({ x: middle(clamp(s, 0, LONG)) + o, y: rise(s, o) - 0.1, z: -s, s: size, turn: rng() * 6, up: true });
  const firs: Spot[] = [];
  const oaks: Spot[] = [];
  const rocks: Spot[] = [];
  const blooms: Spot[][] = [[], [], []];
  for (let s = -20; s < LONG + 130; s += 2.6) for (const k of [-1, 1]) {
    const o = k * (FENCE + 2 + rng() ** 1.5 * 34);
    const wood = s < MEADOW + 40 ? 0 : s < WOODS ? 0.13 : s < VILLAGE - 40 ? 0.9 : 0.26;
    if (rng() < wood) (s > WOODS + 120 && rng() < 0.4 ? oaks : firs).push(spot(s, o, 0.95 + rng() * 0.9));
    if (rng() < (s < MEADOW ? 0.5 : s < WOODS ? 0.12 : 0.04)) rocks.push(spot(s, k * (FENCE + 1.4 + rng() * 22), 0.5 + rng() * (s < MEADOW ? 2 : 0.8)));
    if (s > MEADOW + 20 && s < WOODS + 40) for (let i = 0; i < 3; i++) blooms[i]!.push(spot(s + rng() * 2, k * (HALF + 0.9 + rng() * 12), 0.7 + rng() * 0.6));
  }
  const trunk = mat('#7a4f2e');
  many(run, new THREE.CylinderGeometry(0.2, 0.3, 1.4, 8).translate(0, 0.4, 0), trunk, [...firs, ...oaks]);
  for (let i = 0; i < 3; i++) many(run, new THREE.ConeGeometry(1.5 - i * 0.35, 1.7, 9).translate(0, 1.6 + i * 0.95, 0), mat(['#2f7a4a', '#358552', '#3d925b'][i]!, { flatShading: true }), firs);
  for (const [x, y, z, r] of [[0, 2.3, 0, 1.25], [0.7, 1.9, 0.3, 0.8], [-0.6, 2, -0.4, 0.85], [0.1, 3.2, 0.1, 0.85]] as const) many(run, new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), mat('#e0963a', { flatShading: true }), oaks);
  many(run, new THREE.IcosahedronGeometry(1, 0).scale(1, 0.8, 0.9), mat('#9a938a', { flatShading: true }), rocks);
  many(run, new THREE.IcosahedronGeometry(0.72, 0).scale(1, 0.45, 0.9).translate(0, 0.55, 0), mat('#ffffff', { flatShading: true }), rocks.filter((p) => -p.z < MEADOW - 30));
  blooms.forEach((l, i) => (many(run, new THREE.IcosahedronGeometry(0.13, 0).translate(0, 0.2, 0), mat(['#ffffff', '#ffd23f', '#ff6fa8'][i]!), l).castShadow = false));

  // Wooden posts, and rails that follow them
  const posts: { x: number; z: number; up: true }[] = [];
  for (let s = -30; s < LONG + 20; s += 5) for (const k of [-1, 1]) posts.push({ x: middle(s) + k * (FENCE + 0.45), z: -s, up: true });
  many(run, new THREE.CylinderGeometry(0.07, 0.07, 1.15, 8).translate(0, 0.55, 0), mat('#a8693a'), posts);
  for (const k of [-1, 1]) {
    const pts = posts.filter((_, i) => i % 2 === (k < 0 ? 0 : 1)).map((p) => new THREE.Vector3(p.x, 0, p.z));
    for (const y of [0.5, 0.95]) add(run, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().setY(y))), pts.length * 2, 0.045, 5), mat('#c98d52'), 0, 0, 0, false);
  }

  // The summit: a last rock with its cross
  const at = (s: number, o: number, y = rise(s, o)) => {
    const u = new THREE.Group();
    u.position.set(middle(clamp(s, 0, LONG)) + o, y, -s);
    u.quaternion.copy(UPRIGHT);
    run.add(u);
    return u;
  };
  const peak = at(14, -15, -1.5);
  peak.scale.setScalar(1.3);
  for (const [x, y, z, r, tall] of [[0, 1.6, 0, 4.6, 8], [2.6, 0, 1.4, 3, 5], [-2.8, 0, -1, 3.4, 6]] as const) {
    add(peak, new THREE.ConeGeometry(r, tall, 6), mat('#8f8880', { flatShading: true }), x, y, z);
    add(peak, new THREE.ConeGeometry(r * 0.42, tall * 0.42, 6), mat('#ffffff', { flatShading: true }), x, y + tall * 0.3, z);
  }
  add(peak, box(0.26, 3.4, 0.26, 0.04), trunk, 0, 6.8, 0);
  add(peak, box(1.8, 0.26, 0.26, 0.04), trunk, 0, 7.5, 0);
  // Huts and houses
  const house = (s: number, o: number, wide: number, wallHex: string, roofHex: string, turn = 0) => {
    const u = at(s, o);
    u.rotateY(turn);
    add(u, box(wide, wide * 0.62, wide * 0.8, 0.08), mat(wallHex), 0, wide * 0.28, 0);
    const roof = new THREE.Shape([new THREE.Vector2(-wide * 0.66, 0), new THREE.Vector2(0, wide * 0.46), new THREE.Vector2(wide * 0.66, 0)]);
    add(u, new THREE.ExtrudeGeometry(roof, { depth: wide * 1.04, bevelEnabled: false }).translate(0, 0, -wide * 0.52), mat(roofHex, { roughness: 0.8 }), 0, wide * 0.56, 0);
    add(u, box(wide * 0.2, wide * 0.34, 0.08, 0.02), mat('#5d3a24'), 0, wide * 0.17, wide * 0.41, false);
    for (const x of [-0.31, 0.31]) add(u, box(wide * 0.18, wide * 0.18, 0.08, 0.02), mat('#ffe9a8'), x * wide, wide * 0.32, wide * 0.41, false);
    return u;
  };
  house(MEADOW + 95, 17, 5, '#a5693c', '#6d4a35', -0.5);
  house(MEADOW + 215, -18, 5.4, '#a5693c', '#6d4a35', 0.5);
  const walls = ['#fff4dc', '#ffe0b8', '#f6d2c4', '#e9efd6'];
  for (let i = 0; i < 26; i++) {
    const s = VILLAGE - 10 + i * 11;
    house(s, (i % 2 ? 1 : -1) * (15 + (i % 3) * 6 + rng() * 3), 4.4 + rng() * 1.6, walls[i % 4]!, i % 3 ? '#c2513a' : '#a8432f', (i % 2 ? -1 : 1) * (0.5 + rng() * 0.5));
  }
  const church = at(LONG + 34, 15);
  add(church, box(5, 5, 8, 0.1), mat('#fff8e6'), 0, 2, 0);
  add(church, box(3, 9, 3, 0.1), mat('#fff8e6'), 0, 4, 5);
  add(church, new THREE.ConeGeometry(2.4, 6, 4).rotateY(Math.PI / 4), mat('#3f7f7a'), 0, 11.4, 5);
  add(church, new THREE.CircleGeometry(0.85, 24), mat('#ffc928'), 0, 7, 6.55, false);

  // What lies on the course
  const of = (k: string) => g.feats.filter((f) => f.kind === k);
  const [a1, b1] = [of('rock').filter((f, i) => i % 2 || f.s < WOODS), of('rock').filter((f, i) => i % 2 === 0 && f.s >= WOODS)];
  many(run, new THREE.IcosahedronGeometry(1, 1).scale(1, 0.8, 0.8), mat('#8b8375', { flatShading: true }), a1.map((f) => ({ x: f.x, z: -f.s, s: f.w, y: 0.1, turn: f.s })));
  many(run, new THREE.CylinderGeometry(0.75, 0.95, 0.9, 12).translate(0, 0.4, 0), trunk, b1.map((f) => ({ x: f.x, z: -f.s, s: f.w })));
  many(run, new THREE.CylinderGeometry(0.62, 0.7, 0.06, 14).translate(0, 0.87, 0), mat('#e3b277'), b1.map((f) => ({ x: f.x, z: -f.s, s: f.w })));
  for (const f of of('ramp')) {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(RAMP.long, 0), new THREE.Vector2(RAMP.long, RAMP.high)]);
    const o = add(run, new THREE.ExtrudeGeometry(s, { depth: f.w * 2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-f.w, 0, 0), mat('#7d4f2c'), f.x, 0, -f.s);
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
    const o = add(run, flat(new THREE.CircleGeometry(1, 28)), mat('#6d4526', { roughness: 0.35 }), f.x, 0.02, -f.s - 1.5, false);
    o.scale.set(f.w, 1, 2);
    const p = add(run, flat(new THREE.CircleGeometry(0.62, 22)), mat('#83562f', { roughness: 0.1 }), f.x + 0.3, 0.026, -f.s - 1.1, false);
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


  // Mist one rides out of, below the summit
  const mist = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false, roughness: 1 });
  for (let i = 0; i < 16; i++) {
    const [s, k] = [95 + i * 9, i % 2 ? 1 : -1];
    const o = add(run, new THREE.IcosahedronGeometry(3 + rng() * 2, 2), mist, middle(s) + k * (FENCE + 5 + rng() * 9), -1 + rng() * 2, -s, false);
    o.scale.y = 0.45;
    o.receiveShadow = false;
  }
  // From here on the ground bends away, so one sees how high up it is.
  const bend = bender(run);

  // The valley far below, which comes nearer
  const far = new THREE.Group();
  const fields = picture(1024, 256, (x) => {
    x.fillStyle = '#86bf5e';
    x.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 230; i++) {
      x.fillStyle = ['#9ccc62', '#7ab356', '#c9d46a', '#e2cf72', '#6aa552', '#8fc65f'][Math.floor(rng() * 6)]!;
      const [w, h] = [26 + rng() * 60, 8 + rng() * 16];
      x.fillRect(rng() * 1024, rng() * 256, w, h);
    }
    for (let i = 0; i < 90; i++) {
      x.fillStyle = '#3f8350';
      x.beginPath();
      x.ellipse(rng() * 1024, rng() * 256, 9 + rng() * 26, 3 + rng() * 6, 0, 0, 7);
      x.fill();
    }
    // A river into a lake
    x.strokeStyle = '#5bb6e8';
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(120, 0);
    x.bezierCurveTo(260, 90, 330, 40, 470, 120);
    x.stroke();
    x.fillStyle = '#5bb6e8';
    x.beginPath();
    x.ellipse(590, 130, 130, 30, 0, 0, 7);
    x.fill();
    x.fillStyle = '#a7dcf6';
    x.beginPath();
    x.ellipse(570, 122, 80, 10, 0, 0, 7);
    x.fill();
    for (const [u, v] of [[430, 175], [760, 90], [250, 120], [860, 190]] as const) for (let i = 0; i < 16; i++) {
      const [a, b] = [u + (rng() - 0.5) * 74, v + (rng() - 0.5) * 24];
      x.fillStyle = '#fff4dc';
      x.fillRect(a, b, 7, 5);
      x.fillStyle = '#c2513a';
      x.fillRect(a - 1, b - 4, 9, 4);
    }
  }, [1.4, 4]);
  const valley = add(far, new THREE.PlaneGeometry(480, 160).translate(0, -60, 0), new THREE.MeshBasicMaterial({ map: fields, fog: false }), 0, -15, -168, false);
  valley.rotation.x = -0.95;
  valley.receiveShadow = false;
  for (const [x, z, r] of [[-104, -196, 27], [-72, -204, 36], [-38, -198, 26], [-8, -208, 33], [26, -200, 28], [58, -206, 38], [94, -198, 30], [126, -202, 33], [-134, -200, 34]] as const) {
    add(far, new THREE.ConeGeometry(r, r * 1.05, 7), mat('#7f9fc4', { flatShading: true, fog: false }), x * 1.15, r * 0.5 - 7, z - 24, false);
    add(far, new THREE.ConeGeometry(r * 0.4, r * 0.42, 7), mat('#ffffff', { flatShading: true, fog: false }), x * 1.15, r * 0.815 - 6.8, z - 24, false);
  }
  group.add(far);
  // A sea of clouds: first below, then above
  const puffs = new THREE.Group();
  for (let i = 0; i < 44; i++) {
    const o = add(puffs, new THREE.IcosahedronGeometry(5 + rng() * 5, 2), new THREE.MeshBasicMaterial({ color: i % 3 ? '#ffffff' : '#e4eefb', fog: false }), (i / 43 - 0.5) * 210 + rng() * 5, rng() * 3, -118 - rng() * 26, false);
    o.scale.y = 0.42;
    o.receiveShadow = false;
  }
  group.add(puffs);

  // The bikes
  const dark = mat('#22303a', { roughness: 0.5 });
  const steel = mat('#cfd8e2', { roughness: 0.3 });
  const bikes = g.players.map((p) => {
    const paintwork = mat(new THREE.Color(g.together ? TEAMS[p.who.team].hex : ['#ff5a47', '#4f97ff', '#ffc928', '#a5d93f', '#ff963a', '#b086ff', '#35d0c8', '#ff8cc0'][p.who.color % 8]!), { roughness: 0.35 });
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
    return { o, body, wheels };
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
  const boulder = add(group, new THREE.IcosahedronGeometry(1.7, 2), mat('#8b8375', { flatShading: true }));
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
  const clouds = Array.from({ length: 9 }, () => {
    const o = new THREE.Group();
    for (let k = 0; k < 6; k++) o.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), fog).translateX(Math.cos(k * 2.4) * k * 0.25).translateY(0.5 + (k % 3) * 0.4).translateZ(Math.sin(k * 2.4) * k * 0.25));
    group.add(o);
    return o;
  });

  function equip(p: Rider, i: number, dt: number) {
    const { o, body, wheels } = bikes[i]!;
    o.visible = !(p.act?.move === 'tauchen' && p.act.t > 0.15);
    if (p.state === 'down') {
      // The bike slides along on its side.
      o.position.set(p.x - Math.cos(p.heading) * 0.9, 0.12, p.z + 0.9);
      o.rotation.set(1.35, -p.heading + 0.7, 0, 'YXZ');
    } else {
      o.position.set(p.x, p.y, p.z);
      const flip = !p.ground && p.stunt?.t ? Math.min(1, p.stunt.t / 0.62) * Math.PI * 2 : 0;
      o.rotation.set(p.steer * 0.3 + (p.hard ? Math.sin(g.time * 19 + p.who.id) * -0.16 : 0), -p.heading, p.ramp ? 0.33 : 0, 'YXZ');
      body.position.y = 0.9;
      body.rotation.z = flip;
      for (const m of body.children) if (!m.userData.low) {
        m.position.y -= 0.9;
        m.userData.low = true;
      }
    }
    for (const w of wheels) w.rotation.z -= (p.v / 0.42) * dt;
  }

  let look = middle(0);
  let tilt = 0.0006;
  return {
    group,
    light: { sky: '#7cc4f0', fog: ['#cfe6f4', 70, 215], sun: '#fff0cf', power: 2.6, ground: '#a88a5a', soft: 1, from: [-10, 21, 8], reach: REACH + 6 },
    view(aspect) {
      look += (middle(g.cam + 5) - look) * 0.07;
      const d = Math.max((HALF + 4) / (TAN * aspect) + 10, 29);
      // First once around the summit, then behind them
      if (g.phase === 'ready' && g.t < 1.5) return { x: look - 3, y: 2, z: -4, d: d * 1.25, pitch: 0.16, swing: 0.75 - g.t * 0.3 };
      return { x: look, y: 2.4, z: g.phase === 'over' ? -3 : -0.5, d, pitch: 0.225, swing: 0 };
    },
    get flow() {
      return g.camV;
    },
    update(dt, time, part) {
      // The bodies are drawn between two steps, and so is the ground.
      const cam = g.cam - g.camV * (1 - part) / 60;
      const down = clamp(cam / LONG, 0, 1);
      run.position.z = cam;
      tilt += ((0.0007 + steep(cam + 30) * 0.0016) * (1 - between(cam, LONG - 130, LONG - 50) * 0.95) - tilt) * (1 - Math.exp(-dt * 1.5));
      bend.value = tilt;
      far.position.set(look * 0.6, -9 + down * 13, 0);
      puffs.position.set(look * 0.6 + Math.sin(time * 0.05) * 6, -15 + between(cam, 60, 330) ** 1.6 * 60, 0);
      puffs.visible = cam < 330;
      fans(all.tick(dt), time);
      g.players.forEach((p, i) => {
        equip(p, i, dt);
        const under = p.trick?.kind === 'tauchen';
        const spray = p.ground || under ? (Math.abs(p.vx) * 0.12 + p.v * 0.03) * (Math.abs(p.x - middle(p.s)) > HALF ? 2.5 : 1) : 0;
        if (Math.random() < dt * 24 * spray) t.bit(p.x - Math.sign(p.vx) * 0.3, p.y + 0.15, p.z + 0.4, [-p.vx * 0.3 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, -p.v * 0.5], DUST, 0.13);
        if (p.hard && Math.random() < dt * 22) t.bit(p.x + (Math.random() - 0.5) * 0.5, 0.2, p.z + 0.7, [(Math.random() - 0.5) * 2, 2, -p.v * 0.4], DUST, 0.17);
        if (p.boost > 0 && Math.random() < dt * 40) t.bit(p.x + (Math.random() - 0.5) * 0.6, p.y + 0.3, p.z + 0.6, [0, 0.6, -p.v * 0.4], Math.random() < 0.5 ? '#ff8a2e' : '#ffc928', 0.17);
        if (under && Math.random() < dt * 60) t.bit(p.x, 0.2, p.z, [(Math.random() - 0.5) * 4, 3, -p.v * 0.6], DUST, 0.22);
      });
      if (g.gust && Math.random() < dt * 60) t.bit(look + (Math.random() - 0.5) * 24, 1 + Math.random() * 5, -Math.random() * 14, [Math.sin(g.time * 1.3) * 16, 0, 0], '#ffffff', 0.12);
      cows.forEach((o, i) => {
        const k = g.cows[i];
        o.visible = !!k && g.cam - k.s < 25;
        if (!k) return;
        const off = Math.max(0, k.s - cam - 14);
        o.position.set(k.x, Math.abs(Math.sin(time * 7 + i)) * 0.06 - tilt * off * off, cam - k.s);
        o.quaternion.copy(UPRIGHT);
        o.rotateY(k.v > 0 ? 0 : Math.PI);
      });
      boulder.visible = !!g.boulder;
      if (g.boulder) {
        const off = Math.max(0, g.boulder.s - cam - 14);
        boulder.position.set(g.boulder.x, 1.6 - tilt * off * off, cam - g.boulder.s);
        boulder.rotation.x -= (g.boulder.v / 1.7) * dt;
        if (Math.random() < dt * 40) t.burst(g.boulder.x, 0.3, cam - g.boulder.s, 1, DUST, 4, 0.25, 7);
      }
      clouds.forEach((o, i) => {
        const k = g.clouds[i];
        o.visible = !!k;
        if (k) o.position.set(k.x, 0, cam - k.s);
      });
    },
    react(e) {
      const { x, y, z } = e;
      switch (e.kind) {
        case 'hit':
          t.burst(x, y, z, 7, '#fff3c4', 5, 0.11);
          break;
        case 'guard':
          t.burst(x, y - 0.4, z, 8, '#8fdcff', 5, 0.11);
          break;
        case 'down':
          t.burst(x, y, z, 24, DUST, 7, 0.24);
          break;
        case 'crash':
        case 'bump':
        case 'moo':
          t.burst(x, 0.8, z, 14, '#ffc928', 7, 0.13);
          t.shake(0.4);
          break;
        case 'land':
          t.burst(x, 0.1, z, 9, DUST, 4, 0.18);
          break;
        case 'stunt':
          t.burst(x, 1, z, 18, '#ffc928', 6, 0.13);
          all.cheer(1);
          break;
        case 'gate':
          t.burst(x, 0.6, z, 8, '#ffc928', 5, 0.11);
          break;
        case 'dig':
          t.burst(x, y, z, 26, DUST, 8, 0.24);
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
}
