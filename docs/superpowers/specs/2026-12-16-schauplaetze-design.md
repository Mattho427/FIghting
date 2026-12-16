# Etappe 26: Schauplätze

## Warum
Der Nutzer will mehr Inhalt fürs Vermarkten ("alles davon"): neue Kampforte, Stile, Modi, Gewichtsklassen und Kämpferinnen.
Bisher läuft jeder Kampf in derselben Halle mit Ring. Diese Etappe bringt fünf Untergrund-Schauplätze. Jeder hat ein eigenes Bild
und eine eigene Regel, damit der Ort spielerisch etwas ändert.

## Schauplätze und Regeln

| Ort | Grenzen (x) | Regel |
|---|---|---|
| Ring (wie bisher) | 140–1140 | Seile: herausdrehen mit W, +10 % Schaden in den Seilen |
| Käfig | 140–1140 | Gitter: kein Herausdrehen (W wechselt dort die Auslage). Takedowns gegen einen Gegner am Gitter +12 Prozentpunkte. Knie am Gitter +20 % Schaden. |
| Parkhaus | 140–1140 | Beton: Takedown- und Wurfschaden ×1,6. Wer getroffen gegen ein Auto (Grenze) gedrückt wird, verliert 6 Ausdauer; Alarmanlage (Ereignis `carAlarm`, höchstens alle 90 Ticks). |
| Dach im Regen | 140–1140 | Nass: Jeder Tritt rutscht mit `0,12·(1 − Beinarbeit/200)` weg (Stolpern 30 Ticks, Ereignis `slip`, „AUSGERUTSCHT!“). Haut ist immer nass (Schweiß ≥ 0,7). |
| Lagerhalle | 220–1060 | Menge im Kreis: Wer 10 px an der Grenze steht, wird 30 px zur Mitte geschubst (Stolpern 12 Ticks, Ereignis `shove`, „ZURÜCK REIN!“), je Kämpfer höchstens alle 120 Ticks. |
| Schiffsbauch | 320–960 | Eng, Boden schwankt: im Stand wandern beide um `0,45·sin(2π·Tick/420)` px je Tick. Niedrige Decke (nur Bild). |

Grenzen, Regeln und Namen stehen als Daten in `src/sim/venue.ts`. `MatchConfig.venue` (Standard `ring`) wählt den Ort.

## Bild
Jeder Ort hat eine eigene Rückwand und einen eigenen Boden, beide zwischengespeichert, und einen eigenen Rand statt der Seile:
- Käfig: Maschendraht mit Pfosten.
- Parkhaus: Autos mit Scheinwerfern.
- Dach: Brüstung, Stadt bei Nacht, Regen.
- Lagerhalle: stehende Menge links und rechts.
- Schiff: Bordwand, Rohre und niedrige Decke.

Die Zuschauer hinten bleiben überall, denn es ist Untergrund. Der Ring sieht aus wie bisher.

## Wo man den Ort wählt
- **Schnellkampf:** Auf der Stilauswahl wechselt ↑/↓ (W/S) den Ort, angezeigt unten. Standard ist der Ring, ohne zusätzliches Enter.
- **Karriere:** Orte werden mit Bekanntheit freigeschaltet:

  | Ort | Ab Bekanntheit |
  |---|---|
  | Ring | 0 |
  | Lagerhalle | 10 |
  | Parkhaus | 25 |
  | Dach | 40 |
  | Schiff | 55 |
  | Käfig | 70 |

  Kämpfe gegen den Rivalen und gegen die ersten drei finden im höchsten freigeschalteten Ort statt. Sonst gilt `freigeschaltet[Woche % Anzahl]`.
  Das Plakat nennt den Ort. Es gibt keine neuen Speicherdaten, denn der Ort wird aus Bekanntheit, Woche und Angebot abgeleitet.

## Nicht-Ziele und Anti-Ziele
- Kein neues Ziel für die KI. Die Schwellen in tests/ai.test.ts bleiben, der Standard-Ort ist der Ring.
- Keine Bilddateien, keine neuen Abhängigkeiten.
- Zeichenzeit höchstens +1 ms gegenüber main.

## Ansätze
- **A: Orte als Daten mit Regelwerten im Sim, Bild je Ort in einem Render-Modul (gewählt).** Testbar, deterministisch.
- **B: Orte nur als Kulisse (`setup.scene`).** Abgelehnt: keine spielerische Wirkung, und Ringrichter, Seile und Menge fehlen.
