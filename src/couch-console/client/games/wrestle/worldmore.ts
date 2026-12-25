import * as THREE from 'three';
import { BALL_WARN, FLIP_EVERY } from './arenas.ts';
import { add, box, dice, mat, picture, stripes, waves, type Around, type Look, type Make } from './kit.ts';

// Ship, cake, tree house and pinball.

export const MORE_LOOKS: Record<string, Look> = {
  schiff: { sky: ['#2f86c9', '#ffe3b8'], sun: '#fff0cf', from: [-8, 17, 9], ground: '#4fb0b8', splash: '#e8fbff', pitch: 0.5 },
  torte: { sky: ['#ff9fc4', '#fff0dc'], sun: '#fff6e6', from: [-7, 18, 8], ground: '#ffc9b0', splash: '#8a5236', pitch: 0.55 },
  baum: { sky: ['#5fb0d8', '#e6f5c8'], sun: '#fff2c4', from: [-9, 18, 8], ground: '#6fa850', splash: '#8fd05a', pitch: 0.54 },
  flipper: { sky: ['#1a1238', '#4a2a7c'], sun: '#fff0ff', from: [-6, 18, 8], ground: '#5a4ab0', splash: '#ffe14a', pitch: 0.62 },
};

const planks = (colors: string[], n: number, seam: string, across = false) => picture(across ? 128 : 512, across ? 512 : 128, (c) => {
  const r = dice(n * 7 + 3);
  for (let i = 0; i < n; i++) {
    const w = 512 / n;
    const at = (a: number, b: number): [number, number, number, number] => (across ? [0, a, 128, b] : [a, 0, b, 128]);
    c.fillStyle = colors[Math.floor(r() * colors.length)]!;
    c.fillRect(...at(i * w, w + 1));
    c.fillStyle = seam;
    c.fillRect(...at(i * w, 3));
  }
});
const glow = (color: string, strong = 1) => mat(color, { emissive: color, emissiveIntensity: strong });

