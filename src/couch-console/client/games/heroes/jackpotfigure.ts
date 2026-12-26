import * as THREE from 'three';
import { add, box, picture } from '../wrestle/kit.ts';
import { ball, glow, rod, skin } from './figure.ts';
import { FIELDS, type Field } from './jackpot.ts';
import { charged, type Battle, type Fighter } from './sim.ts';

// Don Jackpot: too much belly, too many teeth, and a wheel of fortune on his back. In a figure +z is ahead.

const GOLD = '#ffbe1a';
const COLOURS: Record<Field, string> = { cards: '#d8263f', coins: '#e0a010', blank: '#20202a', bombs: '#7a3fd0', drums: '#1f9a6a', seven: '#f2ead0' };
const ease = (rate: number, dt: number) => 1 - Math.exp(-dt * rate);

const signs: Record<Field, (c: CanvasRenderingContext2D) => void> = {
  cards: (c) => {
    for (const a of [-0.35, 0.1]) {
      c.save();
      c.rotate(a);
      c.fillStyle = '#fff';
      c.fillRect(-20, -30, 40, 60);
      c.fillStyle = '#c0182c';
      c.beginPath();
      c.moveTo(0, -16), c.lineTo(12, 0), c.lineTo(0, 16), c.lineTo(-12, 0);
      c.fill();
      c.restore();
    }
  },
  coins: (c) => {
    for (const [x, y] of [[-14, 12], [14, 12], [0, -12]] as const) {
      c.fillStyle = '#fff3a8', c.strokeStyle = '#7a4a00', c.lineWidth = 4;
      c.beginPath(), c.arc(x, y, 18, 0, 7), c.fill(), c.stroke();
    }
  },
  bombs: (c) => {
    c.fillStyle = '#0a0610';
    c.beginPath(), c.arc(0, 8, 26, 0, 7), c.fill();
    c.strokeStyle = '#ffd27a', c.lineWidth = 6;
    c.beginPath(), c.moveTo(12, -14), c.quadraticCurveTo(20, -34, 32, -28), c.stroke();
  },
  drums: (c) => {
    c.fillStyle = '#f6efe0', c.strokeStyle = '#0a2a1c', c.lineWidth = 5;
    c.fillRect(-28, -12, 56, 32);
    c.beginPath(), c.ellipse(0, -12, 28, 12, 0, 0, 7), c.fill(), c.stroke();
    for (const s of [-1, 1]) c.beginPath(), c.moveTo(s * 6, -16), c.lineTo(s * 30, -40), c.stroke();
  },
  seven: (c) => {
    c.fillStyle = '#d0101e';
    c.font = "84px 'Lilita One', sans-serif";
    c.textAlign = 'center', c.textBaseline = 'middle';
    c.fillText('7', 0, 4);
  },
  blank: (c) => {
    // A skull: here he loses.
    c.fillStyle = '#e8e8f0';
    c.beginPath(), c.arc(0, -6, 26, 0, 7), c.fill();
    c.fillRect(-14, 12, 28, 18);
    c.fillStyle = '#20202a';
    for (const s of [-1, 1]) c.beginPath(), c.arc(s * 10, -4, 8, 0, 7), c.fill();
    for (const x of [-5, 3]) c.fillRect(x, 18, 3, 12);
  },
};
/** The wheel, as large as 1; the first field begins at the top and it goes on clockwise. */
export function fortune() {
  const g = new THREE.Group();
  const face = picture(512, 512, (c) => {
    FIELDS.forEach((f, i) => {
      c.fillStyle = COLOURS[f];
      c.beginPath();
      c.moveTo(256, 256);
      c.arc(256, 256, 254, -Math.PI / 2 + (i * Math.PI) / 3, -Math.PI / 2 + ((i + 1) * Math.PI) / 3);
      c.fill();
      c.strokeStyle = '#4a2c00', c.lineWidth = 8;
      c.stroke();
      c.save();
      c.translate(256, 256);
      c.rotate(((i + 0.5) * Math.PI) / 3);
      c.translate(0, -158);
      c.scale(1.45, 1.45);
      signs[f](c);
      c.restore();
    });
  });
  const m = new THREE.MeshBasicMaterial({ map: face, fog: false });
  const spin = new THREE.Group();
  for (const s of [0, Math.PI]) {
    const o = add(spin, new THREE.CircleGeometry(1, 48), m, 0, 0, s ? -0.07 : 0.07, false);
    o.rotation.y = s;
  }
  const gold = skin('#d99a1c', { metalness: 0.7, roughness: 0.3, emissive: '#d99a1c', emissiveIntensity: 0.25 });
  add(spin, new THREE.TorusGeometry(1, 0.09, 8, 48), gold);
  ball(spin, 0.17, gold, 0, 0, 0, [1, 1, 0.9]);
  for (let k = 0; k < 12; k++) ball(spin, 0.05, glow('#fff0b0', 1.7), Math.cos((k * Math.PI) / 6), Math.sin((k * Math.PI) / 6), 0.1);
  g.add(spin);
  // What it points with
  const hand = add(g, new THREE.ConeGeometry(0.15, 0.36, 4), glow('#ff3a4a', 1.6), 0, 1.16, 0.1);
  hand.rotation.z = Math.PI;
  return { g, spin, m };
}

