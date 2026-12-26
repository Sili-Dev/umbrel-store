import * as THREE from 'three';
import { stripes } from '../wrestle/kit.ts';
import { buildBeach } from './beach.ts';
import { mood, paint, TAN, TEAMS, type Show, type Tools } from './show.ts';
import { RADIUS, type Volley } from './volley.ts';

/** The beach. Without a game it is only a nice place to stand. */
export function beach(g: Volley | null, t: Tools): Show {
  const world = buildBeach(g?.long ?? 7.5, g?.wide ?? 4.4);
  const { group } = world;
  const crowd = mood();
  const ball = new THREE.Group();
  const target = new THREE.Group();
  const gull = new THREE.Group();
  const wings: THREE.Mesh[] = [];
  const stink = new THREE.Group();
  const light: Show['light'] = { sky: '#8fd3f5', fog: ['#a9def5', 55, 130], sun: '#fff0d0', power: 2.7, ground: '#d9b77a', soft: 1.05, from: [-11, 22, 13], reach: (g?.long ?? 7.5) + 5 };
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
  const skins = { ball: leather, melon };
  leather.castShadow = melon.castShadow = true;
  ball.add(leather, melon);
  // A dark spot right under the ball tells how high it is.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 24).rotateX(-Math.PI / 2), paint('#3b2508', { opacity: 0.45 }));
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 40).rotateX(-Math.PI / 2), paint('#ffffff'));
  const closing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), paint('#ffffff'));
  target.add(inner, closing);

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
    gull.add(eye);
  }
  for (const k of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8).scale(0.36, 0.06, 0.95).translate(0, 0, k * 0.95), white);
    w.position.set(0, 0.15, k * 0.2);
    wings.push(w);
    gull.add(w);
  }
  gull.add(body, head, beak);
  gull.visible = false;
  const fog = new THREE.MeshStandardMaterial({ color: '#a8c94a', transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 });
  for (let k = 0; k < 8; k++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), fog);
    b.position.set(Math.cos(k * 2.4) * Math.sqrt(k / 8) * 1.8, 0.5 + (k % 3) * 0.45, Math.sin(k * 2.4) * Math.sqrt(k / 8) * 1.8);
    stink.add(b);
  }
  stink.visible = false;
  if (g) group.add(ball, shadow, target, gull, stink);

  function draw(g: Volley, dt: number, time: number, part: number) {
    const b = g.ball;
    const at = (i: 0 | 1 | 2) => {
      const now = [b.x, b.y, b.z][i]!;
      const was = b.was[i];
      return Math.abs(now - was) > 1.5 ? now : was + (now - was) * part;
    };
    const splat = b.look === 'melon' && (g.phase === 'point' || g.phase === 'over');
    ball.visible = !splat;
    ball.position.set(at(0), at(1), at(2));
    ball.rotation.x += b.vz * dt * 0.9;
    ball.rotation.z -= b.vx * dt * 0.9;
    skins.ball.visible = b.look === 'ball';
    skins.melon.visible = b.look === 'melon';
    shadow.visible = ball.visible;
    shadow.position.set(at(0), 0.045, at(2));
    shadow.scale.setScalar(Math.max(0.5, 1.25 - at(1) * 0.1));
    if (g.phase === 'rally') {
      const fast = Math.hypot(b.vx, b.vy, b.vz);
      const col = b.trick?.kind === 'ram' ? '#ff5a47' : b.trick?.kind === 'stink' ? '#a8c94a' : g.hot ? '#ff8a2e' : '#ffffff';
      if (Math.random() < dt * (g.hot || b.trick ? 60 : fast * 2.5)) t.burst(at(0), at(1), at(2), 1, col, 0.6, g.hot || b.smashed ? 0.2 : 0.12, -1);
    }

    const r = g.ring();
    const hidden = !!r?.hidden;
    target.visible = !!r && !hidden;
    if (r) {
      target.position.set(r.x, 0.06, r.z);
      const side = r.x < 0 ? 0 : 1;
      const now = r.t < 0.13;
      const c = now ? '#ffffff' : TEAMS[side].hex;
      (inner.material as THREE.MeshBasicMaterial).color.set(c);
      (closing.material as THREE.MeshBasicMaterial).color.set(c);
      // It closes at the moment to press.
      closing.scale.setScalar(0.66 + Math.min(1.6, Math.max(0, r.t - 0.03)) * 1.9);
      inner.scale.setScalar(now ? 1.25 : 1);
    }
    stink.visible = hidden;
    if (r) stink.position.set(r.x * 0.9, 0, r.z * 0.9);
    stink.rotation.y = time * 0.6;

    const u = g.gull;
    gull.visible = !!u && (u.state === 'carry' || (u.state === 'gone' && gull.position.y < 16));
    if (u?.state === 'carry') {
      gull.position.set(b.x, b.y + 0.75, b.z);
      gull.rotation.y = -Math.atan2(u.to[1] - u.from[2], u.to[0] - u.from[0]);
    } else if (gull.visible) {
      gull.position.x += Math.cos(gull.rotation.y) * dt * 7;
      gull.position.y += dt * 5;
    } else gull.position.y = 0;
    wings.forEach((w, i) => (w.rotation.x = Math.sin(time * 16) * 0.65 * (i ? -1 : 1)));
    if (g.wind && Math.random() < dt * 26) t.bit((Math.random() - 0.5) * g.long * 2.4, 0.4 + Math.random() * 3, -Math.sign(g.wind) * (g.wide + 1.5), [0, 0, Math.sign(g.wind) * (11 + Math.random() * 5)], '#fff6da', 0.08);
  }

  return {
    group,
    light,
    // The whole court is always in the picture; it follows the ball only a little.
    view: (aspect) => ({ x: g!.ball.x * 0.1, y: 1.35, z: -0.2, d: Math.max((g!.long + 1.7) / (TAN * aspect) + g!.wide * 0.8, g!.wide * 4.2), pitch: 0.43, swing: -0.13 }),
    update(dt, time, part) {
      world.update(crowd.tick(dt), g?.wind ?? 0, dt, time);
      if (!g) return;
      draw(g, dt, time, part);
      t.meter(g.phase === 'serve' && g.power !== null ? g.server : null, g.bar);
    },
    react(e) {
      const { x, y, z } = e;
      const sand = '#f0cd88';
      switch (e.kind) {
        case 'touch':
        case 'serve':
          t.burst(x, y, z, 4, '#fffdf6', 3, 0.08);
          break;
        case 'smash':
          t.burst(x, y, z, 12, '#ffd84a', 7, 0.12);
          t.shake(0.3 + e.size * 0.12);
          break;
        case 'block':
          t.burst(x, y, z, 18, '#ffffff', 8, 0.12);
          t.shake(0.6);
          world.shake();
          break;
        case 'net':
          world.shake();
          break;
        case 'sand':
          t.ring(x, 0, z, 2.4, '#fff0c4');
          t.burst(x, 0.2, z, 26, sand, 7, 0.15);
          t.shake(0.4);
          break;
        case 'splat':
          t.burst(x, 0.4, z, 34, '#ff4b4b', 9, 0.2);
          t.burst(x, 0.4, z, 14, '#2f8f45', 7, 0.18);
          t.shake(0.6);
          break;
        case 'dig':
        case 'leap':
        case 'dive':
        case 'topple':
          t.burst(x, 0.15, z, 14, sand, 5, 0.14);
          break;
        case 'land':
        case 'hop':
          t.burst(x, 0.05, z, 4, sand, 2, 0.1, 4);
          break;
        case 'trunk':
          t.burst(x, 2, z, 24, '#8fdcff', 8, 0.14);
          break;
        case 'full':
          t.burst(x, y, z, 10, '#ffc928', 4, 0.09, 2);
          break;
        case 'point':
          crowd.cheer(2);
          break;
        case 'final':
          crowd.cheer(9);
          for (let i = 0; i < 90; i++) t.burst((Math.random() - 0.5) * 16, 4 + Math.random() * 3, (Math.random() - 0.5) * 6, 1, ['#ff5a47', '#ffc928', '#4f97ff', '#a5d93f'][i % 4]!, 3, 0.13, 3);
          break;
      }
    },
  };
}
