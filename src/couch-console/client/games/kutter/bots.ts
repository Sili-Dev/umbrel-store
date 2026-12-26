import { HULL } from './land.ts';
import { DT, REST, type Bird, type Input, type Trip } from './sim.ts';

/** Seconds nobody holds the wheel before a computer takes it, and how long someone stands there before it gets up. */
const PATIENCE = 7;
const POLITE = 0.25;

const press = (o: Partial<Input>): Input => ({ ...REST, ...o });
const near = (b: Bird, lx: number) => b.mode === 'deck' && Math.abs(b.lx - lx) < 0.95;

/**
 * The computers of a crew. They press the same buttons as people and leave the good places to them:
 * they push and mend, one cranks where it is steep, and one steers only as long as no person does.
 */
export function helpers() {
  let free = 0;
  let asked = 0;
  const hands = new Map<number, { wait: number; tap: number }>();

  function act(t: Trip, b: Bird, job: 'helm' | 'winch' | 'push', k: number, alone: boolean, steep: boolean): Input {
    let own = hands.get(b.who.id);
    if (!own) hands.set(b.who.id, (own = { wait: 0, tap: 0 }));
    own.wait -= DT;
    own.tap -= DT;
    /** Nobody drums on a button 60 times a second. */
    const once = (o: Partial<Input>) => {
      if (own.wait > 0) return REST;
      own.wait = 0.45;
      return press(o);
    };
    const { boat } = t;
    const says = t.offer(b);
    const to = (x: number, z: number) => {
      const l = Math.hypot(x - b.x, z - b.z);
      return l < 0.15 ? {} : { x: (x - b.x) / Math.max(1, l), z: (z - b.z) / Math.max(1, l) };
    };
    if (b.mode === 'held') return b.t > 4 ? once({ secondTap: true }) : REST;
    if (boat.tipped) return says.main === 'Aufrichten' || b.mode === 'push' ? press({ main: true, mainTap: b.mode !== 'push' }) : press(to(boat.x, boat.z));
    if (b.mode === 'patch') return press({ main: true });
    if (says.main === 'Flicken') return press({ main: true, mainTap: true });
    if (b.carry) return once({ mainTap: true });

    if (b.mode === 'push') return job === 'push' ? press({ main: true }) : REST;
    if (b.mode === 'helm' || b.mode === 'winch') {
      if (b.mode !== job) return once({ exit: true });
      if (b.mode === 'helm') {
        // Slowly downhill, with a run-up through the soft sand.
        const fast = boat.x > 130 && boat.v > 3.2;
        const lane = boat.x > 136 && boat.x < 150 ? -1.6 : boat.x > 150 ? -0.6 : 0;
        return press({ main: !fast, second: fast, z: Math.max(-1, Math.min(1, (lane - boat.z) * 0.8)) });
      }
      if (says.main === 'Kurbeln' && own.tap < 0) {
        own.tap = 0.4;
        return press({ mainTap: true });
      }
      return says.main === 'Anker werfen' && (steep || alone) ? once({ mainTap: true }) : REST;
    }
    if (b.mode === 'foot' && job === 'push') {
      const s = t.toWorld(-3, 0, ((k % 3) - 1) * 0.7);
      return says.main === 'Schieben' && b.x < boat.x - 1.5 ? press({ main: true, mainTap: true }) : press(to(s.x, s.z));
    }
    if (b.mode === 'foot') return Math.hypot(b.x - boat.x, b.z - boat.z) < 3.4 && says.second === 'Aufspringen' ? once({ secondTap: true }) : press(to(boat.x, boat.z + (b.z > boat.z ? 1.5 : -1.5)));
    if (b.mode === 'deck') {
      if (job === 'push') return once({ secondTap: true, x: -1 });
      const goal = job === 'helm' ? HULL.helm : HULL.winch;
      return Math.abs(b.lx - goal) < 0.25 ? once(says.main === (job === 'helm' ? 'Ans Steuer' : 'An die Winde') ? { mainTap: true } : {}) : press({ x: Math.sign(goal - b.lx) });
    }
    return REST;
  }

  /** What each of them presses in this step. */
  return (t: Trip): Map<number, Input> => {
    const awake = t.birds.filter((b) => !b.asleep);
    const people = awake.filter((b) => b.who.id > 0);
    const crew = awake.filter((b) => b.who.id < 0);
    const taken = people.some((b) => b.mode === 'helm');
    // Whoever stands next to the wheel wants it.
    asked = people.some((b) => near(b, HULL.helm)) ? asked + DT : 0;
    free = taken || asked > POLITE ? 0 : free + DT;
    const steep = t.stuck > 1.5;
    const winching = steep || t.anchors.some((a) => a.at !== 'home');
    const steers = !taken && (!people.length || free > PATIENCE);
    // Two find room at the winch; one of the places stays free for a person.
    const cranks = winching && !people.some((b) => b.mode === 'winch');
    const alone = crew.length === 1 && steers;
    const jobs: ('helm' | 'winch')[] = [];
    if (steers && !(alone && cranks)) jobs.push('helm');
    if (cranks) jobs.push('winch');
    return new Map(crew.map((b, k) => [b.who.id, act(t, b, jobs[k] ?? 'push', k, alone, steep)]));
  };
}
