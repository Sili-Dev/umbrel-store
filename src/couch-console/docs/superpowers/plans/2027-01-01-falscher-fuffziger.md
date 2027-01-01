# Falscher Fuffziger Implementation Plan

**Goal:** the game in `docs/superpowers/specs/2027-01-01-falscher-fuffziger-design.md`.
**Architecture:** `client/games/fuffziger/`: `paintings.ts` (motifs, likeness), `museum.ts` (floor plan), `sim.ts` (all rules) and `awards.ts` have no DOM. `scene.ts` and `figure.ts` draw, `host.ts` joins it together, `phone.ts` is stick, map and easel.
**Execution:** natively in one session, as the user said to go ahead.

- [x] **1 Paintings.** `test/fuffziger.paintings.test.ts`: a copy gets 100 %, a clumsy copy more than a scrawl, an empty sheet next to nothing, for all eight.
- [x] **2 Rules.** `test/fuffziger.test.ts`: roles, the whole theft, arrests, panic, closed exits, ghosts, every way to end, leaving and coming back, nothing in a guard's view that gives a thief away.
- [x] **3 Host, phone, picture, sound.** `e2e/fuffziger.spec.ts`: three phones play a round with a real theft.
- [x] **4 Release.** registry, cover, README, version 0.30.0, store texts.

## Review focus

- A phone goes away while painting: the sheet is still there afterwards.
- A thief leaves with an original in their hands: it goes back, and the round can still end.
- Two thieves copy the same painting: the second is told and can throw the copy away.
- Guests never get stuck for long at walls and corners, or everybody who moves well is a thief.
- Rubbish from a phone never stops the game.