export class JackpotFigure {
  readonly group = new THREE.Group();
  readonly head = new THREE.Group();
  private body = new THREE.Group();
  private arms: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private hat = new THREE.Group();
  private jaw: THREE.Mesh;
  private eyes: THREE.MeshBasicMaterial;
  private cane = new THREE.Group();
  private pole = new THREE.Group();
  private wheel = fortune();
  private machine = new THREE.Group();
  private plates: THREE.Group[] = [];
  private reels: THREE.Mesh[] = [];
  private lever = new THREE.Group();
  private slot: THREE.MeshBasicMaterial;
  private stars = new THREE.Group();
  private all: THREE.MeshStandardMaterial[] = [];
  private grown = 0;
  private flash = 0;
  private up = 0;
  private run = 0;
  private idle = 0;

  constructor() {
    const m = (c: string, more: THREE.MeshStandardMaterialParameters = {}) => {
      const s = skin(c, { emissive: c, emissiveIntensity: 0.16, ...more });
      this.all.push(s);
      return s;
    };
    const coat = m('#7a1230', { roughness: 0.5 });
    const vest = m('#c9921c', { metalness: 0.5, roughness: 0.35 });
    const black = m('#17131f', { roughness: 0.4 });
    const pale = m('#d8cfae', { roughness: 0.6 });
    const gold = m('#d99a1c', { metalness: 0.75, roughness: 0.28 });
    const d = this.body;
    this.group.add(d);
    // Belly, waistcoat and tails
    ball(d, 0.86, coat, 0, 1.55, 0, [1.08, 1, 0.95]);
    ball(d, 0.74, vest, 0, 1.48, 0.26, [0.88, 1.02, 0.95]);
    for (let k = 0; k < 4; k++) ball(d, 0.06, gold, 0, 1.05 + k * 0.28, 0.93 - Math.abs(k - 1.6) * 0.09);
    ball(d, 0.55, coat, 0, 2.25, 0, [1.35, 0.6, 0.95]);
    for (const s of [-1, 1]) {
      const tail = add(d, box(0.55, 1.3, 0.12, 0.05), coat, s * 0.34, 0.85, -0.74);
      tail.rotation.set(0.28, 0, s * 0.12);
      const lapel = add(d, box(0.26, 0.9, 0.1, 0.04), black, s * 0.4, 1.95, 0.66);
      lapel.rotation.set(-0.35, s * 0.5, s * 0.35);
      ball(d, 0.24, gold, s * 0.76, 2.36, 0, [1.2, 0.5, 1.1]);
      const leg = new THREE.Group();
      leg.position.set(s * 0.36, 0.85, 0);
      rod(leg, [0, 0, 0], [s * 0.05, -0.6, 0], 0.2, black);
      ball(leg, 0.24, black, s * 0.06, -0.7, 0.14, [0.9, 0.6, 1.6]);
      d.add(leg);
      this.legs.push(leg);
      const arm = new THREE.Group();
      arm.position.set(s * 0.86, 2.2, 0);
      rod(arm, [0, 0, 0], [s * 0.32, -0.55, 0.1], 0.19, coat);
      rod(arm, [s * 0.32, -0.55, 0.1], [s * 0.3, -0.75, 0.6], 0.17, coat);
      ball(arm, 0.2, m('#efe9dc'), s * 0.3, -0.78, 0.76);
      d.add(arm);
      this.arms.push(arm);
    }
    // A bow tie as wide as his face
    for (const s of [-1, 1]) add(d, new THREE.ConeGeometry(0.2, 0.42, 10).rotateZ((s * Math.PI) / 2), glow('#8dff5a', 0.9), s * 0.2, 2.5, 0.52);
    // The cane, with a die on it
    const cane = this.cane;
    rod(cane, [0, -0.9, 0], [0, 0.9, 0], 0.055, black);
    add(cane, box(0.36, 0.36, 0.36, 0.07), m('#f4eee0'), 0, 1.05, 0);
    for (const [x, y, z] of [[0, 1.05, 0.19], [0.19, 1.13, 0.08], [0.19, 0.97, -0.08], [-0.19, 1.05, 0], [0, 1.24, 0]] as const) ball(cane, 0.045, black, x, y, z);
    cane.position.set(0.3, -0.78, 0.8);
    cane.rotation.x = 0.5;
    this.arms[1]!.add(cane);

    const h = this.head;
    h.position.set(0, 2.95, 0.06);
    d.add(h);
    ball(h, 0.56, pale, 0, 0, 0, [0.95, 1.05, 0.95]);
    ball(h, 0.17, m('#c23a3a'), 0, 0.02, 0.56, [0.9, 1.1, 1]);
    this.eyes = glow('#ffe14d', 2);
    for (const s of [-1, 1]) {
      ball(h, 0.17, black, s * 0.21, 0.17, 0.42, [1, 0.8, 0.5]);
      const e = ball(h, 0.085, this.eyes, s * 0.2, 0.17, 0.51, [1.1, 0.8, 0.5]);
      e.rotation.z = -s * 0.4;
      const brow = add(h, box(0.32, 0.08, 0.1, 0.03), black, s * 0.23, 0.35, 0.47);
      brow.rotation.z = s * 0.5;
      // Moustache, twirled up
      add(h, new THREE.TorusGeometry(0.17, 0.045, 7, 16, 2.4), black, s * 0.24, -0.08, 0.53).rotation.z = s > 0 ? -2.6 : 3.4;
      ball(h, 0.13, pale, s * 0.53, 0, 0, [0.5, 1, 0.8]);
    }
    // The grin
    this.jaw = add(h, new THREE.TorusGeometry(0.27, 0.13, 8, 24, Math.PI).rotateZ(Math.PI), skin('#1a0508'), 0, -0.1, 0.36);
    for (let k = -3; k <= 3; k++) add(this.jaw, box(0.085, 0.14, 0.06, 0.02), glow('#fff6da', 1), k * 0.085, -0.29 + Math.abs(k) * 0.035, 0.11, false);
    const hat = this.hat;
    hat.position.set(0, 0.45, -0.04);
    hat.rotation.set(-0.08, 0, 0.13);
    add(hat, new THREE.CylinderGeometry(0.86, 0.86, 0.07, 32), black, 0, 0, 0);
    add(hat, new THREE.CylinderGeometry(0.58, 0.5, 0.95, 28), black, 0, 0.5, 0);
    add(hat, new THREE.CylinderGeometry(0.525, 0.515, 0.2, 28), glow(GOLD, 0.95), 0, 0.14, 0);
    for (const [k, hex] of ['#fff6e8', '#ffd9dc'].entries()) add(hat, box(0.3, 0.44, 0.03, 0.02), m(hex), 0.3 + k * 0.14, 0.42, 0.45 - k * 0.1).rotation.set(-0.12, 0.6, -0.3 - k * 0.3);
    h.add(hat);

    // The one-armed bandit he sits in during the second act
    const shell = this.machine;
    const red = m('#8a1228', { metalness: 0.4, roughness: 0.3 });
    add(shell, box(2.3, 2.15, 1.5, 0.3), red, 0, 1.25, 0);
    add(shell, box(2.46, 0.24, 1.66, 0.1), gold, 0, 2.28, 0), add(shell, box(2.5, 0.3, 1.7, 0.1), gold, 0, 0.2, 0);
    add(shell, box(1.8, 0.84, 0.1, 0.05), black, 0, 1.66, 0.74);
    const strip = picture(128, 768, (c) => FIELDS.forEach((f, i) => {
      c.fillStyle = '#f4ecd6';
      c.fillRect(0, i * 128, 128, 128);
      c.save();
      c.translate(64, i * 128 + 64);
      c.scale(1.15, 1.15);
      signs[f](c);
      c.restore();
    }));
    for (const x of [-0.55, 0, 0.55]) {
      const map = strip.clone();
      map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(1, 1 / 6);
      this.reels.push(add(shell, new THREE.PlaneGeometry(0.5, 0.68), new THREE.MeshBasicMaterial({ map, fog: false }), x, 1.66, 0.8, false));
    }
    this.slot = glow('#ff8a1a', 1.2);
    add(shell, box(1.3, 0.6, 0.12, 0.06), black, 0, 0.76, 0.74);
    add(shell, box(1.1, 0.42, 0.1, 0.05), this.slot, 0, 0.76, 0.79, false);
    for (let k = 0; k < 7; k++) ball(shell, 0.08, glow(k % 2 ? '#ff4a5a' : '#fff0b0', 1.8), -0.9 + k * 0.3, 2.28, 0.86);
    const lever = this.lever;
    lever.position.set(1.28, 1.4, 0);
    rod(lever, [0, 0, 0], [0.28, 0.25, 0], 0.13, gold), rod(lever, [0.28, 0.25, 0], [0.28, 1.4, 0], 0.09, gold);
    ball(lever, 0.25, glow('#ff2a3a', 1.4), 0.28, 1.5, 0);
    shell.add(lever);
    d.add(shell);
    const plate = (x: number, y: number, z: number, w: number, hh: number, ry = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      add(g, box(w, hh, 0.2, 0.09), gold);
      add(g, box(w * 0.72, hh * 0.7, 0.24, 0.07), vest);
      for (const a of [-1, 1]) for (const b of [-1, 1]) ball(g, 0.06, black, a * w * 0.42, b * hh * 0.4, 0.11);
      d.add(g);
      this.plates.push(g);
    };
    plate(-1.26, 1.3, 0, 1.3, 1.6, -Math.PI / 2), plate(1.2, 0.85, 0, 1.3, 0.9, Math.PI / 2);
    plate(0, 1.3, -0.86, 1.8, 1.7, Math.PI);
    plate(-0.62, 0.72, 0.92, 1, 0.8), plate(0.62, 0.72, 0.92, 1, 0.8);

    this.group.add(this.wheel.g);
    for (let k = 0; k < 5; k++) add(this.stars, new THREE.OctahedronGeometry(0.2), glow(k % 2 ? '#fff6b0' : GOLD, 2.2), Math.cos(k * 1.257) * 1.1, 0, Math.sin(k * 1.257) * 1.1, false);
    this.group.add(this.stars);
    // The long arm: a striped barrier pole
    for (let k = 0; k < 13; k++) add(this.pole, new THREE.CylinderGeometry(0.27, 0.27, 1, 14).rotateZ(Math.PI / 2), k % 2 ? glow('#ff3a4a', 0.9) : skin('#f4eee0'), k + 1, 0, 0);
    add(this.pole, box(1.1, 1.1, 1.1, 0.2), skin('#f4eee0', { emissive: GOLD, emissiveIntensity: 0.3 }), 13.4, 0, 0);
    this.group.add(this.pole);
  }
  hit() {
    this.flash = 1;
  }

