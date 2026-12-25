import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { h, pawnHex } from '../../lib/dom.ts';
import { Figure } from './figure.ts';
import type { Fight, Item, Shout } from './sim.ts';
import { parachute, thing } from './things.ts';
import { buildWorld, type World } from './world.ts';

function dispose(o: THREE.Object3D) {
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

const MANY = 260;
interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  t: number;
  long: number;
  size: number;
  weight: number;
  c: THREE.Color;
}

/** Draws a fight. Reads it, never changes it. */
export class Scene {
  el = h('div.arena');
  private renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  private overlay = h('div.over');
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(34, 1, 1, 400);
  private sun = new THREE.DirectionalLight('#ffffff', 2.6);
  private air = new THREE.HemisphereLight('#ffffff', '#888888', 1.1);
  private fight!: Fight;
  private world: World | null = null;
  private figures: Figure[] = [];
  private tags: { el: HTMLElement; bar: HTMLElement; item: HTMLElement }[] = [];
  private items = new Map<Item, { g: THREE.Group; chute: THREE.Group | null }>();
  private held: ({ kind: string; g: THREE.Group } | null)[] = [];
  private clouds: THREE.Group;
  private bits: Bit[] = [];
  private dust: THREE.InstancedMesh;
  private rings: { m: THREE.Mesh; t: number; size: number; inward: boolean }[] = [];
  private read = 0;
  private time = 0;
  private shake = 0;
  private look = { x: 0, y: 0, z: 0, d: 30 };
  private fresh = true;
  private size = { w: 0, h: 0 };
  private slow = 0;
  private quality = Math.min(devicePixelRatio, 1.5);
  private tmp = new THREE.Vector3();
  /** In the lobby the camera goes around a little, and there are no bars. */
  lobby = false;

