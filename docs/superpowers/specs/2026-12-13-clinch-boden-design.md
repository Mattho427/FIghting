# Etappe 13: Clinch und Boden – Design

## Absicht

Der Nutzer will den Kampf „technisch und graphisch noch realistischer“. Er hat die Etappen 11–16 angenommen und erlaubt, jede Etappe ohne erneute Rückfrage zu planen und zu bauen. Gefragt wird nur am Ende, ob sie in main kommt. Angekündigt war für Etappe 13: „Griffkampf um die Innenposition im Clinch, Gewicht verlagern und Positionen am Boden langsam erarbeiten.“

So ist es heute:
- **Clinch:** Man steht still aneinander. Es gibt Schläge (J K L), Takedown (I), Abwehr (Leertaste) und Lösen (W halten). Wer den Clinch beherrscht, entscheidet nur der Wert `clinch` des Stils.
- **Boden:** Jede Position wechselt mit einer einzigen Aktion (I), die der Gegner mit gutem Timing (Leertaste) abwehren kann. Ohne Abwehr gelingt sie zu 88 %. Zwischen den Aktionen passiert nichts.

Ziel: Im Clinch und am Boden wird um Kontrolle gearbeitet. Im Clinch kämpft man mit den Händen um die Innenposition, und wer sie hat, trifft härter, wirft leichter und schiebt den Gegner in die Seile. Am Boden verlagert man Gewicht: Oben baut man Druck auf, unten schafft man sich Raum. Eine Position wird erst erarbeitet und dann genommen.

## Ziele

1. **Clinch: Griffkampf um die Innenposition.**
   - **Zustand:** `ClinchState.control` von −100 bis 100. Plus heißt, Seite 0 hat die Innenposition, Minus heißt Seite 1.
   - **Eingabe „Pummeln“:** Richtung Gegner tippen (D oder A, je nach Blickrichtung). Das schiebt `control` um `14 × (0,6 + clinch/125) × Ausdauerfaktor` zu sich. Danach hat der Kämpfer 12 Ticks Pause, bis er wieder pummeln kann. Jedes Pummeln kostet 2 Ausdauer. Es geht nur, wenn der Kämpfer frei ist (keine laufende Aktion).
   - **Start:** Wer den Clinch eröffnet (Griff zum Clinch), beginnt mit 20 für sich. Sonst beginnt `control` bei 0.
   - **Ruhe:** Ohne Pummeln geht `control` je Tick um 0,4 % zur Mitte zurück.
   - **Innenposition:** Ab |control| ≥ 50 hat der Führende sie. Wer sie neu erreicht (von unter 50 auf 50 oder mehr), bekommt 1 Punkt fürs Ringen (Punktrichter). Ereignis `inside` mit Text „INNENPOSITION“.
   - **Folgen.** Mit `c` = eigene Kontrolle von −1 bis 1:
     - Clinch-Schläge wirken × (1 + 0,35·c).
     - Clinch-Takedown: Erfolgschance ohne Abwehr + 0,12·c, mit Abwehr + 0,05·c (danach in den bisherigen Grenzen).
     - Lösen: Die Haltezeit zum Lösen wächst um bis zu 50 %, wenn man kontrolliert wird (× (1 + 0,5·max(0, −c))), und sinkt um bis zu 30 %, wenn man selbst kontrolliert (× (1 − 0,3·max(0, c))).
     - In die Seile: Ab |control| ≥ 50 wandert der Clinch je Tick 0,5 px in Richtung des Kontrollierten (seine Rücken-Seite), bis die Arena zu Ende ist. Dort gelten die Seil-Regeln aus Etappe 11 (langsamere Erholung, mehr Schaden).
   - **Ringrichter:** Pummeln zählt nicht als Arbeit. Ein Clinch nur mit Griffkampf wird wie bisher nach `CLINCH_IDLE_BREAK` getrennt.

2. **Boden: Gewicht verlagern.**
   - **Zustand:** `GroundState.weight` von −100 bis 100. Plus heißt, der Obere hat Druck (Gewicht drauf). Minus heißt, der Untere hat Raum (Arme als Rahmen, Hüfte raus).
   - **Eingabe:** A oder D halten (eine Seite reicht). Oben baut das Druck auf: je Tick + 0,9 × (0,5 + groundOffense/100). Unten schafft es Raum: je Tick − 0,9 × (0,5 + groundDefense/100). Halten beide, verrechnet es sich. Halten kostet 0,02 Ausdauer je Tick (abgestimmt: mit 0,05 gingen KI-Grappler mit kaum 12 Ausdauer in ihre Submissions und beendeten fast keine mehr). Während einer eigenen laufenden Aktion zählt es nicht.
   - **Grundlage je Position:** Ohne Eingabe läuft `weight` je Tick um 0,3 auf den Grundwert der Position zu:

     | Position | Grundwert |
     |---|---|
     | Geschlossene Guard | −30 (unten hat die Haltung) |
     | Half Guard | −10 |
     | Side Control | +20 |
     | Mount | +30 |
     | Back Control | +30 |

   - **Neu erarbeiten:** Nach jedem Positionswechsel (Pass, Sweep, Befreien) springt `weight` auf den Grundwert der neuen Position. Beim Betreten des Bodens auch.
   - **Folgen.** Mit `adv` = eigener Vorteil von −1 bis 1 (oben `weight/100`, unten `−weight/100`):
     - Erfolgschance einer Aktion ohne Abwehr: `0,66 + (Angriff − Abwehr)/300 − Müdigkeit + 0,3·adv`, Grenzen 0,3 bis 0,98. Heute ist es 0,88 ohne den Vorteil; ohne Arbeit gelingt jetzt also weniger.
     - Mit Abwehr: `0,05 + (Angriff − Abwehr)/250 − Müdigkeit + 0,1·adv`, Grenzen 0,02 bis 0,35.
     - Wer Vorteil hat, ist schneller: Das Zeitfenster der Aktion schrumpft auf × (1 − 0,25·max(0, adv)), mindestens 12 Ticks. Dem Gegner bleibt weniger Zeit zum Abwehren.
     - Bodenschläge wirken × (1 + 0,3·adv).
   - **Ringrichter:** Gewicht verlagern zählt nicht als Arbeit. Wer nur liegt und drückt, wird wie bisher nach `GROUND_IDLE_STANDUP` hochgeholt.