  update(f: Fighter, b: Battle, dt: number, time: number) {
    const s = b.show!;
    const g = this.group;
    g.position.set(f.x, f.y, f.z);
    const turn = Math.PI / 2 - f.heading;
    g.rotation.y += Math.atan2(Math.sin(turn - g.rotation.y), Math.cos(turn - g.rotation.y)) * ease(9, dt);
    this.grown += ((s.act === 2 ? 1 : 0) - this.grown) * ease(2.6, dt);
    const k = this.grown;
    const a = f.act;
    const move = a?.move;
    const dead = f.state === 'ko';
    const weak = f.state === 'stun';
    const loaded = a && !a.done ? charged(f) : 0;
    const speed = Math.hypot(f.vx, f.vz);
    this.run += speed * dt * 1.5;
    const step = speed > 0.5;
    const last = s.act === 3;

    const d = this.body;
    const big = 1.42 + k * 0.72;
    // Gone for a moment, in the middle of the trick
    const away = move === 'trick' && a ? Math.max(0.02, Math.min(1, Math.abs(a.t - a.hit) * 5)) : 1;
    d.scale.set(big * away, big * (2 - away), big * away);
    const swag = step ? Math.sin(this.run * 2) : 0;
    d.position.y += ((dead ? 0.2 : k * 0.5 + Math.abs(swag) * 0.14) - d.position.y) * ease(10, dt);
    d.rotation.x = dead ? -1.4 : weak ? 0.12 : move === 'sweep' && a?.done ? 0.4 : step ? 0.1 : 0;
    d.rotation.z = weak ? Math.sin(time * 3.2) * 0.24 : swag * (0.09 + k * 0.06);
    d.rotation.y = s.turn > 0 ? time * 9 : 0;
    this.head.rotation.set(move === 'jackpot' || move === 'spin' ? -0.35 : weak ? 0.25 : 0, weak ? Math.sin(time * 2) * 0.5 : Math.sin(time * 0.8) * 0.18, Math.sin(time * 1.3) * 0.09);
    const laugh = move === 'jackpot' || move === 'spin' || last ? Math.abs(Math.sin(time * 13)) : Math.max(0, Math.sin(time * 1.1) - 0.7) * 2;
    this.jaw.scale.y = weak || dead ? 0.4 : 1 + laugh * 0.35;
    this.hat.position.y = 0.45 + laugh * 0.06 + (move === 'trick' && a && !a.done ? a.t * 1.3 : 0) + (weak ? 0.1 : 0);
    this.legs.forEach((l, i) => (l.rotation.x = step ? Math.sin(this.run * 2 + i * Math.PI) * 0.6 : 0));
    this.arms.forEach((o, i) => {
      const n = i ? 1 : -1;
      let up = step ? Math.sin(this.run * 2 + (i ? 0 : Math.PI)) * 0.45 : Math.sin(time * 1.6 + i) * 0.08;
      let out = 0;
      if (move === 'sweep') up = i ? (a!.done ? 0.9 : -2.5 - loaded * 0.4) : 0.3;
      if (move === 'pull') up = a!.done ? 0.2 : -1.7, out = a!.done ? 1.1 : -0.3;
      if (move === 'spin') up = i ? -2.7 + Math.sin(time * 12) * 0.2 : -0.4;
      if (move === 'cars') up = a!.done ? -1.2 : -2.3;
      if (move === 'trick') up = i ? -0.5 : -2.6;
      if (move === 'jackpot') up = -2.7 + Math.sin(time * 16 + i) * 0.25, out = 0.4;
      if (move === 'whip') up = i ? -1.1 : -0.3;
      if (weak || dead) up = 0.2;
      o.rotation.x += (up - o.rotation.x) * ease(15, dt);
      o.rotation.z += (n * (out + k * 0.35) - o.rotation.z) * ease(12, dt);
    });
    this.cane.visible = !s.whip;

    // The machine comes out of the ground around him.
    const m = this.machine;
    m.visible = k > 0.03;
    m.scale.setScalar(Math.max(0.01, k));
    const rolling = !!s.reel || move === 'pull' || move === 'jackpot' || s.open > 0;
    this.reels.forEach((r, i) => {
      const map = (r.material as THREE.MeshBasicMaterial).map!;
      if (rolling) map.offset.y -= dt * (2.2 + i * 0.7);
      else map.offset.y += (Math.round(map.offset.y * 6) / 6 - map.offset.y) * ease(9, dt);
    });
    this.lever.rotation.x += ((a && !a.done ? 1.5 : 0) - this.lever.rotation.x) * ease(12, dt);
    this.plates.forEach((p, i) => {
      const on = s.turn > 0 && s.act === 2 ? 1 - s.turn / 3 > i / 5 : i >= 5 - s.plates;
      const size = p.scale.x + ((on ? 1 : 0.001) - p.scale.x) * ease(9, dt);
      p.scale.setScalar(size);
      p.visible = size > 0.05;
    });
    const open = s.open > 0;
    this.slot.color.set(open ? '#fff0a0' : '#ff8a1a').multiplyScalar(open ? 1.8 + Math.sin(time * 18) * 0.9 : 0.6 + s.pulse * 1.5);
    this.eyes.color.set(last ? '#ff3a2a' : '#ffe14d').multiplyScalar(weak || dead ? 0.15 : 2 + laugh * 0.8);

    // On his back it idles; when it counts it rises over his head and looks at everybody.
    const w = s.reel;
    this.up += ((w ? 1 : 0) - this.up) * ease(w ? 12 : 6, dt);
    const u = this.up;
    const o = this.wheel;
    const back = new THREE.Vector3(0, (2.35 + k * 0.4) * big + d.position.y, (-1.02 - k * 0.12) * big);
    const over = new THREE.Vector3(0, (4.9 + k * 0.2) * big + 0.9, 0);
    o.g.position.lerpVectors(back, over, u);
    // Upright on the back, towards the camera above.
    o.g.rotation.set(-0.62 * u, -g.rotation.y * u, w?.tipped ? Math.sin(time * 22) * 0.16 : 0, 'YXZ');
    o.g.scale.setScalar((1.5 * (1 - u) + 2 * u) * (1 + k * 0.4) * (dead ? 0.01 : 1) * (w?.field ? 1 + Math.abs(Math.sin(time * 14)) * 0.1 : 1));
    if (!w) this.idle += dt * (last ? 1.6 : 0.4);
    o.spin.rotation.z = w ? (w.a * Math.PI) / 3 : this.idle;
    o.m.color.setScalar(w ? (w.field ? 1 : 0.72) : 0.55);

    this.stars.visible = weak && !dead;
    this.stars.position.y = 4.3 * big;
    this.stars.rotation.y = time * 4;
    this.stars.scale.setScalar(big * 0.75);
    this.pole.visible = !!s.whip;
    if (s.whip) {
      this.pole.position.y = 0.6 + Math.max(0, 1 - s.whip.t) * 4;
      this.pole.rotation.y = -s.whip.a - g.rotation.y;
      this.pole.scale.setScalar(Math.min(1, 0.3 + s.whip.t));
    }
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const x of this.all) x.emissiveIntensity = 0.16 + (last ? 0.1 : 0) + this.flash * 0.9 + (s.pulse > 0 ? 0.8 + Math.sin(time * 50) * 0.6 : 0) + loaded * (0.5 + Math.sin(time * 40) * 0.2);
  }
}

