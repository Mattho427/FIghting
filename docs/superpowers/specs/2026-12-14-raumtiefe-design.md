# Etappe 16: Raumtiefe – Design

Vorschlag, den der Nutzer bestätigt hat: „Kämpfer bewegen sich auch nach vorn und hinten im Ring, Seitschritt und Winkel“. Grundentscheidungen aus der Etappenplanung: Canvas 2D bleibt, kein WebGL; Raumtiefe kommt zuletzt, weil sie das Spiel am stärksten ändert (zweite Bewegungsrichtung, Treffer brauchen eine zweite Achse, die KI muss sie nutzen). Der Nutzer hat erlaubt, Spec und Plan ohne erneute Rückfrage umzusetzen.

## Warum

Bisher stehen beide Kämpfer auf einer Linie: Wer nicht blocken oder ducken will, kann nur zurückweichen. Im echten Kampf weicht man seitlich aus und greift aus dem Winkel an, während der Gegner sich erst wieder eindrehen muss. Das macht den Kampf räumlicher und gibt Beinarbeit eine neue Bedeutung.

## Ziele

1. **Tiefe im Ring:** Jeder Kämpfer hat neben der Position links–rechts eine Tiefe: weiter hinten im Ring (auf dem Bild höher und etwas kleiner) oder weiter vorn (tiefer, etwas größer).
2. **Seitschritt:** Mit **Leertaste + W** tritt man nach hinten in den Ring, mit **Leertaste + S** nach vorn. Ein Seitschritt kostet etwas Ausdauer und dauert gut eine Fünftelsekunde.
3. **Linie und Winkel:**
   - Gerade Schläge und Tritte (Jab, Cross, Uppercut, Teep, Knie) treffen nur, wenn der Gegner auf der Linie steht, auf die der Angreifer schaut.
   - Bogenschläge (Haken, Körperhaken, Overhand, Roundhouse, Low Kick, Ellbogen) erwischen auch einen, der zur Seite getreten ist.
   - Wer zur Seite getreten ist, schaut sofort wieder auf den Gegner; der Gegner muss sich erst eindrehen (schneller mit guter Beinarbeit). In dieser Zeit gehen seine geraden Schläge vorbei, und seine Deckung schützt nicht gegen Schläge aus der Flanke.
   - Wer während des Seitschritts getroffen wird, wird gekontert (wie beim Ausholen).
4. **Nach vorn gehen schneidet den Winkel ab:** Wer auf den Gegner zugeht, kommt dabei auch in der Tiefe auf ihn zu.
5. **Die KI nutzt das:** Sie tritt gegen gerade Schläge zur Seite (Stile mit guter Beinarbeit öfter), greift aus dem Winkel an, antwortet auf Seitschritte mit Bogenschlägen und schlägt keine geraden Schläge, die an der Linie vorbeigehen würden.
6. **Bild:** Kämpfer werden in der Tiefe versetzt und leicht skaliert gezeichnet, der hintere zuerst. Schatten, Spuren und Treffer-Effekte gehen mit. Der Ringrichter steht hinten im Ring. Die Kamera folgt der Tiefe. Einblendungen „SEITSCHRITT“ (ein gerader Schlag geht vorbei) und „FLANKE!“ (ein Schlag aus dem Winkel trifft durch die Deckung).

## Nicht-Ziele

- Keine freie 3D-Bewegung und keine Drehung der Figuren in die Tiefe: die Figuren bleiben Seitenansicht.
- Clinch, Boden, Submission und Niederschlag bleiben eindimensional: beide Kämpfer gehen dort auf eine gemeinsame Tiefe.
- Keine neue Taste.
- Gym-, Stadt- und Spindfiguren ändern sich nicht.

## Anti-Ziele

