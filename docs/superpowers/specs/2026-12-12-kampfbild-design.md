# Etappe 10: Kampfbild – Design

## Absicht

Der Nutzer will mehr Details in der Grafik, vor allem im Kampf („da geht aber noch einiges an der Grafik, noch mehr Details besonders im Kampf“). Heute nehmen die Kämpfer nur etwa ein Drittel der Bildhöhe ein, die Kamera steht fest. Viele Details aus Etappe 8 (Muskeln, Gesicht, Schweiß, Schwellungen) sieht man deshalb kaum. Zuschauer sind graue Silhouetten, der Ring ist eine rote Matte, Treffer zeigen kleine weiße Spritzer, die Anzeige oben besteht aus einfachen Balken.

Ziel ist ein Kampf, der sich wie ein richtiges Kampfspiel anfühlt: nah dran, wuchtig und lebendig.

Der Nutzer hat diesen Entwurf mit „ja“ bestätigt.

## Ziele

1. **Kamera:** Sie folgt den beiden Kämpfern und zoomt heran, je näher sie sich kommen. Im Clinch und am Boden sind die Figuren etwa doppelt so groß wie heute. Bei harten Treffern und beim K.o. gibt es einen kurzen Ruck und Zoom.
2. **Treffer:**
   - An der Trefferstelle gibt es einen Aufprall-Blitz.
   - Schweiß- und Blutspritzer bleiben als Flecken auf der Matte liegen.
   - Beim K.o. läuft eine kurze Zeitlupe.
3. **Ring:**
   - Echte Seile mit Pfosten und Eckpolstern. Die Seile schwingen nach, wenn jemand hineingedrückt wird oder hineinfällt.
   - Die Matte bekommt ein Logo, Abnutzung und Klebeband-Nähte.
4. **Zuschauer:**
   - Einzelne, unterschiedliche Leute: Hautfarbe, Haare, farbige Kleidung, manche mit Mütze oder Kapuze.
   - Die vorderen Reihen springen bei harten Treffern und Niederschlägen auf.
5. **Anzeige:**
   - Lebensbalken mit Verlauf, Glanz und Rahmen. Der vorhandene Schadens-Nachlauf bleibt.
   - Ausdauerbalken mit Verlauf.
   - Kleine Porträts der Kämpfer: ihr Kopf in Kampffarben, mit Schwellungen und Rötungen aus dem Kampf.

## Nicht-Ziele

- Keine Änderung am Spielablauf. `src/sim` und `src/ai` bleiben unverändert: keine Änderung an Zeiten, Reichweiten, Treffern, KI oder Balance.
- Keine Kamera im Übungsbildschirm (Drills), in der Stadt, im Gym-Menü oder im Fitnessstudio.
- Kein Treffer-Stopp (Einfrieren des Spiels bei Treffern), weil das das Timing für den Spieler ändern würde.
- Kein neues Ring- oder Käfig-Gameplay. Die Seile sind Kulisse.

## Anti-Ziele (Fehlschläge, auch wenn es technisch läuft)

- Ein Kämpfer ist ganz oder teilweise aus dem Bild. Beide müssen immer komplett mit Rand sichtbar sein, Fäuste und Füße bei Schlägen eingeschlossen.
- Die Kamera ruckelt, pumpt oder macht schwindlig. Sie bewegt sich weich und springt nur bei einer neuen Runde.
- Die vorderen Seile verdecken die Kämpfer so stark, dass man Schläge schlechter erkennt.
- Blut wirkt übertrieben. Es kommt nur selten, in kleinen dunklen Tropfen und Flecken.
- Es wird langsamer: ein Kampfbild braucht im Browser im Mittel mehr als **8 ms** Zeichenzeit. Heute sind es etwa 6,4 ms.
- Anzeige, Steuerungshinweise, Einblendungen („RUNDE 1“, „PAUSE“, Ergebnis) zoomen mit. Sie bleiben fest im Bild.

## Rahmen

- Keine Bilddateien, keine neuen Abhängigkeiten, Canvas 2D, 1280×720 Spielpunkte, 60 Ticks/s.
- Gleiche Saat → gleiches Bild für Ring, Zuschauer und Matte (fester Zufall wie in `texture.ts`). Effekte wie Funken dürfen wie bisher zufällig sein.
- Die Zeitlupe betrifft nur die Darstellung nach Kampfende. Der Kampf ist zu diesem Zeitpunkt entschieden, Eingaben zählen nicht mehr.
- Die Kamera gilt im Kampfbildschirm in der Arena und beim Sparring in den Gym-Kulissen.

## Ansätze

