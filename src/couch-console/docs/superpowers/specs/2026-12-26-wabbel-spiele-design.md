# Wabbel-Spiele – Design

**Wozu:** Fünftes Spiel der Couch Console: Sommer- und Wintersport der Wabbel-Tiere in einem Spiel, 1 bis 8 Personen.
„Olympia“ und die Ringe sind geschützt, deshalb ein eigener Name.

## Gewünscht (vom Auftraggeber entschieden)
- Viele kleine Sportarten, davor Abstimmung am Handy. Jede Stimme ist ein Los, der Zufall zieht eines.
- Reihenfolge: **Volleyball, Boxen, Eishockey**. Danach Basketball, Schneeballschlacht, Skifahren (seit 0.17.0 Freestyle-Ski), Biken, Turmspringen, dann Sumo und Bobrennen (Skispringen spielt sich zu ähnlich wie Turmspringen).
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
- **Laufhilfe:** wer den Stick knapp eine Sekunde nicht berührt, geht langsam zum eigenen Ball. Sonst bewegt die Hilfe niemanden (seit 0.9.0 sanfter, auf Wunsch).
- Bis 7 mit 2 Vorsprung, Schluss bei 9. Ab 8 Berührungen wird der Ball schneller. Matchball in Zeitlupe.
- **Pannen:** Windböe, Möwe trägt den Ball weg, Wassermelone.
- Schläge gehen nie ins Netz: Schlecht getroffen heißt langsam und ungenau. Das hält Ballwechsel am Leben.

## Boxen (seit 0.9.0)

- Eins gegen eins, bis zu vier Ringe gleichzeitig, drei Kämpfe zu 45 Sekunden gegen wechselnde Gegner. Alle Punkte zählen; Plätze geben 3, 2, 1 Punkte. Allein oder zusammen: gegen Computer.
- **Schlag:** ohne Stick Gerade, seitlich Haken, nach vorn Kinnhaken (geht durch die Deckung). Schlagen kostet Puste.
- **Deckung:** halten. In den letzten 0,24 s vor dem Treffer ist sie eine Parade; danach zählt der Konter doppelt.
- **Aufladen (seit 0.13.0, auf Wunsch):** Schlag halten. Voll nach 0,85 s: bricht jede Deckung, zwei Punkte mehr. Eine Gerade kostet Ladung, Haken und Kinnhaken brechen ab. „Deckung“ beim Ausholen täuscht nur an.
- **Abwechslung und Puste (seit 0.13.0, auf Wunsch):** ohne Puste kein Schlag, bis sie zu 40 % zurück ist. Der dritte gleiche Schlag nacheinander zählt nicht, drei verschiedene Treffer sind eine Kombo (3 Punkte).
- **Stick antippen:** ausweichen. **Am Boden:** im Takt der Zahlen drücken, sonst K. o. bei neun.
- **Pannen:** Bananenschale, Licht aus, Riesenhandschuh für den, der hinten liegt.

## Eishockey (seit 0.9.0)

- 2 gegen 2 bis 4 gegen 4, dazu je ein Computer im Tor. Zwei Minuten, bei Gleichstand gewinnt das nächste Tor; nach 20 Sekunden gehen die Torwarte.
- **Schuss:** tippen passt, halten holt aus. Beim Pass im richtigen Moment gedrückt: Direktschuss.
- **Ohne Puck:** stochern oder Check. **Mit Puck:** Haken schlagen.
- **Pöbeln:** nah am Gegner und weit weg vom Puck wird aus dem Check ein frecher Spruch. Antwortet der andere, gibt es eine Rangelei (schnell drücken); wer verliert, sitzt sieben Sekunden auf der Strafbank. Wer nicht antwortet, schenkt dem Pöbler etwas Extra-Ladung.
- **Pannen:** Eismaschine, zweiter Puck, der Puck ist ein Fisch.

## Basketball (seit 0.13.0)

- 2 gegen 2 bis 4 gegen 4 in einem Käfig, zwei Minuten, bei Gleichstand gewinnt der nächste Korb. Der Zaun wirft den Ball zurück.
- **Wurf:** tippen passt, halten zielt (Balken fast voll ist perfekt und trifft immer). Von außerhalb der Linie drei Punkte. Nah am Korb: Dunk. Beim Pass im richtigen Moment gedrückt: Direktwurf oder Alley-Oop.
- **Ohne Ball:** klauen oder springen, der Sprung blockt. **Mit Ball:** Haken schlagen; wer gerade klauen wollte, stolpert.
- 14 Sekunden Zeit je Angriff. Zwei Körbe nacheinander: heiß, der Balken verzeiht mehr.
- **Pannen:** wandernde Körbe, Flummi-Ball, Pfütze.

