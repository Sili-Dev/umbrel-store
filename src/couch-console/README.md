# Couch Console

A party console for the living room. Any browser is the big screen, phones are the
controllers: scan the QR code, pick a name and a colour, play. Nothing to install.

| Game | Players | |
|------|---------|--|
| Stille Kritzelpost | 3–8 | Write, draw, guess, and watch the stories fall apart |
| Seifenkisten-Cup | 1–8, four at a time | 3D kart race on a split screen with bots, items and drifting |

## How it works

```
phone ──input──▶ server ──▶ big screen (holds the whole game)
phone ◀──view─── server ◀── big screen
```

`server/` hands out the pages and passes messages on; it knows seats, not games.
Each game runs in the browser of the big screen and tells every phone what to show.

## Add a game

1. Make `client/games/<id>/` with a `host.ts` (state and picture), a `phone.ts`
   (controls) and a `cover.svg`. The interfaces are in `client/games/types.ts`.
2. List it in `client/games/registry.ts`.

Keep the rules in a file of their own without any DOM, like `draw/logic.ts` or
`kart/sim.ts`, so they can be tested. Two things to know:

- Phones reach the app over plain HTTP. Motion sensors, wake lock and
  `crypto.randomUUID` do not work there.
- Phones lock and drop out. `view(id)` must describe the whole phone screen, because
  it is sent again whenever a phone comes back.

## Develop

```sh
npm ci
npm start      # server on port 3000
npm run dev    # pages with live reload in front of it (phones: /join.html)
npm test
npm run build && npm run e2e
```
