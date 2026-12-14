# Etappe 24: Körperphysik

## Warum

Der Nutzer möchte Grafik und Physik realistischer („mach alles“). Diese Etappe deckt die Physik ab: wie Körper fallen, treffen, Gewicht tragen und nachschwingen. Die Grafik (Licht, Haut, Treffer-Details) folgt in Etappe 25.

## Was man sieht

1. **Ragdoll beim Niederschlag und K.o.:** Wer fällt, fällt als Gliederpuppe mit Schwerkraft, Boden und Reibung. Wie er fällt, hängt vom letzten Treffer ab:
   - Gerade: Der Kopf fliegt nach hinten, er kippt rückwärts.
   - Haken: Er dreht weg, die Arme schlagen mit.
   - Körpertreffer: Er klappt nach vorn zusammen.
   - Lowkick: Die Beine werden weggezogen.
   Kopf und Arme schlagen schlaff auf und kommen zur Ruhe. Beim Niederschlag steht er danach auf wie bisher (Aufsetzen, Hochkommen). Beim K.o. bleibt er liegen.
2. **Faust trifft wirklich:**
   - Im Treffermoment eines Schlags landet die Faust genau am Kopf (hohe Schläge), an den Rippen (mittlere) oder am Oberschenkel (tiefe) des Gegners. Ist der Gegner außer Reichweite, streckt sich der Arm ganz in seine Richtung.
   - Kicks treffen genauso mit dem Fuß bzw. Schienbein.
   - Ellbogen und Knie bleiben, wie sie sind.
   - Im Clinch liegen die Hände am Nacken des Gegners (wer innen ist) bzw. an Schulter und Arm (außen).
3. **Gewicht:**
   - Schwere Schläge schieben das Becken weiter nach vorn als leichte (nach Schaden des Schlags).
   - Harte Treffer schieben den Getroffenen sichtbar zurück, geblockte etwas weniger. Er federt in seine Position zurück (höchstens 16 px, nur im Stand).
4. **Nachschwingen:** Pferdeschwanz und Gürtelenden hängen an echten gedämpften Pendeln. Laufen, Schläge und Treffer bringen sie zum Schwingen, danach beruhigen sie sich.

## Grenzen

- Nur Darstellung: Die Simulation (Treffer, Reichweiten, Ergebnisse) bleibt unverändert und deterministisch, `tests/ai.test.ts` unverändert.
- Keine Zufallszahlen in der Darstellungsphysik (die K.o.-Wiederholung bleibt gleich).
- Kein Glied dreht sich schneller als 30° je Tick, außer im Tick eines Treffers (bestehender Test „keine wilden drehungen“).
- Leistung: höchstens 1 ms mehr je Bild als main.
- Keine neuen Abhängigkeiten, keine Bilddateien.

## Ansatz

Verlet-Gliederpuppe (Punkte mit Abstandsbedingungen) nur für den Sturz. Ihre Punkte werden in Winkel der bestehenden Haltung umgerechnet, damit das Zeichnen, die Wiederholung und die Zwischenbilder unverändert funktionieren. Zwei-Knochen-IK für Treffer und Clinch-Hände als Nachbearbeitung der gezeigten Haltungen, wenn beide Kämpfer bekannt sind. Rückstoß als gedämpfte Feder auf dem gezeigten Anker. Pendel für das Nachschwingen.

Verworfen:
- Ganze Figur dauerhaft als Ragdoll: zu unruhig, kollidiert mit den Federn und der Beinarbeit.
- Physik in der Simulation: würde Balance und Determinismus berühren.

## Dem Bauenden überlassen

Konstanten (Schwerkraft, Dämpfung, Stoßstärken), Gewicht der IK über die Schlagphasen.
