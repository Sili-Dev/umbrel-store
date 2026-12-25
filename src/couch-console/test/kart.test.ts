import { describe, expect, it } from 'vitest';
import { botInput } from '../client/games/kart/bots.ts';
import { cleanInput, IDLE, LAPS, Race, type Input, type Racer } from '../client/games/kart/sim.ts';
import { pickDrivers } from '../client/games/kart/drivers.ts';
import { ROAD, Track, WALL } from '../client/games/kart/track.ts';

const DT = 1 / 60;
const track = new Track();
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const racers = (...humans: boolean[]): Racer[] => humans.map((human, i) => ({ id: human ? i + 1 : -i - 1, name: `R${i}`, color: i, human }));

function running(r: Racer[]) {
  const race = new Race(track, r, seeded());
  race.countdown = 0;
  return race;
}
function drive(race: Race, seconds: number, input: (i: number) => Input) {
  for (let t = 0; t < seconds; t += DT) race.step(DT, race.karts.map((_, i) => input(i)));
}
/** Puts a kart on the road at a distance from the start line. */
function place(race: Race, i: number, dist: number, lat = 0) {
  const k = race.karts[i]!;
  const p = track.at(dist, lat);
  Object.assign(k, { x: p.x, z: p.z, heading: p.heading, s: track.wrap(dist), dist, lat });
  return k;
}

describe('track', () => {
  it('is a closed loop whose parts keep their distance', () => {
    expect(track.length).toBeGreaterThan(600);
    for (let a = 0; a < track.length; a += 4)
      for (let b = 0; b < track.length; b += 4) {
        if (Math.abs(track.delta(a, b)) < 70) continue;
        const p = track.at(a, 0), q = track.at(b, 0);
        expect(Math.hypot(p.x - q.x, p.z - q.z), `${a} ${b}`).toBeGreaterThan(WALL * 2 + 4);
      }
  });
  it('has no bend tighter than its walls', () => {
    for (let s = 0; s < track.length; s += 2) {
      const turn = Math.abs(Math.atan2(Math.sin(track.at(s + 2, 0).heading - track.at(s, 0).heading), Math.cos(track.at(s + 2, 0).heading - track.at(s, 0).heading)));
      expect(2 / Math.max(turn, 1e-6), `at ${s}`).toBeGreaterThan(WALL + 1.5);
    }
  });
  it('finds a place again', () => {
    for (const [s, lat] of [[10, 3], [300, -5], [track.length - 1, 0]] as const) {
      const p = track.at(s, lat);
      const f = track.locate(p.x, p.z, s + 6);
      expect(Math.abs(track.delta(f.s, s))).toBeLessThan(0.5);
      expect(f.lat).toBeCloseTo(lat, 0);
    }
  });
});

describe('driving', () => {
  it('waits for the countdown, then goes by itself', () => {
    const race = new Race(track, racers(true), seeded());
    const start = race.karts[0]!.dist;
    drive(race, 1, () => IDLE);
    expect(race.karts[0]!.dist).toBe(start);
    drive(race, 4, () => IDLE);
    expect(race.karts[0]!.dist).toBeGreaterThan(start + 10);
  });
  it('steers right for positive values', () => {
    const race = running(racers(true));
    const k = place(race, 0, 20);
    drive(race, 0.8, () => ({ ...IDLE, steer: 1 }));
    expect(k.lat).toBeGreaterThan(1);
  });
  it('is slower on grass and stays inside the walls', () => {
    const race = running(racers(true, true));
    place(race, 0, 20); place(race, 1, 20, ROAD + 2);
    drive(race, 1.2, () => IDLE);
    expect(race.karts[1]!.speed).toBeLessThan(race.karts[0]!.speed * 0.8);
    drive(race, 6, () => ({ ...IDLE, steer: 1 }));
    for (const k of race.karts) expect(Math.abs(k.lat)).toBeLessThanOrEqual(WALL + 0.01);
  });
  it('counts no lap for backing over the line', () => {
    const race = running(racers(true));
    const k = place(race, 0, 3);
    drive(race, 5, () => ({ ...IDLE, brake: true }));
    expect(k.dist).toBeLessThan(0);
    drive(race, 5, () => IDLE);
    expect(race.lap(k)).toBe(1);
  });
  it('drifting charges a boost', () => {
    const race = running(racers(true));
    const k = place(race, 0, 20);
    k.speed = 28;
    drive(race, 1, () => ({ ...IDLE, steer: 1, drift: true }));
    expect(k.boost).toBe(0);
    drive(race, DT, () => IDLE);
    expect(k.boost).toBeGreaterThan(0.4);
  });
  it('drifting without steering gives nothing', () => {
    const race = running(racers(true));
    const k = place(race, 0, 20);
    k.speed = 28;
    drive(race, 1, () => ({ ...IDLE, drift: true }));
    drive(race, DT, () => IDLE);
    expect(k.boost).toBe(0);
  });
  it('karts do not sit inside each other', () => {
    const race = running(racers(true, true));
    place(race, 0, 20); place(race, 1, 20.5);
    drive(race, 0.5, () => IDLE);
    const [a, b] = race.karts;
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeGreaterThan(2);
  });
});

