# Couch Console – Design

**Wozu:** Spieleabende im Wohnzimmer. Ein beliebiges Gerät mit Browser (z. B. Laptop)
zeigt das Spiel, Handys sind die Controller. Niemand installiert etwas oder kauft Controller.

## Ziele
- Start: App öffnen → großer QR-Code. Handy scannt, wählt Name und Farbe, erscheint auf dem Bildschirm.
- Die erste Person steuert das Menü per Handy. Nach jedem Spiel zurück ins Menü, mit denselben Leuten.
- Das Handy zeigt immer, was das Spiel gerade braucht (Lenkung/Knöpfe, Malfläche, Textfeld).
- Wer kurz rausfliegt, kommt mit Name und Punkten zurück ins Spiel.
- **Stille Kritzelpost** (3–8): abwechselnd schreiben, malen, raten; am Ende zeigt der große Bildschirm jede Kette.
- **Kart-Rennen** (1–4 am geteilten Bildschirm): 3D, Computergegner, Items, Driften, eine Strecke.
- Jedes Spiel ist ein eigener Baustein; neue kommen per App-Update.

## Nicht dabei
Spielen übers Internet, Benutzerkonten, dauerhafte Bestenlisten, Lenken durch Kippen
(Browser geben den Sensor nur über HTTPS frei), Figuren/Namen/Strecken anderer Hersteller.

## Rahmen
- App im Sile Store, Umbrel-Login aus (`PROXY_AUTH_ADD: "false"`): jeder im WLAN kann mitspielen.
- Läuft über einfaches HTTP. Browser-Funktionen, die HTTPS brauchen, werden nicht benutzt.
- x86 und ARM; der Umbrel leitet nur Nachrichten weiter, Grafik rechnet der Host.

## Ansätze
1. **Spiel-Logik im Host-Browser, Umbrel leitet weiter (gewählt).** Neue Spiele brauchen keinen
   Server-Code, der Raspberry Pi bleibt entlastet. Lädt der Host neu, muss das Spiel sich selbst merken.
2. Logik auf dem Umbrel: übersteht Neuladen, aber 60 Hz Physik auf dem Pi plus Übertragung zum Host.
3. Handys direkt zum Host (WebRTC): etwas weniger Verzögerung, dafür fehleranfälliger; im WLAN unnötig.

## Eigene Festlegungen
- Ein Raum pro Umbrel. Öffnet ein zweites Gerät die Startseite, fragt es: mitspielen oder Bildschirm übernehmen.
- Höchstens 8 Personen. Verbindung weg: Platz bleibt 10 Minuten; das X auf dem Bildschirm entfernt sofort.
- Fällt die erste Person aus, steuert die nächste verbundene.
- `umbrel.local` geht nicht auf jedem Handy: die Adresse im QR-Code ist auf dem Bildschirm änderbar.
- Kritzelpost: 60 s schreiben, 120 s malen. Entwürfe gehen laufend an den Host, nichts geht verloren.
  Fehlen nur noch getrennte Personen, bleiben höchstens 15 s. Der Stand übersteht ein Neuladen des Hosts.
- Kart: Gas ist automatisch; Handy hat Lenkfläche, Drift, Item, Bremse. 3 Runden, 6 Karts.
  Bei mehr als 4 Personen fährt, wer am seltensten dran war. Wer rausfliegt, wird bis zur Rückkehr vom Computer gefahren.
- Oberfläche auf Deutsch. Store-Texte englisch wie bei den anderen Apps.
