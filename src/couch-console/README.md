# Couch Console

A party console for the living room. Any browser is the big screen, phones are the
controllers: scan the QR code, pick a name and a colour, play. Nothing to install.

| Game | Players | |
|------|---------|--|
| Stille Kritzelpost | 3–8 | Write, draw, guess, and watch the stories fall apart |
| Seifenkisten-Cup | 1–8, four at a time | 3D kart race on a split screen with computers or without, items and drifting |
| Wabbel-Wrestling | 1–8, with or without computers | 3D brawl of wobbly animals: combos, items, nine maps that grow with the crowd, a special for each animal, music and sound |
| Helden unter Strom | 1–8, with or without computers | 3D superhero battle in the neon night: everyone against everyone, or all heroes together against a villain (computer or a person) in three acts. Three places, chosen on the phone or by chance, each with its own villain, dangers, dark soundtrack and background noises: Broadway with Magna Carta, the storm harbour with Käpt'n Kraken, and a haunted fair with Don Jackpot, whose wheel of fortune decides his attacks. Every place has houses of its own, from container towers to booths. Eight heroes that each move with their own weight and have an attack of their own on the first button, blows and powers that charge while the button is held, powers that combine, streets and houses that break, a villain with more attacks than the heroes, a podium with awards at the end, ultimates charged at the lights of the city, music and sound |
| Wabbel-Spiele | 1–8, with or without computers | Many sports in one game. Before each round everyone votes on the phone, every vote is a lot, and one lot is drawn. Beach volleyball, basketball, ice hockey, a snowball fight and a bobsleigh race, two against two up to four against four, boxing, one against one in up to four rings at once, biking, everyone from the summit down to the village at the same time, freestyle skiing over kickers and rails, one after another while the others throw snowballs from the lift and give marks, diving from a tower, everyone at once before a jury, and sumo in fat suits on a ring that gets smaller. Mishaps such as gulls, bananas and a second puck can be switched off |
| Kutter über Land | 1–8, all together, with computers if you like | 3D co-op: a crew of sea birds hauls an old fishing cutter on wheels across a dune. Everyone walks about freely and drives, pushes, cranks the anchor winch, lays planks, mends leaks or throws a colleague. One stage so far, the dune; music and sound |
| Volle Hütte | 1–8, all together, with computers for the jobs nobody wants | 3D co-op in a restaurant, without fixed jobs, in two, kitchen and service, or in four: one prepares, one cooks, one takes orders and serves, one seats groups of up to four at small and large tables and gives change. Only the waiter's phone tells what a guest wants; the cooks' phones have the recipes. Eight places with their own menu and mishaps: a kebab shop with a mad spit, a pizzeria with flying dough, a steakhouse with a bull, a snack truck where everything slides in the bends, a sushi bar with a belt, a mountain hut whose stove wants wood while avalanches bury the door, a castle where a dragon is the stove, and a bar with drinks only, where papers are checked at the door, orders come across the counter, a regular has to be led out, and guests get drunker with every round until fists fly and security has to step in. One shift, a career, or a practice evening without a clock, where every phone says step by step what to do. In a career stars open the next place, the till pays for what the crew votes to buy, and the big screen's browser keeps it all; every shift has a goal, and some evenings are special: a wedding, a power cut, a derby, an inspection or a birthday party; reviews and awards, music and sound |
| Foto-Roulette | 3–8 | Everybody picks as many of their own photos and videos as they like, up to 100. Each round one is drawn at random and shown on the big screen, and everybody guesses whose it is, while the owner bluffs. Another game can follow with the same pictures; they are deleted on the way back to the menu |
| Falscher Fuffziger | 3–8 | Thieves among forty museum guests, and only their own phone says which figure they are. They photograph a painting, copy it on the phone in the WC, swap it and carry the original out; the copy hangs on the big screen for everybody to see. Guards have three wrong arrests. Caught thieves go on as ghosts. Roles are drawn every round, and at the end originals and forgeries hang side by side |

In every game but Stille Kritzelpost, Foto-Roulette and Falscher Fuffziger the leader sets on the phone whether computers play along and how many.

## How it works

```
phone ──input──▶ server ──▶ big screen (holds the whole game)
phone ◀──view─── server ◀── big screen
```

`server/` hands out the pages and passes messages on; it knows seats, not games.
For Foto-Roulette it also keeps photos and videos (`server/media.ts`) in the folder `MEDIA_DIR`. A game opens it with
`ctx.media(true)`; everything in it is deleted when everybody goes back to the menu, when the big screen stays away for five minutes, and when the server starts.
Each game runs in the browser of the big screen and tells every phone what to show.

## Add a game

1. Make `client/games/<id>/` with a `host.ts` (state and picture), a `phone.ts`
   (controls) and a cover, 5:6. The interfaces are in `client/games/types.ts`.
2. List it in `client/games/registry.ts`.

For computers use `botsRow` and `howMany` from `client/games/bots.ts`, so the row in the lobby is the same everywhere.

Keep the rules in a file of their own without any DOM, like `draw/logic.ts` or
`kart/sim.ts`, so they can be tested. Four things to know:

- Phones reach the app over plain HTTP. Motion sensors, wake lock and
  `crypto.randomUUID` do not work there. The big screen stays on with a silent video
  instead (`client/host/awake.ts`); Safari ignores that.
- The big screen is silent until someone clicks or presses a key on it. `lib/sound.ts`
  takes care of that; play only while `sound.desk` is there.
- Phones lock and drop out. `view(id)` must describe the whole phone screen, because
  it is sent again whenever a phone comes back.
- The styles of a game stay loaded when it is over. Start every selector with a class
  that only this game has, or it changes the next game.

## Updates

Every build has a name, in the pages and in `dist/build.txt`. The server sends it on every
connection. A page from another build loads itself again (`client/lib/fresh.ts`): phones at
once, the big screen as soon as no game is running.

## Develop

```sh
npm ci
npm start      # server on port 3000
npm run dev    # pages with live reload in front of it (phones: /join.html)
npm test
npm run build && npm run e2e
node tools/art.mjs    # redraws the pictures of Wabbel-Wrestling, Helden unter Strom and Wabbel-Spiele from their 3D models
```
