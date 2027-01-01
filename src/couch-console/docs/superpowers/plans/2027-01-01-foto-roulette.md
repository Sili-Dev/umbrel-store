# Foto-Roulette Implementation Plan

**Goal:** the game in `docs/superpowers/specs/2027-01-01-foto-roulette-design.md`.
**Architecture:** `server/media.ts` keeps files in a folder (`PUT /media`, `GET` and `DELETE /media/<id>`); `room.ts` says when it is open and when to delete.
`client/games/foto/logic.ts` has all rules and no DOM; `host.ts` shows them, `phone.ts` picks and guesses.
**Execution:** natively in one session, as the user said to go ahead.

- [x] **1 Files on the server.** `test/media.test.ts`, `test/room.test.ts`: seat needed, closed by default, types, limits, ranges, only the owner deletes, all ways of clearing.
- [x] **2 Rules.** `test/foto.test.ts`: picking, readiness, random draw, points, leaving, late joining, snapshot, nothing in a view that gives the owner away.
- [x] **3 Host, phone, picture, sound.** `e2e/foto.spec.ts`: three phones play a whole game with photos and a video, through reloads; files are gone afterwards.
- [x] **4 Release.** registry, cover, README, version 0.29.0, store texts.

## Review focus

- The phone is away while the gallery is open: uploads and selection survive.
- A file ends uploading after the game was stopped: it is not kept.
- Someone leaves in the middle: their pictures are not shown any more.
- A video the browser cannot show (HEVC): said while picking, not in the round.
- No click on the big screen yet: the video still plays, without sound.
