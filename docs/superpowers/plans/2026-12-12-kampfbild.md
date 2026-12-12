# Etappe 10: Kampfbild – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Der Kampf wirkt nah, wuchtig und lebendig. Dafür sorgen eine mitfahrende Kamera mit Zoom, Treffer-Blitze, Flecken auf der Matte, eine K.o.-Zeitlupe, Ringseile, eine Matte mit Logo, einzelne Zuschauer und eine Anzeige mit Porträts. Am Spielablauf ändert sich nichts.

**Architecture:**
- Neue, einzeln testbare Bausteine in `src/render`:
  - `camera.ts`: Kamera-Ziel und Nachführung.
  - `ropes.ts`: Seile mit Schwingung.
  - `fx.ts`: Aufprall-Blitze, Tropfen, Flecken.
  - `portrait.ts`: Kopf-Porträt.
- `FightScreen` (`src/ui/screens.ts`) zeichnet die Welt unter der Kamera-Transformation. Anzeige, Hinweise und Einblendungen zeichnet er danach ohne Transformation.
- `arena.ts` bekommt Matte, Pfosten und neue Zuschauer. `hud.ts` bekommt neue Balken und Porträts.
- `texture.ts` baut zwischengespeicherte Ebenen beim Zoomen nicht ständig neu.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest, Canvas 2D, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-kampfbild-design.md`

## Global Constraints

- `src/sim` und `src/ai` bleiben unverändert: keine Änderung an Zeiten, Reichweiten, Treffern, KI oder Balance.
- Keine Bilddateien, keine neuen Abhängigkeiten, Canvas 2D, 1280×720 Spielpunkte, 60 Ticks/s.
- Gleiche Saat → gleiches Bild für Ring, Zuschauer und Matte (fester Zufall über `rng()` aus `texture.ts`). Funken und Tropfen dürfen zufällig bleiben.
- Beide Kämpfer sind immer komplett mit Rand sichtbar. Unter Zoom 1 wird nie gezoomt, und der Bildausschnitt bleibt in der Kulisse (0..1280 × 0..720).
- Anzeige, Steuerungshinweise und Einblendungen („RUNDE 1“, „PAUSE“, Ergebnis) zoomen nicht mit.
- Ein Kampfbild braucht im Browser im Mittel höchstens **8 ms** Zeichenzeit.
- Keine Kamera im Übungsbildschirm (Drills), in der Stadt, im Gym-Menü oder im Fitnessstudio. Beim Sparring in den Gym-Kulissen gilt sie.
- Jeder Commit endet mit:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
  ```
- Testbefehl: `npx vitest run && npx tsc --noEmit`.

## Review Focus

1. **Neue Runde und Revanche:** Die Kämpfer springen auf ihre Startpunkte. Die Kamera springt mit und fährt nicht quer durch die Halle. → Test in Task 1.
2. **Hoher Tritt bei Zoom 1,9:** Fuß und Kopf bleiben unter der Anzeige und im Bild. → Test in Task 1 (KI-Kämpfe, jeder Tick).
3. **Pause und Ergebnisbildschirm:** Die Kamera bleibt stehen. Die Ergebnisanzeige liegt fest über dem Bild. → Test in Task 1.
4. **Kampf endet nach Punkten oder durch Aufgabe:** keine Zeitlupe. Die Ergebnisanzeige kommt wie bisher nach 150 Ticks. → Test in Task 3.
5. **Ein Kämpfer an der Arenagrenze, viele Treffer:** Die Seile schwingen weich, die Flecken bleiben gedeckelt, nichts wächst ohne Grenze. → Tests in Task 2 und 3.

---

### Task 1: Kamera

**Files:**
- Create: `src/render/camera.ts`
- Modify: `src/render/texture.ts`, `src/ui/screens.ts`
- Test: `tests/camera.test.ts`