/** One of his helpers: a clown that never got out of its box. */
export class JackFigure {
  readonly group = new THREE.Group();
  readonly head = this.group;
  private body = new THREE.Group();
  private top = new THREE.Group();
  private run = 0;
  private was = { x: 0, z: 0 };
  constructor() {
    this.group.add(this.body);
    const m = skin('#6a2fb0', { emissive: '#6a2fb0', emissiveIntensity: 0.3 });
    const gold = skin('#d99a1c', { metalness: 0.7, roughness: 0.3 });
    add(this.body, box(0.85, 0.72, 0.85, 0.07), m, 0, 0.38, 0);
    for (const y of [0.05, 0.72]) add(this.body, box(0.92, 0.09, 0.92, 0.03), gold, 0, y, 0);
    for (const s of [-1, 1]) add(this.body, new THREE.PlaneGeometry(0.4, 0.4), glow(s > 0 ? '#ffbe1a' : '#8dff5a', 1.1), 0, 0.38, s * 0.435, false).rotation.set(0, s > 0 ? 0 : Math.PI, Math.PI / 4);
    const lid = add(this.body, box(0.88, 0.07, 0.88, 0.03), m, 0, 1, -0.52);
    lid.rotation.x = -1.2;
    const t = this.top;
    t.position.y = 0.72;
    this.body.add(t);
    for (let k = 0; k < 4; k++) add(t, new THREE.TorusGeometry(0.2, 0.04, 6, 18).rotateX(Math.PI / 2), gold, 0, 0.08 + k * 0.12, 0);
    ball(t, 0.32, skin('#e8dfc8', { emissive: '#e8dfc8', emissiveIntensity: 0.2 }), 0, 0.78, 0);
    ball(t, 0.1, glow('#ff3a4a', 1.5), 0, 0.78, 0.33);
    for (const s of [-1, 1]) ball(t, 0.065, glow('#8dff5a', 2.2), s * 0.13, 0.9, 0.28), ball(t, 0.16, skin('#e0601c', { roughness: 1 }), s * 0.33, 0.84, -0.04);
    add(t, new THREE.TorusGeometry(0.15, 0.035, 6, 14, Math.PI).rotateZ(Math.PI), skin('#3a0508'), 0, 0.68, 0.28);
    add(t, new THREE.ConeGeometry(0.2, 0.5, 12), glow('#c46bff', 0.8), 0, 1.25, 0);
  }
  hit() {}
  update(f: Fighter, _b: Battle, _dt: number, time: number) {
    this.run += Math.hypot(f.x - this.was.x, f.z - this.was.z) * 3.4;
    this.was = { x: f.x, z: f.z };
    this.group.position.set(f.x, f.y, f.z);
    this.group.rotation.y = Math.PI / 2 - f.heading;
    const hop = Math.abs(Math.sin(this.run));
    this.body.position.y = hop * 0.35;
    const a = f.act;
    this.top.scale.y = a && !a.done ? 0.5 : a ? 1.7 : 1 + Math.sin(this.run * 2 + time * 5) * 0.14;
    this.top.rotation.set(a?.done ? 0.9 : Math.sin(time * 4 + f.who.id) * 0.14, 0, f.state !== 'free' ? Math.sin(time * 24) * 0.4 : Math.sin(time * 5) * 0.16);
  }
}
