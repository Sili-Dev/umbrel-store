import * as THREE from 'three';
import { pawnHex } from '../../lib/dom.ts';
import type { Kart, Race } from './sim.ts';
import { ROAD, WALL, type Track } from './track.ts';

const INK = 0x13271f;
const mat = (color: THREE.ColorRepresentation) => new THREE.MeshLambertMaterial({ color });
const shared = <T,>(make: () => T) => {
  let v: T | undefined;
  return () => (v ??= make());
};

/** A flat or upright band along the track, coloured in stretches. */
function band(track: Track, a: [number, number], b: [number, number], colors: string[], stretch: number, from = 0, to = track.length) {
  const pos: number[] = [];
  const col: number[] = [];
  const palette = colors.map((c) => new THREE.Color(c));
  const step = Math.min(stretch, 2);
  for (let s = from; s < to - 0.01; s += step) {
    const e = Math.min(to, s + step);
    const [p, q, r, t] = [track.at(s, a[0]), track.at(s, b[0]), track.at(e, a[0]), track.at(e, b[0])];
    pos.push(p.x, a[1], p.z, r.x, a[1], r.z, q.x, b[1], q.z, q.x, b[1], q.z, r.x, a[1], r.z, t.x, b[1], t.z);
    const c = palette[Math.floor(s / stretch + 0.001) % palette.length]!;
    for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

const pawnShape = shared(() => new THREE.LatheGeometry([[0, 0], [0.62, 0], [0.6, 0.18], [0.36, 0.5], [0.24, 0.95], [0.3, 1.0], [0, 1.02]].map(([x, y]) => new THREE.Vector2(x, y)), 18));

function kartModel(color: number) {
  const paint = mat(pawnHex(color));
  const dark = mat(0x2b2d38);
  const cream = mat(0xfffdf6);
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  // Forward is +x.
  add(new THREE.BoxGeometry(2.5, 0.42, 1.25), paint, 0, 0.55, 0);
  add(new THREE.BoxGeometry(0.7, 0.3, 1.0), cream, 1.45, 0.5, 0);
  add(new THREE.BoxGeometry(0.35, 0.65, 1.15), paint, -1.1, 0.98, 0);
  add(new THREE.BoxGeometry(0.4, 0.12, 1.9), cream, -1.35, 1.38, 0);
  const wheel = new THREE.CylinderGeometry(0.46, 0.46, 0.42, 14).rotateX(Math.PI / 2);
  const wheels = [[0.95, 0.85], [0.95, -0.85], [-0.95, 0.9], [-0.95, -0.9]].map(([x, z]) => add(wheel, dark, x!, 0.46, z!));
  add(pawnShape(), paint, -0.25, 0.7, 0);
  add(new THREE.SphereGeometry(0.5, 20, 14), paint, -0.25, 2.1, 0);
  add(new THREE.SphereGeometry(0.36, 16, 10), cream, 0.0, 2.12, 0).scale.set(0.95, 0.5, 1.1);
  const shadow = add(new THREE.CircleGeometry(1.7, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.28 }), 0, 0.06, 0);
  shadow.scale.set(1.05, 1, 0.72);
  const flames = new THREE.Group();
  for (const z of [-0.4, 0.4]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 8).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc928 }));
    f.position.set(-2.1, 0.6, z);
    flames.add(f);
  }
  g.add(flames);
  const bubble = add(new THREE.SphereGeometry(2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.35, depthWrite: false }), 0, 1.1, 0);
  const sparks = [-0.95, 0.95].map((z) => add(new THREE.IcosahedronGeometry(0.3), new THREE.MeshBasicMaterial({ color: 0xffffff }), -1.35, 0.25, z));
  return { g, wheels, flames, bubble, sparks, lean: 0 };
}

/** Draws a race. Reads the simulation, never changes it. */
export class Scene {
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private scene = new THREE.Scene();
  private models: ReturnType<typeof kartModel>[];
  private boxes: THREE.Mesh[];
  private balls: THREE.Mesh[] = [];
  private puddles: THREE.Mesh[] = [];
  private cams: { cam: THREE.PerspectiveCamera; heading: number; kart: Kart }[];
  private race: Race;
  private size = { w: 0, h: 0 };
  canvas = this.renderer.domElement;