describe('items', () => {
  const use = (first = true) => (i: number) => ({ ...IDLE, use: first && i === 0 });
  it('come from boxes, which come back', () => {
    const race = running(racers(true));
    const box = race.boxes[0]!;
    place(race, 0, box.s - 4, box.lat);
    drive(race, 1, () => IDLE);
    expect(race.karts[0]!.item).not.toBeNull();
    expect(box.back).toBeGreaterThan(0);
    drive(race, 5, () => IDLE);
    expect(box.back).toBe(0);
  });
  it('turbo makes faster', () => {
    const race = running(racers(true));
    const k = place(race, 0, 20);
    k.item = 'turbo'; k.speed = 28;
    drive(race, DT, use());
    drive(race, 0.8, () => IDLE);
    expect(k.speed).toBeGreaterThan(33);
    expect(k.item).toBeNull();
  });
  it('the ball spins the kart in front, not the thrower', () => {
    const race = running(racers(true, true));
    place(race, 0, 20, 3).item = 'ball';
    place(race, 1, 45, -3);
    drive(race, DT, use());
    let hit = false;
    for (let i = 0; i < 180; i++) { race.step(DT, [IDLE, IDLE]); hit ||= race.karts[1]!.spin > 0; expect(race.karts[0]!.spin).toBe(0); }
    expect(hit).toBe(true);
    expect(race.balls).toHaveLength(0);
  });
  it('the puddle waits for the one behind; a shield takes the hit', () => {
    for (const shielded of [false, true]) {
      const race = running(racers(true, true));
      place(race, 0, 30).item = 'puddle';
      const victim = place(race, 1, 12);
      if (shielded) victim.shield = 8;
      drive(race, DT, use());
      let hit = false;
      for (let i = 0; i < 120; i++) { race.step(DT, [IDLE, IDLE]); hit ||= victim.spin > 0; }
      expect(hit).toBe(!shielded);
      expect(race.puddles).toHaveLength(0);
      expect(victim.shield).toBe(0);
    }
  });
  it('shield can be used', () => {
    const race = running(racers(true));
    place(race, 0, 20).item = 'shield';
    drive(race, DT, use());
    expect(race.karts[0]!.shield).toBeGreaterThan(5);
  });
});

describe('race', () => {
  it('six bots drive three laps in a sensible time', () => {
    const race = running(racers(false, false, false, false, false, false));
    const rng = seeded(7);
    let t = 0;
    while (race.karts.some((k) => k.time === null) && t < 300) {
      race.step(DT, race.karts.map((k) => botInput(race, k, rng, DT)));
      t += DT;
    }
    expect(t).toBeLessThan(180);
    expect(t).toBeGreaterThan(60);
    expect(race.karts.every((k) => race.lap(k) === LAPS)).toBe(true);
    expect(new Set(race.ranking().map((k) => k.racer.id)).size).toBe(6);
  });
  it('is over when all people are through, or 40 s after the first', () => {
    const race = running(racers(true, true, false));
    const goal = LAPS * track.length;
    place(race, 0, goal - 1);
    drive(race, 1, () => IDLE);
    expect(race.karts[0]!.time).not.toBeNull();
    expect(race.over).toBe(false);
    drive(race, 41, () => ({ ...IDLE, brake: true }));
    expect(race.over).toBe(true);
    expect(race.ranking()[0]!.racer.id).toBe(1);

    const both = running(racers(true, true, false));
    place(both, 0, goal - 1); place(both, 1, goal - 1, 4);
    drive(both, 1, () => IDLE);
    expect(both.over).toBe(true);
  });
  it('is over when the people who are left are through', () => {
    const race = running(racers(true, true));
    place(race, 0, LAPS * track.length - 1);
    race.karts[1]!.racer.human = false; // left the room, a bot took over
    drive(race, 1, () => IDLE);
    expect(race.over).toBe(true);
  });
});

it('cleans what phones send', () => {
  expect(cleanInput({ st: 0.5, dr: 1, br: 0 })).toEqual({ steer: 0.5, drift: true, brake: false, use: false });
  expect(cleanInput({ st: 99 })!.steer).toBe(1);
  for (const bad of [null, 'x', { st: NaN }, { st: '1' }, {}]) expect(cleanInput(bad)).toBeNull();
});

it('lets everybody drive in turn', () => {
  const people = [1, 2, 3, 4, 5, 6].map((id) => ({ id }));
  const counts = new Map<number, number>();
  const first = pickDrivers(people, counts, 4);
  expect(first).toEqual([1, 2, 3, 4]);
  for (const id of first) counts.set(id, 1);
  expect(pickDrivers(people, counts, 4)).toEqual([5, 6, 1, 2]);
});
