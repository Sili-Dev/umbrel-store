# Kutter über Land

A co-op game for the couch: an old fishing cutter on wheels has to cross the land, back to the sea.
Name, birds, cutter, stages, look, sounds and tunes are our own.

## Goals

- Everyone together, 1 to 8, also people who never play. No enemies, no game over.
- Nobody has a fixed job. The fun is timing, shouting and things going wrong.
- One picture for all. The phone has a stick and two buttons that say what they do right now,
  plus „Aufstehen“ at the wheel and at the winch.

## Approaches

- **Walk about freely (chosen):** more chaos, everyone finds something to do; needs one camera for all.
- Fixed posts for steering, throttle and rope: explained faster, but less freedom.

## Rules

- `sim.ts` has all rules and no DOM; `land.ts` describes the dune; `scene.ts` only looks.
- The cutter moves by what pulls and pushes it: engine, birds, winch, slope, soft sand, brake.
  The engine alone manages only the first hill. Winch, pushing, planks and a run-up all help, in any mix.
- One or two people: lighter cutter, a winch that holds by itself, a handbrake. From six on: heavier, second anchor.
- On its side the cutter is lifted by hand; after 25 seconds everybody starts at the last flag.
- Leaks cost steam and so power. Whoever falls off or stays behind returns on a lifebuoy.
- A phone that is away: its bird sleeps on deck and does not count.

## Stages

The dune is built. Planned, once driving feels right on a real couch: moor (sinking), mountain lake (rowing),
scree pass (narrow, over the abyss), cliff (only downhill, and the jump into the sea).

## Checks

`test/kutter.play.ts` has a scripted crew that uses only what a phone can do. It has to finish the dune with 1, 2, 3, 4, 6 and 8 birds.
