# Erster Abend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Geführter erster Abend mit dem Trainer (11 Schritte) nach dem Anlegen eines Kämpfers und aus dem Titelbild.

**Architecture:** `Lesson` erweitert `DrillBase` (generisch über die Id) in `src/drills/lesson.ts`; `LessonScreen` in `src/ui/lesson.ts`; Einbau in `CreateScreen.finish` und `TitleScreen`.

**Tech Stack:** TypeScript, Vitest, Canvas.

**Spec:** docs/superpowers/specs/2026-12-14-erster-abend-design.md

## Global Constraints

- Keine EP, nichts gespeichert, Spielbalance unverändert (tests/ai.test.ts unverändert).
- Keine neuen Abhängigkeiten, keine Bilddateien.

## Review Focus

- Jeder der sieben Stile kommt durch alle Schritte (Boxen: L ist Haken; Judo/BJJ/Ringen eigene Takedowns).
- Falscher Knopf (z. B. I beim Jab) verlässt den Stand nicht.
- Esc mitten im Clinch/Boden verlässt sauber.
- Bestehende E2E-Abläufe (Karriere, Woche) müssen den Abend überspringen können.
- Touch-Belegung wechselt am Ende auf Menü.

### Task 1: Lektion auf der Simulation

**Files:** Modify `src/drills/base.ts` (DrillBase<Id>), `src/drills/grappling.ts` (takedownResolving exportieren); Create `src/drills/lesson.ts`; Test `tests/lesson.test.ts`.

**Produces:** `type LessonStepId = 'walkIn'|'walkOut'|'block'|'jab'|'heavy'|'kick'|'sprawl'|'clinch'|'breakClinch'|'takedown'|'standUp'`; `class Lesson extends DrillBase<'lesson'> { step: LessonStepId|null; index: number; readonly steps: LessonStepId[]; progress: number; goal: number; task(): {text: string; keys: string}; }`, `LESSON_LINES`.

- [ ] Tests: Schrittfolge; Laufen; Blocken zählt nur geblockte Schläge des Trainers; Jab zählt nur J-Treffer, I tut nichts; Sprawl rechtzeitig zählt, zu spät → Boden und zurück; Clinch, Lösen, Takedown gelingt, Aufstehen; alle sieben Stile kommen mit einem Bot durch; niemand k. o.
- [ ] Commit „feat: erster abend als lektion“.

### Task 2: Bildschirm und Einbau

**Files:** Create `src/ui/lesson.ts`; Modify `src/ui/create.ts`, `src/ui/title.ts`, `tests/e2e/career.mjs`, `tests/e2e/week.mjs`; Test `tests/lesson-view.test.ts`; Create `tests/e2e/lesson.mjs`.

- [ ] Tests: zeichnen in jedem Schritt und am Ende; Aufgabe und Punkte sichtbar; Esc → zurück; Ende Enter → weiter; controls; neuer Kämpfer → LessonScreen, danach enter(); Titel hat ERSTER ABEND.
- [ ] E2E lesson.mjs: Titel → ERSTER ABEND → erste zwei Schritte mit Tasten → Esc zurück.
- [ ] Commit „feat: erster abend im spiel“.

### Task 3: Abschluss

- [ ] E2E alle grün; README „Etappe 23“; Build, veröffentlichen, push, Selbst-Review, main.
