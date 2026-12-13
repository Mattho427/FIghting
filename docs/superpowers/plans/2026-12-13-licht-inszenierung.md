# Etappe 15: Licht und Inszenierung – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lampenschatten, Dunst und Staub im Licht, Blitzlichter, Bewegungsunschärfe, Trefferstopp und eine K.o.-Wiederholung aus anderem Blickwinkel.

**Architecture:**
- Reines Bild in `src/render/light.ts`: Lampen, Schattenprojektion, Dunst, Staub, Blitzlichter.
- Spuren in `src/render/motion/trail.ts`.
- Trefferstopp und Wiederholung steuert der Kampfbildschirm (`src/ui/screens.ts`). Die Wiederholung hat Aufzeichnung und Kamera in `src/ui/replay.ts`.
- Die Simulation bleibt unverändert.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest, Canvas 2D, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-licht-inszenierung-design.md`

## Global Constraints

- **Nur Bild und Ablauf:** `src/sim` bleibt unverändert.
- **Nicht leichter:** `tests/ai.test.ts` bleibt grün, ohne die Schwellen zu lockern.
- **Keine neuen Abhängigkeiten,** keine Bilddateien, keine neue Taste, kein `ctx.filter`.
- **Leistung:** Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main` (1200 Bilder je Lauf, abwechselnd, je mindestens 4 Läufe; Stand, Clinch, Boden).
- **Testbefehl:** `npx vitest run && npx tsc --noEmit`.
- **Commits** enden mit:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
  ```

## Review Focus

1. **Eingaben während des Trefferstopps:** Ein Tipper im Stillstand kommt danach an; Esc (Pause) wirkt auch im Stillstand. → Test in Task 5.
2. **Kampfende während eines Trefferstopps oder der Zeitlupe:** Kein doppelter Stillstand; die Wiederholung startet genau einmal und überspringen führt zum Ergebnis. → Tests in Task 5 und 6.
3. **Aufgezeichnete Figuren sind Kopien:** Der Animator verändert seine Zustände weiter, die Wiederholung darf sich dadurch nicht ändern. → Test in Task 6.
4. **Kämpfer ganz links/rechts und liegend:** Schatten bleiben auf der Matte (y zwischen FLOOR_Y und Bildunterkante) und höchstens 260 px neben dem Gelenk. → Test in Task 1.
5. **Leere Halle, Sparring, Gym-Szene:** keine Blitze, keine Wiederholung, keine Lampenschatten vor Szenen. → Tests in Task 3 und 6.

---

### Task 1: Lampenschatten

**Files:**
- Create: `src/render/light.ts`
- Modify: `src/render/arena.ts`, `src/ui/screens.ts`
- Test: `tests/light.test.ts`

**Interfaces:**
- Produces: `LAMPS: readonly number[]` (380, 900), `LAMP_Y = 60`, `shadowPoint(p: Vec, lampX: number): Vec`, `lampShadowAlpha(pelvisX: number, lampX: number): number`, `drawLampShadows(ctx, j: Joints): void`.

- [ ] **Step 1: Tests**
  - `schatten: gelenke landen auf der matte` (Gelenke von stehend, liegend, ganz links x = 60, ganz rechts x = 1220, beide Blickrichtungen: y in [FLOOR_Y, VIEW_H], |x − p.x| ≤ 260)
  - `schatten: fällt von der lampe weg und wird mit der höhe länger` (Kopf weiter von der Lampe als Fuß, auf der Seite weg von der Lampe)
  - `schatten: blasser fern der lampe` (alpha(380, 380) = 0.2, alpha bei 1200 < alpha bei 600, nie negativ)
  - `schatten: ein pfad je lampe` (drawLampShadows macht 2 Strich-Aufrufe plus höchstens 2 Füllungen für die Köpfe)
- [ ] **Step 2:** Rot laufen lassen. Expected: FAIL (Modul fehlt).
- [ ] **Step 3:** Implementieren nach Spec. Die Arena nimmt `LAMPS` und `LAMP_Y` aus `light.ts`. Der Kampfbildschirm zeichnet die Lampenschatten nach dem Kontaktschatten, nur ohne `setup.scene`.
- [ ] **Step 4:** Grün; ganze Suite und tsc.
- [ ] **Step 5:** Commit `feat: lampen werfen schatten`.

### Task 2: Dunst und Staub im Licht

**Files:** Modify `src/render/light.ts`, `src/render/arena.ts`; Test `tests/light.test.ts`

**Interfaces:**
- Produces: `inCone(x: number, y: number, lampX: number): number` (0 außerhalb, 1 in der Mitte), `motes(t: number): { x: number; y: number; a: number }[]`, `drawHaze(ctx, t: number): void`.

- [ ] **Step 1: Tests**
  - `staub: gleiche zeit, gleiches bild` (motes(t) zweimal gleich)
  - `staub: körner bewegen sich` (motes(0) ≠ motes(60))
  - `staub: nur im kegel sichtbar` (jedes Korn mit a > 0 hat inCone > 0; 44 Körner insgesamt)
  - `staub: zur mitte heller` (inCone in der Kegelmitte > am Rand)
- [ ] **Step 2:** Rot. **Step 3:** Implementieren; `drawArena` ruft `drawHaze` nach dem Publikum vor der Absperrung. **Step 4:** Grün, Suite, tsc.
- [ ] **Step 5:** Commit `feat: dunst und staub im licht`.

### Task 3: Blitzlichter

**Files:** Modify `src/render/light.ts`, `src/ui/screens.ts`; Test `tests/light.test.ts`, `tests/ui-fight.test.ts`

**Interfaces:**
- Produces: `class Flashes { constructor(rand?: () => number); trigger(events: MatchEvent[], fill: number): void; step(dt?: number): void; get live(): number; get glow(): number; all(): { x: number; y: number; life: number }[]; draw(ctx): void; drawGlow(ctx): void }`.

- [ ] **Step 1: Tests**
  - `blitze: harter treffer blitzt, leichter nicht` (Stärke 4 → nach 12 Ticks ≥ 1 gesehen; Stärke 2 → 0)
  - `blitze: k.o. gibt ein gewitter` (≥ 10 Blitze über 60 Ticks)
  - `blitze: leere halle blitzt nicht, halbe halle weniger` (fill 0 → 0; fill 0.5 bei K.o. ≈ 6)
  - `blitze: nur in der menge` (alle x in [60, 1220], y in [410, 530])
  - `blitze: verglühen, in der zeitlupe langsamer` (nach 9 Ticks dt 1 erloschen; mit dt 1/3 noch da)
  - `blitze: hellen die halle auf, höchstens 0.18`
  - `kampf: sparring und szene ohne blitze` (FightScreen mit Szene: nach K.o. `flashCount` = 0)
- [ ] **Step 2:** Rot. **Step 3:** Implementieren; FightScreen ruft `trigger` in `handleEvents` (nur ohne Szene und nicht im Sparring) und `step(dt)` in `updateEffects` und in der Zeitlupe; zeichnet Blitze nach dem Publikum (in der Welt, vor den Kämpfern), den Schein über der Welt. Getter `flashCount` für Tests/E2E.
- [ ] **Step 4:** Grün, Suite, tsc. **Step 5:** Commit `feat: blitzlichter im publikum`.

### Task 4: Bewegungsunschärfe

**Files:** Create `src/render/motion/trail.ts`; Modify `src/ui/screens.ts`; Test `tests/trail.test.ts`

**Interfaces:**
- Produces: `type TipId = 'handN' | 'handF' | 'footN' | 'footF'`, `class Trails { push(side: Side, j: Joints): void; get(side: Side, tip: TipId): Vec[]; reset(): void }` (get liefert [] ohne Spur, sonst 3 Punkte von alt nach neu), `drawTrails(ctx, trails: Trails, side: Side, look: FigureLook): void`.

- [ ] **Step 1: Tests**
  - `spur: schnelle faust zieht eine spur` (Hand 20 px je Schritt → 3 Punkte)
  - `spur: langsame bewegung ohne spur` (5 px je Schritt → [])
  - `spur: sprung löscht die spur` (nach Sprung um 300 px → [])
  - `spur: zeichnet hinter der figur in hautfarbe` (drawTrails füllt mit Deckkraft 0.3)
- [ ] **Step 2:** Rot. **Step 3:** Implementieren; FightScreen schiebt in `captureFigures` (nur echte Schritte) die gelösten Gelenke hinein und zeichnet die Spuren vor jeder Figur.
- [ ] **Step 4:** Grün, Suite, tsc. **Step 5:** Commit `feat: wischspuren schneller schläge`.

### Task 5: Trefferstopp

**Files:** Modify `src/ui/screens.ts`; Test `tests/hitstop.test.ts`

**Interfaces:**
- Produces: `FightScreen.hitstop: number` (verbleibende Ticks, lesbar), `HITSTOP_HARD = 4`, `HITSTOP_BIG = 6`.

- [ ] **Step 1: Tests**
  - `trefferstopp: harter treffer hält 4 ticks an` (handleEvents mit Treffer Stärke 5 → m.tick steht 4 Ticks, dann weiter)
  - `trefferstopp: konter und niederschlag 6 ticks, leichter treffer keiner`
  - `trefferstopp: tipper im stillstand kommt danach an` (J im Stillstand gedrückt → nach dem Stillstand schlägt Kämpfer 0)
  - `trefferstopp: esc pausiert auch im stillstand`
  - `trefferstopp: k.o. ohne zusätzlichen stillstand` (Ereignisse mit Treffer und ko → hitstop 0)
- [ ] **Step 2:** Rot. **Step 3:** Implementieren nach Spec (`captureFigures` kehrt im Stillstand früh zurück; Zeichnen ohne Zwischenbild).
- [ ] **Step 4:** Grün, Suite, tsc. **Step 5:** Commit `feat: kurzer stillstand bei harten treffern`.

### Task 6: K.o.-Wiederholung

**Files:** Create `src/ui/replay.ts`; Modify `src/ui/screens.ts`, `tests/slowmo.test.ts`, `tests/e2e/week.mjs`; Test `tests/replay.test.ts`

**Interfaces:**
- Produces: `class Recorder { record(figs: RenderFigure[], looks: [FigureLook, FigureLook]): void; impact(x, y, strength, counter): void; clip(before: number, after: number): ReplayFrame[]; mark(): void }`, `replayView(frame: ReplayFrame, k: number): View & { tilt: number }`, `REPLAY_TICKS = 180`; FightScreen: `replaying: boolean`.

- [ ] **Step 1: Tests**
  - `wiederholung: nach k.o. vor dem ergebnis` (nach 150 Ticks replaying, Ergebnis nach 150 + 180)
  - `wiederholung: enter überspringt` (Enter in der Wiederholung → nächster Bildschirm)
  - `wiederholung: nicht bei entscheidung, sparring, szene, tko`
  - `wiederholung: aufzeichnung sind kopien` (Zustand nach dem Aufnehmen ändern → Aufnahme gleich)
  - `wiederholung: 60 schritte vorher, 30 danach, halb so schnell`
  - `wiederholung: kamera tief, nah und gekippt` (zoom ≥ 1.7, tilt 3°, Mitte beim Kopf des Getroffenen)
  - `slowmo.test` angepasst: K.o. → Ergebnis nach 150 + 180 Ticks
- [ ] **Step 2:** Rot. **Step 3:** Implementieren; das Weltzeichnen wird zu `drawWorld(ctx, view, figs, …)`, damit Kampf und Wiederholung dasselbe zeichnen. `week.mjs` wartet auf die Wiederholung und drückt Enter.
- [ ] **Step 4:** Grün, Suite, tsc. **Step 5:** Commit `feat: k.o.-wiederholung aus anderem blickwinkel`.

### Task 7: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung gegen `origin/main` (Stand, Clinch, Boden), abwechselnd, 1200 Bilder je Lauf, je mindestens 4 Läufe. Expected: Mittel ≤ main + 1 ms.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 15: Licht und Inszenierung“, Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5:** Commit `docs: Etappe 15 Licht und Inszenierung im README`.
