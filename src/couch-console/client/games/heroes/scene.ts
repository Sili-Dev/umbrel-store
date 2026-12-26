import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { picture } from '../wrestle/kit.ts';
import { KINDS } from './cast.ts';
import { FanFigure, glow, hammer, HeroFigure, MagnaFigure, shield, skin } from './figure.ts';
import { bodyOf, charged, type Battle, type Fighter, type Shot, type Shout, type Zone } from './sim.ts';
import { World } from './world.ts';

const MANY = 700;
const PITCH = 0.74;
type Figure = HeroFigure | FanFigure | MagnaFigure;
interface Bit { p: THREE.Vector3; v: THREE.Vector3; t: number; long: number; size: number; weight: number; c: THREE.Color }

function dispose(o: THREE.Object3D) {
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh || m instanceof THREE.LineSegments)) return;
    m.geometry.dispose();
    for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) {
      x.map?.dispose();
      x.emissiveMap?.dispose();
      x.dispose();
    }
  });
}

/** Shows a battle. It only reads from it. */
export class Scene {
  readonly el = h('div.arena');
  private over = h('div.over');
  private scene = new THREE.Scene();
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  readonly cam = new THREE.PerspectiveCamera(34, 16 / 9, 1, 240);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private sun = new THREE.DirectionalLight('#9fb2ff', 1.5);
  private air = new THREE.HemisphereLight('#7f8dff', '#a8408a', 1.35);
  private spots = [['#ff2f8e', -12, 7], ['#22d8ff', 12, 7], ['#ffb02e', 0, 9]].map(([c, x, y]) => {
    const l = new THREE.PointLight(c as string, 240, 34);
    l.position.set(x as number, y as number, 4);
    return l;
  });
  private battle!: Battle;
  private world: World | null = null;
  private figures = new Map<Fighter, Figure>();
  private tags = new Map<Fighter, { el: HTMLElement; bar: HTMLElement; mark: HTMLElement; load: HTMLElement }>();
  private shots = new Map<Shot, THREE.Object3D>();
  private zones = new Map<Zone, THREE.Object3D>();
  private waves: THREE.Mesh[] = [];
  private flashes: { o: THREE.Object3D; m: THREE.MeshBasicMaterial; t: number; long: number }[] = [];
  private rings: { m: THREE.Mesh; t: number; size: number }[] = [];
  private bits: Bit[] = [];
  private dust: THREE.InstancedMesh;
  private read = 0;
  private time = 0;
  private shake = 0;
  private bright = 0;
  private look = { x: 0, y: 1, z: 2, d: 40 };
  private fresh = true;
  private size = { w: 0, h: 0 };
  private quality = Math.min(devicePixelRatio, 1.5);
  private slow = 0;
  /** 0 is everything; then without rain and bloom, then without shadows. */
  private spare = 0;
  private tmp = new THREE.Vector3();
  lobby = false;

