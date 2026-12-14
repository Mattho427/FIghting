# Etappe 20: Der Zettel deines Trainers – Design

## Absicht

Im Underground gibt es keine Statistik-Einblendung wie im Fernsehen. Was es gibt, ist dein Trainer an der Ecke mit einem Stift und einem zerknitterten Zettel: Er macht Striche für jeden Treffer und zeigt dir den Zettel in der Pause und nach dem Kampf. So siehst du, was in der Runde passiert ist (wer mehr trifft, wohin, wie oft er dich runterbringt), ohne dass das Spiel zur Zahlenwand wird.

## Ziele

- Die Simulation zählt je Runde und Seite: geworfene Schläge, saubere Treffer (gesamt und nach Kopf/Körper/Bein), Takedown-Versuche und gelungene Takedowns.
- In der Rundenpause liegt der Zettel der eben beendeten Runde unten rechts im Bild.
- Nach dem Kampf zeigt der Zettel alle Runden zusammen, mit einer handgeschriebenen Bemerkung des Trainers: im Schnellkampf/Underground auf dem Ergebnisbild, in der Karriere auf dem Ergebnis des Kampfabends.

## Nicht-Ziele / Anti-Ziele

- Keine Kommentatoren, kein Fernseh-Look, keine Balkendiagramme, keine Prozent-Grafiken.
- Keine Auswirkungen auf Kampf, Punktrichter oder Balance: Zählen ist reines Beobachten (kein Zufall, keine Änderung am Ablauf).
- Keine neue Taste, keine neuen Abhängigkeiten, keine Bilddateien, keine Schriftdateien.

## Zählen (Simulation)

`Tally = { thrown, landed, head, body, leg, tdTry, td }`, in `RoundStats.tally: [Tally, Tally]` (Runde `m.round`, beim Zählen begrenzt auf die letzte Runde).

- **thrown:** jeder begonnene Schlag im Stand, im Clinch und am Boden (auch Finten zählen nicht – nur echte Schläge).
- **landed + Zone:** jeder Treffer, der nicht geblockt ist (`applyHit` mit `blocked = false`), Zone aus `zoneOf` (high → Kopf, mid → Körper, low → Bein).
- **tdTry / td:** jede aufgelöste Takedown- oder Wurfaktion (`resolveTakedown`) zählt als Versuch, die gelungene zusätzlich als Takedown.
- `fightTally(m, side)` summiert alle Runden.

## Der Zettel (Bild)

- Papier ca. 280 × 300 px, gelblich-weiß mit blassen Linien, leicht schräg (−2°), Klebestreifen-Ecke oben. Schrift: Systemschrift mit Handschrift-Anmutung (`"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`), Bleistiftgrau.
- Kopf: „Runde 2“ bzw. „Gesamt“; Spalten „Du“ und „Er“.
- Zeilen: **Schläge** „12 von 34“, **Kopf**, **Körper**, **Bein** als Strichliste (Fünferbündel: vier Striche, der fünfte quer), **Takedowns** „1 von 3“.
- Strichliste bis 20 Striche; darüber schreibt der Trainer die Zahl und kreist sie ein.
- Die Striche wackeln leicht, aber fest (aus der Anzahl und der Zeile berechnet, kein `Math.random`), damit nichts flackert.
- In der Pause schiebt sich der Zettel in den ersten 20 Ticks von rechts ins Bild.
- Nach dem Kampf steht unten eine Bemerkung (erste passende Regel):
  1. Du hast ≥ 10 Schläge geworfen und < 25 % getroffen: „Zu viel ins Leere.“
  2. Er hat ≥ 6 Beintreffer und mehr als du: „Die Lowkicks! Bein hoch, checken.“
  3. Er hat ≥ 2 Takedowns: „Er bringt dich zu leicht runter.“
  4. Du hast ≥ 8 Kopftreffer und Körper + Bein < ein Viertel davon: „Nur Kopf – geh auch zum Körper.“
  5. Du hast mehr getroffen als er: „Mehr getroffen als er. Gut.“
  6. Er hat mehr getroffen: „Er war fleißiger.“
  7. sonst: „Ausgeglichen.“

## Platz auf den Bildschirmen

- **Pause:** unten rechts (x ≈ 960–1240, y ≈ 400–680), unter der Ecken-Zeile.
- **Ergebnisbild (Schnellkampf/Underground):** rechts (x ≈ 970–1250), die Texte bleiben mittig.
- **Kampfabend-Ergebnis (Karriere):** Die Zeilen im Ergebnisfeld rücken nach links, der Zettel liegt rechts im Feld. `FightOutcome.tally` trägt die Summen beider Seiten aus dem Kampf; ein abgebrochener Kampf hat keinen Zettel.

## Ansätze

1. **Zählen in der Simulation (gewählt):** genau, deterministisch, testbar, für Pause und Ende dieselben Daten.
2. Zählen im Bildschirm aus den Ereignissen: Ereignisse sagen nicht zuverlässig, ob ein Schlag begonnen wurde und welche Zone; verworfen.
3. Nur Endstand ohne Runden: in der Pause gäbe es nichts zu zeigen; verworfen.

## Dem Bauenden überlassen

Genaue Farben, Abstände, Wackeln der Striche, Platz der Klebestreifen-Ecke.
