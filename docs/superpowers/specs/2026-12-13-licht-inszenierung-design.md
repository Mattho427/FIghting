# Etappe 15: Licht und Inszenierung – Design

Teil der vom Nutzer bestätigten Reihe (11 Kampftiefe, 12 Ringregeln, 13 Clinch und Boden, 14 Figuren, 15 Licht und Inszenierung, 16 Raumtiefe). Der Nutzer hat erlaubt, Spec und Plan je Etappe ohne Rückfrage zu schreiben und zu bauen; am Ende kommt die Frage nach dem Merge.

Vorschlag, den der Nutzer bestätigt hat: „Schatten von den Lampen, Dunst in den Lichtkegeln, Blitzlichter, Bewegungsunschärfe, kurzer Stillstand beim harten Treffer, K.o.-Wiederholung aus anderem Blickwinkel“.

## Warum

Heute hängen zwei Lampen über dem Ring, aber sie werfen keinen Schatten. Ihre Kegel sind ein ruhiges Bild, die Halle reagiert auf harte Treffer nur mit aufspringenden Zuschauern. Schläge sehen gleich aus, egal wie schnell sie sind. Ein harter Treffer geht im Fluss unter, und der K.o. ist vorbei, sobald die Zeitlupe endet. Ziel: Der Kampf soll wie eine Übertragung aus einer verrauchten Halle wirken. Licht und Schatten machen den Raum spürbar, und die großen Momente bekommen Gewicht.

## Ziele

1. **Schatten von den Lampen:**
   - Jeder Kämpfer wirft von jeder der zwei Lampen einen eigenen Schatten auf die Matte.
   - Der Schatten folgt den Gliedern (Arme, Beine, Rumpf, Kopf), fällt von der Lampe weg und wird mit der Höhe länger.
   - Je weiter der Kämpfer von einer Lampe weg ist, desto blasser ist ihr Schatten.
   - Der bisherige Kontaktschatten unter den Füßen bleibt.
   - Nur in der Arena; Gym-Szenen haben eigenes Licht.
2. **Dunst und Staub in den Lichtkegeln:**
   - In jedem Kegel treiben langsam weiche Dunstschwaden.
   - Staubkörner schweben im Licht, nur im Kegel sichtbar und zur Mitte des Kegels heller.
   - Alles läuft aus der Zeit und ohne Zufall (gleiches t, gleiches Bild).
3. **Blitzlichter:**
   - Bei harten Treffern (Stärke ab 4) blitzen im Publikum ein bis zwei Kameras auf.
   - Bei Niederschlag, Lebertreffer und weggeknicktem Bein blitzt es mehrfach.
   - Beim K.o. gibt es ein Gewitter von mindestens zehn Blitzen über etwa eine Sekunde.
   - Jeder Blitz ist ein heller Stern mit Strahlen an einem Platz in der Menge und hellt die Halle kurz etwas auf.
   - Eine halbleere Halle blitzt weniger. In der Zeitlupe verglühen die Blitze langsamer.
   - Keine Blitze vor Gym-Szenen und im Sparring (dort ist kein Publikum).
4. **Bewegungsunschärfe:**
   - Schnelle Fäuste und Füße ziehen eine kurze, durchscheinende Wischspur hinter sich her, die sich zum Ende hin verjüngt.
   - Langsame Bewegungen haben keine Spur.
   - Nach einem Sprung der Figur (neue Runde, Positionswechsel) beginnt die Spur neu, statt quer durchs Bild zu wischen.
5. **Kurzer Stillstand beim harten Treffer (Trefferstopp):**
   - Ein harter Treffer (Stärke ab 5) hält das Bild 4 Ticks an.
   - Ein Konter ab Stärke 3, ein Niederschlag oder ein weggeknicktes Bein halten es 6 Ticks an.
   - In dieser Zeit stehen Simulation und Figuren still, Funken und Tropfen fliegen weiter.
   - Tasten, die man während des Stillstands drückt, gehen nicht verloren; sie wirken im ersten Tick danach.
   - Beim K.o. übernimmt die Zeitlupe, kein zusätzlicher Stillstand.
