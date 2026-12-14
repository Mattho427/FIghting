# Steuerung für Handy und Controller Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Touch-Bedienelemente und Gamepad, die Tastendrücke erzeugen.

**Architecture:** `src/core/virtualkeys.ts` (Quellen → Tastatur-Ereignisse), `src/core/pad.ts` (Gamepad-Zustand → Tasten), `src/ui/touch.ts` (Bedienelemente, Finger → Tasten, Zeichnen), `Screen.controls`, Einbau in `src/main.ts`, `index.html` (touch-action, verstecktes Eingabefeld).

**Tech Stack:** TypeScript, Canvas 2D, Pointer/Touch-Ereignisse, Gamepad-API, Vitest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-14-touch-controller-design.md

## Global Constraints

- Tastatur und Maus unverändert; keine neuen Abhängigkeiten oder Bilddateien.
- Virtuelle Tasten tragen `key` = Tasten-Code (nie ein einzelnes Zeichen), damit sie nicht ins Namensfeld tippen.

## Review Focus

- Finger verlässt das Steuerkreuz während des Haltens: Richtung bleibt, bis er loslässt; Loslassen löst immer alle Tasten des Fingers.
- Belegungswechsel mit gehaltenem Knopf: kein ungewollter Druck im neuen Bildschirm.
- Zwei Quellen halten dieselbe Taste (Touch + Pad): erst wenn beide loslassen, kommt keyup.
- Pause per Touch/Start und Weiterspielen: Pause-Knopf und Esc.
- Hochkant-Hinweis nur im Touch-Modus.

---

### Task 1: Virtuelle Tasten und Gamepad

**Files:** Create `src/core/virtualkeys.ts`, `src/core/pad.ts`; Test `tests/virtualkeys.test.ts`.

**Produces:** `class VirtualKeys { constructor(target: EventTarget); sync(source: string, codes: Iterable<string>): void; releaseAll(): void }`; `type ControlMode = 'action' | 'menu'`; `interface PadState { buttons: boolean[]; axes: number[] }`; `class PadMapper { codes(pad: PadState | null, mode: ControlMode): Set<string> }`; `textKeys(inputType: string, data: string | null): { code: string; key: string }[]`.

- [ ] Tests: sync schickt keydown/keyup nur bei Änderung, KeyboardInput sieht gehaltene Richtung und Tipper; zwei Quellen dieselbe Taste; key ist nie ein Einzelzeichen; Pad-Belegung Aktion/Menü wie Spezifikation; Stick über 0,5 = Richtung; Belegungswechsel sperrt gehaltene Knöpfe bis zum Loslassen; null-Pad → leer; textKeys: Zeichen → key = Zeichen, Löschen → Backspace.
- [ ] Rot, umsetzen, grün; Commit „feat: virtuelle tasten und gamepad-belegung“.

### Task 2: Touch-Bedienelemente und Einbau

**Files:** Create `src/ui/touch.ts`; Modify `src/ui/screens.ts` (Screen.controls, FightScreen), `src/ui/drill.ts`, `src/ui/fitness.ts`, `src/main.ts`, `index.html`; Test `tests/touch.test.ts`; Create `tests/e2e/controls.mjs`.

**Consumes:** Task 1. **Produces:** `class TouchControls { layout(mode, extras): Control[]; down(id, x, y, mode, extras): boolean /* auf einem Element? */; move(id, x, y); up(id); codes(): Set<string>; draw(ctx, mode, extras) }`, `dpadCodes(dx, dy, r): string[]`.

- [ ] Tests: dpadCodes 8 Richtungen + Totzone; Finger auf LEICHT hält KeyJ bis up; Gleiten über das Steuerkreuz wechselt Richtung, Verlassen hält die letzte; zwei Finger; Tipp daneben → false; Menü-Belegung hat OK/ZURÜCK/TON, PLAN nur mit extras.plan, TASTATUR nur mit extras.keyboard; Zeichnen ohne Fehler; controls: FightScreen action/menu bei Pause, Drill run → action, Fitness lift/run → action.
- [ ] main: touchstart/move/end (passive: false, preventDefault), Touch-Modus, VirtualKeys-Sync, Tipp außerhalb → click, Tastatur-Knopf fokussiert verstecktes Eingabefeld, Pad-Abfrage je Tick, Toasts „Controller verbunden“, Hochkant-Hinweis.
- [ ] E2E controls.mjs: mit Touch bis in den Schnellkampf, Steuerkreuz halten bewegt den Kämpfer, PAUSE; mit Gamepad-Attrappe durch das Menü in den Kampf.
- [ ] Commit „feat: touch-steuerung und controller im spiel“.

### Task 3: Abschluss

- [ ] E2E smoke/career/week/controls grün; README „Etappe 22“ + Steuerungstabelle; Build, veröffentlichen, push, Selbst-Review, main.
