import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { birdModel, type BirdModel } from './birds.ts';
import { anchorModel, cutter, plankModel } from './cutter.ts';
import { dune } from './dune.ts';
import { deck, ground, HULL, PLANK } from './land.ts';
import { melt, paint, paints, put, V } from './parts.ts';
import { WHEEL, type Bird, type Event, type Trip } from './sim.ts';

const { sin, cos, PI, max, min, abs } = Math;
const GRAINS = 260;
const PUFFS = 46;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The picture. It only looks at the trip and never changes it. */
export class Scene {
  readonly el = h('div.arena');
  private over = h('div.over');
  private gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 1, 160);
  private sun = new THREE.DirectionalLight('#ffdca0', 3.4);
  private M = paints();
  private boat = cutter(this.M);
  private land = dune(this.M);
  private anchors = [0, 1].map(() => ({ model: anchorModel(this.M), rope: put(new THREE.BufferGeometry(), this.M.rope) }));
  private planks = [0, 1, 2, 3].map(() => plankModel(this.M, PLANK.long));
  private rocks = new Map<object, THREE.Object3D>();
  private balls: THREE.Object3D[] = [];
  private birds = new Map<number, { look: string; m: BirdModel; tag: HTMLElement; walk: number; x: number; z: number }>();
  private grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), paint('#f0bd70', { roughness: 1 }), GRAINS);
  private grain = Array.from({ length: GRAINS }, () => ({ life: 0, p: V(0, -99, 0), v: V(0, 0, 0) }));
  private nextGrain = 0;
  private puffPaint = paint('#fff6e8', { transparent: true, opacity: 0.8 });
  private puffs = Array.from({ length: PUFFS }, () => ({ o: put(new THREE.SphereGeometry(0.17, 12, 9), this.puffPaint), life: 0, long: 1, v: V(0, 0, 0), size: 1 }));
  private nextPuff = 0;
  private smoke = 0;
  private t = 0;
  private look = V(0, 4, 0);
  private far = 18;
  private spin = 0;
  private lastX = 0;
  private flagUp = 0;
  private slow = 0;
  private sharp = Math.min(devicePixelRatio, 1.75);
  private resize = new ResizeObserver(() => this.size());
  /** Closer, for choosing birds. */
  lobby = true;

  constructor() {
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NeutralToneMapping;
    const pm = new THREE.PMREMGenerator(this.gl);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pm.dispose();
    this.scene.fog = new THREE.Fog('#ffe6b0', 45, 95);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -14, near: 1, far: 70 });
    this.scene.add(this.sun, this.sun.target, new THREE.HemisphereLight('#bfe6f2', '#e0a05a', 1), this.boat.group, this.land.group, this.grains, ...this.planks, ...this.puffs.map((p) => p.o), ...this.anchors.flatMap((a) => [a.model, a.rope]));
    this.grains.frustumCulled = false;
    for (const p of this.puffs) {
      p.o.castShadow = false;
      p.o.visible = false;
    }
    for (const a of this.anchors) a.rope.frustumCulled = false;
    this.el.append(this.gl.domElement, this.over);
    this.resize.observe(this.el);
  }
  private size() {
    const { clientWidth: w, clientHeight: hh } = this.el;
    if (!w || !hh) return;
    this.gl.setPixelRatio(this.sharp);
    this.gl.setSize(w, hh, false);
    this.cam.aspect = w / hh;
    this.cam.updateProjectionMatrix();
  }

  // ---- Small things that fly

  private spray(x: number, y: number, z: number, n: number, force: number, dir = 0) {
    for (let i = 0; i < n; i++) {
      const g = this.grain[this.nextGrain++ % GRAINS]!;
      g.life = 0.9;
      g.p.set(x, y, z + (Math.random() - 0.5) * 0.3);
      g.v.set((Math.random() - 0.5) * force + dir * force, force * (0.5 + Math.random() * 0.8), (Math.random() - 0.5) * force);
    }
  }
  private puff(x: number, y: number, z: number, v: THREE.Vector3, size = 1, long = 1.6) {
    const p = this.puffs[this.nextPuff++ % PUFFS]!;
    Object.assign(p, { life: long, long, size });
    p.o.position.set(x, y, z);
    p.v.copy(v);
  }
  hear(e: Event) {
    const { x, y, z } = e;
    if (e.kind === 'land' || e.kind === 'plank') this.spray(x, y, z, 7, 2);
    if (e.kind === 'anchor' || e.kind === 'thump') this.spray(x, y, z, 22, 4);
    if (e.kind === 'tumble' || e.kind === 'bounce') this.spray(x, y, z, 10, 3);
    if (e.kind === 'crash' || e.kind === 'tip') {
      this.spray(x, y + 0.4, z, 40, 6);
      for (let i = 0; i < 8; i++) this.puff(x, y + 0.5, z, V((Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 3), 2.2, 1.1);
    }
    if (e.kind === 'ring' || e.kind === 'reset' || e.kind === 'patched') for (let i = 0; i < 6; i++) this.puff(x, y + 0.8, z, V((Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2), 1.4, 0.8);
  }

  // ---- One picture

  render(dt: number, trip: Trip, inputs: { x: number; z: number }[] = []) {
    this.t += dt;
    const { t } = this;
    const b = trip.boat;
    const B = this.boat;
    B.group.position.set(b.x, b.y, b.z);
    B.group.rotation.set(b.roll, b.yaw, b.pitch);
    B.group.updateMatrixWorld();
    const moved = (b.x - this.lastX) / cos(b.yaw);
    this.lastX = b.x;
    const slip = b.gas && abs(b.v) < 0.4 ? b.gas * 5 * dt : 0;
    this.spin -= abs(moved) < 2 ? moved / WHEEL + slip : 0;
    for (const w of B.wheels) {
      let ly = -0.1;
      if (b.tipped) ly = -0.35;
      else for (let i = 0; i < 2; i++) {
        const p = trip.toWorld(w.x, ly, w.z);
        ly = max(-0.6, min(0.14, ly + trip.surface(p.x, p.z) + WHEEL - p.y));
      }
      w.wheel.position.y = ly;
      w.wheel.rotation.z = this.spin;
      w.spring.position.y = ly;
      w.spring.scale.y = max(0.25, 0.62 - ly);
      w.axle.position.y = ly;
      if ((slip || abs(b.v) > 0.4) && !b.air && !b.tipped && Math.random() < dt * (slip ? 14 : 5)) {
        const p = trip.toWorld(w.x - 0.5 * Math.sign(b.gas || b.v), 0, w.z);
        this.spray(p.x, trip.surface(p.x, p.z) + 0.05, p.z, 1, slip ? 3 : 1.8, -Math.sign(b.gas || b.v) * 0.5);
      }
    }
    B.helm.rotation.z += (b.yaw * 3 - B.helm.rotation.z) * min(1, 8 * dt);
    B.drum.rotation.z -= trip.anchors.reduce((s, a) => s + a.power, 0) * 5 * dt;
    const cloth = B.sheet.geometry.attributes.position!;
    for (let i = 0; i < cloth.count; i++) {
      const x = B.still[i * 3]!;
      cloth.setY(i, B.still[i * 3 + 1]! * (1 - x * 0.45) - x * 0.1);
      cloth.setZ(i, 0.16 * x * sin(x * 7 - t * 6));
    }
    cloth.needsUpdate = true;
    // Steam: from the funnel when it works, from every leak all the time.
    this.smoke -= dt * (0.8 + abs(b.gas) * 3);
    if (this.smoke < 0) {
      this.smoke = 0.95;
      const p = trip.toWorld(-1.75, 3.7, 0.45);
      this.puff(p.x, p.y, p.z, V(-0.7 + b.v * 0.3, 1.1, 0), b.gas ? 1.5 : 0.9);
      for (const l of b.leaks) {
        const q = trip.toWorld(l.lx, 0.95, l.side * 1.2);
        this.puff(q.x, q.y, q.z, V((Math.random() - 0.5) * 0.6, 1, l.side * 2.4), 0.9 * (1 - l.fixed * 0.7), 0.7);
      }
    }
    B.patches.forEach((p, i) => {
      const l = b.leaks[i];
      p.visible = !!l;
      if (!l) return;
      p.position.set(l.lx, 0.95, l.side * 1.18);
      p.rotation.y = (1 - l.fixed) * 1.2;
      p.scale.setScalar(0.5 + l.fixed * 0.5);
    });

    this.showThings(trip, dt);
    trip.birds.forEach((x, i) => this.showBird(trip, x, inputs[i], dt));
    for (const [id, v] of this.birds) if (!trip.birds.some((x) => x.who.id === id)) this.forget(id, v);

    this.flagUp += ((trip.flag > 20 ? 2.55 : 0) - this.flagUp) * min(1, 2 * dt);
    this.land.flag.position.y = 0.9 + this.flagUp;
    this.land.flag.rotation.y = 0.25 * sin(t * 2.2);
    this.land.tufts.forEach((g, i) => (g.rotation.z = 0.06 * sin(t * 1.6 + i)));
    this.land.clouds.forEach((c, i) => (c.rotation.y = 0.18 * sin(t * 0.4 + i * 2)));
    this.fly(dt);
    this.camera(trip, dt);
    this.gl.render(this.scene, this.cam);
    this.tags(trip);
    this.pace(dt);
  }

  private showThings(trip: Trip, dt: number) {
    const b = trip.boat;
    let stack = 0;
    trip.planks.forEach((p, i) => {
      const o = this.planks[i]!;
      o.scale.setScalar(1);
      if (p.at === 'laid') {
        o.position.set(p.x, (p.a + p.b) / 2 + 0.06, p.z);
        o.rotation.set(0, 0, Math.atan2(p.b - p.a, 2 * PLANK.long));
        return;
      }
      o.scale.set(0.42, 1, 0.3);
      const by = trip.birds.find((x) => x.carry === p);
      if (by) {
        o.position.set(by.x, by.y + 1.95, by.z);
        o.rotation.set(0, -by.heading, 0.06 * sin(this.t * 9));
        o.scale.set(0.6, 1, 0.42);
      } else {
        const w = trip.toWorld(HULL.rack, deck(HULL.rack) + 0.1 + 0.15 * stack++, 0);
        o.position.set(w.x, w.y, w.z);
        o.rotation.set(b.roll, b.yaw, b.pitch, 'YZX');
      }
    });
    this.anchors.forEach(({ model, rope }, i) => {
      const a = trip.anchors[i];
      model.visible = !!a;
      rope.visible = !!a && a.at !== 'home';
      if (!a) return;
      const bow = trip.bow();
      const start = trip.toWorld(HULL.winch, 1.8, i ? -0.2 : 0);
      let end = bow;
      if (a.at === 'home') {
        const w = trip.toWorld(2.55, 1.2, i ? -0.55 : 0.55);
        model.position.set(w.x, w.y, w.z);
        model.rotation.set(0, b.yaw, b.pitch * 0.4);
        model.scale.setScalar(0.75);
        return;
      }
      model.scale.setScalar(1);
      const by = trip.birds.find((x) => x.carry === a);
      if (by) {
        end = { x: by.x - cos(by.heading) * 0.5, y: by.y + 1.3, z: by.z - sin(by.heading) * 0.5 };
        model.position.set(by.x, by.y + 1.85, by.z);
        model.rotation.set(0, -by.heading, PI / 2);
      } else if (a.at === 'fly') {
        end = a;
        model.position.set(a.x, a.y, a.z);
        model.rotation.set(0, 0, model.rotation.z - 9 * dt);
      } else {
        const d = Math.atan2(a.z - bow.z, a.x - bow.x);
        model.position.set(a.x, a.y + 0.22, a.z);
        model.rotation.set(0, -d, 0.85);
        end = { x: a.x - cos(d) * 0.63, y: a.y + 0.82, z: a.z - sin(d) * 0.63 };
      }
      const pts = [V(start.x, start.y, start.z), V(bow.x, bow.y, bow.z)];
      const tight = a.at === 'set' ? max(min(1, a.power * 1.6), Math.hypot(a.x - bow.x, a.z - bow.z) > a.rope - 0.1 ? 0.75 : 0) : 0.2;
      for (let j = 1; j <= 9; j++) {
        const k = j / 9;
        const q = V(mix(bow.x, end.x, k), 0, mix(bow.z, end.z, k));
        const y = mix(bow.y, end.y, k) - (0.1 + 0.9 * (1 - tight)) * 4 * k * (1 - k) + 0.015 * sin(this.t * 40 + j) * tight;
        q.y = j < 9 ? max(ground(q.x, q.z) + 0.06, y) : end.y;
        pts.push(q);
      }
      rope.geometry.dispose();
      rope.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.055, 6);
    });
    for (const r of trip.rocks) if (!this.rocks.has(r)) {
      const o = put(new THREE.IcosahedronGeometry(r.r, 1), this.M.rock, r.x, ground(r.x, r.z) + r.r * 0.3, r.z, this.scene);
      o.scale.set(1.1, 0.95, 1);
      o.rotation.y = r.x;
      this.rocks.set(r, o);
    }
    for (const [r, o] of this.rocks) if (!trip.rocks.includes(r as Trip['rocks'][number])) {
      this.scene.remove(o);
      (o as THREE.Mesh).geometry.dispose();
      this.rocks.delete(r);
    }
    while (this.balls.length < trip.balls.length) {
      // A beach ball in six slices.
      const g = new THREE.Group();
      for (let i = 0; i < 6; i++) put(new THREE.SphereGeometry(1, 6, 16, (i * PI) / 3, PI / 3), [this.M.red, this.M.white, this.M.yellow, this.M.white, this.M.teal, this.M.white][i]!, 0, 0, 0, g);
      this.balls.push(melt(g));
      this.scene.add(g);
    }
    this.balls.forEach((o, i) => {
      const x = trip.balls[i];
      o.visible = !!x;
      if (!x) return;
      o.scale.setScalar(x.r);
      o.position.set(x.x, x.y, x.z);
      o.rotation.set(0.5, 0, o.rotation.z - (x.vx * dt) / x.r);
    });
  }

  private showBird(trip: Trip, b: Bird, input: { x: number; z: number } | undefined, dt: number) {
    const look = `${b.who.char}/${b.who.color}/${b.who.name}`;
    let v = this.birds.get(b.who.id);
    if (v && v.look !== look) {
      this.forget(b.who.id, v);
      v = undefined;
    }
    if (!v) {
      const m = birdModel(this.M, b.who.char, b.who.color);
      const tag = h('div.name', { style: { '--pawn': pawnHex(b.who.color) } }, h('b', null, b.who.name));
      this.scene.add(m.group);
      this.over.append(tag);
      this.birds.set(b.who.id, (v = { look, m, tag, walk: 0, x: b.x, z: b.z }));
    }
    const { group, up, hat, wings, feet, eyes, buoy } = v.m;
    const { t } = this;
    const on = b.mode === 'deck' || b.mode === 'helm' || b.mode === 'winch';
    const speed = on ? (input ? Math.hypot(input.x, input.z) : 0) * (b.mode === 'deck' ? 3 : 0) : Math.hypot(b.x - v.x, b.z - v.z) / max(dt, 0.001);
    v.x = b.x;
    v.z = b.z;
    v.walk += min(8, speed) * dt * 3.4;
    group.position.set(b.x, b.y, b.z);
    group.rotation.set(on ? trip.boat.roll * 0.5 : 0, -b.heading, 0);
    group.scale.setScalar(on ? 0.98 : 1.12);
    up.position.set(0, 0, 0);
    up.rotation.set(0, 0, 0);
    up.scale.set(1, 1, 1);
    buoy.visible = b.mode === 'ring';
    const phase = b.who.id * 1.7;
    let wing = 0.12 + 0.04 * sin(t * 2 + phase);
    let reach = 0;
    let step = min(1, speed / 3);
    if (b.mode === 'push' || b.mode === 'patch') {
      up.rotation.z = -0.35 + 0.05 * sin(t * 9 + phase);
      reach = 1.25;
      step = 0.8;
      v.walk += dt * 7;
      if (b.mode === 'push' && Math.random() < dt * 5) this.spray(b.x, b.y + 0.05, b.z, 1, 2);
    } else if (b.mode === 'helm') reach = 1 + 0.15 * sin(t * 5);
    else if (b.mode === 'winch') {
      const p = trip.anchors.reduce((s, a) => max(s, a.power), 0);
      reach = 0.9 + 0.5 * sin(t * 9) * p;
      up.rotation.z = -0.15 - 0.2 * sin(t * 9) * p;
    } else if (b.mode === 'tumble') {
      up.position.y = 0.5;
      group.rotation.z = b.t * 9;
      wing = 1.6 + 0.6 * sin(t * 30);
    } else if (b.mode === 'held') {
      up.rotation.x = 0.2 * sin(t * 12);
      wing = 1.4 + 0.5 * sin(t * 24);
    } else if (b.carry) wing = 2.5;
    else if (b.air) wing = 1.3 + 0.8 * sin(t * 28);
    if (b.asleep) up.scale.set(1.06, 0.86 + 0.02 * sin(t * 1.5), 1.06);
    up.position.y += abs(sin(v.walk)) * 0.07 * step;
    up.rotation.x += sin(v.walk) * 0.09 * step;
    hat.position.y = 1.39 + max(0, -b.vy) * 0.012;
    wings.forEach((w, i) => w.rotation.set((i ? -1 : 1) * wing, 0, reach));
    feet.forEach((f, i) => {
      const s = sin(v.walk + i * PI) * step;
      f.position.set(s * 0.2, max(0, cos(v.walk + i * PI)) * 0.14 * step, f.position.z);
    });
    eyes.scale.y = b.asleep || (t + phase) % 3.9 < 0.12 ? 0.1 : 1;
  }
  private forget(id: number, v: { m: BirdModel; tag: HTMLElement }) {
    v.m.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.scene.remove(v.m.group);
    v.tag.remove();
    this.birds.delete(id);
  }

  private fly(dt: number) {
    const m = new THREE.Matrix4();
    this.grain.forEach((g, i) => {
      if (g.life > 0) {
        g.life -= dt;
        g.v.y -= 9 * dt;
        g.p.addScaledVector(g.v, dt);
        if (g.p.y < ground(g.p.x, g.p.z)) g.life = 0;
      }
      const s = g.life > 0 ? min(1, g.life * 2.5) : 0;
      this.grains.setMatrixAt(i, m.makeScale(s, s, s).setPosition(g.p));
    });
    this.grains.instanceMatrix.needsUpdate = true;
    for (const p of this.puffs) {
      p.o.visible = p.life > 0;
      if (p.life <= 0) continue;
      p.life -= dt;
      p.o.position.addScaledVector(p.v, dt);
      const k = 1 - p.life / p.long;
      p.o.scale.setScalar(max(0.01, p.size * (0.4 + 1.1 * sin(min(1, k * 1.05) * PI))));
    }
  }

  /** Everybody stays in the picture: the more they spread, the further away it is. */
  private camera(trip: Trip, dt: number) {
    const b = trip.boat;
    let [l, r, lo, hi] = [b.x - 4, b.x + 4.5, b.y - 1, b.y + 4.5];
    for (const o of trip.birds) {
      if (o.asleep || o.mode === 'ring' || abs(o.x - b.x) > 28 || o.y < b.y - 14) continue;
      l = min(l, o.x - 2);
      r = max(r, o.x + 2);
      lo = min(lo, o.y);
      hi = max(hi, o.y + 2.5);
    }
    for (const a of trip.anchors) if (a.at === 'set' || a.at === 'fly') {
      r = max(r, a.x + 1);
      hi = max(hi, a.y + 1.5);
    }
    const ahead = this.lobby ? -0.6 : 1.6;
    const tan = Math.tan((this.cam.fov * PI) / 360);
    const want = this.lobby ? max(17.5, 20 / this.cam.aspect) : max(17, 6 + (hi - lo) / 2 / tan, 5 + (r - l + 3) / 2 / tan / this.cam.aspect);
    const k = this.t < 0.2 ? 1 : 1 - Math.exp(-2.6 * dt);
    this.look.lerp(V((l + r) / 2 + ahead, (lo + hi) / 2 - (this.lobby ? 1.3 : 0.6), 0), k);
    this.far = mix(this.far, want, k);
    this.cam.position.copy(this.look).add(V(-0.2, 0.3, 1).normalize().multiplyScalar(this.far));
    this.cam.lookAt(this.look);
    (this.scene.fog as THREE.Fog).near = this.far + 14;
    (this.scene.fog as THREE.Fog).far = this.far + 62;
    this.sun.target.position.copy(this.look);
    this.sun.position.copy(this.look).add(V(-18, 26, 20));
  }

  private tags(trip: Trip) {
    const { clientWidth: w, clientHeight: hh } = this.el;
    for (const b of trip.birds) {
      const v = this.birds.get(b.who.id);
      if (!v) continue;
      const p = V(b.x, b.y + (b.carry ? 2.75 : 2.15), b.z).project(this.cam);
      const [x, y] = [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * hh];
      // Whoever is out of the picture has an arrow at its edge.
      const [ex, ey] = [min(w - 50, max(50, x)), min(hh - 30, max(50, y))];
      v.tag.classList.toggle('outside', ex !== x || ey !== y);
      v.tag.classList.toggle('asleep', b.asleep);
      v.tag.style.transform = `translate(${ex}px, ${ey}px) translate(-50%, -100%)`;
    }
  }
  /** A slow device gets fewer pixels rather than fewer pictures. */
  private pace(dt: number) {
    this.slow = this.slow * 0.98 + (dt > 0.024 ? 0.02 : 0);
    if (this.slow > 0.6 && this.sharp > 0.7) {
      this.sharp = max(0.7, this.sharp * 0.82);
      this.slow = 0;
      this.size();
    }
  }
  destroy() {
    this.resize.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) if (x) {
        (x as THREE.MeshStandardMaterial).map?.dispose();
        x.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
