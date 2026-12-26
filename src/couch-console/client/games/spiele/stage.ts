import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { Figure } from '../wrestle/figure.ts';
import { box, stripes } from '../wrestle/kit.ts';
import { buildBeach } from './beach.ts';
import { RADIUS, type Player, type Shout, type Volley } from './volley.ts';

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

export const TEAMS = [{ name: 'Rot', hex: '#ff5a47' }, { name: 'Blau', hex: '#4f97ff' }] as const;
const MANY = 240;
const DEEP = { arena: { deep: -50 } };
const TAN = Math.tan((30 * Math.PI) / 360);
interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  long: number;
  size: number;
  weight: number;
  c: THREE.Color;
}
const paint = (color: string, more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, ...more });

/** Draws the beach and whoever is on it. Reads the game, never changes it. */
export class Stage {
  el = h('div.arena');
  /** In the lobby and at the end the camera is nearer and there is no ball. */
  lobby = false;
  /** The picture moves to the right and leaves room for the list. */
  aside = false;
  private steps: THREE.Object3D[] = [];
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private overlay = h('div.over');
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 1, 300);
  private sun = new THREE.DirectionalLight('#fff0d0', 2.7);
  private game: Volley | null = null;
  private world: ReturnType<typeof buildBeach> | null = null;
  private figures: Figure[] = [];
  private tags: { el: HTMLElement; bar: HTMLElement; turn: HTMLElement }[] = [];
  private discs: THREE.Mesh[] = [];
  private ball = new THREE.Group();
  private skins: Record<'ball' | 'melon', THREE.Mesh>;
  private shadow: THREE.Mesh;
  private target = new THREE.Group();
  private closing: THREE.Mesh;
  private inner: THREE.Mesh;
  private gull = new THREE.Group();
  private wings: THREE.Mesh[] = [];
  private stink = new THREE.Group();
  private meter: HTMLElement;
  private bits: Bit[] = [];
  private dust: THREE.InstancedMesh;
  private rings: { m: THREE.Mesh; t: number; size: number }[] = [];
  private read = 0;
  private time = 0;
  private shake = 0;
  private look = { x: 0, z: 0, d: 24 };
  private fresh = true;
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
    scene.background = new THREE.Color('#8fd3f5');
    scene.fog = new THREE.Fog('#a9def5', 55, 130);
    sun.castShadow = true;
    sun.position.set(-11, 22, 13);
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#d9b77a', 1.05));

    const round = new THREE.SphereGeometry(RADIUS, 28, 20);
    const leather = new THREE.Mesh(round, new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.45 }));
    const seam = new THREE.MeshStandardMaterial({ color: '#ffb400', roughness: 0.45 });
    for (const r of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(RADIUS * 0.97, 0.042, 8, 36), seam);
      o.rotation.set(r[0], r[1], 0);
      leather.add(o);
    }
    const melon = new THREE.Mesh(round, new THREE.MeshStandardMaterial({ map: stripes('#2f8f45', '#7fd05c', 16), roughness: 0.35 }));
    melon.scale.set(1.15, 1.3, 1.15);
    this.skins = { ball: leather, melon };
    leather.castShadow = melon.castShadow = true;
    this.ball.add(leather, melon);
    // A dark spot right under the ball tells how high it is.
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 24).rotateX(-Math.PI / 2), paint('#3b2508', { opacity: 0.45 }));
    this.inner = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 40).rotateX(-Math.PI / 2), paint('#ffffff'));
    this.closing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), paint('#ffffff'));
    this.target.add(this.inner, this.closing);
    this.build();

    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), MANY);
    this.dust.frustumCulled = false;
    for (let i = 0; i < MANY; i++) this.dust.setColorAt(i, new THREE.Color('#ffffff'));
    scene.add(this.ball, this.shadow, this.target, this.gull, this.stink, this.dust);
    this.meter = h('div.power', { hidden: true }, h('i'), h('u'));
    this.el.append(renderer.domElement, this.overlay);
  }
  /** The gull and the cloud. */
  private build() {
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), white);
    body.scale.set(1.7, 0.85, 0.9);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), white);
    head.position.set(0.75, 0.3, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 10).rotateZ(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff9a2e' }));
    beak.position.set(1.12, 0.26, 0);
    const dark = new THREE.MeshStandardMaterial({ color: '#17131c' });
    for (const z of [-0.17, 0.17]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), dark);
      eye.position.set(0.94, 0.4, z);
      this.gull.add(eye);
    }
    for (const k of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8).scale(0.36, 0.06, 0.95).translate(0, 0, k * 0.95), white);
      w.position.set(0, 0.15, k * 0.2);
      this.wings.push(w);
      this.gull.add(w);
    }
    this.gull.add(body, head, beak);
    this.gull.visible = false;
    const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 });
    for (let k = 0; k < 8; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), fog);
      b.position.set(Math.cos(k * 2.4) * Math.sqrt(k / 8) * 1.8, 0.5 + (k % 3) * 0.45, Math.sin(k * 2.4) * Math.sqrt(k / 8) * 1.8);
      this.stink.add(b);
    }
    this.stink.visible = false;
  }

  /** `names`: a line below each name, for the lobby. */
  load(game: Volley, names = false) {
    this.clear();
    this.game = game;
    this.read = game.log.length;
    this.fresh = true;
    const key = `${game.long}`;
    if (this.world?.group.name !== key) {
      if (this.world) {
        this.scene.remove(this.world.group);
        dispose(this.world.group);
      }
      this.world = buildBeach(game.long, game.wide);
      this.world.group.name = key;
      this.scene.add(this.world.group);
      const r = game.long + 5;
      Object.assign(this.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 });
      this.sun.shadow.camera.updateProjectionMatrix();
    }
    // In a match the suit has the colour of the team, the name keeps the colour of the person.
    this.figures = game.players.map((p) => new Figure(p.char, names ? p.who.color : TEAMS[p.who.team].hex));
    this.scene.add(...this.figures.map((f) => f.group));
    this.discs = names ? [] : game.players.map((p) => {
      const d = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 32).rotateX(-Math.PI / 2), paint(pawnHex(p.who.color), { opacity: 0.9 }));
      this.scene.add(d);
      return d;
    });
    this.tags = game.players.map((p) => {
      const bar = h('i');
      const turn = h('em', { hidden: true }, '▼');
      const el = h('div.name', { style: { '--pawn': pawnHex(p.who.color) } }, turn, h('b', null, p.who.name), names ? h('small', null, p.char.name) : h('span.bar', null, bar));
      this.overlay.append(el);
      return { el, bar, turn };
    });
    this.overlay.append(this.meter);
    this.meter.hidden = true;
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

  private react(e: Shout) {
    const { x, y, z } = e;
    const sand = '#f0cd88';
    switch (e.kind) {
      case 'touch':
      case 'serve':
        this.burst(x, y, z, 4, '#fffdf6', 3, 0.08);
        break;
      case 'smash':
        this.burst(x, y, z, 12, '#ffd84a', 7, 0.12);
        this.shake = Math.max(this.shake, 0.3 + e.size * 0.12);
        break;
      case 'block':
        this.burst(x, y, z, 18, '#ffffff', 8, 0.12);
        this.shake = 0.6;
        this.world?.shake();
        break;
      case 'net':
        this.world?.shake();
        break;
      case 'sand':
        this.ring(x, 0, z, 2.4, '#fff0c4');
        this.burst(x, 0.2, z, 26, sand, 7, 0.15);
        this.shake = Math.max(this.shake, 0.4);
        break;
      case 'splat':
        this.burst(x, 0.4, z, 34, '#ff4b4b', 9, 0.2);
        this.burst(x, 0.4, z, 14, '#2f8f45', 7, 0.18);
        this.shake = 0.6;
        break;
      case 'dig':
      case 'leap':
      case 'dive':
      case 'topple':
        this.burst(x, 0.15, z, 14, sand, 5, 0.14);
        break;
      case 'land':
      case 'hop':
        this.burst(x, 0.05, z, 4, sand, 2, 0.1, 4);
        break;
      case 'trunk':
        this.burst(x, 2, z, 24, '#8fdcff', 8, 0.14);
        break;
      case 'full':
        this.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
        break;
      case 'final':
        for (let i = 0; i < 90; i++) this.burst((Math.random() - 0.5) * 16, 4 + Math.random() * 3, (Math.random() - 0.5) * 6, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
        break;
    }
    if (e.text) this.word(e);
  }
  private word(e: Shout) {
    const p = this.tmp.set(e.x, e.y + 0.8, e.z).project(this.cam);
    const el = h('div.word', { style: { left: `${Math.max(12, Math.min(88, (p.x + 1) * 50))}%`, top: `${Math.max(16, Math.min(84, (1 - p.y) * 50))}%`, '--size': String(e.size), '--tilt': `${(Math.random() - 0.5) * 12}deg` } }, e.text);
    el.onanimationend = () => el.remove();
    const words = this.overlay.querySelectorAll('.word');
    if (words.length > 5) words[0]!.remove();
    this.overlay.append(el);
  }

  private frame(g: Volley, dt: number) {
    const rows = g.players.length;
    // The whole court is always in the picture; it follows the ball only a little.
    const half = this.lobby ? Math.max(4.5, Math.min(4, Math.ceil(rows / (rows > 4 ? 2 : 1))) * 1.5 + 1.2) : g.long + 1.7;
    const want = {
      x: this.lobby ? 0 : g.ball.x * 0.1,
      z: this.lobby ? g.wide + 1.6 : -0.2,
      // The sides, and then the height: the front line must stay above the names below.
      d: (this.aside ? 1.55 : 1) * Math.max(half / (TAN * this.cam.aspect) + (this.lobby ? 1 : g.wide * 0.8), this.lobby ? 11 : g.wide * 4.2),
    };
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.4);
    for (const n of ['x', 'z', 'd'] as const) this.look[n] += (want[n] - this.look[n]) * k;
    const l = this.look;
    const swing = this.lobby ? Math.sin(this.time * 0.25) * 0.16 : -0.13;
    const pitch = this.lobby ? 0.2 : 0.43;
    const y = this.aside ? 1.7 : this.lobby ? 1.2 : 1.35;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const q = this.shake ** 2 * 0.5;
    this.cam.position.set(l.x + Math.sin(swing) * l.d * Math.cos(pitch) + (Math.random() - 0.5) * q, y + Math.sin(pitch) * l.d + (Math.random() - 0.5) * q, l.z + Math.cos(swing) * l.d * Math.cos(pitch));
    this.cam.lookAt(l.x, y, l.z);
    const { w, h } = this.size;
    if (this.aside) this.cam.setViewOffset(w, h, -w * 0.25, h * 0.02, w, h);
    else this.cam.clearViewOffset();
  }

  /** `part`: how far this picture is between the last two steps of the game. */
  render(dt: number, part = 1) {
    const { game: g, renderer } = this;
    const w = this.el.clientWidth;
    const hh = this.el.clientHeight;
    if (!w || !hh || !g) return;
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
    this.frame(g, dt);
    this.fresh = false;
    this.cam.updateMatrixWorld();
    this.world!.update(this.lobby ? null : g, dt, this.time);
    for (; this.read < g.log.length; this.read++) this.react(g.log[this.read]!);
    g.players.forEach((p, i) => {
      this.figures[i]!.update(p, DEEP, dt, this.time, part);
      this.tag(g, p, i);
    });
    this.flying(g, dt, part);
    this.serving(g);
    this.fly(dt);
    renderer.render(this.scene, this.cam);
  }

  private flying(g: Volley, dt: number, part: number) {
    const b = g.ball;
    const at = (i: 0 | 1 | 2) => {
      const now = [b.x, b.y, b.z][i]!;
      const was = b.was[i];
      return Math.abs(now - was) > 1.5 ? now : was + (now - was) * part;
    };
    const splat = b.look === 'melon' && (g.phase === 'point' || g.phase === 'over');
    this.ball.visible = !this.lobby && !splat;
    this.ball.position.set(at(0), at(1), at(2));
    this.ball.rotation.x += b.vz * dt * 0.9;
    this.ball.rotation.z -= b.vx * dt * 0.9;
    this.skins.ball.visible = b.look === 'ball';
    this.skins.melon.visible = b.look === 'melon';
    this.shadow.visible = this.ball.visible;
    this.shadow.position.set(at(0), 0.045, at(2));
    this.shadow.scale.setScalar(Math.max(0.5, 1.25 - at(1) * 0.1));
    if (g.phase === 'rally' && !this.lobby) {
      const fast = Math.hypot(b.vx, b.vy, b.vz);
      const col = b.trick?.kind === 'ram' ? '#ff5a47' : b.trick?.kind === 'stink' ? '#a8c94a' : g.hot ? '#ff8a2e' : '#ffffff';
      if (Math.random() < dt * (g.hot || b.trick ? 60 : fast * 2.5)) this.burst(at(0), at(1), at(2), 1, col, 0.6, g.hot || b.smashed ? 0.2 : 0.12, -1);
    }

    const r = this.lobby ? null : g.ring();
    const hidden = !!r?.hidden;
    this.target.visible = !!r && !hidden;
    if (r) {
      this.target.position.set(r.x, 0.06, r.z);
      const side = r.x < 0 ? 0 : 1;
      const now = r.t < 0.13;
      const c = now ? '#ffffff' : TEAMS[side].hex;
      (this.inner.material as THREE.MeshBasicMaterial).color.set(c);
      (this.closing.material as THREE.MeshBasicMaterial).color.set(c);
      // It closes at the moment to press.
      this.closing.scale.setScalar(0.66 + Math.min(1.6, Math.max(0, r.t - 0.03)) * 1.9);
      this.inner.scale.setScalar(now ? 1.25 : 1);
    }
    this.stink.visible = hidden;
    if (r) this.stink.position.set(r.x * 0.9, 0, r.z * 0.9);
    this.stink.rotation.y = this.time * 0.6;

    const u = g.gull;
    this.gull.visible = !this.lobby && !!u && (u.state === 'carry' || (u.state === 'gone' && this.gull.position.y < 16));
    if (u?.state === 'carry') {
      this.gull.position.set(b.x, b.y + 0.75, b.z);
      this.gull.rotation.y = -Math.atan2(u.to[1] - u.from[2], u.to[0] - u.from[0]);
    } else if (this.gull.visible) {
      this.gull.position.x += Math.cos(this.gull.rotation.y) * dt * 7;
      this.gull.position.y += dt * 5;
    } else this.gull.position.y = 0;
    this.wings.forEach((w, i) => (w.rotation.x = Math.sin(this.time * 16) * 0.65 * (i ? -1 : 1)));
    if (g.wind && !this.lobby && Math.random() < dt * 26) {
      this.burst((Math.random() - 0.5) * g.long * 2.4, 0.4 + Math.random() * 3, -Math.sign(g.wind) * (g.wide + 1.5), 1, '#fff6da', 0.3, 0.08, 0);
      this.bits.at(-1)!.v.set(0, 0, Math.sign(g.wind) * (11 + Math.random() * 5));
    }
  }

  private serving(g: Volley) {
    const on = !this.lobby && g.phase === 'serve';
    this.meter.hidden = !on || g.power === null;
    if (this.meter.hidden) return;
    const p = g.server;
    const at = this.tmp.set(p.x, 0, p.z + 0.4).project(this.cam);
    this.meter.style.transform = `translate(-50%, .6em) translate(${((at.x + 1) / 2) * this.size.w}px, ${((1 - at.y) / 2) * this.size.h}px)`;
    (this.meter.firstElementChild as HTMLElement).style.width = `${g.bar * 100}%`;
  }

  private tag(g: Volley, p: Player, i: number) {
    const { el, bar, turn } = this.tags[i]!;
    const at = this.figures[i]!.top(this.tmp).project(this.cam);
    el.style.transform = `translate(-50%, -100%) translate(${((at.x + 1) / 2) * this.size.w}px, ${((1 - at.y) / 2) * this.size.h}px)`;
    const disc = this.discs[i];
    if (disc) disc.position.set(p.x, 0.035, p.z);
    if (this.lobby) return;
    bar.style.setProperty('width', `${Math.round(p.charge * 100)}%`);
    el.classList.toggle('full', p.charge >= 1 || !!p.armed);
    turn.hidden = !(p === g.turn || (g.phase === 'serve' && p === g.server));
  }

  private fly(dt: number) {
    const o = new THREE.Matrix4();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.long);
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
    this.rings = this.rings.filter((r) => {
      r.t += dt * 2.2;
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