  constructor() {
    const { scene, renderer, sun } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(this.quality);
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pm.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.22;
    dispose(room);
    pm.dispose();
    scene.background = picture(8, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#07081c');
      g.addColorStop(0.55, '#2a1550');
      g.addColorStop(1, '#6a2268');
      c.fillStyle = g;
      c.fillRect(0, 0, 8, 256);
    });
    scene.fog = new THREE.Fog('#2a1648', 62, 130);
    sun.position.set(-14, 34, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 28, bottom: -28, near: 1, far: 90 });
    scene.add(sun, this.air, ...this.spots);
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false }), MANY);
    this.dust.frustumCulled = false;
    for (let i = 0; i < MANY; i++) this.dust.setColorAt(i, new THREE.Color('#ffffff'));
    scene.add(this.dust);
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.38, 0.45, 0.9);
    // Half the pixels are enough for something blurred.
    const set = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w: number, hh: number) => set(w / 2, hh / 2);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.el.append(renderer.domElement, this.over);
  }

  load(b: Battle) {
    this.clear();
    this.battle = b;
    this.read = b.log.length;
    this.fresh = true;
    this.world = new World(b);
    this.world.rain.visible = this.spare === 0;
    this.scene.add(this.world.group);
  }
  /** Forgets what happened so far without showing it. */
  skip() {
    this.read = this.battle.log.length;
  }
  private clear() {
    const drop = (o: THREE.Object3D) => {
      this.scene.remove(o);
      dispose(o);
    };
    if (this.world) drop(this.world.group);
    for (const f of this.figures.values()) drop(f.group);
    for (const o of [...this.shots.values(), ...this.zones.values(), ...this.waves, ...this.flashes.map((f) => f.o), ...this.rings.map((r) => r.m)]) drop(o);
    this.figures.clear();
    this.tags.clear();
    this.shots.clear();
    this.zones.clear();
    this.waves = [];
    this.flashes = [];
    this.rings = [];
    this.bits = [];
    this.over.replaceChildren();
  }

  // Sparks, rings and flashes

  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number, weight = 14, bright = 1.6) {
    const c = new THREE.Color(color).multiplyScalar(bright);
    for (let i = 0; i < n; i++) {
      if (this.bits.length >= MANY) this.bits.shift();
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      this.bits.push({ p: new THREE.Vector3(x, y, z), v, t: 0, long: 0.35 + Math.random() * 0.5, size: size * (0.6 + Math.random() * 0.8), weight, c });
    }
  }
  private ring(x: number, y: number, z: number, size: number, color: string) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 48).rotateX(Math.PI / 2), glow(color, 1.8, { transparent: true, depthWrite: false }));
    m.position.set(x, y + 0.12, z);
    this.scene.add(m);
    this.rings.push({ m, t: 0, size });
  }
  /** A bolt from a to b that is gone at once. */
  private bolt(a: THREE.Vector3, b: THREE.Vector3, hex: string, r = 0.09, jag = 0.6, long = 0.22) {
    const m = glow(hex, 2.2, { transparent: true, depthWrite: false });
    const n = jag ? Math.max(3, Math.round(a.distanceTo(b) / 1.6)) : 1;
    const pts = Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n).add(i && i < n ? new THREE.Vector3((Math.random() - 0.5) * jag * 2, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag * 2) : new THREE.Vector3()));
    const o = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const d = pts[i + 1]!.clone().sub(pts[i]!);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length() + r, 6), m);
      c.position.copy(pts[i]!).addScaledVector(d, 0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      o.add(c);
    }
    this.scene.add(o);
    this.flashes.push({ o, m, t: 0, long });
  }
  private web(x: number, y: number, z: number, r: number, hex: string, long: number) {
    const o = webDisc(r, hex);
    o.position.set(x, y + 0.15, z);
    this.scene.add(o);
    this.flashes.push({ o, m: o.material as THREE.MeshBasicMaterial, t: 0, long });
  }

  private react(e: Shout) {
    const { x, y, z } = e;
    const at = new THREE.Vector3(x, y, z);
    const to = e.to && new THREE.Vector3(...e.to);
    const hex = e.hex ?? '#ffffff';
    const quake = (n: number) => (this.shake = Math.max(this.shake, n));
    const near = () => {
      let best: Fighter | null = null;
      let d = 3.5;
      for (const f of this.battle.fighters) {
        const l = Math.hypot(f.x - x, f.z - z) - f.r;
        if (l < d) [best, d] = [f, l];
      }
      if (best) this.figures.get(best)?.hit();
    };
    switch (e.kind) {
      case 'hit':
      case 'bang':
        this.burst(x, y, z, 5 + e.size * 6, '#ffe08a', 5 + e.size * 2.5, 0.075);
        quake(e.kind === 'bang' ? e.size * 0.17 : 0);
        near();
        break;
      case 'charge':
        this.burst(x, y, z, 10, hex, 3, 0.07, -2);
        break;
      case 'full':
        this.ring(x, y - 0.9, z, 1.8, hex);
        this.burst(x, y, z, 18, '#ffffff', 6, 0.08, 0);
        break;
      case 'release':
        this.ring(x, y - 0.6, z, 1 + e.size * 1.2, hex);
        this.burst(x, y, z, Math.round(e.size * 14), hex, 6 + e.size * 4, 0.09);
        quake(e.size * 0.3);
        break;
      case 'block':
        this.burst(x, y, z, 12, '#ffd75e', 7, 0.07);
        this.ring(x, y - 0.5, z, 1, '#ffd75e');
        break;
      case 'boom':
      case 'land':
        this.ring(x, y, z, 2.2 * e.size, '#cfd8ff');
        this.burst(x, y + 0.1, z, 10, '#8f9ad0', 5, 0.12, 14, 1);
        quake(0.25 * e.size);
        break;
      case 'finish':
        this.ring(x, y - 0.8, z, 3, hex);
        this.burst(x, y, z, 22, hex, 10, 0.1);
        quake(0.45);
        break;
      case 'ult':
        for (const s of [2, 4, 6.5]) this.ring(x, y - 0.8, z, s, hex);
        this.burst(x, y, z, 40, hex, 13, 0.12, 5);
        this.bright = 0.5;
        quake(0.6);
        break;
      case 'beam':
        if (to) {
          this.bolt(at, to, hex, 0.1 * e.size, hex === '#ffe14d' ? 0.6 : 0, 0.24);
          if (hex !== '#ffe14d') this.bolt(at, to, '#ffffff', 0.05, 0, 0.16);
          this.burst(to.x, to.y, to.z, 10, hex, 7, 0.08);
        }
        break;
      case 'bolt':
        this.bolt(new THREE.Vector3(x + (Math.random() - 0.5) * 5, y + 22, z - 2), at, '#ffe14d', 0.14, 1.3, 0.3);
        this.bolt(new THREE.Vector3(x, y + 9, z), new THREE.Vector3(x + 2, y + 4, z), '#fff6c0', 0.06, 0.8, 0.2);
        this.ring(x, y, z, 2.2, '#ffe14d');
        this.burst(x, y + 0.3, z, 14, '#ffe14d', 9, 0.09);
        this.bright = Math.max(this.bright, 0.35);
        quake(0.3);
        break;
      case 'rope':
        if (to) this.bolt(at, to, '#c8ffe9', 0.035, 0, 0.45);
        break;
      case 'sap':
        if (to) this.bolt(at, to, '#fff0b0', 0.07, 0.5, 0.35);
        this.burst(x, y, z, 14, '#ffe9a0', 5, 0.08, 2);
        break;
      case 'steal':
        if (to) this.bolt(at, to, '#ff4fd8', 0.1, 0.5, 0.5);
        break;
      case 'blast':
        this.burst(x, y, z, 24, '#ff8a2e', 9, 0.2, 4);
        this.burst(x, y, z, 12, '#fff0a0', 11, 0.12, 6);
        this.ring(x, y - 0.5, z, 3, '#ffb02e');
        quake(0.4);
        break;
      case 'crash':
      case 'break':
      case 'plate':
        this.burst(x, y, z, 26, '#aab4d8', 9, 0.15, 18, 1);
        this.burst(x, y, z, 10, '#ffc928', 9, 0.1);
        quake(0.4 * e.size);
        break;
      case 'splash':
        this.burst(x, y + 0.4, z, 70, '#6fc3ff', 12, 0.17, 18, 1.1);
        for (const s of [3, 5.5]) this.ring(x, y, z, s, '#8fd6ff');
        quake(0.7);
        break;
      case 'meteor':
        this.burst(x, y + 0.3, z, 36, '#ff7a3d', 12, 0.2, 14);
        this.ring(x, y, z, 3, '#ff5b9e');
        quake(0.55);
        break;
      case 'arrows':
        for (let k = 0; k < 7; k++) {
          const a = Math.random() * 6.3;
          const r = Math.sqrt(Math.random()) * 5;
          const p = new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
          this.bolt(p.clone().add(new THREE.Vector3(-0.8, 3.5, 0.6)), p, '#ffb95e', 0.035, 0, 0.2);
          this.burst(p.x, p.y + 0.1, p.z, 2, '#ffb95e', 4, 0.06);
        }
        break;
      case 'net':
        this.web(x, y, z, 7.5, '#4dffc3', 1.4);
        quake(0.4);
        break;
      case 'combo-stromnetz':
        this.web(x, y, z, 7 * Math.sqrt(e.size), '#58e8ff', 1.2);
        break;
      case 'combo-kokon':
        for (let k = 0; k < 4; k++) this.web(x, y + k * 1.2, z, 2.6, '#6dff8a', 1.6);
        break;
      case 'combo-donner':
      case 'combo-beben':
        for (const s of [3, 6, 9]) this.ring(x, y, z, s * Math.sqrt(e.size), e.kind === 'combo-beben' ? '#ff8a3d' : '#ffe14d');
        this.burst(x, y + 0.3, z, 60, '#ffb060', 15, 0.18, 20);
        quake(1);
        break;
      case 'combo-marionette':
      case 'combo-albtraum':
        for (let k = 0; k < 6; k++) this.bolt(new THREE.Vector3(x + Math.cos(k) * 2.5, y + 14, z + Math.sin(k) * 2.5), new THREE.Vector3(x + Math.cos(k) * 1.4, y + 1.5, z + Math.sin(k) * 1.4), '#c04dff', 0.03, 0, 1);
        this.burst(x, y + 2, z, 30, '#c04dff', 8, 0.15, -3);
        break;
      case 'combo':
        this.bright = Math.max(this.bright, 0.4);
        this.burst(x, y - 1, z, 30, hex, 12, 0.13);
        quake(0.6);
        break;
      case 'sweep':
        this.ring(x, y - 0.7, z, 4.2 * e.size, '#ff4fd8');
        break;
      case 'steam':
      case 'puff':
      case 'air':
        this.burst(x, y + 0.5, z, 14, hex, 4, 0.12, -1);
        break;
      case 'warp':
        this.burst(x, y, z, 20, '#a8c4ff', 5, 0.1, -3);
        break;
      case 'subway':
      case 'collapse':
      case 'act':
        this.burst(x, y + 0.5, z, 60, '#8f86b8', 12, 0.3, 16, 0.9);
        this.ring(x, y, z, 7, '#ff8a4e');
        quake(1.1);
        break;
      case 'dawn':
        this.bright = 1;
        break;
      case 'ko':
        this.burst(x, y, z, 30, '#ff6a7a', 9, 0.14);
        this.ring(x, y - 0.8, z, 3, '#ff5a6a');
        quake(0.5);
        break;
      case 'spark':
        this.burst(x, y, z, 6, '#ffe9b0', 5, 0.06);
        break;
    }
    if (e.text) this.word(e);
  }
  private word(e: Shout) {
    const p = this.tmp.set(e.x, e.y + 0.8, e.z).project(this.cam);
    const el = h('div.word', { style: { left: `${Math.max(14, Math.min(86, (p.x + 1) * 50))}%`, top: `${Math.max(18, Math.min(78, (1 - p.y) * 50))}%`, '--size': String(e.size), '--tilt': `${(Math.random() - 0.5) * 12}deg`, ...(e.hex && { '--sun': e.hex }) } }, e.text);
    if (e.size >= 1.7) el.classList.add('big');
    el.onanimationend = () => el.remove();
    const words = this.over.querySelectorAll('.word');
    if (words.length > 5) words[0]!.remove();
    this.over.append(el);
  }

  // The camera sees everybody

  private frame(dt: number) {
    const b = this.battle;
    const seen = b.fighters.filter((f) => f.state !== 'out' && f.y > -3 && f.sort !== 'fan');
    let [x0, x1, y0, y1, z0, z1] = [-16, 16, 0, 3, -7, 9];
    if (this.lobby) {
      const n = seen.length > 4 ? Math.ceil(seen.length / 2) : seen.length;
      const half = Math.max(6, n * 1.7 + 1.5);
      [x0, x1, y0, y1, z0, z1] = [-half, half, 0, 2.6, 3, 5];
    } else if (seen.length && b.countdown < 2.2) {
      const pad = b.show ? 3 : 2.3;
      x0 = Math.min(...seen.map((f) => f.x)) - pad;
      x1 = Math.max(...seen.map((f) => f.x)) + pad;
      z0 = Math.min(...seen.map((f) => f.z)) - 1.5;
      z1 = Math.max(...seen.map((f) => f.z)) + 1.5;
      y0 = Math.min(...seen.map((f) => f.y));
      y1 = Math.max(...seen.map((f) => f.sort === 'magna' ? f.y + (b.show!.act === 2 ? 11.5 : 6.5) : Math.min(13, f.y + f.h)));
    }
    const pitch = this.lobby ? 0.2 : PITCH;
    const tan = Math.tan((this.cam.fov * Math.PI) / 360);
    const half = Math.max((x1 - x0) / 2, 7.5);
    const deep = Math.max((z1 - z0) / 2, 3);
    // Room for the cards below and the clock above.
    const high = deep * Math.sin(pitch) + ((y1 - y0) / 2) * Math.cos(pitch) + (this.lobby ? 1.2 : 2.2);
    const want = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (this.lobby ? 0.1 : 0.6), z: (z0 + z1) / 2 + (this.lobby ? 0 : 0.8), d: Math.max(half / (tan * this.cam.aspect), high / tan) + deep * Math.cos(pitch) };
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.4);
    for (const n of ['x', 'y', 'z', 'd'] as const) this.look[n] += (want[n] - this.look[n]) * k;
    const l = this.look;
    const swing = this.lobby ? Math.sin(this.time * 0.25) * 0.14 : 0;
    this.shake = Math.max(0, this.shake - dt * 2);
    const q = this.shake ** 2 * 0.5;
    const r = () => (Math.random() - 0.5) * q;
    this.cam.position.set(l.x + Math.sin(swing) * l.d * Math.cos(pitch) + r(), l.y + Math.sin(pitch) * l.d + r(), l.z + Math.cos(swing) * l.d * Math.cos(pitch));
    this.cam.lookAt(l.x, l.y, l.z);
  }

  render(dt: number) {
    const { battle: b, renderer } = this;
    const [w, hh] = [this.el.clientWidth, this.el.clientHeight];
    if (!w || !hh || !this.world) return;
    if (w !== this.size.w || hh !== this.size.h) {
      this.size = { w, h: hh };
      renderer.setSize(w, hh, false);
      this.composer.setPixelRatio(this.quality);
      this.composer.setSize(w, hh);
      this.cam.aspect = w / hh;
      this.cam.updateProjectionMatrix();
    }
    this.pace(dt);
    this.time += dt;
    this.frame(dt);
    this.fresh = false;
    // Seen from the street there are many more lit windows in the picture.
    this.bloom.strength = this.lobby ? 0.14 : 0.36;
    this.cam.updateMatrixWorld();
    // Night, darker night, and lightning.
    this.bright = Math.max(0, this.bright - dt * 2.2);
    const night = b.dark > 0 ? 0.42 : 1;
    const ease = Math.min(1, dt * 6);
    this.air.intensity += (1.35 * night + this.bright * 1.6 - this.air.intensity) * ease;
    this.sun.intensity += (1.5 * night + this.bright * 1.5 - this.sun.intensity) * ease;
    for (const s of this.spots) s.intensity += (240 * (b.dark > 0 ? 0.06 : 1) - s.intensity) * ease;
    this.world.update(dt, this.time, this.cam.position);
    for (; this.read < b.log.length; this.read++) this.react(b.log[this.read]!);

    for (const [f, o] of this.figures) if (!b.fighters.includes(f)) {
      this.scene.remove(o.group);
      dispose(o.group);
      this.figures.delete(f);
      this.tags.get(f)?.el.remove();
      this.tags.delete(f);
    }
    for (const f of b.fighters) {
      let o = this.figures.get(f);
      if (!o) {
        o = f.sort === 'hero' ? new HeroFigure(f.hero!.id, f.hero!.hex) : f.sort === 'magna' ? new MagnaFigure() : new FanFigure();
        this.figures.set(f, o);
        this.scene.add(o.group);
        this.tag(f);
      }
      o.update(f, b, dt, this.time);
      this.trail(f);
      if (o instanceof HeroFigure) this.weight(f, o, dt);
      this.place(f, o);
    }
    this.flying();
    this.areas();
    this.fly(dt);
    if (this.spare === 0) this.composer.render(dt);
    else renderer.render(this.scene, this.cam);
  }
  /** A slow machine gets fewer pixels, then no bloom and rain, then no shadows. */
  private pace(dt: number) {
    this.slow = dt > 0.028 ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow < 2) return;
    this.slow = 0;
    if (this.quality > 1) this.quality = 1;
    else if (this.spare === 0) {
      this.spare = 1;
      this.world!.rain.visible = false;
    } else if (this.quality > 0.7) this.quality = 0.66;
    else if (this.spare === 1) {
      this.spare = 2;
      this.sun.castShadow = false;
      for (const s of this.spots.slice(1)) s.visible = false;
    }
    this.renderer.setPixelRatio(this.quality);
    this.size.w = 0;
  }

  private tag(f: Fighter) {
    const bar = h('i');
    const load = h('span.load', { hidden: true }, h('i'));
    const mark = h('em');
    const name = f.sort === 'hero' ? (f.who.human ? f.who.name : f.hero!.name) : '';
    const el = h('div.name', { class: `name ${f.sort}`, style: { '--pawn': f.who.human ? pawnHex(f.who.color) : '#c9d2f5' } }, mark, name ? h('b', null, name) : null, this.lobby && f.hero ? h('small', null, f.hero.name) : f.sort === 'hero' ? h('span.bar', null, bar) : null, load);
    this.over.append(el);
    this.tags.set(f, { el, bar, mark, load });
  }
  private place(f: Fighter, o: Figure) {
    const { el, bar, mark, load } = this.tags.get(f)!;
    el.hidden = f.state === 'out' || (f.hidden > 0 && f.sort === 'hero');
    if (el.hidden) return;
    const p = this.tmp.set(f.x, f.y + (f.state === 'ko' || f.state === 'down' ? 1 : f.sort === 'magna' ? (this.battle.show!.act === 2 ? 11 : 7) : 2.5 * o.group.scale.y), f.z).project(this.cam);
    el.style.transform = `translate(-50%, -100%) translate(${((p.x + 1) / 2) * this.size.w}px, ${Math.max(this.size.h * 0.13, ((1 - p.y) / 2) * this.size.h)}px)`;
    const c = f.act && !f.act.done ? charged(f) : 0;
    load.hidden = !c;
    if (c) {
      (load.firstElementChild as HTMLElement).style.width = `${Math.round(c * 100)}%`;
      load.classList.toggle('full', c >= 1);
    }
    const m = f.mark;
    mark.hidden = !m;
    if (m) {
      mark.style.setProperty('--kind', KINDS[m.kind].hex);
      mark.style.setProperty('--left', `${(m.t / 3) * 100}%`);
      const text = `${KINDS[m.kind].name} + ?`;
      if (mark.textContent !== text) mark.textContent = text;
    }
    if (f.sort !== 'hero' || this.lobby) return;
    const help = f.state === 'ko' && f.help > 0;
    bar.style.width = `${Math.round((help ? f.help / 3 : f.hp / f.max) * 100)}%`;
    el.classList.toggle('help', help);
  }

  /** Heavy feet raise dust, and what is being charged pulls sparks in. */
  private weight(f: Fighter, o: HeroFigure, dt: number) {
    const { mass } = bodyOf(f);
    if (o.steps && (mass > 1.35 || f.giant > 0)) {
      this.burst(f.x, f.y + 0.05, f.z, f.giant > 0 ? 7 : 3, '#8f9ad0', 2.2, 0.1, 6, 1);
      if (mass > 1.6) this.shake = Math.max(this.shake, f.giant > 0 ? 0.34 : 0.17);
    }
    o.steps = 0;
    if (o.charge > 0 && f.act && !f.act.done && Math.random() < dt * (20 + o.charge * 50)) {
      const [a, up] = [Math.random() * 6.3, Math.random() * 2.4];
      const p = new THREE.Vector3(f.x + Math.cos(a) * 1.7, f.y + up, f.z + Math.sin(a) * 1.7);
      const v = new THREE.Vector3(f.x, f.y + 1.3, f.z).sub(p).multiplyScalar(3.4);
      this.bits.push({ p, v, t: 0, long: 0.28, size: 0.07 + o.charge * 0.07, weight: 0, c: new THREE.Color(f.hero!.hex).multiplyScalar(2) });
    }
  }
  private trail(f: Fighter) {
    if (Math.random() > 0.6) return;
    if (f.fly > 0 || (f.airUsed && f.air && f.vy > 0)) this.burst(f.x, f.y + 0.2, f.z, 2, f.hero?.hex ?? '#ffffff', 1.5, 0.1, 1);
    if (f.light) {
      const l = f.light;
      const p = new THREE.Vector3(l.x, l.y + (l.kind === 'lamp' ? 3.3 : 1.6), l.z);
      const v = new THREE.Vector3(f.x, f.y + 1.2, f.z).sub(p).multiplyScalar(2.6);
      this.bits.push({ p, v, t: 0, long: 0.38, size: 0.09, weight: 0, c: new THREE.Color('#ffe9a0').multiplyScalar(2) });
    }
    if (f.confuse > 0) this.burst(f.x + (Math.random() - 0.5) * f.r * 2, f.y + f.h, f.z, 1, '#c04dff', 1.5, 0.12, -2);
    if (f.state === 'stun') this.burst(f.x, f.y + f.h * 0.6, f.z, 1, '#a8ffe0', 4, 0.07, 2);
    if (f.giant > 0) this.burst(f.x, f.y + 1.5, f.z, 1, '#7dff5a', 4, 0.12, -2);
    if (f.wet > 0) this.burst(f.x, f.y + 0.1, f.z, 1, '#6fc3ff', 2, 0.06);
  }

  private flying() {
    const b = this.battle;
    for (const [s, o] of this.shots) if (!b.shots.includes(s)) {
      this.scene.remove(o);
      dispose(o);
      this.shots.delete(s);
    }
    for (const s of b.shots) {
      if (s.kind === 'prop') {
        if (Math.random() < 0.5) this.burst(s.x, s.y, s.z, 1, s.by.hero?.hex ?? '#ff4fd8', 1, 0.14, 0);
        continue;
      }
      let o = this.shots.get(s);
      if (!o) {
        o = missile(s);
        this.shots.set(s, o);
        this.scene.add(o);
      }
      o.position.set(s.x, s.y, s.z);
      const spin = s.kind === 'shield' || s.kind === 'hammer' || s.kind === 'rock' || s.kind === 'scrap';
      if (spin) o.rotation.set(s.kind === 'shield' ? 1.35 : 0.4, this.time * 22, 0);
      else o.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      this.burst(s.x, s.y, s.z, 1, s.kind === 'ghost' ? '#c04dff' : (s.by.hero?.hex ?? '#ff4fd8'), 0.6, 0.09, 0);
    }
  }

  private areas() {
    const b = this.battle;
    for (const [z, o] of this.zones) if (!b.zones.includes(z)) {
      this.scene.remove(o);
      dispose(o);
      this.zones.delete(z);
    }
    for (const z of b.zones) {
      if (z.roam) continue;
      let o = this.zones.get(z);
      if (!o) {
        const hex = z.kind === 'wet' ? '#4f9dff' : (z.by.hero?.hex ?? '#ff4fd8');
        const g = new THREE.Group();
        g.add(new THREE.Mesh(new THREE.CircleGeometry(z.r, 48).rotateX(-Math.PI / 2), glow(hex, z.kind === 'wet' ? 0.5 : 0.7, { transparent: true, opacity: z.kind === 'wet' ? 0.28 : 0.2, depthWrite: false })));
        if (z.kind !== 'wet') g.add(new THREE.Mesh(new THREE.TorusGeometry(z.r, 0.05, 6, 48).rotateX(Math.PI / 2), glow(hex, 1.6)));
        if (z.kind === 'meteor') g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.95), skin('#6a5a80', { emissive: '#ff5b2e', emissiveIntensity: 1.6 })));
        this.zones.set(z, (o = g));
        this.scene.add(o);
      }
      o.position.set(z.x, z.y + 0.09, z.z);
      if (z.kind === 'meteor') {
        const rock = o.children[2]!;
        rock.position.set(-z.wait * 9, z.wait * 26, -z.wait * 5);
        rock.rotation.set(this.time * 5, this.time * 3, 0);
        if (z.wait > 0) this.burst(z.x + rock.position.x, z.y + rock.position.y, z.z + rock.position.z, 2, '#ff8a3d', 2, 0.25, -1);
      }
    }
    while (this.waves.length < b.rings.length) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 72).rotateX(Math.PI / 2), glow('#ff4fd8', 1.9));
      this.waves.push(m);
      this.scene.add(m);
    }
    this.waves.forEach((m, i) => {
      const r = b.rings[i];
      m.visible = !!r && r.r > 0.3;
      if (!m.visible || !r) return;
      m.position.set(r.x, r.y + 0.3 + Math.sin(this.time * 20) * 0.05, r.z);
      m.scale.set(r.r, 6, r.r);
    });
  }

  private fly(dt: number) {
    const o = new THREE.Matrix4();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.long);
    if (this.bits.length > MANY) this.bits.splice(0, this.bits.length - MANY);
    this.bits.forEach((b, i) => {
      b.v.y -= b.weight * dt;
      b.p.addScaledVector(b.v, dt);
      const s = b.size * (1 - b.t / b.long);
      this.dust.setMatrixAt(i, o.makeScale(s, s, s).setPosition(b.p));
      this.dust.setColorAt(i, b.c);
    });
    this.dust.count = this.bits.length;
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
    const gone = (m: THREE.Object3D) => {
      this.scene.remove(m);
      dispose(m);
      return false;
    };
    this.rings = this.rings.filter((r) => {
      r.t += dt * 2.1;
      if (r.t >= 1) return gone(r.m);
      r.m.scale.setScalar(Math.max(0.01, r.size * Math.sqrt(r.t)));
      (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - r.t;
      return true;
    });
    this.flashes = this.flashes.filter((f) => {
      f.t += dt;
      if (f.t >= f.long) return gone(f.o);
      f.m.opacity = 1 - f.t / f.long;
      return true;
    });
  }

  /** One picture from near by. */
  close(x: number, y: number, z: number, from: [number, number, number]) {
    this.cam.position.set(...from);
    this.cam.lookAt(x, y, z);
    this.cam.updateMatrixWorld();
    this.composer.render(0);
  }
  destroy() {
    this.clear();
    dispose(this.scene);
    this.scene.environment?.dispose();
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.sun.shadow.map?.dispose();
    this.composer.dispose();
    this.bloom.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.el.remove();
  }
}

