import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, box, picture } from '../wrestle/kit.ts';
import type { Block, PropKind } from './city.ts';
import { ball, glow, rod, skin } from './figure.ts';
import { CARGO } from './events.ts';
import { QUAY } from './harbour.ts';
import type { Battle } from './sim.ts';
import { board, facade, signMat, thing, World, type Style } from './world.ts';

// The harbour at night, in a storm: cold light, dark water, rust.

const ADS: [string, string][] = [['FRISCHER FISCH', '#58e8ff'], ['HAFENRUNDFAHRT', '#ffb02e'], ['ANKER & SÖHNE', '#4dffc3'], ['LEINEN LOS!', '#ff5a47']];
const BOXES = ['#b4532f', '#2f6f8a', '#8a8f3a', '#7a3550', '#3f7a5a', '#a87a2c'];
/** How far down the water lies. */
const LEVEL = -0.75;

/** Corrugated steel, in upright folds. */
const folds = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hex: string) => {
  c.fillStyle = hex;
  c.fillRect(x, y, w, h);
  for (let k = 0; k < w; k += 9) {
    c.fillStyle = 'rgba(0,0,0,.26)';
    c.fillRect(x + k, y, 3, h);
    c.fillStyle = 'rgba(255,255,255,.09)';
    c.fillRect(x + k + 4, y, 2, h);
  }
};
const rust = (c: CanvasRenderingContext2D, w: number, h: number, rng: () => number, n: number) => {
  for (let k = 0; k < n; k++) {
    const [x, y, l] = [rng() * w, rng() * h, 14 + rng() * 70];
    const g = c.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, 'rgba(120,58,22,.6)');
    g.addColorStop(1, 'rgba(120,58,22,0)');
    c.fillStyle = g;
    c.fillRect(x, y, 3 + rng() * 9, l);
  }
};

export class HarbourWorld extends World {
  // Set up while the base class builds itself, so they must not be cleared afterwards.
  declare private sea: THREE.Mesh;
  declare private rise: THREE.Mesh;
  declare private beam: THREE.Group;
  declare private waves: THREE.Group[];
  declare private buoys: THREE.Group[];