- **A – Kamera als Verschiebung und Zoom im Kampfbildschirm, Effekte nur in der Darstellung (gewählt).**
  - Die Welt (Kulisse, Figuren, Effekte) wird unter einer Kamera-Transformation gezeichnet, die Anzeige darüber ohne.
  - Vorteile: Alles Bestehende bleibt, die Details der Figuren werden sichtbar.
  - Kosten: Zwischengespeicherte Kulissen dürfen beim Zoomen nicht ständig neu gebaut werden.
- **B – Figuren dauerhaft größer zeichnen, ohne Kamera.**
  - Verworfen: Bei großem Abstand passt der Kampf nicht mehr ins Bild, und die Übersicht geht verloren.
- **C – Eigener Renderer (WebGL) mit höherer Auflösung.**
  - Verworfen: neue Technik und Abhängigkeiten, die alten Zeichnungen müssten neu gebaut werden.

## Wie (vom Nutzer bestätigt)

### Kamera

- Sichtbar ist das Spannweiten-Intervall beider Kämpfer, also beide Positionen mit Rand für Arme und Beine. Je kleiner es ist, desto stärker der Zoom.
- Zoom: 1 bei großem Abstand, bis etwa 1,9 im Clinch und am Boden. Unter 1 wird nie gezoomt, damit nie etwas außerhalb der Kulisse sichtbar wird.
- Der Bildausschnitt bleibt immer innerhalb der Kulisse (0..1280 × 0..720).
- Der Boden bleibt unten im Bild. Die Köpfe stehender Kämpfer bleiben unter der Anzeige oben.
- Weiche Nachführung von Mitte und Zoom, zum Beispiel über eine Feder oder ein Annäherungsglied. Bei einem Sprung der Kämpfer (neue Runde, Revanche) springt die Kamera mit.
- Harter Treffer: kurzer Zoom-Ruck nach vorn, etwa +0,05, klingt ab.
- K.o.: Zoom auf den Fallenden.
- Das bestehende Bildschirmwackeln bleibt.
- Zwischengespeicherte Kulissen-Ebenen dürfen bei Zoomänderungen nicht jedes Bild neu gebaut werden. Die Auflösung der Ebenen springt nur in groben Stufen oder steht fest auf der höchsten Stufe.

### Treffer

- Aufprall-Blitz an der Trefferstelle, auf der Höhe der Trefferart (Kopf, Körper, Bein). Einige Ticks lang, größer bei starken Treffern, gelb bei Kontern.
- Schweißtropfen und (nur bei sehr starken Treffern oder Kontern) wenige dunkelrote Blutstropfen fallen auf die Matte und bleiben dort als Flecken.
- Die Zahl der Flecken ist begrenzt (ältere verschwinden). Nach jeder Runde werden die Flecken blasser.
- K.o.-Zeitlupe:
  - Nach dem K.o.- oder TKO-Ereignis läuft die Darstellung etwa 1,5 s lang langsamer. Die Simulation wird dafür nur seltener weitergeschaltet. Der Kampf ist entschieden, die Ergebnisanzeige kommt danach wie gewohnt.
  - Gleichzeitig zoomt die Kamera auf den Fallenden.

### Ring

- Pfosten an beiden Enden der Matte, mit Eckpolstern. Dazu drei Seile hinten (hinter den Kämpfern) und drei vorn (vor den Kämpfern, schmal und leicht durchscheinend).
- Seile hängen leicht durch. Ein Kämpfer, der die Seile berührt oder an der Arenagrenze in sie fällt, beult sie aus. Sie schwingen danach gedämpft nach.
- Matte: großes „UNDERGROUND“-Logo in der Mitte, abgewetzte Stellen, Klebeband-Nähte, Ränder. Als Zwischenspeicher-Ebene, denn sie bewegt sich nicht.

### Zuschauer

- Einzelne Leute mit Hautfarbe, Haaren, Kleidung aus einer gedämpften Farbpalette, manche mit Mütze oder Kapuze. Sie werden weiter gebündelt gezeichnet, also je Farbe ein Pfad, damit die Zeichenzeit hält.
- Die vordere Reihe springt bei harten Treffern und Niederschlägen kurz auf und reißt die Arme hoch.
- Was die Kamera nicht zeigt, wird nicht gezeichnet.

### Anzeige

- Lebensbalken mit Verlauf, Glanzkante und Rahmen. Der Schadens-Nachlauf (heller Rest, der nachrutscht) bleibt.
- Ausdauerbalken mit Verlauf.
- Porträt jedes Kämpfers im Rahmen neben dem Namen: der Kopf aus der Figurenzeichnung, mit Haaren und Hautfarbe. Rötungen und Schwellungen erscheinen wie im Kampf.

## Dem Umsetzenden überlassen

Genaue Zahlen für Federn, Ränder, Farben, Fleckenzahl und Seilschwingung, sofern die Grenzen oben gelten. Wie die Kamera technisch auf die Kulissen wirkt. Wie die Zuschauer gebündelt werden.
