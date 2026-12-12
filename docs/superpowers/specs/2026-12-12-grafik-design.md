# Etappe 8: Grafik – detaillierter und realer

## Wunsch und Zweck

Der Spieler möchte, dass die Grafik „allgemein besser und detaillierter“ wird, also „realer“ wirkt. Es soll sich mehr wie ein richtiges Kampfspiel anfühlen als wie Strichmännchen vor Kulissen.

## Ziele

- **Kämpfer** (überall, wo `drawFigure` zeichnet):
  - echte Körperformen: Schultern, Bizeps, Unterarm, Oberschenkel, Wade, schmale Gelenke, Brust, Bauch und Rücken (Latissimus);
  - Licht von oben mit Schattierung;
  - Gesicht mit Auge, Braue, Nase und Mund, dazu Ohr, Haare mit Volumen und Glanz;
  - Fäuste mit Knöcheln und Daumen, Füße mit Ferse, Kniescheiben;
  - Stofffalten; enge Oberteile zeigen Brust und Bauch;
  - Muskeln aus dem Fitnessstudio wirken stärker sichtbar.
- **Treffer und Kampfzustand:**
  - Schweißtropfen bei Treffern;
  - Schweißglanz, wenn die Ausdauer sinkt;
  - rote Stellen im Gesicht nach vielen Kopftreffern;
  - der vorhandene Funkenflug und das Wackeln bleiben.
- **Gyms, Arena, Zuhause, Studio:**
  - Oberflächen mit Struktur: Ziegel mit Fugen und Flecken, Holzmaserung, Mattenmuster, Beton;
  - Lichtkegel mit Lichtfleck und Schatten am Boden;
  - Dunst für Tiefe;
  - Zuschauer mit Köpfen, Schultern und angeleuchteten Kanten statt flacher Kleckse.
- **Stadt:**
  - Dächer mit Ziegeln oder Blech, Fassaden mit Fensterbänken und Licht;
  - Gehwege mit Bordstein, Straßenmarkierung, Gullys;
  - parkende Autos;
  - Figuren von oben mit Schattierung, Haaren und Schuhen.

## Nicht-Ziele

- Kein Foto-Realismus und keine Bilddateien: Alles bleibt per Code gezeichnet (Canvas 2D, eine Datei).
- Keine neuen Posen oder Animationen, kein Umbau der Simulation.
- Keine neuen Spielregeln.

## Anti-Ziele

Es wäre ein Fehlschlag, wenn:
- das Spiel ruckelt: Es muss bei 60 Bildern pro Sekunde bleiben;
- Kämpfer schlechter lesbar werden: Silhouette, Farben und Blickrichtung müssen klar bleiben;
- Zubehör (Pratzen, Mütze, Bart, Zopf, Tattoos) nicht mehr sitzt.

## Ansätze

1. **Schritt für Schritt im bestehenden Zeichencode (gewählt).** Neue Hilfen in `src/render/body.ts` (Glied mit Muskelbauch, Licht von oben, Falten) und `src/render/texture.ts` (Ziegel, Holz, Matten, Beton, einmal vorgezeichnet und zwischengespeichert). Das Skelett, die Posen und alle Aufrufer bleiben, wie sie sind.
2. **Vorgezeichnete Sprites je Pose.** Das wäre schneller beim Zeichnen, aber steif und viel Arbeit; die Muskeln und Farben des Spielers wären schwer abzubilden.
3. **WebGL-Shader für Licht.** Das ist am „realsten“, aber ein ganz neuer Unterbau und schlecht testbar. Für diese Etappe ist es zu viel.

Der Spieler hat das Vorgehen freigegeben: „ich will einfach, dass die Grafik allgemein besser und detaillierter wird“.

## Reihenfolge

1. Kämpfer
2. Treffer und Zustand
3. Gyms, Arena, Zuhause, Studio
4. Stadt

## Leistung

- Statische Hintergründe mit Struktur werden einmal in eine eigene Leinwand gezeichnet und danach nur noch kopiert.
- In Tests gibt es keine echte Leinwand. Dort fällt der Zwischenspeicher weg, und das Bild wird direkt gezeichnet.

## Dem Bauenden überlassen

Genaue Farben, Formen und Maße. Alles wird per Screenshot geprüft.
