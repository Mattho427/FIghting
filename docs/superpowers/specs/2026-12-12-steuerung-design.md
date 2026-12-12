# Etappe 6: Einfachere Kampfsteuerung – Design

## Absicht

Der Nutzer will die Steuerung "besser und simpler". Heute gibt es im Kampf viele Pfeil-Kombos:
- ↓+I heißt je nach Lage Takedown, Guard ziehen oder Befreien.
- ↑+I heißt aufstehen.
- Am Boden muss man Leertaste und Richtung drücken und dabei raten.
- Der Sprawl hat ein enges Zeitfenster.
- Den Clinch löst man nur, indem man vom Gegner weg hält, und das steht nirgends.
- Die Hinweiszeile zeigt 6–8 Einträge auf einmal.

Ziel: jede Taste hat in jeder Lage **einen** festen Job. Das Spiel sucht die passende Technik aus, und eine kleine Hinweisleiste zeigt nur, was gerade geht.

Der Nutzer hat den vorgeschlagenen Entwurf mit "ja" angenommen. Damit ist auch entschieden, dass das Richtungsraten am Boden wegfällt.

## Ziele

**Feste Tastenjobs in allen Lagen:**

| Taste | Job |
|---|---|
| J / K / L | leicht / schwer / Kick. Am Boden ist L die Submission. |
| I | greifen; das Spiel wählt die Technik |
| Leertaste | Abwehr, überall |
| ↑ | raus: im Clinch lösen (halten), am Boden aufstehen (tippen) |

**Takedown:**
- Im Stand: I, während man auf den Gegner zuläuft (→ bzw. ← zum Gegner gehalten), startet den Shoot.
- I ohne Laufen startet den Clinch-Griff.
- ↓+I bleibt als stiller Zweitweg für den Shoot.

**Clinch:**
- I = Takedown oder Wurf.
- ↓+I = Guard ziehen; das bleibt die einzige Kombo und gilt nur für BJJ.
- ↑ halten löst den Clinch genauso wie "weg halten". Beides zählt.

**Boden:**
- I = beste Aktion. Oben ist das der Pass. Unten ist es der Sweep, wenn möglich, sonst Befreien. ↓+I für Befreien bleibt als stiller Zweitweg.
- ↑ tippen = aufstehen (↑+I geht weiter).
- L = Submission (↓+L Alternative bleibt als Bonus).
- J/K = Schläge.
- Leertaste halten = gegen Schläge decken.

**Abwehr am Boden:**
- Nur noch Timing, keine Richtung.
- Der Zeitbalken der gegnerischen Aktion bekommt eine markierte **Abwehrzone**: die zweite Hälfte des Fensters.
- Leertaste in der Zone = abgewehrt.
- Leertaste davor = "ZU FRÜH". Dann ist keine Abwehr mehr möglich.
- Leertaste ohne gegnerische Aktion und ohne gegnerischen Schlag sperrt kurz wie heute (Anti-Hämmern).

**Sprawl:** Das Fenster wird großzügiger, von heute 14–22 auf 18–28 Ticks (je nach Takedown-Abwehr).

**Submission:**
- Jede Angriffstaste zählt wie heute.
- Der pulsierende Ring zeigt den Takt.
- Nach jedem Druck kommt eine kurze Rückmeldung: GUT, ZU SCHNELL oder ZU LANGSAM.

**Hinweisleiste unten im Kampf:**
- Höchstens 4 Einträge, als Tasten-Kästchen mit Wort.
- Sie wechselt mit der Lage. Die Pfeilrichtung für den Takedown folgt der Blickrichtung.
- Am Boden zeigt sie den Namen der Aktion, die I gerade auslöst (PASS / SWEEP / BEFREIEN), und die Submission, die L gerade ansetzt, falls gelernt.

**Gegner-KI:** Sie folgt denselben Regeln:
- Shoot mit "zum Gegner + I".
- Abwehr am Boden mit Leertaste in der Zone. Die Trefferquote ist dieselbe wie heute, bei einem Fehlversuch drückt sie zu früh oder gar nicht.

**Texte werden angepasst:**
- Steuerungs-Kasten auf der Stil-Auswahl
- Übungsbeschreibungen (Shoot-Timing, Sprawl, Osaekomi, Positionen, Submission-Kette)
- Spind-Bezeichnungen (Shoot / Guard ziehen)
- README-Tabelle

## Nicht-Ziele

- Keine frei belegbaren Tasten, kein WASD und kein Gamepad.
- Die Stadtsteuerung bleibt, wie sie ist.
- Schlag-Varianten mit ↓ (↓K, ↓L) bleiben unverändert. Pratzen-Übungen fragen sie weiter ab. Sie fliegen nur aus der Kampf-Hinweisleiste.
- Keine Balance-Neuausrichtung über die genannten Fenster hinaus.

## Anti-Ziele

- Das Spiel darf nicht leicht werden. Der Nutzer wollte früher ausdrücklich, dass es "nicht einfach" ist. Abwehr am Boden bleibt deshalb ein Timing-Test und kein "irgendwann drücken".
- Kein Hinweistext, der länger als eine Zeile ist.

## Ansätze

1. **Feste Tastenjobs + Kontext (gewählt):** Eine Taste pro Absicht, das Spiel wählt die Technik, und die Hinweisleiste macht die Wahl sichtbar. Das ist am einfachsten zu lernen, und alte Kombos bleiben als Zweitweg.
2. **Nur bessere Hinweise:** Mechanik bleibt, Hinweise werden klarer. Das ist billig, löst aber das Merken nicht.
3. **Neue Tastenbelegung (z. B. eigene Tasten für Takedown/Aufstehen):** Weniger Kombos, aber mehr Tasten, und das widerspricht "simpler".

## Festgelegtes zum Wie

- **Abwehrzone:** beginnt bei `ceil(window * 0.5)` der laufenden Aktion. `PendingAction.defense` wird zu `'ok' | 'early' | null`. Die Richtung `dirKey` bleibt nur fürs Bild (Animation) und wird zufällig gewählt.
- **Sprawl-Fenster:** `18 + tdDefense/100 * 10`.
- **Clinch lösen mit ↑:** `held.up` zählt wie "weg", mit gleicher Haltedauer.
- **Aufstehen am Boden:** `pressed.up` reicht; ↑+I geht weiter.
- **Hinweisleiste:** `controlHints(m, player)` liefert eine Liste `{ keys: string[]; label: string }[]` mit höchstens 4 Einträgen. Der Kampfbildschirm zeichnet sie als Kästchen.

## Dem Bauenden überlassen

- Aussehen der Tasten-Kästchen und Farben der Abwehrzone.
- Genaue Formulierung der Hinweise im Rahmen der Regeln oben.
