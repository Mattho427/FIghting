# Etappe 27: Neue Stile – Design

## Absicht
Mehr Abwechslung im Kampf: vier neue Kampfstile mit eigenem Charakter. Der Nutzer hat „alles davon“ freigegeben und arbeitet ohne Rückfragen.

## Ziele
| Stil | Charakter | Stärken | Schwächen |
|---|---|---|---|
| **Capoeira** | Ginga (wiegender Stand), weite Drehtritte | Beinarbeit, Ausweichen, Meia-Lua (Drehtritt, sehr hohe Betäubung), Rasteira (Feger) | wenig Schlagkraft mit den Händen, schwacher Clinch |
| **Taekwondo** | Fast nur Tritte, seitlicher Stand | schnellster Roundhouse, Drehtritt, Axttritt von oben, Seittritt drückt weg | kaum Hände, am Boden verloren |
| **Sambo** | Würfe und Takedowns aus jedem Winkel | Würfe landen in Side Control oder Mount, starker Takedown und Abwehr, guter Boden | mittelmäßig im Stand |
| **Kung Fu** (Sanda) | Kettenschläge, Seittritt, Würfe aus dem Fangen | schnellste Führhand, Handflächenstoß, Feger, Sanda-Wurf | mittlere Kraft, wenig Boden |

- **Drehtritte** (`spin` am Schlag): treffen hart und betäuben stark, aber man dreht dem Gegner während des Ausholens den Rücken zu. Im Bild dreht sich die Figur einmal ganz.
- Zwei neue Bewegungen im Bild: Drehtritt und Axttritt. Vier neue Grundstellungen: Ginga, Taekwondo, Sambo und Kung Fu.
- **Wo:** Im Schnellkampf (Auswahl mit 11 Stilen, Karten blättern seitlich) und im Underground als Gegner wählbar.

## Nicht-Ziele
- Keine neuen Gyms in der Stadt und kein neuer Grundstil für eigene Kämpfer: Die Stadt hat sieben feste Gebäude. Die Karriere-Gegner bleiben, wie sie sind.
- Keine Beinhebel für Sambo (das Submission-System kennt nur Armhebel und Würger). Sambo nutzt Armbar und Kimura.

## Anti-Ziele
- Kein neuer Stil darf übermächtig sein: In KI-gegen-KI gewinnt jeder neue Stil zwischen 15 % und 85 % seiner Kämpfe gegen alle 11 Stile.
- Die Schwellen in tests/ai.test.ts bleiben unverändert.
- Keine Bilddateien, keine neuen Abhängigkeiten. Zeichenzeit höchstens +1 ms gegenüber main.

## Ansätze
- **A: Stile als Daten wie bisher, dazu `spin` am Schlag und zwei neue Posen (gewählt).** Passt ins bestehende System.
- **B: Eigene Sonderregeln je Stil (z. B. Ginga als Dauer-Ausweichen).** Abgelehnt: mehr Sim-Sonderfälle, schwer zu balancieren.

## Typen
`GymStyleId` = die sieben alten Stile (Gyms, Ränge, Trainer, Szenen). `StyleId` = GymStyleId plus `capoeira | taekwondo | sambo | kungfu`. `FIGHT_STYLES` listet alle 11 für Schnellkampf und Underground.
