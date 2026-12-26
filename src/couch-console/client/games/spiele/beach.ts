import * as THREE from 'three';
import { add, box, dice, mat, picture, waves, type Ticks } from '../wrestle/kit.ts';
import { NET, type Volley } from './volley.ts';

const CROWD = ['#ff5a47', '#4f97ff', '#ffc928', '#a5d93f', '#b086ff', '#35d0c8', '#ff8cc0', '#ff963a'];

/** The beach around a court. `update` moves water, crowd and net. */
export function buildBeach(long: number, wide: number) {
  const group = new THREE.Group();
  const ticks: Ticks = [];
  const rng = dice(11);
  const still = { fight: null as never };

  // Sand with small dents, darker around the court.
  const grain = picture(256, 256, (c) => {
    c.fillStyle = '#f3d596';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? '#e9c47e55' : '#fff0c455';
      c.beginPath();
      c.arc(rng() * 256, rng() * 256, 1 + rng() * 3, 0, 7);
      c.fill();
    }
  }, [16, 10]);
  const sand = add(group, new THREE.PlaneGeometry(110, 60).rotateX(-Math.PI / 2), mat('#ffffff', { map: grain, roughness: 0.95 }), 0, -0.02, 8, false);
  sand.receiveShadow = true;
  add(group, new THREE.PlaneGeometry(long * 2 + 3.4, wide * 2 + 3).rotateX(-Math.PI / 2), mat('#fbe3ae', { roughness: 1 }), 0, 0, 0, false);
  const line = mat('#ffffff', { roughness: 0.6 });
  for (const [w, d, x, z] of [[long * 2, 0.13, 0, wide], [long * 2, 0.13, 0, -wide], [0.13, wide * 2, -long, 0], [0.13, wide * 2, long, 0]] as const) add(group, new THREE.BoxGeometry(w, 0.03, d), line, x, 0.02, z, false);

  // Net
  const post = mat('#ff7a3c', { roughness: 0.4 });
  const end = wide + 0.55;
  for (const z of [-end, end]) {
    add(group, new THREE.CylinderGeometry(0.12, 0.12, NET + 0.25, 18), post, 0, (NET + 0.25) / 2, z);
    add(group, new THREE.SphereGeometry(0.19, 18, 14), post, 0, NET + 0.28, z);
  }
  const mesh = picture(64, 64, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 7;
    c.strokeRect(0, 0, 64, 64);
  }, [Math.round(end * 8), 4]);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(end * 2, 1.05, 20, 1).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.position.y = NET - 0.55;
  cloth.castShadow = true;
  group.add(cloth);
  const band = add(group, box(0.09, 0.18, end * 2, 0.04), mat('#ffffff'), 0, NET, 0);
  let shiver = 0;

  // Sea and sky
  const water = add(group, new THREE.PlaneGeometry(170, 60, 60, 20).rotateX(-Math.PI / 2), mat('#19aacb', { roughness: 0.25, flatShading: true }), 0, -0.25, -48, false);
  waves(water, ticks, 0.16, 1.1);
  const foam = add(group, new THREE.PlaneGeometry(110, 0.8).rotateX(-Math.PI / 2), mat('#ffffff', { transparent: true, opacity: 0.85 }), 0, 0.01, -21.6, false);
  ticks.push((_f, _dt, t) => (foam.position.z = -21.7 + Math.sin(t * 0.8) * 0.45));
  const cloud = mat('#ffffff', { roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const o = add(g, new THREE.IcosahedronGeometry(1.4 + rng() * 1.2, 2), cloud, k * 1.9 - 3, rng() * 0.8, 0, false);
      o.scale.y = 0.62;
    }
    g.position.set(-42 + i * 17, 12 + rng() * 6, -58);
    ticks.push((_f, dt) => (g.position.x = g.position.x > 60 ? -60 : g.position.x + dt * 0.35));
    group.add(g);
  }

  // The stand. The crowd jumps after a point.
  const people = new THREE.Group();
  const body = new THREE.CapsuleGeometry(0.24, 0.34, 4, 10);
  const head = new THREE.SphereGeometry(0.22, 14, 10);
  const fans: { o: THREE.Matrix4; x: number; y: number; z: number; k: number }[] = [];
  const back = -wide - 3.6;
  for (let r = 0; r < 3; r++) {
    add(group, box(long * 2 + 3, 0.8, 1.35), mat(r % 2 ? '#ff8a5c' : '#fffdf6'), 0, 0.35 + r * 0.8, back - r * 1.35);
    for (let x = -long - 0.8; x < long + 1; x += 0.98) if (rng() > 0.13) fans.push({ o: new THREE.Matrix4(), x: x + (r % 2) * 0.35, y: 0.75 + r * 0.8, z: back - r * 1.35, k: rng() });
  }
  const skin = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const many = [body, head].map((geo) => {
    const m = new THREE.InstancedMesh(geo, skin, fans.length);
    fans.forEach((f, i) => m.setColorAt(i, new THREE.Color(CROWD[Math.floor(f.k * 8)]!)));
    m.castShadow = true;
    m.frustumCulled = false;
    people.add(m);
    return m;
  });
  group.add(people);

  // Palms, parasols, a lifeguard's chair
  const leaf = new THREE.SphereGeometry(0.5, 10, 8);
  const bark = [mat('#a8693a'), mat('#94592f')];
  const green = [mat('#3bb05b'), mat('#2f9c50')];
  for (const [x, z, s] of [[-long - 5, back - 1, 1.15], [long + 5.2, back - 0.5, 1.2], [-long - 8.5, 0.5, 1], [long + 9, -2.5, 1.05]] as const) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    for (let i = 0; i < 6; i++) add(g, new THREE.CylinderGeometry(0.19, 0.26, 1, 12), bark[i % 2]!, i * i * 0.04, 0.5 + i * 0.95, 0);
    const top = new THREE.Group();
    top.position.set(1, 5.9, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      let from = new THREE.Vector3();
      for (let k = 1; k < 5; k++) {
        const to = new THREE.Vector3(Math.cos(a) * k * 0.62, [0, 0.22, 0.12, -0.3, -0.95][k]!, Math.sin(a) * k * 0.62);
        const o = add(top, leaf, green[i % 2]!, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
        o.scale.set([0, 0.5, 0.62, 0.52, 0.3][k]!, 0.16, from.distanceTo(to) * 1.5);
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).normalize());
        from = to;
      }
    }
    g.add(top);
    const beat = rng() * 6;
    ticks.push((_f, _dt, t) => {
      top.rotation.z = Math.sin(t * 0.9 + beat) * 0.05;
      top.rotation.x = Math.cos(t * 0.7 + beat) * 0.04;
    });
    group.add(g);
  }
  for (const [x, z, a, b] of [[-long - 5, 3, '#ff5a47', '#fffdf6'], [long + 5.6, 2.6, '#35b7d8', '#fffdf6'], [long + 8.4, 5.5, '#ffc928', '#ff8a5c']] as const) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    add(g, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), mat('#fffdf6'), 0, 1.2, 0);
    for (let i = 0; i < 8; i++) add(g, new THREE.ConeGeometry(1.5, 0.6, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), mat(i % 2 ? a : b, { side: THREE.DoubleSide }), 0, 2.45, 0);
    add(g, box(0.9, 0.06, 2), mat(a), 1.4, 0.05, 0.4);
    g.rotation.y = rng();
    group.add(g);
  }

  let joy = 0;
  let last: Volley['phase'] | null = null;
  const place = new THREE.Matrix4();
  return {
    group,
    shake() {
      shiver = 1;
    },
    update(v: Volley | null, dt: number, time: number) {
      for (const t of ticks) t(still.fight, dt, time);
      const phase = v?.phase ?? null;
      if (phase !== last && (phase === 'point' || phase === 'over')) joy = phase === 'over' ? 9 : 2;
      last = phase;
      joy = Math.max(0, joy - dt);
      const hop = Math.min(1, joy);
      fans.forEach((f, i) => {
        const y = f.y + (hop > 0 ? Math.abs(Math.sin(time * 7 + f.k * 9)) * 0.32 * hop : Math.sin(time * 2 + f.k * 9) * 0.02);
        many[0]!.setMatrixAt(i, place.makeTranslation(f.x, y + 0.4, f.z));
        many[1]!.setMatrixAt(i, place.makeTranslation(f.x, y + 0.98, f.z));
      });
      for (const m of many) m.instanceMatrix.needsUpdate = true;
      shiver = Math.max(0, shiver - dt * 1.6);
      const p = cloth.geometry.getAttribute('position') as THREE.BufferAttribute;
      const wind = v?.wind ?? 0;
      for (let i = 0; i < p.count; i++) p.setX(i, Math.sin(p.getZ(i) * 2 + time * (wind ? 9 : 2)) * (0.02 + shiver * 0.16 + Math.abs(wind) * 0.03) * (p.getY(i) < 0 ? 1.4 : 0.4));
      p.needsUpdate = true;
      band.position.x = Math.sin(time * 30) * shiver * 0.04;
    },
  };
}