- **Das Spiel darf nicht leichter werden:** `tests/ai.test.ts` bleibt grün, ohne Schwellen zu lockern. Die KI hat dieselben Möglichkeiten wie der Spieler und nutzt sie.
- **Kein Dauer-Ausweichen:** Seitschritte kosten Ausdauer, sind gegen Bogenschläge verwundbar und begrenzt durch die Ringtiefe.
- **Bisherige Steuerung bleibt:** W allein wechselt weiter die Auslage bzw. dreht aus den Seilen, S allein duckt, Leertaste allein blockt und sprawlt.
- **Leistung:** Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main` (1200 Bilder je Lauf, abwechselnd, je mindestens 4 Läufe; Stand, Clinch, Boden).

## Ansätze

1. **Tiefe als zweite Koordinate mit Blickrichtung (gewählt):** `z` und `aim` je Kämpfer in der Simulation; Treffer prüfen Abstand in der Ebene und Abweichung von der Blicklinie. Gibt echten Winkel-Vorteil, bleibt deterministisch und testbar.
2. **Nur Ausweich-Zustand ohne Raum:** Seitschritt wäre ein Ausweichen wie Ducken gegen gerade Schläge, ohne Position. Billig, aber keine Raumtiefe und kein Winkel; widerspricht dem Vorschlag.
3. **Volle 2D-Ebene mit Drehung der Figuren:** Kämpfer drehen sich im Raum. Bräuchte neue Ansichten der Figuren (Dreiviertel-Ansicht), viel Grafikarbeit; mit Canvas-2D-Skeletten in Seitenansicht nicht sinnvoll.

## Was entschieden ist

- **Koordinaten:** `Fighter.z` (Tiefe in px, + = hinten im Ring, − = vorn), `Fighter.aim` (die Tiefe, auf die der Kämpfer schaut). Ringtiefe `RING_DEPTH = 44`: `|z| ≤ 44` immer.
- **Abstand:** Reichweite, Griffweite (Shoot, Clinch) und Nachsetzen nach dem Niederschlag messen `hypot(dx, dz)`. Die Trennung (`MIN_SEPARATION`) und die Seile bleiben auf der x-Achse; die Kämpfer tauschen nie die Seiten.
- **Linie:** `seitlich = |z_Verteidiger − aim_Angreifer|`. Gerade Schläge treffen bis `LINE_STRAIGHT = 14`, Bogenschläge (`MoveDef.arc = true`) bis `LINE_ARC = 44`. Liegt der Gegner daneben, gilt der Schlag als verfehlt (Ereignis `whiff`, Text „SEITSCHRITT“, wenn der Gegner gerade seitlich tritt oder getreten ist, sonst „VORBEI“). Im Clinch gibt es keine Linienprüfung.
- **Deckung:** Block schützt nur, wenn `|z_Angreifer − aim_Verteidiger| ≤ GUARD_LINE = 18`. Sonst trifft der Schlag ungeblockt (Ereignis `hit` mit Text „FLANKE!“).
- **Eindrehen:** Jeder Kämpfer dreht `aim` je Tick um höchstens `turnRate = 1 + footwork/100 · 1,5` px auf `z` des Gegners zu, solange er nicht schlägt, getroffen taumelt (Hitstun, Blockstun, Stolpern) oder selbst seitlich tritt.
- **Seitschritt:** Aktion `sidestep` mit Richtung ±1, Dauer `frames(f, 12)`, Weg `SIDESTEP = 36` px (gleichmäßig je Tick, an der Ringtiefe begrenzt), Ausdauer 3. Am Ende schaut der Kämpfer auf den Gegner (`aim = z_Gegner`). Während des Schritts ist er verwundbar (Treffer zählen als Konter). Auslösen nur, wenn handlungsfähig: Leertaste gehalten und W bzw. S neu gedrückt.
- **Gehen:** Wer auf den Gegner zugeht, bewegt sich zusätzlich mit `0,35 · Gehtempo` je Tick in der Tiefe auf ihn zu; rückwärts gehen ändert die Tiefe nicht.
- **Clinch, Boden, Submission:** Beim Eintritt und in jedem Tick gleiten beide `z` auf eine gemeinsame Tiefe (den Mittelwert beim Eintritt), `aim` folgt. Nach dem Lösen startet man von dort.
- **Runden:** Zu Rundenbeginn `z = aim = 0`.
- **KI:**
  - Gegen erkannte gerade Schläge tritt sie mit Wahrscheinlichkeit `footwork/250` zur Seite statt zu blocken, wenn bis zum Treffer noch mindestens 4 Ticks bleiben; Richtung zur Ringmitte (bei Tiefe 0 zufällig).
  - Nach eigenem Seitschritt greift sie 24 Ticks lang mit erhöhter Wahrscheinlichkeit an (wie nach einem Konterfenster).
  - Erkennt sie einen Seitschritt des Gegners (nach ihrer Reaktionszeit), schlägt sie einen Bogenschlag in Reichweite mit Wahrscheinlichkeit 0,35.
  - Gerade Schläge wählt sie nur, wenn der Gegner auf ihrer Linie steht.
  - Im Mittelfeld tritt sie gelegentlich von sich aus zur Seite (`0,002 · footwork/100` je Tick), um den Gegner zu umkreisen.
- **Bild:** Versatz in der Tiefe `dy = −z · 1,0` px (Welt), Maßstab `1 − z · 0,0022` um den Fußpunkt. Gezeichnet wird von hinten nach vorn. Der Ringrichter steht auf Tiefe `RING_DEPTH + 6`. `RenderFigure.z` wird wie `ax` zwischen den Bildern gemischt. Der Kamera-Mittelpunkt folgt dem mittleren Versatz der Kämpfer. Die Wiederholung zielt auf den versetzten Kopf.
- **Anzeige:** Tastenleiste im Stand zeigt zusätzlich „LEER + W/S Seitschritt“. README-Steuerung: Zeile Taktik ergänzt.

## Was dem Bauenden überlassen bleibt

- Die Pose während des Seitschritts (ein Schrittbild aus der Bewegung genügt).
- Ob und wie stark eine Figur, die aus der Linie geraten ist, leicht eingedreht gezeichnet wird.
- Genaue Abstimmung der KI-Wahrscheinlichkeiten, solange die Balance-Tests ohne gelockerte Schwellen grün bleiben.