## Schneeballschlacht (seit 0.13.0)

- 2 gegen 2 bis 4 gegen 4, 90 Sekunden. Treffer 1 Punkt, voller Wurf 2, Schneemann 2 dazu. Bei Gleichstand gewinnt der nächste Treffer.
- **Wurf:** tippen schnell, halten hart. Drei Schneebälle im Vorrat. **Ducken:** formt neue, lockere Würfe fliegen darüber, im letzten Moment gedrückt fängt es.
- Drei Treffer: sieben Sekunden Schneemann, Teamkameraden tauen einen in einer Sekunde auf. Schneemauern brechen mit der Zeit.
- **Pannen:** Schneesturm, Riesenkugel, lebender Schneemann.

## Biken (seit 0.13.0, seit 0.17.0 neu)

- Alle gleichzeitig vom Gipfel ins Dorf, gut eine Minute, jeder für sich. Computer füllen auf sechs auf. Wer zuerst im Ziel ist, gewinnt.
- Vom Auftraggeber entschieden: Es soll wirklich wie ein Berg aussehen. Schlagen gibt es nicht mehr, wer sich berührt, schiebt sich nur leicht weg. Wer hinten ist, hat Rückenwind; niemand fällt mehr als 19 m zurück, damit alle im Bild bleiben.
- **Offener Hang statt Bahn (auf Wunsch):** drei Trails, die sich dreimal trennen und wieder treffen. Blau kurvig und leicht, Rot mit Schanzen, Schwarz direkt und am schnellsten (×1,09), aber mit Felsen und großen Schanzen. Dazwischen fährt man überall querfeldein (×0,86), mit Bäumen, Felsen und Büschen. Querfahren kostet Tempo nach unten, Abkürzen lohnt sich also manchmal.
- **Kamera:** schaut steil den Hang hinunter bis ins Tal und geht so weit zurück, dass alle im Bild sind. Eine kleine Karte zeigt Trails und Fahrer.
- **Treten:** halten macht schneller, am meisten wo es flach ist (`steep`), und kostet Puste. Leer gefahren ist man kurz außer Puste.
- **Sprung:** über Hindernisse, an der Schanze kurz vor der Kante höher. In der Luft wird aus Treten ein Salto (0,62 s je Drehung, wer nicht fertig wird, stürzt).
- **Stick:** lenkt, nach oben klein machen (lohnt sich, wo es steil ist), nach unten bremsen.
- **Pannen:** Kühe, Felsbrocken, Sturmböen.
- **Bild:** Gipfelkreuz, Wolkenmeer, Almwiese, Wald, Dorf. `bend.ts` biegt den Boden nach vorn weg, dadurch sieht man über die Kuppe ins Tal, das beim Fahren näher kommt.
- Technik: `mountain.ts` kennt Gelände, Trails und Hindernisse, ohne DOM, für Regeln und Bild. Die Welt fährt unter den Tieren durch, sie selbst bleiben nah am Nullpunkt (Schatten, Körperphysik).

## Freestyle-Ski (seit 0.17.0, statt Skifahren)

- Vom Auftraggeber entschieden: Schanzen und Grinds, einer nach dem anderen, zwei Läufe, der bessere zählt; die anderen werfen Schneebälle und sind danach die Jury.
- Ein Lauf dauert gut 20 s. Computer füllen nicht auf, damit niemand auf sie wartet (allein oder zusammen: mindestens zwei Computer). Im zweiten Lauf fährt der Beste zuletzt.
- **Schanze:** halten, an der Kante loslassen. **Luft:** Salto (halten), Dreher (Stick), Grab. Schief gelandet zählt der Trick nicht. Derselbe Trick noch einmal gibt die Hälfte.
- **Schienen:** Box ×1 (geht von selbst), Schiene ×1,4 und Bogen ×1,8 (hinaufhüpfen), Balance mit dem Stick, Drehung auf der Schiene.
- **Jury:** Noten von 1 bis 10 auf dem Handy, der Schnitt zählt doppelt (höchstens 20 Punkte). Das Publikum hat eine faire Stimme, damit zu zweit nicht der Gegner allein entscheidet.
- **Schneebälle:** zwei bis vier je Lauf, je nachdem wie viele mitspielen. Sie bringen nur ins Wackeln; Ducken hilft. Im gleichen Team feuert man stattdessen an.
- **Pannen:** Mondschnee, vereiste Schienen oder ein Yeti, für alle gleich im ganzen zweiten Lauf.

