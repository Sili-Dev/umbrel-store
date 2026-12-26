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
import { Fx } from './fx.ts';
import { bumperCar, FairWorld, horse, spook } from './fairworld.ts';
import { HarbourWorld } from './harbourworld.ts';
import { KrakenFigure, limb, SquidFigure } from './krakenfigure.ts';
import { JackFigure, JackpotFigure } from './jackpotfigure.ts';
import { VILLAINS, type PlaceId, type VillainId } from './villains.ts';
import { thing, WALLS, World } from './world.ts';

const MANY = 700;
const PITCH = 0.74;
type Figure = HeroFigure | FanFigure | MagnaFigure | KrakenFigure | SquidFigure | JackpotFigure | JackFigure;
const CAST: Record<VillainId, { boss: () => Figure; fan: () => Figure; pale: string }> = {
  magna: { boss: () => new MagnaFigure(), fan: () => new FanFigure(), pale: '#ff9ae8' },
  kraken: { boss: () => new KrakenFigure(), fan: () => new SquidFigure(), pale: '#a8ffe8' },
  jackpot: { boss: () => new JackpotFigure(), fan: () => new JackFigure(), pale: '#fff0a0' },
};
const LANDS: Record<PlaceId, (b: Battle) => World> = { broadway: (b) => new World(b), harbour: (b) => new HarbourWorld(b), fair: (b) => new FairWorld(b) };
/** Sky from top to bottom, haze, light from above, from the sky and from below, and three lamps. */
const MOODS: Record<PlaceId, { sky: [string, string, string]; fog: string; near: number; sun: string; air: [string, string]; spots: [string, string, string] }> = {
  broadway: { sky: ['#07081c', '#2a1550', '#6a2268'], fog: '#2a1648', near: 62, sun: '#9fb2ff', air: ['#7f8dff', '#a8408a'], spots: ['#ff2f8e', '#22d8ff', '#ffb02e'] },
  harbour: { sky: ['#0b1d29', '#1a3d4c', '#416a70'], fog: '#17303a', near: 50, sun: '#a8cfe8', air: ['#5f8fae', '#1f4a4c'], spots: ['#ff9a3a', '#28d8c8', '#ffd08a'] },
  fair: { sky: ['#0a1016', '#1f1c3a', '#3f5a3a'], fog: '#1a2622', near: 48, sun: '#b8d8a8', air: ['#7a86c8', '#4a7a3a'], spots: ['#8dff5a', '#b05aff', '#ffb02e'] },
};
const dusk = ([a, b, c]: [string, string, string]) => picture(8, 256, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, a);
  g.addColorStop(0.55, b);
  g.addColorStop(1, c);
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 256);
});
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
  private tags = new Map<Fighter, { el: HTMLElement; bar: HTMLElement; load: HTMLElement }>();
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
  /** When the last picture was drawn. */
  private drawn = performance.now();
  /** 0 is everything; then without rain and bloom, then without shadows. */
  private spare = 0;
  private tmp = new THREE.Vector3();
  private fx = new Fx();
  private auras = new Map<Fighter, THREE.Group>();
  private limbs: { o: THREE.Group; t: number }[] = [];
  private threads = new Map<Fighter, THREE.Mesh>();
  lobby = false;
  /** At the end: who stands how high, and how glad they are. The picture moves aside for the table. */
  private podium: { cheer: Map<Fighter, number>; steps: THREE.Group; t: number } | null = null;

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
    scene.add(this.dust, this.fx.group);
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

  /** The best three on their steps, or everybody who saved the city, or her. */
  honour(b: Battle, list: Fighter[], cheer: number[], high: number[]) {
    this.lobby = true;
    this.load(b);
    const steps = new THREE.Group();
    list.forEach((f, i) => {
      const up = high[i] ?? 0;
      if (up) {
        const o = new THREE.Mesh(new THREE.BoxGeometry(2.1, up, 1.8), skin('#1f2550', { roughness: 0.4, metalness: 0.3 }));
        o.position.set(f.x, up / 2, f.z);
        o.receiveShadow = o.castShadow = true;
        const hex = f.hero?.hex ?? this.rogue;
        const edge = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.09, 1.86), glow(hex, 1.7));
        edge.position.set(f.x, up, f.z);
        steps.add(o, edge);
      }
      f.y = up;
      if (!cheer[i] || cheer[i]! > 1) return;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(1.7, 13, 28, 1, true), glow('#fff0c0', 0.7, { transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      ray.position.set(f.x, up + 6.3, f.z);
      steps.add(ray);
    });
    this.scene.add(steps);
    this.podium = { cheer: new Map(list.map((f, i) => [f, cheer[i] ?? 0])), steps, t: 0 };
  }

  load(b: Battle) {
    this.clear();
    this.battle = b;
    this.read = b.log.length;
    this.fresh = true;
    this.mood(b.place);
    this.world = LANDS[b.place](b);
    this.world.rain.visible = this.spare === 0;
    this.scene.add(this.world.group);
  }
  private mood(place: PlaceId) {
    const m = MOODS[place];
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.scene.background = dusk(m.sky);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(m.fog);
    fog.near = m.near;
    this.sun.color.set(m.sun);
    this.air.color.set(m.air[0]);
    this.air.groundColor.set(m.air[1]);
    this.spots.forEach((l, i) => l.color.set(m.spots[i]!));
  }
  private get rogue() {
    return VILLAINS[this.battle.villain].hex;
  }
  /** The same, paler: for sparks and flashes. */
  private get pale() {
    return CAST[this.battle.villain].pale;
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
    for (const o of [...this.shots.values(), ...this.zones.values(), ...this.waves, ...this.flashes.map((f) => f.o), ...this.rings.map((r) => r.m), ...this.auras.values(), ...this.threads.values(), ...this.limbs.map((l) => l.o)]) drop(o);
    if (this.podium) drop(this.podium.steps);
    this.podium = null;
    this.auras.clear();
    this.threads.clear();
    this.fx.clear();
    this.figures.clear();
    this.tags.clear();
    this.shots.clear();
    this.zones.clear();
    this.waves = [];
    this.limbs = [];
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
    this.show(e, hex);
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
        if (to) this.bolt(at, to, this.rogue, 0.1, 0.5, 0.5);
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
        this.ring(x, y - 0.7, z, 4.2 * e.size, this.rogue);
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
  }

  // The camera sees everybody

  private frame(dt: number) {
    const b = this.battle;
    const seen = b.fighters.filter((f) => f.state !== 'out' && f.y > -3 && f.sort !== 'fan');
    let [x0, x1, y0, y1, z0, z1] = [-16, 16, 0, 3, -7, 9];
    if (this.lobby) {
      const n = seen.length > 4 ? Math.ceil(seen.length / 2) : seen.length;
      const half = this.podium ? (seen.some((f) => f.sort === 'villain') ? 7 : Math.max(4.6, Math.ceil((seen.length - 1) / 2) * 2.4 + 1.3)) : Math.max(6, n * 1.7 + 1.5);
      [x0, x1, y0, y1, z0, z1] = [-half, half, 0, this.podium ? 5.4 : 2.6, 3, 5];
      // Left of the table is less than half of the picture.
      if (this.podium) [x0, x1] = [x0 * 2.1, x1 * 2.1];
    } else if (seen.length && b.countdown < 2.2) {
      const pad = b.show ? 3 : 2.3;
      x0 = Math.min(...seen.map((f) => f.x)) - pad;
      x1 = Math.max(...seen.map((f) => f.x)) + pad;
      z0 = Math.min(...seen.map((f) => f.z)) - 1.5;
      z1 = Math.max(...seen.map((f) => f.z)) + 1.5;
      y0 = Math.min(...seen.map((f) => f.y));
      y1 = Math.max(...seen.map((f) => f.sort === 'villain' ? f.y + (b.show!.act === 2 ? 11.5 : 6.5) : Math.min(13, f.y + f.h)));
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
    if (this.podium && this.size.w) this.cam.setViewOffset(this.size.w, this.size.h, this.size.w * 0.265, 0, this.size.w, this.size.h);
    else if (this.cam.view?.enabled) this.cam.clearViewOffset();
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
    this.pace();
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
        o = f.sort === 'hero' ? new HeroFigure(f.hero!.id, f.hero!.hex) : f.sort === 'villain' ? CAST[b.villain].boss() : CAST[b.villain].fan();
        this.figures.set(f, o);
        this.scene.add(o.group);
        this.tag(f);
      }
      if (o instanceof HeroFigure) o.cheer = this.podium?.cheer.get(f) ?? 0;
      o.update(f, b, dt, this.time);
      this.trail(f);
      if (o instanceof HeroFigure) this.weight(f, o, dt);
      this.place(f, o);
    }
    this.flying();
    this.areas();
    this.fly(dt);
    this.fx.update(dt);
    if (this.podium && (this.podium.t -= dt) < 0) {
      this.podium.t = 0.12;
      this.fx.rubble((Math.random() - 0.5) * 13, 11, 4 + Math.random() * 3, 2, [this.rogue, '#ffe14d', '#58e8ff', '#6dff8a', '#ffffff'], 1.6, 0.16, { flat: true, floor: 0 });
    }
    this.marks();
    if (this.spare === 0) this.composer.render(dt);
    else renderer.render(this.scene, this.cam);
  }
  /** A slow machine gets fewer pixels, then no bloom and rain, then no shadows. */
  private pace() {
    // By the clock on the wall: time in the game runs slower on a machine that cannot keep up. One long pause proves nothing.
    const now = performance.now();
    const real = Math.min(0.9, (now - this.drawn) / 1000);
    this.drawn = now;
    this.slow = real > 0.028 ? this.slow + real : Math.max(0, this.slow - real);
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
    const name = f.sort === 'hero' ? (f.who.human ? f.who.name : f.hero!.name) : '';
    const el = h('div.name', { class: `name ${f.sort}`, style: { '--pawn': f.who.human ? pawnHex(f.who.color) : '#c9d2f5' } }, name ? h('b', null, name) : null, this.lobby && f.hero && f.who.human ? h('small', null, f.hero.name) : f.sort === 'hero' && !this.lobby ? h('span.bar', null, bar) : null, load);
    this.over.append(el);
    this.tags.set(f, { el, bar, load });
  }
  private place(f: Fighter, o: Figure) {
    const { el, bar, load } = this.tags.get(f)!;
    el.hidden = f.state === 'out' || (f.hidden > 0 && f.sort === 'hero');
    if (el.hidden) return;
    const p = this.tmp.set(f.x, f.y + (f.state === 'ko' || f.state === 'down' ? 1 : f.sort === 'villain' ? (this.battle.show!.act === 2 ? 11 : 7) : 2.5 * o.group.scale.y), f.z).project(this.cam);
    el.style.transform = `translate(-50%, -100%) translate(${((p.x + 1) / 2) * this.size.w}px, ${Math.max(this.size.h * 0.13, ((1 - p.y) / 2) * this.size.h)}px)`;
    const c = f.act && !f.act.done ? charged(f) : 0;
    load.hidden = !c;
    if (c) {
      (load.firstElementChild as HTMLElement).style.width = `${Math.round(c * 100)}%`;
      load.classList.toggle('full', c >= 1);
    }
    if (f.sort !== 'hero' || this.lobby) return;
    const help = f.state === 'ko' && f.help > 0;
    bar.style.width = `${Math.round((help ? f.help / 3 : f.hp / f.max) * 100)}%`;
    el.classList.toggle('help', help);
  }

  /** Whoever is lit up by a power wears its colour, until the time is up. And threads. */
  private marks() {
    for (const [f, o] of this.auras) if (!f.mark || !this.battle.fighters.includes(f)) {
      this.scene.remove(o);
      dispose(o);
      this.auras.delete(f);
    }
    for (const f of this.battle.fighters) {
      if (!f.mark) continue;
      const hex = KINDS[f.mark.kind].hex;
      let o = this.auras.get(f);
      if (o && o.userData.hex !== hex) {
        this.scene.remove(o);
        dispose(o);
        o = undefined;
      }
      if (!o) {
        o = new THREE.Group();
        o.userData.hex = hex;
        o.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 56).rotateX(Math.PI / 2), glow(hex, 2)));
        for (let k = 0; k < 3; k++) o.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.24), glow(hex, 2.2)));
        this.auras.set(f, o);
        this.scene.add(o);
      }
      const big = Math.max(1, f.r * 0.8);
      const left = f.mark.t / 3;
      o.position.set(f.x, f.y, f.z);
      o.children[0]!.position.y = 0.15;
      o.children[0]!.scale.setScalar((f.r + 0.5) * (0.5 + left * 0.8));
      for (let k = 0; k < 3; k++) {
        const a = this.time * 5 + (k * Math.PI * 2) / 3;
        const c = o.children[k + 1]!;
        c.position.set(Math.cos(a) * (f.r + 0.8), Math.min(f.h, 5) * 0.55 + Math.sin(a * 1.5) * 0.4, Math.sin(a) * (f.r + 0.8));
        c.scale.setScalar(big * (0.6 + left * 0.6));
        c.rotation.set(a, a * 2, 0);
      }
    }
    for (const [f, o] of this.threads) if (!f.swing) {
      this.scene.remove(o);
      dispose(o);
      this.threads.delete(f);
    }
    for (const f of this.battle.fighters) {
      if (!f.swing) continue;
      let o = this.threads.get(f);
      if (!o) {
        this.threads.set(f, (o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), glow('#d8fff0', 1.7))));
        this.scene.add(o);
      }
      const from = new THREE.Vector3(f.x, f.y + 2.1, f.z);
      const d = new THREE.Vector3(f.swing.x, f.swing.y, f.swing.z).sub(from);
      o.position.copy(from).addScaledVector(d, 0.5);
      o.scale.y = d.length();
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      if (Math.random() < 0.5) this.burst(f.x, f.y + 0.4, f.z, 1, '#4dffc3', 0.6, 0.1, 0);
    }
  }

  /** The big pictures: what somebody across the room must understand without reading. */
  private show(e: Shout, hex: string) {
    const { fx } = this;
    const { x, y, z, size } = e;
    const turn = Math.random() * 6;
    const quake = (n: number) => (this.shake = Math.max(this.shake, n));
    const stone = ['#4a5486', '#2b3156', '#6b74a8'];
    const sea = '#6fd8e8';
    const spray = (n: number, wide: number, up: number) => {
      for (let k = 0; k < n; k++) fx.sprite('smoke', x + (Math.random() - 0.5) * wide, y, z + (Math.random() - 0.5) * wide, 0.5, 2.4, '#bfeef6', 0.8, { to: [(Math.random() - 0.5) * wide, up * (0.5 + Math.random()), (Math.random() - 0.5) * wide] });
    };
    const gold = ['#ffbe1a', '#fff0a0', '#e08a00'];
    const party = ['#ffbe1a', '#ff4a5a', '#8dff5a', '#c46bff', '#ffffff'];
    const confetti = (n: number, force = 9) => fx.rubble(x, y, z, n, party, force, 0.2, { flat: true, up: 1.2, spread: 1 });
    switch (e.kind) {
      case 'coaster':
        for (let k = 0; k < 8; k++) fx.sprite('glow', x, y + 0.6, z, 1.5, 5, k % 2 ? '#ff3a2a' : '#ffe14d', 0.5, { wait: k * 0.07 });
        fx.smoke(x, 0, z, 10, 3, '#5a5068', 2.4);
        quake(0.9);
        break;
      case 'rollout':
      case 'rebound':
        fx.rubble(x, y, z, 26, ['#5a4a78', '#ffbe1a', '#8a8298'], 10, 0.6, { spread: 2, up: 0.8 });
        fx.sprite('star', x, y, z, 2, 10, '#ffbe1a', 0.4, { turn });
        fx.smoke(x, 0, z, 10, 4, '#5a5068', 2.6);
        quake(1.1);
        break;
      case 'trundle':
        fx.rubble(x, 0.1, z, 12, ['#2a2430', '#3d3548', '#5a5068'], 7, 0.45, { spread: 1 });
        fx.smoke(x, 0, z, 4, 1.6, '#5a5068', 1.6);
        quake(0.42);
        break;
      case 'whirl':
        for (let k = 0; k < 4; k++) fx.floor('spiral', x, 0.2 + k * 0.05, z, 11 - k * 2, party[k]!, 3, -8 - k * 2, 1);
        for (let k = 0; k < 20; k++) fx.sprite('glow', x + Math.cos(k) * 4.3, 0.6, z + Math.sin(k) * 4.3, 0.6, 1.8, party[k % 5]!, 0.7, { wait: k * 0.05, to: [Math.cos(k + 1) * 3, 2.4, Math.sin(k + 1) * 3] });
        quake(0.6);
        break;
      case 'flung':
        fx.sprite('slash', x, y, z, 1.2, 4, '#ffbe1a', 0.35, { turn, spin: 5 });
        this.burst(x, y, z, 14, '#ffbe1a', 8, 0.09);
        break;
      case 'gallop':
        fx.smoke(x, 0, z, 5, 1.4, '#5a7a50', 1.4);
        fx.sprite('star', x, y + 0.6, z, 0.6, 3.4, '#8dff5a', 0.3, { turn });
        break;
      case 'ghosts':
        fx.pillar(x, 0, z, 3, 12, '#8dff5a', 1.2);
        for (let k = 0; k < 14; k++) fx.sprite('smoke', x + (k % 5) - 2, y, z, 1, 4, '#8dff9a', 1.6, { to: [(k % 5) * 1.6 - 3, 1 + (k % 3), 3 + (k % 4)], wait: k * 0.06 });
        fx.light(x, y, z + 2, '#8dff5a', 600, 1.4);
        break;
      case 'spook':
        fx.sprite('spiral', x, y, z, 0.6, 3.4, '#8dff9a', 0.6, { spin: 7 });
        for (let k = 0; k < 4; k++) fx.sprite('smoke', x, y, z, 0.6, 2.2, '#b8ffc8', 0.7, { to: [Math.cos(k * 1.6) * 2, 1, Math.sin(k * 1.6) * 2] });
        break;
      case 'spin':
        fx.sprite('spiral', x, y, z, 6, 1.4, this.rogue, 0.6, { spin: 8 });
        fx.light(x, y - 3, z + 2, this.rogue, 120, 0.8);
        break;
      case 'field':
        fx.sprite('star', x, y + 0.6, z, 1.5, 7, e.id === 'blank' ? '#c8c8ff' : this.rogue, 0.45, { turn });
        fx.light(x, y, z, this.rogue, 300, 0.4);
        break;
      case 'tilt':
        fx.sprite('star', x, y, z, 1, 7, '#ffffff', 0.35, { turn });
        fx.rubble(x, y, z, 16, gold, 8, 0.3);
        quake(0.6);
        break;
      case 'blank':
        for (let k = 0; k < 3; k++) fx.dome(x, y - 2, z, 3 + k * 2, '#c8c8ff', 0.5 + k * 0.15);
        fx.smoke(x, y - 2, z, 10, 2.6, '#6a6a80', 2.4);
        fx.pillar(x, y - 5, z, 2, 20, '#ffffff', 1);
        quake(0.8);
        break;
      case 'cards':
      case 'pay-cards':
        for (const s of [-0.7, 0, 0.7]) fx.sprite('slash', x, y, z, 1.4, 4.6, '#fff0e0', 0.3, { turn: turn + s, spin: 3 });
        break;
      case 'shuffle':
        fx.sprite('spiral', x, y, z, 3.4, 0.8, '#ffffff', 0.5, { spin: 9 });
        break;
      case 'pay-coins':
      case 'pay-seven':
        fx.pillar(x, y - 4, z, 1.6, 26, this.rogue, 0.9);
        fx.rubble(x, y, z, 26, gold, 13, 0.3, { flat: true, up: 1.6 });
        break;
      case 'coin':
        fx.rubble(x, y, z, 8, gold, 8, 0.3, { flat: true, floor: y });
        fx.sprite('star', x, y + 0.5, z, 0.8, 3.8, '#fff0a0', 0.22, { turn });
        fx.dome(x, y, z, 1.9, this.rogue, 0.25, 0.5);
        quake(0.4);
        break;
      case 'pay-bombs':
        fx.smoke(x, y - 1, z, 8, 2.4, '#4c4258', 1.6);
        break;
      case 'bomb':
        fx.sprite('glow', x, y + 1, z, 1.5, 9, '#ff6a2e', 0.4);
        fx.sprite('star', x, y + 1, z, 1.5, 8, '#fff0a0', 0.25, { turn });
        fx.dome(x, y, z, 3.4, '#ff8a3d', 0.35, 0.8, 0.6);
        fx.smoke(x, y + 0.5, z, 10, 2.8, '#4c4258', 2.4);
        confetti(26, 12);
        fx.light(x, y + 1, z, '#ff9a40', 500, 0.4);
        quake(0.75);
        break;
      case 'pay-drums':
        for (let k = 0; k < 3; k++) fx.dome(x, 0, z, 3 + k * 1.6, this.rogue, 0.3 + k * 0.12, 0.6, 0.4);
        quake(0.9);
        break;
      case 'poof':
        fx.smoke(x, y - 1, z, 16, 3, '#8a5ab0', 2.2);
        fx.sprite('star', x, y, z, 1.5, 7, '#ffffff', 0.3, { turn });
        confetti(30);
        fx.light(x, y, z, '#c46bff', 500, 0.5);
        quake(0.5);
        break;
      case 'cars':
        for (let k = 0; k < 6; k++) this.bolt(new THREE.Vector3(x + Math.cos(k) * 2.4, y + 5, z + Math.sin(k) * 2.4), new THREE.Vector3(x + Math.cos(k) * 3, 0.4, z + Math.sin(k) * 3), '#9ad8ff', 0.05, 0.6, 0.35);
        break;
      case 'jackpot':
        for (let k = 0; k < 8; k++) fx.sprite('star', x + Math.cos(k * 2.4) * 2, y - k * 0.5, z + Math.sin(k * 2.4) * 2, 0.5, 4.4, party[k % 5]!, 0.4, { wait: k * 0.16, spin: 2 });
        fx.pillar(x, 0, z, 2.6, 24, this.rogue, 1.6);
        fx.light(x, y, z, this.rogue, 900, 1.5);
        break;
      case 'payout':
        fx.dome(x, 0, z, 9, this.rogue, 0.6, 0.8);
        fx.rubble(x, y, z, 60, gold, 17, 0.36, { flat: true, up: 1.8 });
        confetti(40, 15);
        fx.sprite('star', x, y, z, 3, 15, '#fff0a0', 0.5, { turn });
        quake(1.3);
        break;
      case 'surge':
        spray(10, 5, 5);
        quake(0.8);
        break;
      case 'wash':
        this.burst(x, y, z, 26, sea, 9, 0.15, 16, 1.1);
        spray(3, 1.5, 2.4);
        break;
      case 'plunge':
        this.burst(x, y, z, 46, sea, 10, 0.16, 18, 1.1);
        for (const s of [1.5, 3]) this.ring(x, y, z, s, '#bfeef6');
        spray(5, 1.6, 3.6);
        break;
      case 'pier':
        fx.rubble(x, y, z, 30, ['#6b5644', '#5b4838', '#8a7258'], 9, 0.8, { spread: 3, up: 1.1, flat: true });
        this.burst(x, y, z, 60, sea, 12, 0.18, 18, 1.1);
        spray(8, 5, 4);
        quake(0.8);
        break;
      case 'flood':
        for (const s of [6, 12, 18]) this.ring(x, 0, z, s, sea);
        spray(14, 14, 3);
        quake(0.7);
        break;
      case 'horn':
        fx.pillar(x, y - 4, z, 1.6, 20, this.rogue, 0.9);
        for (let k = 0; k < 3; k++) fx.dome(x, y, z, 4 + k * 3, this.rogue, 0.5 + k * 0.2);
        break;
      case 'arms':
        fx.smoke(x, y, z, 10, 3, '#3f6a70');
        fx.rubble(x, y, z, 18, stone, 7, 0.4, { spread: 1.6 });
        quake(0.5);
        break;
      case 'arm': {
        const o = limb();
        o.position.set(x, y - 0.1, z);
        o.rotation.y = turn;
        o.scale.y = 0.01;
        this.scene.add(o);
        this.limbs.push({ o, t: 0 });
        fx.rubble(x, y, z, 16, stone, 9, 0.45, { floor: y });
        this.burst(x, y + 0.3, z, 24, sea, 9, 0.14);
        this.ring(x, y, z, 2.4, this.rogue);
        quake(0.45);
        break;
      }
      case 'reach':
        fx.sprite('glow', x, y, z, 1, 6, this.rogue, 0.6);
        break;
      case 'grab':
        fx.sprite('star', x, y, z, 0.8, 4.4, this.pale, 0.3, { turn });
        fx.dome(x, y, z, 2.2, this.rogue, 0.35);
        quake(0.6);
        break;
      case 'squeeze':
        fx.sprite('star', x, y, z, 2.4, 0.8, '#ff5a6a', 0.25, { turn });
        this.burst(x, y, z, 7, this.rogue, 4, 0.08);
        break;
      case 'hoist':
        fx.sprite('glow', x, y, z, 1, 5, '#ffb02e', 0.6);
        break;
      case 'swirl':
        for (let k = 0; k < 5; k++) fx.floor('spiral', x, y - 0.9 + k * 0.05, z, 15 * (1 - k * 0.17), k % 2 ? '#dffaff' : this.rogue, 3.5, 7 + k * 2, 1);
        for (let k = 0; k < 40; k++) {
          const a = k * 2.4;
          const r = 5 + (k % 5) * 2.2;
          fx.sprite('smoke', x + Math.cos(a) * r, y - 0.6, z + Math.sin(a) * r, 0.8, 1.8, '#bfeef6', 0.8, { to: [-Math.cos(a) * r * 0.9, 0.8, -Math.sin(a) * r * 0.9], wait: k * 0.07 });
        }
        break;
      case 'geyser':
        for (const [i, r] of [3.4, 2.2, 1.1].entries()) fx.pillar(x, y, z, r, 20 + i * 4, i === 2 ? '#ffffff' : i ? sea : this.rogue, 1.1);
        fx.dome(x, y, z, size + 1, sea, 0.5, 0.7, 0.5);
        this.burst(x, y + 1, z, 90, sea, 17, 0.2, 20, 1.1);
        spray(16, 7, 8);
        for (const s of [0.6, 1]) this.ring(x, y, z, size * s, '#dffaff');
        fx.light(x, y + 2, z, sea, 900, 0.8);
        quake(1.6);
        break;
      case 'thunder':
        this.bright = Math.max(this.bright, 0.55);
        this.bolt(new THREE.Vector3(x, 34, -46), new THREE.Vector3(x + size * 6, 2, -46), '#d8f0ff', 0.22, 2.2, 0.35);
        break;
      case 'hit':
        fx.sprite('star', x, y, z, 0.4, 1 + size * 0.7, '#ffe9a0', 0.16, { turn });
        break;
      case 'bang':
        fx.sprite('star', x, y, z, 0.8, 2.4 + size * 1.3, '#ffd75e', 0.24, { turn, spin: 0.6 });
        fx.sprite('glow', x, y, z, 1, 2.6 + size, '#ff8a3d', 0.2);
        fx.light(x, y, z, '#ffc070', 90 * size, 0.2);
        break;
      case 'block':
        fx.sprite('star', x, y, z, 0.5, 2.4, '#fff0b0', 0.25, { turn });
        fx.dome(x, y, z, 1.5, '#ffd75e', 0.3);
        break;
      case 'dodge':
        for (const s of [-1, 1]) fx.sprite('slash', x + s * 0.5, y - 0.5, z, 0.8, 1.8, '#4dffc3', 0.3, { turn: s * 1.2 });
        break;
      case 'full':
        fx.sprite('star', x, y + 0.4, z, 3.4, 0.6, hex, 0.3, { spin: 2 });
        fx.pillar(x, y - 1, z, 0.9, 5, hex, 0.35);
        fx.light(x, y, z, hex, 160, 0.3);
        break;
      case 'release':
        fx.sprite('slash', x, y, z, 1.4 * size, 3.4 * size, hex, 0.26, { turn, spin: -1.4 });
        fx.sprite('star', x, y, z, 0.5, 2.6 * size, '#ffffff', 0.2, { turn });
        if (size > 1.5) fx.dome(x, y, z, 2.6, hex, 0.3);
        fx.light(x, y, z, hex, 150 * size, 0.25);
        break;
      case 'force':
        fx.sprite('star', x, y, z, 0.4, 1.6 + size * 0.7, hex, 0.2, { turn });
        if (e.id === 'venom') for (const s of [-0.6, 0.6]) fx.sprite('slash', x, y, z, 1, 2.6, hex, 0.3, { turn: s, spin: s * 3 });
        if (e.id === 'hex') fx.sprite('spiral', x, y, z, 1, 3.4, hex, 0.5, { spin: 5 });
        break;
      case 'strike':
        this.strike(e, hex);
        break;
      case 'finish':
        this.signature(e.id, x, y, z, hex);
        break;
      case 'ult':
        fx.pillar(x, y - 1, z, 2, 16, hex, 0.9);
        fx.pillar(x, y - 1, z, 0.9, 18, '#ffffff', 0.7);
        fx.dome(x, y, z, 7, hex, 0.6);
        fx.sprite('star', x, y + 0.6, z, 1, 8, hex, 0.5, { spin: 0.8 });
        fx.floor('spiral', x, y - 1, z, 5, hex, 1.2, 4);
        fx.light(x, y + 1, z, hex, 600, 0.8);
        break;
      case 'team':
        for (const [i, c] of ['#ffffff', '#58e8ff', '#ffe14d'].entries()) fx.pillar(x, y - 3, z, 3.6 - i, 22, c, 1.2, i * 0.12);
        fx.sprite('star', x, y, z, 2, 15, '#ffffff', 0.8, { spin: 1 });
        fx.dome(x, y - 2, z, 14, '#ffe14d', 0.9);
        quake(1.3);
        break;
      case 'combo':
        fx.sprite('star', x, y, z, 1, 7, hex, 0.45, { turn, spin: 1 });
        fx.dome(x, y - 1, z, 5.5, hex, 0.5);
        fx.light(x, y, z, hex, 500, 0.6);
        break;
      case 'combo-stromnetz':
      case 'combo-spannung':
        fx.pillar(x, y, z, 1.4, 15, '#ffe14d', 0.5);
        fx.floor('glow', x, y, z, 6, '#58e8ff', 0.8);
        break;
      case 'combo-donner':
      case 'combo-beben':
        fx.smoke(x, y, z, 14, 6, '#7a6a80', 2.6);
        fx.rubble(x, y, z, 26, stone, 11, 0.55, { spread: 2 });
        break;
      case 'combo-geist':
        for (let k = 0; k < 6; k++) fx.sprite('smoke', x, y + 1, z, 0.6, 2.6, '#a45cff', 0.9, { to: [Math.cos(k) * 4, 2, Math.sin(k) * 4], wait: k * 0.05 });
        break;
      case 'combo-schleuder':
        fx.sprite('slash', x, y + 2, z, 2, 7, '#ff8a3d', 0.4, { spin: -4 });
        break;
      case 'combo-albtraum':
      case 'combo-marionette':
        fx.floor('spiral', x, y, z, 6, '#c04dff', 1.6, -7);
        break;
      case 'ko':
        fx.sprite('star', x, y, z, 1, 5.5 * Math.min(1, size), '#ff5a6a', 0.4, { spin: 1.2 });
        fx.sprite('star', x, y, z, 0.5, 3.4 * Math.min(1, size), '#ffffff', 0.25);
        fx.dome(x, y, z, 4 * size, '#ff5a6a', 0.45);
        fx.smoke(x, y - 0.8, z, 6, 2, '#6a5070');
        if (size > 1) {
          fx.pillar(x, y - 1, z, 1.1, 11, '#ff5a6a', 0.8);
          fx.light(x, y, z, '#ff5a6a', 400, 0.6);
        }
        break;
      case 'warp':
        fx.pillar(x, y - 1, z, 0.8, 9, '#a8c4ff', 0.7);
        fx.sprite('glow', x, y, z, 3.5, 0.5, '#dbe6ff', 0.4);
        break;
      case 'boom':
        fx.dome(x, y, z, 2.6 * size, '#cfd8ff', 0.3, 0.45, 0.25);
        fx.smoke(x, y, z, Math.round(4 + size * 4), 2 * size);
        fx.rubble(x, y + 0.1, z, Math.round(size * 8), stone, 6, 0.24, { floor: y });
        break;
      case 'land':
        fx.smoke(x, y, z, Math.round(2 + size * 2), 0.9 * size, '#55587c', 1 * size, 0.7);
        break;
      case 'slam':
        fx.smoke(x, y, z, 5, 1.2);
        fx.sprite('star', x, y, z, 0.8, 3, '#ffffff', 0.22, { turn });
        quake(0.5);
        break;
      case 'blast':
        fx.sprite('glow', x, y, z, 1, 5 * size, '#ff8a2e', 0.35);
        fx.sprite('star', x, y, z, 1, 4 * size, '#fff0a0', 0.22, { turn });
        fx.smoke(x, y, z, 6, 1.6, '#4c4258', 2);
        fx.light(x, y, z, '#ff9a40', 260, 0.35);
        break;
      case 'crash':
      case 'break':
        fx.rubble(x, y, z, 14, ['#ffc928', '#2a2a3a', '#aab4d8'], 8, 0.34, { up: 0.8 });
        fx.sprite('star', x, y, z, 0.8, 3.4 * size, '#ffd75e', 0.22, { turn });
        fx.smoke(x, y, z, 5, 1.5);
        break;
      case 'plate':
        fx.rubble(x, y, z, 22, ['#ffc928', '#e0a800', '#8f98b8'], 11, 0.6);
        fx.sprite('star', x, y, z, 1.5, 8, '#ffffff', 0.35, { turn });
        fx.light(x, y, z, '#ffe0a0', 400, 0.4);
        quake(0.8);
        break;
      case 'open':
        for (let k = 0; k < 3; k++) fx.sprite('star', x, y - 1, z, 9 - k, 1.5, this.rogue, 0.6, { spin: 2, wait: k * 0.18 });
        fx.pillar(x, y - 5, z, 1.7, 16, this.rogue, 1.6);
        fx.light(x, y, z, this.rogue, 600, 1.2);
        break;
      case 'free':
      case 'steal':
        fx.sprite('star', x, y, z, 0.6, 4, this.pale, 0.35, { spin: 2 });
        fx.sprite('spiral', x, y, z, 3.4, 0.6, this.rogue, 0.5, { spin: 8 });
        break;
      case 'act':
        fx.pillar(x, y - 4, z, 5, 30, this.rogue, 1.8);
        for (const [i, r] of [6, 11, 17].entries()) fx.dome(x, y - 3, z, r, i % 2 ? '#ffffff' : this.rogue, 0.7 + i * 0.25);
        fx.smoke(x, y - 3.6, z, 22, 9, '#7a4c90', 3.4, 1.8);
        fx.light(x, y, z, this.rogue, 1200, 1.8);
        quake(1.6);
        break;
      case 'aria':
        for (let k = 0; k < 18; k++) {
          const a = k * 2.4;
          fx.sprite('note', x, y, z, 0.7, 1.7, [this.rogue, '#ffe14d', '#58e8ff'][k % 3]!, 1.4, { to: [Math.cos(a) * (5 + (k % 4) * 2), 1 + (k % 3), Math.sin(a) * (4 + (k % 4) * 1.6)], wait: k * 0.09, turn: Math.sin(k) * 0.5 });
        }
        fx.dome(x, y, z, 8, this.rogue, 0.8);
        break;
      case 'bristle':
        fx.floor('glow', x, y, z, size, this.rogue, 0.8, 0, 1.8);
        for (let k = 0; k < 6; k++) this.bolt(new THREE.Vector3(x + Math.cos(k) * size, y + 0.2, z + Math.sin(k) * size), new THREE.Vector3(x + Math.cos(k) * 1.2, y + 3, z + Math.sin(k) * 1.2), this.pale, 0.05, 0.6, 0.6);
        this.ring(x, y, z, size, this.rogue);
        break;
      case 'pulse':
        fx.dome(x, y + 0.5, z, size + 0.6, this.rogue, 0.4, 0.8, 0.6);
        fx.sprite('star', x, y + 2, z, 2, size * 2.3, this.pale, 0.3, { turn });
        fx.smoke(x, y, z, 12, size, '#7a4c90', 1.8);
        for (const s of [0.6, 1]) this.ring(x, y, z, size * s, this.rogue);
        fx.light(x, y + 1, z, this.rogue, 500, 0.4);
        quake(0.8);
        break;
      case 'zap':
        if (e.to) this.bolt(new THREE.Vector3(x, y, z), new THREE.Vector3(...e.to), this.pale, 0.08, 0.7, 0.25);
        fx.sprite('star', x, y, z, 0.6, 2.4, this.pale, 0.2, { turn });
        break;
      case 'rumble':
        fx.smoke(x, y, z, 10, 3);
        fx.sprite('glow', x, y + 5, z, 1, 6, '#ff8a3d', 0.7);
        quake(0.5);
        break;
      case 'quake':
        fx.dome(x, y, z, 5 * size, '#ff8a3d', 0.5, 0.35);
        fx.smoke(x, y, z, 20, 5 * size, '#7a6a80', 2.8, 1.5);
        fx.rubble(x, y, z, 46, stone, 13, 0.6, { spread: 3 });
        for (const s of [2, 4]) this.ring(x, y, z, s * size, '#ff8a3d');
        fx.light(x, y, z, '#ff8a3d', 700, 0.7);
        quake(1.7);
        break;
      case 'drag':
        for (let k = 0; k < 4; k++) fx.floor('spiral', x, y - 2 + k * 0.05, z, size * (1 - k * 0.2), k % 2 ? '#ffffff' : this.rogue, 1.7, 11 - k, 1);
        for (let k = 0; k < 22; k++) {
          const a = k * 2.4;
          fx.sprite('glow', x + Math.cos(a) * size, y, z + Math.sin(a) * size, 0.8, 0.3, this.pale, 0.6, { to: [-Math.cos(a) * size, 1, -Math.sin(a) * size], wait: k * 0.05 });
        }
        break;
      case 'rain':
        fx.pillar(x, y - 3, z, 1.2, 26, this.rogue, 1);
        fx.sprite('spiral', x, y + 3, z, 1, 9, this.rogue, 1.2, { spin: 9 });
        break;
      case 'scrapfall':
        fx.rubble(x, y, z, 16, ['#ffc928', '#8f98b8', '#5a6288'], 9, 0.45, { floor: y });
        fx.smoke(x, y, z, 7, 2);
        fx.sprite('star', x, y + 0.6, z, 1, 4.6, '#ffd0a0', 0.25, { turn });
        fx.light(x, y, z, '#ff8a3d', 200, 0.3);
        quake(0.55);
        break;
      case 'rift':
        fx.pillar(x, y, z, 1, 6, '#ff8a3d', 0.6);
        break;
      case 'pit':
        fx.rubble(x, y, z, 22, ['#252b4a', '#3a4270', '#12162a', '#5d6480'], 9, 0.62, { flat: true, spread: 0.8, up: 1.2 });
        fx.smoke(x, y, z, 7, 1.6, '#6a5f78', 1.8);
        fx.light(x, y - 0.4, z, '#ff7a2e', 220, 0.6);
        quake(0.6);
        break;
      case 'mend':
        fx.smoke(x, y, z, 5, 1.2, '#4c5080', 1.4);
        break;
      case 'wall': {
        const walls = WALLS[this.battle.place][this.battle.houses[Number(e.id)]?.look ?? 0]!;
        fx.rubble(x, y, z, Math.round(6 + size * 9), [walls, '#8088b8', '#ffcf7a', walls], 6 + size * 2, 0.26 + size * 0.2, { way: e.way ?? [0, 0], up: 0.5 });
        fx.smoke(x + (e.way?.[0] ?? 0), y, z + (e.way?.[1] ?? 0), 4, 0.8, '#6a6a92', 1.4);
        quake(0.2 * size);
        break;
      }
      case 'collapse': {
        const h = this.battle.houses[Number(e.id)];
        const walls = WALLS[this.battle.place][this.battle.houses[Number(e.id)]?.look ?? 0]!;
        if (!h) break;
        for (let k = 0; k < 8; k++) {
          const [sx, sz] = [k % 2 ? 1 : -1, k < 4 ? 1 : -1];
          const at = [h.x + sx * h.hx * (0.3 + Math.random() * 0.7), h.z + sz * h.hz] as const;
          fx.rubble(at[0], y - 0.5, at[1], 13, [walls, '#8088b8', '#39406e', '#ffcf7a'], 7, 0.85, { way: [0, sz * 0.7], spread: 1.6, up: 0.6 });
          fx.smoke(at[0], 0, at[1] + sz, 4, 3, '#6a6a92', 4, 2);
          fx.smoke(at[0], y - 1, at[1], 2, 2, '#8a86ae', 3.4, 1.6);
        }
        fx.light(h.x, y, h.z + h.hz, '#ffb070', 600, 0.9);
        quake(1.6);
        break;
      }
      case 'warn':
        for (let k = 0; k < 4; k++) fx.pillar(x, y > 1.5 ? y : 0, z, 1.2, 15, '#ff5a30', 0.6, k * 0.7);
        for (let k = 0; k < 4; k++) fx.sprite('glow', x, y + 2, z, 1, 6, '#ff5a30', 0.5, { wait: k * 0.7 });
        break;
      case 'subway':
        fx.rubble(x, 0, z, 60, ['#252b4a', '#3a4270', '#5d6480', '#12162a'], 14, 0.8, { spread: 2.6, up: 1.1, flat: true });
        fx.smoke(x, 0, z, 16, 5, '#7a7296', 3, 1.8);
        fx.light(x, 1, z, '#ffe9a8', 700, 1);
        break;
      case 'splash':
        fx.sprite('glow', x, y + 0.6, z, 1, 7, '#6fc3ff', 0.4);
        fx.rubble(x, y + 1, z, 16, ['#8a5a3c', '#6b4630'], 8, 0.5, { flat: true });
        break;
      case 'meteor':
        fx.sprite('glow', x, y + 0.6, z, 1.5, 6.5, '#ff7a3d', 0.4);
        fx.rubble(x, y, z, 14, ['#6a5a80', '#4a3f60', '#ff8a4a'], 9, 0.45, { floor: y });
        fx.smoke(x, y, z, 6, 2, '#5a4560', 2.2);
        break;
      case 'dark':
        for (const l of this.battle.lights) this.burst(l.x, l.y + 2, l.z, 8, '#ffe9a0', 5, 0.08);
        break;
      case 'dawn':
        for (const l of this.battle.lights) {
          fx.sprite('star', l.x, l.y + 2.2, l.z, 0.5, 4, '#ffe9a0', 0.6, { spin: 1 });
          fx.pillar(l.x, l.y, l.z, 0.5, 9, '#ffe9a0', 0.7);
        }
        break;
      case 'weak':
        fx.sprite('star', x, y - 0.6, z, 4, 0.7, '#ff4f4f', 0.4, { spin: 3 });
        break;
      case 'lift':
        fx.floor('spiral', x, y, z, 2, hex, 0.7, 5);
        fx.smoke(x, y, z, 4, 1.2);
        break;
      case 'fall':
        fx.sprite('star', x, y, z, 0.6, 3, '#ff8a94', 0.3, { turn });
        break;
      case 'sweep':
        fx.sprite('slash', x, y + 0.4, z, 3 * size, 8.5 * size, this.rogue, 0.4, { turn, spin: -4 });
        break;
      case 'thread':
        fx.sprite('star', x, y, z, 0.3, 1.2, '#d8fff0', 0.2);
        break;
      case 'letgo':
        fx.sprite('slash', x, y, z, 1, 2.6, '#4dffc3', 0.3, { turn: 1, spin: 2 });
        break;
    }
  }
  /** So does the first button; small, for it comes three times a second. */
  private strike(e: Shout, hex: string) {
    const { fx } = this;
    const { x, y, z, size } = e;
    const to = new THREE.Vector3(...e.to!);
    const from = new THREE.Vector3(x, y, z);
    const turn = Math.random() * 6;
    if (e.id === 'titan') {
      // Thrust, away from where the fist goes.
      const back = from.clone().sub(to).setLength(1.6);
      for (let k = 0; k < 4; k++) fx.sprite('glow', x + back.x * 0.6, y - 0.5, z + back.z * 0.6, 0.5, 1.4 * size, k % 2 ? '#ffffff' : hex, 0.22, { to: [back.x * k * 0.4, -0.2, back.z * k * 0.4] });
    }
    if (e.id === 'vanguard') fx.dome(x, y - 0.4, z, 1.1 * size, hex, 0.22);
    if (e.id === 'thunder') fx.sprite('slash', x, y, z, 1.6 * size, 3.2 * size, hex, 0.24, { turn, spin: 5 });
    if (e.id === 'gamma') {
      this.ring(x, y - 1.2, z, 1.9 * size, hex);
      fx.smoke(x, y - 1.2, z, 3, 1, '#6a7a60', 0.9);
    }
    if (e.id === 'venom') for (const s of [-0.5, 0.5]) fx.sprite('slash', x, y, z, 0.7, 2 * size, hex, 0.22, { turn: turn + s, spin: s * 6 });
    if (e.id === 'deadeye') fx.sprite('star', x, y, z, 0.2, 0.9 * size, hex, 0.14, { turn });
    if (e.id === 'hex') {
      this.bolt(from, to, hex, 0.07 * size, 0.35, 0.2);
      fx.sprite('spiral', to.x, to.y, to.z, 0.4, 1.8 * size, hex, 0.3, { spin: 7 });
    }
    if (e.id === 'web') {
      this.bolt(from, to, '#eafff6', 0.05 * size, 0.15, 0.24);
      fx.sprite('slash', to.x, to.y, to.z, 0.5, 1.5 * size, hex, 0.2, { turn });
    }
  }
  /** The finish of each hero looks like nobody else's. */
  private signature(id: string | undefined, x: number, y: number, z: number, hex: string) {
    const { fx } = this;
    const low = y - 1;
    fx.light(x, y, z, hex, 380, 0.4);
    fx.sprite('star', x, y, z, 1, 5, hex, 0.3, { spin: 0.7 });
    if (id === 'titan') {
      fx.pillar(x, low, z, 1, 9, hex, 0.5);
      fx.sprite('slash', x, y + 1, z, 2, 5, '#ffffff', 0.3, { turn: 1.5, spin: 2 });
    }
    if (id === 'vanguard') for (const s of [2.2, 3.4, 4.6]) fx.dome(x, y, z, s, s > 3 ? hex : '#ffd75e', 0.2 + s * 0.06, 1, 0.4);
    if (id === 'thunder') {
      for (const d of [-1.6, 0, 1.6]) this.bolt(new THREE.Vector3(x + d * 2, y + 20, z - 3), new THREE.Vector3(x + d, low, z), '#ffe14d', 0.13, 1.2, 0.35);
      fx.dome(x, low, z, 3.6, '#ffe14d', 0.4, 0.5);
    }
    if (id === 'gamma') {
      fx.dome(x, low, z, 4.2, hex, 0.45, 0.5, 0.5);
      fx.smoke(x, low, z, 12, 3.6, '#5a7a58', 2.4);
      fx.rubble(x, low, z, 24, ['#4a5486', '#2b3156', '#6b74a8'], 10, 0.5, { spread: 1.6, floor: low });
    }
    if (id === 'venom') for (let k = 0; k < 4; k++) fx.sprite('slash', x, y, z, 1.6, 4.4, k % 2 ? '#ffffff' : hex, 0.28, { turn: k * 1.5, spin: 2.6, wait: k * 0.05 });
    if (id === 'deadeye') {
      for (let k = -2; k <= 2; k++) fx.sprite('glow', x + k * 0.7, y + 0.3, z, 0.6, 2.4, '#ffb95e', 0.35, { to: [k * 0.8, 1, 0] });
      fx.smoke(x, y, z, 6, 1.8, '#5a4a40', 2);
    }
    if (id === 'hex') {
      fx.floor('spiral', x, low, z, 4, hex, 1, -8);
      fx.sprite('spiral', x, y + 0.6, z, 5, 1, hex, 0.5, { spin: 8 });
      fx.dome(x, y, z, 4.4, hex, 0.5);
    }
    if (id === 'web') {
      this.web(x, low, z, 3.6, '#4dffc3', 0.8);
      for (const s of [-1, 1]) fx.sprite('slash', x, y, z, 1.6, 5, hex, 0.35, { turn: s, spin: s * 5 });
    }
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
        if (Math.random() < 0.5) this.burst(s.x, s.y, s.z, 1, s.by.hero?.hex ?? this.rogue, 1, 0.14, 0);
        continue;
      }
      let o = this.shots.get(s);
      if (!o) {
        o = missile(s, this.rogue);
        this.shots.set(s, o);
        this.scene.add(o);
      }
      o.position.set(s.x, s.y, s.z);
      const spin = s.kind === 'shield' || s.kind === 'hammer' || s.kind === 'rock' || s.kind === 'scrap' || s.kind === 'card';
      if (spin) o.rotation.set(s.kind === 'shield' ? 1.35 : 0.4, this.time * 22, 0);
      else o.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      this.burst(s.x, s.y, s.z, 1, s.kind === 'ghost' ? '#c04dff' : s.kind === 'spook' ? '#9affb0' : s.kind === 'horse' ? '#8dff5a' : (s.by.hero?.hex ?? this.rogue), 0.6, 0.09, 0);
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
        const hex = z.kind === 'wet' ? '#4f9dff' : z.kind === 'arm' ? '#ff5a8a' : z.kind === 'bomb' ? '#ff3a3a' : z.kind === 'coin' ? '#ffa01a' : z.kind === 'rift' || z.kind === 'scrapfall' ? '#ff6a30' : (z.by.hero?.hex ?? this.rogue);
        const g = new THREE.Group();
        g.add(new THREE.Mesh(new THREE.CircleGeometry(z.r, 48).rotateX(-Math.PI / 2), glow(hex, z.kind === 'wet' ? 0.5 : 0.7, { transparent: true, opacity: z.kind === 'wet' ? 0.28 : 0.2, depthWrite: false })));
        if (z.kind !== 'wet') g.add(new THREE.Mesh(new THREE.TorusGeometry(z.r, 0.05, 6, 48).rotateX(Math.PI / 2), glow(hex, 1.6)));
        if (z.kind === 'meteor') g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.95), skin('#6a5a80', { emissive: '#ff5b2e', emissiveIntensity: 1.6 })));
        if (z.kind === 'scrapfall') g.add(thing('taxi'));
        if (z.kind === 'coin') g.add(coin());
        if (z.kind === 'bomb') g.add(bomb());
        this.zones.set(z, (o = g));
        this.scene.add(o);
      }
      o.position.set(z.x, z.y + 0.09, z.z);
      if (z.kind === 'arm' && Math.random() < 0.5) this.burst(z.x + (Math.random() - 0.5) * z.r, z.y + 0.1, z.z + (Math.random() - 0.5) * z.r, 1, '#a8ffe8', 5, 0.11, 6);
      if (z.kind === 'rift' && Math.random() < 0.4) this.burst(z.x, 0.1, z.z, 1, '#ff8a3d', 4, 0.12, 4);
      if (z.kind === 'coin') {
        const c = o.children[2]!;
        c.position.y = Math.max(0, z.wait) * 30 + 1;
        c.rotation.set(this.time * 6, this.time * 4, 0);
      }
      if (z.kind === 'bomb') {
        // It swells, and beats faster and faster.
        const left = Math.max(0, z.wait);
        const beat = Math.abs(Math.sin(18 / (left + 0.45)));
        o.children[2]!.scale.setScalar(1 + beat * 0.22);
        o.children[2]!.position.y = 0.75 + Math.max(0, left - 1.4) * 9;
        ((o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.12 + beat * 0.3;
        this.burst(z.x + 0.35, z.y + 1.75 + Math.max(0, left - 1.4) * 9, z.z, 1, '#ffd27a', 3, 0.09, 4);
      }
      if (z.kind === 'meteor' || z.kind === 'scrapfall') {
        const rock = o.children[2]!;
        rock.position.set(-z.wait * 9, z.wait * 26, -z.wait * 5);
        rock.rotation.set(this.time * 5, this.time * 3, 0);
        if (z.wait > 0) this.burst(z.x + rock.position.x, z.y + rock.position.y, z.z + rock.position.z, 2, '#ff8a3d', 2, 0.25, -1);
      }
    }
    while (this.waves.length < b.rings.length) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 72).rotateX(Math.PI / 2), glow(this.rogue, 1.9));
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
    this.limbs = this.limbs.filter((l) => {
      l.t += dt;
      if (l.t > 1.15) return gone(l.o);
      const up = l.t < 0.12 ? l.t / 0.12 : l.t > 0.8 ? Math.max(0.01, 1 - (l.t - 0.8) / 0.35) : 1;
      l.o.scale.set(1, up, 1);
      l.o.rotation.z = Math.sin(l.t * 11) * 0.16;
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

function coin() {
  const g = new THREE.Group();
  const gold = skin('#ffbe1a', { metalness: 0.65, roughness: 0.25, emissive: '#c98500', emissiveIntensity: 0.7 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.24, 32), gold));
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.07, 6, 32).rotateX(Math.PI / 2), glow('#fff0a0', 1.4));
    rim.position.y = s * 0.12;
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), glow('#fff0a0', 1.1));
    mark.position.y = s * 0.1;
    mark.scale.y = 0.3;
    g.add(rim, mark);
  }
  return g;
}
function bomb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 16), skin('#1a1424', { roughness: 0.25, metalness: 0.4, emissive: '#5a1020', emissiveIntensity: 0.6 })));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 32), glow('#ffbe1a', 1.2));
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.3, 14), skin('#d99a1c', { metalness: 0.7 }));
  neck.position.y = 0.75;
  g.add(band, neck);
  return g;
}
function playingCard(hex: string) {
  const g = new THREE.Group();
  // It lies flat and spins; larger than life, or nobody would see it.
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 1.12), glow('#fff6e4', 1.1)));
  for (const s of [-1, 1]) {
    const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), glow(hex, 1.3));
    mark.scale.set(0.8, 0.12, 1.2);
    mark.position.y = s * 0.03;
    g.add(mark);
  }
  return g;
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
function missile(s: Shot, rogue: string): THREE.Object3D {
  const g = new THREE.Group();
  const hex = s.by.hero?.hex ?? rogue;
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
    const c = ['#ff7a2e', '#58e8ff', '#c8ffe9', '#ffe2b0'][s.n]!;
    if (s.n === 3) g.scale.setScalar(0.75);
    put(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateX(Math.PI / 2), skin('#d9c9a0', { emissive: '#ffcf8a', emissiveIntensity: 0.6 }));
    put(new THREE.ConeGeometry(0.12, 0.3, 8).rotateX(Math.PI / 2), glow(c, 2), 0.6);
  } else if (s.kind === 'web') {
    put(new THREE.IcosahedronGeometry(0.28, 0), glow(hex, 1.4, { wireframe: true }));
    put(new THREE.SphereGeometry(0.14, 10, 8), glow('#ffffff', 1.6));
  } else if (s.kind === 'rock') {
    put(new THREE.DodecahedronGeometry(0.36), skin('#7a7f99', { emissive: hex, emissiveIntensity: 0.5 }));
  } else if (s.kind === 'card') g.add(playingCard(Math.random() < 0.5 ? '#c0182c' : '#17131f'));
  else if (s.kind === 'bumper' || s.kind === 'horse') {
    const o = s.kind === 'horse' ? horse(Math.floor(Math.random() * 4)) : bumperCar(['#d8263f', '#1fa88a', '#7a3fd0'][Math.floor(Math.random() * 3)]!);
    // Those are built with their front to +x.
    o.rotation.y = -Math.PI / 2;
    o.position.y = -0.75;
    g.add(o);
  } else if (s.kind === 'spook') g.add(spook());
  else if (s.kind === 'scrap') put(new THREE.BoxGeometry(0.9, 0.5, 0.6), skin('#9aa3b8', { metalness: 0.7, emissive: rogue, emissiveIntensity: 0.4 }));
  else put(new THREE.SphereGeometry(0.24, 12, 10), glow(s.kind === 'ghost' ? '#c9a0ff' : hex, 2.2));
  return g;
}
