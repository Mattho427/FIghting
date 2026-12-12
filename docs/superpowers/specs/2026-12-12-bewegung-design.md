# Etappe 9: Flüssige, realistische Bewegungen im Kampf — Design

## Absicht

Die Kämpfer sehen seit Etappe 8 detailliert aus, bewegen sich aber noch wie Puppen: Sie gleiten gleichmäßig von Haltung zu Haltung, die Füße rutschen, beim Seitenwechsel klappt die Figur in einem Bild um, und jeder Treffer sieht gleich aus. Der Kampf soll sich wuchtig und glaubwürdig anfühlen – wie echte Menschen, die Gewicht haben.

## Ziele

1. **Flüssig auf jedem Bildschirm:** Zwischen den 60 Rechenschritten wird weich weitergezeichnet (120/144 Hz ruckeln nicht).
2. **Glieder mit Trägheit:** Gelenke beschleunigen, bremsen und schwingen kurz nach, statt linear in eine Haltung zu gleiten.
3. **Schläge in Phasen:** Ausholen → explosiv zuschlagen (Hüfte/Schulter drehen mit, Gewicht aufs vordere Bein) → Nachschwung → zurück in die Deckung.
4. **Beinarbeit:** Füße stehen fest; Schrittlänge passt zum Tempo; Nachstellschritte statt Gehen; Umdrehen über mehrere Bilder.
5. **Lebendiger Körper:** Atmung, leicht arbeitende Deckung, Gewichtsverlagerung; Müdigkeit lässt die Hände sinken und den Atem schwerer gehen.
6. **Treffer passend zum Schlag:** Gerade → Kopf nach hinten, Haken/Kick hoch → Kopf zur Seite, Körpertreffer → zusammenklappen, Low-Kick → Bein knickt ein; Ausmaß nach Wucht. Niederschlag fällt mit Schwerkraft.
7. **Übergänge:** Clinch, Takedowns und Bodenwechsel laufen über Zwischenhaltungen, Würfe beschreiben einen Bogen; Gliedmaßen drehen nicht durch den Körper.

## Nicht-Ziele

- Keine Änderung an Simulation, Zeiten, Reichweiten, Trefferzonen, KI oder Balance (`src/sim`, `src/ai` bleiben unverändert).
- Keine neuen Schläge, Techniken oder Posen-Typen für das Spiel; keine Bilddateien, keine neuen Abhängigkeiten.
- Die Stadtfigur (`townFigure`) bleibt, wie sie ist.

## Anti-Ziele (wäre ein Fehlschlag, selbst wenn es „funktioniert“)

- **Die Darstellung hinkt dem Spiel hinterher.** Wenn ein Block wirkt, sieht man den Block; wenn ein Schlag trifft, ist die Faust/das Bein in diesem Bild am Ziel. Angriffe sind so früh erkennbar wie heute.
- Das Spiel wird leichter oder schwerer, weil Bewegungen anders lesbar sind.
- Die Figur zittert, schwingt endlos nach oder verdreht Gelenke unnatürlich (Knie nach hinten, Arme durch den Kopf).
- Ein Kampfbild braucht im Mittel mehr als 8 ms (Budget aus Etappe 8).

## Ansätze

1. **Prozedurale Animation über dem bestehenden Posen-System (gewählt).** Die Posen-Bibliothek bleibt die Quelle der Zielhaltungen. Darüber liegen: Federn pro Gelenk (Trägheit, Nachschwingen, Treffer als Impuls), Phasen-Kurven für Schläge, Fuß-IK für feste Füße, Atmung/Müdigkeit als Zusatzschicht, Zwischenbilder durch Interpolation zwischen zwei Rechenschritten. Vorteil: passt zum bestehenden Code, alle Stile und Techniken profitieren sofort, testbar. Nachteil: Feinabstimmung der Federwerte braucht Augenmaß.
2. **Mehr Schlüsselbilder pro Bewegung (handgesetzte Animationen).** Jede Technik bekommt 4–8 Haltungen. Vorteil: volle Kontrolle pro Technik. Nachteil: vielfache Datenmenge (rund 30 Techniken × 7 Stile), Füße rutschen weiter, Treffer bleiben starr. Verworfen.
3. **Physik-Ragdoll.** Vorteil: echte Schwerkraft. Nachteil: schwer steuerbar, hinkt dem Spiel hinterher, nicht deterministisch prüfbar. Verworfen (nur der Fall beim Niederschlag nutzt eine einfache Schwerkraftkurve).

