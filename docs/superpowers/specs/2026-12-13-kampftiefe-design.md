# Etappe 11: Kampftiefe – Design

## Absicht

Der Nutzer will den Kampf „technisch und graphisch noch realistischer“. Auf die Vorschlagsliste hat er mit „mach alles“ geantwortet und die Aufteilung in Etappen bestätigt (11 Kampftiefe, 12 Ringregeln, 13 Clinch und Boden, 14 Figuren, 15 Licht und Inszenierung, 16 Raumtiefe). Diese Etappe ist die erste. Den Entwurf hat er mit „ja“ bestätigt.

Heute zählt jeder Treffer gleich, egal wo und aus welcher Entfernung er landet. Die Arenagrenze ist nur eine Wand. Beide Kämpfer stehen immer gleich aus, und die KI reagiert nur auf das, was gerade passiert. Ziel: Ein Kampf, in dem Treffer Spuren hinterlassen, Abstand und Position zählen, und in dem man den Gegner täuschen kann und selbst durchschaut wird, wenn man sich wiederholt.

## Ziele

1. **Trefferzonen mit Folgen.** Die Höhe eines Schlags (`high`, `mid`, `low`) bestimmt die Zone: Kopf, Körper, Bein.
   - **Bein:** Saubere Lowkicks füllen den Beinschaden. Der Getroffene läuft bis zu 35 % langsamer und hinkt sichtbar. Ab 85 Beinschaden knickt das Bein beim nächsten sauberen Lowkick weg: ein Niederschlag („BEIN KNICKT WEG!“).
   - **Körper:** Körpertreffer füllen den Körperschaden. Er senkt die höchste erreichbare Ausdauer (bis −35) und die Erholung. Ab 60 Körperschaden kann ein harter sauberer Körpertreffer (Schaden ≥ 8) mit wachsender Wahrscheinlichkeit einen verzögerten Niederschlag auslösen („LEBERTREFFER!“), etwa eine Drittelsekunde später.
   - **Kopf:** Kopftreffer füllen die Schwellung. Ein geschwollener Kämpfer wird von Kopftreffern stärker benommen (bis +30 %). Die Schwellung zeigt sich im Gesicht und im Porträt.
   - Geblockte Treffer zählen zu 30 %. In der Rundenpause sinken Bein- und Körperschaden um je 8. Die Schwellung bleibt.
2. **Abstand und Wucht.** Der Abstand im Verhältnis zur Reichweite eines Schlags bestimmt seine Wirkung:
   - Mit der Spitze (über 90 % der Reichweite) streift ein Schlag nur: 65 % Schaden und Benommenheit („GESTREIFT“).
   - Zu nah (unter 35 % der Reichweite) sind gerade Schläge und Tritte gestaucht: 70 %. Haken, Uppercuts, Knie und Ellbogen sind nah weiterhin voll.
   - Dazwischen trifft der Schlag voll.
3. **Seile und Ecke.** Wer mit dem Rücken nah an der Arenagrenze steht (höchstens 14 px, der Gegner vor ihm), steht in den Seilen:
   - Er erholt sich nur halb so schnell und nimmt 10 % mehr Schaden.
   - Mit **W** dreht er sich heraus. Das dauert je nach Beinarbeit 14 bis 22 Ticks, kostet Ausdauer und ist konteranfällig. Danach steht er auf der anderen Seite des Gegners, und der hat die Seile im Rücken.
   - Ein Hinweis „W: HERAUSDREHEN“ erscheint, solange man in den Seilen steht.
4. **Auslage.** Mit **W** in der Ringmitte wechselt man zwischen Rechts- und Linksauslage (10 Ticks).
   - Man sieht es am vorderen Fuß und an der vorderen Hand: Die Figur zeigt die andere Körperseite vorn.
   - Stehen die beiden verschieden aus (offene Auslage), treffen Schlaghand-Schläge (K-Taste) und Tritte 10 % härter, die Führhand (J) 10 % schwächer, für beide Seiten.
5. **Finten.** **S + J** täuscht eine Führhand an. Das dauert etwa 10 Ticks, macht keinen Schaden und kostet wenig Ausdauer.
   - Wer in dieser Zeit neu zu blocken, zu ducken oder zu schlagen beginnt, ist getäuscht („GETÄUSCHT!“). Seine Deckung ist 24 Ticks offen: Blocken schützt nicht, und Treffer zählen als Konter.
   - Die Wirkung lässt nach, wenn man ständig fintet: Jede weitere Finte innerhalb von 3 Sekunden halbiert die Chance, dass die KI darauf hereinfällt.
