import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { limb, ball, box, hoop, melt, put, rod, turned } from '../kutter/parts.ts';
import { ANIMALS } from '../wrestle/animals.ts';
import type { Block } from '../wrestle/arenas.ts';
import { CHARS } from '../wrestle/chars.ts';
import { Figure } from '../wrestle/figure.ts';
import { aim, type Doer } from '../wrestle/poses.ts';
import { Ragdoll } from '../wrestle/ragdoll.ts';
import { sizes } from '../wrestle/rig.ts';
import { itemModel, look, P, washBrushes } from './food.ts';
import { icon, moodFace, moodOf, signIcon, type Sign } from './icons.ts';
import { FOOD, HEAT, LEVELS } from './menu.ts';
import { plateFor } from './news.ts';
import { bullModel, type dragonModel, person, type Person } from './people.ts';
import { next, shows } from './recipes.ts';
import { dress, flakes, type Decor } from './decor.ts';
import type { NightId } from './nights.ts';
import { CHAIR, deskOf, lies, ROAD, room, STOOL, STYLES, styleOf, TABLE, TOP } from './rooms.ts';
import { BRAWL, drunkOf, KLAUS } from './bar.ts';
import { DT, EMBER, KICK, PARTY, seatsOf, SNEEZE, SNOW, THROW, state, type Event, type Group, type Item, type Player, type Role, type Shift, type Station } from './sim.ts';

const { sin, cos, PI, min, max, abs } = Math;
/** How large the crew is, compared to the wrestlers. */
const SIZE = 0.8;
const BITS = 260;
const DEEP = { arena: { deep: -50 } };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function dispose(o: THREE.Object3D, paint = false) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    m.geometry?.dispose();
    if (paint) for (const y of [m.material].flat()) if (y) {
      (y as THREE.MeshStandardMaterial).map?.dispose();
      y.dispose();
    }
    (x as THREE.SkinnedMesh).skeleton?.dispose();
  });
}

/** How tall children are, compared with others. */
const SMALL = 0.76;
/** One hat for each job, so that one sees from the sofa who does what. Stands on 0. */
function hat(role: Role, color: string, bar = false) {
  const g = new THREE.Group();
  const [white, own] = [P('#fffaf0', 0.8), P(color, 0.6)];
  if (bar && role === 'till') {
    // Security. It says so on the cap, for those who cannot tell.
    const ink = P('#1c1c26', 0.6);
    put(new THREE.SphereGeometry(0.21, 18, 8, 0, PI * 2, 0, PI / 2), ink, 0, 0, 0, g);
    rod(0.215, 0.215, 0.05, own, 0, 0.02, 0, g, 20);
    box(0.17, 0.03, 0.26, ink, 0.24, 0.02, 0, g, 0.01);
    box(0.02, 0.08, 0.2, P('#ffd23c'), 0.2, 0.09, 0, g, 0.01).rotation.z = 0.35;
  } else if (role === 'cook') {
    rod(0.2, 0.19, 0.16, own, 0, 0.06, 0, g, 20);
    for (const [x, z] of [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1], [0, 0]] as const) ball(0.15, white, x, 0.3, z, g, 1, 1.1, 1);
    rod(0.19, 0.19, 0.16, white, 0, 0.19, 0, g, 20);
  } else if (role === 'prep') {
    // A cap of folded paper.
    for (const s of [-1, 1]) box(0.46, 0.15, 0.05, white, 0, 0.08, s * 0.1, g, 0.02).rotation.x = -s * 0.25;
    box(0.4, 0.05, 0.17, own, 0, 0.03, 0, g, 0.02);
  } else if (role === 'service') {
    rod(0.17, 0.2, 0.17, own, 0, 0.09, 0, g, 20);
    hoop(0.19, 0.02, P('#ffd23c', 0.3), 0, 0.03, 0, g).rotation.x = PI / 2;
    ball(0.035, P('#ffd23c', 0.3), 0, 0.19, 0, g);
  } else {
    put(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 22, 1, true), P(color, 0.6), 0, 0.02, 0, g);
    const m = new THREE.MeshStandardMaterial({ color: '#35c06a', roughness: 0.2, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const brim = put(new THREE.CircleGeometry(0.34, 18, -PI / 2, PI).rotateX(-PI / 2), m, 0.08, 0.02, 0, g);
    brim.rotation.z = -0.25;
  }
  return g;
}
/** A bow and two strings: everybody wears an apron. */
function apron(char: number, night: NightId | null) {
  const s = sizes(CHARS[char]!);
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.85, side: THREE.DoubleSide });
  // Around the front of the belly; it looks to +x.
  const r = 0.3 * s.g + 0.05;
  put(new THREE.CylinderGeometry(r * 0.92, r * 1.18, s.chest - s.hip + 0.12, 18, 1, true, PI / 2 - 0.95, 1.9), cloth, 0, (s.hip + s.chest) / 2 - 0.12, 0, g);
  // Dressed up a little.
  if (night === 'hochzeit') for (const k of [-1, 1]) ball(0.075, P('#f0628f'), r + 0.03, s.chest - 0.02, k * 0.08, g, 0.7, 0.8, 1.2);
  if (night === 'geburtstag') for (let i = 0; i < 5; i++) ball(0.045, P(['#ff5a47', '#ffc928', '#35b8e0', '#6cc04a', '#ff5fb0'][i]!), r + 0.035 - Math.abs(i - 2) * 0.012, s.chest - 0.06 - (i % 2) * 0.05, (i - 2) * 0.1, g, 0.4);
  if (night === 'amt') box(0.02, 0.1, 0.16, P('#ffffff'), r + 0.05, s.chest - 0.08, 0.1, g, 0.005);
  return g;
}

interface Crew { key: string; f: Figure; b: Ragdoll; hat: THREE.Group; disc: THREE.Mesh; tag: HTMLElement; blink: number; lamp: THREE.SpotLight | null }
interface Bubble { el: HTMLElement; key: string }
interface Bit { p: THREE.Vector3; v: THREE.Vector3; t: number; long: number; size: number; weight: number; c: THREE.Color }

/** The picture. It only looks at the shift and never changes it. */
/** A cloud of dust with whatever sticks out of it. */
function frayModel() {
  const g = new THREE.Group();
  const [a, b, skin, shoe, sun] = [P('#f4eee6', 1), P('#cfc4ba', 1), P('#f0b98c', 0.7), P('#17131c'), P('#ffd23c', 0.4)];
  for (let i = 0; i < 11; i++) {
    const k = limb(g, cos(i * 2.4) * 0.5, 0.45 + (i % 3) * 0.28, sin(i * 2.4) * 0.45);
    ball(0.36 + (i % 4) * 0.06, i % 3 ? a : b, 0, 0, 0, k);
  }
  for (let i = 0; i < 5; i++) {
    const k = limb(g, cos(i * 1.257) * 0.72, 0.5 + (i % 2) * 0.45, sin(i * 1.257) * 0.62);
    k.rotation.y = -i * 1.257;
    if (i % 2) ball(0.13, shoe, 0.2, 0, 0, k, 1.5, 0.7, 0.9);
    else {
      rod(0.06, 0.07, 0.34, skin, 0.1, 0, 0, k, 10).rotation.z = PI / 2;
      ball(0.13, skin, 0.3, 0, 0, k);
    }
  }
  for (let i = 0; i < 4; i++) ball(0.08, sun, 0, 0.1, 0, limb(g, cos(i * 1.571) * 0.6, 1.5, sin(i * 1.571) * 0.6));
  return g;
}

export class Scene {
  readonly el = h('div.arena');
  private over = h('div.over');
  private gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(28, 1, 1, 160);
  private sun = new THREE.DirectionalLight('#ffffff', 2.5);
  private soft = new THREE.HemisphereLight('#ffffff', '#888888', 1);
  private shift: Shift | null = null;
  private house: ReturnType<typeof room> | null = null;
  private decor: Decor | null = null;
  /** One for each hand; how many there are never changes, or everything would have to be painted anew. */
  private lamps: THREE.SpotLight[] = [];
  private clerk: Person | null = null;
  /** At the door of the bar, and the one he is there for. */
  private kalle: Person | null = null;
  private klaus: Person | null = null;
  private fray: THREE.Group | null = null;
  private score: HTMLElement | null = null;
  /** Falls all the time, on the mountain. */
  private snow: ReturnType<typeof flakes> | null = null;
  /** Seconds since the last sneeze. */
  private relief = 9;
  private crew = new Map<number, Crew>();
  private guests = new Map<object, { p: Person; walk: number }>();
  private items = new Map<number, { key: string; g: THREE.Group }>();
  private plates = new Map<object, THREE.Group>();
  private seen = new Set<number>();
  private bubbles = new Map<object, Bubble>();
  private gauges = new Map<Station, { el: HTMLElement; bar: HTMLElement; key: string }>();
  private numbers: { el: HTMLElement; s: Station }[] = [];
  private crates: { el: HTMLElement; s: Station }[] = [];
  private chips = new Map<number, { el: HTMLElement; key: string }>();
  private dust: THREE.InstancedMesh;
  private bits: Bit[] = [];
  private marks: THREE.Mesh[] = [];
  private lumps: THREE.Group[] = [];
  private bull = bullModel();
  private floor: Block[] = [];
  private t = 0;
  private rest = 0;
  private slow = 0;
  private shake = 0;
  private lean = 0;
  private brake = 0;
  private far = 0;
  private sharp = min(devicePixelRatio, 1.75);
  private wide = { w: 0, h: 0 };
  private tmp = V(0, 0, 0);
  /** Where somebody who is learning has to go, in their colour. */
  points: { s: Station; color: number }[] = [];
  private arrows: HTMLElement[] = [];
  /** Everybody lines up and looks at the sofa. */
  lobby = false;