**Interfaces:**
- Produces:
  - `interface View { cx: number; cy: number; zoom: number }`: Weltpunkt in der Bildmitte plus Zoom. Bildschirm = (Welt − c) · zoom + (640, 360).
  - `cameraTarget(m: Match): View`: Ziel aus dem Spielzustand.
  - `class Camera`:
    - `view: View`
    - `update(m: Match): void`: einmal pro Spieltick. Tut nichts, wenn sich `m.tick` nicht geändert hat (Pause, Ergebnis, Zeitlupen-Pausen).
    - `focus(side: Side | null): void`: verschiebt die Mitte zum Kämpfer hin, soweit beide sichtbar bleiben.
    - `kick(amount: number): void`
    - `at(alpha: number): View`: Mischung aus vorigem und aktuellem Tick.
    - `apply(ctx, v: View): void`
    - `toScreen(v: View, x: number, y: number): {x, y}`
  - `layerScale(needed: number, stored: number | undefined): number | null` in `texture.ts`: Auflösung, mit der neu gebaut wird, oder `null` = vorhandene Ebene weiter benutzen.

Regeln:
- Abstand `d` = |x0 − x1| der Kämpfer.
- Zoom-Ziel = clamp(1280 / (d + 560), 1, 1,9). Am Boden und in der Submission gilt 1,9.
- Danach greift die Sichtgrenze: zoom ≤ 1280 / (d + 300).
- `cy` so, dass FLOOR_Y auf Bildschirm-y 650 liegt: cy = 640 − 290 / zoom.
- `cx` = Mitte der Kämpfer, am Boden `ground.anchorX`.
- Danach werden `cx` und `cy` so begrenzt, dass der Ausschnitt in 0..1280 × 0..720 bleibt.
- Nachführung je Tick: Mitte ×0,12, Zoom ×0,06 zum Ziel.
- Springt ein Kämpfer um mehr als 120 px in einem Tick, springt die Kamera direkt aufs Ziel.
- `kick` addiert sich zum Zoom und klingt je Tick mit Faktor 0,9 ab. Die Sichtgrenze und Zoom ≥ 1 gelten auch danach.

- [ ] **Step 1: Tests schreiben** in `tests/camera.test.ts`:
  - `kamera: großer abstand → zoom 1, clinch und boden → 1,9`: Abstand 720 → zoom 1. Abstand 40 → 1,9. Bodenphase → 1,9.
  - `kamera: beide kämpfer immer ganz im bild (ki-kämpfe)`:
    - 3 Seeds, jeden Tick `update`.
    - Für jeden Kämpfer gilt: Bildschirm-x von x ± 130 liegt in [0, 1280].
    - Bildschirm-y von FLOOR_Y − 235 ist ≥ 100 (unter der Anzeige).
    - Bildschirm-y von FLOOR_Y + 10 ist ≤ 720.
  - `kamera: ausschnitt bleibt in der kulisse`: Für jede View in den KI-Kämpfen liegen die Weltecken des Bildschirms in 0..1280 × 0..720 (±0,5).
  - `kamera: weich`: Außer bei Sprüngen ändert sich der Zoom pro Tick um höchstens 0,04 und die Mitte um höchstens 25 px.
  - `kamera: neue runde springt mit`: Ein Kämpfer wird um 400 px versetzt. Nach einem `update` ist `view` gleich dem Ziel (±0,01).
  - `kamera: kick zoomt kurz und klingt ab`: Nach `kick(0,05)` ist der Zoom größer. Nach 60 Ticks liegt er wieder am Ziel (±0,005).
  - `kamera: steht still, wenn sich der spieltick nicht ändert` (Pause/Ergebnis): 30 × `update` mit demselben Match → `view` unverändert; dazu `FightScreen` pausieren, 30 × `captureFigures()` → `camera.view` unverändert.
  - `kamera: focus schiebt zum kämpfer, beide bleiben im bild`
  - `layerScale: zoom baut eine ebene höchstens einmal neu`: `layerScale(1, undefined) = 1`. `layerScale(1.3, 1) = 2`. `layerScale(1.9, 2) = null`. `layerScale(1, 2) = null`.
