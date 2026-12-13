# Etappe 12: Ringregeln – Design

## Absicht

Der Nutzer will den Kampf „technisch und graphisch noch realistischer“. Er hat mit „mach alles“ die Vorschlagsliste angenommen und die Etappen bestätigt (11 Kampftiefe, 12 Ringregeln, 13 Clinch und Boden, 14 Figuren, 15 Licht und Inszenierung, 16 Raumtiefe). Er hat außerdem erlaubt, jede Etappe ohne erneute Rückfrage zu planen und zu bauen. Gefragt wird nur am Ende, ob sie in main kommt.

So ist es heute:
- Ein Punktsieg ist eine einzige Summe aus Trefferpunkten.
- Die Rundenpause zeigt nur „Punkte a : b“.
- Schwellungen bleiben ohne Folgen außer der Benommenheit.
- Den Ringrichter gibt es nur als Text („RINGRICHTER: TRENNEN!“).

Ziel: Ein Kampf läuft ab wie bei einer echten Veranstaltung. Drei Punktrichter werten jede Runde nach dem 10-Punkte-System. Die Ecke sagt in der Pause etwas Brauchbares und versorgt Cuts. Ein Ringarzt kann einen Kampf wegen eines Cuts beenden. Der Ringrichter steht als Figur im Ring: Er zählt an, trennt, bricht ab und hebt die Hand des Siegers.

## Ziele

1. **Drei Punktrichter (10-Punkte-System).**
   - **Kategorien:** Die Simulation zählt die Punkte jeder Runde getrennt nach Schlägen (Treffer), Ringen (Takedowns, Positionen, Sweeps, Sprawls) und Niederschlägen. `m.score` bleibt die Summe; Sparring und Karriere lesen es weiter.
   - **Gewichtung:** Am Rundenende wertet jeder Richter die Runde mit eigener Gewichtung und einer kleinen Unschärfe (±10 % je Kämpfer, über `m.rng`):

     | Richter | Schläge | Ringen |
     |---|---|---|
     | Okafor | × 1,2 | × 0,8 |
     | Weber | × 1 | × 1 |
     | Lindqvist | × 0,8 | × 1,2 |

     Niederschläge zählen bei allen voll.
   - **Rundenwertung:**
     - Wer mehr hat, bekommt 10 und der andere 9.
     - **10:8,** wenn der Verlierer mindestens einmal mehr am Boden war und der Sieger mindestens doppelt so viel hat, oder wenn der Verlierer zwei Niederschläge mehr hat.
     - **10:10,** wenn der Unterschied unter 1 Punkt liegt.
   - **Urteil:** Jeder Richter zählt seine Runden zusammen. Die Mehrheit der Richter entscheidet:
     - einstimmig: 3:0
     - geteilt: 2:1
     - Mehrheit: 2 für einen und ein Unentschieden
     - sonst: unentschieden

     Das Ergebnis trägt die drei Zettel (`cards`).
   - **Anzeige:** Der Ergebnis-Bildschirm zeigt die Art des Urteils („EINSTIMMIG“, „GETEILT“, „MEHRHEIT“) und die drei Zettel mit Namen, z. B. „Okafor 29:28 · Weber 28:29 · Lindqvist 29:28“.
   - **Während des Kampfs** werden keine Zettel gezeigt, wie bei echten Veranstaltungen.
2. **Ecke in der Rundenpause.** Die Pause dauert 4 statt 3 Sekunden.
   - **Cutman und Eis:** Der Cut wird um 20 kleiner, die Schwellung um 10.
   - **Trainer:** Der Trainer gibt eine Zeile Rat. Sie hängt vom Zustand beider Kämpfer und von der Runde ab. Die erste passende Regel gilt:
     1. eigener Cut ≥ 40: Deckung hoch
     2. eigenes Bein ≥ 50: raus aus seiner Trittdistanz
     3. sein Körper ≥ 40: zur Leber
     4. sein Bein ≥ 40: an den Lowkicks bleiben
     5. sein häufigster Treffer gegen dich (mindestens 4 in der Runde): rechne mit dem `<Name>`
     6. vor der letzten Runde je nach Zwischenstand (Zettel von Weber): „Du brauchst die Runde!“ oder „Kein Risiko mehr!“
     7. Runde laut Weber verloren: mehr Druck
     8. sonst: bleib beim Plan
   - **Rundenpause im Bild:** „RUNDE n VORBEI“, darunter „ECKE: <Rat>“. Statt der alten Punktezeile steht dort, ob der Ringarzt nachsieht.