3. **KI.**
   - **Clinch:** Sie pummelt, freie KI je Tick mit Wahrscheinlichkeit 0,015 + clinch/100 × 0,03, doppelt so oft, wenn sie kontrolliert wird. Hat sie die Innenposition, greift sie häufiger zu Knie und Takedown (× 1,5).
   - **Boden:** Sie hält meistens Gewicht oder Hüfte: Alle 40 Ticks entscheidet sie neu, ob sie arbeitet (Wahrscheinlichkeit 0,35 + Bodenwert/100 × 0,55; oben groundOffense, unten groundDefense). Pass, Sweep und Befreien wählt sie mit dem Gewicht × (0,4 + 1,2·max(0, adv)): Sie wartet auf Vorteil, statt blind zu versuchen.
   - **Nicht leichter:** `tests/ai.test.ts` bleibt ohne gelockerte Schwellen grün.

4. **Anzeige.**
   - **Clinch-Balken:** Während des Clinchs ein schmaler Balken oben in der Mitte (wie das Positionsschild am Boden). Er füllt sich von der Mitte zur Seite des Führenden in dessen Farbe (du grün, Gegner rot). Ab 50 steht darüber „INNEN: DU“ oder „INNEN: GEGNER“.
   - **Druck-Balken am Boden:** unter dem Positionsschild ein schmaler Balken für `weight`, links „RAUM“, rechts „DRUCK“, die Füllung in der Farbe dessen, der gerade vorn ist.
   - **Hinweise:**
     - Clinch: „J K L Knie · kurze Schläge“, „I Takedown/Wurf“, „D/A tippen: Innenposition“ (Taste zum Gegner), „W lösen (halten)“. Die Leertaste steht schon im Stand als „Block · Sprawl“ und fällt hier weg.
     - Boden: Nach der I-Aktion kommt „A D halten: Druck“ (oben) oder „A D halten: Hüfte raus“ (unten). Höchstens 4 Hinweise wie bisher.
   - **Figuren:**
     - Clinch: Der Kontrollierende hat die Arme innen (Hände am Nacken des Gegners). Der Kontrollierte hat die Arme außen und tiefer. Überblendet nach |control|.
     - Pummeln: Ein Arm schwimmt für 10 Ticks nach innen-oben.
     - Boden: Bei Druck sinkt die Hüfte des Oberen (bis 8 px) und sein Oberkörper neigt sich vor. Bei Raum stemmt der Untere die Arme gerade nach oben gegen den Gegner und schiebt die Hüfte weg (bis 10 px).

## Nicht-Ziele

- Keine neuen Positionen, Submissions oder Würfe.
- Keine neue Taste.
- Die Duell-Aktion am Boden (Timing mit der Leertaste) bleibt, ebenso alle Übungen.

## Anti-Ziele

- **Kein Dauerhalten ohne Gegenspiel:** Druck wirkt nur über die Chancen, nicht als automatischer Positionswechsel. Und wer nur hält, wird vom Ringrichter hochgeholt oder getrennt.
- **Nicht leichter:** Die KI nutzt beides. Ohne eigene Arbeit gelingt am Boden weniger als bisher.
- **Keine unerklärten Wechsel:** Jede Folge sieht man am Balken oder an den Figuren.

## Rahmen

- Bestimmtheit: Zufall nur über `random(m.rng)`. Pummeln und Gewicht nutzen keinen Zufall.
- Keine neuen Abhängigkeiten, keine Bilddateien.
- Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main`, gemessen zur selben Zeit mit langem Fenster (1200 Bilder, abwechselnd, mehrere Läufe).
- Übungen bleiben grün. Sie erzwingen ihre Würfe selbst; Chancen müssen zwischen 0,02 und 0,98 bleiben.

## Ansätze

1. **Zähler in den bestehenden Zuständen (gewählt):** `control` im Clinch und `weight` am Boden. Sie verändern die Chancen der bestehenden Aktionen. Klein, gut testbar, und alle Übungen und die Timing-Abwehr bleiben.
2. **Neue Unterpositionen** (Underhook, Overhook, Kragengriff; am Boden Zwischenstufen wie „Knie durch“). Das ist realistischer, aber es braucht viele neue Posen, KI-Regeln und Übungen. Es passt eher zu einer späteren Etappe.
3. **Positionswechsel nur über einen Fortschrittsbalken** (ohne Würfel). Das wäre klar, nimmt aber die Abwehr mit der Leertaste weg und bricht die Übungen.

## Dem Umsetzer überlassen

Genaue Posenwinkel, Balkenmaße und Farben, solange sie dem Stil der bestehenden Anzeige folgen.
