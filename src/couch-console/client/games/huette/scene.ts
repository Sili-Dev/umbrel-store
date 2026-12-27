import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { ball, box, hoop, melt, put, rod, turned } from '../kutter/parts.ts';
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
import { bullModel, person, type Person } from './people.ts';
import { next, shows } from './recipes.ts';
import { CHAIR, lies, ROAD, room, STYLES, TABLE, TOP } from './rooms.ts';
import { DT, seatsOf, state, type Event, type Group, type Item, type Player, type Role, type Shift, type Station } from './sim.ts';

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

/** One hat for each job, so that one sees from the sofa who does what. Stands on 0. */
function hat(role: Role, color: string) {
  const g = new THREE.Group();
  const [white, own] = [P('#fffaf0', 0.8), P(color, 0.6)];
  if (role === 'cook') {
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
  return melt(g);
}
/** A bow and two strings: everybody wears an apron. */
function apron(char: number) {
  const s = sizes(CHARS[char]!);
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.85, side: THREE.DoubleSide });
  // Around the front of the belly; it looks to +x.
  const r = 0.3 * s.g + 0.05;
  put(new THREE.CylinderGeometry(r * 0.92, r * 1.18, s.chest - s.hip + 0.12, 18, 1, true, PI / 2 - 0.95, 1.9), cloth, 0, (s.hip + s.chest) / 2 - 0.12, 0, g);
  return g;
}

interface Crew { key: string; f: Figure; b: Ragdoll; hat: THREE.Group; disc: THREE.Mesh; tag: HTMLElement; blink: number }
interface Bubble { el: HTMLElement; key: string }
interface Bit { p: THREE.Vector3; v: THREE.Vector3; t: number; long: number; size: number; weight: number; c: THREE.Color }