6. **K.o.-Wiederholung aus anderem Blickwinkel:**
   - Nach einem K.o. (Ereignis `ko`) in der Arena läuft vor dem Ergebnis eine Wiederholung: die letzten 60 Animationsschritte vor dem K.o. und 30 danach, halb so schnell.
   - Die Kamera ist anders als im Kampf: tief, nah am Kopf des Getroffenen, um 3° gekippt, langsam heranfahrend.
   - Schwarze Balken oben und unten. Links oben steht „WIEDERHOLUNG“ mit blinkendem rotem Punkt, das Bild ist leicht entsättigt.
   - Die Treffer-Funken der aufgezeichneten Schläge erscheinen wieder an ihren Stellen.
   - Enter, Leertaste oder Esc überspringen die Wiederholung.
   - Keine Wiederholung bei Entscheidung, Aufgabe, Abbruch durch Ringrichter oder Ringarzt (`tko`), im Sparring und vor Gym-Szenen.

## Nicht-Ziele

- Kein WebGL, keine Pixel-Filter (`ctx.filter`), keine Bilddateien, keine neuen Abhängigkeiten, keine neue Taste.
- Kein echter Schattenwurf der Zuschauer, Seile oder des Ringrichters.
- Keine Wiederholung anderer Momente (Niederschlag, Wurf).
- Kein zweiter Hintergrund: Der Blickwinkel ändert sich durch Kamera, Kippung und Nähe, nicht durch eine gespiegelte Halle. Gespiegelt wäre der Graffiti-Schriftzug spiegelverkehrt.

## Anti-Ziele

