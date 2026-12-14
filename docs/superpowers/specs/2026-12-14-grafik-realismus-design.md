# Etappe 25: Grafik – Volumen, Haut, Treffer-Details

## Warum
Der Nutzer will Grafik und Physik realistischer („mach alles“). Etappe 24 hat die Physik gebracht
(Ragdoll, Treffer-IK, Gewicht, Nachschwingen). Diese Etappe bringt die Grafik: Punkte 5–7 des Vorschlags.

## Was es schon gibt (bleibt)
Lichtverlauf je Glied (`litFill`), Schweißglanz, Muskelbreiten, angespannte Muskeln, Falten,
Stoff-Schwung, Blutstropfen und Flecken auf der Matte, Rötungen, Cut.

## Ziele
1. **Volumen und Licht:** Die Lampe hängt oben. Jedes Glied, der Rumpf und der Kopf bekommen
   - eine helle **Lichtkante** (Rim) auf der Oberseite,
   - einen dunklen **Kernschatten** und
   - darunter etwas **Rücklicht** von der hellen Matte (der Rand unten ist wieder etwas heller als der Kernschatten).

   Dazu kommt ein weicher Schatten unter dem Kinn am Hals. Alles läuft über Farbstopps im Verlauf, also ohne Mehrkosten.
2. **Muskeln und Haut:**
   - **Schweiß sammelt sich über die Runden:** Mindestnässe ab Runde 2, auch wenn die Ausdauer wieder voll ist.
   - **Haut rötet sich** mit Anstrengung (eigene Aktion) und Erschöpfung.
   - **Muskeldefinition** wächst mit dem Muskelwert: Trennlinien an Unterarm, Oberschenkel und Wade auf nackter Haut,
     und bei Anspannung eine Ader am Unterarm.
3. **Treffer-Details:**
   - **Gesicht staucht** bei harten Kopftreffern: Der Kopf wird kurz in Schlagrichtung zusammengedrückt und
     schwingt gedämpft nach.
   - **Schweißnebel:** Ein feiner Sprühnebel fliegt bei Treffern weg, zusätzlich zu den Tropfen.
   - **Blut an Faust oder Fuß:** Trifft man einen blutenden Gegner am Kopf, bleibt Blut am schlagenden Glied.
     Es verblasst sehr langsam.

## Nicht-Ziele
- Keine neuen Abhängigkeiten, keine Bilddateien, kein `ctx.filter`.
- Keine Änderung an der Simulation oder am Schwierigkeitsgrad.

## Anti-Ziele
- Mehr als 1 ms Zeichenzeit über main.
- Effekte außerhalb des Kampfes: Gym, Stadt und Spind sehen aus wie bisher.
  Was einen Zustand braucht, kommt nur mit `look.state`.

## Ansätze
- **A: Farbstopps plus kleine Zusatzformen (gewählt).** Licht über Verlaufsstopps, Details als wenige Ellipsen und Linien.
  Billig und deterministisch testbar.
- **B: Zweiter Licht-Durchgang mit `globalCompositeOperation`.** Teurer, und auf schwachen Geräten riskant.
- **C: Vorgerenderte Sprites.** Widerspricht „keine Bilddateien“ und dem bisherigen Zeichenstil.

## Entscheidungen (meine)
- **Lichtstopps:**

  | Stopp | Farbe |
  |---|---|
  | 0 | Rim: Basis mit 26 % Weiß |
  | 0.12 | Basis mit 10 % Weiß |
  | 0.42 | Basis |
  | 0.82 | Kernschatten: Basis × 0.64 |
  | 1 | Rücklicht: Basis × 0.74 |

  Diese Stopps gelten für Glieder, Rumpf und Kopf. Die Funktion `lightStops(base)` ist exportiert.
- **Schweiß über die Runden:** `fightLook(f, round)`. Grundnässe ist `min(0.6, (round − 1) × 0.18)`, `sweat = max(Ausdauer-Nässe, Grundnässe)`.
- **Rötung:** `flush = clamp01(0.5·sweat + 0.35·effort)`, nur mit `state`. Hautfarbe wird zu `#c4553f` gemischt, mit Anteil `0.14·flush`.
- **Definition:**
  - `definition(muscle, tense) = clamp01(muscle/100 · (0.6 + 0.4·tense))`, als Deckkraft der Linien.
  - Unter 0.15 wird nichts gezeichnet.
  - Die Ader erscheint ab Muskel 40 und Anspannung > 0.5.
- **Stauchung:**
  - `FigureState.squash` (−1..1) ist eine gedämpfte Schwingung nach einem Kopftreffer (`hit`, `counter`, `groundHit` am Kopf).
  - Amplitude `min(1, strength/8)`, Abklingen `exp(−t/7)`, Frequenz `0.9` rad/Tick. Nach 40 Ticks ist sie 0.
  - Im Bild: Kopf entlang der Blickrichtung um `0.1·squash` gestaucht, senkrecht dazu um `0.05·squash` gestreckt.
- **Nebel:**
  - `Fx.mist(x, y, dir, strength)` erzeugt `min(10, 3 + strength)` feine, wachsende, blasse Wolken, die in Schlagrichtung fliegen.
  - Lebensdauer ≤ 22 Ticks, höchstens 40 gleichzeitig.
  - Ausgelöst ab Stärke 3, nur bei Kopf- und Körpertreffern.
- **Blut am Glied:**
  - `FigureState.gore: { handN, handF, footN, footF }` (0..1).
  - Steigt bei einem Kopftreffer auf einen Gegner mit offenem Cut oder bei `bloodDrops > 0` um 0.5 am schlagenden Glied
    (`fArm*` → `hand*`, `shin*` → `foot*`).
  - Klingt mit 0.0002 je Tick ab. Ein neuer Kampf setzt es zurück.

## Dem Bauenden überlassen
Genaue Formen und Positionen der Linien und Flecken, solange sie in den Tests und im Bild stimmen.
