import * as THREE from 'three';
import { crowd } from './crowd.ts';
import { add, box, dice, mat, picture } from '../wrestle/kit.ts';
import { bender } from './bend.ts';
import { COURSE, HALF, height, LONG, seatAt, YETI, type Feat, type Freestyle, type Skier } from './freestyle.ts';
import { clamp } from './play.ts';
import { many, UPRIGHT } from './race.show.ts';
import { flat, limb, mood, span, TAN, TEAMS, type Make } from './show.ts';

const SNOW = '#e6eefc';
const PAWN = ['#ff5a47', '#4f97ff', '#ffc928', '#a5d93f', '#ff963a', '#b086ff', '#35d0c8', '#ff8cc0'];
/** The colour says how hard it is. */
const HEX = { box: '#a5d93f', rail: '#4f97ff', bow: '#ff5aa8', kicker: '#6fa6ec' };

/** The snow park in the evening, under floodlights, with a chairlift on both sides. */
export const park: Make<Freestyle> = (g, t) => {
  const group = new THREE.Group();
  /** Everything that runs past. */
  const run = new THREE.Group();
  group.add(run);
  const rng = dice(71);
  const all = mood();
  const side = { side: THREE.DoubleSide } as const;
  const dark = mat('#2a3350', { roughness: 0.5 });
  const steel = mat('#cfd8e2', { roughness: 0.3 });

  // The slope: in short pieces, so it can bend away
  const strip = (x: number, wide: number, y: number, col: string, more: THREE.MeshStandardMaterialParameters = {}) =>
    (add(run, flat(new THREE.PlaneGeometry(wide, LONG + 160, 1, 150)), mat(col, { roughness: 0.9, ...more }), x, y, -LONG / 2 - 40, false).receiveShadow = true);
  strip(0, 150, -0.05, '#d7e2fa');
  strip(0, HALF * 2 + 1, -0.02, '#b9cdf5');
  strip(0, HALF * 2, 0, SNOW);
  // Groomed: fine lines
  for (let x = -HALF + 0.75; x < HALF; x += 0.75) strip(x, 0.05, 0.008, '#d5e1f8');

  // Banks of snow, woods, and floodlights
  type Spot = { x: number; y?: number; z: number; s: number; turn: number; up: true };
  const [firs, heaps]: [Spot[], Spot[]] = [[], []];
  for (let s = -20; s < LONG + 110; s += 2.4) for (const k of [-1, 1]) {
    if (rng() < 0.75) firs.push({ x: k * (13 + rng() ** 1.4 * 28), z: -s, s: 0.95 + rng() * 1, turn: rng() * 6, up: true });
    heaps.push({ x: k * (HALF + 1 + rng() * 0.6), y: -0.25, z: -s, s: 0.6 + rng() * 0.45, turn: rng() * 6, up: true });
  }
  many(run, new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8).translate(0, 0.5, 0), mat('#6b4a3c'), firs);
  for (let i = 0; i < 3; i++) {
    many(run, new THREE.ConeGeometry(1.5 - i * 0.35, 1.6, 9).translate(0, 1.6 + i * 0.95, 0), mat(['#2c6470', '#32707a', '#3a7c84'][i]!, { flatShading: true }), firs);
    many(run, new THREE.ConeGeometry(0.95 - i * 0.22, 0.85, 9).translate(0, 2.05 + i * 0.95, 0), mat('#f4f8ff', { flatShading: true }), firs);
  }
  many(run, new THREE.IcosahedronGeometry(1, 1).scale(1.3, 0.75, 1.6), mat('#f4f8ff', { flatShading: true }), heaps);
  const lamps: Spot[] = [];
  for (let s = 6; s < LONG + 20; s += 34) for (const k of [-1, 1]) lamps.push({ x: k * 11.6, z: -s, s: 1, turn: k < 0 ? 0 : Math.PI, up: true });
  many(run, new THREE.CylinderGeometry(0.1, 0.15, 9, 8).translate(0, 4.5, 0), dark, lamps);
  many(run, box(0.3, 1, 1.7, 0.05).translate(0.2, 9, 0), dark, lamps);
  many(run, box(0.08, 0.8, 1.5, 0.03).translate(0.38, 9, 0), new THREE.MeshBasicMaterial({ color: '#fff6cf' }), lamps).castShadow = false;
  // Fairy lights along the edge
  for (const [i, col] of ['#ffc928', '#ff5aa8', '#35d0c8'].entries()) {
    const l: Spot[] = [];
    for (let s = -10 + i * 3; s < LONG + 10; s += 9) for (const k of [-1, 1]) l.push({ x: k * (HALF + 0.7), y: 0.75, z: -s, s: 1, turn: 0, up: true });
    many(run, new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: col }), l).castShadow = false;
  }

  // Kickers and rails
  const sign = (f: Feat) => {
    const map = picture(128, 64, (x) => {
      x.fillStyle = HEX[f.kind];
      x.fillRect(0, 0, 128, 64);
      x.fillStyle = '#13271f';
      x.font = '700 46px sans-serif';
      x.textAlign = 'center';
      x.fillText(`×${String(f.worth).replace('.', ',')}`, 64, 48);
    });
    const o = new THREE.Group();
    o.position.set(f.x + f.w + 0.75, 0, -f.s + 0.4);
    o.quaternion.copy(UPRIGHT);
    add(o, new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), dark, 0, 0.75, 0);
    add(o, box(1.3, 0.66, 0.08, 0.03), mat('#ffffff', { map }), 0, 1.6, 0);
    run.add(o);
  };
  for (const f of COURSE) {
    if (f.kind === 'kicker') {
      const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector2((f.long * i) / 12, height(f, f.s + (f.long * i) / 12)));
      const s = new THREE.Shape([...pts, new THREE.Vector2(f.long, 0)]);
      add(run, new THREE.ExtrudeGeometry(s, { depth: f.w * 2, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-f.w, 0, 0), mat(HEX.kicker), f.x, 0, -f.s);
      // White on top, and a bright edge to let go at
      const top = (a: number, b: number, w: number, y: number, col: string) => {
        const geo = new THREE.PlaneGeometry(w, 1, 1, 10).rotateX(-Math.PI / 2);
        const at = geo.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          const k = f.long * (a + (b - a) * (0.5 - at.getZ(i)));
          at.setXYZ(i, at.getX(i), height(f, f.s + k) + y, -k);
        }
        geo.computeVertexNormals();
        add(run, geo, mat(col, side), f.x, 0, -f.s, false).receiveShadow = true;
      };
      top(0, 1, f.w * 2 - 0.3, 0.02, '#ffffff');
      top(0.72, 1, f.w * 2 - 0.3, 0.035, '#ffc928');
      top(0.9, 1, f.w * 2 - 0.3, 0.05, '#ff5a47');
      if (COURSE.some((o) => o !== f && o.s === f.s)) sign(f);
      continue;
    }
    const wide = f.kind === 'box' ? 0.62 : 0.13;
    const n = f.kind === 'bow' ? 14 : 1;
    for (let i = 0; i < n; i++) {
      const [a, b] = [f.s + (f.long * i) / n, f.s + (f.long * (i + 1)) / n];
      const [ya, yb] = [height(f, a), height(f, b)];
      const m = add(run, box(wide * 2, 0.16, Math.hypot(b - a, yb - ya) + 0.04, 0.05), mat(f.kind === 'bow' ? new THREE.Color().setHSL(i / n, 0.85, 0.6) : HEX[f.kind], { roughness: 0.25 }), f.x, (ya + yb) / 2 - 0.08, -(a + b) / 2);
      m.rotation.x = Math.atan2(yb - ya, b - a);
    }
    for (const k of [0.06, 0.35, 0.65, 0.94]) {
      const y = height(f, f.s + f.long * k) - 0.12;
      add(run, new THREE.CylinderGeometry(0.07, 0.09, y, 8), dark, f.x, y / 2, -f.s - f.long * k);
    }
    if (f.kind === 'box') {
      const up = add(run, box(wide * 2, 0.1, 2, 0.04), mat('#ffffff'), f.x, 0.36, -f.s + 0.9);
      up.rotation.x = 0.4;
    }
    sign(f);
  }

  // The yeti
  const yeti = new THREE.Group();
  const [fur, skin] = [mat('#f7fbff', { flatShading: true }), mat('#7fb4e8')];
  add(yeti, new THREE.IcosahedronGeometry(0.85, 2).scale(1, 1.1, 0.85), fur, 0, 1, 0);
  add(yeti, new THREE.IcosahedronGeometry(0.5, 2), fur, 0, 1.95, 0);
  add(yeti, new THREE.SphereGeometry(0.34, 16, 12).scale(1, 0.85, 0.5), skin, 0, 1.95, 0.34, false);
  for (const k of [-1, 1]) {
    add(yeti, new THREE.SphereGeometry(0.06, 8, 8), mat('#13271f'), k * 0.13, 2.02, 0.52, false);
    add(yeti, new THREE.ConeGeometry(0.08, 0.3, 8), mat('#ffe7b8'), k * 0.28, 2.42, 0);
    add(yeti, new THREE.CapsuleGeometry(0.24, 0.3, 4, 10), fur, k * 0.4, 0.3, 0);
  }
  const arms = [-1, 1].map((k) => {
    const o = new THREE.Group();
    o.position.set(k * 0.75, 1.45, 0);
    add(o, new THREE.CapsuleGeometry(0.2, 0.7, 4, 10), fur, 0, 0.45, 0);
    yeti.add(o);
    return { o, k };
  });
  group.add(yeti);

  // Start and finish
  const cloth = picture(256, 32, (x) => {
    for (let i = 0; i < 32; i++) for (let k = 0; k < 4; k++) {
      x.fillStyle = (i + k) % 2 ? '#14241c' : '#ffffff';
      x.fillRect(i * 8, k * 8, 8, 8);
    }
  });
  const arch = (s: number, high: number, post: string, beam: THREE.Material) => {
    const o = new THREE.Group();
    o.position.z = -s;
    o.quaternion.copy(UPRIGHT);
    for (const k of [-1, 1]) add(o, new THREE.CylinderGeometry(0.2, 0.26, high, 14), mat(post), k * (HALF + 0.5), high / 2, 0);
    add(o, box(HALF * 2 + 1.6, 0.9, 0.2, 0.05), beam, 0, high - 0.3, 0);
    run.add(o);
  };
  arch(3, 5.4, '#ff5aa8', mat('#ffc928'));
  arch(LONG, 6.6, '#ff5a47', mat('#ffffff', { map: cloth }));
  add(run, flat(new THREE.PlaneGeometry(HALF * 2, 1.1)), mat('#ffffff', { map: cloth.clone() }), 0, 0.03, -LONG, false);
  const people = new THREE.Group();
  people.position.z = -LONG - 17;
  people.quaternion.copy(UPRIGHT);
  const fans = crowd(people, 11, 0, ['#ff5aa8', '#4f97ff'], rng);
  run.add(people);

  // Masts of the lift run past, the chairs come along
  const masts: Spot[] = [];
  for (let s = 14; s < LONG + 60; s += 44) for (const k of [-1, 1]) masts.push({ x: k * 9.9, z: -s, s: 1, turn: k < 0 ? 0 : Math.PI, up: true });
  many(run, new THREE.CylinderGeometry(0.18, 0.26, 7.6, 10).translate(0, 3.8, 0), steel, masts);
  many(run, box(2.2, 0.22, 0.3, 0.05).translate(0.8, 7.5, 0), steel, masts);
  const bend = bender(run);
  for (const k of [-1, 1]) add(group, new THREE.CylinderGeometry(0.035, 0.035, 90, 6).rotateX(Math.PI / 2), dark, k * 8.4, 7.2, -30, false);
  const chairs = g.players.slice(1).map((_, i) => {
    const at = seatAt(i);
    const o = new THREE.Group();
    o.position.set(at.x, 7.2, at.z);
    const hex = mat('#ffc928', { roughness: 0.4 });
    const low = at.y - 7.2;
    // The seat looks at the course: x is forward.
    const u = new THREE.Group();
    u.rotation.y = at.x < 0 ? 0.5 : Math.PI - 0.5;
    add(u, box(0.75, 0.12, 1.5, 0.05), hex, 0.05, low + 0.5, 0);
    add(u, box(0.12, 0.8, 1.5, 0.05), hex, -0.42, low + 0.85, 0);
    for (const z of [-0.72, 0.72]) span(add(u, new THREE.CylinderGeometry(0.04, 0.04, 1, 6), dark), new THREE.Vector3(-0.42, low + 0.5, z), new THREE.Vector3(-0.42, low + 2.5, z));
    span(add(u, new THREE.CylinderGeometry(0.04, 0.04, 1, 6), dark), new THREE.Vector3(-0.42, low + 2.5, -0.72), new THREE.Vector3(-0.42, low + 2.5, 0.72));
    span(add(u, new THREE.CylinderGeometry(0.05, 0.05, 1, 6), dark), new THREE.Vector3(-0.42, low + 2.5, 0), new THREE.Vector3(0, 0, 0));
    o.add(u);
    group.add(o);
    const card = t.label('note', at.x, at.y + 3.9, at.z);
    card.hidden = true;
    return { o, card };
  });

  // The evening sky, mountains and the lights of the valley
  const far = new THREE.Group();
  for (const [x, z, r] of [[-104, -176, 27], [-66, -186, 36], [-32, -178, 25], [2, -190, 34], [36, -180, 27], [72, -188, 37], [108, -178, 28]] as const) {
    add(far, new THREE.ConeGeometry(r, r * 1.05, 7), mat('#5b6bb0', { flatShading: true, fog: false }), x, r * 0.5 - 14, z, false);
    add(far, new THREE.ConeGeometry(r * 0.45, r * 0.473, 7), mat('#ffd9e4', { flatShading: true, fog: false }), x, r * 0.7885 - 13.9, z, false);
  }
  const ball = (r: number, col: string, x: number, y: number, z: number) => add(far, new THREE.SphereGeometry(r, 20, 14), new THREE.MeshBasicMaterial({ color: col, fog: false }), x, y, z, false);
  ball(5, '#fff3cf', 48, 33, -200);
  for (let i = 0; i < 70; i++) ball(0.16 + rng() * 0.2, '#ffffff', (rng() - 0.5) * 230, 14 + rng() * 42, -200);
  for (let i = 0; i < 60; i++) ball(0.2 + rng() * 0.16, i % 3 ? '#ffd98a' : '#ffb35c', (rng() - 0.5) * 150, -14 + rng() * 8, -150);
  group.add(far);

  // Skis and poles
  const gear = g.players.map((p) => {
    const paintwork = mat(g.together ? TEAMS[p.who.team].hex : PAWN[p.who.color % 8]!, { roughness: 0.35 });
    const skis = (['L', 'R'] as const).map((n) => {
      const o = new THREE.Group();
      add(o, box(2.1, 0.07, 0.23, 0.03), paintwork);
      // Turned up at both ends: it goes backwards too.
      for (const k of [-1, 1]) add(o, box(0.34, 0.07, 0.22, 0.03), paintwork, k * 1.16, 0.08, 0).rotation.z = k * 0.5;
      group.add(o);
      return { n, o };
    });
    const poles = (['L', 'R'] as const).map((n) => ({ n, o: add(group, new THREE.CylinderGeometry(0.032, 0.032, 1, 6), dark) }));
    return { skis, poles };
  });
  const balls = Array.from({ length: 12 }, () => add(group, new THREE.IcosahedronGeometry(0.2, 1), mat('#ffffff', { emissive: '#8fa8d8', emissiveIntensity: 0.35 })));
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 150);
  const fall = Array.from({ length: 150 }, () => ({ x: (rng() - 0.5) * 44, y: rng() * 12, z: -42 + rng() * 56, s: 0.035 + rng() * 0.04 }));
  flakes.frustumCulled = false;
  group.add(flakes);

  const place = new THREE.Matrix4();
  const [a, d] = [new THREE.Vector3(), new THREE.Vector3()];
  function equip(p: Skier, i: number, part: number) {
    const down = p.state === 'down';
    for (const { n, o } of gear[i]!.skis) {
      limb(p, `foot${n}`, part, a);
      const k = n === 'L' ? 1 : -1;
      o.position.set(a.x, Math.max(p.y + 0.05, a.y - 0.05), a.z);
      if (down) o.rotation.set(k * 0.55, -p.heading + k * 0.8, 0.4);
      else {
        const up = COURSE.find((f) => p.ground && f.kind === 'kicker' && p.y > 0.05 && p.s >= f.s && p.s <= f.s + f.long);
        const flying = p.place === 'run' && !p.ground && !p.on;
        o.rotation.set(0, -p.heading + p.steer * k * 0.1 + (p.grabbing && flying ? k * 0.35 : 0), -p.flip * p.way + (up ? Math.atan((up.high * 1.5 * Math.sqrt((p.s - up.s) / up.long)) / up.long) : flying ? 0.12 : 0), 'YXZ');
      }
    }
    for (const { n, o } of gear[i]!.poles) {
      o.visible = p.place === 'run' && !down;
      if (!o.visible) continue;
      limb(p, `hand${n}`, part, a);
      d.set(a.x - Math.cos(p.heading) * 0.75, Math.max(0.05 + p.y * 0.9, a.y - 0.75), a.z - Math.sin(p.heading) * 0.75);
      span(o, a, d);
    }
  }

  let high = 0;
  return {
    group,
    light: { sky: '#46549e', fog: ['#8b9ad6', 60, 190], sun: '#fff0dc', power: 1.55, ground: '#8fa4e0', soft: 0.75, from: [-8, 21, 9], reach: 17 },
    view(aspect) {
      const r = g.rider;
      high += (r.y - high) * 0.12;
      const wide = (d: number) => Math.max(d, 10.4 / (TAN * aspect));
      if (g.phase === 'over') return { x: 0, y: 2.4, z: -3, d: wide(21), pitch: 0.12, swing: 0 };
      if (g.phase === 'vote' || g.phase === 'marks') return { x: 0, y: 2.6, z: -3, d: wide(19), pitch: 0.12, swing: Math.sin(g.t * 0.5) * 0.06 };
      if (g.phase === 'ready' || g.phase === 'next') return { x: 0, y: 2.2, z: -1, d: wide(20), pitch: 0.2, swing: 0 };
      return { x: r.x * 0.35, y: 1.9 + high * 0.45, z: -2, d: wide(19.5), pitch: 0.23, swing: r.on ? 0.14 * (r.on.x > 0 ? -1 : 1) : 0 };
    },
    get flow() {
      return g.camV;
    },
    get cut() {
      return g.round * 20 + g.turn;
    },
    update(dt, time, part) {
      const cam = g.cam - (g.camV * (1 - part)) / 60;
      run.position.z = cam;
      bend.value = 0.0022 * (1 - clamp((cam - LONG + 90) / 70, 0, 1) * 0.95);
      far.position.y = -5 + clamp(cam / LONG, 0, 1) * 7;
      fans(all.tick(dt), time);
      flakes.count = fall.length;
      fall.forEach((f, i) => {
        f.y -= dt * 1.1;
        f.x += dt * 0.4;
        f.z += g.camV * dt;
        if (f.y < 0) f.y = 12;
        if (f.z > 14) f.z -= 56;
        if (f.z < -42) f.z += 56;
        if (f.x > 22) f.x -= 44;
        flakes.setMatrixAt(i, place.makeScale(f.s, f.s, f.s).setPosition(f.x, f.y, f.z));
      });
      flakes.instanceMatrix.needsUpdate = true;

      yeti.visible = g.mishap === 'yeti' && Math.abs(cam - YETI) < 110;
      if (yeti.visible) {
        const off = Math.max(0, YETI - cam - 14);
        yeti.position.set(0, (g.bowled ? 0.6 : Math.abs(Math.sin(time * 6)) * 0.15) - bend.value * off * off, cam - YETI);
        yeti.rotation.set(g.bowled ? -1.45 : 0, 0, g.bowled ? 0 : Math.sin(time * 6) * 0.08);
        for (const { o, k } of arms) o.rotation.z = -k * (0.45 + Math.sin(time * 9 + k) * 0.35);
      }
      chairs.forEach(({ o, card }, i) => {
        o.rotation.x = Math.sin(time * 1.3 + i) * 0.012;
        const p = g.phase === 'marks' ? g.players.find((p) => p.place === 'lift' && p.seat === i) : null;
        card.hidden = !p || p.mark === null;
        if (p && p.mark !== null) card.textContent = String(p.mark);
      });
      balls.forEach((o, i) => {
        const b = g.balls[i];
        o.visible = !!b;
        if (b) o.position.set(b.x, b.y, b.z);
      });
      g.players.forEach((p, i) => {
        equip(p, i, part);
        if (p.wet > 0 && Math.random() < dt * 14) t.bit(p.x + (Math.random() - 0.5), p.y + 1, p.z, [0, -3, 0], '#8fdcff', 0.1);
      });
      const r = g.rider;
      if (g.phase !== 'play' && r.v < 2) return;
      if (r.ground && Math.random() < dt * 24 * (Math.abs(r.vx) * 0.12 + r.v * 0.035)) t.bit(r.x - Math.sign(r.vx) * 0.3, r.y + 0.12, r.z + 0.5, [-r.vx * 0.3 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 1.5, -r.v * 0.5], '#ffffff', 0.13);
      // Sparks fly from the rails.
      if (r.on && Math.random() < dt * 60) t.bit(r.x + (Math.random() - 0.5) * 0.5, r.y + 0.05, r.z + 0.2, [(Math.random() - 0.5) * 4, 1 + Math.random() * 2.5, -r.v * 0.5], Math.random() < 0.5 ? '#ffc928' : '#ff8a2e', 0.09);
      if (r.trick && Math.random() < dt * 40) t.bit(r.x + (Math.random() - 0.5) * 0.8, r.y + 0.6 + Math.random() * 0.8, r.z + 0.3, [0, 0.6, -r.v * 0.4], r.trick.kind === 'pups' ? '#a8c94a' : '#ffe27a', 0.15);
    },
    react(e) {
      const { x, y, z } = e;
      const paper = (n: number, far: number) => {
        for (let i = 0; i < n; i++) t.burst((Math.random() - 0.5) * 15, 4 + Math.random() * 3, far - Math.random() * 5, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 4, 0.14, 4);
      };
      switch (e.kind) {
        case 'snow':
          t.burst(x, y, z, 12, '#ffffff', 5, 0.16);
          break;
        case 'down':
          t.burst(x, 0.4, z, 28, '#ffffff', 7, 0.26);
          t.shake(0.4);
          break;
        case 'land':
          t.burst(x, 0.1, z, 14, '#ffffff', 5, 0.2);
          break;
        case 'fly':
          t.burst(x, y - 1.8, z, 10, e.text ? '#ffc928' : '#ffffff', 5, 0.13);
          break;
        case 'grind':
          t.burst(x, y, z, 10, '#ffc928', 5, 0.1);
          break;
        case 'boards':
        case 'bump':
          t.burst(x, 0.8, z, 14, '#ffc928', 7, 0.13);
          t.shake(0.35);
          break;
        case 'great':
          t.burst(x, 1.2, z, 26, '#ffc928', 7, 0.15);
          all.cheer(2);
          break;
        case 'stunt':
          t.burst(x, 1, z, 10, '#ffc928', 5, 0.11);
          break;
        case 'spray':
          for (const k of [-1, 1]) t.burst(x + k * 3, 2, z - 3, 24, '#8fdcff', 10, 0.16);
          break;
        case 'cloud':
          t.burst(x, y - 1.6, z, 20, '#a8c94a', 4, 0.3, -1);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'home':
        case 'marks':
          all.cheer(3);
          paper(30, -3);
          break;
        case 'final':
          all.cheer(9);
          paper(80, -4);
      }
    },
    suit: (p) => (g.together ? TEAMS[p.who.team].hex : p.who.color),
    dizzy: (p) => p.state === 'down',
    disc: (p) => p === g.rider,
  };
};
