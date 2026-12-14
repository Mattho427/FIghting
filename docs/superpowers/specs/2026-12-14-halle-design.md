# Etappe 21: Halle und Zurufe – Design

## Absicht

Die Halle soll leben, so wie in einem Keller voller Leute, die Geld auf den Kampf gesetzt haben: Leute rufen etwas hinein, pfeifen, wenn keiner etwas tut, und brüllen, wenn es hin und her geht. Vor einem echten Underground-Kampf ruft der Promoter die Namen. Es bleibt ein inoffizieller Kampf: **keine Kommentatoren, kein Fernsehen, keine Sprecherkabine**.

## Ziele

1. **Zurufe als Text:** Aus dem Publikum kommen kurze Rufe, die für etwa 1,5 s über den Köpfen der Zuschauer stehen und verblassen (höchstens drei gleichzeitig).
2. **Pfiffe bei Leerlauf:** Wirft im Stand 5 s lang keiner einen Schlag oder versucht einen Takedown, pfeift die Halle (Ton „Pfiff“) und ruft z. B. „LANGWEILIG!“; solange es so bleibt, alle 4 s wieder.
3. **Brüllen im Schlagabtausch:** Landen in 2 s beide Seiten je mindestens 2 saubere Treffer und zusammen mindestens 5, brüllt die Halle (Ton „Brüllen“, die vordere Reihe springt auf) und ruft z. B. „JAAA!“; danach 5 s Ruhe für dieses Brüllen.
4. **Rufe zu Ereignissen:** Niederschlag, Takedown, Cut, Luft weg, Wanderung in die Seile – jeweils ein passender Ruf. Dazu ab und zu (alle 6–9 s, wenn gekämpft wird) ein allgemeiner Ruf.
5. **Der Promoter:** Vor Karriere- und Underground-Kämpfen steht vor „RUNDE 1“ drei Sekunden lang der Promoter: „LEUTE! HEUTE NACHT HIER UNTEN:“, dann „IN DIESER ECKE … <NAME>!“ und „UND DA DRÜBEN … <NAME>!“; nach jedem Namen brüllt die Halle. Enter oder Leertaste überspringt ihn.

## Nicht-Ziele / Anti-Ziele

- Keine Kommentatoren, kein Fernsehbild, keine Sprachausgabe, keine Aufnahmen; alle Töne werden wie bisher erzeugt.
- Kein Einfluss auf den Kampf: Zurufe ändern nichts an der Simulation.
- Kein Promoter im Schnellkampf (schnell heißt schnell) und nicht im Sparring oder vor einer Gym-Kulisse.
- Keine Zurufe ohne Publikum (Kulisse/Sparring); bei halb leerer Halle seltener (Wahrscheinlichkeit × Füllung).

## Regeln im Einzelnen

- **Leerlauf** zählt nur in der Phase „Abstand“ und nicht in der Pause/im Intro; Aktivität = ein neuer geworfener Schlag oder Takedown-Versuch beider Seiten (aus dem Zettel des Trainers) oder ein Phasenwechsel.
- **Auswahl** der Rufe: aus festen Listen, fest aus Kampf-Seed und Tick berechnet (kein `Math.random`), damit Tests stabil sind.
- **Rufe:**
  - Leerlauf: „LANGWEILIG!“, „MACHT WAS!“, „BUUUH!“, „KÄMPFEN, NICHT TANZEN!“, „ICH WILL MEIN GELD ZURÜCK!“
  - Schlagabtausch: „JAAA!“, „WEITER, WEITER!“, „SCHLACHT!“, „GEBT ALLES!“
  - Niederschlag: „OHHH!“, „DAS SASS!“, „BLEIB UNTEN!“
  - Takedown/Wurf: „AM BODEN!“, „RUNTER MIT IHM!“
  - Cut: „BLUT!“
  - Luft weg / Lebertreffer: „ZUM KÖRPER!“, „DER SASS IM BAUCH!“
  - allgemein: „BEWEG DICH!“, „HÄNDE HOCH!“, „MACH IHN FERTIG!“, „KOMM SCHON!“, „NICHT NACHLASSEN!“
- **Platz:** Rufe stehen über dem Publikum (y ≈ 250–330), x zufällig fest zwischen 100 und 1180; nicht über der Uhr (Mitte ±120 px ausgespart).

## Ansätze

1. **Eigene Klasse „Halle“ im Bildschirm (gewählt):** liest Ereignisse und Zustand je Tick, liefert Rufe und Töne; sauber testbar ohne Browser.
2. Rufe in der Simulation als Ereignisse: die Simulation wäre nicht mehr „nur Kampf“; verworfen.
3. Zufällige Rufe nur nach Zeit: wirkt beliebig, keine Reaktion auf das Geschehen; verworfen.

## Dem Bauenden überlassen

Klang von Pfiff und Brüllen, Schriftgröße und Neigung der Rufe, genaue Zeitpunkte innerhalb der Regeln.
