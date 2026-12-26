# Helden unter Strom – Design

**Wozu:** Viertes Spiel der Couch Console: ein kleines Superhelden-Spiel für den Spieleabend, lustig und mit viel Effekt.
Acht Helden, eine Stadt wie New York, zwei Modi: alle gegen alle und alle gegen einen Bösewicht.
„Helden unter Strom“ ist ein Arbeitstitel.

## Gewünscht (vom Auftraggeber entschieden)
- Neon-Nacht als Stil: Regen, Leuchtreklame, dunkle Stadt.
- Acht vorgegebene Helden mit ihren Kräften, Kombos und einer Ultimate, die sich auflädt.
- Bösewicht: **Magna Carta**, die Magnet-Diva. Gesteuert vom Computer oder von einer Person.
- Die Map ist nicht zu groß und verändert sich im Kampf.
- Mechanik: **Strom der Stadt**. Dazu **Stadt als Waffe**, aber nur für Helden, zu denen es passt.
- Gegen den Bösewicht lassen sich Kräfte kombinieren (Tabelle unten).

Alles Weitere, auch jede Zahl, ist Vorschlag des Erbauers. Zahlen sind Startwerte und werden mit Computergegnern eingestellt.

## Nicht dabei
Weitere Maps oder Bösewichte, freie Stadterkundung, geteilter Bildschirm, Internet-Spiel.
Keine Figuren, Kostüme oder Logos anderer Hersteller: Alles sieht eigen aus, der Store ist öffentlich.

**Misslungen wäre es,** wenn man zu acht seine Figur nicht findet, wenn der Boss einzelne Helden dauerhaft
entwaffnet, oder wenn Kombis nur mit Absprache und Glück gelingen.

## Steuerung
Stick und vier Knöpfe: **Schlag, Sprung, Kraft, Ultimate**. Zielen geht automatisch auf den nächsten Gegner in Blickrichtung.
- **Sprung in der Luft** ist die eigene Bewegung des Helden (Tabelle).
- **Kombos für alle:** Schlag ×3 wirft um · Sprung-Schlag ist ein Sturzangriff · Schlag-Schlag-Kraft ist das Finale des Helden.
- **Kraft** hat 4 bis 6 s Abklingzeit. Das Handy zeigt sie an, dazu Ultimate-Anzeige, Kombi-Hinweis und Wiederbeleben.

## Helden
Jeden gibt es nur einmal pro Kampf. 100 Leben, Gammageddon 130, Black Venom und Webstrike 85.

| Held | Art | Bewegung | Kraft | Finale | Ultimate |
|---|---|---|---|---|---|
| Titan Zero | Energie | fliegt bis 2 s | Handstrahlen; die KI zeigt Schwachstellen | Raketenfaust | Bruststrahl quer über die Map |
| Vanguard | Wucht | Sprint-Satz | Schildwurf, prallt zu 3 Gegnern ab | Schildstoß | Schild trifft alle nacheinander |
| Thunderborn | Energie | Hammerflug | Hammerwurf, kommt zurück | Donnerklatscher | Gewitter über der Stadt |
| Gammageddon | Wucht | Riesensprung mit Aufprall | hebt und wirft | Bodenhämmern | wächst 10 s, wird mit jedem Treffer stärker |
| Black Venom | Schatten | Satz, 2 s unsichtbar | Elektroschock lähmt | Beinschere | schaltet nacheinander alle in der Nähe aus |
| Deadeye | Fessel | Seilpfeil aufs Dach | Pfeil: Sprengsatz, Schock, Seil im Wechsel | Pfeil aus nächster Nähe | Pfeilregen |
| Crimson Hex | Schatten | schwebt | schleudert Trümmer mit Gedanken | Gedankenstoß | Albtraum: Gegner steuern 5 s verkehrt herum |
| Webstrike | Fessel | schwingt, läuft Wände hoch | fesselt 2 s; warnt vor Treffern | Netzschleuder | Riesennetz über die Kreuzung |

- Gammageddons Wut hat keine Obergrenze: Erlittener und ausgeteilter Schaden macht ihn stärker, Ruhe lässt sie sinken.
- Fernkampf trifft Vanguard von vorn nicht, solange er steht. Webstrikes Warnung leuchtet kurz vor einem Treffer auf.

### Eigene Attacke auf dem ersten Knopf (seit 0.19.0, gewünscht)
Der Knopf trägt den Namen der Attacke. Für alle gilt weiter: der dritte Treffer wirft um, halten lädt auf. Bösewichte behalten „Schlag“.

