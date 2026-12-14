# Grafik-Realismus Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Volumen/Licht, Haut und Muskeln sowie Treffer-Details (Stauchung, Nebel, Blut am Glied) für die Kämpfer.

**Architecture:** Reine Hilfsfunktionen in `body.ts`/`figure.ts`/`fx.ts`, Zustand in `FigureState`, Anschluss in `screens.ts`.

**Tech Stack:** TypeScript, Canvas 2D, Vitest.

**Spec:** docs/superpowers/specs/2026-12-14-grafik-realismus-design.md

## Global Constraints
- Keine neuen Abhängigkeiten, keine Bilddateien, kein `ctx.filter`.
- Zeichenzeit höchstens +1 ms gegenüber main.
- Ohne `look.state` (Gym, Stadt, Spind) keine zustandsabhängigen Effekte.
- tests/ai.test.ts-Schwellen bleiben unverändert.

## Review Focus
- Gespiegelte Figur (mirror −1): Stauchung und Lichtkante zeigen in die richtige Richtung → Test in Task 3.
- Liegende Figur (Boden): Lichtkante bleibt oben (litFill nimmt die nach oben zeigende Normale) → abgedeckt durch bestehende `up`-Logik, Test in Task 1.
- Neuer Kampf nach einem blutigen: Blut an der Faust ist weg → Test in Task 5.
- Pause / gleicher Tick zweimal: Stauchung und Blut zählen ein Ereignis nur einmal → Test in Task 3.
- Runde 1 bei voller Ausdauer: trocken wie bisher → Test in Task 2.

---

### Task 1: Licht
**Files:** Modify `src/render/body.ts`, `src/render/figure.ts`; Test `tests/figure-light.test.ts`
**Produces:** `lightStops(base: string): [number, string][]`
- [ ] Test: 5 Stopps; Stopp 0 heller als die Basis, Kernschatten dunkler als das Rücklicht, Rücklicht dunkler als die Basis; `litFill` setzt genau diese Stopps (fakeCtx-Gradient); liegendes Glied: Stopp 0 liegt oben (kleineres y).
- [ ] Implement, Rumpf- und Kopfverlauf auf `lightStops` umstellen, Kinnschatten am Hals.
- [ ] Commit.

### Task 2: Haut
**Files:** Modify `src/render/figure.ts`, `src/ui/screens.ts`; Test `tests/figure-skin.test.ts`
**Produces:** `fightLook(f, round = 1)`, `flushed(skin: string, flush: number): string`, `definition(muscle: number, tense: number): number`
- [ ] Test: fightLook Runde 1 volle Ausdauer → sweat 0; Runde 3 → 0.36; Runde 9 → 0.6; Ausdauer-Nässe gewinnt, wenn größer. flushed(x, 0) === x, flush 1 röter (R steigt relativ zu G). definition(0, 1) = 0, wächst mit Muskeln und Anspannung. Mit state und effort 1 ist die Hautfarbe anders als ohne state; ohne state gleich wie bisher. Muskel 100 zeichnet mehr Linien als Muskel 0.
- [ ] Implement; screens übergibt `m.round`.
- [ ] Commit.

### Task 3: Gesicht staucht
**Files:** Modify `src/render/motion/figureState.ts`, `src/render/figure.ts`; Test `tests/figure-squash.test.ts`
**Produces:** `FigureState.squash: number`, `squashAt(amp: number, t: number): number`
- [ ] Test: squashAt(1,0) = 1, wechselt das Vorzeichen, |squashAt(1, 40)| = 0; Kopftreffer Stärke 8 → squash > 0.5 im selben Tick; Körpertreffer → 0; gleicher Tick zweimal update → keine zweite Anregung; drawHead mit squash ≠ 0 ruft `transform` auf, ohne nicht.
- [ ] Implement.
- [ ] Commit.

### Task 4: Schweißnebel
**Files:** Modify `src/render/fx.ts`, `src/ui/screens.ts`; Test `tests/fx.test.ts`
**Produces:** `Fx.mist(x, y, dir: 1 | -1, strength: number)`, `Fx.mistCount`
- [ ] Test: Stärke 4 → 7 Wolken, fliegen in dir; nach 22 Ticks alle weg; nie mehr als 40.
- [ ] Implement, in screens bei Kopf/Körper-Treffern ab Stärke 3 auslösen, in `draw` zeichnen.
- [ ] Commit.

### Task 5: Blut am Glied
**Files:** Modify `src/render/motion/figureState.ts`, `src/render/figure.ts`; Test `tests/figure-gore.test.ts`
**Produces:** `FigureState.gore: { handN; handF; footN; footF }`
- [ ] Test: Kopftreffer mit fArmN gegen Gegner mit Cut → gore.handN 0.5; ohne Cut und schwach → 0; Tritt shinF → footF; neuer Match → 0; Zeichnen mit gore.handN 1 füllt eine Blutfarbe, die ohne fehlt.
- [ ] Implement.
- [ ] Commit.

### Task 6: Abschluss
- [ ] Perf gegen main, E2E alle, Sichtprüfung, README „## Etappe 25“ und Spec-Link, Build, Veröffentlichen, Push.
