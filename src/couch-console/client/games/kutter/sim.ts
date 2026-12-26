import { beam, CHECKPOINT, deck, EDGE, GOAL, ground, HULL, PLANK, ROCKS, softness, SPARE, START, sm, type Rock } from './land.ts';

export const DT = 1 / 60;
const G = 9.8;
/** Birds fall faster than the cutter: that feels better on a stick. */
const FALL = 22;
export const WHEEL = 0.58;
export const AXLES = [-1.6, 0.05, 1.6];
export const TRACK = 1.25;
/** From the middle of a wheel to the keel. */
const RIDE = 0.12;
export const ROPE = 24;
const PATCH = 1.4;
/** Seconds on its side until everybody starts again at the last flag. */
const GIVE_UP = 25;

export interface Input {
  x: number;
  z: number;
  main: boolean;
  second: boolean;
  /** Pressed since the last step. */
  mainTap: boolean;
  secondTap: boolean;
  exit: boolean;
}
export const REST: Input = { x: 0, z: 0, main: false, second: false, mainTap: false, secondTap: false, exit: false };

export interface Who { id: number; name: string; color: number; char: number }
export type Mode = 'foot' | 'deck' | 'helm' | 'winch' | 'push' | 'patch' | 'tumble' | 'ring' | 'held';
export interface Stats { push: number; crank: number; drive: number; planks: number; patches: number; tumbles: number; jumps: number; throws: number; anchors: number; ride: number }
export interface Bird {
  who: Who;
  mode: Mode;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  heading: number;
  /** Where on the cutter, for everyone who is on it or holds on to it. */
  lx: number; lz: number;
  air: boolean;
  /** Seconds in this mode. */
  t: number;
  carry: Plank | Anchor | Bird | null;
  /** Seconds away from the cutter. */
  lost: number;
  /** Whose phone is gone sleeps on deck. */
  asleep: boolean;
  stats: Stats;
}
export interface Plank { kind: 'plank'; at: 'rack' | 'bird' | 'laid'; x: number; z: number; /** Height of its two ends. */ a: number; b: number; lonely: number }
export interface Anchor { kind: 'anchor'; at: 'home' | 'bird' | 'fly' | 'set'; x: number; y: number; z: number; vx: number; vy: number; vz: number; rope: number; power: number; beat: number }
export interface Leak { lx: number; side: 1 | -1; fixed: number }
export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }
export type Happening = 'jump' | 'land' | 'thump' | 'crash' | 'leak' | 'patched' | 'plank' | 'throw' | 'anchor' | 'crank' | 'snap' | 'tumble' | 'ring' | 'tip' | 'upright' | 'flag' | 'goal' | 'reset' | 'grab' | 'bounce';
export interface Event { kind: Happening; x: number; y: number; z: number; char?: number }
export interface Cutter {
  x: number; y: number; z: number; yaw: number; pitch: number; roll: number;
  v: number; vy: number; vp: number; vr: number;
  air: boolean;
  gas: number;
  brake: boolean;
  parked: boolean;
  /** Lies on this side. */
  tipped: -1 | 0 | 1;
  lift: number;
  down: number;
  leaks: Leak[];
}
export interface Offer { main: string; second: string; exit: boolean }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const near = (v: number, goal: number, step: number) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
const isBird = (c: Bird['carry']): c is Bird => !!c && 'who' in c;

/** What a phone may say. Null for anything else. */
export function cleanStick(d: unknown): { x: number; z: number } | null {
  const m = d as { x?: unknown; z?: unknown } | null;
  if (!m || typeof m !== 'object' || typeof m.x !== 'number' || typeof m.z !== 'number' || !Number.isFinite(m.x) || !Number.isFinite(m.z)) return null;
  const l = Math.max(1, Math.hypot(m.x, m.z));
  return { x: m.x / l, z: m.z / l };
}

export class Trip {
  birds: Bird[] = [];
  boat: Cutter;
  planks: Plank[];
  anchors: Anchor[];
  rocks: Rock[] = ROCKS.map((r) => ({ ...r }));
  balls: Ball[] = [];
  events: Event[] = [];
  time = 0;
  flag = START;
  done = false;
  /** Seconds the cutter has not come further although someone tries. */
  stuck = 0;
  private best = START;
  private ballIn = 3;
  private rng: () => number;

  constructor(crew: Who[], rng: () => number = Math.random) {
    this.rng = rng;
    this.boat = this.fresh(START);
    this.planks = [...SPARE.map(({ x, z }) => this.laid({ kind: 'plank', at: 'laid', x, z, a: 0, b: 0, lonely: -1 })), ...[0, 1].map((): Plank => ({ kind: 'plank', at: 'rack', x: 0, z: 0, a: 0, b: 0, lonely: 0 }))];
    this.anchors = [this.newAnchor()];
    for (const w of crew) this.join(w);
  }

  // ---- Who is here

