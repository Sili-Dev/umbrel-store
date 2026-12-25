# Helden unter Strom – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Ein viertes Spiel: acht Superhelden auf einer Neon-Kreuzung, alle gegen alle oder gegen Magna Carta.

**Architecture:** Regeln ohne DOM (`sim.ts` und Helfer), mit 60 Schritten je Sekunde auf dem großen Bildschirm. Bild, Ton und
Handy lesen nur ab. Magna Carta und ihre Fans sind gewöhnliche `Fighter` im anderen Team, so gelten Treffer und Kombis für alle gleich.

**Tech Stack:** TypeScript, three.js 0.188, vitest, Playwright. Keine neuen Abhängigkeiten.

**Spec:** `docs/superpowers/specs/2026-12-25-helden-unter-strom-design.md`

## Global Constraints
- Map fest 44 × 32 m; x nach rechts, z zur Kamera, y nach oben. Server unverändert. Oberfläche deutsch. Version 0.6.0.
- Läuft über HTTP; Handy-Eingaben immer prüfen; `view(id)` beschreibt den ganzen Handy-Bildschirm.
- Zufall in den Regeln nur über das übergebene `rng`.

## Review Focus
1. Handy des einzigen Lebenden bricht ab: der Computer übernimmt, der Kampf endet trotzdem (Task 4).
2. Zwei wählen denselben Helden: der zweite bekommt ihn nicht (Task 6).
3. Jemand landet in einem Graben, Haus oder außerhalb: kommt immer auf ein Dach zurück (Task 2).
4. Kraft ohne Ziel oder ohne Gegenstand: wirkt trotzdem, nichts stürzt ab (Task 3).
5. Unsinnige Eingaben vom Handy (NaN, fremde Knöpfe): ohne Wirkung (Task 6).

## Dateien (`client/games/heroes/`)
| Datei | Aufgabe |
|---|---|
| `cast.ts` | `HEROES`, `KINDS`, `combo(a,b)`, `COMBOS` |
| `city.ts` | `W=22`, `D=16`, `buildCity()`: Häuser, Markisen, Lichter, Gegenstände |
| `sim.ts` | `Battle`: Bewegung, Treffer, Licht, Gegenstände, Geschosse, Zonen, Spielende |
| `powers.ts` | Luftbewegung, Kraft, Finale und Ultimate je Held; Kombi-Wirkungen |
| `events.ts` | U-Bahn, Wasserturm, Kran, Dach |
| `magna.ts` | Magna Carta: Akte, Angriffe, Panzer, Fans |
| `bots.ts` | `heroBrain`, `magnaBrain`, `fanBrain` |
| `view.ts`, `host.ts`, `phone.ts`, `heroes.css` | Ablauf und Oberfläche |
| `figure.ts`, `world.ts`, `scene.ts` | Bild |
| `noises.ts`, `tunes.ts` | Geräusche und Musik |
| `art.ts`, `art/` | Porträts und Titelbild |

### Task 1: Gemeinsamer Stick
**Files:** Create `client/lib/stick.ts`; Modify `wrestle/phone.ts`, `wrestle/music.ts` (`Band` nimmt Lieder als Parameter).
**Produces:** `joystick(onRelease: () => void, label?: string): { el; at: { x; z } }`, `new Band(songs)`.
- [ ] Umziehen, `npm test && npm run typecheck` grün, Commit.

### Task 2: Stadt und Bewegung
**Produces:** `new Battle({ mode: 'ffa' | 'boss', heroes: Who[], villain?: Who | null }, rng)`, `step(dt, inputs: Map<number, Input>)`, `Input { mx, mz, punch, jump, power, ult }`, `floor(x, z, y)`.
- [ ] Tests `test/heroes.test.ts`: läuft nach Stick; quer durch die Map in 6–8 s; bleibt in 44 × 32; Hauswand hält auf; alle vier Dächer mit Sprüngen über Markisen für jeden Helden erreichbar; Graben kostet 15 und bringt aufs Dach.
- [ ] Umsetzen, grün, Commit.

### Task 3: Kampf, Helden, Strom
**Produces:** `hurt(target, n, by, opts)`, `usePower`, `useAir`, `useFinish`, `useUlt`.
- [ ] Tests: Schlag ×3 wirft um; je Held Kraft, Finale, Ultimate treffen; jede Kraft ohne Ziel läuft durch; Vanguard blockt von vorn; Licht leersaugen gibt +12 und erlischt 25 s; unter einem Fünftel 10 s Stromausfall, dann alle an; Gammageddon wirft ein Taxi, das nach 15 s wiederkommt; Thunderborn fällt einen Wasserturm.
- [ ] Umsetzen, grün, Commit.

### Task 4: Alle gegen alle, Ereignisse, Computer
- [ ] Tests: 3 min, meiste K. o. gewinnt, Gleichstand entscheidet der nächste; 3 s bis zur Rückkehr; je Ereignis 3 s Ansage und Ende; ganze Kämpfe 2–8 Computer enden ohne NaN und jeder landet Treffer.
- [ ] Umsetzen, grün, Commit.

### Task 5: Magna Carta und Kombis
- [ ] Tests: alle 28 Paare zünden die Kombi der Tabelle und nie mit sich selbst; Fenster 3 s; Metall höchstens 3 s gefangen, Energie-Kombi befreit; Kombi schlägt Panzerteil ab; Akte bei 66/33 %; Wiederbeleben 3 s; alle am Boden = verloren; Team-Ultimate; Computer gewinnen je Gruppengröße 40–70 % in 4–8 min.
- [ ] Umsetzen, einstellen, grün, Commit.

### Task 6: Ablauf und Handy
- [ ] e2e `e2e/heroes.spec.ts`: Held wählen, doppelte Wahl gesperrt, beide Modi starten, eine Person als Magna Carta, zurück ins Menü.
- [ ] Umsetzen, grün, Commit.

### Task 7: Bild
- [ ] Figuren, Stadt, Effekte, Kamera, Leuchten mit Herunterschalten; Bildschirmfotos mit 4 und 8 Personen, je Akt und Ereignis prüfen; Commit.

### Task 8: Ton, Titelbild, Papiere
- [ ] Geräusche, vier Lieder, Porträts, Titelbild, README, Store-Text, Version 0.6.0; alle Prüfungen; Commit und Push.
