# Etappe 18: Verletzungen – Design

## Absicht

Ein Kampf im Underground hinterlässt Spuren. Es gibt keinen Verband und keine Sperre. Hinten im Hinterzimmer sitzt „der Doc“, ein abgehalfterter Arzt. Er schaut dich an, flickt dich zusammen und sagt dir, was er davon hält. Ob du auf ihn hörst, ist deine Sache. Wer verletzt kämpft, geht mit der alten Verletzung in den Ring, und sie wird schlimmer.

Ziele:
- Verletzungen entstehen aus dem, was im Kampf wirklich passiert ist: Cut, Körpertreffer, Lowkicks, K.o., Hebel.
- Sie heilen über die Tage. Hartes Training verzögert das.
- Im nächsten Kampf wirken sie: Der Kämpfer startet mit Restschaden.
- Der Doc rät, verbietet aber nichts. Zusagen sind immer möglich.
- Vor einem Kampf kann der Doc eine Spritze geben. Das hilft am Samstag, die Verletzung wird danach aber schlimmer.

Nicht-Ziele: offizielle Sperren, Geld/Arztkosten, Verletzungen der Gegner, Verletzungen aus dem Training selbst.

Anti-Ziel: Das Spiel darf nicht leichter werden (die KI-Schwellen in tests/ai.test.ts bleiben).

## Ansätze

1. **Verletzungen als Karriere-Daten, Wirkung über Startwerte des Kämpfers** (gewählt): `CareerState.injuries`, im Kampf startet der Kämpfer mit `leg`/`body`/`cut` > 0 und zwei kleinen Stil-Werten (`concussion`, `armHurt`). Das nutzt die Schadensmodelle aus Etappe 11/12, die Simulation bleibt deterministisch.
2. Eigene Verletzungslogik in der Simulation (z. B. Rippenbruch-Ereignis im Kampf): mehr Aufwand, kaum sichtbarer Gewinn.
3. Nur Energieabzug am nächsten Morgen: zu flach, keine Entscheidung.

## Regeln

### Arten (aus dem Endzustand deines Kämpfers, Seite 0)

| Art | Name | entsteht | Schwere s | Tage bei s = 1 | Wirkung im Kampf (Rest r) |
|---|---|---|---|---|---|
| cut | Cut über dem Auge | cut ≥ 20 | cut/100 | 14 | Start-Cut 60·r |
| ribs | Rippen | body ≥ 40 | (body−30)/70 | 21 | Start-Körperschaden 70·r |
| leg | Bein | leg ≥ 40 | (leg−30)/70 | 14 | Start-Beinschaden 70·r |
| head | Gehirnerschütterung | Niederlage durch KO/TKO: 0,6 + 0,15·(Niederschläge−1); sonst ≥ 2 Niederschläge: 0,3 | | 28 | Benommenheit ×(1 + 0,6·r) |
| arm | Ellbogen / Schulter | Niederlage durch Armbar oder Kimura: 0,6 | | 21 | Schlagkraft ×(1 − 0,15·r) |

Alle Schweren werden auf 0..1 begrenzt. Würger (Triangle, Rear Naked Choke) verletzen nicht.

### Heilen

- Eine Verletzung hat `sev`, `since` (Tag) und `heal` (Tag). `heal = since + max(2, ceil(Tage · sev))`.
- Rest am Tag d: `r = sev · max(0, (heal − d) / (heal − since))`. Bei `d ≥ heal` ist sie verheilt und verschwindet beim Schlafen. Die Morgenmeldung sagt dann „Der Cut über dem Auge ist verheilt.“
- Wieder verletzt (gleiche Art, noch nicht verheilt): `sev = min(1, max(r0, s) + 0,5·min(r0, s))`, `since` = heute, `heal` neu.
- Sparring und Trainingskampf mit einer Verletzung: jede offene Verletzung heilt einen Tag später (`heal + 1`).

### Der Doc

- Nach jedem Karriere-Kampf mit neuer oder schlimmerer Verletzung folgt auf das Ergebnis das Hinterzimmer: Der Doc schaut dich an, nennt jede Verletzung mit „noch X Tage“ und gibt seinen Rat. Rat = die längste Restzeit: „Mein Rat: X Tage kein Kampf und kein Sparring.“ Bei Gehirnerschütterung: „Mit dem Kopf spielt man nicht.“ Darunter steht: „Kämpfen kannst du trotzdem – es ist dein Körper.“
- In der Rangliste steht der Doc als Eintrag „Doc im Hinterzimmer“, solange du verletzt bist.
- **Spritze:** Ist ein Kampf gebucht (Montag–Samstag vor dem Kampf) und hast du Rippen, Bein oder Arm, kann der Doc eine Spritze geben (einmal je Kampf, `booked.numbed`). Im Kampf wirken diese drei dann nur zu 30 %. Nach dem Kampf wird jede betäubte Verletzung schlimmer: wie eine neue Verletzung mit s = 0,25. Cut und Kopf hilft keine Spritze.

### Anzeigen

- Morgenmeldung: Zeile „Verletzt: Rippen (noch 5 Tage) · Cut (noch 2 Tage)“.
- Rangliste: Rechts über den Angeboten steht in Orange „Doc: noch X Tage Pause“, solange du verletzt bist.
- Gegenüberstellung: „angeschlagen: Rippen, Bein“ unter deiner Ausdauer (und „mit Spritze“).

### Speichern

`injuries` fehlt in alten Spielständen → leer. Unbekannte Arten und Einträge mit kaputten Zahlen fallen weg. `numbed` bleibt nur als `true` erhalten.

## Dem Bauenden überlassen

Aussehen des Docs (eigene Figur im Hinterzimmer der Wiege-Szene), genaue Texte, Layout.
