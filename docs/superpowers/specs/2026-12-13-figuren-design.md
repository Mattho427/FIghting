# Etappe 14: Figuren – Design

## Absicht

Die Kämpfer sollen im Kampf lebendiger wirken: Man sieht ihnen an, ob sie gerade zuschlagen, getroffen werden, benommen oder müde sind. Muskeln arbeiten, die Haut reagiert auf Treffer, die Kleidung schwingt mit. Der Nutzer hat diese Etappe als Teil der Reihe „Kampf technisch und grafisch realistischer“ freigegeben (Reihenfolge 11 Kampftiefe … 16 Raumtiefe, Canvas 2D bleibt).

## Ziele

1. **Gesicht mit Ausdruck.**
   - **Zustand je Kämpfer** (alles 0 bis 1), vom Animator je Tick berechnet:
     - `effort` (Anstrengung): steigt während eines eigenen Schlags (Anlauf und Treffphase), eines Griffs (Takedown, Clinch-Griff, Guard ziehen), beim Pummeln (10 Ticks) und für den Angreifer einer Submission auf 1. Sonst fällt er um 0,08 je Tick.
     - `pain` (Schmerz): Ein Treffer (`hit`, `counter`, `groundHit`) setzt ihn auf mindestens `0,45 + Stärke/40` (höchstens 1). Danach fällt er um 0,03 je Tick. In einer Submission hat der Verteidiger mindestens `Fortschritt/100`.
     - `daze` (Benommenheit): folgt `Fighter.daze/100` weich (je Tick 15 % des Abstands). Im Niederschlag und beim K.o. ist er 1.
     - `tired` (Erschöpfung): `max(0, 1 − Ausdauer/50)`, also ab halber Ausdauer.
   - **Zeichnen:**
     - Augen: Das Lid schließt sich um `max(0,35·effort, 0,6·daze, 0,9·pain)`. Ab 0,85 ist das Auge zu (nur eine Lidlinie). Beim K.o. sind die Augen zu.
     - Brauen: Anstrengung zieht sie tiefer und schräg zur Nase. Schmerz hebt das innere Ende. Benommenheit hebt sie entspannt an.
     - Mund: Er öffnet sich um `max(0,8·pain, 0,7·tired, 0,5·daze)`. Bei Anstrengung ohne offenen Mund sieht man zusammengebissene Zähne mit Mundschutz (ab effort 0,5).
   - Statisten, Trainer und der Ringrichter haben keinen Zustand und sehen aus wie bisher.

2. **Mundschutz.**
   - Kämpfer im Kampf und im Sparring tragen einen.
   - Farbe: die Akzentfarbe ihres Outfits.
   - Er ist zu sehen, sobald der Mund offen ist oder die Zähne zusammengebissen sind.

3. **Muskeln spannen sich an.**
   - **Zustand** `tense` je Glied (vorderer und hinterer Arm, vorderes und hinteres Bein), 0 bis 1.
   - Das schlagende Glied (aus `strikeLimb`) steigt im Anlauf auf 1, bleibt in der Treffphase und fällt in der Erholung ab.
   - Beim Blocken sind beide Arme bei 0,5, beim Pummeln der pummelnde Arm 10 Ticks lang bei 0,7.
   - **Zeichnen:**
     - Ein angespanntes Glied wird an der dicksten Stelle bis 8 % breiter.
     - Die Muskelwölbung (`bulge`) wächst bis +60 %.
     - Auf nackter Haut erscheint eine helle Kante auf dem Muskel.

4. **Haut gibt nach, Rötung an der Trefferstelle.**
   - **Nachgeben:**
     - Ein Körpertreffer (Zone `body` aus `zoneOf`) setzt `dent` auf 1, er fällt in 10 Ticks auf 0. Die Bauchlinie des Oberkörpers zieht sich dabei bis 5 px ein.
     - Ein Beintreffer setzt `legDent` auf dieselbe Weise. Der getroffene Oberschenkel bzw. die Wade wird an der dicksten Stelle bis 10 % schmaler.
   - **Rötung:**
     - Die Oberschenkel röten sich dauerhaft mit dem Beinschaden (`leg/100`), sichtbar auf nackter Haut (Shorts).
     - Jeder Beintreffer lässt die Stelle 90 Ticks lang zusätzlich aufleuchten (`legFlare`).
     - Geblockte Schläge röten die Unterarme. Jeder Block erhöht `arms` um 0,06 (höchstens 1), danach sinkt es um 0,0004 je Tick.
     - Kopftreffer: Die bestehende Rötung im Gesicht (`bruise`) leuchtet nach einem Kopftreffer 60 Ticks lang stärker auf (`faceFlare`).

5. **Kleidung bewegt sich mit.**
   - **Zustand** `sway` von −1 bis 1: aus der Geschwindigkeit des Beckens auf dem Bildschirm (weich, je Tick 20 %). Positiv heißt, er bewegt sich nach vorn (in Blickrichtung).
   - Dazu `kick` je Bein, 0 bis 1: wie schnell der Oberschenkel gerade schwingt (Winkeländerung/20° je Tick, weich).
   - **Zeichnen:**
     - Der Saum der Shorts weitet sich am schwingenden Bein (bis +5 px) und flattert gegen die Bewegungsrichtung.
     - Der Saum des T-Shirts flattert mit `sway` (bis 4 px).
     - Gürtelenden (Karate) schwingen gegen die Bewegung (bis 8 px) und hängen sonst nach unten.
   - **Bandagen:**
     - Boxen, Kickboxen und Muay Thai tragen Bandagen um Handgelenk und Knöchel. Es gibt ein neues Outfit-Feld `wraps: true`.
     - Weißer Stoff mit zwei, drei Falten, der wie der übrige Stoff Schweiß aufnimmt.
     - Handschuhe gibt es nicht: Der Untergrund-Kampf bleibt mit bloßen Fäusten.

## Nicht-Ziele

- Keine neue Simulation: Alles hier ist Bild. Kampfwerte, KI und Zufall bleiben unberührt.
- Kein Wechsel weg von Canvas 2D, keine Bilddateien.
- Keine Gesichtsausdrücke in der Stadt, im Gym oder im Spind.

## Anti-Ziele

- Gesichter dürfen nicht grotesk werden: Ausdruck nur über Lid, Braue und Mund, die Kopfform bleibt.
- Das Spiel darf nicht ruckeln: höchstens 1 ms mehr Zeichenzeit je Kampfbild als `origin/main`.

## Rahmen

- Bestimmtheit der Simulation bleibt (der Zustand lebt nur im Animator).
- `tests/ai.test.ts` und alle bestehenden Tests bleiben grün.
- Keine neuen Abhängigkeiten, keine neue Taste.

## Ansätze

1. **Parameter-Gesicht (gewählt):** Lid, Braue und Mund werden aus vier Zahlen berechnet und wie bisher als Kurven gezeichnet. Das ist billig, stufenlos und testbar (reine Funktion für die Form).
2. **Vorgezeichnete Gesichter im Cache:** Je Ausdruck ein Bild. Die Übergänge springen, außerdem kostet es Speicher je Kämpfer und Farbe.
3. **Nur Haut und Kleidung, kein Gesicht:** Das ist billiger, verfehlt aber den wichtigsten Teil („man sieht ihm an, wie es ihm geht“).

Gewählt: 1, weil der Kopf schon aus Kurven besteht und die Zustände ohnehin stufenlos sind.

## Dem Umsetzer überlassen

- Genaue Kurvenpunkte, Farben und Linienstärken, solange sie zum bestehenden Stil passen.
- Wo der Zustand im Animator berechnet wird (eigene Datei erlaubt).
