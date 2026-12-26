# Wabbel-Spiele – Design

**Wozu:** Fünftes Spiel der Couch Console: Sommer- und Wintersport der Wabbel-Tiere in einem Spiel, 1 bis 8 Personen.
„Olympia“ und die Ringe sind geschützt, deshalb ein eigener Name.

## Gewünscht (vom Auftraggeber entschieden)
- Viele kleine Sportarten, davor Abstimmung am Handy. Jede Stimme ist ein Los, der Zufall zieht eines.
- Reihenfolge: **Volleyball, Boxen, Eishockey**. Danach Basketball, Schneeballschlacht, Bobrennen, Skispringen.
- Stil: die Tiere aus dem Wabbel-Wrestling. Steuerung mit Laufhilfe. Der richtige Moment zählt.
- Pannen gibt es in jeder Sportart, in der Lobby abschaltbar. Das Eishockeyfeld wird größer als im Entwurf.

## Ein Abend
1. **Lobby:** Figur wählen. Die erste Person stellt ein: 3, 5 oder 7 Runden, Stärke der Computer, Pannen, bis vier
   Personen auch „alle zusammen“ gegen die Computer.
2. **Abstimmen:** 20 s, kürzer, wenn alle gestimmt haben. Wer nicht stimmt, hat kein Los; stimmt niemand, sind alle gleich.
   Die eben gespielte Sportart setzt eine Runde aus, solange es eine andere gibt. Unfertige Sportarten sind als „kommt bald“ zu sehen.
3. **Losen, erklären, spielen, Punkte.** Am Ende Siegerehrung.
- **Teams:** jede Runde neu, starke und schwache Punktestände gemischt. Größe: halbe Personenzahl, mindestens 2, Computer füllen auf.
- **Punkte:** Teamsport 3 für den Sieg, 1 für die anderen. Einzelsport 3, 2, 1. Dazu 1 für die Glanzleistung.

## Volleyball
- **Knöpfe:** Ball, Sprung, Extra. „Ball“ am Boden: annehmen und zuspielen, die dritte Berührung geht übers Netz.
  In der Luft: schmettern. Der Stick läuft und zielt. Aufschlag: halten und loslassen.
- **Timing:** Der Ring schließt sich um den Punkt, an dem der Ball ankommt. Geschlossen ist perfekt. Beim Schmettern ist es
  der höchste Punkt des Sprungs. Gute Bälle laden das Extra des Tiers.
- **Block:** am Netz springen, ohne zu schlagen. **Hechtsprung:** „Ball“, wenn er knapp zu weit weg ist.
- **Laufhilfe:** ohne Stick läuft die Figur selbst zum Ring, wenn sie dran ist, sonst auf ihren Platz.
- Bis 7 mit 2 Vorsprung, Schluss bei 9. Ab 8 Berührungen wird der Ball schneller. Matchball in Zeitlupe.
- **Pannen:** Windböe, Möwe trägt den Ball weg, Wassermelone.
- Schläge gehen nie ins Netz: Schlecht getroffen heißt langsam und ungenau. Das hält Ballwechsel am Leben.

## Boxen und Eishockey (noch nicht gebaut)
- **Boxen:** Duelle, bis zu vier Ringe gleichzeitig, drei Kämpfe zu 45 s mit wechselnden Gegnern. Schlag, Deckung, Ausweichen,
  Puste. Deckung genau im Moment des Schlags ist eine Parade, der nächste Treffer zählt doppelt.
- **Eishockey:** 2 gegen 2 bis 4 gegen 4, Computer im Tor, 2 Minuten, großes Feld. Schuss (tippen Pass, halten Schlagschuss), Check.
  „Schuss“ genau bei Ankunft des Passes ist ein Direktschuss. Gleichstand: nächstes Tor, nach 20 s ohne Torhüter.

## Aufbau
`evening.ts` Lose, Punkte, Teams · `sports.ts` Liste der Sportarten · `volley.ts` Regeln · `bots.ts` Computer ·
`moves.ts` Haltungen · `stage.ts` und `beach.ts` Bild · `noises.ts`, `tunes.ts` Ton. Regeln ohne DOM, damit sie testbar sind.
