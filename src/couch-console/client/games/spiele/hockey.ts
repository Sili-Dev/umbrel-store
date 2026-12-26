import { aim, type Stance } from './moves.ts';
import { angle, athlete, clamp, COUNTDOWN, FLOOR, GRAVITY, HELP, many, REST, turnTo, type Athlete, type Board, type Game, type Grade, type Input, type Options, type Says, type Shout, type Who } from './play.ts';
import { EXTRAS } from './sports.ts';

// Ice hockey on a frozen lake. Team 0 plays from left to right. The rules lead, the bodies follow.

export const TIME = 120;
/** Half the width of a goal, its height and depth. */
export const GOAL = 1.35;
export const TALL = 1.7;
export const DEPTH = 1;
/** From the goal line to the end of the rink, and the radius of its corners. */
export const BEHIND = 2.3;
export const CORNER = 3.2;
const PUCK = 0.24;
const BODY = 0.55;
/** From the feet to the blade of the stick. */
export const BLADE = 1.05;
/** A press shorter than this is a pass. */
const TAP = 0.2;
const FULL = 0.8;
/** Seconds until the goalkeepers leave the ice. */
const LONELY = 20;
const LAST = 80;
/** Seconds: to answer a taunt, a scuffle at most, on the penalty bench. */
const DARE = 1.8;
const BRAWL = 3.4;
export const BENCH = 7;
/** Rude, but only on the ice. */
const RUDE = ['Lahme Ente!', 'Schnarchnase!', 'Trantüte!', 'Warmduscher!', 'Sofakartoffel!', 'Rostkufe!', 'Schlafmütze!', 'Pistenschreck!', 'Zitterzeh!', 'Gurkenhobel!', 'Eierläufer!', 'Bananenflanke!'];

export type Mishap = 'machine' | 'second' | 'fish';

/** Two who have dropped their sticks. `pull`: 1 when the first has won, -1 for the second. */
export interface Brawl {
  pair: [Skater, Skater];
  t: number;
  pull: number;
}
export interface Skater extends Athlete {
  side: -1 | 1;
  slot: number;
  keeper: boolean;
  /** Since when the shot is held, or null. */
  power: number | null;
  /** Will hit the pass as soon as it is there. */
  want: { grade: Grade; left: number } | null;
  poke: number;
  /** Cannot lose the puck: a dodge or a special. */
  sly: number;
  slyLock: number;
  /** On its way to bump into someone. */
  check: { t: number; hit: boolean; mx: number; mz: number } | null;
  checkLock: number;
  /** Cannot be bumped. */
  safe: number;
  /** A special that takes a while. */
  trick: { kind: string; t: number; long: number; mx: number; mz: number } | null;
  stick: [number, number];
  /** Was taunted and may answer. */
  dare: { by: Skater; left: number } | null;
  tauntLock: number;
  brawl: Brawl | null;
  /** Seconds left on the penalty bench. */
  bench: number;
  deeds: { goals: number; assists: number; steals: number; checks: number; saves: number; brawls: number };
}
export interface Puck {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  was: [number, number, number];
  owner: Skater | null;
  /** Who had it last, and before that. */
  last: Skater | null;
  before: Skater | null;
  /** To whom it goes. */
  to: Skater | null;
  /** Nobody touches it, or only this one does not, for a moment. */
  free: number;
  shot: Grade | null;
  /** Only looks like a puck. Seconds left. */
  fake: number | null;
}

const puck = (x = 0, z = 0): Puck => ({ x, y: 0.1, z, vx: 0, vy: 0, vz: 0, was: [x, 0.1, z], owner: null, last: null, before: null, to: null, free: 0, shot: null, fake: null });

export class Hockey implements Game {
  /** Everyone on the ice; the goalkeepers come last. */
  players: Skater[];
  long: number;
  wide: number;
  size: number;
  pucks: Puck[] = [puck()];
  phase: 'ready' | 'face' | 'play' | 'goal' | 'over' = 'ready';
  t = 0;
  time = 0;
  clock = TIME;
  /** Seconds of overtime, or null. */
  extraTime: number | null = null;
  score: [number, number] = [0, 0];
  drama = 0;
  log: Shout[] = [];
  mishap: Mishap | null = null;
  fish = false;
  machine: { x: number; z: number; dir: number } | null = null;
  /** Before whose goal the cloud is. */
  cloud: { side: -1 | 1; left: number } | null = null;
  goal: { team: 0 | 1; by: Skater | null; with: Skater | null } | null = null;
  /** Who goes for the puck, one of each team. */
  chaser: [Skater | null, Skater | null] = [null, null];
  private when: number;
  private mishaps: boolean;
  private rng: () => number;
  private bodies: boolean;
  private level: number;

  constructor(who: Who[], { mishaps = true, rng = Math.random, bodies = true, level = 1 }: Options & { level?: 0 | 1 | 2 } = {}) {
    this.mishaps = mishaps;
    this.rng = rng;
    this.bodies = bodies;
    this.level = level;
    this.size = Math.max(2, who.filter((w) => w.team === 0).length, who.filter((w) => w.team === 1).length);
    this.long = 10.4 + this.size * 1.2;
    this.wide = 5.4 + this.size * 0.6;
    const slots = [0, 0];
    // The penguin and the elephant know how to fill a goal.
    const keepers = ([0, 1] as const).map((team): Who => ({ id: -101 - team, name: '', color: team ? 5 : 0, human: false, char: team ? 5 : 7, team }));
    this.players = [...who, ...keepers].map((w) => ({
      ...athlete(w), side: w.team ? 1 : -1, slot: w.id < -100 ? 9 : slots[w.team]!++, keeper: w.id < -100, power: null, want: null, poke: 0, sly: 0, slyLock: 0, check: null, checkLock: 0, safe: 0, trick: null, stick: [0, 0], dare: null, tauntLock: 0, brawl: null, bench: 0,
      deeds: { goals: 0, assists: 0, steals: 0, checks: 0, saves: 0, brawls: 0 },
    }));
    this.when = this.mishaps ? 22 + this.rng() * 25 : Infinity;
    this.line();
    this.flesh(0);
  }

  /** Where the goal line is. */
  get gate() {
    return this.long - BEHIND;
  }
  get skaters() {
    return this.players.filter((p) => !p.keeper);
  }
  keeper(team: 0 | 1) {
    const k = this.players[this.players.length - 2 + team]!;
    return this.extraTime !== null && this.extraTime > LONELY ? null : k;
  }
  /** Plays along: neither on the ice, nor on the bench, nor busy with someone. */
  able(p: Skater) {
    return p.state === 'free' && !p.brawl;
  }
  has(p: Skater) {
    return this.pucks.find((k) => k.owner === p) ?? null;
  }
  shout(kind: string, p: { x: number; y?: number; z: number }, text = '', size = 1, y = 0.3) {
    this.log.push({ kind, x: p.x, y: (p.y ?? 0) + y, z: p.z, text, size });
  }
  private go(phase: Hockey['phase']) {
    this.phase = phase;
    this.t = 0;
  }