  join(who: Who) {
    const i = this.birds.length;
    const b: Bird = {
      who, mode: 'foot', x: this.boat.x - 3.6 - (i % 4) * 1.1, y: 0, z: i < 4 ? 2.6 : -2.6, vx: 0, vy: 0, vz: 0, heading: 0, lx: 0, lz: 0, air: false, t: 0, carry: null, lost: 0, asleep: false,
      stats: { push: 0, crank: 0, drive: 0, planks: 0, patches: 0, tumbles: 0, jumps: 0, throws: 0, anchors: 0, ride: 0 },
    };
    b.y = ground(b.x, b.z);
    this.birds.push(b);
    if (this.time > 0) this.ring(b);
    // Many hands get a second anchor.
    if (this.crew >= 6 && this.anchors.length < 2) this.anchors.push(this.newAnchor());
    return b;
  }
  /** Makes room for somebody else. */
  leave(id: number) {
    const b = this.birds.find((x) => x.who.id === id);
    if (!b) return;
    this.letGo(b);
    this.birds = this.birds.filter((x) => x !== b);
  }
  sleep(id: number, asleep: boolean) {
    const b = this.birds.find((x) => x.who.id === id);
    if (!b || b.asleep === asleep) return;
    this.letGo(b);
    this.aboard(b, -0.4, (this.birds.indexOf(b) % 3 - 1) * 0.5);
    b.asleep = asleep;
  }
  get crew() {
    return this.birds.filter((b) => !b.asleep).length;
  }
  /** One or two get help: less weight, a winch that holds by itself, a handbrake. */
  get small() {
    return this.crew <= 2;
  }
  private get weight() {
    return this.small ? 0.9 : this.crew >= 6 ? 1.2 : 1;
  }
  private newAnchor(): Anchor {
    return { kind: 'anchor', at: 'home', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rope: 0, power: 0, beat: 9 };
  }
  private fresh(x: number): Cutter {
    return { x, y: ground(x, 0) + WHEEL + RIDE, z: 0, yaw: 0, pitch: 0, roll: 0, v: 0, vy: 0, vp: 0, vr: 0, air: false, gas: 0, brake: false, parked: true, tipped: 0, lift: 0, down: 0, leaks: [] };
  }
  private tell(kind: Happening, at: { x: number; y?: number; z: number }, char?: number) {
    this.events.push({ kind, x: at.x, y: at.y ?? ground(at.x, at.z), z: at.z, ...(char === undefined ? {} : { char }) });
  }

  // ---- Places