  constructor(race: Race, watched: Kart[]) {
    this.race = race;
    const { scene } = this;
    scene.background = new THREE.Color('#8fc8ff');
    scene.fog = new THREE.Fog('#bfe0ff', 120, 340);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8fae7a, 2.4));
    const sun = new THREE.DirectionalLight(0xfff0cc, 1.7);
    sun.position.set(60, 100, -40);
    scene.add(sun);
    this.world(race.track);
    this.models = race.karts.map((k) => {
      const m = kartModel(k.racer.color);
      scene.add(m.g);
      return m;
    });
    const box = new THREE.BoxGeometry(1.7, 1.7, 1.7);
    this.boxes = race.boxes.map((b) => {
      const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0xff8cc0, emissive: 0x661f40, transparent: true, opacity: 0.88 }));
      m.position.set(b.x, 1.5, b.z);
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xfffdf6 })));
      scene.add(m);
      return m;
    });
    this.cams = watched.map((kart) => ({ cam: new THREE.PerspectiveCamera(68, 1, 0.3, 500), heading: kart.heading, kart }));
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, watched.length > 1 ? 1 : 1.5));
  }

  private world(track: Track) {
    const { scene } = this;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9bd05a }));
    ground.position.y = -0.1;
    scene.add(ground);
    const n = track.length;
    // The stretches must divide the track, or the last one is cut short.
    const fit = (m: number) => n / (Math.round(n / m / 2) * 2);
    scene.add(
      band(track, [-WALL - 1, -0.02], [WALL + 1, -0.02], ['#8cc44d', '#96cf55'], fit(9)),
      band(track, [-ROAD, 0], [ROAD, 0], ['#585b6e', '#5d6074'], fit(12)),
      band(track, [-ROAD - 0.9, 0.02], [-ROAD, 0.02], ['#ff5a47', '#fffdf6'], fit(3)),
      band(track, [ROAD, 0.02], [ROAD + 0.9, 0.02], ['#ff5a47', '#fffdf6'], fit(3)),
    );
    for (let s = 0; s < n; s += 9) scene.add(band(track, [-0.18, 0.02], [0.18, 0.02], ['#fffdf6'], 4, s, s + 3.6));
    for (const side of [-1, 1]) {
      const l = side * (WALL + 1.3);
      scene.add(band(track, [l, 0], [l, 1.1], ['#4f97ff', '#fffdf6'], fit(5)), band(track, [l, 1.1], [l + side * 0.6, 1.1], ['#2f6bd0', '#e2dfd2'], fit(5)));
    }
    // Start line and arch
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 10; i++) {
        const w = (ROAD * 2) / 10;
        scene.add(band(track, [-ROAD + i * w, 0.03], [-ROAD + (i + 1) * w, 0.03], [(i + row) % 2 ? '#13271f' : '#fffdf6'], 1, row * 1.2, row * 1.2 + 1.2));
      }
    const a = track.at(1.8, 0);
    const arch = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, WALL * 2 + 4), mat(0xffc928));
    bar.position.y = 8;
    arch.add(bar);
    for (const z of [-WALL - 1.6, WALL + 1.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 9, 12), mat(0xff5a47));
      post.position.set(0, 4.5, z);
      arch.add(post);
    }
    arch.position.set(a.x, 0, a.z);
    arch.rotation.y = -a.heading;
    scene.add(arch);

    for (const p of this.race.pads)
      for (let i = 0; i < 3; i++) {
        const at = (s: number, lat: number) => {
          const q = track.at(p.s - 2.4 + i * 1.7 + s, p.lat + lat);
          return [q.x, 0.05, q.z];
        };
        const g = new THREE.BufferGeometry();
        const v = [at(0, -2), at(1.6, 0), at(0.9, -2), at(1.6, 0), at(2.5, 0), at(0.9, -2), at(0, 2), at(0.9, 2), at(1.6, 0), at(1.6, 0), at(0.9, 2), at(2.5, 0)];
        g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
        scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc928, side: THREE.DoubleSide })));
      }

    // Trees and hills, the same ones every time.
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const spots: [number, number, number][] = [];
    const line = Array.from({ length: Math.floor(n / 4) }, (_, i) => track.at(i * 4, 0));
    while (spots.length < 230) {
      const x = -260 + rnd() * 500;
      const z = -70 + rnd() * 320;
      if (line.every((q) => Math.hypot(q.x - x, q.z - z) > WALL + 6)) spots.push([x, z, 0.8 + rnd() * 0.9]);
    }
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.55, 2.4, 6), mat(0x8b5230), spots.length);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.5, 1), new THREE.MeshLambertMaterial({ flatShading: true }), spots.length);
    const greens = ['#3f9b4b', '#2f8450', '#5cb04a', '#ff963a'].map((c) => new THREE.Color(c));
    const m = new THREE.Matrix4();
    spots.forEach(([x, z, k], i) => {
      trunk.setMatrixAt(i, m.makeScale(k, k, k).setPosition(x, 1.2 * k, z));
      crown.setMatrixAt(i, m.makeScale(k, k * 1.15, k).setPosition(x, 4.3 * k, z));
      crown.setColorAt(i, greens[rnd() < 0.08 ? 3 : Math.floor(rnd() * 3)]!);
    });
    scene.add(trunk, crown);
    for (let i = 0; i < 16; i++) {
      const w = (i / 16) * Math.PI * 2;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(60, 20, 10), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x7dbd5a : 0x6cae5c }));
      hill.scale.set(1.2, 0.35 + rnd() * 0.45, 1.2);
      hill.position.set(-10 + Math.cos(w) * 330, -6, 80 + Math.sin(w) * 270);
      scene.add(hill);
    }
  }

  /** Places the models and draws one picture per watched kart. `rects`: left, top, width, height from 0 to 1. */
  render(dt: number, rects: [number, number, number, number][]) {
    const { race } = this;
    const time = race.clock;
    race.karts.forEach((k, i) => {
      const m = this.models[i]!;
      m.lean += ((k.drift ? k.drift * 0.42 : 0) - m.lean) * Math.min(1, dt * 9);
      m.g.position.set(k.x, k.boost ? Math.abs(Math.sin(time * 30)) * 0.05 : 0, k.z);
      m.g.rotation.y = -(k.heading + m.lean + (k.spin ? (1.1 - k.spin) * 11.4 : 0));
      for (const w of m.wheels) w.rotation.z -= (k.speed * dt) / 0.46;
      m.flames.visible = k.boost > 0;
      m.flames.scale.x = 0.8 + Math.random() * 0.5;
      m.bubble.visible = k.shield > 0 && (k.shield > 2 || Math.sin(time * 18) > 0);
      for (const s of m.sparks) {
        s.visible = k.drift !== 0 && k.charge > 0.25;
        s.scale.setScalar(0.6 + Math.random() * 0.9);
        (s.material as THREE.MeshBasicMaterial).color.set(k.charge > 1.7 ? 0xff5a47 : k.charge > 0.7 ? 0xffc928 : 0xffffff);
      }
    });
    race.boxes.forEach((b, i) => {
      const m = this.boxes[i]!;
      m.visible = !b.back;
      m.rotation.set(time * 0.9, time * 1.3 + i, 0);
    });
    this.pool(this.balls, race.balls.length, () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 2), mat(0xff5a47)));
    race.balls.forEach((b, i) => {
      const p = race.track.at(b.s, b.lat);
      this.balls[i]!.position.set(p.x, 0.95 + Math.abs(Math.sin(time * 9)) * 0.5, p.z);
    });
    this.pool(this.puddles, race.puddles.length, () => new THREE.Mesh(new THREE.CircleGeometry(1.7, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7a4526 })));
    race.puddles.forEach((p, i) => this.puddles[i]!.position.set(p.x, 0.07, p.z));

    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w !== this.size.w || h !== this.size.h) {
      this.size = { w, h };
      this.renderer.setSize(w, h, false);
    }
    this.renderer.setScissorTest(true);
    this.cams.forEach((c, i) => {
      const [l, t, rw, rh] = rects[i]!;
      const box = [l * w, (1 - t - rh) * h, rw * w, rh * h] as const;
      this.renderer.setViewport(...box);
      this.renderer.setScissor(...box);
      const { cam, kart } = c;
      const turn = Math.atan2(Math.sin(kart.heading - c.heading), Math.cos(kart.heading - c.heading));
      c.heading += turn * Math.min(1, dt * 6);
      const fx = Math.cos(c.heading);
      const fz = Math.sin(c.heading);
      cam.position.set(kart.x - fx * 7.4, 4.5, kart.z - fz * 7.4);
      cam.lookAt(kart.x + fx * 7, 1.1, kart.z + fz * 7);
      cam.aspect = (rw * w) / (rh * h || 1);
      cam.fov += ((kart.boost ? 80 : 68) - cam.fov) * Math.min(1, dt * 5);
      cam.updateProjectionMatrix();
      this.renderer.render(this.scene, cam);
    });
  }

  private pool(list: THREE.Mesh[], n: number, make: () => THREE.Mesh) {
    while (list.length < n) {
      const m = make();
      list.push(m);
      this.scene.add(m);
    }
    list.forEach((m, i) => (m.visible = i < n));
  }

  destroy() {
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