export const MORE_MAKE: Record<string, Make> = {
  bar(g, b) {
    const steel = mat('#d9dde6', { metalness: 0.3, roughness: 0.35 });
    for (const y of [-0.05, -0.45]) add(g, box(b.hx * 2, 0.14, 0.14, 0.06), y > -0.1 ? mat('#ffffff', { map: stripes('#ffc928', '#26262e', 24) }) : steel, 0, y, 0);
    for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(0.09, 0.09, b.h, 8), steel, (i / 4 - 0.5) * (b.hx * 2 - 0.2), -b.h / 2, 0);
  },

  board(g, b) {
    const paint = mat(b.z < 0 ? '#1d7f7a' : '#e8662e', { roughness: 0.55 });
    for (const y of [-0.12, -0.44]) add(g, box(b.hx * 2, 0.22, 0.12, 0.05), paint, 0, y, 0);
    for (let i = 0; i < 5; i++) add(g, box(0.16, b.h, 0.2, 0.05), mat('#fffdf6'), (i / 4 - 0.5) * (b.hx * 2 - 0.2), -b.h / 2, 0);
  },

  deck(g, b) {
    const wood = mat('#ffffff', { map: planks(['#d9a566', '#cf9857', '#e0b078', '#c68e50'], 14, '#8a5a30', true) });
    const hull = mat('#8a4a30', { roughness: 0.6 });
    const band = mat('#ffc928', { roughness: 0.5 });
    add(g, new THREE.BoxGeometry(b.hx * 2, 0.4, b.hz * 2), [hull, hull, wood, hull, hull, hull], 0, -0.2, 0);
    // The hull gets narrower towards the water.
    const lower = new THREE.BoxGeometry(b.hx * 2, 3.6, b.hz * 2);
    const p = lower.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * 0.9, p.getY(i), p.getZ(i) * 0.75);
    lower.computeVertexNormals();
    add(g, lower, hull, 0, -2.1, 0);
    for (const s of [-1, 1]) {
      add(g, box(b.hx * 2 + 0.1, 0.22, 0.2, 0.06), band, 0, -0.5, s * (b.hz + 0.02));
      for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.34, 0.34, 0.7, 14).rotateX(Math.PI / 2), mat('#2b2d38'), (i / 5 - 0.5) * b.hx * 1.6, -1.15, s * (b.hz - 0.05));
    }
    // The bow, and what sticks out of it.
    const bow = new THREE.CylinderGeometry(b.hz, b.hz * 0.6, 3.8, 3, 1);
    const front = add(g, bow, hull, b.hx + b.hz * 0.12, -2.35, 0);
    front.rotation.y = Math.PI / 2;
    front.scale.set(1.1, 1, 0.55);
    add(g, new THREE.CylinderGeometry(0.12, 0.26, 7, 12).rotateZ(-Math.PI / 2 + 0.25), mat('#a8703c'), b.hx + 4, 0, 0);
  },
  poop(g, b) {
    const wood = mat('#ffffff', { map: planks(['#c98f52', '#bf8446', '#d49c60'], 14, '#7d4f2a', true) });
    const side = mat('#a85838', { roughness: 0.6 });
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [side, side, wood, side, side, side], 0, -b.h / 2, 0);
    const gold = mat('#ffc928', { roughness: 0.45 });
    add(g, box(0.16, 0.16, b.hz * 2, 0.05), gold, b.hx, -0.06, 0);
    for (const z of [-0.6, -0.2, 0.2, 0.6]) add(g, box(0.06, 0.6, 0.7, 0.05), glow('#ffd86a', 0.5), b.hx + 0.01, -0.62, z * b.hz, false);
    // Lanterns at the stern.
    for (const s of [-1, 1]) {
      add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8), gold, -b.hx - 0.1, 0.6, s * (b.hz - 0.4));
      add(g, new THREE.SphereGeometry(0.3, 14, 10), glow('#ffe08a', 0.9), -b.hx - 0.1, 1.5, s * (b.hz - 0.4));
    }
  },
  mast(g, b) {
    // The top of the block is high above the picture.
    const wood = mat('#a8703c');
    add(g, new THREE.CylinderGeometry(b.hx * 0.7, b.hx, b.h, 16), wood, 0, -b.h / 2, 0);
    add(g, new THREE.CylinderGeometry(b.hx + 0.12, b.hx + 0.2, 0.4, 16), mat('#ffc928'), 0, -b.h + 0.2, 0);
    // Rolled up, so that nobody is hidden behind it.
    add(g, new THREE.CylinderGeometry(0.16, 0.16, 11, 10).rotateX(Math.PI / 2), wood, 0.4, -b.h + 7, 0);
    for (let i = -4; i <= 4; i++) add(g, new THREE.SphereGeometry(0.6, 12, 10), mat(i % 2 ? '#ff5a47' : '#fffdf6'), 0.4, -b.h + 7.3, i * 1.1);
  },
  rail(g, b) {
    const wood = mat('#8a4a30');
    add(g, box(b.hx * 2, 0.16, 0.34, 0.06), mat('#ffc928', { roughness: 0.5 }), 0, -0.08, 0);
    const n = Math.max(3, Math.round(b.hx * 2 / 0.7));
    for (let i = 0; i < n; i++) add(g, new THREE.CylinderGeometry(0.09, 0.12, b.h - 0.1, 8), wood, (i / (n - 1) - 0.5) * (b.hx * 2 - 0.25), -b.h / 2, 0);
  },

  cake(g, b) {
    const [dough, cream, drip] = b.top > 2 ? ['#ff9fc4', '#fbe9b4', '#ff6f9f'] : b.top > 1 ? ['#ffe08a', '#ffa3c4', '#e8508a'] : ['#c98552', '#a9dcc6', '#7a4326'];
    add(g, new THREE.CylinderGeometry(b.hx, b.hx, b.h, 56), mat(dough!), 0, -b.h / 2, 0);
    add(g, new THREE.CylinderGeometry(b.hx + 0.03, b.hx + 0.03, 0.3, 56), mat(cream!, { roughness: 0.45 }), 0, -0.145, 0);
    add(g, new THREE.CylinderGeometry(b.hx + 0.02, b.hx + 0.02, 0.18, 56), mat(cream!), 0, -b.h * 0.62, 0);
    // The icing runs down the side.
    const r = dice(Math.round(b.hx * 10) + 5);
    const n = Math.round(b.hx * 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const long = 0.15 + r() * Math.min(0.6, b.h * 0.35);
      add(g, new THREE.CapsuleGeometry(0.2, long, 4, 10), mat(drip!, { roughness: 0.3 }), Math.cos(a) * b.hx, -0.25 - long / 2, Math.sin(a) * b.hx, false);
    }
    // Sprinkles lie flat; one can walk over them.
    const colors = ['#ff5a47', '#4f97ff', '#ffc928', '#5fc46a', '#ff8cc0'];
    for (let i = 0; i < b.hx * 7; i++) {
      const a = r() * Math.PI * 2;
      const d = b.hx * (0.35 + 0.6 * r());
      add(g, new THREE.CapsuleGeometry(0.05, 0.22, 3, 6).rotateZ(Math.PI / 2).rotateY(r() * 6), mat(colors[i % 5]!), Math.cos(a) * d, 0.03, Math.sin(a) * d, false);
    }
  },

  plank(g, b) {
    const top = mat('#ffffff', { map: planks(['#d9b077', '#cfa468', '#e2bd88', '#c4985a'], 11, '#86602f') });
    const side = mat('#8a5f38');
    add(g, new THREE.CylinderGeometry(b.hx, b.hx, b.h, 40), [side, top, side], 0, -b.h / 2, 0);
    // A rope around it, low enough to step over, shows where it ends.
    add(g, new THREE.TorusGeometry(b.hx - 0.05, 0.1, 8, 48).rotateX(Math.PI / 2), mat('#ffe3a8'), 0, 0, 0);
    if (!b.x) return;
    // The side ones sit on trees of their own.
    const bark = mat('#7d5535');
    add(g, new THREE.CylinderGeometry(1.1, 1.7, 26, 12), bark, 0, -13.4, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const beam = add(g, new THREE.CylinderGeometry(0.16, 0.16, b.hx * 1.05, 8), bark, Math.cos(a) * b.hx * 0.48, -1.7, Math.sin(a) * b.hx * 0.48);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * b.hx * 0.7, 2.3, Math.sin(a) * b.hx * 0.7).normalize());
    }
  },
  bridge(g, b) {
    const n = Math.round(b.hx * 2 / 0.5);
    const woods = ['#c98f52', '#b87e42', '#d6a064'].map((c) => mat(c));
    for (let i = 0; i < n; i++) add(g, box(0.42, 0.12, b.hz * 2, 0.04), woods[i % 3]!, ((i + 0.5) / n - 0.5) * b.hx * 2, -0.05, 0);
    const rope = mat('#ffe3a8');
    for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.07, 0.07, b.hx * 2, 8).rotateZ(Math.PI / 2), rope, 0, 0, s * (b.hz - 0.04));
  },
  trunk(g, b) {
    const bark = mat('#7d5535', { flatShading: true });
    add(g, new THREE.CylinderGeometry(b.hx * 0.85, b.hx, b.h, 11), bark, 0, -b.h / 2, 0);
    add(g, new THREE.CylinderGeometry(b.hx, b.hx * 1.9, 26, 11), bark, 0, -b.h - 13.4, 0);
    // A door for the squirrel.
    add(g, new THREE.CircleGeometry(0.34, 18), mat('#3a2418'), 0, -b.h + 2.4, b.hx + 0.03, false);
  },

  table(g, b, ticks) {
    const [w, h] = [1024, Math.round((1024 * b.hz) / b.hx)];
    const top = mat('#ffffff', { roughness: 0.4, map: picture(w, h, (c) => {
      c.fillStyle = '#2b2f8f';
      c.fillRect(0, 0, w, h);
      // Rays from the drain.
      for (let i = 0; i < 24; i++) {
        c.fillStyle = i % 2 ? '#3a3fae' : '#2b2f8f';
        c.beginPath();
        c.moveTo(w / 2, h);
        c.arc(w / 2, h, w, Math.PI + (i / 24) * Math.PI, Math.PI + ((i + 1) / 24) * Math.PI);
        c.fill();
      }
      c.fillStyle = '#ffe14a';
      for (const [x, y, r] of [[0.13, 0.5, 40], [0.87, 0.5, 40], [0.5, 0.52, 58]] as const) {
        c.beginPath();
        for (let i = 0; i < 10; i++) c.lineTo(x * w + Math.cos((i / 10) * Math.PI * 2 - Math.PI / 2) * (i % 2 ? r * 0.42 : r), y * h + Math.sin((i / 10) * Math.PI * 2 - Math.PI / 2) * (i % 2 ? r * 0.42 : r));
        c.fill();
      }
      // Where one can fall off.
      c.fillStyle = '#ff5a8f';
      for (const [x, y, sx, sy] of [[0.5, 0.97, 0.12, 0.03], [0.01, 0.5, 0.01, 0.09], [0.99, 0.5, 0.01, 0.09], [0.05, 0.015, 0.05, 0.015], [0.95, 0.015, 0.05, 0.015]] as const) c.fillRect((x - sx) * w, (y - sy) * h, sx * 2 * w, sy * 2 * h);
    }) });
    const side = mat('#d63f6e', { roughness: 0.4 });
    add(g, new THREE.BoxGeometry(b.hx * 2, b.h, b.hz * 2), [side, side, top, side, side, side], 0, -b.h / 2, 0);
    // Little lamps along the edge, one after the other.
    const lamps = Array.from({ length: 18 }, (_, i) => add(g, new THREE.SphereGeometry(0.16, 10, 8), glow('#ffe14a'), (i / 17 - 0.5) * (b.hx * 2 - 0.6), -0.7, b.hz + 0.04, false).material as THREE.MeshStandardMaterial);
    ticks.push((_f, _dt, t) => lamps.forEach((m, i) => (m.emissiveIntensity = (i + Math.floor(t * 7)) % 3 ? 0.2 : 1.6)));
  },
  band(g, b) {
    add(g, box(b.hx * 2, b.h, b.hz * 2, 0.2), mat('#ff8a2e', { roughness: 0.35 }), 0, -b.h / 2, 0);
    const long = b.hx > b.hz;
    add(g, box(b.hx * 2 + (long ? -0.3 : 0.06), 0.2, b.hz * 2 + (long ? 0.06 : -0.3), 0.08), glow('#fff3c0', 0.35), 0, -0.4, 0, false);
  },
  bumper(g, b, ticks) {
    const cap = glow('#ff5a8f', 0.2);
    const all = new THREE.Group();
    add(all, new THREE.CylinderGeometry(b.hx * 0.75, b.hx * 0.85, b.h, 24), mat('#fffdf6'), 0, -b.h / 2, 0);
    add(all, new THREE.CylinderGeometry(b.hx * 1.08, b.hx, 0.4, 28), cap, 0, -0.05, 0);
    add(all, new THREE.CylinderGeometry(b.hx * 0.6, b.hx * 0.6, 0.1, 24), glow('#ffe14a', 0.4), 0, 0.18, 0);
    add(all, new THREE.TorusGeometry(b.hx, 0.13, 10, 28).rotateX(Math.PI / 2), mat('#4fd0e8'), 0, -b.h + 0.5, 0);
    g.add(all);
    ticks.push((f) => {
      const h = f.hazards.find((h) => h.kind === 'bumper' && h.x === b.x && h.z === b.z);
      const hit = h?.kind === 'bumper' ? Math.max(0, 1 - h.t * 4) : 0;
      all.scale.set(1 + hit * 0.25, 1 - hit * 0.15, 1 + hit * 0.25);
      all.position.y = -hit * 0.15 * b.h;
      cap.emissiveIntensity = 0.2 + hit * 2;
    });
  },
};

