# Körperphysik Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ragdoll-Sturz, Treffer-IK, Gewicht/Rückstoß und Pendel-Nachschwingen – nur in der Darstellung.

**Architecture:** neue Module in `src/render/motion/` (ragdoll.ts, reach.ts, dangle.ts), eingebaut im `Animator`; Zeichnen liest Pendelwinkel aus `FigureState`.

**Tech Stack:** TypeScript, Vitest, Canvas 2D.

**Spec:** docs/superpowers/specs/2026-12-14-koerperphysik-design.md

## Global Constraints

- Simulation unverändert; `tests/ai.test.ts` unverändert grün.
- Keine Zufallszahlen in der Darstellungsphysik.
- ≤ 30° je Tick je Glied außerhalb von Treffer-Ticks.
- ≤ 1 ms mehr je Bild als main.

## Review Focus

- K.o. am Boden oder im Clinch: keine Ragdoll, die Figur bleibt in der Bodenhaltung.
- Treffer-IK bei Linksauslage und gespiegelten Kämpfern (mirror −1).
- Ragdoll nahe am Ringrand oder in den Seilen: keine NaN, keine Figur unter dem Boden.
- Niederschlag mit Nachsetzen (followDown) mitten im Sturz.
- K.o.-Wiederholung zeigt den Ragdoll-Sturz.

### Task 1: Ragdoll

**Files:** Create `src/render/motion/ragdoll.ts`; Modify `src/render/animator.ts`; Test `tests/ragdoll.test.ts`.

**Produces:** `class Ragdoll { constructor(pose: Pose, hit: { cls: HitClass; strength: number } | null); step(): void; pose(): Pose; readonly resting: boolean }` (Posen-Raum: x nach vorn, Boden y = 0).

- [ ] Tests: Knochenlängen bleiben, kommt liegend zur Ruhe, Gerade → nach hinten, Lowkick anders, deterministisch, ≤ 28° je Tick, Animator nutzt sie beim Niederschlag und K.o., nicht am Boden.
- [ ] Commit „feat: ragdoll beim niederschlag und k.o.“.

### Task 2: Treffer-IK und Clinch-Hände

**Files:** Create `src/render/motion/reach.ts`; Modify `src/render/animator.ts`; Test `tests/reach.test.ts`.

**Produces:** `twoBone(root: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1): { a1: number; a2: number }` (Grad, Posen-Raum); `reachWeight(frame, startup, active, total): number`.

- [ ] Tests: twoBone erreicht erreichbare Ziele genau, unerreichbare gestreckt; Jab im Treffer: Faust an der Kopfoberfläche (±8 px), auch gespiegelt; Ellbogen unverändert; außerhalb des Schlags unverändert; Clinch innen: Hände am Nacken.
- [ ] Commit „feat: faust und fuß treffen das ziel, hände im clinch am nacken“.

### Task 3: Gewicht und Rückstoß

**Files:** Modify `src/render/motion/strike.ts`, `src/render/animator.ts`; Test `tests/weight.test.ts`.

- [ ] Tests: Cross schiebt das Becken weiter vor als Jab; harter Treffer verschiebt den gezeigten Anker vom Angreifer weg, stärker = weiter, Block weniger, klingt ab (< 0,5 px nach 40 Ticks), höchstens 16 px; nicht im Clinch.
- [ ] Commit „feat: gewicht im schlag und rückstoß beim treffer“.

### Task 4: Nachschwingen

**Files:** Create `src/render/motion/dangle.ts`; Modify `src/render/motion/figureState.ts`, `src/render/animator.ts`, `src/render/accessories.ts`, `src/render/figure.ts`; Test `tests/dangle.test.ts`.

**Produces:** `class Dangle { angle: number; step(ax: number, ay: number): void }`; `FigureState.swing: { hair: number; belt: number }`.

- [ ] Tests: in Ruhe bleibt es bei 0; Ruck nach vorn → schwingt nach hinten und beruhigt sich; begrenzt; Animator: nach Laufen/Treffer schwingt es; Zeichnen mit Schwung ohne Fehler und anders als ohne.
- [ ] Commit „feat: pferdeschwanz und gürtel schwingen nach“.

### Task 5: Abschluss

- [ ] Leistung gegen main, E2E alle, Sichtprüfung (Sturz, Treffer), README „Etappe 24“, Build, veröffentlichen, push, Selbst-Review, main.