  protected override get style(): Style {
    return { neon: ['#58e8ff', '#ffb02e', '#4dffc3', '#ff5a47', '#8fd6ff'], signs: ['PIER 7', 'LAGER', 'ZOLL', 'FISCH', 'KAI', 'DOCK', 'TAUE', 'BAR', 'FUNK', 'LOTSE'], walls: ['#33424f', '#5c2329', '#2f5560', '#5a3a30'], roof: '#34424e' };
  }
  protected override thing(kind: PropKind, i: number) {
    return kind === 'taxi' ? forklift() : kind === 'crate' ? crate(BOXES[i % BOXES.length]!) : thing(kind, i, ADS);
  }
  protected override wall(i: number, w: number, h: number) {
    if (i === 3) return facade(w, h, this.style.walls[3]!, this.rng);
    const [cw, ch] = [Math.round(w * 40), Math.round(h * 40)];
    const seed = Array.from({ length: 60 }, () => this.rng());
    const draw = (lit: boolean) => (c: CanvasRenderingContext2D) => {
      let n = 0;
      const dice = () => seed[n++ % seed.length]!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, cw, ch);
      if (i === 2) {
        // Containers, two and a half metres high each.
        for (let y = 0; y < ch; y += 100) for (let x = 0; x < cw; x += 240) if (!lit) {
          folds(c, x + 2, y + 2, 236, 96, BOXES[Math.floor(dice() * BOXES.length)]!);
          c.fillStyle = 'rgba(255,255,255,.55)';
          c.font = "26px 'Lilita One', sans-serif";
          c.fillText(['NORDLICHT', 'K-LINE', 'OZEANA', 'MARIS'][Math.floor(dice() * 4)]!, x + 22, y + 58);
        }
        if (!lit) rust(c, cw, ch, dice, 14);
        return;
      }
      if (!lit) {
        if (i === 0) folds(c, 0, 0, cw, ch, this.style.walls[0]!);
        else {
          c.fillStyle = '#59222a';
          c.fillRect(0, 0, cw, ch);
          c.fillStyle = '#d9dfe6';
          c.fillRect(0, 0, cw, 34);
          c.fillStyle = 'rgba(0,0,0,.25)';
          for (let y = 70; y < ch; y += 44) c.fillRect(0, y, cw, 2);
        }
        rust(c, cw, ch, dice, 26);
      }
      const y = i === 0 ? 52 : 66;
      for (let x = 34; x < cw - 34; x += i === 0 ? 74 : 62) {
        const on = dice() > 0.4;
        c.fillStyle = on ? '#ffd48a' : lit ? '#05060c' : '#0c141c';
        c.beginPath();
        if (i === 0) c.rect(x, y, 46, 24);
        else c.arc(x + 14, y, 11, 0, 7);
        c.fill();
      }
      if (i === 0 && !lit && w > 12) {
        c.fillStyle = '#1b262f';
        c.fillRect(cw / 2 - 70, ch - 120, 140, 120);
      }
    };
    return { map: picture(cw, ch, draw(false)), emissiveMap: picture(cw, ch, draw(true)) };
  }

  protected override ground() {
    const g = this.group;
    const S = 24;
    const [w, d] = [49, 34.2];
    const map = picture(w * S, d * S, (c) => {
      const r = (x0: number, z0: number, x1: number, z1: number, color: string) => {
        c.fillStyle = color;
        c.fillRect((x0 + w / 2) * S, (z0 + 17) * S, (x1 - x0) * S, (z1 - z0) * S);
      };
      r(-25, -17, 25, 17.2, '#1a232b');
      for (let x = -24; x < 25; x += 4) r(x, -17, x + 0.08, 17.2, '#10171c');
      for (let z = -16; z < 18; z += 4) r(-25, z, 25, z + 0.08, '#10171c');
      r(-25, -1.8, 25, 7, '#141b21');
      // The rails of the big cranes, and the lane where the freight swings.
      for (const z of [-3, -2.4, 7.6, 8.2]) r(-25, z, 25, z + 0.12, '#4d5963');
      for (let x = -24; x < 25; x += 1) r(x, -3.2, x + 0.22, -2, '#151c22'), r(x, 7.4, x + 0.22, 8.6, '#151c22');
      for (const z of [CARGO.z - 1.5, CARGO.z + 1.4]) for (let x = -24; x < 25; x += 1.6) r(x, z, x + 0.9, z + 0.13, '#6d5618');
      for (let i = 0; i < 40; i++) {
        c.fillStyle = 'rgba(70, 170, 190, .12)';
        c.beginPath();
        c.ellipse(this.rng() * w * S, this.rng() * d * S, (0.5 + this.rng() * 2) * S, (0.3 + this.rng() * 0.8) * S, 0, 0, 7);
        c.fill();
      }
      // Yellow and black along the edges, then nothing where the water is.
      for (const h of this.battle.holes) if (h.water) {
        const e = 0.42;
        const [x0, x1, z0, z1] = [h.x - h.hx, h.x + h.hx, h.z - h.hz, h.z + h.hz];
        r(x0 - e, z0 - e, x1 + e, z1 + e, '#8a6a1c');
        for (let k = x0 - e; k < x1 + e; k += 0.8) r(k, z0 - e, k + 0.4, z1 + e, '#15191d');
        c.clearRect((x0 + w / 2) * S, (z0 + 17) * S, (x1 - x0) * S, (z1 - z0) * S);
      }
    });
    add(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.35, alphaTest: 0.5 }), 0, 0, 0.1).castShadow = false;
    const stone = skin('#26313a', { roughness: 0.9 });
    const wall = (x: number, z: number, lx: number, lz: number) => add(g, new THREE.BoxGeometry(lx, 2.4, lz), stone, x, -1.22, z);
    for (const h of this.battle.holes) if (h.water) for (const s of [-1, 1]) {
      wall(h.x + s * (h.hx + 0.2), h.z, 0.4, h.hz * 2);
      if (Math.abs(h.z + s * h.hz) < 15.9) wall(h.x, h.z + s * (h.hz + 0.2), h.hx * 2 + 0.8, 0.4);
    }
    for (const s of [-1, 1]) wall(s * 24.3, 0.1, 0.5, 34.2);
    // In front and behind, where no basin is.
    for (const s of [-1, 1]) {
      const basins = this.battle.holes.filter((h) => h.water && Math.sign(h.z) === s).sort((p, q) => p.x - q.x);
      let x = -24.3;
      for (const end of [...basins, null]) {
        const to = end ? end.x - end.hx : 24.3;
        if (to - x > 0.1) wall((x + to) / 2, s * 16.9, to - x, 0.5);
        if (end) x = end.x + end.hx;
      }
    }

    const water = (color: string, opacity: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.16, metalness: 0.55, emissive: '#06303a', emissiveIntensity: 0.4, transparent: opacity < 1, opacity });
    this.sea = add(g, new THREE.PlaneGeometry(190, 130, 96, 66).rotateX(-Math.PI / 2), water('#0c3442', 1), 0, LEVEL, -18, false);
    this.sea.receiveShadow = false;
    this.rise = add(g, new THREE.PlaneGeometry(49, 34, 48, 32).rotateX(-Math.PI / 2), water('#155462', 0.6), 0, -0.5, 0, false);
    this.rise.renderOrder = 1;
  }

  protected override skyline() {
    const g = this.group;
    const dark = skin('#16222c', { roughness: 0.9 });
    const red = glow('#ff4a3a', 1.8);
    // Portal cranes far off
    for (const [x, z, s, dir] of [[-34, -34, 1.2, 1], [-14, -44, 1.5, 1], [16, -40, 1.4, -1], [38, -36, 1.2, -1]] as const) {
      const c = new THREE.Group();
      c.position.set(x, -1, z);
      c.scale.setScalar(s);
      for (const a of [-2.4, 2.4]) for (const b of [-1.4, 1.4]) add(c, box(0.5, 12, 0.5), dark, a, 6, b);
      add(c, box(6, 0.8, 3.6), dark, 0, 12, 0);
      const boom = add(c, box(15, 0.7, 0.9), dark, dir * 6.6, 14.6, 0);
      boom.rotation.z = dir * 0.42;
      rod(c, [0, 18, 0], [dir * 13, 17.4, 0], 0.09, dark);
      add(c, box(0.6, 6.4, 0.6), dark, 0, 15, 0);
      ball(c, 0.28, red, 0, 18.4, 0), ball(c, 0.22, red, dir * 13.2, 17.6, 0);
      g.add(fuse(c));
    }
    // The bridge of the freighter, behind its deck
    const hull = skin('#d3d9df', { roughness: 0.6 });
    const ship = new THREE.Group();
    ship.position.set(-9.5, 0, -18.4);
    add(ship, box(8, 9, 3.4, 0.2), hull, 0, 4.5, 0);
    add(ship, box(9.6, 1.5, 3.8, 0.2), hull, 0, 9.4, 0);
    add(ship, box(9.2, 0.6, 0.1, 0.03), glow('#ffdf9a', 1.2), 0, 9.6, 1.95, false);
    for (let k = -3; k <= 3; k++) for (const y of [5.9, 7.5]) add(ship, new THREE.CircleGeometry(0.24, 16), glow('#ffd48a', k % 2 ? 1.2 : 0.3), k * 1.05, y, 1.75, false);
    add(ship, new THREE.CylinderGeometry(1.05, 1.2, 3.6, 20), skin('#a3322c'), 2, 11.6, -0.6);
    add(ship, new THREE.CylinderGeometry(1.07, 1.09, 0.6, 20), skin('#11161a'), 2, 13.2, -0.6);
    rod(ship, [-2, 10, 0], [-2, 15.5, 0], 0.1, dark), ball(ship, 0.2, red, -2, 15.6, 0);
    g.add(fuse(ship));
    // The lighthouse
    const tower = new THREE.Group();
    tower.position.set(-27, -1, -29);
    ball(tower, 4.6, skin('#1b252c', { roughness: 1 }), 0, -1.4, 0, [1.4, 0.6, 1]);
    for (let k = 0; k < 5; k++) add(tower, new THREE.CylinderGeometry(1.9 - k * 0.2 - 0.2, 1.9 - k * 0.2, 3, 24), skin(k % 2 ? '#c9d0d6' : '#a3322c'), 0, 2.6 + k * 3, 0);
    add(tower, new THREE.CylinderGeometry(1.5, 1.5, 0.3, 24), dark, 0, 17.2, 0);
    add(tower, new THREE.CylinderGeometry(0.75, 0.75, 1.5, 16), glow('#fff0b8', 2.2), 0, 18.1, 0, false);
    add(tower, new THREE.ConeGeometry(1.2, 1.1, 20), skin('#a3322c'), 0, 19.4, 0);
    this.beam = new THREE.Group();
    this.beam.position.y = 18.1;
    for (const s of [-1, 1]) {
      const c = add(this.beam, new THREE.ConeGeometry(3.6, 46, 24, 1, true).translate(0, -23, 0).rotateZ((s * Math.PI) / 2), glow('#ffeeb0', 0.8, { transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), 0, 0, 0, false);
      c.receiveShadow = false;
    }
    tower.add(this.beam);
    g.add(tower);

    this.buoys = [[-29, 9], [30, 12], [-28, -9], [29.5, -4]].map(([x, z]) => {
      const o = new THREE.Group();
      o.position.set(x!, LEVEL, z!);
      add(o, new THREE.CylinderGeometry(0.75, 0.95, 0.7, 16), skin('#b8392f'), 0, 0.2, 0);
      add(o, new THREE.ConeGeometry(0.55, 1.9, 12), skin('#d3d9df'), 0, 1.4, 0);
      ball(o, 0.17, glow('#4dffc3', 2), 0, 2.5, 0);
      g.add(o);
      return o;
    });
    this.waves = [0, 1, 2].map(() => {
      const o = breaker();
      o.visible = false;
      g.add(o);
      return o;
    });
  }

  protected override platform(b: Block) {
    const g = new THREE.Group();
    const yellow = skin('#e0a52c', { emissive: '#c98500', emissiveIntensity: 0.2 });
    const iron = skin('#46525e', { metalness: 0.6 });
    if (b.kind === 'awning') {
      add(g, box(b.hx * 2, 0.14, b.hz * 2, 0.03), iron, 0, -0.07, 0);
      for (let k = -3; k <= 3; k++) add(g, box(0.05, 0.03, b.hz * 2, 0.01), skin('#1c252c'), k * 0.42, 0.01, 0);
      add(g, box(b.hx * 2, 0.1, 0.08, 0.02), yellow, 0, -0.02, b.hz);
      for (const s of [-1, 1]) rod(g, [s * b.hx * 0.8, -0.1, -b.hz], [s * b.hx * 0.8, -1, -b.hz * (b.z < 0 ? 1 : -1)], 0.05, iron);
      add(g, box(b.hx * 2, 0.05, 0.05, 0.01), glow('#ffb02e', 1.4), 0, -0.14, b.hz, false);
    } else if (b.kind === 'pier') {
      const wood = ['#6b5644', '#5b4838', '#75604c'].map((c) => skin(c, { roughness: 0.85 }));
      const n = Math.round((b.hz * 2) / 0.62);
      for (let k = 0; k < n; k++) {
        const o = add(g, box(b.hx * 2 + (k % 3) * 0.08, 0.16, 0.55, 0.03), wood[k % 3]!, 0, -0.07, -b.hz + (k + 0.5) * 0.62);
        o.rotation.y = Math.sin(k * 3.7) * 0.02;
      }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        add(g, new THREE.CylinderGeometry(0.17, 0.2, 2.6, 10), wood[1]!, s * b.hx, -0.9, (k - 1) * b.hz * 0.85);
        add(g, new THREE.TorusGeometry(0.2, 0.05, 6, 14).rotateX(Math.PI / 2), skin('#c9b38a'), s * b.hx, 0.16, (k - 1) * b.hz * 0.85);
      }
    } else if (b.kind === 'raft') {
      const wood = skin('#7a5f46', { roughness: 0.85 });
      for (let k = 0; k < 7; k++) add(g, box(b.hx * 2, 0.18, 0.46, 0.04), wood, Math.sin(k * 2.3) * 0.08, -0.1, -b.hz + (k + 0.5) * (b.hz * 2) / 7);
      for (const x of [-1, 0, 1]) add(g, new THREE.CylinderGeometry(0.42, 0.42, b.hz * 1.9, 18).rotateX(Math.PI / 2), skin(['#2f6f8a', '#b4532f', '#2f6f8a'][x + 1]!, { metalness: 0.4 }), x * b.hx * 0.7, -0.6, 0);
      const foam = add(g, new THREE.RingGeometry(1.5, 2.1, 36).rotateX(-Math.PI / 2), glow('#bff4ff', 0.9, { transparent: true, opacity: 0.4, depthWrite: false }), 0, -0.95, 0, false);
      foam.scale.set(1.6, 1, 1.05);
    } else if (b.kind === 'cargo') {
      const c = crate('#c2491f');
      c.scale.set(b.hx / 1.3, CARGO.high / 1.7, b.hz / 0.85);
      c.position.y = -CARGO.high;
      g.add(c);
      const [text, hex] = ['GEFAHRGUT', '#ffe14d'];
      add(g, new THREE.PlaneGeometry(3, 0.6), signMat(board(text, hex, 512, 110)), 0, -1.1, b.hz + 0.09, false);
      for (const s of [-1, 1]) for (const t of [-1, 1]) rod(g, [s * b.hx, 0, t * b.hz], [0, 3.4, 0], 0.045, iron);
      add(g, box(0.8, 0.7, 0.8, 0.1), yellow, 0, 3.7, 0);
      rod(g, [0, 4, 0], [0, 26, 0], 0.06, iron);
      for (const s of [-1, 1]) add(g, box(b.hx * 2, 0.07, 0.07, 0.02), glow('#ffb02e', 1.6), 0, 0.03, s * b.hz, false);
    } else return super.platform(b);
    this.group.add(fuse(g));
    return g;
  }

  protected override more(dt: number, time: number) {
    const b: Battle = this.battle;
    const swell = (m: THREE.Mesh, high: number, off: number) => {
      const p = m.geometry.getAttribute('position') as THREE.BufferAttribute;
      const a = p.array as Float32Array;
      const n = m.geometry.getAttribute('normal') as THREE.BufferAttribute;
      const c = n.array as Float32Array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i]!;
        const z = a[i + 2]! + off;
        // Rough out there, calmer between the walls.
        const wild = Math.abs(x) > 25 || z < -18 || z > 18 ? 2.6 : 1;
        a[i + 1] = (Math.sin(x * 0.5 + time * 1.5) + Math.sin(z * 0.62 - time * 1.9 + x * 0.2) + Math.sin((x + z) * 1.1 + time * 2.7) * 0.4) * high * wild;
        // Which way it slopes, a little exaggerated: that is where the light glitters.
        const cross = Math.cos((x + z) * 1.1 + time * 2.7) * 0.44;
        const side = Math.cos(z * 0.62 - time * 1.9 + x * 0.2);
        c[i] = -(Math.cos(x * 0.5 + time * 1.5) * 0.5 + side * 0.2 + cross) * high * wild * 2;
        c[i + 1] = 1;
        c[i + 2] = -(side * 0.62 + cross) * high * wild * 2;
      }
      p.needsUpdate = n.needsUpdate = true;
    };
    swell(this.sea, 0.1, -18);
    this.rise.visible = b.tide > 0.02;
    if (this.rise.visible) {
      this.rise.position.y = -0.35 + b.tide * 0.8;
      swell(this.rise, 0.06, 0);
    }
    this.beam.rotation.y = time * 0.55;
    this.buoys.forEach((o, i) => {
      o.position.y = LEVEL + Math.sin(time * 1.6 + i * 2) * 0.35;
      o.rotation.set(Math.sin(time * 1.3 + i) * 0.2, 0, Math.cos(time * 1.1 + i * 2) * 0.22);
    });
    this.waves.forEach((o, i) => {
      const s = b.surges[i];
      o.visible = !!s && Math.abs(s.x) < 30;
      if (!s) return;
      o.position.set(s.x, 0, (QUAY.from + QUAY.to) / 2);
      o.scale.set(s.dir, 1 + Math.sin(time * 9 + i) * 0.06, 1);
    });
    // What swings on ropes, swings.
    const e = b.event;
    if (e?.kind === 'cargo' && e.block) {
      const o = this.blocks.get(e.block);
      if (o) o.rotation.z += (-(e.block.dx / Math.max(dt, 1 / 120)) * 0.012 - o.rotation.z) * Math.min(1, dt * 5);
    }
  }
}

