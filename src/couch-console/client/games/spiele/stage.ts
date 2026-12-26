import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { Figure } from '../wrestle/figure.ts';
import { box } from '../wrestle/kit.ts';
import type { Athlete, Game, Shout } from './play.ts';
import { flat, paint, TAN, TEAMS, type Make, type Show, type Tools } from './show.ts';
import { beach } from './volley.show.ts';

export function dispose(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    m.geometry?.dispose();
    for (const y of [m.material].flat()) {
      if (!y) continue;
      (y as THREE.MeshStandardMaterial).map?.dispose();
      y.dispose();
    }
    (x as THREE.SkinnedMesh).skeleton?.dispose();
  });
}

const MANY = 240;
/** Where people stand in line, before the court. */
export const LINE = 4.4;
const DEEP = { arena: { deep: -50 } };
interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  long: number;
  size: number;
  weight: number;
  c: THREE.Color;
}

/** Draws a place and whoever is there. Reads the game, never changes it. */
export class Stage {
  el = h('div.arena');
  /** Nobody plays: the camera is nearer and moves a little. */
  private lobby = false;
  /** The picture moves to the right and leaves room for the list. */
  aside = false;
  private steps: THREE.Object3D[] = [];
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private overlay = h('div.over');
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 1, 300);
  private sun = new THREE.DirectionalLight('#fff0d0', 2.7);
  private soft = new THREE.HemisphereLight('#ffffff', '#d9b77a', 1);
  private game: Game | null = null;
  private show: Show | null = null;
  private players: readonly Athlete[] = [];
  private figures: Figure[] = [];
  private tags: { el: HTMLElement; bars: HTMLElement[]; turn: HTMLElement }[] = [];
  private discs: THREE.Mesh[] = [];
  private meter = h('div.power', { hidden: true }, h('i'), h('u'));
  private labels: { el: HTMLElement; at: THREE.Vector3 }[] = [];
  private bits: Bit[] = [];
  private dust: THREE.InstancedMesh;
  private rings: { m: THREE.Mesh; t: number; size: number }[] = [];
  private read = 0;
  private time = 0;
  private shake = 0;
  private look = { x: 0, y: 1, z: 0, d: 24, pitch: 0.4, swing: 0 };
  private fresh = true;
  private cut = 0;
  private size = { w: 0, h: 0 };
  private slow = 0;
  private quality = Math.min(devicePixelRatio, 2);
  private tmp = new THREE.Vector3();

  constructor() {
    const { scene, renderer, sun } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(this.quality);
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pm.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.32;
    dispose(room);
    pm.dispose();
    scene.background = new THREE.Color();
    scene.fog = new THREE.Fog('#ffffff');
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target, this.soft);

    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), MANY);
    this.dust.frustumCulled = false;
    for (let i = 0; i < MANY; i++) this.dust.setColorAt(i, new THREE.Color('#ffffff'));
    scene.add(this.dust);
    this.el.append(renderer.domElement, this.overlay);
  }

  /** A match in its place. */
  play<G extends Game>(game: G, make: Make<G>) {
    this.set(game.players, (t) => make(game, t), false, game);
  }
  /** Only people, for the lobby and the ceremony. */
  lineup(players: readonly Athlete[]) {
    this.set(players, (t) => beach(null, t), true);
  }
  private set(players: readonly Athlete[], make: (t: Tools) => Show, names: boolean, game: Game | null = null) {
    this.clear();
    this.game = game;
    this.read = game?.log.length ?? 0;
    this.players = players;
    this.lobby = names;
    this.aside = false;
    this.fresh = true;
    if (this.show) {
      this.scene.remove(this.show.group);
      dispose(this.show.group);
    }
    this.show = make(this.tools);
    this.scene.add(this.show.group);
    const l = this.show.light;
    (this.scene.background as THREE.Color).set(l.sky);
    Object.assign(this.scene.fog!, { color: new THREE.Color(l.fog[0]), near: l.fog[1], far: l.fog[2] });
    this.sun.color.set(l.sun);
    this.sun.position.set(...l.from);
    this.soft.groundColor.set(l.ground);
    Object.assign(this.sun.shadow.camera, { left: -l.reach, right: l.reach, top: l.reach, bottom: -l.reach, near: 1, far: 70 });
    this.sun.shadow.camera.updateProjectionMatrix();
    // In a match the suit has the colour of the team, the name keeps the colour of the person.
    this.figures = players.map((p) => new Figure(p.char, names ? p.who.color : (this.show!.suit?.(p) ?? TEAMS[p.who.team].hex)));
    this.scene.add(...this.figures.map((f) => f.group));
    this.discs = names ? [] : players.map((p) => {
      const d = new THREE.Mesh(flat(new THREE.RingGeometry(0.42, 0.6, 32)), paint(pawnHex(p.who.color), { opacity: 0.9 }));
      this.scene.add(d);
      return d;
    });
    this.tags = players.map((p) => {
      const bars = names ? [] : this.game!.tag(p).bars.map(() => h('i'));
      const turn = h('em', { hidden: true }, '▼');
      const el = h('div.name', { style: { '--pawn': pawnHex(p.who.color) } }, turn, h('b', null, p.who.name), names ? h('small', null, p.char.name) : h('span.bars', null, bars.map((b) => h('span.bar', null, b))));
      this.overlay.append(el);
      return { el, bars, turn };
    });
    this.overlay.append(this.meter);
    this.meter.hidden = true;
  }
  private tools: Tools = {
    burst: (...a) => this.burst(...a),
    bit: (x, y, z, v, color, size) => {
      this.burst(x, y, z, 1, color, 0, size, 0);
      this.bits.at(-1)!.v.set(...v);
    },
    ring: (...a) => this.ring(...a),
    shake: (hard) => (this.shake = Math.max(this.shake, hard)),
    meter: (p, full) => {
      this.meter.hidden = !p;
      if (!p) return;
      this.pin(this.meter, this.tmp.set(p.x, 0, p.z + 0.4), '-50%, .6em');
      (this.meter.firstElementChild as HTMLElement).style.width = `${full * 100}%`;
    },
    label: (cls, x, y, z) => {
      const el = h(`div.label.${cls}`);
      this.labels.push({ el, at: new THREE.Vector3(x, y, z) });
      this.overlay.append(el);
      return el;
    },
  };
  /** Puts something written where a point is in the picture. */
  private pin(el: HTMLElement, at: THREE.Vector3, off: string) {
    at.project(this.cam);
    el.style.transform = `translate(${off}) translate(${((at.x + 1) / 2) * this.size.w}px, ${((1 - at.y) / 2) * this.size.h}px)`;
  }

  /** Boxes to stand on. They go with the next `load`. */
  podium(places: { x: number; y: number; z: number }[]) {
    for (const [i, p] of places.entries()) {
      const o = new THREE.Mesh(box(2.1, p.y, 1.9, 0.12), new THREE.MeshStandardMaterial({ color: ['#ffc928', '#e4e9ee', '#e0935a'][i]!, roughness: 0.45 }));
      o.position.set(p.x, p.y / 2, p.z);
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
      this.steps.push(o);
    }
  }

  private clear() {
    for (const o of [...this.steps, ...this.figures.map((f) => f.group), ...this.discs, ...this.rings.map((r) => r.m)]) {
      this.scene.remove(o);
      dispose(o);
    }
    this.steps = [];
    this.figures = [];
    this.discs = [];
    this.rings = [];
    this.bits = [];
    this.labels = [];
    this.overlay.replaceChildren();
  }

  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number, weight = 14) {
    for (let i = 0; i < n; i++) {
      if (this.bits.length >= MANY) this.bits.shift();
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      this.bits.push({ p: new THREE.Vector3(x, y, z), v, t: 0, long: 0.4 + Math.random() * 0.5, size: size * (0.6 + Math.random() * 0.8), weight, c: new THREE.Color(color) });
    }
  }
  private ring(x: number, y: number, z: number, size: number, color: string) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 40).rotateX(Math.PI / 2), paint(color));
    m.position.set(x, y + 0.1, z);
    this.scene.add(m);
    this.rings.push({ m, t: 0, size });
  }

  private word(e: Shout) {
    const p = this.tmp.set(e.x, e.y + 0.8, e.z).project(this.cam);
    const el = h('div.word', { style: { left: `${Math.max(12, Math.min(88, (p.x + 1) * 50))}%`, top: `${Math.max(16, Math.min(84, (1 - p.y) * 50))}%`, '--size': String(e.size), '--tilt': `${(Math.random() - 0.5) * 12}deg` } }, e.text);
    el.onanimationend = () => el.remove();
    const words = this.overlay.querySelectorAll('.word');
    if (words.length > 5) words[0]!.remove();
    this.overlay.append(el);
  }

  private frame(dt: number) {
    const n = this.players.length;
    const { aspect } = this.cam;
    const half = Math.max(4.5, Math.min(4, Math.ceil(n / (n > 4 ? 2 : 1))) * 1.5 + 1.2);
    const want = this.lobby
      ? { x: 0, y: this.aside ? 1.7 : 1.2, z: LINE + 1.6, d: (this.aside ? 1.55 : 1) * Math.max(half / (TAN * aspect) + 1, 11), pitch: 0.2, swing: Math.sin(this.time * 0.25) * 0.16 }
      : this.show!.view(aspect);
    const jump = !this.lobby && (this.show!.cut ?? 0) !== this.cut;
    this.cut = this.show!.cut ?? 0;
    const k = this.fresh || jump ? 1 : 1 - Math.exp(-dt * 2.4);
    const l = this.look;
    for (const n of ['x', 'y', 'z', 'd', 'pitch', 'swing'] as const) l[n] += (want[n] - l[n]) * k;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const q = this.shake ** 2 * 0.5;
    this.cam.position.set(l.x + Math.sin(l.swing) * l.d * Math.cos(l.pitch) + (Math.random() - 0.5) * q, l.y + Math.sin(l.pitch) * l.d + (Math.random() - 0.5) * q, l.z + Math.cos(l.swing) * l.d * Math.cos(l.pitch));
    this.cam.lookAt(l.x, l.y, l.z);
    const { w, h } = this.size;
    if (this.aside) this.cam.setViewOffset(w, h, -w * 0.25, h * 0.02, w, h);
    else this.cam.clearViewOffset();
  }

  /** `part`: how far this picture is between the last two steps of the game. */
  render(dt: number, part = 1) {
    const { game: g, renderer, show } = this;
    const w = this.el.clientWidth;
    const hh = this.el.clientHeight;
    if (!w || !hh || !show) return;
    if (w !== this.size.w || hh !== this.size.h) {
      this.size = { w, h: hh };
      renderer.setSize(w, hh, false);
      this.cam.aspect = w / hh;
      this.cam.updateProjectionMatrix();
    }
    // A slow machine gets fewer pixels, then no shadows, rather than a jerky game.
    this.slow = dt > 0.03 ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow > 2.5) {
      this.slow = 0;
      if (this.quality > 0.7) renderer.setPixelRatio((this.quality = Math.max(0.65, this.quality * 0.75)));
      else this.sun.castShadow = false;
    }
    this.time += dt;
    this.frame(dt);
    this.fresh = false;
    this.cam.updateMatrixWorld();
    show.update(dt, this.time, part);
    this.sun.intensity = show.light.power;
    this.soft.intensity = show.light.soft;
    if (g) for (; this.read < g.log.length; this.read++) {
      const e = g.log[this.read]!;
      show.react(e);
      if (e.text) this.word(e);
    }
    this.players.forEach((p, i) => {
      const f = this.figures[i]!;
      const gone = !!show.hidden?.(p);
      f.group.visible = !gone;
      this.tags[i]!.el.hidden = gone || !p.who.name;
      if (this.discs[i]) this.discs[i]!.visible = !gone && !!p.who.name && (show.disc?.(p) ?? true);
      if (gone) return;
      // Stars fly around the head of whoever is dizzy.
      f.update(show.dizzy?.(p) ? { body: p.body, heading: p.heading, who: p.who, act: null, state: 'ko' } : p, DEEP, dt, this.time, part);
      this.tag(p, i);
    });
    for (const { el, at } of this.labels) this.pin(el, this.tmp.copy(at), '-50%, -50%');
    this.fly(dt);
    renderer.render(this.scene, this.cam);
  }

  private tag(p: Athlete, i: number) {
    const { el, bars, turn } = this.tags[i]!;
    this.pin(el, this.figures[i]!.top(this.tmp), '-50%, -100%');
    this.discs[i]?.position.set(p.x, (this.show?.floor?.(p) ?? 0) + 0.035, p.z);
    if (!this.game) return;
    const t = this.game.tag(p);
    t.bars.forEach((n, k) => (bars[k]!.style.width = `${Math.round(n * 100)}%`));
    el.classList.toggle('full', t.full);
    turn.hidden = !t.turn;
  }

  private fly(dt: number) {
    const flow = (this.show?.flow ?? 0) * dt;
    const o = new THREE.Matrix4();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.long);
    this.bits.forEach((b, i) => {
      b.v.y -= b.weight * dt;
      b.p.addScaledVector(b.v, dt);
      b.p.z += flow;
      const s = b.size * (1 - b.t / b.long);
      this.dust.setMatrixAt(i, o.makeScale(s, s, s).setPosition(b.p));
      this.dust.setColorAt(i, b.c);
    });
    this.dust.count = this.bits.length;
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
    this.rings = this.rings.filter((r) => {
      r.t += dt * 2.2;
      r.m.position.z += flow;
      r.m.scale.setScalar(Math.max(0.01, r.size * Math.sqrt(r.t)));
      (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r.t);
      if (r.t < 1) return true;
      this.scene.remove(r.m);
      dispose(r.m);
      return false;
    });
  }

  /** One picture from a given place. */
  close(from: [number, number, number], at: [number, number, number]) {
    this.cam.position.set(...from);
    this.cam.lookAt(...at);
    this.renderer.render(this.scene, this.cam);
  }

  destroy() {
    this.clear();
    dispose(this.scene);
    this.scene.environment?.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.el.remove();
  }
}
