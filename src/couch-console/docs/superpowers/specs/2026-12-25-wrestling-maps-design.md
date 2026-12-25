# Wabbel-Wrestling: größere und mehr Maps – Design

**Wozu:** Man fällt zu schnell runter. Gemessen mit Computergegnern: zu acht fliegt der Erste nach 2 bis 8 s.

## Gewünscht
- Größere Maps, Größe nach Spielerzahl, mehr Maps.

## Festlegungen (abgesegnet)
- **Größe:** Länge und Breite × 1,35 bei bis zu 4 Kämpfern, × 1,8 bei 8, dazwischen stufenlos. Gefahren wachsen mit.
  Die Laster-Rallye hat ab 6 Kämpfern einen dritten Laster.
- **Ziel:** Der Erste fliegt im Schnitt (Median, nur Computer) frühestens nach 10 bis 15 s raus. Die Schlagkraft bleibt.
  Reicht die Größe nicht, bekommen die schlimmsten Kanten ein Geländer mit Lücken.
- **Vier neue Maps:** Piratenschiff (Reling mit Lücken, Schaukeln, Kanonenkugeln) · Tortenschlacht (drei Stockwerke) ·
  Baumhaus (drei Plattformen, Hängebrücken) · Flipper (Bumper, hohe Banden, wenige Ausgänge).
- Vorschaubilder, Tests mit 2 bis 8 Kämpfern, Version 0.5.0.

## Ansätze
1. **Größe aus der Zahl der Kämpfer (gewählt):** gleich viel Platz pro Kopf, eine Kamera reicht.
2. Fest größer: zu viert verläuft man sich.
3. Schwächere Treffer: weniger Wumms.

## Beim Bauen dazugekommen
- Größe allein reichte nicht: Computer trugen frische Gegner sofort zur Kante. Jetzt erst ab Benommenheit 45 oder nach 60 s.
- Geländer mit Lücken: Wurstfabrik vorn und hinten, Laster außen.
- Fehler behoben: Beim zweiten Festhalten rutschte man oft sofort ab; der Fuchs konnte in Wänden auftauchen.
- Gemessen (Median aus 16 Runden je Größe): Der Erste ist nach 9 bis 15 s raus, vorher nach 2 bis 11 s.