3. **Cuts und Ringarzt.**
   - **Entstehen:** Ein sauberer Kopftreffer kann bei einer Schwellung ≥ 30 einen Cut öffnen. Voraussetzung ist Schaden ≥ 9 oder ein Ellbogen. Die Wahrscheinlichkeit ist (Schwellung − 20)/200, bei Ellbogen doppelt so hoch. Der Cut beginnt bei 20 („CUT!“).
   - **Wachsen:** Jeder weitere saubere Kopftreffer vergrößert ihn um Schaden × 0,8, höchstens bis 100.
   - **Bild:** Blut läuft von der Augenbraue über das Gesicht, je stärker, je größer der Cut. Bei Treffern spritzt mehr Blut. Das Porträt zeigt eine rote Linie über dem Auge.
   - **Arzt im Kampf:** Erreicht ein Cut 100, unterbricht der Ringrichter, und der Ringarzt bricht ab: T.K.O., „Ringarzt bricht ab (Cut)“.
   - **Arzt in der Pause:** Ist der Cut nach dem Cutman noch ≥ 70, schaut der Ringarzt nach („RINGARZT!“). Er bricht mit der Wahrscheinlichkeit (Cut − 60)/40 ab.
   - **Sparring:** keine Cuts (Schadensfaktor unter 1).
4. **Ringrichter als Figur.** Er wird nur gezeichnet, die Simulation kennt ihn nicht. Kleidung: weißes Hemd, schwarze Hose, Fliege. Er steht leicht hinter den Kämpfern, etwas kleiner und weiter oben (Vorgriff auf Raumtiefe), und geht mit einer Gehbewegung zu seinem Platz. Seine Aufgaben:
   - **Normal:** in der Mitte zwischen beiden, Hände locker
   - **Trennen** (Clinch-Pause, Aufstehen vom Boden): tritt dazwischen und breitet die Arme aus
   - **Anzählen:** steht beim Niedergeschlagenen und zählt mit dem Arm 1 bis 8 über die Dauer des Niederschlags. Die Zahl erscheint groß über ihm. Steht der Kämpfer wieder, wischt er ihm die Handschuhe ab: „BOX!“
   - **Boden:** steht nah dabei, vorgebeugt
   - **Abbruch** (K.o., T.K.o., Aufgabe, Arzt): winkt mit gekreuzten Armen ab
   - **Urteil:** stellt sich zwischen beide und hebt danach die Hand des Siegers. Bei Unentschieden hebt er beide.
   - **Pause:** geht an den Rand
   - **Wo kein Ring ist** (Gym-Kulissen, Sparring, Untergrund-Hinterhof mit eigener Szene): kein Ringrichter
5. **KI:** Liegt die KI vor der letzten Runde nach Webers Zettel hinten, kämpft sie diese Runde angriffslustiger (Angriffs-Wahrscheinlichkeit × 1,3). Der Spieler bekommt dieselbe Information als Rat der Ecke.

## Nicht-Ziele

- keine offene Wertung während des Kampfs
- keine Auswahl in der Ecke (keine neuen Tasten)
- keine Raumtiefe (Etappe 16)
- kein Gesichtsumbau (Etappe 14)
- Karriere-Punkte und Sparring-Wertung bleiben, wie sie sind

## Anti-Ziele

- **Kein leichteres Spiel:** Die Balance-Tests der KI bleiben grün, ohne gelockerte Schwellen.
- **Keine unerklärten Abbrüche:** Jeder Arzt- oder Richterabbruch hat eine Einblendung und eine Begründung im Ergebnis.
- **Keine Ruckler:** Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als main, gemessen zur selben Zeit auf derselben Maschine.

## Rahmen

- Wie bisher: TypeScript, Canvas 2D, keine neuen Abhängigkeiten, keine Bilddateien. Die Simulation bleibt bestimmt: Zufall nur über `m.rng`.
- Der Ringrichter ist reine Darstellung in `src/render/referee.ts`. Seine Position und Geste berechnet eine reine Funktion aus dem Match-Zustand, damit sie testbar ist.

## Vorgehen

1. **Ringrichter in der Simulation** (mit Position, Kollision, Tick-Logik): abgelehnt. Er beeinflusst nichts am Kampf, und die Simulation müsste mehr rechnen und mehr testen.
2. **Ringrichter nur in der Darstellung, aus dem Match-Zustand abgeleitet** (gewählt): Er hat dieselbe Wirkung fürs Auge, ist billig und testbar.
3. **Punktrichter als reine Nachrechnung am Kampfende:** abgelehnt. Die Ecke und die KI brauchen den Zwischenstand nach jeder Runde. Deshalb wird jede Runde am Rundenende gewertet und gespeichert.

## Dem Bauenden überlassen

- die Namen der Richter (oben ein Vorschlag)
- die genauen Ratsätze
- die Posen des Ringrichters
- die Blut-Darstellung im Rahmen von Etappe 10 (Tropfen, Flecken)