## Wie es gebaut wird (Entscheidungen)

- **Interpolation:** `FixedLoop` liefert beim Zeichnen den Anteil `alpha` (0..1) seit dem letzten Rechenschritt. Kampf- und Übungsbildschirm zeichnen eine Mischung aus dem vorletzten und letzten Figurenzustand (Winkel kürzester Weg, Anker linear). Beim Seiten- oder Phasenwechsel, bei dem gemischt keinen Sinn hat (z. B. Spiegelung kippt), wird nicht gemischt.
- **Federn:** Jedes Gelenk (10 Winkel) und das Becken (x, y) folgen ihrer Zielhaltung über eine gedämpfte Feder (Steifigkeit, Dämpfung je Zustand). Schläge nutzen steife, leicht unterdämpfte Federn (kurzes Nachschwingen), Ruhe und Deckung weichere. Treffer geben den betroffenen Gelenken einen Geschwindigkeitsstoß.
- **Keine Verzögerung bei Treffer/Block:** In den aktiven Bildern eines Schlags liegt der schlagende Arm bzw. das Bein höchstens 6° von der Trefferhaltung entfernt; ein Block ist spätestens 3 Ticks nach Beginn höchstens 10° von der Blockhaltung entfernt. Die Feder wird dafür in diesen Zuständen hart an die Kurve gebunden.
- **Schlagphasen:** Startup = 30 % Ausholen (Gegenbewegung: Arm/Bein kurz zurück, Hüfte lädt, Gewicht nach hinten) + 70 % Beschleunigung (beschleunigende Kurve, endet genau auf der Trefferhaltung), aktiv = Trefferhaltung mit Becken nach vorn (Gewicht aufs vordere Bein), Erholung = erst Nachschwung über die Trefferhaltung hinaus, dann ausrollend zurück in die Deckung. Zeiten kommen unverändert aus der Simulation.
- **Füße:** Zwei-Knochen-IK für die Beine. Im Stand, beim Gehen, Blocken und Ducken haben die Füße feste Bodenpunkte; entfernt sich das Becken zu weit von der Ruheposition eines Fußes, macht der Fuß einen kurzen Schritt im Bogen (vorderer Fuß zuerst beim Vorgehen, hinterer zuerst beim Zurückgehen). Bei Kicks, Knien, Würfen und am Boden ist die IK aus.
- **Umdrehen:** Kippt die Blickrichtung, dreht die Figur über 8 Ticks: waagerechte Stauchung von 1 über ~0,15 nach −1 (Kosinus), Becken bleibt stehen.
- **Atmung und Müdigkeit:** Brustkorb/Schultern heben sich im Atemtakt; der Takt wird mit sinkender Ausdauer schneller und tiefer; unter 40 % Ausdauer sinkt die Deckung stufenlos (Oberarme bis +25°, Kopf leicht nach vorn).
- **Treffer-Reaktion:** Bestimmt aus der Technik des Angreifers in dem Tick, in dem der Treffer gemeldet wird (Höhe und Art des Schlags): hoch + gerade, hoch + Haken/Kick, mitte, tief. Stärke skaliert den Stoß. Leichte Treffer: nur Kopf/Rumpf; schwere: ganzer Körper, ein Schritt zurück.
- **Niederschlag:** Knie geben nach, dann fällt der Körper beschleunigt (Schwerkraft) nach hinten, kleiner Aufprall-Federer; Aufstehen über Knien.
- **Übergänge:** Bei Wechsel zwischen Stand und Boden, zwischen Bodenpositionen und in Submissions wird zur Hälfte des Übergangs eine „eingezogene“ Zwischenhaltung beigemischt (Glieder angewinkelt), damit nichts durch den Körper dreht; Takedowns und Würfe heben/senken das Becken auf einem Bogen.

## Was dem Bauenden überlassen bleibt

Genaue Federwerte, Kurvenformen, Schrittlängen und Ausmaße der Reaktionen – nach Augenmaß im Browser, solange die Tests (Verzögerungsgrenzen, feste Füße, keine NaN, Leistung) grün sind.