- [ ] **Step 2:** `npx vitest run tests/camera.test.ts`. Expected: FAIL (Modul fehlt).
- [ ] **Step 3: `camera.ts` und `layerScale` umsetzen.**
  - `cachedLayer` nutzt `layerScale`: Wird mehr als die gespeicherte Auflösung gebraucht, wird direkt mit MAX_SCALE gebaut. Weniger Auflösung führt nie zu einem Neubau.
  - Einbau in `FightScreen`:
    - Feld `camera`. In `captureFigures()` ruft er `camera.update(match)` auf.
    - In `handleEvents` gilt `kick(0.05)` bei Treffern mit Stärke ≥ 4 oder Kontern.
    - In `draw()` sind Wackeln und dann die Kamera die äußere Transformation für Kulisse, Schatten, Figuren, Funken und Tropfen.
    - Einblendungen an Kämpfern (`popup` mit Welt-x) rechnet er mit `toScreen` um und zeichnet sie ohne Transformation.
    - Die Kamera gilt auch beim Sparring in den Gym-Kulissen (`setup.scene` wird unter ihr gezeichnet).
- [ ] **Step 4:** Tests grün, ganze Suite. Dazu eine Sichtprüfung als Kontaktbogen: Annähern, Clinch, Lösen, neue Runde.
- [ ] **Step 5: Commit** `feat: kamera folgt den kämpfern und zoomt heran`.

### Task 2: Ring – Seile, Pfosten, Matte

**Files:**
- Create: `src/render/ropes.ts`
- Modify: `src/render/arena.ts`, `src/ui/screens.ts`
- Test: `tests/ropes.test.ts`

**Interfaces:**
- Consumes: `Camera` / `View` aus Task 1 (Seile liegen in Weltkoordinaten).
- Produces:
  - `class Ropes`:
    - `bulge: [number, number]`: links/rechts, px nach außen.
    - `update(xs: [number, number], down: boolean[]): void`
    - `drawBack(ctx): void`
    - `drawFront(ctx): void`
  - In `arena.ts` wird `arenaFloor` erweitert um ein Logo „UNDERGROUND“ in der Mattenmitte, Klebeband-Nähte, Abrieb und einen Mattenrand. Pfosten mit Eckpolstern stehen an den Mattenecken (150, 600), (1130, 600), (60, 700), (1220, 700).

Seile:
- Je drei auf 45, 85 und 125 px über der Matte. Sie hängen leicht durch.
- Hinten zwischen den hinteren Pfosten, vorn zwischen den vorderen. Die vorderen haben 2 px Breite und Deckkraft ≤ 0,55.
- Seitlich zwischen hinterem und vorderem Pfosten: Diese beulen aus.
- Beule:
  - Ziel = max(0, ARENA_LEFT + 25 − x) · 1,2 je Kämpfer, rechts gespiegelt.
  - Ein Niederschlag in den letzten 30 px vor der Grenze gibt einen Stoß von 14.
  - Die Beule ist eine gedämpfte Feder (k 0,15, Dämpfung 0,12).

- [ ] **Step 1: Tests** in `tests/ropes.test.ts`:
  - `seile: kämpfer an der linken grenze beult links aus, rechts nicht`
  - `seile: schwingen nach dem loslassen gedämpft aus`: Der Betrag der Beule fällt unter 0,5 innerhalb von 120 Ticks. Die Ausschläge werden kleiner.
  - `seile: beule bleibt begrenzt`: ≤ 30 px, auch nach 600 Ticks am Rand mit zehn Niederschlägen.
  - `seile: vorne durchscheinend und schmal`: Mit `fakeCtx` gilt beim Zeichnen globalAlpha ≤ 0,55 und lineWidth ≤ 2.
  - `matte: gleiche kulisse, gleiches bild`: `drawArena` zweimal ergibt dieselbe `sum()`.
- [ ] **Step 2:** Tests laufen. Expected: FAIL.
- [ ] **Step 3: Umsetzen und einbauen.** `FightScreen.captureFigures` ruft `ropes.update` auf. Im Kampfbild kommt `drawBack` nach der Kulisse, `drawFront` nach den Figuren. Beides gilt nur in der Arena (ohne `setup.scene`).
- [ ] **Step 4:** Grün, ganze Suite. Sichtprüfung: Kämpfer an der Grenze, die Seile schwingen.
- [ ] **Step 5: Commit** `feat: ring mit seilen, pfosten und matte mit logo`.