export const MORE_AROUND: Record<string, Around> = {
  schiff(g, f, ticks, rng) {
    const sea = add(g, new THREE.PlaneGeometry(320, 220, 80, 55).rotateX(-Math.PI / 2), mat('#2596b0', { roughness: 0.25 }), 0, -3.1, -30, false);
    waves(sea, ticks, 0.22, 1.2);
    // Islands with palms.
    const sand = mat('#ffe0a0');
    for (const [x, z, s] of [[-52, -62, 13], [44, -74, 18], [8, -100, 15]] as const) {
      add(g, new THREE.SphereGeometry(1, 24, 12), sand, x, -3.4, z, false).scale.set(s, s * 0.22, s * 0.6);
      for (let i = 0; i < 3; i++) {
        const palm = new THREE.Group();
        palm.position.set(x + (i - 1) * s * 0.35, -1.5, z + rng() * 2);
        palm.rotation.z = (rng() - 0.5) * 0.4;
        add(palm, new THREE.CylinderGeometry(0.3, 0.5, 9, 8), mat('#9a6a40'), 0, 4.5, 0, false);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const leaf = add(palm, new THREE.SphereGeometry(1, 10, 6), mat('#3f9a4e'), Math.cos(a) * 2, 8.7, Math.sin(a) * 2, false);
          leaf.scale.set(2.3, 0.22, 0.7);
          leaf.rotation.set(0, -a, -0.35);
        }
        g.add(palm);
      }
    }
    // The other ship, which shoots.
    const foe = new THREE.Group();
    foe.position.set(0, -2.6, -44);
    const dark = mat('#3b2a3f');
    add(foe, box(34, 6, 8, 1), dark, 0, 2, 0, false);
    add(foe, box(34.4, 0.6, 8.3, 0.2), mat('#ff5a47'), 0, 4.2, 0, false);
    add(foe, box(7, 3.4, 8, 0.4), dark, -14, 6, 0, false);
    for (let i = 0; i < 8; i++) add(foe, new THREE.CylinderGeometry(0.6, 0.6, 1.4, 12).rotateX(Math.PI / 2), mat('#17131c'), -11 + i * 3.6, 2.4, 4.4, false);
    const sail = mat('#ffffff', { side: THREE.DoubleSide, map: picture(256, 200, (c) => {
      c.fillStyle = '#2b2d38';
      c.fillRect(0, 0, 256, 200);
      // A fish bone: they are cats over there.
      c.strokeStyle = c.fillStyle = '#fffdf6';
      c.lineWidth = 11;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(64, 100); c.lineTo(186, 100);
      for (const x of [92, 120, 148]) { c.moveTo(x, 68); c.lineTo(x, 132); }
      c.moveTo(64, 100); c.lineTo(42, 72); c.moveTo(64, 100); c.lineTo(42, 128);
      c.stroke();
      c.beginPath();
      c.arc(196, 100, 27, 0, 7);
      c.fill();
    }) });
    for (const [x, s] of [[-5, 1], [8, 0.85]] as const) {
      add(foe, new THREE.CylinderGeometry(0.4, 0.5, 24, 10), mat('#7d5535'), x, 14, -0.6, false);
      add(foe, new THREE.PlaneGeometry(13 * s, 10 * s), sail, x, 15, 0.5, false);
    }
    g.add(foe);
    ticks.push((_f, _dt, t) => {
      foe.position.y = -2.6 + Math.sin(t * 0.7) * 0.5;
      foe.rotation.z = Math.sin(t * 0.55) * 0.03;
    });
    const ball = add(g, new THREE.SphereGeometry(0.8, 20, 14), mat('#26262e', { roughness: 0.35 }), 0, 1.3, 0);
    // Where it will come: a stripe on the deck.
    const line = add(g, new THREE.PlaneGeometry(2.2, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, depthWrite: false }), 0, 0.04, 0, false);
    line.scale.z = f.blocks[0]!.hz * 2;
    ticks.push((f, _dt, t) => {
      const c = f.hazards[0]!;
      if (c.kind !== 'ball') return;
      ball.visible = c.wait <= 0;
      ball.position.set(c.x, 1.3, c.at);
      ball.rotation.x += 0.2;
      line.visible = c.wait < BALL_WARN && c.at < f.blocks[0]!.hz;
      line.position.x = c.x;
      (line.material as THREE.MeshBasicMaterial).opacity = 0.3 + Math.sin(t * 20) * 0.18;
    });
  },

  torte(g, f, ticks, rng) {
    const r = f.blocks[0]!.hx;
    // The plate, in a bath of chocolate.
    add(g, new THREE.CylinderGeometry(r * 0.75, r * 0.5, 1.6, 48), mat('#fffdf6', { roughness: 0.25 }), 0, -3, 0);
    const cocoa = add(g, new THREE.PlaneGeometry(260, 200, 60, 46).rotateX(-Math.PI / 2), mat('#8a5236', { roughness: 0.25 }), 0, -4.4, -25, false);
    waves(cocoa, ticks, 0.2, 0.7);
    const colors = ['#ff8cc0', '#8fd8c8', '#ffc928', '#b59cf0'];
    for (let i = 0; i < 22; i++) {
      const s = 2 + rng() * 2.5;
      const x = -70 + i * 6.6 + rng() * 3;
      const z = -r - 14 - rng() * 34;
      const sweet = new THREE.Group();
      sweet.position.set(x, -4, z);
      if (i % 3 === 0) {
        // Lollipop
        add(sweet, new THREE.CylinderGeometry(0.3, 0.3, 11, 8), mat('#fffdf6'), 0, 5, 0, false);
        add(sweet, new THREE.CylinderGeometry(s, s, 0.9, 28).rotateX(Math.PI / 2), mat(colors[i % 4]!, { roughness: 0.3 }), 0, 11 + s / 2, 0, false);
        add(sweet, new THREE.TorusGeometry(s * 0.55, 0.3, 8, 28), mat('#fffdf6'), 0, 11 + s / 2, 0.45, false);
      } else {
        // Cupcake
        add(sweet, new THREE.CylinderGeometry(s, s * 0.75, s * 1.2, 20), mat(colors[(i + 1) % 4]!), 0, s * 0.6, 0, false);
        for (const [y, q] of [[1.3, 1.1], [1.8, 0.8], [2.2, 0.45]] as const) add(sweet, new THREE.SphereGeometry(s * q, 20, 12), mat('#fff6e0'), 0, s * y, 0, false).scale.y = 0.6;
        add(sweet, new THREE.SphereGeometry(s * 0.22, 14, 10), mat('#ff3b47', { roughness: 0.25 }), 0, s * 2.6, 0, false);
      }
      g.add(sweet);
    }
  },

  baum(g, f, ticks, rng) {
    add(g, new THREE.PlaneGeometry(320, 240).rotateX(-Math.PI / 2), mat('#5a9a48'), 0, -26, -30, false);
    const greens = ['#4f9f4a', '#68b552', '#3f8a48', '#8cc65a'].map((c) => mat(c));
    // Tree tops all around, below and behind.
    for (let i = 0; i < 90; i++) {
      const x = (rng() - 0.5) * 170;
      const z = 16 - rng() * 100;
      const back = Math.max(0, -z - 16 * f.grow);
      const s = 5 + rng() * 6;
      add(g, new THREE.IcosahedronGeometry(1, 2), greens[i % 4]!, x, -19 + Math.min(20, back * 0.42) + rng() * 3, z, false).scale.set(s * 1.25, s, s * 1.2);
    }
    // The crown is far up; some leaves come down.
    const leaf = new THREE.CircleGeometry(0.22, 6);
    for (let i = 0; i < 26; i++) {
      const m = add(g, leaf, mat(['#8cc65a', '#ffc928', '#68b552'][i % 3]!, { side: THREE.DoubleSide }), 0, 0, 0, false);
      const [x, z, k] = [(rng() - 0.5) * 44, (rng() - 0.5) * 24, rng() * 24];
      ticks.push((_f, _dt, t) => {
        m.position.set(x + Math.sin(t * 0.9 + k) * 1.2, 14 - ((t * 1.6 + k) % 24), z);
        m.rotation.set(t * 1.3 + k, t + k, 0);
      });
    }
  },

  flipper(g, f, ticks, rng) {
    const flip = f.hazards.find((h) => h.kind === 'flip')!;
    if (flip.kind !== 'flip') return;
    const long = flip.half * 0.92;
    const arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * flip.half, 0.35, flip.z - 1.2 * f.grow);
      const body = add(arm, new THREE.CapsuleGeometry(0.4, long - 0.8, 6, 16).rotateZ(Math.PI / 2), mat('#fffdf6', { roughness: 0.3 }), (-s * long) / 2, 0, 0);
      body.scale.set(1, 0.7, 1);
      add(arm, new THREE.CylinderGeometry(0.5, 0.5, 0.7, 20), mat('#ff5a47'), 0, 0, 0);
      g.add(arm);
      return arm;
    });
    ticks.push((f) => {
      const h = f.hazards.find((h) => h.kind === 'flip');
      if (h?.kind !== 'flip') return;
      // Up with a snap, slowly down, and a twitch before the next one.
      const up = f.clock < FLIP_EVERY ? 0 : Math.max(0, 1 - Math.max(0, h.t - 0.12) * 4);
      const twitch = h.t > FLIP_EVERY - 0.5 ? Math.sin(h.t * 70) * 0.05 : 0;
      arms.forEach((a, i) => (a.rotation.y = (i ? 1 : -1) * (0.35 - up * 0.85 + twitch)));
    });
    // An arcade at night: other machines with glowing screens.
    add(g, new THREE.PlaneGeometry(320, 240).rotateX(-Math.PI / 2), mat('#2a1a50'), 0, -14, -30, false);
    const colors = ['#ff5a8f', '#4fd0e8', '#ffe14a', '#8f6fe0', '#5fe08a'];
    for (let i = 0; i < 15; i++) {
      const x = -84 + i * 12;
      const z = -34 * f.grow + Math.abs(i - 7) * 1.2 - rng() * 3;
      const h = 20 + rng() * 6;
      add(g, box(9, h, 7, 0.8), mat(['#3a2a78', '#5a2a68', '#27407c'][i % 3]!), x, -14 + h / 2, z, false);
      const screen = add(g, new THREE.PlaneGeometry(6.6, 6), glow(colors[i % 5]!, 0.7), x, -14 + h * 0.66, z + 3.56, false).material as THREE.MeshStandardMaterial;
      add(g, box(8, 1.6, 0.5, 0.2), glow(colors[(i + 2) % 5]!, 0.9), x, -14 + h - 1.6, z + 3.6, false);
      ticks.push((_f, _dt, t) => (screen.emissiveIntensity = 0.55 + Math.sin(t * 2 + i * 1.9) * 0.25));
    }
    // Somebody's lost balls.
    for (let i = 0; i < 6; i++) add(g, new THREE.SphereGeometry(2, 24, 16), mat('#d5dbe2', { metalness: 0.7, roughness: 0.15 }), -40 + i * 16, -12, 14 + (i % 2) * 5, false);
  },
};