/** The picture. It only looks at the shift and never changes it. */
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
    const st = STYLES[t.place.id];
    this.house = room(t);
    this.scene.add(this.house.group);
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
    if (e.kind === 'sauce') this.burst(x, TOP + 0.3, z, 8, '#e8200f', 1.6, 0.05);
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
    if (e.text && e.kind !== 'rush' && e.kind !== 'last') this.word(e, e.text, e.kind === 'angry' ? '.angry' : e.kind === 'warn' ? '.loud' : '', 1.75);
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
    const far = max((w / 2 + (truck ? 1.9 : 0.4)) / tan / aspect + d * 0.27, (d * 0.5 + 1.6) / tan / 1.05);
    this.shake = max(0, this.shake - dt * 1.3);
    const q = this.shake ** 2 * 0.3;
    const [cx, cz] = [w / 2 - (truck ? 0 : 0.5) + (Math.random() - 0.5) * q, d / 2 - 0.95 + (Math.random() - 0.5) * q];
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
      if (l.glow && st.kind === 'heat') l.glow.emissiveIntensity = (st.item ? 1.5 : 0.35) + 0.2 * sin(t * 6 + st.x);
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
      this.gauge(st);
    }
    this.gauges.forEach((g, st) => {
      if (g.key === '') {
        g.el.remove();
        this.gauges.delete(st);
      }
    });
    for (const { el, s: st } of this.numbers) this.pin(el, st.x, TABLE, st.z + (st.seats === 4 ? 0.8 : 0.55), '-50%, -30%');
    for (const { el, s: st } of this.crates) this.pin(el, st.x, TOP, st.z + 0.25, '-50%, -50%');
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
  }
  /** A bar above whatever is being worked on or cooked. */
  private gauge(st: Station) {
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
      const text = key === 'black' ? 'Kohle!' : key === 'burn' ? 'Feuer!' : key === 'mad' ? 'Festhalten!' : key === 'done' ? 'fertig' : LEVELS.find((l) => l.id === key)?.name;
      g.el.replaceChildren(h('span', null, g.bar), ...(text ? [h('b', null, text)] : []));
    }
    g.bar.style.width = `${Math.round(min(1, full) * 100)}%`;
    this.pin(g.el, st.x, st.kind === 'spit' ? TOP + 1.3 : TOP + 0.55, st.z);
  }

  // ---- The crew

  private member(p: Player) {
    const key = `${p.who.char}/${p.who.color}/${p.roles[0]}/${p.who.name}`;
    let c = this.crew.get(p.who.id);
    if (c && c.key !== key) {
      this.dismiss(c);
      c = undefined;
    }
    if (!c) {
      const char = CHARS[p.who.char]!;
      const f = new Figure(char, p.who.color);
      f.wear(apron(p.who.char));
      const b = new Ragdoll(char);
      b.size = SIZE;
      const top = hat(p.roles[0]!, pawnHex(p.who.color));
      const disc = put(new THREE.RingGeometry(0.3, 0.4, 30).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: pawnHex(p.who.color) }), 0, 0.02, 0);
      disc.castShadow = false;
      const tag = h('div.name', { style: { '--pawn': pawnHex(p.who.color) } }, h('b', null, p.who.name));
      this.scene.add(f.group, top, disc);
      this.over.append(tag);
      this.crew.set(p.who.id, (c = { key, f, b, hat: top, disc, tag, blink: 0 }));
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
      if (p.item) arms(0.5, z.chest - 0.22, 0.2);
      if (p.busy === 'chop') {
        a.pose.handR = [0.5, z.chest - 0.1 + beat * 0.2, 0.1];
        a.pose.elbowR = [0.25, z.chest + beat * 0.1, 0.32];
        a.pose.handL = [0.48, z.chest - 0.28, -0.14];
      } else if (p.busy === 'wash') arms(0.52 + beat * 0.08, z.chest - 0.26, 0.16 + beat * 0.08);
      else if (p.busy === 'hold') arms(0.6, z.chest + 0.1 + beat * 0.12, 0.2);
      else if (p.busy === 'spray') arms(0.62 + beat * 0.05, z.chest, 0.1);
      else if (p.busy === 'toss') arms(0.3, z.crown + 0.3, 0.26);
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
          v = { p: person(g.kind, x.look + i * 13), walk: x.look };
          this.guests.set(x, v);
          this.scene.add(v.p.group);
        }
        const { group, up, eyes, arms, feet } = v.p;
        const sits = !!g.table && !x.moving && (g.state === 'read' || g.state === 'order' || g.state === 'wait' || g.state === 'eat');
        if (x.moving) v.walk += dt * 11;
        const step = x.moving ? 1 : 0;
        const face = moodOf(g.mood);
        const fidget = face === 0 && g.state !== 'leave' ? sin(t * 21 + i) * 0.05 : 0;
        group.position.set(x.x + fidget, sits ? CHAIR - 0.2 : 0, x.z);
        const turn = Math.atan2(sin(-x.heading - group.rotation.y), cos(-x.heading - group.rotation.y));
        group.rotation.y += turn * min(1, 10 * dt);
        up.position.y = abs(sin(v.walk)) * 0.06 * step + 0.01 * sin(t * 2.4 + x.look);
        up.rotation.x = sin(v.walk) * 0.08 * step;
        up.rotation.z = g.state === 'eat' && sits && !!x.got ? -0.16 + 0.16 * sin(t * 6 + x.look) : 0;
        eyes.scale.y = (t + x.look) % 3.3 < 0.1 ? 0.1 : 1;
        arms.forEach((a, k) => {
          const raise = (g.state === 'order' && k === 1) || g.log.angry;
          a.rotation.z = raise ? 2.7 + 0.25 * sin(t * 9) : sits ? 1.1 + (g.state === 'eat' ? 0.4 * sin(t * 6 + k + x.look) : 0) : sin(v.walk + k * PI) * 0.6 * step;
        });
        feet.forEach((f, k) => (f.rotation.z = sits ? 1.2 : sin(v.walk + k * PI) * 0.7 * step));
        if (g.kind === 'influencer' && g.state === 'eat' && sits && Math.random() < dt * 1.2) this.burst(x.x + cos(x.heading) * 0.5, 1.2, x.z, 5, '#ffffff', 0.6, 0.16, 0);
        // What was served stands in front of them.
        if (x.got && g.table && (g.state === 'wait' || g.state === 'eat')) {
          now.add(x.plate);
          let o = this.plates.get(x.plate);
          if (!o) {
            o = itemModel({ id: 0, k: 'teller', cut: false, heat: 0, on: x.plate, n: 1 });
            o.scale.setScalar(0.66);
            this.plates.set(x.plate, o);
            this.scene.add(o);
          }
          const c = seatsOf(g.table)[i]!;
          o.position.set(g.table.x + Math.sign(c.x) * 0.24, TABLE + 0.01, g.table.z + c.z + 0.05);
        }
      });
      this.bubble(g, bubbles);
    }
    for (const st of s.tables) if (st.dirty && !s.mine(st)) this.sign(st, 'dirty', null, st.x, 1, st.z, bubbles);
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
    const what = ({ queue: 'queue', order: 'order', wait: 'wait', pay: 'pay', read: 'read' } as Partial<Record<Group['state'], Sign>>)[g.state];
    if (!what || this.lobby) return;
    const a = g.guests[0]!;
    const [x, z] = g.table && g.state !== 'pay' ? [g.table.x, g.table.z] : [a.x, a.z];
    this.sign(g, what, g.mood, x, g.table && g.state !== 'pay' ? 1.35 : 1.5, z, live, g.state === 'queue' ? g.guests.length : 0);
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
    if (s.place.id === 'doener') {
      const st = STYLES.doener;
      this.soft.color.set(s.rush && !s.over ? new THREE.Color().setHSL((t * 0.35) % 1, 0.75, 0.75) : new THREE.Color('#ffffff'));
      this.soft.intensity = s.rush && !s.over ? st.soft + 0.5 * max(0, sin(t * 7)) : st.soft;
    } else this.soft.color.set('#ffffff');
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