### Task 3: Treffer – Blitz, Flecken, Blut, Zeitlupe

**Files:**
- Create: `src/render/fx.ts`
- Modify: `src/ui/screens.ts`
- Test: `tests/fx.test.ts`, `tests/slowmo.test.ts`

**Interfaces:**
- Consumes: `hitClass(move)` aus `src/render/motion/reaction.ts`, `Camera.kick` aus Task 1.
- Produces:
  - `impactY(cls: HitClass): number`: Höhe über FLOOR_Y. Kopf (straight, hook): 172. Körper: 118. Bein: 48.
  - `class Fx`:
    - `impact(x, y, strength, counter)`
    - `drop(x, y, vx, vy, blood)`
    - `step()`
    - `newRound()`: Flecken blasser ×0,6.
    - `draw(ctx)`
    - `stainCount`
  - Flecken: höchstens 60 (die ältesten fliegen raus). Ein Tropfen, der FLOOR_Y erreicht, wird ein Fleck bei y = FLOOR_Y + Tiefe (−20..+30).
  - Blut: 2–4 Tropfen, nur bei Stärke ≥ 5 oder bei Kontern mit Stärke ≥ 4. Farbe dunkelrot, z. B. `#6d0f0f`.
  - Blitz: 8 Ticks, Radius 14 + 3·Stärke (≤ 40), weiß, bei Kontern gelb.
  - Zeitlupe in `FightScreen`:
    - Ab dem Tick mit einem `ko`- oder `tko`-Ereignis wird 90 Bildschirm-Ticks lang die Simulation nur jeden 3. Tick weitergeschaltet. In den übersprungenen Ticks gibt es keine Animator-Aktualisierung und keinen History-Eintrag.
    - Gezeichnet wird mit Alpha (Phase + renderAlpha()) / 3.
    - Dazu kommt `kick(0.12)` und `camera.focus(Verlierer)`.
    - `overTicks` zählt weiter Bildschirm-Ticks, die Ergebnisanzeige kommt also nach 150 Ticks wie bisher.

- [ ] **Step 1: Tests:**
  - `fx: blitz auf der höhe der trefferart`
  - `fx: tropfen werden flecken auf der matte`
  - `fx: höchstens 60 flecken`
  - `fx: neue runde macht flecken blasser`
  - `fx: blut nur bei sehr starken treffern`: Prüft die Entscheidungsfunktion `bloodDrops(strength, counter): number` (0 oder 2–4).
  - `zeitlupe: nach k.o. läuft die simulation drittel so schnell`:
    - KI-Kampf bis zum K.o. mit einem Setup, das schnell K.o. bringt.
    - Danach FightScreen-Ticks zählen: In 90 Ticks steigt `match.tick` um 30 (±1). Danach steigt es wieder um 1 je Tick.
  - `zeitlupe: entscheidung und aufgabe ohne zeitlupe; ergebnis kommt nach 150 ticks`
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3: Umsetzen.** `FightScreen` ersetzt `sparks`/`drops` durch `Fx`. Der Getter `sweatDrops` bleibt bestehen, weil E2E-Tests ihn nutzen könnten. `newRound()` wird beim Wechsel in `roundBreak` aufgerufen.
- [ ] **Step 4:** Grün, ganze Suite. Sichtprüfung: harter Treffer, Konter, K.o. mit Zeitlupe.
- [ ] **Step 5: Commit** `feat: treffer-blitz, flecken auf der matte, k.o.-zeitlupe`.

### Task 4: Zuschauer

**Files:**
- Modify: `src/render/arena.ts`, `src/ui/screens.ts`
- Test: `tests/crowd.test.ts`

