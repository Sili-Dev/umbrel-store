# Wabbel-Wrestling: Klang und Musik – Design

**Wozu:** Die Klopperei soll man auch hören. Der Ton kommt vom großen Bildschirm, die Handys bleiben stumm.

## Festlegungen
- **Musik:** ein eigenes Stück für jede Map und eines für Auswahl und Siegerliste, dazu kurze Fanfaren.
  Ab 60 s wird sie mit den Treffern schneller, und auch, wenn nur noch Computer kämpfen.
- **Effekte:** Schläge, Items, Fallen der Maps, Gong. Jedes Tier hat eine Stimme und jede Fähigkeit einen Klang.
- **Ton erlauben:** Browser bleiben stumm, bis jemand auf der Seite klickt oder eine Taste drückt. Gestartet wird
  aber am Handy, deshalb bittet der Bildschirm darum. Ein Klick im Menü zählt auch.
- **Stumm:** Taste M oder der Knopf oben rechts; das Gerät merkt es sich.

## Aufbau
- `lib/sound.ts`: Ausgang, Erlaubnis und Stumm, für alle Spiele.
- `ears.ts`: hört dem Kampf zu und macht daraus Hinweise. Ohne Browser testbar; die Regeln wissen nichts vom Ton.
- `sounds.ts`: Klänge und Stimmen. `songs.ts`: Noten als Text. `music.ts`: Instrumente und Takt.

## Ansätze
1. **Alles im Browser erzeugen (gewählt):** keine Dateien, keine fremden Rechte, Tempo frei änderbar.
2. Aufnahmen: klingen echter, brauchen aber Lizenzen und einige MB.
3. Ton auf den Handys: zu leise, verzögert, und jedes Handy müsste ihn erst erlauben.