  /** Everyone at their place for the face-off. */
  private line() {
    for (const p of this.players) {
      const [x, z] = p.keeper ? [this.gate - 0.75, 0] : [[1.5, 4.6, 4.6, 7.4][this.size === 2 ? p.slot * 2 : p.slot]!, this.size === 2 ? 0 : [0, -2.6, 2.6, 0][p.slot]!];
      Object.assign(p, { x: p.side * x, z, y: 0, vx: 0, vz: 0, vy: 0, heading: p.side < 0 ? 0 : Math.PI, ground: FLOOR, air: 0, state: 'free', act: null, power: null, want: null, check: null, trick: null, poke: 0, sly: 0, safe: 0, glide: 0, idle: 9, lock: 0, dare: null, brawl: null, bench: 0 });
      p.body.fresh = true;
    }
    this.pucks = [puck()];
    this.cloud = null;
    this.goal = null;
  }

  step(dt: number, inputs: readonly Input[]) {
    this.t += dt;
    const on = this.phase === 'play';
    if (on) {
      if (this.extraTime === null) this.clock = Math.max(0, this.clock - dt);
      else {
        const was = this.extraTime;
        this.extraTime += dt;
        if (was <= LONELY && this.extraTime > LONELY) this.shout('horn', { x: 0, z: 0 }, 'Tore frei!', 1.5, 3);
      }
      if (TIME - this.clock > this.when && !this.mishap) this.trouble((['machine', 'second', 'fish'] as const)[Math.floor(this.rng() * 3)]!);
      if (this.cloud && (this.cloud.left -= dt) < 0) this.cloud = null;
      this.choose();
    }
    this.players.forEach((p, i) => (p.keeper ? this.guard(p, dt) : this.skate(p, on ? (inputs[i] ?? REST) : this.phase === 'goal' ? { ...REST, main: !!inputs[i]?.main } : REST, dt)));
    this.bump();
    if (this.machine) this.drive(dt);
    switch (this.phase) {
      case 'ready':
        if (this.t >= COUNTDOWN) this.play();
        break;
      case 'face':
        if (this.t >= 1.1) this.play();
        break;
      case 'play':
      case 'goal':
      case 'over':
        for (const k of [...this.pucks]) this.slide(k, dt);
        this.pucks = this.pucks.filter((k) => k.fake === null || (k.fake -= dt) > 0);
        if (this.phase === 'play') this.clocked();
        else if (this.phase === 'goal' && this.t > 2.8) {
          this.line();
          this.go('face');
        }
    }
    this.flesh(dt);
  }
  private play() {
    this.go('play');
    // The puck falls between the two in the middle.
    Object.assign(this.pucks[0]!, { vx: (this.rng() - 0.5) * 3, vz: (this.rng() - 0.5) * 5, y: 1.4, free: 0.25 });
    this.shout('whistle', { x: 0, z: 0 });
  }
  private clocked() {
    if (this.extraTime === null) {
      if (this.clock > 0) return;
      if (this.score[0] !== this.score[1]) return this.end();
      this.extraTime = 0;
      this.shout('horn', { x: 0, z: 0 }, 'Das nächste Tor gewinnt!', 1.6, 3);
    } else if (this.extraTime > LAST) {
      // Enough: whoever is nearer to the other goal gets it.
      this.count(this.pucks[0]!.x > 0 ? 0 : 1, this.pucks[0]!);
    }
  }
  private end() {
    this.go('over');
    for (const p of this.players) Object.assign(p, { power: null, check: null, trick: null, want: null, brawl: null, dare: null });
    this.shout('final', { x: 0, z: 0 });
  }
  get winner(): 0 | 1 | null {
    return this.phase === 'over' ? (this.score[0] >= this.score[1] ? 0 : 1) : null;
  }

  trouble(m: Mishap) {
    this.mishap = m;
    if (m === 'machine') {
      const dir = this.rng() < 0.5 ? -1 : 1;
      this.machine = { x: (this.rng() - 0.5) * 6, z: -dir * (this.wide + 2.5), dir };
    }
    if (m === 'second') this.pucks.push(Object.assign(puck((this.rng() - 0.5) * 6, 0), { y: 5, free: 0.5 }));
    if (m === 'fish') this.fish = true;
    this.shout('mishap', { x: 0, z: 0 }, { machine: 'Achtung, Eismaschine!', second: 'Zweiter Puck!', fish: 'Das ist ja ein Fisch!' }[m], 1.5, 3);
  }
  private drive(dt: number) {
    const m = this.machine!;
    m.z += m.dir * dt * 2.6;
    if (Math.abs(m.z) > this.wide + 3 && Math.sign(m.z) === m.dir) return void (this.machine = null);
    for (const p of this.players) {
      if (Math.abs(p.x - m.x) > 1.6 || Math.abs(p.z - m.z) > 2.1 || p.y > 0.5 || p.state === 'down' || p.keeper) continue;
      this.fall(p, Math.sign(p.x - m.x || 1) * 6, m.dir * 3);
      this.shout('bump', p, 'Rums!', 1.3, 1.5);
    }
    for (const k of this.pucks) if (!k.owner && Math.abs(k.x - m.x) < 1.5 && Math.abs(k.z - m.z) < 2) Object.assign(k, { vx: Math.sign(k.x - m.x || 1) * 9, vz: m.dir * 4 });
  }

  // ---- The skaters ----

  /** The one with the shortest way goes for the puck. */
  private choose() {
    for (const team of [0, 1] as const) {
      const mine = this.skaters.filter((p) => p.who.team === team && this.able(p));
      const cost = (p: Skater) => {
        const holder = this.has(p);
        if (holder) return -9;
        return Math.min(...this.pucks.filter((k) => k.fake === null).map((k) => {
          if (k.to === p) return -5;
          if (k.owner?.who.team === team) return 50;
          const s = Math.min(1, Math.hypot(k.x - p.x, k.z - p.z) / 12);
          return Math.hypot(k.x + k.vx * s - p.x, k.z + k.vz * s - p.z);
        })) - (this.chaser[team] === p ? 1.2 : 0);
      };
      this.chaser[team] = mine.length ? mine.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : null;
    }
  }
  /** The puck someone should care about. */
  near(p: Skater) {
    const list = this.pucks.filter((k) => k.fake === null);
    return list.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
  }
  /** Where the puck can be met. */
  meet(p: Skater, k: Puck): [number, number] {
    const v = this.speed(p);
    let t = 0;
    for (let i = 0; i < 4; i++) t = Math.min(1.4, Math.hypot(k.x + k.vx * t - p.x, k.z + k.vz * t - p.z) / v);
    return [clamp(k.x + k.vx * t, -this.long + 0.6, this.long - 0.6), clamp(k.z + k.vz * t, -this.wide + 0.5, this.wide - 0.5)];
  }
  /** A good place for someone who is not after the puck. */
  post(p: Skater): [number, number] {
    const k = this.pucks[0]!;
    const mates = this.skaters.filter((o) => o.who.team === p.who.team && o !== this.chaser[p.who.team]);
    const i = Math.max(0, mates.indexOf(p));
    const ours = k.owner?.who.team === p.who.team;
    const front = -p.side;
    if (ours) {
      // One free on the other side of the goal, the others behind.
      const other = k.z > 0 ? -1 : 1;
      return ([[front * (this.gate - 3.2), other * this.wide * 0.42], [clamp(k.x + p.side * 4.5, -this.gate, this.gate), other * this.wide * 0.3], [clamp(k.x + p.side * 6, -this.gate, this.gate), -other * this.wide * 0.4]] as [number, number][])[i] ?? [0, 0];
    }
    // With many, one waits in front for a long pass.
    if (i > 0 && i === mates.length - 1) return [front * 3.5, (k.z > 0 ? -1 : 1) * this.wide * 0.45];
    const share = [0.45, 0.65][i] ?? 0.5;
    const home = p.side * (this.gate - 1);
    return [k.x + (home - k.x) * share, k.z * (1 - share) + ([0, 1.6, -1.6][i] ?? 0) * (this.size > 2 ? 1 : 0)];
  }
  /** Where the skates go by themselves. */
  private help(p: Skater): [number, number] {
    let to: [number, number];
    if (this.has(p)) to = [-p.side * (this.gate - 3.4), p.z * 0.5];
    else if (p === this.chaser[p.who.team]) to = this.meet(p, this.near(p));
    else to = this.post(p);
    const [dx, dz] = [to[0] - p.x, to[1] - p.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.25) return [0, 0];
    const k = (Math.min(1, d / 1.6) * HELP.pace) / d;
    return [dx * k, dz * k];
  }
  speed(p: Skater) {
    return 7.6 * (0.8 + 0.2 * p.char.speed) * (this.has(p) ? 0.92 : 1) * (p.power !== null ? 0.6 : 1);
  }

