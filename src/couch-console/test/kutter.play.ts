import { DITCH, softness } from '../client/games/kutter/land.ts';
import { DT, REST, Trip, type Bird, type Input } from '../client/games/kutter/sim.ts';

export const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const crew = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `V${i + 1}`, color: i, char: i % 4 }));
const press = (o: Partial<Input>): Input => ({ ...REST, ...o });

/** Uses only what a phone can do. The first bird drives or cranks, the second cranks, the others push. */
export function mind() {
  let wait = 0;
  let tap = 0;
  return (t: Trip, b: Bird, i: number): Input => {
    wait -= DT;
    tap -= DT;
    const once = (o: Partial<Input>) => (wait > 0 ? REST : ((wait = 0.45), press(o)));
    const boat = t.boat;
    const says = t.offer(b);
    const far = b.mode === 'foot';
    const to = (x: number, z: number) => {
      const l = Math.hypot(x - b.x, z - b.z);
      return l < 0.15 ? {} : { x: (x - b.x) / Math.max(1, l), z: (z - b.z) / Math.max(1, l) };
    };
    if (boat.tipped) return says.main === 'Aufrichten' || b.mode === 'push' ? press({ main: true, mainTap: b.mode !== 'push' }) : press(to(boat.x, boat.z));
    if (b.carry && says.main !== 'Eingraben') return once({ mainTap: true });
    const steep = t.stuck > 1.5;
    const winching = t.anchors.some((a) => a.at !== 'home');
    const alone = t.crew === 1;
    const job = i === 0 ? (alone && (steep || winching) ? 'winch' : 'helm') : i === 1 && (steep || winching) ? 'winch' : 'push';
    if (job === 'push' && b.mode === 'push') return press({ main: true });
    if (job === 'push' && far) {
      const s = t.toWorld(-3, 0, ((i % 3) - 1) * 0.7);
      return says.main === 'Schieben' && b.x < boat.x - 1.5 ? press({ main: true, mainTap: true }) : press(to(s.x, s.z));
    }
    if (job === 'push' && b.mode === 'deck') return once({ secondTap: true, x: -1 });
    if (far) return Math.hypot(b.x - boat.x, b.z - boat.z) < 3.4 && says.second === 'Aufspringen' ? once({ secondTap: true }) : press(to(boat.x, boat.z + (b.z > boat.z ? 1.5 : -1.5)));
    if (b.mode === 'deck') {
      const goal = job === 'helm' ? -1.2 : 1.35;
      return Math.abs(b.lx - goal) < 0.25 ? once({ mainTap: true }) : press({ x: Math.sign(goal - b.lx) });
    }
    if (b.mode !== job && says.exit) return once({ exit: true });
    if (b.mode === 'helm') {
      // Slowly downhill, with a run-up through the soft sand.
      const fast = boat.x > 130 && boat.v > 3.2;
      const lane = boat.x > 136 && boat.x < 150 ? -1.6 : boat.x > 150 ? -0.6 : 0;
      return press({ main: !fast, second: fast, z: Math.max(-1, Math.min(1, (lane - boat.z) * 0.8)) });
    }
    if (b.mode === 'winch') {
      if (says.main === 'Kurbeln' && tap < 0) return (tap = 0.4), press({ mainTap: true });
      if (says.main === 'Anker werfen' && (steep || alone)) return once({ mainTap: true });
    }
    return REST;
  };
}

export function travel(n: number, seed = 5, limit = 900, each?: (t: Trip) => void) {
  const t = new Trip(crew(n), seeded(seed));
  const minds = t.birds.map(() => mind());
  while (!t.done && t.time < limit) {
    t.step(DT, t.birds.map((b, i) => minds[i]!(t, b, i)));
    each?.(t);
  }
  return t;
}
export const quiet = (t: Trip, seconds: number, inputs: Input[] = []) => {
  for (let s = 0; s < seconds; s += DT) t.step(DT, inputs);
};
export { DITCH, press, softness };