## Turmspringen (seit 0.14.0, auf Wunsch)

- Alle gleichzeitig, jeder vom eigenen Brett, damit niemand warten muss. Drei Sprünge von 5, 7,5 und 10 Metern, zusammen etwa eine Minute. Computer füllen auf sechs auf.
- **Brett:** gut 5 Sekunden Balance und Schubsen, dann zählt es 3, 2, 1, Hopp. ±0,1 s ist perfekt, wer 0,45 s zu spät ist, fällt runter. Gleichzeitiges Schubsen prallt ab. In der Luft wird nicht geschubst.
- **Luft:** Knopf halten macht klein und dreht, loslassen streckt. Zweiter Knopf: Schraube (0,5 s). Das Handy leuchtet, wenn Loslassen gerade passt. Wer gestreckt und fast gerade ist, wird sanft gerade gezogen.
- **Jury:** 0 bis 10 für Absprung (2), Eintauchen (7), Kopf voran (1), mal Schwierigkeit: 1 + 0,25 je halbe Drehung + 0,3 je Schraube + 0,1 rückwärts. Derselbe Sprung noch einmal zählt kaum mehr als ein einfacher. Klein ins Wasser ist eine Arschbombe.
- **Zeitlupe:** bester Sprung und schlimmster Bauchklatscher, aus der Aufnahme der Körper.
- **Pannen:** Möwen oder Bananen auf den Brettern (wegschubsen), Gummiring im Wasser (+15).

## Sumo (seit 0.15.0, auf Wunsch)

- Alle gleichzeitig in dicken Anzügen im Ring, vier Runden, zusammen etwa eine Minute. Computer füllen auf sechs auf. Wer zuletzt im Ring steht, gewinnt die Runde.
- **Schubsen:** tippen drückt, halten lädt den Bauchklatscher (voll nach 0,8 s). **Standhalten:** bremst Stöße; in den letzten 0,24 s vor dem Stoß prallt der andere zurück.
- Jeder Stoß kostet Halt. Ohne Halt kullert man herum und kommt durch schnelles Drücken wieder hoch.
- Ab 9 Sekunden bricht alle 3,3 Sekunden der äußere Streifen weg, vorher wird er rot und wackelt.
- Wer draußen ist, wirft Kissen auf die anderen, damit niemand nur zuschaut. Rauswürfe zählen für den, der zuletzt geschubst hat.
- **Pannen:** Seife, der Ring kippt, Kissenregen.

## Bobrennen (seit 0.15.0, auf Wunsch)

- Team gegen Team, zwei Bobs mit je 2 bis 4 Tieren gleichzeitig in einer breiten Eisrinne. Wer zuerst zwei Läufe gewinnt, siegt; ein Lauf dauert gut eine halbe Minute.
- **Start:** im Takt drücken schiebt an. Zwischen grüner und roter Linie einsteigen, sonst wird man hinterhergeschleift und muss sich hineinziehen.
- **Kurven:** alle lehnen sich hinein (Laufhilfe hilft), sonst kippt der Bob. Umgekippt: gemeinsam schnell drücken.
- **Hauen:** neben dem anderen Bob; trifft das ganze Team gleichzeitig, ist es ein „Hauruck“. **Ducken** schützt und macht schneller.
- Der hintere Bob hat Rückenwind, damit beide im Bild bleiben.
- **Pannen:** Schneemänner auf der Bahn, eine Kufe bricht ab.

## Aufbau
`evening.ts` Lose, Punkte, Teams · `play.ts` was alle Sportarten gemeinsam haben · `volley.ts`, `box.ts`, `hockey.ts`, `basket.ts`, `snow.ts`, `race.ts`, `freestyle.ts`, `dive.ts`, `sumo.ts`, `bob.ts` Regeln ·
`moves.ts` Haltungen · `stage.ts` Bild, `show.ts` was ein Ort dafür liefert. Regeln ohne DOM, damit sie testbar sind.

- Neue Sportart: Regeln (`Game` aus `play.ts`), Computer (`*.bots.ts`) und Ort (`*.show.ts`), zusammen eingetragen in `kits.ts`; dazu Texte in `sports.ts`, Musik in `tunes.ts`, Geräusche in `noises.ts`.