| Held | Attacke | Besonderheit |
|---|---|---|
| Titan Zero | Düsenhieb | schießt aus drei Metern auf den Gegner zu |
| Vanguard | Schildhieb | stößt weit zurück, blockt auch beim Zuschlagen Geschosse von vorn |
| Thunderborn | Hammerschwung | weiter Bogen, der dritte schickt einen Blitz weiter |
| Gammageddon | Pranke | trifft rundherum |
| Black Venom | Schattenhieb | huscht hindurch, von hinten oder unsichtbar 1,7-facher Schaden |
| Deadeye | Schnellschuss | schwache Pfeile auf sieben Meter |
| Crimson Hex | Fluchstoß | ohne Berührung auf vier Meter, durch mehrere hindurch, der dritte schleudert hoch |
| Webstrike | Netzpeitsche | zieht Gegner heran, der dritte tritt sie weg |

Regeln in `strikes.ts`. Durch Häuser trifft keine davon.

### Stadt als Waffe
- **Gammageddon** hebt alles: Taxis, Ampeln, abgestürzte Wassertürme.
- **Crimson Hex** schleudert bis zu drei kleine Teile zugleich, ein Taxi nur allein.
- **Thunderborn** schlägt Wassertürme und Reklametafeln um, sie fallen in Schlagrichtung.
- **Webstrike** reißt Reklametafeln und Ampeln herunter und schleudert sie.
- Die anderen vier nicht. Geworfenes zerbricht; Taxis fahren nach 15 s neu vor. Ist nichts in Reichweite, reißt
  Gammageddon ein Stück Straße heraus und Crimson Hex nimmt kleine Trümmer, damit die Kraft nie leer läuft.

## Strom der Stadt
- Etwa 24 Leuchtreklamen und Laternen. Wer 1,5 s daneben steht, saugt eine leer: +12 % Ultimate. Treffer geben 2 %.
- Leere Lichter bleiben 25 s dunkel, die Stadt wird sichtbar finsterer. Helden leuchten immer in ihrer Farbe.
- Brennen weniger als ein Fünftel: **Stromausfall**, 10 s lang. Alle Treffer laden dreifach, Black Venom bleibt länger
  unsichtbar. Danach springt alles auf einmal wieder an.

## Dynamische Map: Kreuzung am Broadway
Fest 44 × 32 m, unabhängig von der Spielerzahl (so entschieden): Straßenkreuz, vier begehbare Dächer (4 bis 8 m hoch), hinten Kulisse. Feuerleitern und Markisen bringen
jeden Helden nach oben. **Eine gemeinsame Kamera** hält alle im Bild; verdeckt ein Haus jemanden, wird es durchsichtig.

Seit 0.19.0 (gewünscht) hat jeder Ort einen eigenen Grundriss, nicht mehr nur Häuser in den Ecken:
- **Broadway:** Kaufhaus in der Mitte, die Allee führt rechts daran vorbei und vorne links weiter; freistehende Häuser.
- **Hafen:** Frachter am Kai, grosses Becken mit zwei Stegen hinten rechts, kleines vorne links, Container mitten auf dem Kai.
- **Rummel:** das Karussell in der Mitte, acht Buden rundherum.

Frei bleiben nur die Bahnen, auf denen etwas rollt oder schwingt. Computer finden ihren Weg über die Ecken der Häuser (`ways.ts`).

**Kamera** (`camera.ts`, gewünscht dynamischer): Anflug beim Countdown, dreht sich bis 20° so, dass Gegner nebeneinander stehen, geht
bei engem Kampf tiefer und näher, zuckt bei harten Treffern. Der Stick dreht mit. Wer im System weniger Bewegung wünscht, bekommt sie ruhig.

**Aufgebrochener Boden** (gewünscht): bremst auf 60 %, verschluckt aber niemanden mehr. Herunterfallen kann man nur noch in den
angekündigten U-Bahn-Graben und ins Hafenbecken.

Ereignisse, 3 s vorher angekündigt, immer nur eines:
- **U-Bahn:** bricht durch die Straße und hinterlässt einen Graben mit Rampe.
- **Wasserturm:** kippt und spült die Straße entlang; nasse Straße leitet Energie-Kräfte weiter.
- **Kran:** schwenkt eine Plattform von Dach zu Dach.
- **Dach bricht ein:** ein Haus verliert ein Stockwerk.

Alle gegen alle: alle 35 s eines. Gegen Magna Carta löst sie die Ereignisse aus. Wer in ein Loch fällt, verliert 15 Leben
und landet auf dem nächsten Dach. Jede begehbare Stelle bleibt für jeden Helden erreichbar.

## Alle gegen alle
3 Minuten, meiste K. o. gewinnt. Nach einem K. o. in 3 s zurück, 2 s geschützt. Gleichstand: Stromausfall, der nächste K. o.
entscheidet. Computer füllen auf vier auf.

## Gegen Magna Carta
1 bis 8 Personen, Computer füllen auf vier Helden auf. Dauer etwa 5 bis 7 Minuten, ihr Leben wächst mit der Zahl der Helden.
Bei 0 Leben geht man zu Boden; steht ein anderer 3 s daneben, ist man mit halbem Leben zurück. Nach 15 s ist man draußen
bis zum nächsten Akt. Liegen alle, gewinnt sie.

