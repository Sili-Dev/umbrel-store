import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { ball, box, melt, paint, painted, put, rod, turned } from '../kutter/parts.ts';
import { bake, footShape, ghostBody, guardBody, guestBody, rollShape } from './figure.ts';
import { BENCHES, D, EXITS, PLACES, SHOP, STATUE, W, WALL, WCS } from './museum.ts';
import { drawMotif, drawSheet, MOTIFS } from './paintings.ts';
import type { Event, Guest, Museum } from './sim.ts';

const PIC = { w: 2.7, h: 2.02, y: 1.28, lean: 0.3 };
const HIGH = 2.5;
const CROWDED = 60;

function letters(text: string, color: string, back: string, w = 256) {
  return painted(w, 64, (g) => {
    g.fillStyle = back;
    g.fillRect(0, 0, w, 64);
    g.fillStyle = color;
    g.font = "44px 'Lilita One', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, 35);
  });
}
function parquet() {
  const t = painted(512, 512, (g) => {
    const tone = ['#c99560', '#bd8853', '#d2a06c', '#c48f5a'];
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++)
        for (let k = 0; k < 4; k++) {
          g.fillStyle = tone[(x * 7 + y * 3 + k * 5) % 4]!;
          if ((x + y) % 2) g.fillRect(x * 64, y * 64 + k * 16, 63.2, 15.2);
          else g.fillRect(x * 64 + k * 16, y * 64, 15.2, 63.2);
        }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 6, D / 6);
  return t;
}

