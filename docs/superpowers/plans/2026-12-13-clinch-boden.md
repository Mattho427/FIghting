# Etappe 13: Clinch und Boden – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Im Clinch um die Innenposition kämpfen (Pummeln) und am Boden Gewicht verlagern; beides verändert die Chancen der bestehenden Aktionen.

**Architecture:** Zwei Zähler in bestehenden Zuständen: `ClinchState.control` (in `src/sim/grapple.ts`) und `GroundState.weight` (in `src/sim/ground.ts`). Die KI (`src/ai/ai.ts`) nutzt beide. Anzeige: Balken und Hinweise in `src/render/hud.ts`, Posen in `src/render/animator.ts`.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest, Canvas 2D, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-clinch-boden-design.md`

## Global Constraints

- **Bestimmtheit:** Zufall in der Simulation nur über `random(m.rng)`. Pummeln und Gewicht nutzen keinen Zufall.
- **Nicht leichter:** `tests/ai.test.ts` bleibt grün, ohne die Schwellen zu lockern.
- **Übungen** (`tests/drills-*.test.ts`) bleiben grün. Chancen bleiben zwischen 0,02 und 0,98.
- **Keine neuen Abhängigkeiten,** keine Bilddateien, keine neue Taste. Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main` (1200 Bilder je Lauf, abwechselnd).
- **Testbefehl:** `npx vitest run && npx tsc --noEmit`.
- **Commits** enden mit:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
  ```

## Review Focus

1. **Pummeln während einer laufenden Aktion** (Schlag, Takedown): wirkt nicht und kostet nichts. → Test in Task 1.
2. **Clinch an der Arenagrenze:** Das Wandern hört an der Grenze auf, niemand steht außerhalb (`ARENA_LEFT`/`ARENA_RIGHT`). → Test in Task 1.
3. **Positionswechsel, auch Sweep mit Rollentausch:** `weight` springt auf den Grundwert der neuen Position, der Vorteil zählt danach aus der neuen Rolle. → Test in Task 2.
4. **Nur halten, nichts tun:** Der Ringrichter trennt bzw. holt hoch wie bisher. → Tests in Task 1 und Task 2.
5. **Gleiche Saat, gleiche Eingaben:** gleicher Kampf, auch mit Pummeln und Gewicht. → Test in Task 3.

---

### Task 1: Clinch – Griffkampf um die Innenposition

**Files:**
- Modify: `src/sim/types.ts`, `src/sim/grapple.ts`
- Test: `tests/clinch-control.test.ts`

**Interfaces:**
- Produces:
  - `ClinchState.control: number` (−100..100, + = Seite 0 innen)
  - `ClinchState.pummelCd: [number, number]` (Ticks bis zum nächsten Pummeln)
  - `ClinchState.pummelAt: [number, number]` (Tick des letzten Pummelns, −1 nie; fürs Bild)
  - `MatchEventType` += `'inside'`
  - `export function controlOf(m: Match, side: Side): number` (−1..1, eigene Sicht; 0 ohne Clinch)
  - `export const INSIDE = 50`
  - `enterClinch(m: Match, by?: Side)`: `by` beginnt mit 20 für sich
  - `takedownChance(att, def, tdef, defended, ctrl = 0)`
  - `clinchBreakHold(f, opp, ctrl = 0)`

- [ ] **Step 1: Tests:**
  - `clinch: richtung gegner tippen schiebt control zu sich` (Seite 0 tippt nach rechts → control > 0; Höhe `14 × (0,6 + clinch/125)` bei voller Ausdauer)
  - `clinch: nach dem pummeln 12 ticks pause` (zweites Tippen nach 5 Ticks wirkt nicht)
  - `clinch: pummeln kostet 2 ausdauer`
  - `clinch: wer den clinch eröffnet, beginnt mit 20`
  - `clinch: pummeln während eines schlags wirkt nicht` (Review Focus 1)
  - `clinch: control geht ohne pummeln langsam zur mitte`
  - `clinch: innenposition gibt einmal 1 punkt und das ereignis inside`
  - `clinch: innen trifft härter` (gleicher Knieschlag, control +80 gegen −80: mehr Schaden)
  - `clinch: innen wirft leichter` (`takedownChance` mit ctrl 1 > ctrl 0 > ctrl −1)
  - `clinch: kontrolliert braucht länger zum lösen`
  - `clinch: innenposition schiebt in die seile und hört an der grenze auf` (Review Focus 2)
  - `clinch: nur pummeln – der ringrichter trennt nach CLINCH_IDLE_BREAK` (Review Focus 4)
- [ ] **Step 2:** `npx vitest run tests/clinch-control.test.ts` Expected: FAIL.
- [ ] **Step 3:** Umsetzen nach Spec Ziel 1. Pummeln vor der Schlag-/Griffprüfung in `stepClinch`, nur bei `isActionable` und `idle`/`block`. Wandern verschiebt `anchorX` innerhalb `[ARENA_LEFT + CLINCH_DISTANCE/2, ARENA_RIGHT − CLINCH_DISTANCE/2]`.
- [ ] **Step 4:** Ganze Suite und tsc grün.
- [ ] **Step 5: Commit** `feat: griffkampf um die innenposition im clinch`.

### Task 2: Boden – Gewicht verlagern

**Files:**
- Modify: `src/sim/types.ts`, `src/sim/ground.ts`
- Test: `tests/ground-weight.test.ts`

**Interfaces:**
- Produces:
  - `GroundState.weight: number` (−100..100, + = oben Druck)
  - `PositionDef.settle: number` (Grundwert; Werte aus der Spec-Tabelle)
  - `export function advantageOf(g: GroundState, side: Side): number` (−1..1)
  - `groundSuccessChance(kind, att, def, defended, attIsTop, adv = 0)`
  - `actionWindow(kind, att, def, attIsTop, adv = 0)`

- [ ] **Step 1: Tests:**
  - `boden: oben a/d halten baut druck auf` (Rate `0,9 × (0,5 + groundOffense/100)` je Tick)
  - `boden: unten a/d halten schafft raum`
  - `boden: halten beide, verrechnet es sich`
  - `boden: ohne eingabe läuft weight zum grundwert`
  - `boden: halten kostet ausdauer`
  - `boden: vorteil hebt die chance, nachteil senkt sie` (Werte aus der Spec, Grenzen 0,3/0,98 und 0,02/0,35)
  - `boden: mit vorteil ist das fenster kürzer, mindestens 12`
  - `boden: nach pass, sweep und befreien springt weight auf den grundwert der neuen position` (Sweep: neue Rolle, Review Focus 3)
  - `boden: bodenschläge mit druck härter`
  - `boden: nur halten – der ringrichter holt hoch` (Review Focus 4)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen nach Spec Ziel 2. Gewicht zählt nur für Kämpfer ohne eigene laufende Aktion (`pending.by`/`strike.by`).
- [ ] **Step 4:** Ganze Suite und tsc grün; bestehende Boden-Tests, deren Erwartung auf 0,88 ohne Vorteil fußt, an die Spec anpassen (Ruling).
- [ ] **Step 5: Commit** `feat: gewicht verlagern am boden`.

### Task 3: KI

**Files:**
- Modify: `src/ai/ai.ts`
- Test: `tests/ai-grapple.test.ts`

**Interfaces:**
- Consumes: `controlOf`, `INSIDE` (Task 1), `advantageOf` (Task 2).

- [ ] **Step 1: Tests:**
  - `ki: pummelt im clinch` (über 300 Ticks Clinch mindestens ein Pummeln der KI; ein Ringer öfter als ein Boxer)
  - `ki: hält am boden gewicht` (Ringer-KI oben: weight steigt über den Grundwert)
  - `ki: wartet am boden auf vorteil` (Pass-Versuche geschehen im Mittel bei höherem weight als dem Grundwert)
  - `ki: gleiche saat, gleiche eingaben → gleicher kampf` (zwei KI-Kämpfe gleich bis zum Ende, inkl. `control`/`weight`-Verlauf; Review Focus 5)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen nach Spec Ziel 3.
- [ ] **Step 4:** Ganze Suite grün, insbesondere `tests/ai.test.ts` ohne gelockerte Schwellen. Ausgang von 300 KI-Kämpfen (KO/TKO/Sub/Entscheidung) vor und nach notieren.
- [ ] **Step 5: Commit** `feat: ki kämpft um innenposition und gewicht`.

### Task 4: Anzeige

**Files:**
- Modify: `src/render/hud.ts`, `src/render/animator.ts`
- Test: `tests/grapple-view.test.ts`, bestehende `tests/hud-hints.test.ts`

- [ ] **Step 1: Tests:**
  - `anzeige: clinch-balken zeigt innen: du ab 50` (Text „INNEN: DU“ / „INNEN: GEGNER“; darunter kein Text)
  - `anzeige: druck-balken am boden` (Texte „RAUM“ und „DRUCK“)
  - `hinweise: clinch nennt innenposition mit der taste zum gegner`, `hinweise: boden nennt druck bzw. hüfte raus`
  - `figuren: innen hat die arme höher als außen` (Animator: Hände des Kontrollierenden höher als die des Kontrollierten)
  - `figuren: druck senkt die hüfte des oberen`
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen nach Spec Ziel 4.
- [ ] **Step 4:** Ganze Suite grün. Sichtprüfung: Kontaktbogen Clinch (control −80, 0, +80, Pummeln) und Boden (weight −80, 0, +80).
- [ ] **Step 5: Commit** `feat: innenposition und druck im bild`.

### Task 5: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung gegen `origin/main`, abwechselnd, 1200 Bilder je Lauf, je mindestens 4 Läufe. Expected: Mittel ≤ main + 1 ms.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 13: Clinch und Boden“, Steuerung (D/A tippen im Clinch, A/D halten am Boden), Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5: Commit** `docs: Etappe 13 Clinch und Boden im README`.