1. **Auftritt:** Sie schwebt im Kleid über der Kreuzung und zieht Metall an. Angekündigter Magnetring (2 s): Hammer, Schild
   und Titan Zeros Rüstung werden gefangen, aber höchstens 3 s und nur einer zugleich. Jede Energie-Kombi befreit sofort.
2. **Kostümwechsel:** Sie baut sich aus Taxis, Reklamen und Wassertürmen einen Riesen. Jede Kombi schlägt ein Teil ab,
   dahinter liegt der leuchtende Kern. Abgeschlagene Teile sind Wurfgeschosse.
3. **Zugabe:** Sie hebt Straßenstücke an, die schweben und wandern, und schwingt die U-Bahn wie eine Peitsche.

Akte wechseln bei 66 und 33 % ihres Lebens. Dazu kommen kleine Schrottroboter, ihre „Fans“.

**Als Person:** Vor dem Start wählt die erste Person Computer oder Mitspieler; wer will, meldet sich am Handy, sonst lost das
Spiel, beim nächsten Mal ist jemand anderes dran. Schlag = Schrotthieb, Sprung = Schweben, Kraft = Metall heranziehen und
werfen, Ultimate = Arie (Schockwelle in Ringen). Sie saugt dieselben Lichter leer wie die Helden.

### Kräfte kombinieren
Trifft eine Kraft, leuchtet das Ziel 3 s in der Farbe der Art. Trifft es die Kraft eines **anderen** Helden, zündet die Kombi.
Bei passender Gelegenheit leuchtet der Kraft-Knopf am Handy. Computerhelden nutzen das auch. Schlecht wirkende Zustände
gelten bei Magna Carta kürzer (höchstens 2 s).

| Arten | Kombi | Wirkung |
|---|---|---|
| Energie + Energie | Überspannung | Blitz springt auf alle Gegner über |
| Energie + Wucht | Donnerschlag | große Schockwelle |
| Energie + Fessel | Stromnetz | lähmt alle im Netz |
| Energie + Schatten | Geisterblitz | verfolgt sein Ziel um Ecken |
| Wucht + Wucht | Erdbeben | wirft alle um |
| Wucht + Fessel | Schleuder | schießt ein Taxi auf das Ziel |
| Wucht + Schatten | Meteor | Trümmer stürzen herab |
| Fessel + Fessel | Kokon | Ziel sitzt fest |
| Fessel + Schatten | Marionette | Ziel schlägt eigene Helfer |
| Schatten + Schatten | Albtraum | Ziel jagt Trugbilder |

**Team-Ultimate:** Zünden zwei Helden ihre Ultimate binnen 3 s, kommt die Kombi ihrer Arten in dreifacher Größe dazu.

## Technik
- Ordner `client/games/heroes/`, Regeln ohne DOM in eigenen Dateien und getestet, wie bei den anderen Spielen. Server unverändert.
- Der Stick von Wabbel-Wrestling wandert nach `client/lib/`, beide Spiele nutzen ihn. `lib/sound.ts` und Tonbausteine werden weiterverwendet.
- Leuchten (Bloom) in halber Auflösung. Schafft das Gerät keine flüssigen Bilder, schaltet das Spiel Regen und Leuchten herunter.
- Eigene Synthie-Musik (Lobby, Kampf, Boss je Akt) und Geräusche, im Browser erzeugt.
- Verbindung weg: Computer übernimmt, wie in den anderen Spielen. Oberfläche deutsch. Titelbild und Porträts aus den 3D-Modellen. Version 0.6.0.

## Ansätze
1. **Eigene Spielregeln, Stadt aus Quadern (gewählt vom Erbauer):** verlässliche Treffer, testbar, veränderliche Map ist einfach. Mehr eigener Code.
2. Auf Wabbel-Wrestling aufbauen: schneller am Anfang, aber dessen Regeln drehen sich um Runterfallen und Ragdolls; Fliegen, Dächer und Boss passen nicht hinein.
3. Physik-Bibliothek: Trümmer fallen von allein echt, dafür 1–2 MB mehr, schwerer zu testen und einzustellen.

## Fertig, wenn
- Alle 8 Helden, 28 Heldenpaare, 3 Akte und 4 Map-Ereignisse in Tests durchlaufen.
- Computer gegen Computer: Helden gewinnen je Gruppengröße 40 bis 70 % der Bosskämpfe; kein Held gewinnt alle gegen alle mehr als doppelt so oft wie der Schnitt.
- Beide Modi am Bildschirm mit Handys durchgespielt (e2e), auch mit einer Person als Magna Carta.

## Reihenfolge
1. Stadt, Kamera, Bewegung, acht Helden · 2. Alle gegen alle mit Strom und Ereignissen · 3. Magna Carta und Kombis · 4. Person als Magna Carta · 5. Musik, Bilder, Feinschliff.