function house() {
  const g = new THREE.Group();
  const [red, green, skirting, trim, stone] = [paint('#8e2f3c'), paint('#2f5d54'), paint('#f2e6cb'), paint('#d8ab4a', { roughness: 0.35, metalness: 0.4 }), paint('#e9e3d6')];
  const wall = (w: number, x: number, z: number, m: THREE.Material, d = WALL.thick, high = HIGH) => {
    box(w, high, d, m, x, high / 2, z, g, 0.02);
    box(w + 0.02, 0.28, d + 0.08, skirting, x, 0.14, z, g, 0.02);
    box(w + 0.04, 0.12, d + 0.12, trim, x, high, z, g, 0.03);
  };
  wall(W + 0.8, 0, -D / 2 - 0.2, red);
  for (const s of [-1, 1]) {
    box(0.4, HIGH, D, red, s * (W / 2 + 0.2), HIGH / 2, 0, g, 0.02);
    box(0.5, 0.12, D, trim, s * (W / 2 + 0.2), HIGH, 0, g, 0.03);
  }
  // Low in front, so the sofa can look in. Open at the exits.
  const open = 1.3;
  for (const [a, b] of [[-W / 2 - 0.4, EXITS[0]!.x - open], [EXITS[0]!.x + open, EXITS[1]!.x - open], [EXITS[1]!.x + open, W / 2 + 0.4]] as const) {
    box(b - a, 0.5, 0.35, red, (a + b) / 2, 0.25, D / 2 + 0.2, g, 0.02);
    box(b - a + 0.04, 0.1, 0.42, trim, (a + b) / 2, 0.52, D / 2 + 0.2, g, 0.03);
  }
  for (const [a, b] of WALL.pieces) {
    wall(b - a, (a + b) / 2, WALL.z, green);
    // Plants behind it: nobody is to vanish there.
    for (let x = a + 0.5; x < b; x += 1.3) {
      box(1.15, 0.42, 0.75, stone, x + 0.1, 0.21, WALL.z - 0.8, g, 0.05);
      for (let k = 0; k < 4; k++) ball(0.3, k % 2 ? paint('#4f8f4a') : paint('#6bb058'), x - 0.25 + k * 0.24, 0.62 + (k % 3) * 0.16, WALL.z - 0.85 + (k % 2) * 0.16, g, 1, 1.15, 1);
    }
  }
  const door = paint('#ffffff', { map: letters('WC', '#fffdf6', '#2f6bff') });
  for (const w of WCS) {
    const [x, z, wide, deep] = [(w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2, w.x1 - w.x0, w.z1 - w.z0];
    box(wide, 2.2, deep, paint('#dff0ee'), x, 1.1, z, g, 0.03);
    box(wide + 0.15, 0.14, deep + 0.15, trim, x, 2.25, z, g, 0.03);
    box(1.3, 1.75, 0.1, paint('#35506a'), w.door.x, 0.88, w.z1 + 0.02, g, 0.03);
    box(1.5, 0.45, 0.08, door, w.door.x, 2.02, w.z1 + 0.06, g, 0.02).rotation.x = -0.35;
    // Readable from above as well.
    const roof = put(new THREE.PlaneGeometry(2.4, 0.9), paint('#ffffff', { map: letters('WC', '#fffdf6', '#2f6bff', 170) }), x, 2.34, z, g);
    roof.rotation.x = -Math.PI / 2;
  }
  for (const e of EXITS) {
    const mat = put(new THREE.PlaneGeometry(2.5, 0.95), paint('#ffffff', { map: letters('AUSGANG', '#fffdf6', '#2a7a4a') }), e.x, 0.02, e.z - 0.1, g);
    mat.rotation.x = -Math.PI / 2;
  }
  // The shop
  box(SHOP.x1 - SHOP.x0, 0.75, SHOP.z1 - SHOP.z0, paint('#ffd23c'), 0, 0.37, (SHOP.z0 + SHOP.z1) / 2, g, 0.06);
  box(4.1, 0.1, 1.3, paint('#fffdf6'), 0, 0.78, 7.2, g, 0.03);
  put(new THREE.PlaneGeometry(2.3, 0.62), paint('#ffffff', { map: letters('POSTER', '#13271f', '#ffd23c') }), 0, 0.85, 7.45, g).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 9; i++) rod(0.07, 0.07, 0.7, paint(i % 2 ? '#fff3d6' : '#ffe2b0'), -1.6 + i * 0.4, 1.0, 6.85, g, 10).rotation.z = (i % 3) * 0.1 - 0.1;
  for (const b of BENCHES) {
    box(b.x1 - b.x0, 0.16, b.z1 - b.z0, paint('#7a3f52'), (b.x0 + b.x1) / 2, 0.42, (b.z0 + b.z1) / 2, g, 0.07);
    for (const s of [-1, 1]) box(0.14, 0.36, 0.5, trim, (b.x0 + b.x1) / 2 + s * 0.9, 0.18, (b.z0 + b.z1) / 2, g, 0.03);
  }
  // "Die Ente". Very expensive.
  rod(STATUE.r, STATUE.r + 0.08, 0.5, stone, STATUE.x, 0.25, STATUE.z, g, 32);
  const gold = paint('#f2c14a', { roughness: 0.22, metalness: 0.65 });
  const duck = new THREE.Group();
  duck.position.set(STATUE.x, 0.5, STATUE.z);
  duck.rotation.y = -0.9;
  ball(0.62, gold, 0, 0.45, 0, duck, 1.2, 0.8, 0.9);
  ball(0.36, gold, 0.48, 1.12, 0, duck);
  turned([[0, 0], [0.13, 0], [0.09, 0.2], [0, 0.26]], paint('#e8742a', { roughness: 0.3, metalness: 0.4 }), duck, 12).position.set(0.78, 1.08, 0);
  duck.children.at(-1)!.rotation.z = -Math.PI / 2;
  ball(0.25, gold, -0.68, 0.72, 0, duck, 1, 0.8, 0.8);
  for (const s of [-1, 1]) {
    ball(0.05, paint('#17131c', { roughness: 0.2 }), 0.72, 1.24, s * 0.17, duck);
    ball(0.3, gold, -0.08, 0.5, s * 0.5, duck, 1.3, 0.75, 0.5);
  }
  g.add(duck);
  return melt(g);
}

interface Hung { group: THREE.Group; texture: THREE.CanvasTexture; canvas: HTMLCanvasElement; shown: unknown; tag: THREE.Mesh; swing: number }

