import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Camera, SIDE } from '../client/games/heroes/camera.ts';
import { HEROES } from '../client/games/heroes/cast.ts';
import { Battle, REST } from '../client/games/heroes/sim.ts';
import { PLACE_IDS } from '../client/games/heroes/villains.ts';
import { DT, play, seeded } from './heroes.play.ts';

const FOV = 34;
const frame = { aspect: 16 / 9, tan: Math.tan((FOV * Math.PI) / 360), lobby: false, podium: false };
const battle = (n: number, mode: 'ffa' | 'boss', place = PLACE_IDS[0]!) => new Battle({ mode, place, heroes: HEROES.slice(0, n).map((h, i) => ({ id: i + 1, name: h.id, color: i, human: true, hero: i })) }, seeded(3));
function lens(a: { x: number; y: number; z: number; d: number; yaw: number; pitch: number }) {
  const c = new THREE.PerspectiveCamera(FOV, frame.aspect, 1, 240);
  c.position.set(a.x + Math.sin(a.yaw) * a.d * Math.cos(a.pitch), a.y + Math.sin(a.pitch) * a.d, a.z + Math.cos(a.yaw) * a.d * Math.cos(a.pitch));
  c.lookAt(a.x, a.y, a.z);
  c.updateMatrixWorld();
  return c;
}

describe('the camera', () => {
  it.each(PLACE_IDS.flatMap((p) => [[p, 'ffa'], [p, 'boss']] as const))('keeps everybody in the picture: %s, %s', (place, mode) => {
    const b = battle(5, mode, place);
    const film = new Camera();
    let [out, all, read] = [0, 0, 0];
    const yaws: number[] = [];
    const seen: number[] = [];
    play(b, 7, 60, () => {
      for (; read < b.log.length; read++) if (b.log[read]!.kind === 'ko') film.hit(1);
      const a = film.update(DT, b, frame);
      const c = lens(a);
      if (b.over) return;
      yaws.push(a.yaw), seen.push(a.d);
      for (const f of b.fighters) if (f.sort === 'hero' && f.state !== 'out' && f.y > -1) {
        const p = new THREE.Vector3(f.x, f.y + 1, f.z).project(c);
        all++;
        if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) out++;
      }
    });
    // Whoever is flung across the place or comes back elsewhere is out of it for a blink.
    expect(out / all).toBeLessThan(0.02);
    expect(Math.max(...yaws.map(Math.abs))).toBeLessThanOrEqual(SIDE + 0.01);
    // It does move.
    expect(Math.max(...yaws) - Math.min(...yaws)).toBeGreaterThan(0.15);
    expect(Math.max(...seen) / Math.min(...seen)).toBeGreaterThan(1.15);
  });
  it('flies in while it counts down, and has arrived when it starts', () => {
    const b = battle(4, 'ffa');
    const film = new Camera();
    const first = film.update(DT, b, frame);
    while (b.countdown > 0) b.step(DT, new Map(b.fighters.map((f) => [f.who.id, REST]))), film.update(DT, b, frame);
    const last = film.update(DT, b, frame);
    expect(Math.abs(first.yaw - last.yaw)).toBeGreaterThan(1);
    expect(last.yaw).toBeCloseTo(film.aim.yaw);
  });
  it('up on the stick is up in the picture, however it is turned', () => {
    const film = new Camera();
    for (const yaw of [-0.36, 0, 0.36]) {
      film.aim = { x: 0, y: 0, z: 0, d: 30, yaw, pitch: 0.7 };
      const [x, z] = film.turn(0, -1);
      const p = new THREE.Vector3(x, 0, z).project(lens(film.aim));
      expect(p.x).toBeCloseTo(0);
      expect(p.y).toBeGreaterThan(0);
      const [rx, rz] = film.turn(1, 0);
      const r = new THREE.Vector3(rx, 0, rz).project(lens(film.aim));
      expect(r.x).toBeGreaterThan(0);
      expect(r.y).toBeCloseTo(0);
    }
  });
  it('keeps still for those who do not like motion', () => {
    const b = battle(4, 'ffa');
    const film = new Camera();
    film.calm = true;
    film.hit(1);
    play(b, 3, 20, () => expect(film.update(DT, b, frame).yaw).toBeCloseTo(0));
    expect(film.roll).toBeCloseTo(0);
  });
});