6. **KI.**
   - **Finten:** Die KI fällt je nach Reaktionszeit auf Finten herein (Standard-Reaktion 14: etwa 60 %, schnelle KI seltener), und sie fintet selbst.
   - **Seile:** Angriffslustige KI drängt den Gegner in die Seile und greift dort öfter an. Steht sie selbst in den Seilen, dreht sie sich je nach Beinarbeit heraus.
   - **Auslage:** Die KI wechselt gelegentlich die Auslage (Kickboxer, Karateka und Muay-Thai-Kämpfer öfter).
   - **Mustererkennung:** Die KI merkt sich, welcher Angriff des Gegners auf welchen folgt. Wiederholt er sich (mindestens 3 Beispiele, Anteil ≥ 60 %), erkennt sie den nächsten Angriff früher, wehrt ihn mit 85 % ab und bestraft danach häufiger. Bessere KI (kürzere Reaktionszeit) lernt schneller.
   - **Abstand:** Die KI wählt Schläge so, dass sie im vollen Bereich treffen (55–88 % der Reichweite), statt mit der Spitze.
7. **Anzeige und Bild.**
   - Einblendungen für „GESTREIFT“, „GETÄUSCHT!“, „LEBERTREFFER!“, „BEIN KNICKT WEG!“.
   - **Sichtbare Folgen:** Hinken bei Beinschaden, eingesunkene Haltung (Hand am Körper, gekrümmt) bei hohem Körperschaden, Schwellung im Gesicht aus der Schwellung statt nur aus dem Leben.
   - **Steuerung:** README, Hilfe und Hinweise nennen W (Auslage / Herausdrehen) und S + J (Finte).

## Nicht-Ziele

- Keine Punktrichter, keine Ecke, keine Cuts, kein Ringrichter (Etappe 12).
- Keine Änderung an Clinch und Boden außer dem, was die Zonen automatisch mitbringen (Etappe 13).
- Kein Seitschritt in die Tiefe (Etappe 16).
- Keine neuen Grafik-Effekte über Haltung und Schwellung hinaus (Etappen 14 und 15).

## Anti-Ziele

- **Leichter:** Das Spiel wird leichter. Alles, was der Spieler neu kann, kann die KI auch. Die Balance-Tests (kein Stil gewinnt über 85 %; K.o., Aufgabe und Entscheidung kommen vor) gelten weiter.
- **Ausnutzbar:** Ein Trick gewinnt immer, zum Beispiel Dauer-Finten, Dauer-Lowkicks oder endloses Herausdrehen.
- **Unklar:** Der Spieler versteht nicht, warum etwas passiert. Jede neue Wirkung hat eine Einblendung oder ein sichtbares Zeichen an der Figur.
- **Nicht nachvollziehbar:** Die Simulation verliert ihre Bestimmtheit: gleiche Saat und gleiche Eingaben müssen den gleichen Kampf ergeben. Zufall nur über `m.rng`.

## Ansätze

1. **Neue Werte am Kämpfer, Regeln in der Simulation (gewählt).** `Fighter` bekommt Bein-, Körper- und Schwellungswerte, eine Auslage und eine Täuschungs-Frist. `applyHit` rechnet Zonen und Abstand ein, `standup.ts` bekommt Herausdrehen, Auslagenwechsel und Finte als neue Aktionen. Die KI liest diese Werte wie alles andere. Das passt zur bestehenden Struktur (Regeln in `src/sim`, Darstellung liest den Zustand).
2. **Zonen nur als Darstellung, Regeln unverändert.** Billig, aber dann hätte Beinschaden keine Folge. Das widerspricht dem Ziel „realistischer“.
3. **Freie Trefferpunkte am Skelett** (wo genau die Faust die Figur trifft). Zu aufwendig und mit dem Simulationsmodell aus einer Achse nicht vereinbar. Kommt frühestens mit Etappe 16.

## Vom Nutzer entschieden

- Die Reihenfolge der Etappen und dass diese zuerst kommt.
- Die Inhalte oben: Zonen, Abstand, Seile mit Herausdrehen, Auslage, Finten, KI-Muster.
- Die Tasten W (Auslage / Herausdrehen) und S + J (Finte).

## Dem Umsetzer überlassen

- Genaue Ausdauerkosten für Herausdrehen (Vorschlag 6) und Finte (Vorschlag 2).
- Wie das Hinken und die gekrümmte Haltung gezeichnet werden, solange beides klar erkennbar ist.
- Das Feintuning der KI-Wahrscheinlichkeiten, solange die Balance-Tests halten.