export class Scene {
  readonly el = h('div.arena');
  private over = h('div.over');
  private gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 1, 160);
  private sun = new THREE.DirectionalLight('#fff0d8', 2.4);
  private soft = new THREE.HemisphereLight('#fff6ea', '#a8785a', 1.1);
  private skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  private mist = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.55, emissive: '#8890c0', emissiveIntensity: 0.35 });
  private museum: Museum | null = null;
  private bodies = new Map<Guest, THREE.Mesh>();
  private others = new Map<object, THREE.Mesh>();
  private names = new Map<object, HTMLElement>();
  private walked = new Map<object, { x: number; z: number; way: number; amp: number }>();
  private feet = new THREE.InstancedMesh(footShape(), this.skin, CROWDED * 2);
  private rolls = new THREE.InstancedMesh(rollShape(), this.skin, CROWDED);
  private hung: Hung[] = [];
  private rings: THREE.Mesh[] = [];
  private flashes: { o: THREE.Mesh; t: number }[] = [];
  private gates: THREE.Mesh[] = [];
  private t = 0;
  private slow = 0;
  private sharp = Math.min(devicePixelRatio, 1.75);
  private wide = { w: 1, h: 1 };
  private resize = new ResizeObserver(() => this.size());

  constructor() {
    const { gl, scene, sun } = this;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.toneMapping = THREE.NeutralToneMapping;
    const pm = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    scene.environment = pm.fromScene(env, 0.04).texture;
    env.dispose();
    pm.dispose();
    scene.environmentIntensity = 0.35;
    scene.background = new THREE.Color('#1c1626');
    sun.position.set(-7, 22, 11);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 14, bottom: -14, near: 1, far: 50 });
        const ground = put(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: parquet(), roughness: 0.55 }), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    scene.add(sun, this.soft, house(), ground, this.feet, this.rolls);
    for (const m of [this.feet, this.rolls]) {
      m.frustumCulled = false;
      m.castShadow = true;
    }
    const wood = paint('#e0b04a', { roughness: 0.3, metalness: 0.45 });
    const tag = paint('#ffffff', { map: letters('FÄLSCHUNG', '#fffdf6', '#d8322a', 300) });
    PLACES.forEach((p) => {
      const g = new THREE.Group();
      g.position.set(p.x, PIC.y, p.z + 0.36);
      g.rotation.x = -PIC.lean;
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 600;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      box(PIC.w + 0.3, PIC.h + 0.3, 0.12, wood, 0, 0, -0.05, g, 0.05);
      // A little light of its own, or the colours could not be told.
      put(new THREE.PlaneGeometry(PIC.w, PIC.h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.3 }), 0, 0, 0.03, g).castShadow = false;
      const sign = put(new THREE.PlaneGeometry(2, 0.45), tag, 0, 0, 0.1, g);
      sign.rotation.z = 0.2;
      sign.visible = false;
      scene.add(g);
      this.hung.push({ group: g, texture, canvas, shown: null, tag: sign, swing: 0 });
    });
    for (let i = 0; i < 2; i++) {
      const r = put(new THREE.RingGeometry(0.42, 0.56, 32), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, depthWrite: false }), 0, 0.04, 0, scene);
      r.rotation.x = -Math.PI / 2;
      r.castShadow = false;
      this.rings.push(r);
    }
    for (let i = 0; i < 8; i++) {
      const o = put(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }), 0, 1.2, 0, scene);
      o.castShadow = o.visible = false;
      this.flashes.push({ o, t: 9 });
    }
    const bars = new THREE.Group();
    for (let i = 0; i < 9; i++) rod(0.045, 0.045, 1.3, paint('#55606c'), -1.2 + i * 0.3, 0.65, 0, bars, 8);
    for (const y of [0.25, 1.15]) box(2.6, 0.09, 0.09, paint('#55606c'), 0, y, 0, bars, 0.02);
    const gate = bake(bars);
    for (const e of EXITS) this.gates.push(put(gate, this.skin, e.x, 0, D / 2 + 0.15, scene));
    this.el.append(gl.domElement, this.over);
    this.resize.observe(this.el);
  }

  /** Everybody new, all the originals back on the wall. */
  load(m: Museum) {
    this.clear();
    this.museum = m;
    for (const g of m.guests) {
      const o = put(guestBody(g.look), this.skin, g.x, 0, g.z, this.scene);
      this.bodies.set(g, o);
    }
    for (const g of m.guards) {
      this.others.set(g, put(guardBody(pawnHex(g.who.color)), this.skin, g.x, 0, g.z, this.scene));
      this.label(g, g.who.name, g.who.color);
    }
  }
  private label(key: object, name: string, color: number) {
    const el = h('div.name', { style: { '--pawn': pawnHex(color) } }, h('b', null, name));
    this.over.append(el);
    this.names.set(key, el);
  }
  private clear() {
    for (const o of [...this.bodies.values(), ...this.others.values()]) {
      o.removeFromParent();
      o.geometry.dispose();
    }
    for (const list of [this.bodies, this.others, this.walked, this.names]) list.clear();
    for (const p of this.hung) p.shown = null;
    this.over.replaceChildren();
  }

  /** As close as possible, with everything in the picture and some room for the clock above. */
  private size() {
    const { clientWidth: w, clientHeight: hi } = this.el;
    if (!w || !hi) return;
    this.wide = { w, h: hi };
    this.gl.setPixelRatio(this.sharp);
    this.gl.setSize(w, hi, false);
    const { cam } = this;
    cam.aspect = w / hi;
    cam.updateProjectionMatrix();
    const tilt = 0.98;
    const points = [[-W / 2 - 0.4, HIGH, -D / 2], [W / 2 + 0.4, HIGH, -D / 2], [-W / 2 - 0.4, 0, D / 2 + 0.4], [W / 2 + 0.4, 0, D / 2 + 0.4]].map((p) => new THREE.Vector3(...p));
    let [lo, up, z] = [10, 140, 0];
    for (let i = 0; i < 40; i++) {
      const far = (lo + up) / 2;
      cam.position.set(0, Math.sin(tilt) * far, z + Math.cos(tilt) * far);
      cam.lookAt(0, 0, z);
      cam.updateMatrixWorld();
      const at = points.map((p) => p.clone().project(cam));
      const [top, low] = [Math.max(...at.map((p) => p.y)), Math.min(...at.map((p) => p.y))];
      // 0.86 above, -0.98 below.
      z -= ((top + low) / 2 + 0.06) * far * 0.12;
      if (top - low > 1.84 || at.some((p) => Math.abs(p.x) > 0.98)) lo = far;
      else up = far;
    }
  }
  /** From the floor onto the glass, in pixels. */
  private glass(x: number, y: number, z: number) {
    const p = new THREE.Vector3(x, y, z).project(this.cam);
    return [((p.x + 1) / 2) * this.wide.w, ((1 - p.y) / 2) * this.wide.h] as const;
  }
  hear(e: Event) {
    if (e.kind === 'flash') {
      const f = this.flashes.reduce((a, b) => (a.t > b.t ? a : b));
      f.t = 0;
      f.o.position.set(e.x, 1, e.z);
    }
    if (e.text) this.word(e.text, e.x, e.z, 0.62);
    if (e.kind === 'caught') this.word('Erwischt!', e.x, e.z, 1.5);
    if (e.kind === 'innocent') this.word('Ich wars nicht!', e.x, e.z, 1.3);
    if (e.kind === 'forgery') this.word('Fälschung!', e.x, e.z, 1.5);
    if (e.kind === 'genuine') this.word('Das ist echt!', e.x, e.z, 1.2);
    if (e.kind === 'out') this.word('Und weg!', e.x, e.z, 1.4);
  }
  private word(text: string, x: number, z: number, size: number) {
    const [left, top] = this.glass(x, 1.6, z);
    const el = h('div.word', { style: { left: `${left}px`, top: `${top}px`, '--size': String(size), '--tilt': `${Math.random() * 10 - 5}deg` } }, text);
    el.onanimationend = () => el.remove();
    this.over.append(el);
  }

  private hang(m: Museum, dt: number) {
    m.places.forEach((p, i) => {
      const o = this.hung[i]!;
      const now = p.fake ?? p.motif;
      if (o.shown !== now) {
        o.shown = now;
        const g = o.canvas.getContext('2d')!;
        if (p.fake) drawSheet(g, p.fake.sheet);
        else drawMotif(g, MOTIFS[p.motif]!);
        o.texture.needsUpdate = true;
      }
      o.tag.visible = p.found;
      // It trembles while somebody works on it. Who looks closely sees it.
      const busy = m.thieves.some((t) => t.hold?.what === 'swap' && t.hold.place === i);
      o.swing += ((busy ? 1 : 0) - o.swing) * Math.min(1, dt * 8);
      o.group.rotation.z = Math.sin(this.t * 17) * 0.035 * o.swing;
    });
  }

  render(dt: number) {
    const m = this.museum;
    this.t += dt;
    if (!m) return;
    this.hang(m, dt);
    const at = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const pos = new THREE.Vector3();
    let [feet, rolls] = [0, 0];
    const stand = (key: object, o: THREE.Object3D, a: { x: number; z: number; heading: number }, lean: number) => {
      const w = this.walked.get(key) ?? { x: a.x, z: a.z, way: Math.random() * 6, amp: 0 };
      const far = Math.hypot(a.x - w.x, a.z - w.z);
      w.way += Math.min(far, 0.4) * 5.2;
      w.amp += (Math.min(1, far / Math.max(dt, 0.001) / 1.5) - w.amp) * Math.min(1, dt * 10);
      Object.assign(w, { x: a.x, z: a.z });
      this.walked.set(key, w);
      o.position.set(a.x + Math.cos(a.heading) * lean * 0.16, Math.abs(Math.sin(w.way)) * 0.07 * w.amp, a.z + Math.sin(a.heading) * lean * 0.16);
      o.rotation.set(Math.sin(w.way) * 0.07 * w.amp, -a.heading, -lean * 0.32 - w.amp * 0.05, 'YXZ');
      turn.setFromAxisAngle(up, -a.heading);
      for (const s of [-1, 1]) {
        const step = Math.sin(w.way) * s * w.amp;
        pos.set(step * 0.17, Math.max(0, Math.cos(w.way) * s) * 0.07 * w.amp, s * 0.1).applyQuaternion(turn);
        this.feet.setMatrixAt(feet++, at.compose(pos.set(a.x + pos.x, pos.y, a.z + pos.z), turn, one));
      }
    };
    for (const g of m.guests) {
      const o = this.bodies.get(g)!;
      o.visible = g.at === 'hall';
      if (!o.visible) continue;
      stand(g, o, g, g.lean);
      if (!m.carries(g)) continue;
      pos.set(0.03, 0.47, -0.34).applyQuaternion(turn);
      this.rolls.setMatrixAt(rolls++, at.compose(pos.set(g.x + pos.x, pos.y + o.position.y, g.z + pos.z), turn, one));
    }
    for (const g of m.guards) stand(g, this.others.get(g)!, g, g.hold ? 0.8 : 0);
    this.feet.count = feet;
    this.rolls.count = rolls;
    this.feet.instanceMatrix.needsUpdate = this.rolls.instanceMatrix.needsUpdate = true;
    for (const s of m.ghosts) {
      let o = this.others.get(s);
      if (!o) {
        this.others.set(s, (o = put(ghostBody(pawnHex(s.who.color)), this.mist, 0, 0, 0, this.scene)));
        o.castShadow = false;
        this.label(s, s.who.name, s.who.color);
      }
      o.position.set(s.x, 0.25 + Math.sin(this.t * 2.2 + s.who.id) * 0.1, s.z);
      o.rotation.y = -Math.PI / 2 + Math.sin(this.t * 1.3) * 0.3;
    }
    // Whoever is gone for good is gone here, too.
    for (const [key, o] of this.others) {
      if ((m.guards as object[]).includes(key) || (m.ghosts as object[]).includes(key)) continue;
      o.removeFromParent();
      o.geometry.dispose();
      this.others.delete(key);
      this.names.get(key)?.remove();
      this.names.delete(key);
    }
    this.rings.forEach((r, i) => {
      const g = m.guards[i];
      r.visible = !!g?.target;
      if (!g?.target) return;
      r.position.set(g.target.x, 0.04, g.target.z);
      r.scale.setScalar(g.hold ? 1.5 - g.hold.t * 0.7 : 1);
      (r.material as THREE.MeshBasicMaterial).opacity = g.hold ? 1 : 0.45;
    });
    for (const f of this.flashes) {
      f.t += dt;
      f.o.visible = f.t < 0.3;
      f.o.scale.setScalar(0.3 + f.t * 5);
      (f.o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - f.t / 0.3);
    }
    for (const g of this.gates) {
      g.position.y += ((m.locked > 0 ? 0 : -1.5) - g.position.y) * Math.min(1, dt * 9);
      g.visible = g.position.y > -1.3;
    }
    const light = m.dark > 0 ? (m.dark > 2.1 || m.dark < 0.3 ? (Math.sin(this.t * 60) > 0 ? 0.8 : 0.1) : 0.05) : 1;
    this.sun.intensity = 2.4 * light;
    this.soft.intensity = 1.1 * light;
    this.scene.environmentIntensity = 0.35 * light;
    this.sun.color.set(m.locked > 0 && Math.sin(this.t * 9) > 0 ? '#ff6a5a' : '#fff0d8');
    for (const p of this.hung) ((p.group.children[1] as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 * light;
    for (const [key, el] of this.names) {
      const a = key as { x: number; z: number };
      const [x, y] = this.glass(a.x, 1.65, a.z);
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
    this.gl.render(this.scene, this.cam);
    // A weak computer gets fewer pixels instead of fewer pictures.
    this.slow = dt > 0.03 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 60 && this.sharp > 0.7) {
      this.slow = 0;
      this.sharp = Math.max(0.65, this.sharp * 0.75);
      this.size();
    }
  }
  destroy() {
    this.resize.disconnect();
    this.clear();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) {
        x.map?.dispose();
        x.dispose();
      }
    });
    this.feet.dispose();
    this.rolls.dispose();
    this.scene.environment?.dispose();
    this.sun.shadow.map?.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