  private skate(p: Skater, q: Input, dt: number) {
    for (const k of ['lock', 'poke', 'sly', 'slyLock', 'checkLock', 'safe'] as const) p[k] = Math.max(0, p[k] - dt);
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    if (p.want && (p.want.left -= dt) < 0) p.want = null;
    p.charge = this.phase === 'play' ? Math.min(1, p.charge + dt * 0.014) : p.charge;
    p.stick = [q.mx, q.mz];
    const mine = this.has(p);
    p.tauntLock = Math.max(0, p.tauntLock - dt);
    if (p.dare && ((p.dare.left -= dt) < 0 || mine)) {
      // No answer is an answer too.
      this.fill(p.dare.by, 0.08);
      p.dare = null;
    }
    if (p.bench > 0) return this.sitting(p, dt);
    if (p.brawl) return this.brawling(p, q, dt);
    if (this.phase === 'goal' && q.main && !p.tauntLock) this.taunt(p);
    if (p.state === 'down') {
      const k = Math.exp(-dt * 1.7);
      p.vx *= k;
      p.vz *= k;
      if ((p.t -= dt) <= 0) Object.assign(p, { state: 'free', safe: 0.9 });
    } else {
      let [mx, mz] = [q.mx, q.mz];
      p.idle = mx || mz ? 0 : p.idle + dt;
      if (q.help && p.idle > HELP.after) [mx, mz] = this.help(p);
      let v = this.speed(p);
      let grip = 3.4;
      if (p.check) {
        const c = p.check;
        [mx, mz, v, grip] = [c.mx, c.mz, 12, 9];
        if ((c.t -= dt) <= 0) this.missed(p);
      } else if (p.trick) {
        const k = p.trick;
        k.t += dt;
        if (k.kind === 'sturm' || k.kind === 'rutschen') [mx, mz, v, grip] = [k.mx, k.mz, k.kind === 'sturm' ? 13.5 : 12, 10];
        else v *= 1.35;
        if (k.t > k.long) p.trick = null;
      }
      const k = 1 - Math.exp(-dt * grip);
      p.vx += (mx * v - p.vx) * k;
      p.vz += (mz * v - p.vz) * k;
      if (this.phase === 'play') this.buttons(p, q, mine, dt);
    }
    this.air(p, dt);
    this.inside(p);
    const run = Math.hypot(p.vx, p.vz);
    const k = this.near(p);
    // While shooting it looks where it aims.
    const to = p.power !== null ? Math.atan2(...(this.aimed(p).reverse() as [number, number])) : run > 1.6 ? Math.atan2(p.vz, p.vx) : Math.atan2(k.z - p.z, k.x - p.x);
    if (p.state === 'free' && !(mine && run <= 1.6 && p.power === null)) turnTo(p, to, dt * 9);
  }
  private air(p: Skater, dt: number) {
    const fly = p.trick?.kind === 'flatter';
    if (fly) {
      p.y += (1.7 - p.y) * Math.min(1, dt * 7);
      Object.assign(p, { ground: null, vy: 0, air: 1, glide: 1 });
    } else if (!p.ground) {
      p.glide = 0;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) Object.assign(p, { y: 0, vy: 0, air: 0, ground: FLOOR });
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
  }

  /** Which way someone wants to play. Without the stick: ahead. */
  private aimed(p: Skater): [number, number] {
    const [mx, mz] = p.stick;
    if (Math.hypot(mx, mz) > 0.3) return [mx, mz];
    return [-p.side * this.gate - p.x, -p.z];
  }

  private buttons(p: Skater, q: Input, mine: Puck | null, dt: number) {
    if (q.extra) this.extra(p, mine);
    if (mine) {
      if (q.main && p.power === null) p.power = 0;
      if (p.power !== null) {
        p.power += dt;
        if (q.mainUp || p.power > 2.4) {
          const held = p.power;
          const bar = this.bar(p);
          p.power = null;
          if (held < TAP) this.pass(p, mine);
          else this.shoot(p, mine, bar > 0.8 ? 2 : bar > 0.45 ? 1 : 0, false);
          return;
        }
      }
      if (q.second && !p.slyLock) {
        // A quick step aside, puck and all.
        const [ax, az] = [Math.cos(p.heading), Math.sin(p.heading)];
        const [mx, mz] = p.stick;
        const s = Math.sign(ax * mz - az * mx) || (p.z > 0 ? -Math.sign(ax || 1) : Math.sign(ax || 1));
        Object.assign(p, { sly: 0.45, slyLock: 1.4, vx: p.vx * 0.7 - az * s * 7, vz: p.vz * 0.7 + ax * s * 7, power: null, act: { move: 'dodge', t: 0, long: 0.35 } });
        this.shout('dodge', p);
      }
      return;
    }
    p.power = null;
    if (q.main && !p.lock) {
      const k = this.pucks.find((k) => k.to === p && !k.owner);
      const s = k ? this.due(p, k) : null;
      if (s !== null && s < 0.42) {
        p.want = { grade: s < 0.16 ? 2 : s < 0.3 ? 1 : 0, left: s + 0.15 };
        p.act = { move: 'sweep', t: -Math.max(0, s - 0.05), long: 0.35 };
        p.lock = 0.4;
      } else this.stab(p);
    }
    if (q.second && (p.dare || this.rival(p))) return this.taunt(p);
    if (q.second && !p.checkLock && !p.check && !p.trick) {
      const foes = this.skaters.filter((o) => o.who.team !== p.who.team && this.able(o));
      const [sx, sz] = Math.hypot(...p.stick) > 0.3 ? p.stick : [Math.cos(p.heading), Math.sin(p.heading)];
      const way = Math.atan2(sz, sx);
      const d = (o: Skater) => Math.hypot(o.x - p.x, o.z - p.z);
      const foe = foes.filter((o) => d(o) < 3.8 && Math.abs(angle(way, Math.atan2(o.z - p.z, o.x - p.x))) < 1).sort((a, b) => d(a) - d(b))[0];
      const lead = foe ? d(foe) / 13 : 0;
      const to = foe ? Math.atan2(foe.z + foe.vz * lead - p.z, foe.x + foe.vx * lead - p.x) : way;
      p.check = { t: 0.34, hit: false, mx: Math.cos(to), mz: Math.sin(to) };
      p.checkLock = 1.3;
      p.act = { move: 'check', t: 0, long: 0.4 };
      this.shout('rush', p);
    }
  }
  /** Seconds until a pass arrives. */
  due(p: Skater, k: Puck) {
    const [dx, dz] = [p.x - k.x, p.z - k.z];
    const d = Math.max(0, Math.hypot(dx, dz) - BLADE);
    const v = ((k.vx - p.vx) * dx + (k.vz - p.vz) * dz) / (Math.hypot(dx, dz) || 1);
    return v > 2 ? d / v : null;
  }
  bar(p: Skater) {
    if (p.power === null || p.power < TAP) return 0;
    const k = ((p.power - TAP) / (FULL - TAP)) % 2;
    return k > 1 ? 2 - k : k;
  }