/** All parts of one material become one: far less to draw. Nothing in it can move on its own afterwards. */
export function fuse(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert();
  const parts = new Map<string, { m: THREE.Mesh; geos: THREE.BufferGeometry[] }>();
  const old: THREE.Mesh[] = [];
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const whole: THREE.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const n of Object.keys(whole.attributes)) if (!['position', 'normal', 'uv'].includes(n)) whole.deleteAttribute(n);
    whole.applyMatrix4(back.clone().multiply(o.matrixWorld));
    const key = `${o.material.uuid}${o.castShadow}`;
    const p = parts.get(key) ?? { m: o as THREE.Mesh, geos: [] as THREE.BufferGeometry[] };
    p.geos.push(whole);
    parts.set(key, p);
    old.push(o);
  });
  for (const { m, geos } of parts.values()) {
    const one = new THREE.Mesh(mergeGeometries(geos), m.material);
    one.castShadow = m.castShadow;
    one.receiveShadow = m.receiveShadow;
    one.renderOrder = m.renderOrder;
    g.add(one);
  }
  for (const o of old) o.geometry.dispose(), o.removeFromParent();
  return g;
}
/** A wave that breaks towards +x, as long as the quay is deep. */
function breaker() {
  const g = new THREE.Group();
  const long = QUAY.to - QUAY.from;
  const shape = new THREE.Shape();
  shape.moveTo(-3.6, -0.2);
  shape.quadraticCurveTo(-1.2, 0.3, -0.5, 1.7);
  shape.quadraticCurveTo(0, 2.6, 1, 2.05);
  shape.quadraticCurveTo(1.25, 1.75, 1.15, 1.45);
  shape.quadraticCurveTo(0.35, 1.75, 0.3, 0.9);
  shape.quadraticCurveTo(0.35, 0.2, 0.9, -0.2);
  const body = new THREE.ExtrudeGeometry(shape, { depth: long, steps: 24, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -long / 2);
  const p = body.getAttribute('position') as THREE.BufferAttribute;
  // Not dead straight
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    p.setX(i, p.getX(i) + Math.sin(z * 0.9) * 0.3 - (Math.abs(z) / long) ** 2 * 1.4);
    if (p.getY(i) > 0) p.setY(i, p.getY(i) * (1 + Math.sin(z * 1.7) * 0.09));
  }
  body.computeVertexNormals();
  add(g, body, new THREE.MeshStandardMaterial({ color: '#2394a6', emissive: '#0f6a7a', emissiveIntensity: 0.7, roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.86, side: THREE.DoubleSide }));
  const foam = skin('#b9d8e0', { emissive: '#7fb8c8', emissiveIntensity: 0.12, roughness: 0.9 });
  for (let k = 0; k < 34; k++) {
    const z = -long / 2 + (k / 33) * long;
    ball(g, 0.3 + ((k * 7) % 5) * 0.06, foam, 0.85 + Math.sin(z * 0.9) * 0.3 - (Math.abs(z) / long) ** 2 * 1.4 + Math.sin(k * 5) * 0.12, 2 + Math.sin(k * 3) * 0.12, z, [1.1, 0.6, 1]);
    if (k % 2) ball(g, 0.34, foam, 1.2 - (Math.abs(z) / long) ** 2 * 1.4, 0.12, z, [1.7, 0.4, 1]);
  }
  return fuse(g);
}
/** A small container on 0, 2.6 metres long. */
export function crate(hex: string) {
  const g = new THREE.Group();
  const steel = skin(hex, { metalness: 0.35, roughness: 0.5, emissive: hex, emissiveIntensity: 0.12 });
  const edge = skin('#20272d', { metalness: 0.5 });
  add(g, box(2.5, 1.6, 1.6, 0.05), steel, 0, 0.85, 0);
  for (let k = -5; k <= 5; k++) for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.1, 1.4, 0.08), steel, k * 0.22, 0.85, s * 0.81);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, box(0.14, 1.7, 0.14, 0.03), edge, x * 1.23, 0.85, z * 0.78);
  for (const y of [0.05, 1.67]) for (const z of [-1, 1]) add(g, box(2.55, 0.1, 0.12, 0.03), edge, 0, y, z * 0.78);
  return fuse(g);
}
/** In the place of a taxi: front to +x. */
export function forklift() {
  const g = new THREE.Group();
  const y = skin('#f2a71b', { emissive: '#c97c00', emissiveIntensity: 0.2, metalness: 0.4 });
  const iron = skin('#2a323a', { metalness: 0.5 });
  add(g, box(1.9, 0.75, 1.35, 0.14), y, -0.3, 0.72, 0);
  add(g, box(0.6, 0.6, 1.3, 0.12), iron, -1.05, 1.1, 0);
  for (const x of [-0.7, 0.45]) for (const s of [-1, 1]) rod(g, [x, 1, s * 0.58], [x, 2.05, s * 0.55], 0.05, iron);
  add(g, box(1.4, 0.1, 1.3, 0.04), y, -0.12, 2.1, 0);
  add(g, box(0.5, 0.35, 0.6, 0.1), iron, -0.35, 1.25, 0);
  for (const s of [-0.4, 0.4]) {
    add(g, box(0.12, 2.3, 0.12, 0.02), iron, 0.86, 1.25, s);
    add(g, box(1.15, 0.08, 0.2, 0.02), iron, 1.4, 0.16, s);
    ball(g, 0.1, glow('#fff3c0', 1.8), 0.66, 1.12, s * 1.2);
  }
  ball(g, 0.13, glow('#ff8a1e', 2), -0.12, 2.24, 0);
  for (const a of [-0.95, 0.4]) for (const s of [-0.66, 0.66]) add(g, new THREE.CylinderGeometry(0.33, 0.33, 0.28, 16).rotateX(Math.PI / 2), skin('#16181c', { roughness: 0.9 }), a, 0.33, s);
  return fuse(g);
}
