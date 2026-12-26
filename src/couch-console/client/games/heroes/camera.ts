import { cap, type Battle, type Fighter } from './sim.ts';

// Who films: always everybody in the picture, but from where it looks best. No drawing in here.

/** The furthest it turns to the side during a fight. Sticks are turned along with it. */
export const SIDE = 0.36;
/** How steeply it looks down, on a crowd close together and on the whole place. */
const LOW = 0.54;
const HIGH = 0.8;
const FLIGHT = 1.3;

interface Aim { x: number; y: number; z: number; d: number; yaw: number; pitch: number }
export interface Frame { aspect: number; tan: number; lobby: boolean; podium: boolean }
const ease = (t: number) => t * t * (3 - 2 * t);

export class Camera {
  aim: Aim = { x: 0, y: 1, z: 2, d: 40, yaw: 0, pitch: HIGH };
  roll = 0;
  /** Somebody who does not like motion gets a camera that only follows. */
  calm = false;
  private time = 0;
  private fresh = true;
  /** A hard blow pulls it closer for a moment, and tips it. */
  private punch = 0;
  private tip = 0;

  reset() {
    this.fresh = true;
    this.punch = this.tip = this.roll = 0;
  }
  /** How hard, 0 to 1, and which way it tips. */
  hit(n: number, side = 1) {
    if (this.calm || n < this.punch) return;
    this.punch = cap(n, 0, 1);
    this.tip = this.punch * side;
  }

  update(dt: number, b: Battle, o: Frame) {
    this.time += dt;
    this.punch *= Math.exp(-dt * 4.5);
    this.tip *= Math.exp(-dt * 5);
    this.roll = this.tip * 0.035;
    const want = o.lobby ? this.stand(b, o) : this.fight(b, o);
    if (this.fresh) this.aim = { ...want };
    this.fresh = false;
    const a = this.aim;
    // Quickly back when somebody leaves the picture, slowly closer.
    const rate = { x: 2.8, y: 2.4, z: 2.8, d: want.d > a.d ? 3.4 : 1.5, yaw: 1.1, pitch: 1.2 };
    for (const k of ['x', 'y', 'z', 'd', 'yaw', 'pitch'] as const) a[k] += (want[k] - a[k]) * (1 - Math.exp(-dt * rate[k]));
    // The flight over the place, until it counts down.
    const t = o.lobby || this.calm ? 0 : cap((b.countdown - 0.5) / 2.9, 0, 1);
    if (t > 0) {
      const k = ease(t);
      return { ...a, yaw: a.yaw - FLIGHT * k, pitch: a.pitch - 0.24 * k, d: a.d + (46 - a.d) * k, x: a.x * (1 - k), z: a.z * (1 - k) };
    }
    return { ...a, d: a.d * (1 - this.punch * 0.09) };
  }

  /** The lobby, and the podium: from the front, at the height of their eyes. */
  private stand(b: Battle, o: Frame): Aim {
    const n = b.fighters.length > 4 ? Math.ceil(b.fighters.length / 2) : b.fighters.length;
    // Left of the table is less than half of the picture.
    const half = o.podium ? (b.fighters.some((f) => f.sort === 'villain') ? 7 : Math.max(4.6, Math.ceil((b.fighters.length - 1) / 2) * 2.4 + 1.3)) * 2.1 : Math.max(6, n * 1.7 + 1.5);
    const pitch = 0.2;
    const high = Math.sin(pitch) * 3 + ((o.podium ? 5.4 : 2.6) / 2) * Math.cos(pitch) + 1.2;
    return { x: 0, y: (o.podium ? 5.4 : 2.6) / 2 - 0.1, z: 4, d: Math.max(Math.max(half, 7.5) / (o.tan * o.aspect), high / o.tan) + 3 * Math.cos(pitch), yaw: Math.sin(this.time * 0.25) * 0.14, pitch };
  }

  private fight(b: Battle, o: Frame): Aim {
    let seen = b.fighters.filter((f) => f.state !== 'out' && f.y > -3 && f.sort !== 'fan');
    // It is over: only whoever has won.
    if (b.over && b.winner && typeof b.winner === 'object') seen = [b.winner];
    if (!seen.length) return this.aim;
    const mean = (of: (f: Fighter) => number) => seen.reduce((n, f) => n + of(f), 0) / seen.length;
    const [mx, mz] = [mean((f) => f.x), mean((f) => f.z)];
    const [xx, zz, xz] = [mean((f) => (f.x - mx) ** 2), mean((f) => (f.z - mz) ** 2), mean((f) => (f.x - mx) * (f.z - mz))];
    // Opponents rather side by side than one behind the other; at the edges it looks outwards a little; and it is never quite still.
    const lean = this.calm ? 0 : (-0.6 * xz) / (xx + zz + 6) - (mx / 22) * 0.16 + Math.sin(this.time * 0.21) * 0.09;
    const yaw = b.over && !this.calm ? this.aim.yaw + 0.4 : cap(lean, -SIDE, SIDE);
    const [c, s] = [Math.cos(this.aim.yaw), Math.sin(this.aim.yaw)];
    // To the right in the picture, and towards the camera.
    const right = (f: Fighter) => f.x * c - f.z * s;
    const front = (f: Fighter) => f.x * s + f.z * c;
    const pad = b.show ? 3 : 2.3;
    const [u0, u1] = [Math.min(...seen.map(right)) - pad, Math.max(...seen.map(right)) + pad];
    const [v0, v1] = [Math.min(...seen.map(front)) - 1.5, Math.max(...seen.map(front)) + 1.5];
    const y0 = Math.min(...seen.map((f) => f.y));
    const y1 = Math.max(...seen.map((f) => (f.sort === 'villain' ? f.y + (b.show!.act === 2 ? 11.5 : 6.5) : Math.min(13, f.y + f.h))));
    const near = this.calm ? 0 : 1 - cap((Math.max(u1 - u0, (v1 - v0) * 1.4) - 8) / 18, 0, 1);
    const pitch = HIGH - (HIGH - LOW) * near;
    const half = Math.max((u1 - u0) / 2, 7.5 - near * 1.7);
    const deep = Math.max((v1 - v0) / 2, 3);
    // Room for the cards below and the clock above.
    const steep = this.aim.pitch;
    const high = deep * Math.sin(steep) + ((y1 - y0) / 2) * Math.cos(steep) + 2.2;
    // Ahead of them, where they are running; and a glance at what is about to happen.
    const lead = this.calm ? [0, 0] : [cap(mean((f) => f.vx) * 0.22, -1.2, 1.2), cap(mean((f) => f.vz) * 0.22, -1.2, 1.2)];
    const look = b.event && b.event.warn > 0 && !this.calm ? 0.1 : 0;
    const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2 + 0.8];
    const [x, z] = [u * c + v * s + lead[0]!, -u * s + v * c + lead[1]!];
    return {
      x: x + ((b.event?.x ?? x) - x) * look, z: z + ((b.event?.z ?? z) - z) * look, y: (y0 + y1) / 2 - 0.6, yaw, pitch,
      d: (Math.max(half / (o.tan * o.aspect), high / o.tan) + deep * Math.cos(steep)) * (1 + look),
    };
  }

  /** What „up“ and „right“ on a phone mean in the place, as it is filmed right now. */
  turn(mx: number, mz: number): [number, number] {
    const [c, s] = [Math.cos(this.aim.yaw), Math.sin(this.aim.yaw)];
    return [mx * c + mz * s, mz * c - mx * s];
  }
}