  private let(p: Skater, k: Puck, x: number, z: number, speed: number) {
    const d = Math.hypot(x, z) || 1;
    Object.assign(k, { owner: null, before: k.last === p ? k.before : k.last, last: p, vx: (x / d) * speed, vz: (z / d) * speed, free: 0.22, to: null, shot: null });
  }
  /** To whoever is where the stick points; without one just that way. */
  private pass(p: Skater, k: Puck) {
    const [ax, az] = this.aimed(p);
    const way = Math.atan2(az, ax);
    const pointed = Math.hypot(...p.stick) > 0.3;
    const list = this.skaters.filter((o) => o !== p && o.who.team === p.who.team && this.able(o)).map((o) => {
      const [dx, dz] = [o.x - p.x, o.z - p.z];
      const d = Math.hypot(dx, dz);
      const off = Math.abs(angle(way, Math.atan2(dz, dx)));
      return { o, d, off, cost: off * (pointed ? 5 : 1.5) + Math.abs(d - 6) * 0.15 };
    }).filter((m) => !pointed || m.off < 1.15).sort((a, b) => a.cost - b.cost);
    const mate = list[0];
    p.act = { move: 'sweep', t: 0, long: 0.3 };
    if (!mate) {
      this.let(p, k, ax, az, 13);
      this.shout('pass', k);
      return;
    }
    const v = clamp(9 + mate.d * 0.55, 11, 17);
    const t = mate.d / v;
    this.let(p, k, mate.o.x + mate.o.vx * t * 0.8 - k.x, mate.o.z + mate.o.vz * t * 0.8 - k.z, v);
    k.to = mate.o;
    this.shout('pass', k);
  }
  private shoot(p: Skater, k: Puck, grade: Grade, direct: boolean) {
    const [mx, mz] = p.stick;
    const front = -p.side;
    const gx = front * this.gate;
    const away = Math.hypot(mx, mz) > 0.4 && mx * front < -0.4;
    const miss = [0.75, 0.3, 0.06][grade]! * (direct ? 0.7 : 1);
    const speed = direct ? [19, 25, 31][grade]! : [16, 21, 27][grade]!;
    let [x, z] = [mx, mz];
    if (!away) {
      // The stick chooses the corner; without it the one that is further from the keeper.
      const g = this.keeper(p.who.team ? 0 : 1);
      const corner = Math.abs(mz) > 0.3 ? Math.sign(mz) : g && Math.abs(g.z) > 0.1 ? -Math.sign(g.z) : this.rng() < 0.5 ? -1 : 1;
      [x, z] = [gx - k.x, corner * (GOAL - 0.38) + (this.rng() - 0.5) * 2 * miss * 1.6 - k.z];
    }
    this.let(p, k, x, z, speed * (0.85 + 0.15 * p.char.power));
    k.shot = grade;
    k.vy = grade > 0 ? 2.6 : 0;
    p.act = { move: 'sweep', t: 0, long: 0.4 };
    this.shout(direct ? 'direct' : 'slap', k, direct ? (grade === 2 ? 'Direktschuss!' : '') : grade === 2 ? 'Perfekt!' : '', 0.8 + grade * 0.3, 0.8);
    this.fill(p, 0.05 + grade * 0.06 + (direct ? 0.15 : 0));
    if (p.armed === 'fake') {
      p.armed = null;
      const f = puck(k.x, k.z);
      const d = Math.hypot(x, z) || 1;
      const z2 = z - 2 * (z + k.z);
      Object.assign(f, { vx: (x / d) * speed, vz: (z2 / d) * speed, vy: k.vy, fake: 1.1, free: 9, shot: grade });
      this.pucks.push(f);
      this.shout('trick', k, 'Doppelpuck!', 1.2, 1.4);
    }
  }
  /** Stick out: knocks the puck off someone, or takes a free one. */
  private stab(p: Skater) {
    Object.assign(p, { lock: 0.5, poke: 0.18, act: { move: 'poke', t: 0, long: 0.3 } });
    this.shout('swish', p);
    for (const k of this.pucks) {
      if (k.fake !== null) continue;
      const [dx, dz] = [k.x - p.x, k.z - p.z];
      const d = Math.hypot(dx, dz);
      const o = k.owner;
      if (d > 1.95 || (d > 0.8 && Math.abs(angle(p.heading, Math.atan2(dz, dx))) > 1.25) || o?.who.team === p.who.team || o?.keeper) continue;
      if (o) {
        if (o.sly > 0 || o.trick) continue;
        o.lock = Math.max(o.lock, 0.35);
        p.deeds.steals++;
        this.fill(p, 0.15);
        this.shout('steal', k, 'Geklaut!', 1);
      }
      this.take(p, k);
      return;
    }
  }
  private take(p: Skater, k: Puck) {
    if (k.owner !== p && k.last !== p) k.before = k.last;
    if (k.owner) k.owner.power = null;
    if (k.to === p && k.last?.who.team === p.who.team) this.fill(k.last, 0.08);
    Object.assign(k, { owner: p, last: p, to: null, shot: null, vx: 0, vz: 0, vy: 0, y: 0.1 });
    if (p.want) {
      const w = p.want;
      p.want = null;
      this.shoot(p, k, w.grade, true);
    }
  }
  private fill(p: Skater, n: number) {
    if (p.keeper) return;
    const was = p.charge;
    p.charge = Math.min(1, p.charge + n);
    if (was < 1 && p.charge >= 1) this.shout('full', p, '', 1, 2.6);
  }