  toWorld(lx: number, ly: number, lz: number) {
    const { x, y, z, yaw, pitch, roll } = this.boat;
    const [cr, sr, cp, sp, cy, sy] = [Math.cos(roll), Math.sin(roll), Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)];
    const y1 = ly * cr - lz * sr;
    const z1 = ly * sr + lz * cr;
    const x2 = lx * cp - y1 * sp;
    return { x: x + x2 * cy + z1 * sy, y: y + lx * sp + y1 * cp, z: z - x2 * sy + z1 * cy };
  }
  /** Seen from above; enough for everything that asks whether something is near. */
  toLocal(x: number, z: number) {
    const { yaw } = this.boat;
    const [dx, dz] = [x - this.boat.x, z - this.boat.z];
    return { lx: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(0.5, Math.cos(this.boat.pitch)), lz: dx * Math.sin(yaw) + dz * Math.cos(yaw) };
  }
  bow() {
    return this.toWorld(2.6, 1.95, 0);
  }
  /** Sand, or a plank that lies on it. */
  surface(x: number, z: number) {
    let y = ground(x, z);
    for (const p of this.planks) {
      if (p.at !== 'laid' || Math.abs(x - p.x) > PLANK.long || Math.abs(z - p.z) > PLANK.wide) continue;
      y = Math.max(y, p.a + ((x - p.x + PLANK.long) / (2 * PLANK.long)) * (p.b - p.a) + 0.09);
    }
    return y;
  }
  private planked(x: number, z: number) {
    return this.planks.some((p) => p.at === 'laid' && Math.abs(x - p.x) <= PLANK.long && Math.abs(z - p.z) <= PLANK.wide);
  }
  private laid(p: Plank) {
    p.at = 'laid';
    p.a = ground(p.x - PLANK.long, p.z);
    p.b = ground(p.x + PLANK.long, p.z);
    return p;
  }
  /** How far from the hull, along the sand. Negative is inside. */
  private gap(b: { x: number; z: number }) {
    const { lx, lz } = this.toLocal(b.x, b.z);
    const at = clamp(lx, HULL.back, HULL.front);
    const side = Math.abs(lz) - Math.max(0.25, beam(at));
    const d = lx === at ? side : Math.hypot(lx - at, Math.max(0, side));
    return { d, lx, lz, at };
  }

  // ---- What the big button does here

  /** The thing in reach, and what it is called on the phone. */
  private reach(b: Bird): { label: string; hold?: boolean; go: () => void } | null {
    if (b.carry) {
      const c = b.carry;
      if (isBird(c)) return { label: 'Werfen', go: () => this.toss(b, c) };
      return c.kind === 'plank' ? { label: 'Hinlegen', go: () => this.lay(b, c) } : { label: 'Eingraben', go: () => this.dig(b, c) };
    }
    const boat = this.boat;
    if (b.mode === 'deck') {
      const leak = this.leakNear(b);
      if (leak) return { label: 'Flicken', hold: true, go: () => this.set(b, 'patch') };
      const free = (m: Mode) => !this.birds.some((o) => o !== b && o.mode === m);
      const spots = [
        { d: Math.abs(b.lx - HULL.helm), ok: free('helm'), label: 'Ans Steuer', go: () => this.set(b, 'helm') },
        { d: Math.abs(b.lx - HULL.rack), ok: this.planks.some((p) => p.at === 'rack'), label: 'Planke nehmen', go: () => this.take(b, this.planks.find((p) => p.at === 'rack')!) },
        { d: Math.abs(b.lx - HULL.winch), ok: this.birds.filter((o) => o.mode === 'winch').length < 2, label: 'An die Winde', go: () => this.set(b, 'winch') },
      ].filter((s) => s.ok && s.d < 0.95).sort((p, q) => p.d - q.d);
      return spots[0] ?? this.mate(b);
    }
    if (b.mode !== 'foot' || b.air) return null;
    const { d, lx, lz } = this.gap(b);
    if (boat.tipped && d < 1.8) return { label: 'Aufrichten', hold: true, go: () => this.hold(b, lx, lz) };
    const anchor = this.anchors.find((a) => a.at === 'set' && Math.hypot(a.x - b.x, a.z - b.z) < 1.5);
    if (anchor) return { label: 'Anker nehmen', go: () => this.take(b, anchor) };
    const plank = this.planks.find((p) => p.at === 'laid' && Math.abs(p.x - b.x) < PLANK.long + 0.5 && Math.abs(p.z - b.z) < PLANK.wide + 0.5 && !this.under(p));
    if (plank) return { label: 'Planke nehmen', go: () => this.take(b, plank) };
    if (d < 1.1) {
      if (this.leakNear(b)) return { label: 'Flicken', hold: true, go: () => this.set(b, 'patch') };
      const home = this.anchors.find((a) => a.at === 'home');
      if (home && lx > 1.9) return { label: 'Anker nehmen', go: () => this.take(b, home) };
      return { label: 'Schieben', hold: true, go: () => this.hold(b, lx, lz) };
    }
    return this.mate(b);
  }
  private mate(b: Bird) {
    const o = this.birds.find((x) => x !== b && !x.asleep && (x.mode === 'foot' || x.mode === 'deck') && !isBird(x.carry) && x.mode === b.mode && Math.hypot(x.x - b.x, x.z - b.z) < 1.3);
    return o ? { label: `${o.who.name} hochheben`, go: () => this.lift(b, o) } : null;
  }
  private leakNear(b: Bird) {
    const { lx } = this.toLocal(b.x, b.z);
    return this.boat.leaks.find((l) => Math.abs(l.lx - lx) < 0.9);
  }
  /** A plank cannot be pulled from under the wheels. */
  private under(p: Plank) {
    return AXLES.some((a) => {
      const w = this.toWorld(a, 0, 0);
      return Math.abs(w.x - p.x) < PLANK.long + 0.4 && Math.abs(w.z - p.z) < PLANK.wide + 1;
    });
  }

  offer(b: Bird): Offer {
    switch (b.mode) {
      case 'helm':
        return { main: 'Gas', second: 'Bremse', exit: true };
      case 'winch': {
        const a = this.mine(b);
        return a.at === 'set' ? { main: 'Kurbeln', second: 'Anker einholen', exit: true } : { main: a.at === 'home' ? 'Anker werfen' : '–', second: '–', exit: true };
      }
      case 'push':
        return { main: this.boat.tipped ? 'Festhalten!' : 'Schieben', second: 'Springen', exit: false };
      case 'patch':
        return { main: 'Festhalten!', second: 'Springen', exit: false };
      case 'held':
        return { main: '–', second: 'Zappeln', exit: false };
      case 'tumble':
      case 'ring':
        return { main: '–', second: '–', exit: false };
      default:
        return { main: this.reach(b)?.label ?? 'Greifen', second: b.mode === 'deck' ? 'Springen' : this.gap(b).d < 1.5 && !this.boat.tipped ? 'Aufspringen' : 'Springen', exit: false };
    }
  }
  /** A word of help for the big screen, when it is needed. */
  tip(): string {
    const b = this.boat;
    if (this.done) return '';
    if (b.tipped) return 'Umgekippt! Alle ran, festhalten und aufrichten.';
    if (b.leaks.length > 1) return 'Der Kessel verliert Dampf. Lecks flicken, sonst fehlt die Kraft.';
    if (this.time > 6 && this.best < START + 2 && !this.birds.some((o) => o.mode === 'helm')) return 'An Bord springen, ans Steuer und Gas geben.';
    if (this.stuck < 4) return '';
    const at = AXLES.map((a) => this.toWorld(a, 0, 0).x);
    if (at.some((x) => Math.abs(x - 94) < 2)) return 'Ein Graben! Planke darüberlegen oder mit der Winde herausziehen.';
    if (at.some((x) => softness(x) > 0.5)) return 'Weicher Sand! Planken vor die Räder, schieben oder Winde.';
    return 'Zu steil! Anker weit nach oben bringen und kurbeln. Schieben hilft.';
  }

  // ---- Doing things

  private set(b: Bird, mode: Mode) {
    b.mode = mode;
    b.t = 0;
  }
  private letGo(b: Bird) {
    const c = b.carry;
    b.carry = null;
    if (isBird(c)) {
      this.set(c, 'foot');
      c.air = true;
    } else if (c?.kind === 'plank') {
      Object.assign(c, { x: b.x, z: clamp(b.z, -4.5, 4.5), lonely: 0 });
      this.laid(c);
    } else if (c) c.at = 'home';
    for (const o of this.birds) if (o.carry === b) o.carry = null;
  }
  private take(b: Bird, c: Plank | Anchor) {
    c.at = 'bird';
    b.carry = c;
    this.tell('grab', b);
  }
  private lay(b: Bird, p: Plank) {
    b.carry = null;
    if (b.mode === 'deck') {
      p.at = 'rack';
      this.tell('plank', b);
      return;
    }
    p.x = b.x + Math.cos(b.heading) * 1.5;
    p.z = b.z + Math.sin(b.heading) * 0.8;
    // It finds the way of the wheels by itself when it is close.
    if (Math.abs(p.z - this.boat.z) < 2.6) p.z = this.boat.z;
    p.z = clamp(p.z, -4.6, 4.6);
    // And it does not end up half in the ditch.
    if (Math.abs(p.x - 94) < 1.9) p.x = 94;
    p.lonely = 0;
    this.laid(p);
    b.stats.planks++;
    this.tell('plank', p);
  }
  private dig(b: Bird, a: Anchor) {
    b.carry = null;
    if (b.mode === 'deck') {
      a.at = 'home';
      return;
    }
    a.x = b.x + Math.cos(b.heading) * 0.8;
    a.z = clamp(b.z + Math.sin(b.heading) * 0.8, -EDGE + 0.8, EDGE - 0.8);
    this.anchored(a);
    b.stats.anchors++;
  }
  private anchored(a: Anchor) {
    a.at = 'set';
    a.y = ground(a.x, a.z);
    a.rope = this.span(a);
    a.power = 0;
    this.tell('anchor', a);
  }
  private span(a: Anchor) {
    const b = this.bow();
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
  /** Two at the winch share one anchor, or have one each. */
  private mine(b: Bird) {
    const i = this.birds.filter((o) => o.mode === 'winch').indexOf(b);
    return this.anchors[Math.max(0, i) % this.anchors.length]!;
  }
  private hold(b: Bird, lx: number, lz: number) {
    // Behind the stern there is room for two rows of three; the nearest free place counts.
    const others = this.birds.filter((o) => o !== b && o.mode === 'push');
    const places = lx < HULL.back
      ? [-0.45, -1.35].flatMap((back) => [-0.85, 0, 0.85].map((z) => ({ lx: HULL.back + back, lz: z })))
      : [0, 0.8, -0.8, 1.6, -1.6].map((more) => clamp(lx + more, HULL.back + 0.2, HULL.front - 0.2)).map((at) => ({ lx: at, lz: Math.sign(lz || 1) * (beam(at) + 0.42) }));
    const free = places.filter((p) => !others.some((o) => Math.hypot(o.lx - p.lx, o.lz - p.lz) < 0.6));
    const far = (p: { lx: number; lz: number }) => Math.hypot(p.lx - lx, p.lz - lz) + (p.lx < HULL.back - 1 ? 2 : 0);
    Object.assign(b, (free.length ? free : places).sort((p, q) => far(p) - far(q))[0]!);
    this.set(b, 'push');
  }
  private lift(b: Bird, o: Bird) {
    this.letGo(o);
    this.set(o, 'held');
    b.carry = o;
    this.tell('grab', o, o.who.char);
  }
  private toss(b: Bird, o: Bird) {
    b.carry = null;
    this.set(o, 'foot');
    Object.assign(o, { air: true, vx: Math.cos(b.heading) * 7, vz: Math.sin(b.heading) * 7, vy: 8, y: b.y + 1.5 });
    b.stats.throws++;
    this.tell('throw', o, o.who.char);
  }
  private knock(b: Bird, vx: number, vz: number, vy = 7) {
    if (b.mode === 'tumble' || b.mode === 'ring') return;
    if (b.mode === 'held') for (const o of this.birds) if (o.carry === b) o.carry = null;
    this.letGo(b);
    this.set(b, 'tumble');
    Object.assign(b, { vx, vz, vy, air: true });
    b.stats.tumbles++;
    this.tell('tumble', b, b.who.char);
  }
  private aboard(b: Bird, lx: number, lz: number) {
    this.set(b, 'deck');
    Object.assign(b, { lx, lz, air: false, vx: 0, vy: 0, vz: 0, lost: 0 });
    this.follow(b);
  }
  private ring(b: Bird) {
    this.letGo(b);
    this.set(b, 'ring');
    b.lost = 0;
    this.tell('ring', b, b.who.char);
  }
  private follow(b: Bird) {
    Object.assign(b, this.toWorld(b.lx, deck(b.lx), b.lz));
  }

  /** Back to the last flag, everything on board. */
  private restart() {
    const leaks = this.boat.leaks.slice(0, 1);
    this.boat = { ...this.fresh(this.flag), leaks };
    for (const a of this.anchors) a.at = 'home';
    for (const p of this.planks) if (p.at === 'bird' || p.x > this.flag + 5 || p.lonely >= 0) Object.assign(p, { at: 'rack', lonely: 0 });
    this.birds.forEach((b, i) => {
      b.carry = null;
      this.aboard(b, -0.7 + (i % 4) * 0.55, i < 4 ? 0.45 : -0.45);
    });
    this.stuck = 0;
    this.best = this.flag;
    this.tell('reset', this.boat);
  }

  // ---- One step

  step(dt: number, inputs: Input[]) {
    if (this.done) inputs = this.birds.map(() => REST);
    else this.time += dt;
    this.boat.gas = 0;
    this.boat.brake = false;
    let push = 0;
    let lift = 0;
    this.birds.forEach((b, i) => {
      const n = b.asleep ? REST : inputs[i] ?? REST;
      b.t += dt;
      const r = this.move(b, n, dt);
      push += r;
      if (b.mode === 'push' && this.boat.tipped) lift++;
    });
    this.crowd();
    this.items(dt);
    this.drive(dt, push, lift);
    this.roll(dt);
    // On board everyone goes with the cutter.
    for (const b of this.birds) {
      if (b.mode === 'deck' && !b.air) this.follow(b);
      if (b.mode === 'helm') this.settle(b, HULL.helm, 0);
      if (b.mode === 'winch') this.settle(b, HULL.winch - 0.5, (this.birds.filter((o) => o.mode === 'winch').indexOf(b) ? -1 : 1) * 0.35);
      if (b.mode === 'push') {
        const w = this.toWorld(b.lx, 0, b.lz);
        Object.assign(b, { x: w.x, z: w.z, y: this.surface(w.x, w.z) });
      }
      if (isBird(b.carry)) Object.assign(b.carry, { x: b.x, y: b.y + 1.35, z: b.z, heading: b.heading });
    }
  }
  private settle(b: Bird, lx: number, lz: number) {
    b.lx = lx;
    b.lz = lz;
    b.heading = -this.boat.yaw;
    this.follow(b);
  }

  /** Moves one bird; what comes back is how hard it pushes the cutter. */
  private move(b: Bird, n: Input, dt: number): number {
    const boat = this.boat;
    const speed = Math.hypot(n.x, n.z);
    if (boat.tipped && ['deck', 'helm', 'winch', 'patch'].includes(b.mode) && !b.air) this.knock(b, (this.rng() - 0.5) * 3, boat.tipped * 5);
    switch (b.mode) {
      case 'ring':
        // Floats back on a lifebuoy.
        if (b.t > 2.2 && !boat.tipped) {
          this.aboard(b, -0.2, 0);
          return 0;
        }
        Object.assign(b, { x: near(b.x, boat.x, 40 * dt), z: near(b.z, 0, 10 * dt), y: near(b.y, boat.y + 3.2 + Math.max(0, 2.2 - b.t) * 2, 22 * dt) });
        return 0;
      case 'held':
        if (n.secondTap) {
          for (const o of this.birds) if (o.carry === b) o.carry = null;
          this.set(b, 'foot');
          Object.assign(b, { air: true, vy: 7, vx: n.x * 4, vz: n.z * 4 });
        }
        return 0;
      case 'tumble':
        this.fly(b, dt);
        if (!b.air) {
          b.vx *= 1 - 3 * dt;
          b.vz *= 1 - 3 * dt;
          if (b.t > 1.2) this.set(b, 'foot');
        }
        return 0;
      case 'helm':
        boat.parked = n.second;
        boat.brake = n.second;
        boat.gas = n.main ? (n.x < -0.4 ? -0.6 : 1) : 0;
        if (Math.abs(boat.v) > 0.05) boat.yaw = near(boat.yaw, clamp(-n.z, -1, 1) * 0.6 * (speed > 0.15 ? 1 : 0), Math.min(1, Math.abs(boat.v) * 0.35) * 0.8 * dt);
        b.stats.drive += Math.abs(boat.v) * dt;
        if (n.exit) {
          // Two can not think of everything: then the handbrake holds.
          boat.parked ||= this.small;
          this.aboard(b, HULL.helm + 0.75, 0.3);
        }
        return 0;
      case 'winch': {
        const a = this.mine(b);
        if (n.exit) {
          this.aboard(b, HULL.winch - 0.6, 0);
          return 0;
        }
        if (a.at === 'home' && n.mainTap) {
          const w = this.bow();
          const aim = -boat.yaw + (speed > 0.3 ? clamp(n.z, -1, 1) * 0.6 : 0);
          Object.assign(a, { at: 'fly', x: w.x, y: w.y, z: w.z, vx: Math.cos(aim) * 13, vz: Math.sin(aim) * 13, vy: 8 });
          b.stats.anchors++;
          this.tell('throw', w);
        } else if (a.at === 'set' && n.secondTap) {
          a.at = 'home';
          this.tell('snap', b);
        } else if (a.at === 'set' && n.mainTap) {
          // A steady pull is worth more than hammering.
          a.power = Math.min(1, a.power + (a.beat > 0.24 ? 0.55 : 0.2));
          a.beat = 0;
          b.stats.crank++;
          this.tell('crank', b);
        }
        return 0;
      }
      case 'push': {
        if (n.secondTap) return this.hop(b, n), 0;
        if (!n.main || (Math.abs(boat.v) > 4 && !boat.tipped)) {
          this.set(b, 'foot');
          return 0;
        }
        b.stats.push += dt;
        b.heading = b.lx < HULL.back ? -boat.yaw : Math.atan2(-Math.cos(boat.yaw) * b.lz, -Math.sin(boat.yaw) * b.lz);
        const along = n.x * Math.cos(boat.yaw) - n.z * Math.sin(boat.yaw);
        return along < -0.4 ? -1 : 1;
      }
      case 'patch': {
        const leak = this.leakNear(b);
        if (n.secondTap || !n.main || !leak) {
          this.unpatch(b);
          return 0;
        }
        leak.fixed += dt / PATCH;
        if (leak.fixed >= 1) {
          boat.leaks = boat.leaks.filter((l) => l !== leak);
          b.stats.patches++;
          this.tell('patched', b);
          this.unpatch(b);
        }
        return 0;
      }
    }

    if (speed > 0.12) b.heading += clamp(Math.atan2(Math.sin(Math.atan2(n.z, n.x) - b.heading), Math.cos(Math.atan2(n.z, n.x) - b.heading)), -14 * dt, 14 * dt);
    const pace = b.carry ? 3.6 : 4.8;
    if (b.mode === 'deck' && !b.air) {
      // The stick means the screen, the deck turns with the cutter.
      const [c, s] = [Math.cos(boat.yaw), Math.sin(boat.yaw)];
      b.lx = clamp(b.lx + (n.x * c - n.z * s) * pace * 0.75 * dt, HULL.back + 0.3, HULL.front - 0.75);
      const w = Math.max(0.12, beam(b.lx) - 0.32);
      b.lz = clamp(b.lz + (n.x * s + n.z * c) * pace * 0.75 * dt, -w, w);
      b.stats.ride += Math.abs(boat.v) * dt;
      if (n.secondTap) return this.hop(b, n), 0;
      if (n.mainTap) this.reach(b)?.go();
      return 0;
    }
    // Without a thumb on the stick the swing of a jump or a throw stays.
    const grip = !b.air ? 14 : speed > 0.12 ? 4 : 0.6;
    if (b.lost >= 0) {
      b.vx += (n.x * pace - b.vx) * Math.min(1, grip * dt);
      b.vz += (n.z * pace - b.vz) * Math.min(1, grip * dt);
    }
    this.fly(b, dt);
    if (!b.air && n.secondTap) this.hop(b, n);
    else if (!b.air && (b.mode as Mode) === 'foot') {
      const r = this.reach(b);
      if (r && (n.mainTap || (r.hold && n.main && b.t > 0.4))) r.go();
    }
    // Left behind, or the rope is at its end.
    if (b.carry && !isBird(b.carry) && b.carry.kind === 'anchor') {
      const w = this.bow();
      const d = Math.hypot(b.x - w.x, b.z - w.z);
      if (d > ROPE) {
        b.x = w.x + ((b.x - w.x) / d) * ROPE;
        b.z = w.z + ((b.z - w.z) / d) * ROPE;
      }
    }
    if (b.lost >= 0) b.lost = Math.abs(b.x - boat.x) > 27 ? b.lost + dt : 0;
    if (b.y < ground(b.x, 0) - 7 || b.lost > 4) this.ring(b);
    return 0;
  }
  private unpatch(b: Bird) {
    const { d } = this.gap(b);
    if (d < -0.1 && b.y > this.boat.y + 0.5) this.set(b, 'deck');
    else this.set(b, 'foot');
  }
  private hop(b: Bird, n: Input) {
    const boat = this.boat;
    b.stats.jumps++;
    this.tell('jump', b, b.who.char);
    if (b.mode === 'deck') {
      const w = Math.hypot(n.x, n.z);
      Object.assign(b, { air: true, vy: 7.5, vx: n.x * 5 + (w > 0.2 ? 0 : boat.v * Math.cos(boat.yaw)), vz: n.z * 5 - (w > 0.2 ? 0 : boat.v * Math.sin(boat.yaw)) });
      this.set(b, 'foot');
      return;
    }
    const { d, at, lz } = this.gap(b);
    this.set(b, 'foot');
    b.air = true;
    b.vy = 8.4;
    // Next to the cutter a jump always ends on board.
    if (d < 1.5 && !boat.tipped && (d < 0.9 || Math.hypot(n.x, n.z) < 0.2 || (this.boat.x - b.x) * n.x + (this.boat.z - b.z) * n.z > 0)) {
      const goal = clamp(at, HULL.back + 0.4, HULL.front - 0.9);
      const w = this.toWorld(goal, deck(goal), clamp(lz, -0.5, 0.5));
      const up = Math.max(0.4, w.y - b.y) + 0.7;
      b.vy = Math.sqrt(2 * FALL * up);
      const t = b.vy / FALL + Math.sqrt((2 * 0.7) / FALL);
      b.vx = (w.x - b.x) / t + boat.v * Math.cos(boat.yaw);
      b.vz = (w.z - b.z) / t - boat.v * Math.sin(boat.yaw);
      b.lost = -1;
    }
  }
  /** Through the air, onto sand, planks or the deck. */
  private fly(b: Bird, dt: number) {
    const boat = this.boat;
    // On its way on board nobody is stopped by the hull or steers away.
    const boarding = b.air && b.lost < 0;
    b.vy -= FALL * dt;
    b.x = Math.max(1, b.x + b.vx * dt);
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const { d, lx, lz } = this.gap(b);
    if (d < -0.08 && !boat.tipped && b.vy < 0) {
      const top = this.toWorld(lx, deck(lx), lz).y;
      if (b.y < top + 0.05 && b.y > top - 0.9) {
        const mode = b.mode;
        this.aboard(b, clamp(lx, HULL.back + 0.3, HULL.front - 0.75), lz);
        if (mode === 'tumble') this.tell('thump', b);
        this.tell('land', b);
        return;
      }
    }
    const floor = Math.abs(b.z) > EDGE ? -Infinity : this.surface(b.x, b.z);
    if (b.y <= floor) {
      if (b.vy < -6) this.tell('land', b);
      if (b.mode === 'tumble' && b.vy < -4) b.vy *= -0.4;
      else {
        b.vy = 0;
        b.air = false;
      }
      b.y = floor;
      if (b.lost < 0) b.lost = 0;
    } else if (!b.air && b.y - floor < 0.35 && b.vy > -3) b.y = floor;
    else b.air = true;
    if (boarding) return;
    // The hull is in the way, and runs people over.
    if (d < 0.3 && b.y < boat.y + 0.9 && !b.air) {
      const s = Math.sign(lz || 1);
      const w = lx > HULL.back && lx < HULL.front ? { lx, lz: s * (Math.max(0.25, beam(lx)) + 0.32) } : { lx: lx < 0 ? HULL.back - 0.32 : HULL.front + 0.32, lz };
      if (Math.abs(boat.v) > 2.6 && b.mode === 'foot' && Math.sign(boat.v) === Math.sign(lx) && Math.abs(lx) > 1.4) return this.knock(b, boat.v * 1.1, s * 4.5);
      const p = this.toWorld(w.lx, 0, w.lz);
      b.x += (p.x - b.x) * Math.min(1, 16 * dt);
      b.z += (p.z - b.z) * Math.min(1, 16 * dt);
    }
    for (const r of this.rocks) {
      const [dx, dz] = [b.x - r.x, b.z - r.z];
      const l = Math.hypot(dx, dz);
      if (l < r.r + 0.35 && b.y < ground(r.x, r.z) + r.r) {
        b.x = r.x + (dx / (l || 1)) * (r.r + 0.35);
        b.z = r.z + (dz / (l || 1)) * (r.r + 0.35);
      }
    }
  }
  /** Nobody stands inside somebody else. */
  private crowd() {
    const on = this.birds.filter((b) => (b.mode === 'foot' || b.mode === 'deck') && !b.air);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const [p, q] = [on[i]!, on[j]!];
      if (p.mode !== q.mode) continue;
      const [dx, dz] = p.mode === 'deck' ? [q.lx - p.lx, q.lz - p.lz] : [q.x - p.x, q.z - p.z];
      const l = Math.hypot(dx, dz) || 0.01;
      const over = ((p.mode === 'deck' ? 0.45 : 0.75) - l) / 2;
      if (over <= 0) continue;
      const k = (over / l) * 0.2;
      if (p.mode === 'deck') {
        p.lx = clamp(p.lx - dx * k, HULL.back + 0.3, HULL.front - 0.75);
        q.lx = clamp(q.lx + dx * k, HULL.back + 0.3, HULL.front - 0.75);
      } else {
        p.x -= dx * k; p.z -= dz * k;
        q.x += dx * k; q.z += dz * k;
      }
    }
  }

  private items(dt: number) {
    const boat = this.boat;
    for (const a of this.anchors) {
      a.beat += dt;
      a.power = Math.max(0, a.power - 0.85 * dt);
      if (a.at === 'fly') {
        a.vy -= FALL * dt;
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.z = clamp(a.z + a.vz * dt, -EDGE + 0.8, EDGE - 0.8);
        if (a.y < ground(a.x, a.z)) this.anchored(a);
      }
    }
    for (const p of this.planks) {
      // Forgotten planks find their way back on board. Those of the dune wait until they were used.
      if (p.at === 'laid' && p.lonely >= 0) p.lonely = boat.x - p.x > 14 ? p.lonely + dt : 0;
      if (p.lonely > 6) Object.assign(p, { at: 'rack', lonely: 0 });
    }
    // On the long climb the wind plays with beach balls.
    if (boat.x > 98 && boat.x < 128 && !this.done) {
      this.ballIn -= dt;
      if (this.ballIn < 0) {
        this.ballIn = 7 + this.rng() * 6;
        const x = 132;
        const z = (this.rng() - 0.5) * 9;
        this.balls.push({ x, z, y: ground(x, z) + 3, r: 0.8, vx: -3, vy: 0, vz: 0 });
      }
    }
    for (const b of this.balls) {
      b.vy -= 12 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const floor = ground(b.x, b.z) + b.r;
      if (b.y < floor && Math.abs(b.z) < EDGE) {
        b.y = floor;
        if (b.vy < -3) this.tell('bounce', b);
        b.vy = Math.max(3.4, -b.vy * 0.75);
        b.vx = clamp(b.vx - (ground(b.x + 0.3, b.z) - ground(b.x - 0.3, b.z)) * 4, -8, 8);
      }
      const { d, lz } = this.gap(b);
      if (d < b.r && b.y < boat.y + 2.2) {
        b.vz = Math.sign(lz || 1) * 5;
        b.vx = Math.abs(b.vx) * 0.6;
        boat.vr += Math.sign(lz || 1) * -0.4;
        this.tell('bounce', b);
      }
      for (const o of this.birds) {
        if (o.mode !== 'foot' && o.mode !== 'push') continue;
        if (Math.hypot(o.x - b.x, o.y + 0.7 - b.y, o.z - b.z) < b.r + 0.5) {
          this.knock(o, b.vx * 0.9, b.vz + (this.rng() - 0.5) * 4);
          b.vx *= -0.4;
        }
      }
    }
    this.balls = this.balls.filter((b) => b.x > 92 && b.y > ground(b.x, 0) - 12);
  }

  private drive(dt: number, pushing: number, lifting: number) {
    const b = this.boat;
    if (b.tipped) {
      b.v *= 1 - 4 * dt;
      b.down += dt;
      // It goes up as fast as the crew is complete; alone it takes a while.
      b.lift = Math.max(0, b.lift + (lifting ? (lifting / Math.max(2, this.crew)) * 0.5 + 0.08 : -0.2) * dt);
      if (b.lift >= 1) {
        Object.assign(b, { tipped: 0, lift: 0, down: 0, vr: -b.tipped * 0.5, parked: true });
        this.tell('upright', b);
      } else if (b.down > GIVE_UP) this.restart();
      return;
    }
    const [c, s] = [Math.cos(b.yaw), -Math.sin(b.yaw)];
    let slope = 0;
    let soft = 0;
    for (const a of AXLES) {
      const w = this.toWorld(a, 0, 0);
      const e = 0.35;
      const up = Math.atan2(this.surface(w.x + c * e, w.z + s * e) - this.surface(w.x - c * e, w.z - s * e), 2 * e);
      slope += Math.sin(up) / 3;
      // A wheel that runs into the wall of a ditch takes the swing out of everything.
      if (up * b.v > 0 && Math.abs(up) > 0.75) b.v *= 1 - 7 * dt;
      if (!this.planked(w.x, w.z)) soft += softness(w.x) / 3;
    }
    const grip = b.air ? 0 : 1;
    const steam = Math.max(0.35, 1 - 0.18 * b.leaks.length);
    // Everything that moves it, for each kilo.
    let a = b.air ? 0 : -G * slope;
    a += (grip * b.gas * 3.5 * steam * (1 - 0.8 * soft) * Math.max(0, 1 - Math.max(0, b.v * Math.sign(b.gas || 1)) / 4.6)) / this.weight;
    a += clamp((pushing * 0.75) / this.weight, -2.4, 2.4) * Math.max(0, 1 - Math.abs(b.v) / 4);
    let held = false;
    let pull = 0;
    for (const n of this.anchors) {
      if (n.at !== 'set') continue;
      const w = this.bow();
      const d = this.span(n);
      const ahead = ((n.x - w.x) * c + (n.z - w.z) * s) / Math.max(0.5, d);
      if (d < 1.6 || ahead < 0.1) {
        // Arrived; it is pulled out and comes back.
        n.at = 'home';
        this.tell('snap', n);
        continue;
      }
      pull += n.power * (this.small ? 6.4 : 5.2) * ahead * Math.max(0, 1 - b.v / 2);
      const hold = this.small || this.birds.some((o) => o.mode === 'winch');
      n.rope = hold ? Math.min(n.rope, d) : Math.max(n.rope, d);
      if (hold && d > n.rope - 0.02) held = true;
      if (n.power > 0.05 && b.v < 2) b.yaw = near(b.yaw, clamp(-Math.atan2(n.z - w.z, n.x - w.x), -0.6, 0.6), 0.25 * n.power * dt);
    }
    a += Math.min(pull, 6.5) / this.weight;
    // What holds it: sand, brake, or nothing but its weight.
    const stop = grip * (0.25 + 2 * soft + (b.brake ? 7 : b.parked && !b.gas && !pushing && pull < 0.5 ? 6 : b.gas || pushing || pull ? 0 : 1.1));
    const before = b.v;
    b.v += a * dt;
    b.v = near(b.v, 0, stop * dt);
    b.v -= b.v * Math.abs(b.v) * 0.012 * dt;
    if (held && b.v < 0) b.v = 0;
    b.x += b.v * c * dt;
    b.z += b.v * s * dt;
    if (Math.abs(b.z) > 4.4) {
      b.z = clamp(b.z, -4.4, 4.4);
      b.yaw = near(b.yaw, 0, 1.2 * dt);
    }
    if (b.x < 5) Object.assign(b, { x: 5, v: Math.max(0, b.v) });
    // Rocks.
    for (const r of this.rocks) {
      const { d, lx } = this.gap(r);
      if (d > r.r * 0.75 || Math.sign(lx) !== Math.sign(b.v)) continue;
      const hit = Math.abs(b.v);
      if (hit > 2.4) {
        this.damage(lx > 0 ? 1.5 : -1.7, r.z > b.z ? 1 : -1);
        this.rocks = this.rocks.filter((o) => o !== r);
        this.tell('crash', { x: r.x, z: r.z });
        b.vp += 0.8;
        b.vr += (r.z > b.z ? -1 : 1) * 0.6;
        b.v *= 0.25;
      } else {
        b.z += (r.z > b.z ? -1 : 1) * dt;
        b.v *= 1 - 5 * dt;
      }
    }
    // How it goes.
    const trying = b.gas > 0 || pushing > 0 || pull > 0.3;
    if (b.x > this.best + 0.4) {
      this.best = b.x;
      this.stuck = 0;
    } else if (trying && before < 0.6) this.stuck += dt;
    if (this.flag < CHECKPOINT && b.x > CHECKPOINT) {
      this.flag = CHECKPOINT;
      this.tell('flag', { x: CHECKPOINT, z: -4 });
    }
    if (b.x > GOAL && !this.done) {
      this.done = true;
      b.parked = true;
      this.tell('goal', b);
    }
  }
  private damage(lx: number, side: 1 | -1) {
    if (this.boat.leaks.length >= (this.small ? 2 : 4)) return;
    this.boat.leaks.push({ lx: lx + (this.rng() - 0.5) * 0.6, side, fixed: 0 });
    this.tell('leak', this.toWorld(lx, 0.8, side * 1.2));
  }

  /** The body on its springs. */
  private roll(dt: number) {
    const b = this.boat;
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    const at = (lx: number, lz: number) => this.surface(b.x + lx * c * Math.cos(b.pitch) + lz * s, b.z - lx * s + lz * c);
    const [left, right] = [AXLES.map((x) => at(x, -TRACK)), AXLES.map((x) => at(x, TRACK))];
    const mean = (l: number[]) => l.reduce((p, q) => p + q, 0) / l.length;
    const mid = AXLES.map((_, i) => (left[i]! + right[i]!) / 2);
    const height = Math.max(mean(mid), (mid[0]! + mid[2]!) / 2) + WHEEL + RIDE;
    const pitch = Math.atan2(mid[2]! - mid[0]!, AXLES[2]! - AXLES[0]!);
    const lean = Math.atan2(mean(left) - mean(right), 2 * TRACK);
    const was = b.air;
    b.air = b.y > height + 0.22;
    if (was && !b.air && b.vy < -3.2) {
      this.tell('thump', b);
      b.vp += (this.rng() - 0.5) * 0.8;
      if (b.vy < -6.5) this.damage(0.6 - this.rng() * 1.5, this.rng() < 0.5 ? 1 : -1);
    }
    if (b.air) b.vy -= G * dt;
    else b.vy += ((height - b.y) * 85 - b.vy * 9) * dt;
    b.y += b.vy * dt;
    if (b.y < height - 0.25) {
      b.y = height - 0.25;
      b.vy = Math.max(b.vy, 0);
    }
    if (!b.air) b.vp += ((pitch - b.pitch) * 70 - b.vp * 8) * dt;
    b.pitch += b.vp * dt;
    const goal = b.tipped ? b.tipped * 1.42 * (1 - sm(0.1, 1, b.lift) * 0.6) : lean;
    b.vr += ((goal - b.roll) * (b.tipped ? 30 : 42) - b.vr * (b.tipped ? 7 : 3.4)) * dt;
    // Whoever stands at one side makes it lean, and so does a fast bend.
    for (const o of this.birds) if (o.mode === 'deck') b.vr += o.lz * 0.25 * dt;
    b.roll += b.vr * dt;
    if (!b.tipped && Math.abs(b.roll) > 0.78) {
      b.tipped = b.roll > 0 ? 1 : -1;
      b.lift = 0;
      b.down = 0;
      this.tell('tip', b);
    }
  }
}