function webDisc(r: number, hex: string) {
  const map = picture(512, 512, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 5;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(256, 256);
      c.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250);
      c.stroke();
    }
    for (let q = 1; q <= 6; q++) {
      c.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const [x, y] = [256 + Math.cos(a) * q * 41, 256 + Math.sin(a) * q * 41];
        const m = a - Math.PI / 12;
        if (k) c.quadraticCurveTo(256 + Math.cos(m) * q * 34, 256 + Math.sin(m) * q * 34, x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
  });
  return new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), glow(hex, 1.8, { map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}
function missile(s: Shot): THREE.Object3D {
  const g = new THREE.Group();
  const hex = s.by.hero?.hex ?? '#ff4fd8';
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.z = z;
    g.add(o);
    return o;
  };
  if (s.kind === 'shield') {
    g.add(shield());
    g.scale.setScalar(s.n ? 2 : 1.25);
  } else if (s.kind === 'hammer') {
    const m = hammer();
    m.position.y = -0.4;
    g.add(m);
    g.scale.setScalar(1.3);
  } else if (s.kind === 'arrow') {
    const c = ['#ff7a2e', '#58e8ff', '#c8ffe9'][s.n]!;
    put(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateX(Math.PI / 2), skin('#d9c9a0', { emissive: '#ffcf8a', emissiveIntensity: 0.6 }));
    put(new THREE.ConeGeometry(0.12, 0.3, 8).rotateX(Math.PI / 2), glow(c, 2), 0.6);
  } else if (s.kind === 'web') {
    put(new THREE.IcosahedronGeometry(0.28, 0), glow(hex, 1.4, { wireframe: true }));
    put(new THREE.SphereGeometry(0.14, 10, 8), glow('#ffffff', 1.6));
  } else if (s.kind === 'rock') {
    put(new THREE.DodecahedronGeometry(0.36), skin('#7a7f99', { emissive: hex, emissiveIntensity: 0.5 }));
  } else if (s.kind === 'scrap') put(new THREE.BoxGeometry(0.9, 0.5, 0.6), skin('#9aa3b8', { metalness: 0.7, emissive: '#ff4fd8', emissiveIntensity: 0.4 }));
  else put(new THREE.SphereGeometry(0.24, 12, 10), glow(s.kind === 'ghost' ? '#c9a0ff' : hex, 2.2));
  return g;
}