- **Das Spiel darf nicht leichter werden:** Die Simulation (`src/sim`) bleibt unverändert, `tests/ai.test.ts` bleibt grün, ohne Schwellen zu lockern.
- **Der Trefferstopp darf Eingaben nicht verschlucken:** Ein während des Stillstands gedrückter Schlag muss danach ankommen.
- **Die Wiederholung darf das Spiel nicht aufhalten:** Sie ist immer überspringbar und endet von selbst nach 180 Bildschirm-Ticks.
- **Leistung:** Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main` (1200 Bilder je Lauf, abwechselnd, je mindestens 4 Läufe; Stand, Clinch, Boden).

## Ansätze

1. **Schatten als projizierte Glieder (gewählt):**
   - Jedes Gelenk wird von der Lampe aus auf die Matte projiziert und die Glieder werden als ein breiter, runder Strich gezeichnet: ein Pfad je Kämpfer und Lampe.
   - Das ist billig und bewegt sich mit jedem Glied.
   - Überschneidungen werden nicht dunkler, weil es ein Strich ist.
2. Schatten als verzogene Ellipsen: billiger, aber starr. Ein Tritt hätte keinen Schatten.
3. Schatten als Silhouette aus einem zweiten, plattgedrückten Zeichnen der Figur: teuer (die Figur hat rund 90 Zeichenaufrufe) und mit Kleidungsfarben schwer schwarz zu bekommen.

Für die Wiederholung:
1. **Aufzeichnen der gezeigten Figuren (gewählt):** Die gezeigten Figuren je Animationsschritt (tief kopiert), dazu Aussehen und Treffer-Funken, liegen in einem Ringpuffer von 150 Schritten. Die Wiederholung zeichnet daraus.
2. Die Simulation aus einem Zwischenstand neu rechnen: braucht Spielstände und Eingaben aller Ticks. Das ist viel Aufwand für dasselbe Bild.

Für den Trefferstopp:
1. **Simulation anhalten (gewählt):** Wie die K.o.-Zeitlupe hält der Kampfbildschirm `stepMatch` für einige Ticks an und ruft `input.sample()` nicht auf, damit Tipper gepuffert bleiben. Die Simulation selbst bleibt unverändert.
2. Nur die Figuren anhalten und danach aufholen: Die Figuren springen danach. Das sieht schlechter aus als ein echter Stillstand.

## Was entschieden ist

- **Lampen:**
  - Die Lampen stehen bei x = 380 und x = 900. Ihr Licht kommt aus y = 60, so wie die Kegel heute gezeichnet sind.
  - Die Lage kommt als gemeinsame Konstante aus `src/render/light.ts`; die Arena nutzt sie auch.
- **Schattenprojektion:**
  - Ein Gelenk p mit Höhe h = FLOOR_Y − p.y landet bei x = lx + (p.x − lx) · (FLOOR_Y − 60) / max(40, p.y − 60).
  - Das Ergebnis wird auf ±260 px um p.x begrenzt.
  - Es liegt bei y = FLOOR_Y + 4 + 0,06 · h: der Schatten fällt etwas zum Zuschauer hin auf die Matte.
  - Deckkraft je Lampe 0,2 · max(0, 1 − |Becken.x − lx| / 760). Strichbreite 13 px (Rumpf 22 px), Kopf als Kreis mit Radius 13.
- **Dunst:** je Lampe zwei weiche, flache Schwaden (radiale Verläufe, Höhe 0,32 der Grundgröße), die in 20 bis 40 s hin und her treiben und ganz in ihrem Kegel bleiben (kein Beschnitt). Deckkraft 0,05 bis 0,09. (Ursprünglich drei runde mit Beschnitt; das kostete in der Messung 1,7 ms je Bild.)
- **Staub:**
  - 22 Körner je Lampe; jedes hat eine feste Bahn aus seinem Index (Hash), treibt langsam abwärts und seitwärts und taucht oben wieder auf.
  - Ein Korn ist nur im Kegel sichtbar. Seine Helligkeit fällt von der Mitte des Kegels zum Rand.
- **Blitzlichter:**
  - Wie viele Blitze es gibt (vor der Besetzung der Halle):

    | Ereignis | Blitze |
    |---|---|
    | Treffer ab Stärke 4 | 1 |
    | Treffer ab Stärke 7 | 2 |
    | Niederschlag | 5 |
    | Lebertreffer | 4 |
    | Bein knickt weg | 4 |
    | K.o. | 12 |

  - Der K.o.-Blitz verteilt sich über 60 Ticks, die anderen über 12 Ticks.
  - Die Anzahl wird mit der Besetzung multipliziert und gerundet; bei einem echten Ereignis gibt es mindestens 1, außer in einer leeren Halle.
  - Platz in der Menge: x 60 bis 1220, y 410 bis 530 (Weltkoordinaten der Zuschauerreihen).
  - Lebensdauer 9 Ticks. Die Halle hellt sich je lebendem Blitz um 0,05 auf, höchstens um 0,18.
- **Bewegungsunschärfe:**
  - Gespeichert werden die letzten 4 Lagen der vier Enden (Hände, Füße) je Kämpfer.
  - Eine Spur entsteht, wenn sich das Ende im letzten Schritt um mindestens 12 px bewegt hat.
  - Sie läuft durch die letzten 3 Lagen, von halber Gliedbreite auf 2 px verjüngt, mit Deckkraft 0,3 in Hautfarbe (Beine in Hosenfarbe, wenn die Hose bis zum Fuß reicht).
  - Ein Sprung von mehr als 160 px in einem Schritt löscht die Spur.
- **Trefferstopp:** wird in `handleEvents` gesetzt, gezählt in Bildschirm-Ticks. Während des Stillstands bleiben Kamera, Figuren und Seile stehen; gezeichnet wird das aktuelle Bild ohne Zwischenbild.
- **Wiederholung:**
  - Aufgezeichnet wird in `captureFigures`, nur bei echten Animationsschritten.
  - Die Wiederholung beginnt, wenn sonst das Ergebnis käme (nach den 150 Bildschirm-Ticks nach Kampfende), und dauert 180 Bildschirm-Ticks.
  - Kamera: Zoom von 1,7 auf 1,95, Mitte beim Kopf des Getroffenen, 40 px tiefer, 3° gekippt.
  - Balken je 70 px. Kein neuer Ton.

## Was dem Bauenden überlassen bleibt

- Genaue Form des Blitz-Sterns, Farben von Dunst und Staub, die Entsättigung der Wiederholung (eine halbdurchsichtige graublaue Fläche reicht).
- Wo genau im Zeichnen die neuen Schichten liegen. Bedingungen: Schatten auf der Matte unter den Kämpfern, Staub vor dem Publikum, aber hinter den Kämpfern, Blitze im Publikum, Spuren hinter der Figur.
