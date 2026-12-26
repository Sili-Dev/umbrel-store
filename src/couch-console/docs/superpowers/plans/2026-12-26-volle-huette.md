# Volle Hütte Implementation Plan

**Goal:** the game in `docs/superpowers/specs/2026-12-26-volle-huette-design.md`, playable with 1 to 8 people and with computers.
**Architecture:** as Kutter: `sim.ts` has all rules and no DOM, `scene.ts` only looks, `host.ts` joins them, `phone.ts` shows a view and sends input.
**Execution:** natively in one session, as the user asked to build at once.

Files in `client/games/huette/`: `menu.ts` food, dishes, what guests say · `places.ts` the maps as text · `sim.ts` · `bots.ts` · `awards.ts` awards and reviews ·
`view.ts` · `host.ts` · `phone.ts` · `icons.ts` · `huette.css` · `food.ts`, `people.ts`, `rooms.ts`, `scene.ts` models · `noises.ts` · `cover.svg`.

- [x] **1 Rules.** `test/huette.test.ts`: maps are closed and everything on them can be reached; every order can be built from the crates; order, wrong order, change, fire, spit, dough, bull; jobs of one to eight people.
- [x] **2 Computers.** They press only what a phone can. `test/huette.bots.test.ts`: four computers get at least one star in every place, over several seeds; nothing gets stuck.
- [x] **3 Host, phone, picture, sound.** `e2e/huette.spec.ts`: two phones choose jobs, play, an order can be typed in, a phone goes away.
- [x] **4 Release.** registry, README, version 0.18.0, store texts.

## Review focus

- Nonsense from a phone (orders that do not exist, change that is no number) changes nothing.
- A guest leaves while someone takes the order or the money: the form closes.
- Someone goes away with a plate or with guests behind them: a computer carries on.
- No plates are lost, whatever happens.
- Someone joins late: gets the job with the fewest people; a computer makes room.
