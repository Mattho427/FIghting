# Gewichtsklassen und Kämpferinnen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drei Gewichtsklassen mit Wirkung im Kampf und im Bild, dazu Kämpferinnen.
**Architecture:** `src/sim/weightclass.ts` (Klassen, `classed(style, cls, female)`), Wirkung in `createMatchFromDefs`/`frames`/`regenStamina`; Körperform über `Outfit.body`/`Outfit.build` in `src/render/figure.ts`; Auswahl in SelectScreen, Anlegen, Kader.
**Tech Stack:** TypeScript, Vitest, Canvas.
**Spec:** docs/superpowers/specs/2026-12-16-gewichtsklassen-design.md

## Global Constraints
- ai.test-Schwellen unverändert. Keine Abhängigkeiten, keine Bilder. Perf ≤ +1 ms. Ohne Klasse/Körper exakt wie bisher (Karriere, alte Stände).

## Review Focus
- MITTEL gegen MITTEL (und ohne Klasse) rechnet exakt wie vorher.
- Alte Spielstände ohne `body` laden als Kämpfer; ein Stand mit `body: 'f'` lädt als Kämpferin.
- Stilwechsel beim Anlegen setzt das Aussehen zurück, darf aber den Körper nicht verlieren.
- Revanche und „zurück zur Auswahl“ behalten Klasse und Körper.
- Kämpferin in allen Posen (Boden, Clinch, Porträt) ohne Absturz.

---

### Task 1: Klassen in der Simulation
Dateien: `src/sim/weightclass.ts` (`WEIGHT_CLASSES`, `WeightClassId`, `classed(style, cls, female?)`), `src/sim/types.ts` (`StyleDef.weightKg?`, `Outfit.body?: 'f'`, `Outfit.build?`), `src/sim/match.ts`, `src/sim/fighter.ts`. Test: `tests/weightclass.test.ts`.
- [ ] Tests: Kennzahlen der Klassen; MITTEL gegen MITTEL = ohne Klasse (gleicher Kampfverlauf); schwer gegen leicht: weightEdge +0,15/−0,15, frames länger/kürzer, Regeneration langsamer/schneller; KI schwer gegen leicht gewinnt öfter (≥ 60 %), aber nicht immer.
- [ ] Umsetzen, Commit.

### Task 2: Körperbau und Kämpferin im Bild
Dateien: `src/render/figure.ts` (`bodyWidths(muscle, build, body)`, `torsoShape(outfit)`, Pferdeschwanz). Test: `tests/figure-body.test.ts`.
- [ ] Tests: Breiten je Klasse und Körper; Kämpferin: Schultern schmaler, Hüfte breiter als Kämpfer; Pferdeschwanz zeichnet zusätzliche Wege; alle Posen (POSES, PAIRS) mit Kämpferin ohne Fehler und mit endlichen Werten.
- [ ] Umsetzen, Commit.

### Task 3: Auswahl, Anlegen, Kader
Dateien: `src/ui/screens.ts` (SelectScreen Q/E/F, `quickSetup(..., extra)`), `src/ui/modes.ts`, `src/modes/tournament.ts`, `src/progress/profile.ts` (`Appearance.body`), `src/progress/types.ts`, `src/ui/create.ts` (Schritt „Körper“), `src/career/roster.ts`, Spielstand, E2E career/week. Test: `tests/weightclass-ui.test.ts`.
- [ ] Tests: Q/E/F ändern Klasse/Körper der wählenden Seite und landen im Kampf; Revanche behält sie; Turniergegner in deiner Klasse; Anlegen mit Körper „Kämpferin“, Stilwechsel behält ihn, Speichern/Laden; alter Stand ohne body → Kämpfer; Kader-Frauen sind Kämpferinnen.
- [ ] Umsetzen, Commit.

### Task 4: Abschluss
- [ ] Perf gegen main, E2E alle, Sichtprüfung, README, Build, Veröffentlichen, Push, Review, main.
