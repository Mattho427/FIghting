# Neue Stile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Vier neue Kampfstile (Capoeira, Taekwondo, Sambo, Kung Fu) im Schnellkampf und Underground.
**Architecture:** Stile als Daten in `src/sim/styles`, `spin` am MoveDef, neue Posen in `src/render/poses.ts`, Drehung im Animator.
**Tech Stack:** TypeScript, Vitest, Canvas.
**Spec:** docs/superpowers/specs/2026-12-16-neue-stile-design.md

## Global Constraints
- ai.test-Schwellen unverändert. Keine Abhängigkeiten, keine Bilder. Perf ≤ +1 ms.

## Review Focus
- Ein Spielstand mit einem alten Stil lädt weiter; ein neuer Stil im Underground wird gespeichert und geladen.
- Kein Code greift mit einem neuen Stil auf GYMS/RANKS/TRAINER_LOOKS zu (Typ GymStyleId).
- Auswahl mit 11 Karten: Pfeile und Klick treffen die richtige Karte, Standard bleibt Boxen gegen Boxen.
- Drehtritt im Clinch oder am Boden ändert nichts.

---

### Task 1: Stile in der Simulation
Dateien: types (GymStyleId, StyleId, MoveDef.spin), vier Stil-Dateien, styles/index (FIGHT_STYLES), standup (Drehtritt: während des Ausholens Konter ×1,2), Typen-Umstellung bei Gyms/Rängen/Trainern/Szenen. Test: `tests/styles-new.test.ts`.
- [ ] Tests: jeder neue Stil gültig und anders; Capoeira hat den Drehtritt mit der höchsten Betäubung; Taekwondo hat mindestens vier Tritte; Sambo-Wurf landet in Side Control oder Mount; Kung-Fu-Führhand am schnellsten; Treffer im Ausholen eines Drehtritts härter; KI-Kämpfe enden; Balance 15–85 % gegen alle 11.
- [ ] Umsetzen, Commit.

### Task 2: Bild und Auswahl
Dateien: poses (Stellungen, spinKick, axeKick), animator (Drehung), screens (SelectScreen blättert), underground, save, gallery. Test: `tests/styles-new-ui.test.ts`.
- [ ] Tests: Stellungen und Posen für alle Stile vorhanden; Figur dreht sich beim Drehtritt; Auswahl zeigt 11 Stile, blättert; Underground bietet neue Gegner und speichert sie.
- [ ] Umsetzen, Commit.

### Task 3: Abschluss
- [ ] Perf gegen main, E2E alle, Sichtprüfung, README, Build, Veröffentlichen, Push, Review, main.