  constructor() {
    const { gl, scene, sun } = this;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.toneMapping = THREE.NeutralToneMapping;
    const pm = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.3;
    dispose(env, true);
    pm.dispose();
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#ffffff', 34, 70);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -11, near: 1, far: 50 });
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7 }), BITS);
    this.dust.frustumCulled = false;
    for (let i = 0; i < BITS; i++) this.dust.setColorAt(i, new THREE.Color('#fff'));
    this.bull.group.visible = false;
    scene.add(sun, sun.target, this.soft, this.dust, this.bull.group);
    this.el.append(gl.domElement, this.over);
  }

  load(t: Shift) {
    this.clear();
    this.shift = t;
    const st = styleOf(t);
    this.house = room(t);
    if (t.night) {
      this.decor = dress(t, t.night);
      this.scene.add(this.decor.group);
    }
    if (t.night === 'strom') for (let i = 0; i < 8; i++) {
      const l = new THREE.SpotLight('#fff0c4', 0, 7.5, 0.62, 0.55, 1.1);
      this.lamps.push(l);
      this.scene.add(l, l.target);
    }
    if (t.clerk) {
      this.clerk = person('amt', 11);
      this.scene.add(this.clerk.group);
    }
    if (t.bar) {
      this.kalle = person('kalle', 1);
      this.klaus = person('klaus', 0);
      this.scene.add(this.kalle.group, this.klaus.group, (this.fray = frayModel()));
    }
    this.scene.add(this.house.group);
    if (t.place.id === 'alm') {
      this.snow = flakes(t, 150, ['#ffffff'], 0.09, 0.09, true);
      this.scene.add(this.snow.m);
    }
    (this.scene.background as THREE.Color).set(st.sky);
    this.scene.fog!.color.set(st.fog);
    this.sun.color.set(st.sun);
    this.sun.intensity = st.power;
    this.soft.intensity = st.soft;
    this.soft.groundColor.set(st.shade);
    const { w, d } = t.ground;
    this.sun.position.set(w / 2 - 8, 17, d / 2 + 8);
    this.sun.target.position.set(w / 2, 0, d / 2);
    this.floor = [{ x: w / 2, z: d / 2, top: 0, hx: 40, hz: 40, h: 5, look: '', dx: 0, dz: 0 }];
    this.numbers = t.tables.map((s) => ({ s, el: h('i.no', null, s.no) }));
    // From the sofa a tomato looks like a salami: every crate says what is in it.
    this.crates = t.stations.filter((s) => s.kind === 'crate').map((s) => ({ s, el: h('div.crate', null, icon(s.food!), h('b', null, FOOD[s.food!].name)) }));
    this.over.append(...[...this.numbers, ...this.crates].map((n) => n.el));
  }
  private clear() {
    for (const c of this.crew.values()) this.dismiss(c);
    for (const g of [...[...this.guests.values()].map((x) => x.p.group), ...[...this.items.values()].map((x) => x.g), ...this.plates.values(), ...this.marks, ...this.lumps]) {
      this.scene.remove(g);
      dispose(g);
    }
    if (this.house) {
      this.scene.remove(this.house.group);
      dispose(this.house.group);
      for (const l of this.house.lights) l.dispose();
    }
    if (this.decor) {
      this.scene.remove(this.decor.group);
      dispose(this.decor.group);
    }
    if (this.snow) {
      this.scene.remove(this.snow.m);
      dispose(this.snow.m, true);
      this.snow = null;
    }
    if (this.clerk) {
      this.scene.remove(this.clerk.group);
      dispose(this.clerk.group);
    }
    if (this.fray) {
      this.scene.remove(this.fray);
      dispose(this.fray);
      this.fray = null;
      this.score?.remove();
      this.score = null;
    }
    for (const x of [this.kalle, this.klaus]) if (x) {
      this.scene.remove(x.group);
      dispose(x.group);
    }
    for (const l of this.lamps) {
      this.scene.remove(l, l.target);
      l.dispose();
    }
    this.lamps = [];
    this.decor = this.clerk = this.kalle = this.klaus = null;
    this.scene.environmentIntensity = 0.3;
    this.crew.clear();
    this.guests.clear();
    this.items.clear();
    this.plates.clear();
    this.bubbles.clear();
    this.gauges.clear();
    this.chips.clear();
    this.marks = [];
    this.lumps = [];
    this.bits = [];
    this.over.replaceChildren();
    this.arrows = [];
  }

  // ---- Small things that fly

  burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number, weight = 9) {
    for (let i = 0; i < n; i++) {
      if (this.bits.length >= BITS) this.bits.shift();
      const v = V(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      this.bits.push({ p: V(x, y, z), v, t: 0, long: 0.4 + Math.random() * 0.5, size: size * (0.6 + Math.random() * 0.8), weight, c: new THREE.Color(color) });
    }
  }
  private word(e: { x: number; z: number }, text: string, cls = '', y = 1.7) {
    const p = this.spot(V(e.x, y, e.z));
    const el = h(`div.says${cls}` as 'div', { style: { left: `${max(9, min(91, p.x * 100))}%`, top: `${max(20, min(92, p.y * 100))}%` } }, text);
    el.onanimationend = () => el.remove();
    const all = this.over.querySelectorAll('.says');
    if (all.length > 7) all[0]!.remove();
    this.over.append(el);
  }
  hear(e: Event) {
    const { x, z } = e;
    if (e.kind === 'chop') this.burst(x, TOP + 0.15, z, 3, '#d9f0a0', 1.4, 0.035);
    if (e.kind === 'cut' || e.kind === 'plate') this.burst(x, TOP + 0.2, z, 7, '#fff3c0', 1.8, 0.04);
    if (e.kind === 'washed') this.burst(x, TOP + 0.2, z, 10, '#d9f6ff', 1.8, 0.06);
    if (e.kind === 'splat') this.burst(x, 0.2, z, 16, '#f6e6c0', 2.6, 0.08);
    if (e.kind === 'smash') this.burst(x, 0.6, z, 18, '#ffffff', 3.4, 0.07);
    if (e.kind === 'burnt') this.burst(x, TOP + 0.3, z, 10, '#3a3634', 1.2, 0.13, -1);
    if (e.kind === 'fire') this.shake = 0.5;
    if (e.kind === 'bin') this.burst(x, TOP + 0.1, z, 6, '#8fce4a', 1.4, 0.05);
    if (e.kind === 'sauce') this.burst(x, TOP + 0.3, z, 8, this.shift?.menu.sauce === 'puder' ? '#ffffff' : this.shift?.bar ? '#ff3f8a' : '#e8200f', 1.6, 0.05);
    if (e.kind === 'cash' || e.kind === 'toomuch') {
      this.burst(x, 1.1, z, 14, '#ffc928', 3, 0.07);
      this.word(e, `+${Math.round((e.money ?? 0) / 10) / 10} €`.replace('.', ','), '.money', 1.9);
    }
    if (e.kind === 'serve' || e.kind === 'calm') this.burst(x, 1.4, z, 9, '#ff8cc0', 1.5, 0.07, -1.5);
    if (e.kind === 'dash') this.burst(x, 0.1, z, 5, '#fffaf0', 1.3, 0.08);
    if (e.kind === 'stick') this.word(e, 'Klebt!', '', 2.6);
    if (e.kind === 'mad') this.word(e, this.shift?.belt.length ? 'Das Band spinnt!' : 'Der Spieß dreht durch!', '.loud', 2.4);
    if (e.kind === 'burp') this.burst(x, 1, z, 12, '#b5e354', 1.4, 0.09, -1);
    if (e.kind === 'grab') this.burst(x, TOP + 0.2, z, 6, '#ffd23c', 1.6, 0.05);
    if (e.kind === 'warn' && !e.text) this.word({ x: x + 2.6, z }, 'Rosi kommt! Weg da!', '.loud', 1.6);
    if (e.kind === 'bull') this.shake = 0.7;
    if (e.kind === 'snow') {
      this.shake = 1;
      for (let i = 0; i < 5; i++) this.burst(x + i * 0.4, 0.8, z + (i % 3) - 1, 16, i % 2 ? '#ffffff' : '#d3e4f5', 3.4, 0.17, 6);
    }
    if (e.kind === 'dug') this.burst(x, 0.6, z, 26, '#ffffff', 2.8, 0.12);
    if (e.kind === 'stoke') this.burst(x, TOP, z + 0.6, 14, '#ff9a3c', 1.8, 0.06, -2);
    if (e.kind === 'feed') this.burst(x, TOP + 0.5, z + 0.5, 8, '#ff8cc0', 1.4, 0.07, -1.5);
    if (e.kind === 'snatch') this.burst(x, TOP + 0.2, z, 10, '#4aa85a', 1.6, 0.07);
    if (e.kind === 'sneeze') {
      this.shake = 0.8;
      this.relief = 0;
    }
    if (e.kind === 'dark') this.burst(x, 1.4, z, 22, '#ffe27a', 3.4, 0.05);
    if (e.kind === 'light') this.burst(x, 1.5, z, 16, '#fff6c0', 2.4, 0.07);
    if (e.kind === 'bouquet') for (const c of ['#f0628f', '#ffffff', '#ffb3cb']) this.burst(x, 1.3, z, 12, c, 3, 0.09, 4);
    if (e.kind === 'missed') this.burst(x, 0.3, z, 14, '#ffb3cb', 2, 0.08, 4);
    if (e.kind === 'oops') this.burst(x, 1, z, 10, '#ffe53a', 2, 0.07, 1);
    if (e.kind === 'cake') this.burst(x, 1.1, z, 16, '#ffd3e0', 2.2, 0.08);
    if (e.kind === 'hurra') for (const c of ['#ff5a47', '#ffc928', '#35b8e0', '#6cc04a', '#ff5fb0']) this.burst(x, 1.3, z, 14, c, 3.6, 0.1, 3);
    if (e.kind === 'flop') for (const c of ['#ffffff', '#ff9ab8', '#8a4a26']) this.burst(x, 0.4, z, 14, c, 2.8, 0.12);
    if (e.kind === 'tap') this.burst(x, TOP + 0.5, z, 9, '#ffe9b0', 1.3, 0.05);
    if (e.kind === 'pass') this.burst(x, 1.5, z, 8, '#8fd14a', 1.8, 0.07);
    if (e.kind === 'caught') this.burst(x, 1.4, z, 14, '#ffc928', 2.4, 0.07);
    if (e.kind === 'brawl' || e.kind === 'enough') this.shake = 0.6;
    if (e.kind === 'hit') this.burst(x, 1.1, z, 12, '#ffd23c', 3.4, 0.11, 2);
    if (e.kind === 'flies') this.burst(x, 0.7, z, 24, '#f4eee6', 3.2, 0.14, 1);
    if (e.kind === 'klirr') this.burst(x, 0.9, z, 22, '#d8f4ff', 3.2, 0.06);
    if (e.kind === 'truce') this.burst(x, 1.3, z, 18, '#ff5fb0', 2, 0.11, -1.5);
    if (e.kind === 'prost') this.burst(x, 1.5, z, 10, '#ffe9b0', 2, 0.06);
    if (e.kind === 'fooled') this.burst(x, 1.4, z, 16, '#ff5a47', 2.6, 0.08);
    if (e.kind === 'hug' || e.kind === 'thrown') this.burst(x, 1.4, z, 12, '#ff5fb0', 1.8, 0.09, -1.5);
    if (e.kind === 'goal') this.shake = 0.6;
    if (e.kind === 'stamp') this.burst(x, 1.2, z, 14, '#8fd14a', 2.4, 0.08);
    if (e.kind === 'fine') this.burst(x, 1.2, z, 14, '#ff5a47', 2.4, 0.08);
    if (e.text && e.kind !== 'rush' && e.kind !== 'last') this.word(e, e.text, e.kind === 'angry' ? '.angry' : ['warn', 'whistle', 'goal', 'throw', 'dark', 'exam', 'sneeze', 'snatch', 'cold', 'cake', 'hurra', 'flop', 'fooled', 'klaus', 'brawl', 'enough', 'flies'].includes(e.kind) ? '.loud' : '', 1.75);
  }

  // ---- Where something is in the picture, 0 to 1

  private spot(p: THREE.Vector3) {
    p.project(this.cam);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }
  private pin(el: HTMLElement, x: number, y: number, z: number, off = '-50%, -100%') {
    const p = this.spot(this.tmp.set(x, y, z));
    el.style.transform = `translate(${p.x * this.wide.w}px, ${p.y * this.wide.h}px) translate(${off})`;
  }

  private camera(dt: number) {
    const truck = this.shift!.place.id === 'truck';
    const { w, d } = this.shift!.ground;
    // The truck leans into the bend, and its engine is worth seeing.
    const b = this.shift!.bend;
    const k = !b || b.t < 3 ? 0 : min(1, (b.t - 3) * 2, (5.4 - b.t) * 3);
    this.lean += ((b?.dz ?? 0) * k - this.lean) * min(1, 5 * dt);
    this.brake += ((b?.dx ?? 0) * k - this.brake) * min(1, 6 * dt);
    const { aspect } = this.cam;
    const tan = Math.tan((this.cam.fov * PI) / 360);
    const pitch = 0.98;
    // The front is nearer and so wider. Above there is room for the orders.
    // What was put up in front of the house for tonight should be seen, too.
    const party = this.shift!.night && this.shift!.night !== 'strom' && !truck;
    const far = (party ? 1.05 : 1) * max((w / 2 + (truck ? 1.9 : 0.4)) / tan / aspect + d * 0.27, (d * 0.5 + 1.6) / tan / 1.05);
    this.shake = max(0, this.shake - dt * 1.3);
    const q = this.shake ** 2 * 0.3;
    const [cx, cz] = [w / 2 - (truck ? 0 : 0.5) + (Math.random() - 0.5) * q, d / 2 - (party ? 0.7 : 0.95) + (Math.random() - 0.5) * q];
    this.cam.position.set(cx, sin(pitch) * far, cz + cos(pitch) * far);
    this.cam.lookAt(cx, 0, cz);
    this.cam.rotateZ(-this.lean * 0.055);
    this.cam.rotateX(-abs(this.brake) * 0.018);
    const f = this.scene.fog as THREE.Fog;
    f.near = far + 8;
    f.far = far + 34;
  }

  // ---- One picture

  render(dt: number) {
    const s = this.shift;
    const [w, hh] = [this.el.clientWidth, this.el.clientHeight];
    if (!s || !w || !hh) return;
    if (w !== this.wide.w || hh !== this.wide.h) {
      this.wide = { w, h: hh };
      this.gl.setPixelRatio(this.sharp);
      this.gl.setSize(w, hh, false);
      this.cam.aspect = w / hh;
      this.cam.updateProjectionMatrix();
    }
    this.t += dt;
    this.camera(dt);
    this.cam.updateMatrixWorld();
    this.seen.clear();
    this.showHouse(s, dt);
    for (this.rest = min(0.1, this.rest + dt); this.rest >= DT; this.rest -= DT) for (const p of s.players) this.muscles(p, s);
    for (const p of s.players) this.showPlayer(p, dt);
    for (const [id, c] of this.crew) if (!s.players.some((p) => p.who.id === id)) {
      this.dismiss(c);
      this.crew.delete(id);
    }
    this.showGuests(s, dt);
    this.showMishaps(s, dt);
    this.showNight(s, dt);
    for (const [id, o] of this.items) if (!this.seen.has(id)) {
      this.scene.remove(o.g);
      dispose(o.g);
      this.items.delete(id);
      this.chips.get(id)?.el.remove();
      this.chips.delete(id);
    }
    this.fly(dt);
    this.gl.render(this.scene, this.cam);
    this.pace(dt);
  }

  private item(i: Item) {
    this.seen.add(i.id);
    const key = look(i);
    let o = this.items.get(i.id);
    if (o && o.key !== key) {
      this.scene.remove(o.g);
      dispose(o.g);
      o = undefined;
    }
    if (!o) {
      o = { key, g: itemModel(i) };
      this.items.set(i.id, o);
      this.scene.add(o.g);
    }
    return o.g;
  }

  private showHouse(s: Shift, dt: number) {
    const { t } = this;
    // The truck stands still; it is the world that drives.
    this.far += dt * 6.5 * (1 - 0.93 * this.brake);
    for (const { o, x } of this.house!.road) o.position.x = ((((x - this.far) % ROAD) + ROAD) % ROAD) - ROAD / 2 + s.ground.w / 2;
    for (const l of this.house!.live) {
      const st = l.s;
      if (l.flaps) {
        const near = s.players.find((p) => Math.hypot(p.x - st.x, p.z - st.z) < 0.9);
        l.flaps.forEach((f, i) => (f.rotation.y += ((near ? (i ? -1 : 1) * 1.2 * Math.sign(near.vx + near.vz || 1) : 0) - f.rotation.y) * min(1, 9 * dt)));
        continue;
      }
      // The paint on the belt moves as far as the plates do.
      if (l.run) l.run.position.set(st.x + st.to![0] * (s.along % 0.5 - 0.25), l.run.position.y, st.z + st.to![1] * (s.along % 0.5 - 0.25));
      if (l.wheel) l.wheel.rotation.z -= dt * (st.mad > 0 ? 30 : 3);
      if (l.wash) {
        const on = st.work > 0 ? 1 : 0;
        l.wash.position.y = on * abs(sin(t * 17)) * 0.03;
        l.wash.rotation.z = on * sin(t * 23) * 0.025;
      }
      if (l.spit) l.spit.rotation.y += dt * (st.mad > 0 ? 24 : 1.1);
      if (l.spit) l.spit.rotation.z = st.mad > 0 ? sin(t * 31) * 0.09 : 0;
      if (l.stack) {
        const n = st.kind === 'plates' ? s.clean : st.kind === 'table' ? st.dirty : s.dirty;
        l.stack.forEach((o, i) => (o.visible = i < n));
      }
      if (l.glow && st.kind === 'heat') l.glow.emissiveIntensity = ((st.item ? 1.5 : 0.35) + 0.2 * sin(t * 6 + st.x)) * (s.hearth ? 0.15 + 0.85 * s.warmth() : 1);
      if (l.glow && st === s.hearth) {
        l.glow.emissiveIntensity = 2.6 * s.ember + 0.25 * sin(t * 9) * s.ember;
        if (Math.random() < dt * 5 * s.ember) this.burst(st.x, st.kind === 'firebox' ? TOP + 1.8 : TOP - 0.1, st.z + (st.kind === 'firebox' ? -0.22 : 0.55), 1, st.kind === 'firebox' ? '#e8ecf0' : '#ffb35a', 0.5, 0.12, -2.5);
      }
      if (l.dragon) this.showDragon(l.dragon, s, st, dt);
      if (st.item) {
        const o = this.item(st.item);
        let y = lies(st);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(1);
        if (st.toss !== null) {
          const k = min(1, st.toss / 1.0);
          y += 9 * k * (1 - k);
          o.rotation.set(0, t * 13, 0);
          const wide = 1 + st.caught * 0.45 + k * 0.35;
          o.scale.set(wide, 1 / wide, wide);
        } else if (st.caught) o.scale.set(1.35, 0.6, 1.35);
        else if (st.kind === 'heat') y += abs(sin(t * 9 + st.x)) * 0.012;
        const [x, z] = this.rides(s, st);
        o.position.set(x, y, z);
        if (st.toss === null) this.chip(s, st.item, x, st.kind === 'heat' ? TOP - 0.1 : TOP + (st.work > 0 ? 0.85 : 0.5), st.kind === 'heat' ? z + 0.75 : z);
      }
      if (st.fire && Math.random() < dt * 34) {
        this.burst(st.x + (Math.random() - 0.5) * 0.6, TOP + 0.1, st.z + (Math.random() - 0.5) * 0.5, 1, Math.random() < 0.5 ? '#ff7a1f' : '#ffd23c', 1.1, 0.19, -6);
        if (Math.random() < 0.3) this.burst(st.x, TOP + 0.9, st.z, 1, '#4a4644', 0.8, 0.22, -3);
      }
      if (st.kind === 'heat' && st.item && !st.fire && Math.random() < dt * (state(st.item) === 'black' ? 12 : state(st.item) === 'done' ? 4 : 2)) this.burst(st.x, TOP + 0.35, st.z, 1, state(st.item) === 'black' ? '#3a3634' : '#ffffff', 0.5, 0.1, -2);
      this.gauge(s, st);
    }
    this.gauges.forEach((g, st) => {
      if (g.key === '') {
        g.el.remove();
        this.gauges.delete(st);
      }
    });
    while (this.arrows.length > this.points.length) this.arrows.pop()!.remove();
    this.points.forEach(({ s: st, color }, i) => {
      const el = (this.arrows[i] ??= this.over.appendChild(h('div.point', null, h('i'))));
      el.style.setProperty('--pawn', pawnHex(color));
      // Several at the same place stand side by side.
      const same = this.points.filter((o) => o.s === st);
      this.pin(el, st.x + (same.indexOf(this.points[i]!) - (same.length - 1) / 2) * 0.55, st.kind === 'spit' ? TOP + 1.2 : TOP + 0.7, st.z);
    });
    for (const { el, s: st } of this.numbers) this.pin(el, st.x, st.row ? 0 : TABLE, st.z + (st.row ? 1.45 : st.seats === 4 ? 0.8 : 0.55), '-50%, -30%');
    for (const { el, s: st } of this.crates) {
      this.pin(el, st.x, TOP, st.z + 0.25, '-50%, -50%');
      el.style.opacity = String(this.lit(s, st.x, st.z));
    }
  }
  /** Sated he smiles, hungry he sulks, and before he sneezes everybody can see it coming. */
  private showDragon(l: ReturnType<typeof dragonModel>, s: Shift, st: Station, dt: number) {
    const { t } = this;
    this.relief += dt;
    const itch = s.tickle === null ? 0 : min(1, s.tickle / SNEEZE.warn);
    const boom = max(0, 1 - this.relief / 0.7);
    const hungry = s.ember < EMBER.low;
    l.head.rotation.x = -itch * 0.55 + boom * 0.4 + (hungry ? 0.12 : 0) + sin(t * 1.6) * 0.03;
    l.head.rotation.z = itch * sin(t * 34) * 0.05 + (hungry ? sin(t * 2.4) * 0.12 : 0);
    l.head.scale.setScalar(1 + itch * 0.18);
    l.jaw.rotation.x = 0.06 + itch * 0.4 + boom * 0.6 + (hungry ? 0.16 * max(0, sin(t * 6)) : 0);
    l.eyes.scale.y = itch > 0.3 || boom > 0 || t % 4.1 < 0.12 ? 0.15 : 1;
    l.lids.rotation.x = hungry ? 0.9 : s.ember > 0.8 ? 0.45 : 0;
    l.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * (0.25 + 0.12 * sin(t * 1.6) + itch * 0.3 - boom * 0.6)));
    l.back.scale.setScalar(1 + 0.02 * sin(t * 1.6));
    if (boom > 0.25) for (let i = 0; i < 5; i++) {
      const far = 0.8 + Math.random() * 2.6;
      this.burst(st.x + (Math.random() - 0.5) * far * 0.7, 0.75 - far * 0.18, st.z + far, 1, ['#ff7a1f', '#ffd23c', '#ff4a1a'][i % 3]!, 1.6, 0.24, -3);
    }
  }
  /** On the belt: the first half of the way comes from the part before. */
  private rides(s: Shift, st: Station): [number, number] {
    if (!st.to) return [st.x, st.z];
    const k = s.along - 0.5;
    const [a, b] = k < 0 ? s.belt.at(s.belt.indexOf(st) - 1)!.to! : st.to;
    return [st.x + a * k, st.z + b * k];
  }
  /** What it is, and what comes next: under the knife or on the heat. Green is a plate that somebody has ordered. */
  private chip(s: Shift, i: Item, x: number, y: number, z: number) {
    const parts = shows(i);
    const then = next(i);
    const fits = i.k === 'teller' && i.on.length > 0 && plateFor(s, i.on) !== null;
    const key = `${parts}/${then}/${fits}`;
    let c = this.chips.get(i.id);
    if (!c) {
      c = { el: h('div.chip'), key: '' };
      this.over.append(c.el);
      this.chips.set(i.id, c);
    }
    if (c.key !== key) {
      c.key = key;
      c.el.className = `chip ${fits ? 'fits' : ''}`;
      c.el.hidden = !parts.length;
      c.el.replaceChildren(...parts.map((p) => icon(p)), ...(then ? [signIcon(then === 'cut' ? 'cut' : 'fire', 'then')] : []));
    }
    this.pin(c.el, x, y, z);
    c.el.style.opacity = String(this.lit(s, x, z));
  }
  /** In the dark one only reads what somebody stands near to. */
  private lit(s: Shift, x: number, z: number) {
    const dark = this.lobby ? 0 : this.decor?.dark ?? 0;
    return dark < 0.05 || s.players.some((p) => Math.hypot(p.x + cos(p.heading) - x, p.z + sin(p.heading) - z) < 2.1) ? 1 : 1 - 0.95 * dark;
  }
  /** A bar above whatever is being worked on or cooked. */
  private gauge(s: Shift, st: Station) {
    let [full, key] = [0, ''];
    if (st.mad > 0) [full, key] = [st.work, 'mad'];
    else if (st.fire) [full, key] = [st.work, 'burn'];
    else if (st.kind === 'heat' && st.item) {
      const e = HEAT[st.heat!];
      const x = state(st.item);
      if (x === 'black') key = 'black';
      else if (x === 'done') {
        const l = st.item.k === 'fleisch' ? LEVELS.findLast((q) => st.item!.heat >= q.from)! : null;
        [full, key] = [(st.item.heat - e.done) / (e.black - e.done), l ? l.id : 'done'];
      } else [full, key] = [st.item.heat / e.done, 'cook'];
    } else if (st.work > 0) [full, key] = [st.work, 'work'];
    if (st === s.hearth && !this.lobby) [full, key] = [s.ember, s.ember < EMBER.low ? 'cold' : 'glow'];
    let g = this.gauges.get(st);
    if (!key) {
      if (g) g.key = '';
      return;
    }
    if (!g) {
      const bar = h('i');
      g = { el: h('div.gauge'), bar, key: '-' };
      this.over.append(g.el);
      this.gauges.set(st, g);
    }
    if (g.key !== key) {
      g.key = key;
      g.el.className = `gauge ${key}`;
      const text = key === 'black' ? 'Kohle!' : key === 'burn' ? 'Feuer!' : key === 'mad' ? (st.kind === 'fuse' ? 'Sicherung!' : st.kind === 'door' ? 'Schaufeln!' : 'Festhalten!') : key === 'cold' ? (st.kind === 'dragon' ? 'Hunger!' : 'Holz!') : key === 'done' ? 'fertig' : LEVELS.find((l) => l.id === key)?.name;
      g.el.replaceChildren(h('span', null, g.bar), ...(text ? [h('b', null, text)] : []));
    }
    g.bar.style.width = `${Math.round(min(1, full) * 100)}%`;
    this.pin(g.el, st.x, st.kind === 'spit' ? TOP + 1.3 : st.kind === 'dragon' ? TOP + 1.2 : st.kind === 'firebox' ? TOP + 1 : st.kind === 'door' ? 1.5 : TOP + 0.55, st.z);
  }

  // ---- The crew

  private member(p: Player) {
    const s = this.shift!;
    const night = this.shift?.night ?? null;
    const key = `${night}/${p.who.char}/${p.who.color}/${p.roles[0]}/${p.who.name}`;
    let c = this.crew.get(p.who.id);
    if (c && c.key !== key) {
      this.dismiss(c);
      c = undefined;
    }
    if (!c) {
      const char = CHARS[p.who.char]!;
      const f = new Figure(char, p.who.color);
      f.wear(apron(p.who.char, night));
      const b = new Ragdoll(char);
      b.size = SIZE;
      const top = hat(p.roles[0]!, pawnHex(p.who.color), s.bar);
      // A lamp on the forehead.
      if (night === 'strom') {
        hoop(0.215, 0.025, P('#22282e'), 0, 0.02, 0, top).rotation.x = PI / 2;
        const m = new THREE.MeshStandardMaterial({ color: '#fff6c0', emissive: '#ffe9a0', emissiveIntensity: 2 });
        rod(0.07, 0.07, 0.09, m, 0.25, 0.04, 0, top, 14).rotation.z = PI / 2;
      }
      melt(top);
      const disc = put(new THREE.RingGeometry(0.3, 0.4, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: pawnHex(p.who.color) }), 0, 0.02, 0);
      disc.castShadow = false;
      const tag = h('div.name', { style: { '--pawn': pawnHex(p.who.color) } }, h('b', null, p.who.name));
      this.scene.add(f.group, top, disc);
      this.over.append(tag);
      this.crew.set(p.who.id, (c = { key, f, b, hat: top, disc, tag, blink: 0, lamp: null }));
    }
    return c;
  }
  private dismiss(c: Crew) {
    this.scene.remove(c.f.group, c.hat, c.disc);
    dispose(c.f.group, true);
    dispose(c.hat);
    dispose(c.disc, true);
    c.tag.remove();
  }
  private muscles(p: Player, s: Shift) {
    const { b } = this.member(p);
    const char = CHARS[p.who.char]!;
    const z = sizes(char);
    const speed = Math.hypot(p.vx, p.vz);
    b.walk += speed * DT * 3.6;
    const down = p.down > 0.25;
    const doer = { char, vx: p.vx * 1.4, vz: p.vz * 1.4, ground: this.floor[0], air: 0, state: down ? 'down' : 'free', item: null, chain: 0, glide: false, act: null, holding: null, who: p.who, body: b } as unknown as Doer;
    const a = aim(doer, this.t, s.over && s.stars() > 0);
    const arms = (x: number, y: number, side: number) => {
      Object.assign(a.pose, { handR: [x, y, side], handL: [x, y, -side], elbowR: [x * 0.45, (z.chest + y) / 2 - 0.08, side + 0.14], elbowL: [x * 0.45, (z.chest + y) / 2 - 0.08, -side - 0.14] });
    };
    if (!down && !s.over) {
      const beat = sin(this.t * 24 + p.who.id);
      if (p.item || s.carries(p)) arms(0.5, z.chest - 0.22, 0.2);
      if (p.busy === 'chop') {
        a.pose.handR = [0.5, z.chest - 0.1 + beat * 0.2, 0.1];
        a.pose.elbowR = [0.25, z.chest + beat * 0.1, 0.32];
        a.pose.handL = [0.48, z.chest - 0.28, -0.14];
      } else if (p.busy === 'wash') arms(0.52 + beat * 0.08, z.chest - 0.26, 0.16 + beat * 0.08);
      else if (p.busy === 'hold') arms(0.6, z.chest + 0.1 + beat * 0.12, 0.2);
      else if (p.busy === 'spray') arms(0.62 + beat * 0.05, z.chest, 0.1);
      else if (p.busy === 'toss') arms(0.3, z.crown + 0.3, 0.26);
      else if (p.punch < 0.3) arms(0.5 + 0.35 * sin((p.punch / 0.3) * PI), z.chest + 0.12, 0.14);
      else if (p.busy === 'talk') arms(0.4, z.chest + 0.15 + sin(this.t * 7) * 0.12, 0.34);
      else if (p.mode) {
        // Writes it down, or counts.
        a.pose.handL = [0.42, z.chest - 0.05, -0.08];
        a.pose.handR = [0.46 + beat * 0.02, z.chest + 0.04 + beat * 0.03, 0.06];
      }
      if (p.dash > 0) a.pitch += 0.35;
    }
    b.step(DT, { x: p.x, y: 0, z: p.z, heading: p.heading }, { aim: a, tone: down ? 0.12 : 1, hold: down ? 0 : 0.95, blocks: this.floor, grip: down ? 4 : 10 });
  }
  private showPlayer(p: Player, dt: number) {
    const c = this.member(p);
    c.f.update({ body: c.b, state: p.down > 0.25 ? 'ko' : 'free', heading: p.heading, who: p.who, act: null } as unknown as Parameters<Figure['update']>[0], DEEP, dt, this.t, this.rest / DT);
    const head = c.b.at('head');
    const { up } = c.b.frame();
    // It sits on the head, whichever way that points.
    const char = CHARS[p.who.char]!;
    const tall = sizes(char).radius * (ANIMALS[char.id]!.tall * 0.8) * SIZE;
    c.hat.position.set(head[0] + up[0] * tall, head[1] + up[1] * tall, head[2] + up[2] * tall);
    c.hat.quaternion.setFromUnitVectors(V(0, 1, 0), V(...up)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -p.heading));
    c.disc.position.set(p.x, 0.02, p.z);
    if (p.item) {
      const g = this.item(p.item);
      g.position.set(p.x + cos(p.heading) * 0.42, 0.66 * char.build.height + 0.03 * sin(this.t * 9) * min(1, Math.hypot(p.vx, p.vz)), p.z + sin(p.heading) * 0.42);
      g.rotation.set(0, -p.heading, 0);
      g.scale.setScalar(1);
      if (this.shift) this.chip(this.shift, p.item, p.x, 2.4, p.z);
    }
    if (p.busy === 'spray' && Math.random() < dt * 40) {
      this.burst(p.x + cos(p.heading) * 0.6, 0.9, p.z + sin(p.heading) * 0.6, 1, '#ffffff', 0.9, 0.14, -1);
    }
    this.pin(c.tag, p.x, 1.75, p.z);
  }

  // ---- Guests

  private showGuests(s: Shift, dt: number) {
    const { t } = this;
    const now = new Set<object>();
    const bubbles = new Set<object>();
    for (const g of s.groups) {
      g.guests.forEach((x, i) => {
        now.add(x);
        let v = this.guests.get(x);
        if (!v) {
          v = { p: person(g.kind, x.look + i * 13, i), walk: x.look };
          if (g.kind === 'kind') v.p.group.scale.setScalar(SMALL);
          this.guests.set(x, v);
          this.scene.add(v.p.group);
        }
        const { group, up, eyes, arms, feet } = v.p;
        const sits = !!g.table && !x.moving && (g.state === 'read' || g.state === 'order' || g.state === 'wait' || g.state === 'eat');
        if (x.moving) v.walk += dt * 11;
        const step = x.moving ? 1 : 0;
        const face = moodOf(g.mood);
        const fidget = face === 0 && g.state !== 'leave' ? sin(t * 21 + i) * 0.05 : 0;
        // Nobody stays seated after a goal.
        const joy = s.match && s.match.cheer > 0 && s.match.side === g.kind && g.state !== 'leave' ? abs(sin(t * 9 + x.look)) * 0.42 : 0;
        group.position.set(x.x + fidget, (sits ? (g.table!.row ? STOOL : CHAIR) - (g.kind === 'kind' ? 0.08 : 0.2) : 0) + joy, x.z);
        const turn = Math.atan2(sin(-x.heading - group.rotation.y), cos(-x.heading - group.rotation.y));
        group.rotation.y += turn * min(1, 10 * dt);
        up.position.y = abs(sin(v.walk)) * 0.06 * step + 0.01 * sin(t * 2.4 + x.look);
        up.rotation.x = sin(v.walk) * 0.08 * step;
        up.rotation.z = g.state === 'eat' && sits && !!x.got ? -0.16 + 0.16 * sin(t * 6 + x.look) : 0;
        eyes.scale.y = (t + x.look) % 3.3 < 0.1 ? 0.1 : 1;
        arms.forEach((a, k) => {
          const raise = (g.state === 'order' && k === 1) || g.log.angry || joy > 0;
          a.rotation.z = raise ? 2.7 + 0.25 * sin(t * 9) : sits ? 1.1 + (g.state === 'eat' ? 0.4 * sin(t * 6 + k + x.look) : 0) : sin(v.walk + k * PI) * 0.6 * step;
        });
        feet.forEach((f, k) => (f.rotation.z = sits ? 1.2 : sin(v.walk + k * PI) * 0.7 * step));
        // The more they have had, the less upright they are; and one can see it by the nose.
        const high = s.bar ? drunkOf(x) : 0;
        if (high) {
          group.position.x += sin(t * 2.1 + x.look) * (x.moving ? 0.09 : 0.02) * high;
          up.rotation.x += sin(t * 1.7 + x.look) * 0.085 * high;
          up.rotation.z += sin(t * 1.2 + x.look) * 0.05 * high;
          if (high > 1 && x.moving) group.rotation.y += sin(t * 3 + x.look) * 0.05 * high;
        }
        let nose = up.getObjectByName('nose');
        if (high > 1 && !nose) {
          nose = ball(0.085, P('#e0322a', 0.35), 0.25, 0.87, 0, up);
          nose.name = 'nose';
        }
        if (nose) nose.visible = high > 1;
        if (high > 2 && Math.random() < dt * 1.5) this.burst(x.x, 1.5, x.z, 1, '#fff3b0', 0.5, 0.09, -2);
        const row = s.brawl && s.brawl.men.includes(x) ? s.brawl : null;
        // Somewhere in there.
        group.visible = !(row && row.t >= 0 && Math.hypot(row.x - x.x, row.z - x.z) < 0.7);
        // Up, over and out.
        if (g.log.flew && g.state === 'leave' && g.t < 0.9) {
          group.position.y = 1.5 * sin((g.t / 0.9) * PI);
          up.rotation.z = -7 * g.t;
        }
        if (row && row.t < 0) arms.forEach((a, k) => (a.rotation.z = 1.7 + 0.5 * sin(t * 13 + k * PI)));
        if (g.kind === 'influencer' && g.state === 'eat' && sits && Math.random() < dt * 1.2) this.burst(x.x + cos(x.heading) * 0.5, 1.2, x.z, 5, '#ffffff', 0.6, 0.16, 0);
        // What was served stands in front of them.
        if (x.got && g.table && (g.state === 'wait' || g.state === 'eat')) {
          now.add(x.plate);
          let o = this.plates.get(x.plate);
          if (!o) {
            o = itemModel({ id: 0, k: 'teller', cut: false, heat: 0, on: x.plate, n: 1, ...(s.bar && { glass: true as const }) });
            o.scale.setScalar(s.bar ? 1 : 0.66);
            this.plates.set(x.plate, o);
            this.scene.add(o);
          }
          const c = seatsOf(g.table)[i]!;
          if (g.table.row) o.position.set(g.table.x + c.x, deskOf(g.table) + 0.01, g.table.z + 0.22);
          else o.position.set(g.table.x + Math.sign(c.x) * 0.24, TABLE + 0.01, g.table.z + c.z + 0.05);
        }
      });
      this.bubble(g, bubbles);
    }
    // Sent away, and offended.
    for (const x of s.outcast) {
      now.add(x);
      const v = this.guests.get(x);
      if (!v) continue;
      v.walk += dt * 11;
      v.p.group.position.set(x.x, 0, x.z);
      v.p.group.rotation.y = -x.heading;
      v.p.up.position.y = abs(sin(v.walk)) * 0.05;
      v.p.up.rotation.z = -0.2;
      v.p.arms.forEach((a, k) => (a.rotation.z = k ? 2.6 + 0.3 * sin(t * 14) : 0.2));
      v.p.feet.forEach((f, k) => (f.rotation.z = sin(v.walk + k * PI) * 0.7));
    }
    s.party?.kids.forEach((k, i) => {
      now.add(k);
      let v = this.guests.get(k);
      if (!v) {
        // The first one is Emil.
        v = { p: person('kind', k.look, i ? i : -1), walk: i };
        v.p.group.scale.setScalar(SMALL * 1.06);
        this.guests.set(k, v);
        this.scene.add(v.p.group);
      }
      const { group, up, arms, feet } = v.p;
      v.walk += dt * (k.moving ? 16 : 7);
      const fun = !k.moving && !!s.party!.end;
      group.position.set(k.x, fun && s.party!.end === 'heil' ? abs(sin(t * 7 + i)) * 0.22 : 0, k.z);
      const turn = Math.atan2(sin(-k.heading - group.rotation.y), cos(-k.heading - group.rotation.y));
      group.rotation.y += turn * min(1, 12 * dt);
      up.position.y = abs(sin(v.walk)) * (k.moving ? 0.1 : 0.03);
      // Leans into it when running, and into the icing if it lies on the floor.
      up.rotation.z = k.moving ? -0.22 : fun && s.party!.end === 'platt' ? -0.55 - 0.2 * sin(t * 8 + i) : 0;
      arms.forEach((a, n) => (a.rotation.z = k.moving || fun ? 2.5 + 0.5 * sin(v!.walk + n * PI) : 0.3));
      feet.forEach((f, n) => (f.rotation.z = k.moving ? sin(v!.walk + n * PI) * 1.1 : 0));
    });
    // The two of them only have eyes for each other.
    s.dance?.guests.forEach((x, i) => {
      now.add(x);
      let v = this.guests.get(x);
      if (!v) {
        v = { p: person('paar', x.look, i), walk: 0 };
        v.p.group.scale.setScalar(1.18);
        this.guests.set(x, v);
        this.scene.add(v.p.group);
      }
      v.walk += dt * (x.moving ? 11 : 6);
      v.p.group.position.set(x.x, abs(sin(v.walk)) * 0.07, x.z);
      v.p.group.rotation.y = -x.heading;
      v.p.up.rotation.x = sin(v.walk) * 0.1;
      v.p.up.rotation.z = 0;
      v.p.arms.forEach((a) => (a.rotation.z = x.moving ? 0 : 1.5));
      v.p.feet.forEach((f, k) => (f.rotation.z = sin(v.walk + k * PI) * 0.4));
      if (!x.moving && Math.random() < dt * 1.6) this.burst(x.x, 1.4, x.z, 1, '#f0628f', 0.7, 0.13, -2.5);
    });
    for (const st of s.tables) if (st.dirty && !s.mine(st)) this.sign(st, s.bar ? 'glas' : 'dirty', null, st.x, 1, st.z, bubbles);
    for (const [k, v] of this.guests) if (!now.has(k)) {
      this.scene.remove(v.p.group);
      dispose(v.p.group);
      this.guests.delete(k);
    }
    for (const [k, v] of this.plates) if (!now.has(k)) {
      this.scene.remove(v);
      dispose(v);
      this.plates.delete(k);
    }
    for (const [k, v] of this.bubbles) if (!bubbles.has(k)) {
      v.el.remove();
      this.bubbles.delete(k);
    }
  }
  private bubble(g: Group, live: Set<object>) {
    const what = this.shift?.brawl && this.shift.fights(g) ? 'faust' : this.shift?.bar && g.state === 'queue' && g.seen < g.guests.length ? 'pass' : ({ queue: 'queue', order: 'order', wait: 'wait', pay: 'pay', read: 'read' } as Partial<Record<Group['state'], Sign>>)[g.state];
    if (!what || this.lobby) return;
    const a = g.guests[0]!;
    const [x, z] = g.table && g.state !== 'pay' ? [g.table.x, g.table.z] : [a.x, a.z];
    this.sign(g, what, what === 'faust' ? 0 : g.mood, x, g.table && g.state !== 'pay' ? 1.35 : 1.5, z, live, g.state === 'queue' ? g.guests.length : 0);
  }
  private sign(k: object, what: Sign, mood: number | null, x: number, y: number, z: number, live: Set<object>, heads = 0) {
    live.add(k);
    let b = this.bubbles.get(k);
    if (!b) {
      b = { el: h('div.wish'), key: '' };
      this.over.append(b.el);
      this.bubbles.set(k, b);
    }
    const face = mood === null ? null : moodOf(mood);
    const key = `${what}${face}${heads}`;
    if (b.key !== key) {
      b.key = key;
      b.el.className = `wish ${what} ${face === 0 ? 'hot' : ''}`;
      b.el.replaceChildren(h('span', null, heads ? h('b', null, String(heads)) : null, signIcon(what), face === null ? null : moodFace(face)));
    }
    this.pin(b.el, x, y, z);
  }

  // ---- What goes wrong

  private showMishaps(s: Shift, dt: number) {
    const { t } = this;
    const spots: { x: number; z: number; r: number }[] = [];
    let n = 0;
    const lump = (kind: string) => {
      let g = this.lumps[n];
      if (!g || g.name !== kind) {
        if (g) {
          this.scene.remove(g);
          dispose(g);
        }
        g = new THREE.Group();
        g.name = kind;
        if (kind === 'dough') {
          ball(0.3, P('#f6e6c0', 0.9), 0, 0, 0, g, 1.25, 0.35, 1.1);
          for (const [x, z] of [[0.25, 0.1], [-0.2, 0.2], [0.05, -0.26]] as const) turned([[0, -0.4], [0.05, -0.36], [0.05, -0.1], [0.1, 0]], P('#f6e6c0', 0.9), g, 10).position.set(x, 0, z);
        } else if (kind === 'snow') {
          for (const [x, y, z, r] of [[0, 0.3, 0, 0.75], [0.6, 0.15, 0.45, 0.55], [0.55, 0.15, -0.5, 0.6], [1.15, 0.05, 0, 0.5], [-0.5, 0.2, 0.1, 0.6]] as const) ball(r, P(r > 0.7 ? '#ffffff' : '#e3eefa', 0.95), x, y, z, g, 1, 0.8, 1);
          // Somebody has tried it with skis.
          for (const s of [-1, 1]) box(0.09, 1.3, 0.03, P('#ff5a47', 0.4), 0.35 + s * 0.12, 1, 0.1, g, 0.01).rotation.z = s * 0.22;
        } else for (let i = 0; i < 4; i++) box(0.24, 0.05, 0.12, P(i % 2 ? '#a5622e' : '#c98245'), (i % 2) * 0.1, i * 0.04, (i % 3) * 0.06, g, 0.01);
        melt(g);
        this.lumps[n] = g;
        this.scene.add(g);
      }
      n++;
      g.visible = true;
      return g;
    };
    for (const c of s.ceiling) {
      const g = lump('dough');
      const fall = min(1, c.t / 0.35);
      g.position.set(c.x, 0.2 + 2.5 * fall, c.z);
      g.scale.set(1, 1 + 0.25 * sin(t * 3 + c.x) + (c.t < 1.6 ? 0.7 : 0), 1);
      spots.push({ x: c.x, z: c.z, r: c.t < 1.6 ? 0.85 * (0.85 + 0.15 * sin(t * 22)) : 0.35 });
    }
    for (const m of s.meat) {
      const g = lump('meat');
      g.position.set(m.x + (m.tx - m.x) * m.t, 1.2 * (1 - m.t) + 6 * m.t * (1 - m.t) + 0.1, m.z + (m.tz - m.z) * m.t);
      g.rotation.set(t * 11, t * 7, 0);
      g.scale.setScalar(1);
      spots.push({ x: m.tx, z: m.tz, r: 0.45 });
    }
    const door = s.door();
    if (s.rumble !== null) {
      this.shake = max(this.shake, 0.25 + 0.12 * s.rumble);
      spots.push({ x: door.x, z: door.z, r: SNOW.near * (0.94 + 0.06 * sin(t * 20)) });
    }
    if (door.mad > 0) {
      const g = lump('snow');
      const k = 1.35 * min(1, 0.45 + door.mad / SNOW.melt) * (1 - 0.6 * door.work);
      const right = door.x > s.ground.w / 2;
      g.position.set(door.x + (right ? -0.5 : 0.5), 0, door.z);
      g.rotation.y = right ? PI : 0;
      g.scale.setScalar(k);
    }
    if (s.tickle !== null) for (const c of SNEEZE.spots) spots.push({ x: s.hearth!.x, z: s.hearth!.z + c.z, r: c.r * (0.94 + 0.06 * sin(t * 24)) });
    if (s.match?.kick != null) for (const g of s.groups) if (g.kind === s.match.side && g.table && g.state !== 'pay' && g.state !== 'leave') spots.push({ x: g.table.x, z: g.table.z, r: KICK.near * (0.94 + 0.06 * sin(t * 20)) });
    if (s.klaus && !s.klaus.out && !this.lobby) spots.push({ x: s.klaus.x, z: s.klaus.z, r: KLAUS.hug * (1.05 + 0.1 * sin(t * 6)) });
    if (s.brawl && s.brawl.t >= 0 && !this.lobby) spots.push({ x: s.brawl.x, z: s.brawl.z, r: BRAWL.near * (1.15 + 0.1 * sin(t * 14)) });
    // Pink is where one wants to be.
    if (s.bouquet) spots.unshift({ x: s.bouquet.tx, z: s.bouquet.tz, r: THROW.near * (0.9 + 0.1 * sin(t * 12)) });
    // Whoever runs is not to be run into.
    if (s.party && !s.party.end) for (const k of s.party.kids) if (k.moving) spots.push({ x: k.x, z: k.z, r: PARTY.near * (0.9 + 0.1 * sin(t * 18)) });
    const goal = s.party?.cake ? s.party : null;
    if (goal) spots.unshift({ x: goal.x, z: goal.z, r: PARTY.goal * (0.9 + 0.1 * sin(t * 6)) });
    for (let i = n; i < this.lumps.length; i++) this.lumps[i]!.visible = false;
    while (this.marks.length < spots.length) {
      const m = put(new THREE.CircleGeometry(1, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#d3140c', transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.03, 0, this.scene);
      m.castShadow = false;
      this.marks.push(m);
    }
    this.marks.forEach((m, i) => {
      const p = spots[i];
      m.visible = !!p;
      if (!p) return;
      m.position.set(p.x, 0.03, p.z);
      m.scale.setScalar(p.r);
      const good = !i && (!!s.bouquet || !!goal);
      (m.material as THREE.MeshBasicMaterial).color.set(good ? '#ff3f8a' : '#d3140c');
      (m.material as THREE.MeshBasicMaterial).opacity = good ? 0.65 : 0.35;
    });
    const b = s.bull;
    const B = this.bull;
    B.group.visible = !!b;
    if (b) {
      const k = t * (b.run ? 17 : 5);
      B.group.position.set(b.x + (b.run ? 0 : -0.5 + 0.05 * sin(t * 30)), 0, b.z);
      const turn = b.dir > 0 ? 0 : PI;
      B.group.rotation.y += (turn - B.group.rotation.y) * min(1, 14 * dt);
      B.up.position.y = b.run ? abs(sin(k)) * 0.13 : 0;
      B.up.rotation.z = b.run ? sin(k) * 0.12 : -0.08;
      B.head.rotation.z = b.run ? -0.45 : 0.15 * sin(t * 8);
      B.legs.forEach((l, i) => (l.rotation.z = b.run ? sin(k + (i > 1 ? PI : 0)) * 0.9 : i === 0 ? max(0, sin(t * 9)) * 0.7 : 0));
      B.tail.rotation.x = sin(t * 10) * 0.6;
      if (Math.random() < dt * (b.run ? 40 : 14)) this.burst(b.x - b.dir * 0.6, 0.1, b.z, 1, '#e8cfa5', 1.6, 0.15, 1);
    }
    // The disco comes along with its light.
    if (s.place.id === 'doener' && !s.night) {
      const st = STYLES.doener;
      this.soft.color.set(s.rush && !s.over ? new THREE.Color().setHSL((t * 0.35) % 1, 0.75, 0.75) : new THREE.Color('#ffffff'));
      this.soft.intensity = s.rush && !s.over ? st.soft + 0.5 * max(0, sin(t * 7)) : st.soft;
    } else this.soft.color.set('#ffffff');
  }

  private showNight(s: Shift, dt: number) {
    const { t } = this;
    this.decor?.tick(s, t, dt);
    this.snow?.tick(t);
    if (s.night === 'strom') {
      // Not quite black, or nobody finds their own feet.
      const [st, on] = [styleOf(s), 1 - (this.lobby ? 0.8 : this.decor!.dark)];
      this.sun.intensity = 0.11 + (st.power * 0.85 - 0.11) * on;
      this.sun.color.set(st.sun).lerp(new THREE.Color('#6f8cff'), 1 - on);
      this.soft.intensity = 0.13 + (st.soft - 0.13) * on;
      this.scene.environmentIntensity = 0.03 + 0.27 * on;
      this.lamps.forEach((l, i) => {
        const p = s.players[i];
        l.intensity = p && p.down <= 0 ? 16 * (1 - on) : 0;
        if (!p) return;
        l.position.set(p.x - cos(p.heading) * 0.5, 2.5, p.z - sin(p.heading) * 0.5);
        l.target.position.set(p.x + cos(p.heading) * 1.7, 0.3, p.z + sin(p.heading) * 1.7);
      });
    }
    this.showDoor(s, dt);
    const c = s.clerk;
    if (c && this.clerk) {
      const { group, up, arms, feet, eyes } = this.clerk;
      const k = t * 8;
      group.visible = !this.lobby;
      group.position.set(c.x, 0, c.z);
      group.scale.setScalar(1.25);
      const turn = Math.atan2(sin(-c.heading - group.rotation.y), cos(-c.heading - group.rotation.y));
      group.rotation.y += turn * min(1, 8 * dt);
      up.position.y = c.moving ? abs(sin(k)) * 0.05 : 0;
      // Bends over whatever it is.
      up.rotation.z = c.moving ? 0 : -0.18 + 0.05 * sin(t * 2);
      eyes.scale.y = t % 4 < 0.1 ? 0.1 : 0.7;
      arms.forEach((a, i) => (a.rotation.z = 1.2 + (i ? 0.25 * sin(t * 15) : 0)));
      feet.forEach((f, i) => (f.rotation.z = c.moving ? sin(k + i * PI) * 0.6 : 0));
    }
  }

  private showDoor(s: Shift, dt: number) {
    const { t } = this;
    const b = s.brawl && s.brawl.t >= 0 && !this.lobby ? s.brawl : null;
    if (this.fray && (this.fray.visible = !!b) && b) {
      this.fray.position.set(b.x, 0, b.z);
      // Shrinks the more reason there is.
      this.fray.scale.setScalar(min(1, 0.4 + b.t * 2) * (1.05 - 0.45 * min(1, b.work)));
      this.fray.rotation.y = t * 3.4;
      this.fray.children.forEach((c, i) => c.scale.setScalar(1 + 0.22 * sin(t * 15 + i * 2.1)));
      if (Math.random() < dt * 9) this.burst(b.x, 0.8, b.z, 2, ['#f4eee6', '#ffd23c', '#ff8a5a'][Math.floor(Math.random() * 3)]!, 2.6, 0.1);
    }
    const stroll = (p: Person | null, o: { x: number; z: number; heading: number; moving: boolean } | null, size: number, k: number) => {
      if (!p) return false;
      p.group.visible = !!o;
      if (!o) return false;
      p.group.position.set(o.x, 0, o.z);
      p.group.scale.setScalar(size);
      p.group.rotation.y += Math.atan2(sin(-o.heading - p.group.rotation.y), cos(-o.heading - p.group.rotation.y)) * min(1, 8 * dt);
      p.up.position.y = o.moving ? abs(sin(t * k)) * 0.05 : 0.01 * sin(t * 2);
      p.eyes.scale.y = t % 3.7 < 0.1 ? 0.1 : 1;
      p.feet.forEach((f, i) => (f.rotation.z = o.moving ? sin(t * k + i * PI) * 0.6 : 0));
      return true;
    };
    // Kalle folds his arms, and only unfolds them for a good reason.
    if (b && !this.score) this.over.append((this.score = h('div.gauge.brawl', null, h('span', null, h('i')), h('b', null, 'Schlägerei!'))));
    if (!b && this.score) {
      this.score.remove();
      this.score = null;
    }
    if (b) {
      // Red for fists, green for words, whichever is further.
      const bar = this.score!.querySelector('i')!;
      bar.style.width = `${Math.round(min(1, max(b.work, b.fists)) * 100)}%`;
      bar.style.background = b.work >= b.fists ? '#5fc94a' : '#ff5a47';
      this.pin(this.score!, b.x, 2.1, b.z);
    }
    const near = b && s.bouncer && Math.hypot(s.bouncer.x - b.x, s.bouncer.z - b.z) < 1.8;
    if (stroll(this.kalle, s.bouncer, 1.45, 8)) this.kalle!.arms.forEach((a, i) => near ? (a.rotation.set(0, 0, 1.55 + 0.25 * sin(t * 5)), (a.position.x = 0.1 + 0.26 * max(0, sin(t * 11 + i * PI)))) : (a.rotation.set(0, (i ? 1 : -1) * 0.85, 1.4 + (i ? 0.12 : -0.08)), (a.position.x = 0.1)));
    const k = this.lobby ? null : s.klaus;
    if (!stroll(this.klaus, k, 1.2, 7)) return;
    // He sways, and sings into something that is not plugged in.
    this.klaus!.up.rotation.x = 0.16 * sin(t * 2.3);
    this.klaus!.up.rotation.z = 0.1 * sin(t * 1.7);
    this.klaus!.arms.forEach((a, i) => (a.rotation.z = i ? 1.5 + 0.2 * sin(t * 6) : k!.out ? 2.7 + 0.3 * sin(t * 11) : 1.9 + 0.7 * sin(t * 2.6)));
    if (!k!.out && Math.random() < dt * 1.5) this.burst(k!.x, 1.6, k!.z, 1, ['#35d8ff', '#ff4fa0', '#ffd23c'][Math.floor(t) % 3]!, 0.7, 0.11, -2.5);
  }

  private fly(dt: number) {
    const m = new THREE.Matrix4();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.long);
    this.bits.forEach((b, i) => {
      b.v.y -= b.weight * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.03) [b.p.y, b.v.y] = [0.03, -b.v.y * 0.3];
      const s = b.size * (1 - b.t / b.long);
      this.dust.setMatrixAt(i, m.makeScale(s, s, s).setPosition(b.p));
      this.dust.setColorAt(i, b.c);
    });
    this.dust.count = this.bits.length;
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
  }
  /** A slow device gets fewer pixels, then no shadows, rather than fewer pictures. */
  private pace(dt: number) {
    this.slow = this.slow * 0.98 + (dt > 0.026 ? 0.02 : 0);
    if (this.slow < 0.6) return;
    this.slow = 0;
    if (this.sharp > 0.7) {
      this.sharp = max(0.65, this.sharp * 0.8);
      this.wide = { w: 0, h: 0 };
    } else this.sun.castShadow = false;
  }
  destroy() {
    this.clear();
    dispose(this.scene, true);
    washBrushes();
    this.scene.environment?.dispose();
    this.sun.shadow.map?.dispose();
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
