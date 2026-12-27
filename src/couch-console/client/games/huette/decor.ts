import * as THREE from 'three';
import { ball, box, dice, limb, melt, painted, put, rod, tube, turned, V } from '../kutter/parts.ts';
import { P } from './food.ts';
import type { NightId } from './nights.ts';
import { deskOf } from './rooms.ts';
import type { Shift } from './sim.ts';

// What makes a special evening look like one, at first sight and from the sofa.

const { sin, cos, PI, floor, random } = Math;
export interface Decor {
  group: THREE.Group;
  tick: (s: Shift, t: number, dt: number) => void;
  /** How far away from the full light it is, 0 to 1. */
  dark: number;
}

const flat = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, W = 512) => {
  const map = painted(W, Math.round((W * h) / w), (g) => {
    g.scale(W / w, W / w);
    draw(g);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
};
/** Something that keeps coming down, everywhere in the house: petals or confetti. */
export function flakes(t: Shift, n: number, colors: string[], size: number, slow: number, outside = false) {
  const { w, d } = t.ground;
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size * 0.7), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), n);
  m.frustumCulled = false;
  const rnd = dice(9);
  const all = Array.from({ length: n }, (_, i) => {
    m.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    const at = { x: rnd() * w - 0.5, z: rnd() * d - 0.5 };
    // Along the four sides, but not in the soup.
    if (outside) Object.assign(at, i % 3 === 0 ? { z: -1.2 - rnd() * 5 } : i % 3 === 1 ? { x: -1.4 - rnd() * 4 } : { x: w + 0.6 + rnd() * 4 });
    return { ...at, at: rnd(), v: slow * (0.7 + rnd() * 0.6), s: rnd() * 6 };
  });
  const [o, up] = [new THREE.Object3D(), 4.2];
  return { m, tick: (time: number) => {
    all.forEach((p, i) => {
      const k = (p.at + time * p.v) % 1;
      o.position.set(p.x + sin(time * 1.3 + p.s) * 0.35, up * (1 - k), p.z + cos(time + p.s) * 0.2);
      o.rotation.set(time * 2 + p.s, p.s, time * 1.4);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  } };
}
const heart = (m: THREE.Material, r: number, x: number, y: number, z: number, to: THREE.Object3D) => {
  const s = new THREE.Shape();
  s.moveTo(0, -r);
  s.bezierCurveTo(-r * 1.7, r * 0.2, -r * 0.9, r * 1.3, 0, r * 0.45);
  s.bezierCurveTo(r * 0.9, r * 1.3, r * 1.7, r * 0.2, 0, -r);
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.35, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 2, curveSegments: 8 });
  return put(g, m, x, y, z, to);
};

