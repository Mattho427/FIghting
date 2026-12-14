# Raumtiefe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kämpfer haben eine Tiefe im Ring und eine Blicklinie; Seitschritt (Leertaste + W/S), Winkel, Bogen- gegen gerade Schläge, Flanke durch die Deckung; die KI nutzt es; das Bild zeigt die Tiefe.

**Architecture:** `Fighter.z`/`Fighter.aim` in der Simulation (neues Modul `src/sim/depth.ts` für Linie, Eindrehen, Seitschritt), eingebunden in `standup.ts`, `grapple.ts`, `ground.ts`, `outcome.ts`. KI in `src/ai/ai.ts`. Bild: `RenderFigure.z`, Tiefen-Transform um den Fußpunkt in `FightScreen.drawWorld`, Kamera folgt.

**Tech Stack:** TypeScript, Vitest, Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-14-raumtiefe-design.md`

## Global Constraints

- Keine neuen Abhängigkeiten, keine Bilddateien, keine neue Taste, kein `ctx.filter`.
- `tests/ai.test.ts` bleibt grün ohne gelockerte Schwellen.
- W allein: Auslage/Herausdrehen; S allein: Ducken; Leertaste allein: Block/Sprawl – unverändert.
- Leistung: Mittel ≤ `origin/main` + 1 ms (Stand, Clinch, Boden; 1200 Bilder, je ≥ 4 Läufe abwechselnd).
- Werte: `RING_DEPTH = 44`, `LINE_STRAIGHT = 14`, `LINE_ARC = 44`, `GUARD_LINE = 18`, `SIDESTEP = 36`, Seitschritt `frames(f, 12)`, Ausdauer 3, `turnRate = 1 + footwork/100 · 1.5`, Gehen zum Gegner `0.35 · walkSpeed` in der Tiefe, Bild `dy = −z`, `s = 1 − z · 0.0022`, Ringrichter auf `RING_DEPTH + 6`.

## Review Focus

1. **Seitschritt an der Ringkante:** bei `z = ±44` in Richtung Kante bewegt er sich nicht weiter, kostet trotzdem Ausdauer und verwundbare Zeit (kein Ausweichen gratis). → Test in Task 2.
2. **Leertaste gehalten + W während eines Sprawls:** Sprawl zählt weiter über `blockPressedAt`; W löst keinen Auslagenwechsel aus, solange die Leertaste gehalten ist. → Test in Task 2.
3. **Übergänge Clinch/Boden ↔ Stand mit Tiefenunterschied:** Nach dem Lösen stehen beide auf derselben Tiefe und schauen sich an; keine sofort vorbeigehenden Schläge. → Test in Task 1.
4. **Neue Runde nach Seitschritten:** `z = aim = 0`. → Test in Task 1.
5. **Bildreihenfolge im Clinch (mehrere Teile je Seite) und in der Wiederholung:** gleiche Tiefe → bisherige Reihenfolge bleibt. → Test in Task 4.

---

### Task 1: Tiefe, Linie, Eindrehen

**Files:**
- Create: `src/sim/depth.ts`
- Modify: `src/sim/types.ts`, `src/sim/fighter.ts`, `src/sim/constants.ts`, `src/sim/styles/common.ts`, `src/sim/standup.ts`, `src/sim/grapple.ts`, `src/sim/ground.ts`, `src/sim/outcome.ts`, `src/sim/submission.ts` (falls nötig)
- Test: `tests/ring-depth.test.ts`

**Interfaces:**
- Produces: `Fighter.z: number`, `Fighter.aim: number`, `MoveDef.arc?: boolean`; in `depth.ts`: `RING_DEPTH`, `LINE_STRAIGHT`, `LINE_ARC`, `GUARD_LINE`, `planeDist(a: Fighter, b: Fighter): number`, `offLine(att: Fighter, def: Fighter): number` (= `|def.z − att.aim|`), `lineFor(move: MoveDef): number`, `turnRate(f: Fighter): number`, `turnToward(f: Fighter, opp: Fighter): void` (nur in drehfähigen Aktionen), `clampZ(z: number): number`, `alignDepth(m: Match, z: number): void` (beide z und aim auf z).

- [ ] **Step 1: Tests schreiben** (`tests/ring-depth.test.ts`):
  - `neue kämpfer stehen auf tiefe 0 und schauen auf 0`
  - `bogenschläge sind markiert, gerade nicht` (hook, bodyHook, overhand, roundhouse, lowKick, elbow: `arc === true`; jab, cross, uppercut, teep, knee: falsy; abgeleitete Stilschläge erben)
  - `gerader schlag geht neben der linie vorbei` (Verteidiger `z = 20`, Angreifer `aim = 0`, Jab in Reichweite → kein Treffer, Ereignis `whiff` mit Text `VORBEI`, Gesundheit unverändert)
  - `bogenschlag trifft auch neben der linie` (gleich, Haken → Treffer)
  - `reichweite misst in der ebene` (dx 90, dz 40, Jab mit Reichweite 96, `aim = z` des Gegners → kein Treffer; dz 0 → Treffer)
  - `eindrehen mit der beinarbeit` (Footwork 0 → 1 px/Tick, 100 → 2.5; im Schlag kein Drehen)
  - `deckung aus der flanke hält nicht` (Verteidiger blockt, `aim` 0, Angreifer `z = 30`, `aim = Verteidiger.z`, Bogenschlag → ungeblockt, Text `FLANKE!`)
  - `auf den gegner zugehen schneidet den winkel ab` (z wandert um 0.35·walkSpeed je Tick; rückwärts nicht)
  - `clinch und boden: gemeinsame tiefe` (Eintritt mit z −30/+30 → beide 0 nach `enterClinch`; nach Lösen gleiche Tiefe, aim = z)
  - `neue runde: tiefe und blick zurück auf 0`
- [ ] **Step 2:** `npx vitest run tests/ring-depth.test.ts` → FAIL (Felder fehlen).
- [ ] **Step 3:** Implementieren wie Spec „Was entschieden ist“; `resolveStrike` prüft `planeDist` und `offLine` (nicht im Clinch), Deckung mit `GUARD_LINE`; Griffe und Nachsetzen messen `planeDist`; `stepDistance` dreht am Ende jedes Ticks beide ein und begrenzt z.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → alles grün (inkl. `ai.test.ts`).
- [ ] **Step 5:** Commit `feat: tiefe im ring, blicklinie, bogen- und gerade schläge`.

### Task 2: Seitschritt

**Files:**
- Modify: `src/sim/types.ts` (Aktion `sidestep`), `src/sim/depth.ts`, `src/sim/standup.ts`
- Test: `tests/ring-depth.test.ts` (ergänzt)

**Interfaces:**
- Consumes: Task 1.
- Produces: `FighterAction` `{ kind: 'sidestep'; dir: 1 | -1; frame: number; total: number }`, `SIDESTEP = 36`, `SIDESTEP_STAMINA = 3`, `startSidestep(f: Fighter, dir: 1 | -1): void`, `tickSidestep(f: Fighter, opp: Fighter): void`, `wantsSidestep(i: Intent): 0 | 1 | -1` (Leertaste gehalten und W → +1, S → −1, sonst 0).

- [ ] **Step 1: Tests:**
  - `leertaste + w tritt nach hinten, + s nach vorn` (über `stepDistance` mit Intents; nach `total` Ticks `z ≈ ±36`, Ausdauer −3·Effizienz)
  - `w allein wechselt weiter die auslage, s allein duckt, leertaste allein blockt`
  - `seitschritt an der ringkante bleibt an der kante` (z = 44, Schritt nach hinten → z bleibt 44, Aktion läuft trotzdem)
  - `nach dem seitschritt schaut man auf den gegner` (aim = z des Gegners)
  - `seitschritt weicht geraden schlägen aus` (Jab startet, Verteidiger tritt zur Seite → Text `SEITSCHRITT`)
  - `bogenschlag erwischt den seitschritt als konter` (Ereignis `counter`)
  - `sprawl mit gehaltener leertaste geht weiter` (Shoot des Gegners, Leertaste gedrückt dann W → Sprawl zählt, kein Auslagenwechsel)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementieren; `isActionable`/`isVulnerable` behandeln `sidestep` (nicht handlungsfähig, verwundbar); in `stepDistance` Seitschritt vor Footwork prüfen.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → grün.
- [ ] **Step 5:** Commit `feat: seitschritt mit leertaste und w/s`.

### Task 3: KI

**Files:**
- Modify: `src/ai/ai.ts`
- Test: `tests/ai-ring-depth.test.ts`

**Interfaces:**
- Consumes: Task 1–2 (`offLine`, `lineFor`, `wantsSidestep`-Belegung: KI hält `block` und drückt `up`/`down`).

- [ ] **Step 1: Tests:**
  - `ki tritt gegen gerade schläge zur seite, mit guter beinarbeit öfter` (über viele Jabs zählen; footwork 90 > footwork 20 und > 0)
  - `ki tritt nicht gegen bogenschläge zur seite`
  - `ki schlägt keinen geraden schlag neben der linie` (Gegner bei z 30, KI aim 0 → nur Bogenschläge oder keine)
  - `ki antwortet auf seitschritte mit bogenschlägen` (Gegner im Seitschritt in Reichweite → Bogenschlag in ≥ 20 % von 100 Versuchen)
  - `ki-eingaben bleiben gültig` (bestehender Test deckt es; zusätzlich: Seitschritt nur mit gehaltener Leertaste)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementieren wie Spec (KI-Abschnitt); Wahrscheinlichkeiten so abstimmen, dass `tests/ai.test.ts` ohne Änderung grün bleibt.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → grün.
- [ ] **Step 5:** Commit `feat: ki nutzt seitschritt und winkel`.

### Task 4: Bild

**Files:**
- Create: `src/render/depth.ts`
- Modify: `src/render/animator.ts` (RenderFigure.z, Pose `sidestep`), `src/render/motion/blend.ts`, `src/render/camera.ts`, `src/ui/screens.ts` (drawWorld, fx-Höhe, Ringrichter), `src/ui/replay.ts`
- Test: `tests/ring-depth-view.test.ts`

**Interfaces:**
- Produces: `depthOf(z: number): { dy: number; s: number }`, `withDepth(ctx, x: number, z: number, draw: () => void): void`, `byDepth<T extends { z: number }>(figs: T[]): T[]` (stabil, hinten zuerst), `REFEREE_Z = RING_DEPTH + 6`.

- [ ] **Step 1: Tests:**
  - `tiefe: hinten höher und kleiner, vorn tiefer und größer` (`depthOf(44)`: dy −44, s 1 − 0.0968; `depthOf(-44)`: dy 44)
  - `reihenfolge: hinten zuerst, gleiche tiefe bleibt in der reihenfolge`
  - `renderfigur trägt die tiefe und wird gemischt` (blendFigures mischt z linear)
  - `kamera folgt der tiefe` (beide z = 40 → cy kleiner als bei z = 0)
  - `kampfbild: hinterer kämpfer zuerst gezeichnet` (FightScreen mit z 40/−40, fakeCtx zeichnet; Reihenfolge über Aufrufprotokoll von `translate`/`scale` oder Hilfszähler)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementieren; Schatten, Lampenschatten, Spuren innerhalb von `withDepth`; Treffer-Effekte `hy + depthOf(def.z).dy`; Wiederholung zielt auf versetzten Kopf.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → grün; Sichtprüfung im Browser (Screenshot mit z 40/−40).
- [ ] **Step 5:** Commit `feat: kämpfer in der tiefe gezeichnet`.

### Task 5: Anzeige

**Files:**
- Modify: `src/render/hud.ts` (controlHints), `src/ui/screens.ts` (Einblendungen falls nötig)
- Test: `tests/hud.test.ts` oder bestehender Hinweis-Test

- [ ] **Step 1: Tests:** `tastenleiste im stand zeigt seitschritt`; `einblendung seitschritt und flanke` (Ereignistexte erscheinen als Popup).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** `npx vitest run && npx tsc --noEmit` → grün; Tastenleiste im Browser passt in die Breite.
- [ ] **Step 5:** Commit `feat: seitschritt in der tastenleiste`.

### Task 6: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung gegen `origin/main` (Stand, Clinch, Boden), abwechselnd, 1200 Bilder je Lauf, je mindestens 4 Läufe. Expected: Mittel ≤ main + 1 ms.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 16: Raumtiefe“, Steuerung (Taktik: Leertaste + W/S Seitschritt), Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5:** Commit `docs: Etappe 16 Raumtiefe im README`.
