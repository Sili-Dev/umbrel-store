# Wrestling Maps Implementation Plan

**Goal:** Maps that grow with the number of fighters, and four new ones.
**Architecture:** `grow(n)` in `arenas.ts` gives one factor; `Fight.grow` holds it; every arena builds itself from it.
`world.ts` and `scene.ts` read sizes from the blocks and hazards of the fight, new pictures live in `world2.ts`.
**Spec:** `docs/superpowers/specs/2026-12-25-wrestling-maps-design.md`

## Review Focus
- 2, 3, 5 fighters: everyone starts on a floor and apart (test for 1 to 8 on each map).
- A knocked-down body against a rail stays inside (test).
- Computers cross bridges, climb tiers and do not get stuck (rounds end before 160 s, test).
- Lobby: everybody stands on a floor on each map (test over `rows`).

## Tasks
- [x] 1. `grow(n)`: 1.35 up to 4, 1.8 at 8. The five old maps use it; third lorry from 6. Tests: factor, area, lorries.
- [x] 2. Engine: `Block.slide`, `Block.thin` (rails), hazards `bumper`, `ball`, `flip`. Tests for each.
- [x] 3. Arenas `schiff`, `torte`, `baum`, `flipper`; bots find bridges, climb, dodge. Tests: rounds end, first out ≥ 10 s.
- [x] 4. Pictures, camera and light for all sizes; thumbnails; look at every map with 4 and 8.
- [x] 5. Texts ("neun Maps"), version 0.5.0, build, e2e.