export function dress(t: Shift, night: NightId): Decor {
  const { w, d } = t.ground;
  const group = new THREE.Group();
  const still = new THREE.Group();
  const truck = t.place.id === 'truck';
  // Its dining room goes around the kitchen, and nobody hangs anything in front of the dragon.
  const burg = t.place.id === 'burg';
  const door = t.door();
  const out = door.x > w / 2 ? 1 : -1;
  const dine: { x: number; z: number }[] = [];
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) if (t.floorAt(x, z) === 2 && (!burg || z >= 8)) dine.push({ x, z });
  const [x0, x1] = [Math.min(...dine.map((p) => p.x)), Math.max(...dine.map((p) => p.x))];
  const [z0, z1] = [Math.min(...dine.map((p) => p.z)), Math.max(...dine.map((p) => p.z))];
  const mid = (x0 + x1) / 2;
  const wall = burg ? 2.9 : mid;
  /** In front of the house, or on its low wall if the street rushes by there. */
  const front = truck ? { y: 0.45, z: d - 1, k: 0.8 } : { y: 0, z: d + 0.05, k: 0.85 };
  /** Along the back wall, in arcs from nail to nail. */
  const arcs = (step: number, each: (x: number, y: number, i: number) => void, nail?: (x: number, i: number) => void) => {
    const n = Math.round((w - 1.4) / step);
    const l = (w - 1.4) / n;
    for (let a = 0; a <= n; a++) nail?.(0.2 + a * l, a);
    for (let a = 0; a < n; a++) for (let i = 0; i < 9; i++) each(0.2 + (a + (i + 0.5) / 9) * l, 1.62 - 0.38 * (1 - (2 * (i + 0.5) / 9 - 1) ** 2), a * 9 + i);
  };
  const balloon = (x: number, y: number, z: number, color: string, shape: 'heart' | 'ball') => {
    const g = limb(group, x, y, z);
    if (shape === 'heart') heart(P(color, 0.25), 0.26, 0, 0, 0, g);
    else ball(0.27, P(color, 0.25), 0, 0, 0, g, 1, 1.18, 1);
    rod(0.008, 0.008, 1, P('#fffaf0'), 0, -0.75, 0, g, 4);
    return melt(g);
  };
  const ticks: Decor['tick'][] = [];
  const me: Decor = { group, dark: 0, tick: (s, time, dt) => ticks.forEach((f) => f(s, time, dt)) };
  const float = (list: THREE.Object3D[]) => ticks.push((_, time) => list.forEach((o, i) => o.rotation.set(sin(time * 0.9 + i) * 0.06, sin(time * 0.5 + i * 2) * 0.3, sin(time * 1.1 + i * 1.7) * 0.12)));

  if (night === 'hochzeit') {
    const [white, pink, rose, gold, leaf] = [P('#ffffff', 0.5), P('#ffb3cb', 0.6), P('#f0628f', 0.5), P('#e9b949', 0.3), P('#7fae6a')];
    arcs(2.6, (x, y, i) => ball(0.1 + (i % 3) * 0.015, [white, pink, rose, white][i % 4]!, x, y, 0.6, still), (x) => heart(rose, 0.24, x, 1.62, 0.6, still));
    // Through this arch they come in.
    const top = 2.15;
    const ring = Array.from({ length: 23 }, (_, i) => (i / 22) * PI);
    tube(ring.map((a) => V(door.x, 0.7 + sin(a) * (top - 0.7), door.z + cos(a) * 1.05)), 0.06, white, still);
    for (const s of [-1, 1]) rod(0.06, 0.06, 0.8, white, door.x, 0.4, door.z + s * 1.05, still);
    ring.forEach((a, i) => {
      const [y, z] = [0.7 + sin(a) * (top - 0.7), door.z + cos(a) * 1.05];
      ball(0.15 + (i % 3) * 0.03, [pink, white, rose][i % 3]!, door.x + (i % 2 ? 0.08 : -0.06), y, z, still);
      if (i % 2) ball(0.09, leaf, door.x - out * 0.14, y + 0.05, z + 0.1, still);
    });
    // Red carpet, as far as one can walk.
    for (let x = door.x + out; t.floorAt(x - out, door.z) === 2 || x === door.x + out || x === door.x; x -= out) {
      box(1.01, 0.02, 0.78, P('#d02f4c', 0.95), x, 0.015, door.z, still, 0.005);
      for (const s of [-1, 1]) box(1.01, 0.022, 0.07, gold, x, 0.017, door.z + s * 0.39, still, 0.005);
    }
    for (const s of t.tables) {
      const z = s.z - (s.seats === 4 ? 0 : 0.1);
      rod(0.07, 0.05, 0.16, P('#cfe9f2', 0.1), s.x, deskOf(s) + 0.08, z, still, 12);
      for (let i = 0; i < 6; i++) ball(0.08, [pink, white, rose][i % 3]!, s.x + cos(i * 1.05) * 0.09, deskOf(s) + 0.24 + (i % 2) * 0.06, z + sin(i * 1.05) * 0.09, still);
    }
    // Everybody may look at the cake. Only look.
    const cake = limb(group, mid, front.y, front.z);
    cake.scale.setScalar(front.k);
    rod(0.95, 0.95, 0.1, gold, 0, 0.05, 0, cake, 30);
    [[0.82, 0.34], [0.62, 0.32], [0.43, 0.3], [0.26, 0.24]].reduce((y, [r, h], i) => {
      rod(r!, r!, h!, i % 2 ? P('#ffd3e0') : white, 0, y + h! / 2, 0, cake, 30);
      const n = Math.round(r! * 17);
      for (let k = 0; k < n; k++) ball(0.055, i % 2 ? white : rose, cos((k / n) * 2 * PI) * r!, y + h!, sin((k / n) * 2 * PI) * r!, cake);
      return y + h!;
    }, 0.1);
    for (const s of [-1, 1]) {
      turned([[0, 0], [s < 0 ? 0.13 : 0.07, 0], [0.05, 0.2], [0, 0.22]], s < 0 ? white : P('#22222c'), cake, 14).position.set(s * 0.09, 1.3, 0);
      ball(0.06, P('#ffd9b8'), s * 0.09, 1.57, 0, cake);
    }
    melt(cake);
    float([[x0 - 0.4, '#f0628f'], [x0 + 0.25, '#ffffff'], [x1 - 0.2, '#ffb3cb'], [x1 + 0.4, '#f0628f'], [mid - 1.7, '#ffb3cb'], [mid + 1.7, '#f0628f']].map(([x, c], i) => balloon(x as number, front.y + 1.35 + (i % 2) * 0.35, front.z, c as string, 'heart')));
    const f = flakes(t, 90, ['#ffb3cb', '#ffffff', '#ff8cb0'], 0.13, 0.13);
    group.add(f.m);
    ticks.push((_, time) => f.tick(time));
    // The bouquet itself.
    const b = limb(group);
    for (let i = 0; i < 9; i++) ball(0.1, [pink, white, rose][i % 3]!, cos(i * 2.4) * 0.13 * (i ? 1 : 0), 0.1 + (i % 3) * 0.03, sin(i * 2.4) * 0.13 * (i ? 1 : 0), b);
    put(new THREE.ConeGeometry(0.13, 0.32, 10), leaf, 0, -0.1, 0, b).rotation.x = PI;
    melt(b);
    ticks.push((s, time) => {
      const q = s.bouquet;
      b.visible = !!q;
      if (!q) return;
      b.position.set(q.x + (q.tx - q.x) * q.t, 1.2 * (1 - q.t) + 0.3 + 8 * q.t * (1 - q.t), q.z + (q.tz - q.z) * q.t);
      b.rotation.set(time * 5, time * 3, 0);
      b.scale.setScalar(1.7);
    });
  }

  if (night === 'geburtstag') {
    const paint = ['#ff5a47', '#ffc928', '#35b8e0', '#6cc04a', '#ff5fb0'];
    const all = paint.map((c) => P(c, 0.6));
    const [white, brown, icing] = [P('#ffffff', 0.5), P('#8a4a26', 0.8), P('#ff9ab8', 0.5)];
    arcs(2.4, (x, y, i) => {
      const o = put(new THREE.ConeGeometry(0.17, 0.34, 3), all[i % 5]!, x, y - 0.12, 0.6, still);
      o.rotation.set(PI, 0, 0);
      o.scale.z = 0.15;
    }, (x, i) => {
      for (let k = 0; k < 3; k++) ball(0.17, all[(i + k) % 5]!, x + (k - 1) * 0.15, 1.72 + (k % 2) * 0.16, 0.62, still, 1, 1.15, 1);
    });
    const rnd = dice(5);
    for (const s of t.tables) {
      // Streamers and a bit of everything.
      for (let i = 0; i < 9; i++) box(0.05, 0.008, 0.035, all[i % 5]!, s.x + (rnd() - 0.5) * 0.7, deskOf(s) + 0.012, s.z + (rnd() - 0.5) * (s.seats === 4 ? 1.1 : 0.5), still, 0.002).rotation.y = rnd() * 3;
      rod(0.06, 0.05, 0.13, all[s.no % 5]!, s.x, deskOf(s) + 0.07, s.z - 0.06, still, 12);
      rod(0.01, 0.01, 0.2, white, s.x + 0.02, deskOf(s) + 0.17, s.z - 0.06, still, 5).rotation.z = -0.3;
    }
    // What was brought along, and nobody may open yet.
    const pile = limb(group, wall, front.y, front.z);
    pile.scale.setScalar(front.k);
    ([[-0.75, 0, 0.62, 0.55, 0], [0.05, 0, 0.8, 0.72, 2], [0.85, 0, 0.55, 0.42, 3], [0.1, 0.72, 0.5, 0.4, 4], [-0.72, 0.55, 0.4, 0.3, 1]] as const).forEach(([x, y, l, h, c], i) => {
      const o = limb(pile, x, y, 0);
      o.rotation.y = (i % 2 ? -1 : 1) * 0.2;
      box(l, h, l, all[c]!, 0, h / 2, 0, o, 0.03);
      const ribbon = all[(c + 1) % 5]!;
      box(l + 0.015, h + 0.015, 0.09, ribbon, 0, h / 2, 0, o, 0.01);
      box(0.09, h + 0.015, l + 0.015, ribbon, 0, h / 2, 0, o, 0.01);
      for (const s of [-1, 1]) ball(0.09, ribbon, s * 0.09, h + 0.06, 0, o, 1.2, 0.7, 0.6);
    });
    melt(pile);
    float([x0 - 0.4, x0 + 0.25, x1 - 0.2, x1 + 0.4, wall - 1.8, wall + 1.8].map((x, i) => balloon(x, front.y + 1.35 + (i % 2) * 0.35, front.z, paint[i % 5]!, 'ball')));
    const f = flakes(t, 70, paint, 0.11, 0.14);
    group.add(f.m);
    ticks.push((_, time) => f.tick(time));
    // The cake: with a trolley under it while it waits, without one in somebody's arms.
    const cake = limb(group);
    rod(0.42, 0.42, 0.03, white, 0, 0.015, 0, cake, 26);
    [[0.35, 0.2], [0.24, 0.17]].reduce((y, [r, h], i) => {
      rod(r!, r!, h!, i ? icing : brown, 0, y + h! / 2, 0, cake, 26);
      rod(r! + 0.015, r! + 0.015, 0.05, i ? white : icing, 0, y + h!, 0, cake, 26);
      const n = i ? 9 : 13;
      for (let k = 0; k < n; k++) ball(0.04, all[k % 5]!, cos((k / n) * 2 * PI) * r!, y + h! + 0.03, sin((k / n) * 2 * PI) * r!, cake);
      return y + h!;
    }, 0.03);
    const fire = new THREE.MeshBasicMaterial({ color: '#ffb52e', toneMapped: false });
    for (let k = 0; k < 7; k++) {
      const [x, z] = k ? [cos(k * 1.05) * 0.15, sin(k * 1.05) * 0.15] : [0, 0];
      rod(0.016, 0.016, 0.15, all[k % 5]!, x, 0.5, z, cake, 6);
      ball(0.028, fire, x, 0.61, z, cake, 1, 1.6, 1);
    }
    melt(cake);
    const cart = limb(group);
    box(0.85, 0.04, 0.65, white, 0, 0.5, 0, cart, 0.02);
    box(0.8, 0.03, 0.6, all[2]!, 0, 0.2, 0, cart, 0.02);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      rod(0.02, 0.02, 0.46, P('#c9d2da', 0.3), a * 0.37, 0.28, b * 0.27, cart, 6);
      ball(0.045, P('#22222c'), a * 0.37, 0.045, b * 0.27, cart);
    }
    melt(cart);
    // The other way it can end.
    const mess = limb(group);
    for (let i = 0; i < 12; i++) ball(0.1 + rnd() * 0.12, [brown, icing, white][i % 3]!, (rnd() - 0.5) * 0.8, 0.02, (rnd() - 0.5) * 0.8, mess, 1.3, 0.35, 1.1);
    for (let k = 0; k < 4; k++) rod(0.016, 0.016, 0.15, all[k]!, (rnd() - 0.5) * 0.6, 0.09, (rnd() - 0.5) * 0.6, mess, 6).rotation.set(1.3, k, 0.4);
    melt(mess);
    ticks.push((s, time) => {
      const y = s.party!;
      const by = y.cake?.by;
      const at = y.cake ?? y;
      cake.visible = !!y.cake || y.end === 'heil';
      cart.visible = cake.visible && !by;
      mess.visible = y.end === 'platt';
      mess.position.set(y.x, 0, y.z);
      cart.position.set(at.x, 0, at.z);
      if (by) {
        // It wobbles, and that is all it does. Usually.
        const l = Math.min(1, Math.hypot(by.vx, by.vz));
        cake.position.set(by.x + cos(by.heading) * 0.5, 0.72, by.z + sin(by.heading) * 0.5);
        cake.rotation.set(sin(time * 9) * 0.07 * l, -by.heading, sin(time * 7) * 0.09 * l);
      } else {
        cake.position.set(at.x, 0.52, at.z);
        cake.rotation.set(0, 0, 0);
      }
    });
  }

  if (night === 'fussball') {
    const [red, blue, white] = [P('#e0322a', 0.6), P('#2a62d8', 0.6), P('#fffaf0', 0.7)];
    // The dining room is a pitch.
    const line = (a: number, b: number, x: number, z: number) => box(a, 0.012, b, white, x, 0.01, z, still, 0.002);
    const mz = (z0 + z1) / 2;
    for (const z of [z0 - 0.35, z1 + 0.35]) line(x1 - x0 + 0.76, 0.07, mid, z);
    for (const x of [x0 - 0.35, x1 + 0.35, mid]) line(0.07, z1 - z0 + 0.76, x, mz);
    const ring = put(new THREE.RingGeometry(1.25, 1.33, 40).rotateX(-PI / 2), white, mid, 0.017, mz, still);
    ring.castShadow = false;
    arcs(3, (x, y, i) => {
      const o = put(new THREE.ConeGeometry(0.17, 0.34, 3), i % 2 ? red : blue, x, y - 0.12, 0.6, still);
      o.rotation.set(PI, 0, 0);
      o.scale.z = 0.15;
    });
    for (const s of t.tables) for (const k of [-1, 1]) {
      // A flag for each club, so that nobody feels left out.
      rod(0.012, 0.012, 0.4, white, s.x + k * 0.08, deskOf(s) + 0.2, s.z - 0.05, still, 5).rotation.z = -k * 0.25;
      box(0.2, 0.13, 0.015, k < 0 ? red : blue, s.x + k * 0.22, deskOf(s) + 0.35, s.z - 0.05, still, 0.004);
    }
    // The match itself, live.
    const [W, H] = [448, 208];
    const map = painted(W, H, () => {});
    const g = (map.image as HTMLCanvasElement).getContext('2d')!;
    const screen = limb(group, wall, 1.62, 0.62);
    box(4.5, 2.2, 0.12, P('#17131c', 0.4), 0, 0, -0.08, screen, 0.06);
    const pic = put(new THREE.PlaneGeometry(4.3, 2), new THREE.MeshBasicMaterial({ map, toneMapped: false }), 0, 0, 0, screen);
    pic.castShadow = false;
    screen.rotation.x = -0.42;
    let last = -1;
    ticks.push((s, time) => {
      const m = s.match!;
      if (floor(time * 12) === last) return;
      last = floor(time * 12);
      const side = m.side === 'rot' ? 1 : -1;
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#3fa04a' : '#48b054';
        g.fillRect((i * W) / 8, 0, W / 8 + 1, H);
      }
      g.strokeStyle = '#ffffffc0';
      g.lineWidth = 4;
      g.strokeRect(10, 44, W - 20, H - 54);
      g.beginPath();
      g.moveTo(W / 2, 44);
      g.lineTo(W / 2, H - 10);
      g.moveTo(W / 2 + 30, 122);
      g.arc(W / 2, 122, 30, 0, 7);
      g.stroke();
      for (const x of [10, W - 60]) g.strokeRect(x, 82, 50, 80);
      const dot = (x: number, y: number, r: number, c: string) => {
        g.fillStyle = c;
        g.strokeStyle = '#13271f';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
        g.stroke();
      };
      const kick = m.kick !== null || m.cheer > 0;
      for (let i = 0; i < 12; i++) {
        const [k, a] = [i % 2 ? 1 : -1, floor(i / 2)];
        const x = kick ? W / 2 + side * 60 + a * 13 * k : W * (0.2 + a * 0.12) + sin(time * 0.8 + i * 2) * 34;
        const y = kick ? 62 + (i % 6) * 24 : 64 + ((a * 53 + i * 17) % 118) + cos(time + i) * 14;
        dot(x, y - (m.cheer > 0 && (k < 0) === (m.side === 'rot') ? Math.abs(sin(time * 9 + i)) * 14 : 0), 9, k < 0 ? '#ff4a3a' : '#3a7aff');
      }
      if (m.kick !== null) dot(W / 2 + side * (120 + (m.kick > 2.7 ? (m.kick - 2.7) * 170 : 0)), 122, 7, '#fff');
      else dot(W / 2 + sin(time * 0.9) * 150, 122 + sin(time * 1.7) * 52, 6, '#fff');
      g.fillStyle = '#13271f';
      g.fillRect(0, 0, W, 36);
      g.font = '700 26px "Figtree Variable", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ff7a6a';
      g.fillText('FRIKADELLE', 100, 19);
      g.fillStyle = '#8ab4ff';
      g.fillText('SENF', W - 80, 19);
      g.fillStyle = '#fff';
      g.fillText(`${m.rot} : ${m.blau}`, W / 2 + 20, 19);
      const text = m.cheer > 0 ? 'TOOOR!' : m.kick !== null ? 'ELFMETER!' : '';
      if (text && floor(time * 5) % 3) {
        g.font = '900 76px "Figtree Variable", sans-serif';
        g.lineWidth = 14;
        g.strokeStyle = '#13271f';
        g.strokeText(text, W / 2, 124);
        g.fillStyle = m.side === 'rot' ? '#ff5a47' : '#6aa0ff';
        g.fillText(text, W / 2, 124);
      }
      map.needsUpdate = true;
    });
    // A ball for giants, and the goal that goes with it.
    const b = limb(group, mid + 2.2, front.y + 0.55 * front.k, front.z);
    b.scale.setScalar(front.k);
    ball(0.55, P('#ffffff', 0.35), 0, 0, 0, b);
    const phi = (1 + Math.sqrt(5)) / 2;
    for (const [a, c] of [[1, phi], [-1, phi], [1, -phi], [-1, -phi]] as const) for (const v of [V(0, a, c), V(a, c, 0), V(c, 0, a)]) {
      const n = v.normalize();
      const o = put(new THREE.CircleGeometry(0.17, 5), P('#17131c'), n.x * 0.553, n.y * 0.553, n.z * 0.553, b);
      o.lookAt(b.localToWorld(n.clone().multiplyScalar(3)));
    }
    melt(b);
    ticks.push((s, time) => {
      b.rotation.y = time * 0.5;
      b.position.y = front.y + 0.55 * front.k + (s.match!.cheer > 0 ? Math.abs(sin(time * 8)) * 0.4 : 0);
    });
    const goal = limb(still, mid - 2, front.y, front.z);
    goal.scale.setScalar(front.k);
    for (const k of [-1, 1]) rod(0.05, 0.05, 1, white, k * 1.1, 0.5, 0, goal, 8);
    rod(0.05, 0.05, 2.2, white, 0, 1, 0, goal, 8).rotation.z = PI / 2;
    for (let i = 1; i < 9; i++) rod(0.012, 0.012, 1, white, -1.1 + i * 0.245, 0.5, -0.12, goal, 4);
    for (let i = 1; i < 5; i++) rod(0.012, 0.012, 2.2, white, 0, i * 0.2, -0.12, goal, 4).rotation.z = PI / 2;
    float([[x0 - 0.4, '#e0322a'], [x0 + 0.2, '#e0322a'], [x1 - 0.2, '#2a62d8'], [x1 + 0.4, '#2a62d8']].map(([x, c], i) => balloon(x as number, front.y + 1.3 + (i % 2) * 0.35, front.z, c as string, 'ball')));
    const rain = { rot: flakes(t, 130, ['#e0322a', '#ffffff', '#ff7a6a'], 0.15, 0.4), blau: flakes(t, 130, ['#2a62d8', '#ffffff', '#7aa6ff'], 0.15, 0.4) };
    for (const k of ['rot', 'blau'] as const) {
      group.add(rain[k].m);
      ticks.push((s, time) => {
        rain[k].m.visible = s.match!.cheer > 0 && s.match!.side === k;
        if (rain[k].m.visible) rain[k].tick(time);
      });
    }
  }

  if (night === 'amt') {
    const [orange, white, steel] = [P('#ff7a1f', 0.6), P('#fffaf0', 0.6), P('#8d979d', 0.5)];
    // Tape around everything. Better safe than sorry.
    const tape = (long: number, x: number, y: number, z: number, turn = 0, lean = 0) => {
      const o = flat(long, 0.24, (g) => {
        g.fillStyle = '#ffd21f';
        g.fillRect(0, 0, long, 1);
        g.fillStyle = '#17131c';
        for (let i = -1; i < long * 4; i++) {
          g.beginPath();
          g.moveTo(i * 0.4, 0.24);
          g.lineTo(i * 0.4 + 0.2, 0.24);
          g.lineTo(i * 0.4 + 0.34, 0);
          g.lineTo(i * 0.4 + 0.14, 0);
          g.fill();
        }
      }, 2048);
      (o.material as THREE.Material).side = THREE.DoubleSide;
      o.position.set(x, y, z);
      o.rotation.set(turn, 0, lean);
      group.add(o);
    };
    tape(w - 0.6, w / 2 - 0.5, 1.4, 0.53);
    tape(w, w / 2 - 0.5, 0.47, d - 1, -PI / 2);
    // Which way it goes, and that it is official.
    const sign = flat(3.7, 1.05, (g) => {
      g.fillStyle = '#fffaf0';
      g.fillRect(0, 0, 3.7, 1.05);
      g.lineWidth = 0.09;
      g.strokeStyle = '#c4241a';
      g.strokeRect(0.1, 0.1, 3.5, 0.85);
      g.fillStyle = '#c4241a';
      g.textAlign = 'center';
      g.font = '900 .5px "Figtree Variable", sans-serif';
      g.fillText('KONTROLLE', 1.85, 0.6);
      g.font = '700 .2px "Figtree Variable", sans-serif';
      g.fillText('Bitte unauffällig verhalten', 1.85, 0.84);
    });
    sign.position.set(wall, 1.5, 0.66);
    sign.rotation.set(-0.4, 0, -0.04);
    group.add(sign);
    const cone = (x: number, y: number, z: number, k = 1) => {
      const o = limb(still, x, y, z);
      o.scale.setScalar(k);
      box(0.5, 0.06, 0.5, orange, 0, 0.03, 0, o, 0.02);
      put(new THREE.ConeGeometry(0.2, 0.62, 16), orange, 0, 0.36, 0, o);
      rod(0.1, 0.135, 0.13, white, 0, 0.36, 0, o, 16);
    };
    for (const k of [-1, 1]) cone(door.x + out * 0.95, 0, door.z + k * 0.95, 1.1);
    for (const x of [mid - 3, mid - 2.35, mid + 2.35, mid + 3]) cone(x, front.y, front.z, 1.15 * front.k);
    // Their car, parked where nobody else may.
    const van = limb(group, mid, truck ? 0.4 : 0, front.z + (truck ? 0 : 0.1));
    van.scale.setScalar(truck ? 0.72 : 0.95);
    box(3.1, 0.75, 1, white, 0, 0.62, 0, van, 0.15);
    box(2.1, 0.5, 0.9, P('#bfe0ee', 0.15), -0.2, 1.15, 0, van, 0.15);
    box(1.9, 0.08, 0.86, white, -0.2, 1.42, 0, van, 0.04);
    for (const x of [-0.95, 0.95]) for (const z of [-0.45, 0.45]) rod(0.27, 0.27, 0.16, P('#22282e'), x, 0.28, z, van, 18).rotation.x = PI / 2;
    for (const k of [-1, 1]) ball(0.09, P('#fff3b0', 0.2), 1.54, 0.6, k * 0.3, van);
    const name = flat(2.7, 0.42, (g) => {
      g.fillStyle = '#1f5aa8';
      g.fillRect(0, 0, 2.7, 0.42);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = '900 .33px "Figtree Variable", sans-serif';
      g.fillText('ORDNUNGSAMT', 1.35, 0.33);
    });
    name.position.set(0, 0.68, 0.515);
    name.rotation.x = -0.12;
    van.add(name);
    const lamp = new THREE.MeshStandardMaterial({ color: '#ff9a1f', emissive: '#ff8a00', emissiveIntensity: 1 });
    const bar = limb(van, -0.2, 1.56, 0);
    for (const k of [-1, 1]) rod(0.13, 0.15, 0.2, lamp, k * 0.5, 0, 0, bar, 14);
    rod(0.03, 0.03, 1, steel, 0, -0.07, 0, bar, 6).rotation.z = PI / 2;
    // On and off, on and off. It is not even an emergency.
    ticks.push((_, time) => (lamp.emissiveIntensity = floor(time * 3) % 2 ? 3 : 0.1));
  }

  if (night === 'strom') {
    const wax = P('#fff3d6', 0.6);
    const flame = new THREE.MeshBasicMaterial({ color: '#ffd070', toneMapped: false });
    const halo = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, map: painted(128, 128, (g) => {
      const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      r.addColorStop(0, 'rgb(255 170 70 / .85)');
      r.addColorStop(0.35, 'rgb(255 130 40 / .3)');
      r.addColorStop(1, 'rgb(255 110 20 / 0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }) });
    const lights: { o: THREE.Object3D; h: THREE.Mesh; k: number }[] = [];
    const candle = (x: number, y: number, z: number, r: number) => {
      rod(0.05, 0.055, 0.2, wax, x, y + 0.1, z, still, 10);
      const o = put(new THREE.SphereGeometry(0.05, 10, 8), flame, x, y + 0.27, z, group);
      o.scale.y = 1.8;
      const h = put(new THREE.PlaneGeometry(r, r).rotateX(-PI / 2), halo, x, y + 0.03, z, group);
      o.castShadow = h.castShadow = h.receiveShadow = false;
      lights.push({ o, h, k: x * 3 + z });
    };
    for (const s of t.tables) candle(s.x, deskOf(s), s.z - (s.row ? 0.25 : 0), 3.4);
    candle(door.x, 1.05, door.z + 0.56, 2.6);
    const desk = t.desk();
    candle(desk.x + 0.4, 0.68, desk.z + 0.25, 2.4);
    const f = t.fuse!;
    // The box itself always shows where it is.
    const eye = new THREE.MeshBasicMaterial({ color: '#ff3a2a', toneMapped: false });
    put(new THREE.SphereGeometry(0.1, 12, 10), eye, f.x, 1.75, f.z, group).castShadow = false;
    ticks.push((s, time, dt) => {
      me.dark += ((s.dark() ? 1 : 0) - me.dark) * Math.min(1, dt * 9);
      for (const { o, h, k } of lights) {
        const x = 1 + sin(time * 11 + k) * 0.08 + sin(time * 17 + k * 2) * 0.07;
        o.scale.set(x, 1.8 * x, x);
        h.scale.setScalar(x * (0.55 + 0.45 * me.dark));
      }
      eye.color.set(s.dark() ? (floor(time * 4) % 2 ? '#ff3a2a' : '#5a0f0a') : '#4be06a');
      if (s.dark() && random() < dt * 1.5) me.dark = 0.72;
    });
  }
  group.add(melt(still));
  return me;
}
