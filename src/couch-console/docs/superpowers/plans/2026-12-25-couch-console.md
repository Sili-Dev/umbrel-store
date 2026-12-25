# Couch Console Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Umbrel app that turns any browser into a party console with phones as controllers, with a drawing game and a kart racer.

**Architecture:** A stateless Node server hands out the pages and relays WebSocket messages between one host and up to 8 players. Game logic runs in the host browser. The host sends each phone a `view`; the phone renders it and sends `input`.

**Tech Stack:** Node 22 (runs TypeScript directly), `ws`, Vite, TypeScript, three.js, Vitest, Playwright.

**Spec:** ../specs/2026-12-25-couch-console-design.md

## Global Constraints
- All paths below are relative to `src/couch-console`. UI copy German, code and store texts English.
- Plain HTTP: no `crypto.randomUUID`, wake lock, motion sensors.
- No `innerHTML` with player data. Host treats all phone input as untrusted.
- Container: read-only, non-root, port 3000; Umbrel port 4774.

## Review Focus
1. Phone locks mid-drawing and reloads → draft and seat come back (Task 1 rejoin, Task 3 draft-in-view tests).
2. Someone opens the start page on a phone mid-game → running host is not displaced (Task 1).
3. Host laptop reloads → players stay, drawing game continues (Task 3 snapshot, Task 5 e2e).
4. Malformed or oversized phone input → ignored, no crash (Tasks 1, 3, 4).
5. Player leaves for good mid-game → game does not hang (Tasks 3, 4).

### Task 1: Server and protocol
**Files:** `shared/protocol.ts`, `server/room.ts`, `server/main.ts`, `test/room.test.ts`, `test/server.test.ts`
**Produces:** message types `ToServer`, `ToClient`, `PlayerInfo {id,name,color,connected}`; `class Room(now)` with `connect(send, close)`; `startServer(port, dist)`.
- [ ] Failing tests: join assigns id and free colour; same token returns same id; 9th player refused `full`; second host gets `host-taken` unless `takeover`, same host token replaces silently; input reaches only the host, view only its player; host-online broadcast; seat freed after 10 min; malformed messages ignored; `/`, `/join` served, traversal is 404
- [ ] Implement, run `npm test`, commit

### Task 2: Shell (host screen, phone screen, game interface)
**Files:** `client/{index,join}.html`, `client/lib/{dom,net,store}.ts`, `client/host/main.ts`, `client/phone/main.ts`, `client/games/{types,registry}.ts`, `client/style.css`
**Produces:** `GameInfo {id,name,tagline,min,max}`, `HostCtx {root,players(),send(id,view),end(),save(state),saved}`, `HostGame {input(id,d),playersChanged(),view(id),destroy()}`, `PhoneCtx {root,send(d),me}`, `PhoneGame {update(view),destroy()}`
- [ ] Lobby with QR, editable address, pawns; menu driven by leader; quit from leader phone; reconnect; takeover prompt
- [ ] Screenshot check, commit

### Task 3: Stille Kritzelpost
**Files:** `client/games/draw/{logic,strokes,host,phone}.ts`, `test/draw.test.ts`
**Produces:** `class DrawGame` (pure, clock passed in), `cleanStrokes(unknown): Stroke[]`
- [ ] Failing tests: every player touches every chain once for n=3..8; steps alternate; finishes early when all done; timeout uses drafts; empty entries get a filler; only disconnected missing → max 15 s; removed player does not block; snapshot round-trips; draft in view; bad strokes dropped
- [ ] Implement logic, then phone canvas and host reveal; commit

### Task 4: Kart-Rennen
**Files:** `client/games/kart/{track,sim,bots,drivers,scene,host,phone}.ts`, `test/kart.test.ts`
**Produces:** `class Track.locate(x,z,hint)`, `class Race(track, racers, rng)` with `step(dt, inputs)`, `pickDrivers(players, counts, 4)`
- [ ] Failing tests: straight driving gains progress; off-road slower; walls hold; no lap for reversing over the line; drift charges a boost; each item's effect; shield blocks; six bots finish 3 laps; NaN steer ignored; drivers rotate fairly
- [ ] Implement sim, then scene, HUD, controller; commit

### Task 5: Ship it
**Files:** `e2e/*.spec.ts`, `Dockerfile`, `README.md`, `../../sile-store-couch-console/*`, `../../assets/couch-console.svg`, workflows, dependabot, root README
- [ ] E2e: 3 phones play a whole Kritzelpost incl. phone reload and host reload; kart race starts and a phone steers
- [ ] CI test + smoke job, image workflow, store entry; run all checks; commit and push
