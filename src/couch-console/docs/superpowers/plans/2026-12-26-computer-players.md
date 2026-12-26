# Computer Players Implementation Plan

**Goal:** The leader sets in every lobby whether computers play along and how many.
**Architecture:** `client/games/bots.ts` has the type `Bots`, the rule `howMany` and the row for the phone. Hosts keep the choice and
send a `BotsView`. Rules without DOM stay in files of their own (`spiele/evening.ts` `lineup`, `kutter/bots.ts`).
**Spec:** `docs/superpowers/specs/2026-12-26-computer-players-design.md`

## Review Focus
- Someone joins after the leader chose many: the number shrinks to the free places (test).
- Nonsense from a phone (`-1`, `1.5`, `'x'`) changes nothing (test).
- Every sport ends with every allowed line-up, together as well (test).
- A person at the wheel or on the way to it is never locked out by a computer (test).
- A ninth bird: a late person replaces a computer (test).

## Tasks
- [x] 1. `bots.ts`: `cleanBots`, `howMany`, `botsRow`. Tests.
- [x] 2. Wabbel-Wrestling and Helden unter Strom.
- [x] 3. Seifenkisten-Cup: lobby, time trial; alone only items that help.
- [x] 4. Wabbel-Spiele: `lineup`, sumo ends once only friends are left. Tests.
- [x] 5. Kutter: `helpers`, `Trip.leave`. Tests: one person who does nothing and 1, 3, 7 computers reach the sea.
- [x] 6. e2e, texts, version 0.16.0.