  constructor() {
    const { scene, renderer, sun } = this;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(this.quality);
    const pm = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pm.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.35;
    dispose(room);
    pm.dispose();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.camera.near = 1;
    scene.add(sun, sun.target, this.air);
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), MANY);
    this.dust.frustumCulled = false;
    for (let i = 0; i < MANY; i++) this.dust.setColorAt(i, new THREE.Color('#ffffff'));
    this.clouds = new THREE.Group();
    scene.add(this.dust, this.clouds);
    this.el.append(renderer.domElement, this.overlay);
  }

  load(fight: Fight) {
    this.clear();
    this.fight = fight;
    this.read = fight.log.length;
    this.fresh = true;
    this.world = buildWorld(fight);
    this.scene.add(this.world.group);
    const { look } = this.world;
    this.sun.color.set(look.sun);
    const g = fight.grow;
    this.sun.position.set(...look.from).multiplyScalar(1.5 * g);
    const reach = (fight.arena.size + 4) * g;
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 60 * g });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.air.groundColor.set(look.ground);
    this.scene.fog = new THREE.Fog(look.sky[1], 60 * g, 190 * g);
    this.figures = fight.fighters.map((f) => new Figure(f.char, f.who.color));
    this.scene.add(...this.figures.map((f) => f.group));
    this.held = fight.fighters.map(() => null);
    this.tags = fight.fighters.map((f) => {
      const bar = h('i');
      const item = h('span.uses');
      const el = h('div.name', { style: { '--pawn': pawnHex(f.who.color) } }, h('b', null, f.who.name), this.lobby ? h('small', null, f.char.name) : h('span.bar', null, bar), item);
      this.overlay.append(el);
      return { el, bar, item };
    });
  }

  private clear() {
    if (this.world) {
      this.scene.remove(this.world.group);
      dispose(this.world.group);
    }
    for (const f of this.figures) {
      this.scene.remove(f.group);
      dispose(f.group);
    }
    for (const { g } of this.items.values()) {
      this.scene.remove(g);
      dispose(g);
    }
    for (const r of this.rings) {
      this.scene.remove(r.m);
      dispose(r.m);
    }
    this.items.clear();
    this.rings = [];
    this.bits = [];
    this.overlay.replaceChildren();
  }

  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number, weight = 14) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      this.bit(x, y, z, v, 0.4 + Math.random() * 0.5, size * (0.6 + Math.random() * 0.8), color, weight);
    }
  }
  private bit(x: number, y: number, z: number, v: THREE.Vector3, long: number, size: number, color: string, weight: number) {
    if (this.bits.length >= MANY) this.bits.shift();
    this.bits.push({ p: new THREE.Vector3(x, y, z), v, t: 0, long, size, weight, c: new THREE.Color(color) });
  }
  private ring(x: number, y: number, z: number, size: number, color: string, inward = false) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true }));
    m.position.set(x, y + 0.1, z);
    this.scene.add(m);
    this.rings.push({ m, t: 0, size, inward });
  }

  private react(e: Shout) {
    const { x, y, z } = e;
    const splash = this.world!.look.splash;
    switch (e.kind) {
      case 'bang':
        this.burst(x, y, z, 5 + Math.round(e.size * 5), '#ffe08a', 5 + e.size * 2, 0.09);
        this.shake = Math.max(this.shake, e.size * 0.12);
        {
          let near = Infinity;
          let who = -1;
          this.fight.fighters.forEach((f, i) => {
            const d = Math.hypot(f.x - x, f.z - z);
            if (d < near) [near, who] = [d, i];
          });
          this.figures[who]?.hit();
        }
        break;
      case 'boom':
        this.ring(x, y, z, 2.6, '#fffdf6');
        this.burst(x, y + 0.1, z, 12, '#fffdf6', 5, 0.14);
        this.shake = Math.max(this.shake, 0.35);
        break;
      case 'quake':
        this.ring(x, y, z, 4.6, '#ffc928');
        this.ring(x, y, z, 3, '#fffdf6');
        this.burst(x, y + 0.1, z, 26, '#c9a878', 8, 0.16);
        this.shake = 0.7;
        break;
      case 'bump':
        this.ring(x, y, z, 2, '#ffe14a');
        this.burst(x, y, z, 10, '#ffe14a', 7, 0.1);
        this.shake = Math.max(this.shake, 0.25);
        break;
      case 'press':
        this.ring(x, y, z, 4, '#fffdf6');
        this.burst(x, y + 0.2, z, 20, '#fffdf6', 8, 0.14);
        this.shake = 0.55;
        break;
      case 'blast':
        this.burst(x, y, z, 26, '#ff8a2e', 10, 0.3, 4);
        this.burst(x, y, z, 22, '#ffd84a', 13, 0.2, 6);
        this.burst(x, y, z, 16, '#55505e', 6, 0.34, -2);
        this.ring(x, y, z, 4, '#ffd84a');
        this.shake = 1;
        break;
      case 'puff':
        this.burst(x, y, z, 18, '#fffdf6', 4, 0.22, -1);
        break;
      case 'dig':
        this.ring(x, y, z, 2, splash);
        this.burst(x, y + 0.1, z, 18, splash, 6, 0.14);
        this.shake = Math.max(this.shake, 0.3);
        break;
      case 'break':
        this.burst(x, y, z, 16, '#d5dbe2', 7, 0.12);
        break;
      case 'yum':
      case 'take':
        this.burst(x, y, z, 10, '#8fe04a', 4, 0.09, 3);
        break;
      case 'land':
      case 'hop':
        this.burst(x, y + 0.05, z, 4, '#fffdf6', 2, 0.1, 2);
        break;
      case 'out':
        this.burst(x, y + 0.3, z, 34, splash, 12, 0.24, 18);
        this.ring(x, y, z, 3, splash);
        this.shake = Math.max(this.shake, 0.3);
        break;
    }
    if (e.text) this.word(e);
  }

  private word(e: Shout) {
    const p = this.tmp.set(e.x, Math.max(e.y, -1.5) + 0.8, e.z).project(this.cam);
    const el = h('div.word', { style: { left: `${Math.max(12, Math.min(88, (p.x + 1) * 50))}%`, top: `${Math.max(14, Math.min(84, (1 - p.y) * 50))}%`, '--size': String(e.size), '--tilt': `${(Math.random() - 0.5) * 14}deg` } }, e.text);
    el.onanimationend = () => el.remove();
    // Not more than the eye can follow.
    const words = this.overlay.querySelectorAll('.word');
    if (words.length > 6) words[0]!.remove();
    this.overlay.append(el);
  }

  private frame(dt: number) {
    const f = this.fight;
    const seen = f.fighters.filter((p) => p.state !== 'out' && p.y > f.arena.deep);
    const s = f.arena.size * f.grow;
    const r = this.lobby ? s * 0.72 : s * 0.95;
    let [x0, x1, y0, y1, z0, z1] = [-r, r, 0, 1, -r * 0.5, r * 0.5];
    if (!this.lobby && seen.length && f.countdown < 1.6) {
      x0 = Math.min(...seen.map((p) => p.x)) - 1.9;
      x1 = Math.max(...seen.map((p) => p.x)) + 1.9;
      z0 = Math.min(...seen.map((p) => p.z)) - 1.4;
      z1 = Math.max(...seen.map((p) => p.z)) + 1.4;
      y0 = Math.max(-2, Math.min(...seen.map((p) => p.y)));
      y1 = Math.max(...seen.map((p) => p.y));
    }
    const tan = Math.tan((this.cam.fov * Math.PI) / 360);
    const half = Math.max((x1 - x0) / 2, 3.5);
    const deep = Math.max((z1 - z0) / 2, 2.4);
    const want = {
      x: (x0 + x1) / 2,
      // In the lobby there are texts below.
      y: this.lobby ? 0.4 : (y0 + Math.min(y1, y0 + 4)) / 2 + 0.8,
      z: (z0 + z1) / 2,
      // The far corner and the upper edge both must fit.
      d: Math.max(half / (tan * this.cam.aspect) + deep * 0.5, (deep * 0.52 + 2 + Math.min(4, y1 - y0) * 0.5) / tan),
    };
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * 2.6);
    for (const n of ['x', 'y', 'z', 'd'] as const) this.look[n] += (want[n] - this.look[n]) * k;
    const l = this.look;
    const swing = this.lobby ? Math.sin(this.time * 0.25) * 0.22 : 0;
    const pitch = this.lobby ? 0.3 : this.world!.look.pitch;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const q = this.shake ** 2 * 0.6;
    this.cam.position.set(l.x + Math.sin(swing) * l.d * Math.cos(pitch) + (Math.random() - 0.5) * q, l.y + Math.sin(pitch) * l.d + (Math.random() - 0.5) * q, l.z + Math.cos(swing) * l.d * Math.cos(pitch));
    this.cam.lookAt(l.x, l.y, l.z);
    // A ship rolls: the picture tilts with the way everything slides.
    this.cam.rotateZ((f.blocks[0]?.look === 'deck' ? f.blocks[0].slide![0] : 0) * 0.045);
    this.sun.target.position.set(0, 0, 0);
  }

  /** `part`: how far this picture is between the last two steps of the fight. */
  render(dt: number, part = 1) {
    const { fight: f, renderer } = this;
    const w = this.el.clientWidth;
    const hh = this.el.clientHeight;
    if (!w || !hh || !this.world) return;
    if (w !== this.size.w || hh !== this.size.h) {
      this.size = { w, h: hh };
      renderer.setSize(w, hh, false);
      this.cam.aspect = w / hh;
      this.cam.updateProjectionMatrix();
    }
    // A slow machine gets fewer pixels, then no shadows, rather than a jerky fight.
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
    this.world.update(f, dt, this.time);
    for (; this.read < f.log.length; this.read++) this.react(f.log[this.read]!);

    f.fighters.forEach((p, i) => {
      const fig = this.figures[i]!;
      fig.update(p, f, dt, this.time, part);
      const kind = p.state === 'out' ? undefined : p.item?.kind;
      const now = this.held[i];
      if (now?.kind !== kind) {
        if (now) {
          fig.hand.remove(now.g);
          dispose(now.g);
        }
        const g = kind ? thing(kind) : null;
        if (g) {
          if (kind === 'chair' || kind === 'chicken') g.rotation.z = 0.9;
          fig.hand.add(g);
        }
        this.held[i] = g ? { kind: kind!, g } : null;
      }
      const g = this.held[i]?.g;
      if (g && (kind === 'chair' || kind === 'chicken')) {
        const a = p.act?.move === 'swing' || p.act?.move === 'smash' ? p.act.t : null;
        g.rotation.z = a === null ? 0.9 : a < 0.1 ? 1.6 : -0.1;
      }
      this.trail(i);
      this.tag(i);
    });
    this.things(dt);
    this.fly(dt);
    renderer.render(this.scene, this.cam);
  }

  /** What a special leaves behind while it lasts. */
  private trail(i: number) {
    const p = this.fight.fighters[i]!;
    const a = p.act;
    if (!a || p.state !== 'free') return;
    if (a.move === 'dusche' && a.t > 0.2) {
      const m = this.figures[i]!.mouth(this.tmp);
      const at = new THREE.Vector3(m.x, m.y, m.z);
      for (let k = 0; k < 3; k++) {
        const w = p.heading + (Math.random() - 0.5) * 0.2;
        const v = 13 + Math.random() * 5;
        this.bit(at.x, at.y, at.z, new THREE.Vector3(Math.cos(w) * v, 2.2 + Math.random(), Math.sin(w) * v), 0.55, 0.15, ['#8fdcff', '#d6f4ff', '#5fc0f5'][k]!, 9);
      }
    }
    if ((a.move === 'sturm' || a.move === 'rutschen') && p.ground) this.burst(p.x - Math.cos(p.heading) * 0.6, p.y + 0.1, p.z - Math.sin(p.heading) * 0.6, 1, a.move === 'sturm' ? '#d8c9a0' : '#e8f8ff', 2, 0.18, -1);
    if (this.fight.under(p)) this.burst(p.x, p.y + 0.05, p.z, 2, this.world!.look.splash, 3, 0.12);
  }

  private tag(i: number) {
    const p = this.fight.fighters[i]!;
    const { el, bar, item } = this.tags[i]!;
    el.hidden = p.state === 'out' || p.y < this.fight.arena.deep;
    if (el.hidden) return;
    const at = this.figures[i]!.top(this.tmp).project(this.cam);
    el.style.transform = `translate(-50%, -100%) translate(${((at.x + 1) / 2) * this.size.w}px, ${((1 - at.y) / 2) * this.size.h}px)`;
    if (this.lobby) return;
    bar.style.setProperty('width', `${Math.round(p.daze)}%`);
    el.classList.toggle('hot', p.daze > 70);
    const uses = p.item && p.item.uses > 1 ? '•'.repeat(p.item.uses) : '';
    if (item.textContent !== uses) item.textContent = uses;
  }

  private things(dt: number) {
    const f = this.fight;
    for (const [i, m] of this.items) {
      if (f.items.includes(i)) continue;
      this.scene.remove(m.g);
      dispose(m.g);
      this.items.delete(i);
    }
    for (const i of f.items) {
      let m = this.items.get(i);
      if (!m) {
        const g = new THREE.Group();
        const body = thing(i.kind);
        body.scale.setScalar(i.kind === 'chair' || i.kind === 'chicken' ? 1 : 1.35);
        if (i.kind === 'chair' || i.kind === 'chicken') body.position.x = -0.7;
        g.add(body);
        const chute = i.chute ? parachute() : null;
        if (chute) g.add(chute);
        this.scene.add(g);
        m = { g, chute };
        this.items.set(i, m);
      }
      m.g.position.set(i.x, i.y + (i.ground && !(i.kind === 'banana' && i.from) && i.fuse === null ? 0.12 + Math.sin(this.time * 4) * 0.08 : 0), i.z);
      if (m.chute) m.chute.visible = i.chute;
      if (i.chute) m.g.rotation.z = Math.sin(this.time * 2 + i.x) * 0.15;
      else if (i.ground) {
        m.g.rotation.z = 0;
        if (i.fuse === null && !(i.kind === 'banana' && i.from)) m.g.rotation.y += dt * 1.6;
      } else m.g.rotation.z -= dt * 14;
      if (i.fuse !== null) m.g.scale.setScalar(1 + Math.max(0, Math.sin(this.time * (i.fuse < 0.6 ? 45 : 20))) * 0.18);
    }
    // Stink
    while (this.clouds.children.length < f.clouds.length) {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.42, depthWrite: false, roughness: 1 });
      for (let k = 0; k < 9; k++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), mat);
        const a = k * 2.4;
        b.position.set(Math.cos(a) * Math.sqrt(k / 9) * 2, 0.5 + (k % 3) * 0.45, Math.sin(a) * Math.sqrt(k / 9) * 2);
        b.scale.setScalar(0.9 + (k % 4) * 0.18);
        g.add(b);
      }
      this.clouds.add(g);
    }
    this.clouds.children.forEach((g, i) => {
      const c = f.clouds[i];
      g.visible = !!c;
      if (!c) return;
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = this.time * 0.5;
      g.scale.setScalar(Math.min(1, (4.5 - c.t) * 5) * Math.min(1, c.t * 2));
    });
  }

  private fly(dt: number) {
    const o = new THREE.Matrix4();
    this.bits = this.bits.filter((b) => (b.t += dt) < b.long);
    this.bits.forEach((b, i) => {
      b.v.y -= b.weight * dt;
      b.p.addScaledVector(b.v, dt);
      const s = b.size * (1 - b.t / b.long);
      o.makeScale(s, s, s).setPosition(b.p);
      this.dust.setMatrixAt(i, o);
      this.dust.setColorAt(i, b.c);
    });
    this.dust.count = this.bits.length;
    this.dust.instanceMatrix.needsUpdate = true;
    this.dust.instanceColor!.needsUpdate = true;
    this.rings = this.rings.filter((r) => {
      r.t += dt * 2.2;
      const k = r.inward ? 1 - r.t : r.t;
      r.m.scale.setScalar(Math.max(0.01, r.size * (r.inward ? k : Math.sqrt(k))));
      (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - r.t;
      if (r.t < 1) return true;
      this.scene.remove(r.m);
      dispose(r.m);
      return false;
    });
  }

  /** One picture from near by. */
  close(x: number, y: number, z: number, d: number) {
    this.cam.position.set(x - d * 0.2, y + d * 0.3, z + d);
    this.cam.lookAt(x, y, z);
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