  // ---- Being rude ----

  /** Someone of the others is near and the puck is not: time for a word. */
  rival(p: Skater): Skater | null {
    if (this.pucks.some((k) => k.fake === null && Math.hypot(k.x - p.x, k.z - p.z) < 3.6)) return null;
    const d = (o: Skater) => Math.hypot(o.x - p.x, o.z - p.z);
    return this.skaters.filter((o) => o.who.team !== p.who.team && this.able(o) && d(o) < 2.6).sort((a, b) => d(a) - d(b))[0] ?? null;
  }
  private taunt(p: Skater) {
    const by = p.dare?.by;
    if (by && this.able(by) && Math.hypot(by.x - p.x, by.z - p.z) < 4.5 && !this.has(by)) return this.scuffle(by, p);
    p.dare = null;
    if (p.tauntLock) return;
    p.tauntLock = this.phase === 'goal' ? 0.9 : 4;
    this.shout('taunt', p, `„${RUDE[Math.floor(this.rng() * RUDE.length)]!}“`, 0.95, 2.1);
    const foe = this.phase === 'play' ? this.rival(p) : null;
    if (!foe || foe.dare || this.skaters.some((o) => o.brawl)) return;
    foe.dare = { by: p, left: DARE };
    p.heading = Math.atan2(foe.z - p.z, foe.x - p.x);
  }
  private scuffle(a: Skater, b: Skater) {
    const brawl: Brawl = { pair: [a, b], t: 0, pull: 0 };
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const way = Math.atan2(b.z - a.z, b.x - a.x);
    for (const [p, k] of [[a, -1], [b, 1]] as const) {
      Object.assign(p, { brawl, dare: null, check: null, trick: null, want: null, power: null, act: null, x: x + Math.cos(way) * k * 0.62, z: z + Math.sin(way) * k * 0.62, vx: 0, vz: 0, heading: k < 0 ? way : way + Math.PI, lock: 0 });
      this.inside(p);
    }
    this.shout('brawl', { x, z }, 'Rangelei!', 1.4, 2.2);
  }
  private brawling(p: Skater, q: Input, dt: number) {
    const w = p.brawl!;
    const first = w.pair[0] === p;
    [p.vx, p.vz] = [0, 0];
    this.air(p, dt);
    if (q.main && !p.lock) {
      p.lock = 0.09;
      w.pull += (first ? 1 : -1) * 0.075 * (0.85 + 0.15 * p.char.power);
      p.act = { move: w.t * 7 % 2 < 1 ? 'punch' : 'hook', t: 0.1, long: 0.32 };
      const foe = w.pair[first ? 1 : 0];
      foe.body.jolt(Math.cos(p.heading), Math.sin(p.heading), 2.5);
      this.shout('hit', foe, '', 0.7, 1.5);
    }
    // Both of them come by here; one of them keeps the time.
    if (first) w.t += dt;
    if (Math.abs(w.pull) < 1 && w.t < BRAWL) return;
    const [won, lost] = w.pull === 0 ? (this.rng() < 0.5 ? w.pair : [w.pair[1], w.pair[0]]) : w.pull > 0 ? w.pair : [w.pair[1], w.pair[0]];
    won.brawl = lost.brawl = null;
    won.deeds.brawls++;
    won.safe = 1;
    this.fill(won, 0.25);
    this.fall(lost, Math.cos(won.heading) * 6, Math.sin(won.heading) * 6);
    Object.assign(lost, { bench: BENCH + 1 });
    this.shout('bench', lost, `${lost.who.name || 'Du'}: Strafbank!`, 1.2, 1.8);
  }
  /** Where the penalty bench of a team is. */
  seat(side: -1 | 1): [number, number] {
    return [side * 3.2, -this.wide - 0.95];
  }
  private sitting(p: Skater, dt: number) {
    const was = p.bench;
    p.bench -= dt;
    const [x, z] = this.seat(p.side);
    if (p.bench > BENCH) {
      // First it still slides over the ice.
      const k = Math.exp(-dt * 1.7);
      [p.vx, p.vz] = [p.vx * k, p.vz * k];
      this.air(p, dt);
      this.inside(p);
    } else if (was > BENCH) {
      Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, vy: 0, heading: Math.PI / 2, ground: FLOOR, act: null });
      p.body.fresh = true;
    }
    if (p.bench > 0) return;
    Object.assign(p, { bench: 0, state: 'free', z: -this.wide + 0.7, safe: 0.9, idle: 9 });
    p.body.fresh = true;
    this.shout('rise', p);
  }

  // ---- Bumping ----

  private fall(p: Skater, vx: number, vz: number, t = 1.15) {
    // Whoever is swept away does not scuffle any more, and neither does the other one.
    if (p.brawl) for (const o of p.brawl.pair) o.brawl = null;
    p.dare = null;
    const k = this.has(p);
    if (k) {
      this.let(p, k, vx + (this.rng() - 0.5) * 4, vz + (this.rng() - 0.5) * 4, 5);
      k.free = 0.12;
    }
    Object.assign(p, { state: 'down', t, vx, vz, power: null, want: null, check: null, trick: null, act: null, sly: 0 });
    p.body.shove(vx * 0.4, 3.5, vz * 0.4);
  }
  /** Bumped into nothing. Far from the puck that ends on the ice. */
  private missed(p: Skater) {
    p.check = null;
    const far = this.pucks.every((k) => Math.hypot(k.x - p.x, k.z - p.z) > 4);
    if (!far) return;
    this.fall(p, p.vx * 0.7, p.vz * 0.7, 0.9);
    this.shout('slip', p, 'Hoppla!', 1, 1.5);
  }
  private bump() {
    const list = this.players;
    for (const p of list) for (const o of list) {
      if (p === o || p.brawl || o.brawl || p.state === 'down' || o.state === 'down' || Math.abs(p.y - o.y) > 1 || p.act?.move === 'tauchen' || o.act?.move === 'tauchen') continue;
      const [dx, dz] = [o.x - p.x, o.z - p.z];
      const d = Math.hypot(dx, dz) || 0.01;
      const wild = p.check || p.trick?.kind === 'sturm' || p.trick?.kind === 'rutschen';
      const foe = o.who.team !== p.who.team;
      if (wild && foe && !o.keeper && d < 1.35 && !o.safe && this.phase === 'play') {
        const special = !p.check;
        if (!special && (o.sly > 0 || o.trick)) continue;
        // Whoever has nothing to do with the puck is left alone, or it hurts oneself.
        const near = this.has(o) || this.pucks.some((k) => Math.hypot(k.x - o.x, k.z - o.z) < 3.4);
        const v = 6.5 * p.char.power;
        if (near || special) {
          p.deeds.checks++;
          this.fill(p, 0.12);
          this.fall(o, (dx / d) * v, (dz / d) * v);
          this.shout('check', o, special ? 'Weggefegt!' : 'Rums!', 1.3, 1.5);
        } else {
          this.fall(p, (-dx / d) * 4, (-dz / d) * 4, 1);
          this.shout('slip', p, 'Foul? Autsch!', 1, 1.5);
        }
        p.check = null;
        continue;
      }
      if (d >= BODY * 2) continue;
      const k = (BODY * 2 - d) * 0.5;
      if (!p.keeper) [p.x, p.z] = [p.x - (dx / d) * k, p.z - (dz / d) * k];
      if (!o.keeper) [o.x, o.z] = [o.x + (dx / d) * k, o.z + (dz / d) * k];
    }
  }

  /** How far outside the rink a point is, and which way is in. */
  private edge(x: number, z: number, r: number): { d: number; nx: number; nz: number } {
    const [cx, cz] = [this.long - CORNER, this.wide - CORNER];
    const [ax, az] = [Math.abs(x), Math.abs(z)];
    if (ax > cx && az > cz) {
      const l = Math.hypot(ax - cx, az - cz) || 0.01;
      return { d: l - (CORNER - r), nx: (-Math.sign(x) * (ax - cx)) / l, nz: (-Math.sign(z) * (az - cz)) / l };
    }
    const [dx, dz] = [ax - (this.long - r), az - (this.wide - r)];
    return dx > dz ? { d: dx, nx: -Math.sign(x), nz: 0 } : { d: dz, nx: 0, nz: -Math.sign(z) };
  }
  private inside(p: Skater) {
    const e = this.edge(p.x, p.z, BODY);
    if (e.d > 0) {
      p.x += e.nx * e.d;
      p.z += e.nz * e.d;
      const v = p.vx * e.nx + p.vz * e.nz;
      if (v < 0) {
        if (v < -8) this.shout('boards', p);
        const k = p.state === 'down' ? 1.6 : 1;
        p.vx -= e.nx * v * k;
        p.vz -= e.nz * v * k;
      }
    }
    if (p.y > 1) return;
    // Nobody stands in a goal.
    const side = Math.sign(p.x) || 1;
    const [x0, x1, w] = [this.gate - (p.keeper ? -0.2 : 0.35), this.gate + DEPTH + BODY, GOAL + BODY * 0.8];
    const ax = Math.abs(p.x);
    if (ax <= x0 || ax >= x1 || Math.abs(p.z) >= w) return;
    const ways = [[ax - x0, () => (p.x = side * x0)], [x1 - ax, () => (p.x = side * x1)], [w - Math.abs(p.z), () => (p.z = Math.sign(p.z || 1) * w)]] as [number, () => void][];
    ways.reduce((a, b) => (b[0] < a[0] ? b : a))[1]();
  }

  // ---- The puck ----

  private slide(k: Puck, dt: number) {
    k.was = [k.x, k.y, k.z];
    k.free = Math.max(0, k.free - dt);
    const o = k.owner;
    if (o) {
      const [c, s] = [Math.cos(o.heading), Math.sin(o.heading)];
      const w = Math.sin(this.time * 9) * 0.16 * Math.min(1, Math.hypot(o.vx, o.vz) / 4) + 0.12;
      const [x, z] = [o.x + c * BLADE - s * w, o.z + s * BLADE + c * w];
      const e = this.edge(x, z, PUCK);
      const out = Math.max(0, e.d);
      const m = 1 - Math.exp(-dt * 26);
      k.x += (x + e.nx * out - k.x) * m;
      k.z += (z + e.nz * out - k.z) * m;
      k.y = 0.1 + o.y;
      // Nobody carries it into the goal through the post, but over the line counts.
      this.over(k, k.was[0]);
      return;
    }
    if (k.y > 0.1 || k.vy > 0) {
      k.vy -= GRAVITY * 0.6 * dt;
      k.y = Math.max(0.1, k.y + k.vy * dt);
      if (k.y <= 0.1) k.vy = 0;
    }
    const f = Math.exp(-dt * (Math.hypot(k.vx, k.vz) > 12 ? 0.55 : 0.42));
    k.vx *= f;
    k.vz *= f;
    if (this.fish && !k.free) {
      // A fish does not like to go straight.
      const v = Math.hypot(k.vx, k.vz);
      const a = Math.atan2(k.vz, k.vx) + Math.sin(this.time * 11) * dt * 2.2;
      [k.vx, k.vz] = [Math.cos(a) * v, Math.sin(a) * v];
    }
    const n = Math.max(1, Math.ceil((Math.hypot(k.vx, k.vz) * dt) / 0.2));
    for (let i = 0; i < n && !k.owner; i++) {
      const from = k.x;
      k.x += (k.vx * dt) / n;
      k.z += (k.vz * dt) / n;
      const e = this.edge(k.x, k.z, PUCK);
      if (e.d > 0) {
        k.x += e.nx * e.d;
        k.z += e.nz * e.d;
        const v = k.vx * e.nx + k.vz * e.nz;
        if (v < 0) {
          if (v < -4 && k.fake === null) this.shout('boards', k);
          k.vx -= e.nx * v * 1.75;
          k.vz -= e.nz * v * 1.75;
          k.shot = null;
        }
      }
      if (this.phase !== 'play') continue;
      if (this.over(k, from)) return;
      this.net(k, from);
      if (k.fake === null && this.stopped(k)) return;
    }
    if (this.phase === 'play' && k.fake === null) this.caught(k);
  }
  /** Over the line, between the posts, from the front. */
  private over(k: Puck, from: number) {
    const side = Math.sign(k.x) || 1;
    if (this.phase !== 'play' || Math.abs(k.x) < this.gate + 0.05 || Math.abs(from) > this.gate + 0.05 || Math.abs(k.z) > GOAL - PUCK * 0.5 || k.y > TALL) return false;
    if (k.fake !== null) return false;
    this.count(side > 0 ? 0 : 1, k);
    return true;
  }
  /** The outside of a goal and its posts throw the puck back. */
  private net(k: Puck, from: number) {
    const ax = Math.abs(k.x);
    const side = Math.sign(k.x) || 1;
    if (ax < this.gate - 0.1 || ax > this.gate + DEPTH + 0.1 || Math.abs(k.z) > GOAL + 0.2) return;
    if (Math.abs(from) <= this.gate && Math.abs(k.z) > GOAL - 0.14) {
      k.vx *= -0.6;
      k.vz = Math.sign(k.z) * Math.abs(k.vz * 0.4 + 2);
      k.x = side * (this.gate - 0.15);
      k.shot = null;
      if (k.fake === null) this.shout('post', k, 'Pfosten!', 1.1, 1.2);
    } else if (Math.abs(from) > this.gate + DEPTH - 0.05) {
      k.vx = side * Math.abs(k.vx) * 0.6;
      k.x = side * (this.gate + DEPTH + 0.12);
    } else if (Math.abs(k.z) > GOAL - 0.1) {
      k.vz = Math.sign(k.z) * Math.abs(k.vz) * 0.6;
      k.z = Math.sign(k.z) * (GOAL + 0.22);
    }
  }
  private count(team: 0 | 1, k: Puck) {
    this.score[team]++;
    const by = k.last?.who.team === team && !k.last.keeper ? k.last : k.before?.who.team === team && !k.before.keeper ? k.before : null;
    const help = by && k.before !== by && k.before?.who.team === team && !k.before.keeper ? k.before : null;
    this.goal = { team, by, with: help };
    if (by) {
      by.deeds.goals++;
      this.fill(by, 0.25);
    }
    if (help) {
      help.deeds.assists++;
      this.fill(help, 0.2);
    }
    if (k.owner) k.owner = null;
    Object.assign(k, { vx: k.vx * 0.15, vz: k.vz * 0.15 });
    this.pucks = [k];
    this.fish = false;
    for (const p of this.players) Object.assign(p, { power: null, want: null, check: null, brawl: null, dare: null });
    this.shout('goal', { x: k.x, z: k.z }, 'Tooor!', 2, 2.4);
    if (this.extraTime !== null) this.end();
    else this.go('goal');
  }
  /** Whoever is at the puck takes it. */
  private caught(k: Puck) {
    if (k.y > 1.1 || k.owner) return;
    let best: Skater | null = null;
    let near = 9;
    for (const p of this.players) {
      if (p.keeper || !this.able(p) || p.lock > 0.3 || (k.free > 0 && (k.last === p || !k.last)) || p.y > 1 && p.trick?.kind !== 'flatter') continue;
      const [c, s] = [Math.cos(p.heading), Math.sin(p.heading)];
      const d = Math.min(Math.hypot(k.x - p.x - c * 0.8, k.z - p.z - s * 0.8), Math.hypot(k.x - p.x, k.z - p.z) + (k.shot !== null ? 0 : 0.15));
      const v = Math.hypot(k.vx - p.vx, k.vz - p.vz);
      // Hard shots cannot be stopped with the stick, passes for someone else hardly.
      const far = k.to === p ? 1.25 : k.shot !== null && v > 15 ? (k.shot === 2 ? 0.3 : 0.42) : k.to && k.to.who.team !== p.who.team ? 0.72 : 0.95;
      if (d < far && d < near) [best, near] = [p, d];
    }
    if (!best) return;
    if (k.shot !== null && Math.hypot(k.vx, k.vz) > 15 && best.who.team !== k.last?.who.team) {
      // Blocked with the body.
      k.vx *= -0.25;
      k.vz = k.vz * 0.25 + (this.rng() - 0.5) * 6;
      k.shot = null;
      k.free = 0.1;
      best.body.jolt(-Math.sign(k.vx || 1), 0, 4);
      this.shout('blocked', k, 'Geblockt!', 1, 1.4);
      return;
    }
    if (k.last && k.last.who.team !== best.who.team && k.to) best.deeds.steals++;
    this.take(best, k);
  }

  // ---- The goalkeepers ----

  private guard(p: Skater, dt: number) {
    if (p.act && (p.act.t += dt) > p.act.long) p.act = null;
    p.lock = Math.max(0, p.lock - dt);
    const gone = !this.keeper(p.who.team);
    const home = p.side * (this.gate - 0.75);
    let z = 0;
    let v = [2.4, 3.1, 3.8][this.level]! - (this.size - 2) * 0.35;
    let x = home;
    const blind = this.cloud?.side === p.side;
    if (gone) [x, z, v] = [p.side * (this.gate - 1), this.wide - 0.6, 5];
    else if (this.phase === 'play' && !blind) {
      // It looks at the nearest puck, also at one that is none.
      const list = this.pucks.filter((k) => k.owner !== p);
      const k = list.reduce<Puck | null>((a, b) => (!a || Math.abs(b.x - home) + (b.fake !== null ? -3 : 0) < Math.abs(a.x - home) + (a.fake !== null ? -3 : 0) ? b : a), null);
      if (k) {
        const coming = k.vx * p.side > 9;
        const s = coming ? (home - k.x) / k.vx : 0;
        // A shot is seen a moment late; until then it stands where the puck was.
        const aimAt = coming && k.free < 0.22 - [0.2, 0.14, 0.09][this.level]! ? k.z + k.vz * s : k.z * clamp(1.6 / (Math.abs(k.x - p.side * this.gate) + 0.9), 0.12, 0.9);
        z = clamp(aimAt, -GOAL + 0.25, GOAL - 0.25);
        if (coming) v *= 1.5;
        x = home - p.side * clamp(1 - Math.abs(k.x - home) / 9, 0, 1) * 0.5;
      }
    }
    const [dx, dz] = [x - p.x, z - p.z];
    p.vx = clamp(dx * 9, -v, v);
    p.vz = clamp(dz * 9, -v, v);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const k = this.near(p);
    turnTo(p, gone ? Math.PI / 2 : clamp(angle(p.side < 0 ? 0 : Math.PI, Math.atan2(k.z - p.z, k.x - p.x)), -0.9, 0.9) + (p.side < 0 ? 0 : Math.PI), dt * 8);
    const mine = this.has(p);
    // A caught puck goes on to a friend.
    if (mine && !p.lock) {
      const mates = this.skaters.filter((o) => o.who.team === p.who.team && this.able(o));
      const foes = this.skaters.filter((o) => o.who.team !== p.who.team);
      const open = (o: Skater) => Math.min(...foes.map((f) => Math.hypot(f.x - o.x, f.z - o.z))) - Math.abs(Math.hypot(o.x - p.x, o.z - p.z) - 6) * 0.3;
      const mate = mates.sort((a, b) => open(b) - open(a))[0];
      const to = mate ? [mate.x + mate.vx * 0.4 - mine.x, mate.z + mate.vz * 0.4 - mine.z] : [-p.side, this.rng() - 0.5];
      this.let(p, mine, to[0]!, to[1]!, 14);
      mine.to = mate ?? null;
      p.act = { move: 'sweep', t: 0, long: 0.35 };
      this.shout('pass', mine);
    }
  }
  /** The puck hits a goalkeeper. */
  private stopped(k: Puck) {
    for (const p of this.players) {
      if (!p.keeper || !this.keeper(p.who.team) || k.last === p && k.free > 0) continue;
      if (Math.abs(k.x - p.x) > 0.42 || k.vx * p.side < 0) continue;
      const v = Math.hypot(k.vx, k.vz);
      // Perfect shots slip through where others do not.
      const reach = 0.7 - (this.size - 2) * 0.07 - (k.shot === 2 ? 0.16 : 0) - (this.cloud?.side === p.side ? 0.2 : 0);
      if (Math.abs(k.z - p.z) > reach) continue;
      if (k.last && k.last.who.team !== p.who.team && v > 8) {
        p.deeds.saves++;
        this.shout('save', p, k.shot !== null ? 'Gehalten!' : '', 1.1, 1.7);
      }
      p.act = { move: 'poke', t: 0, long: 0.3 };
      if (v < 15 || this.rng() < 0.45) {
        this.take(p, k);
        p.lock = 0.8;
      } else {
        k.vx = -p.side * (3.5 + this.rng() * 3.5);
        k.vz = Math.sign(k.z - p.z || 1) * (3 + this.rng() * 4);
        Object.assign(k, { shot: null, to: null, x: p.x - p.side * 0.5, free: 0.1 });
      }
      return true;
    }
    return false;
  }

  // ---- The specials ----

  private extra(p: Skater, mine: Puck | null) {
    if (p.charge < 1 || p.armed || p.trick) return;
    const [sx, sz] = Math.hypot(...p.stick) > 0.3 ? p.stick : [Math.cos(p.heading), Math.sin(p.heading)];
    const l = Math.hypot(sx, sz) || 1;
    const use = (kind = 'trick') => {
      p.charge = 0;
      this.shout(kind, p, `${EXTRAS[p.who.char]!.name.hockey}!`, 1.2, 1.9);
    };
    const long = (kind: string, t: number) => (p.trick = { kind, t: 0, long: t, mx: sx / l, mz: sz / l });
    const prey = this.pucks.filter((k) => k.fake === null && k.owner?.who.team !== p.who.team && !k.owner?.keeper);
    const near = prey.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const d = near ? Math.hypot(near.x - p.x, near.z - p.z) : 99;
    switch (p.char.special) {
      case 'zunge':
        if (mine || !near || d > 7.5) return;
        use();
        p.heading = Math.atan2(near.z - p.z, near.x - p.x);
        p.act = { move: 'zunge', t: 0, long: 0.5 };
        p.deeds.steals++;
        this.take(p, near);
        p.sly = 0.8;
        return;
      case 'sturm':
        use();
        long('sturm', 0.8);
        p.act = { move: 'sturm', t: 0, long: 0.8 };
        return;
      case 'list':
        use('arm');
        p.armed = 'fake';
        return;
      case 'tauchen':
        use();
        long('tauchen', 1.8);
        p.act = { move: 'tauchen', t: 0, long: 1.28 };
        return;
      case 'pups':
        use('cloud');
        this.cloud = { side: p.side < 0 ? 1 : -1, left: 6 };
        p.act = { move: 'pups', t: 0, long: 0.5 };
        return;
      case 'dusche': {
        const k = mine ?? (near && d < 6 ? near : null);
        if (!k) return;
        use('spray');
        if (!mine) this.take(p, k);
        k.x = p.x + Math.cos(p.heading) * 0.9;
        k.z = p.z + Math.sin(p.heading) * 0.9;
        this.shoot(p, k, 2, true);
        p.act = { move: 'dusche', t: 0, long: 0.5 };
        return;
      }
      case 'flatter':
        use();
        long('flatter', 1.7);
        return;
      case 'rutschen':
        use();
        long('rutschen', 0.9);
        p.act = { move: 'rutschen', t: 0, long: 0.9 };
    }
  }

  // ---- What host, phone and big screen want to know ----

  get done() {
    return this.phase === 'over' && this.t > 2.2;
  }
  get wild() {
    return this.phase !== 'over' && (this.clock < 20 || this.extraTime !== null);
  }
  tag(p: Skater) {
    return { bars: [p.charge], full: p.charge >= 1 || !!p.armed, turn: !p.keeper && !!this.has(p) };
  }
  cheers(p: Skater) {
    const won = this.phase === 'goal' ? this.goal!.team : this.phase === 'over' ? this.winner : null;
    return won === p.who.team && p.state !== 'down' && !p.brawl && !!p.ground;
  }
  says(p: Skater): Says {
    const mine = !!this.has(p);
    const out: Says = { main: mine ? 'Schuss' : 'Stochern', second: mine ? 'Haken' : 'Check', hint: '', loud: false, glow: false };
    if (this.phase === 'goal') return { ...out, main: 'Pöbeln', hint: this.goal!.by === p ? 'Dein Tor!' : '' };
    if (this.phase !== 'play') return out;
    if (p.brawl) return { ...out, main: 'Rangeln!', hint: 'Drück so schnell du kannst!', loud: true, glow: true };
    if (p.bench > 0) return { ...out, hint: `Strafbank! Noch ${Math.max(1, Math.ceil(p.bench))} Sekunden.` };
    if (p.state === 'down') return { ...out, hint: 'Uff! Gleich stehst du wieder.' };
    if (p.power !== null && p.power >= TAP) return { ...out, hint: 'Loslassen, wenn der Balken fast voll ist!', loud: true, glow: true };
    if (mine) return { ...out, hint: 'Tippen: Pass. Halten: Schuss.', loud: true, glow: true };
    if (this.pucks.some((k) => k.to === p)) return { ...out, main: 'Direktschuss', hint: 'Der Pass kommt zu dir!', loud: true, glow: true };
    if (p.dare) return { ...out, second: 'Zurückpöbeln', hint: `${p.dare.by.who.name} pöbelt dich an!`, loud: true };
    if (this.rival(p)) return { ...out, second: 'Pöbeln' };
    return out;
  }
  board(): Board {
    const g = this.goal;
    const note = this.phase === 'goal' && g ? (g.by ? `Tor durch ${g.by.who.name}${g.with ? `, Vorlage ${g.with.who.name}` : ''}` : `Tor für ${['Rot', 'Blau'][g.team]}`) : this.extraTime !== null && this.phase === 'play' ? 'Das nächste Tor gewinnt!' : '';
    return { score: [...this.score], clock: this.extraTime === null ? Math.ceil(this.clock) : null, note };
  }
  star(): Skater | null {
    const n = ({ deeds: d }: Skater) => d.goals * 3 + d.assists * 2 + d.steals * 0.4 + d.checks * 0.3 + d.brawls;
    const people = this.skaters.filter((p) => p.who.id > 0);
    const best = [...(people.length ? people : this.skaters)].sort((a, b) => n(b) - n(a))[0];
    return best && n(best) > 0 ? best : null;
  }
  result() {
    const s = this.star();
    const d = s?.deeds;
    return { winner: this.winner!, score: this.score, ranks: null, star: s && d ? { id: s.who.id, name: s.who.name, did: many([d.goals, 'Tor', 'Toren'], [d.assists, 'Vorlage', 'Vorlagen'], [d.steals, 'geklauten Puck', 'geklauten Pucks'], [d.checks, 'Check', 'Checks'], [d.brawls, 'gewonnenen Rangelei', 'gewonnenen Rangeleien']) } : null };
  }

  // ---- The bodies ----

  private stance(p: Skater): Stance {
    return p.brawl ? 'fists' : p.keeper ? 'keeper' : p.power !== null && p.power > TAP ? 'windup' : 'stick';
  }
  private flesh(dt: number) {
    this.time += dt;
    if (!this.bodies) return;
    for (const p of this.players) {
      // Long strides: gliding is not running.
      if (p.ground) p.body.walk += Math.min(Math.hypot(p.vx, p.vz), 8) * dt * (p.keeper ? 2 : 0.95);
      p.body.tone = Math.min(1, p.body.tone + dt * 2.2);
      const lying = p.state === 'down' && !(p.bench > 0 && p.bench <= BENCH);
      p.body.step(dt, p, { aim: aim(p, this.time, this.cheers(p), false, this.stance(p)), tone: lying ? 0.35 : p.body.tone, hold: lying ? 0.45 : 1, blocks: p.act?.move === 'tauchen' ? null : [FLOOR], grip: lying ? 1.5 : 5 });
    }
  }
}