**Interfaces:**
- Consumes: `View` aus Task 1 (sichtbarer Weltbereich).
- Produces:
  - `drawArena(ctx, t, hype = 0, fill = 1, opts: { view?: [number, number]; cheer?: number } = {})`: `view` = sichtbarer Welt-x-Bereich, `cheer` = 0..1 Aufspringen der vorderen Reihe.
  - `makeCrowd()` wird exportiert. Jede Person hat `skin`, `hair`, `shirt` (Index in eine gedämpfte Palette mit ≥ 8 Farben) und `hat: 'none' | 'cap' | 'hood'`.
  - Gezeichnet wird weiter gebündelt: je Reihe und je Farbe ein Pfad.
- `FightScreen` setzt `cheer` bei Treffern mit Stärke ≥ 4 auf 1 und bei Niederschlägen ebenfalls auf 1. Der Wert klingt je Tick mit Faktor 0,9 ab.

- [ ] **Step 1: Tests:**
  - `zuschauer: gleich bei jedem aufbau, mindestens 6 verschiedene shirtfarben und alle drei kopfbedeckungen`
  - `zuschauer: cheer hebt die vordere reihe`: Die `sum()` unterscheidet sich, und die Bildschirm-y der vorderen Reihe sinkt. Das wird über eine exportierte Hilfsfunktion `crowdLift(row, cheer): number` geprüft (Reihe 0: 12 · cheer, sonst 0).
  - `zuschauer: außerhalb der kamera wird nicht gezeichnet`: Mit `view [500, 780]` gibt es weniger Zeichenaufrufe als ohne.
  - `zuschauer: halle halb voll zeigt weniger leute` (bleibt wie bisher)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Grün, ganze Suite. Sichtprüfung und Browser-Messung: Die Zeichenzeit liegt im Mittel ≤ 8 ms.
- [ ] **Step 5: Commit** `feat: einzelne zuschauer, vordere reihe springt auf`.

### Task 5: Anzeige mit Porträts

**Files:**
- Create: `src/render/portrait.ts`
- Modify: `src/render/hud.ts`, `src/ui/screens.ts`
- Test: `tests/portrait.test.ts`, bestehende HUD-Tests

**Interfaces:**
- Consumes: `drawFigure`, `fightLook`, `FigureLook` aus `figure.ts`, `solvePose`, `STANCES`.
- Produces:
  - `drawPortrait(ctx, cx: number, cy: number, r: number, look: FigureLook, facing: 1 | -1): void`: Die Figur in Grundhaltung, so verschoben und skaliert, dass `head` in der Kreismitte liegt. Sie ist auf den Kreis beschnitten (`clip`) und hat einen Rahmen.
  - `HudState` bekommt `looks?: [FigureLook, FigureLook]`. `FightScreen` füllt es jedes Bild mit `fightLook(fighter)`, damit Schwellungen sichtbar werden.
  - Balken: Verlauf, Glanzkante und Rahmen. Der Schadens-Nachlauf (`ghostHealth`) bleibt.
  - Porträt-Kreis r = 30 bei (72, 58), rechts gespiegelt bei (1208, 58). Die Balken rücken um 72 px nach innen.

- [ ] **Step 1: Tests:**
  - `porträt: zeichnet beschnitten auf einen kreis`: `clip` wird aufgerufen, `draws() > 0`.
  - `porträt: schwellungen ändern das bild`: Die `sum()` mit bruise 0 unterscheidet sich von der mit bruise 1.
  - `anzeige: schadens-nachlauf bleibt`: Ein bestehender Test oder ein neuer mit ghost > Gesundheit zeichnet den hellen Rest.
  - `anzeige: ohne looks kein porträt und kein absturz` (Drill oder ältere Aufrufer)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Grün, ganze Suite. Sichtprüfung der Anzeige bei vollem und niedrigem Leben.
- [ ] **Step 5: Commit** `feat: anzeige mit porträts und neuen balken`.

### Task 6: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung des Kampfs: Zeichenzeit im Mittel ≤ 8 ms. Dazu der Vergleich mit main und eine Screenshot-Serie: Abstand, Clinch, Boden, Treffer, Seile, K.o.-Zeitlupe, Sparring in einem Gym.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 10: Kampfbild“ und der Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5: Commit** `docs: Etappe 10 Kampfbild im README`.
