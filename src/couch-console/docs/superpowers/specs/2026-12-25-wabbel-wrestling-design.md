# Wabbel-Wrestling – Design

**Wozu:** Drittes Spiel der Couch Console. 3D-Klopperei wabbeliger Tiere: lustig, chaotisch,
wer runterfällt ist raus. Von Gang Beasts kommt nur das Spielgefühl; Figuren, Namen und Orte sind eigene.

## Gewünscht
- 3D-Wrestling, höchstens 8 Personen, mehrere Maps, Items, Kombos, Charaktere mit eigenen Fähigkeiten.

## Festlegungen
- **Runden:** Letzter auf den Beinen gewinnt. Wer zuerst 3 Runden hat, gewinnt (höchstens 7 Runden).
  Weniger als 4 Leute: der Computer füllt auf 4 auf. Verbindung weg: der Computer übernimmt.
- **Benommenheit statt Leben:** Treffer füllen eine Anzeige. Je voller, desto weiter fliegt man; bei 100 k. o.
  Drücken weckt schneller auf. Ab 60 s wirkt alles stärker, nach 150 s endet die Runde.
- **Steuerung:** Stick, Schlag, Greifen, Springen, Spezial. An Kanten hält man sich fest.
- **Kombos:** Schlag-Schlag-Schlag Kinnhaken · Schlag-Schlag-Greifen Suplex · Schlag-Schlag-Springen Salto-Kick ·
  Springen-Schlag Ellbogen-Bombe · Springen-Greifen Flugangriff · beim Festhalten: Schlag Kopfnuss, Greifen Wurf, Springen Rammbock.
- **8 Charaktere, 6 Items, 9 Maps:** siehe `chars.ts`, `sim.ts`, `arenas.ts`.
- **Eine gemeinsame Kamera** statt geteiltem Bild: bei 8 Leuten sonst zu klein.

- **Echte Tiere, keine Kostüme** (Wunsch nach dem ersten Entwurf, der dem Vorbild zu ähnlich sah): Körperform,
  Fell und Augen gehören zum Tier, die Spielerfarbe ist das Wrestling-Trikot. Jede Fähigkeit passt zum Tier:
  Frosch Zunge · Nashorn Rammstoß · Fuchs schleicht und klaut · Hai taucht ab · Stinktier Wolke · Elefant
  Wasserstrahl · Huhn flattert · Pinguin rutscht auf dem Bauch.

## Körperphysik (aktive Ragdolls)

Jedes Tier ist ein Körper aus 13 schweren Punkten mit Knochen dazwischen (`ragdoll.ts`), der in jedem Schritt der
Regeln mitgerechnet wird. Muskeln ziehen ihn zur gewünschten Pose (`poses.ts`), so stark wie `tone` sagt.

- **Wach:** Die Regeln führen, der Körper folgt mit Gleichgewicht. Treffer stoßen Kopf und Schultern und nehmen
  kurz Kraft weg. Kombos und Reichweiten bleiben dadurch berechenbar.
- **Umgehauen oder k. o.:** Der Körper führt, die Regeln lesen ab, wo er liegt. Stöße der Regeln wirken auf ihn.
- **Gehalten und an der Kante:** Der Körper hängt an den Händen.

Erwogen: eine Physik-Bibliothek (Rapier, 1–2 MB WASM, ein zweites Modell für Böden und Seile) und Ragdolls nur im
Bild (dann läge der Körper woanders als die Figur der Regeln). Beides verworfen.

## Ansätze
1. **Eigene Kampfregeln, Wabbeln nur in der Darstellung (gewählt):** Treffer sind verlässlich und testbar,
   Figuren sind weiche Körper an Federn und hinken der Bewegung hinterher.
2. Komplette Physik-Ragdolls (Physik-Bibliothek): näher am Vorbild, aber Steuerung schwammig und kaum testbar.
3. Vorgefertigte Figuren und Animationen: weniger Arbeit, wirkt steif und braucht fremde Dateien.
