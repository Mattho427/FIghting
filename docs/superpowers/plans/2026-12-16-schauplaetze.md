# Schauplätze Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Fünf Kampforte mit eigener Regel und eigenem Bild, wählbar im Schnellkampf und in der Karriere.

**Architecture:** `src/sim/venue.ts` (Daten und Regeln), Sim-Hooks in standup, grapple, ground und damage. `src/render/venues.ts` (Bild je Ort), Anschluss in arena, ropes, screens, select und fightnight.

**Tech Stack:** TypeScript, Canvas 2D, Vitest.

**Spec:** docs/superpowers/specs/2026-12-16-schauplaetze-design.md

## Global Constraints
- Standard-Ort Ring: bestehende Kämpfe und Tests bleiben unverändert.
- Keine neuen Abhängigkeiten oder Bilddateien. Perf ≤ +1 ms.

## Review Focus
- Grenzen: Kein Kämpfer, Clinch-Anker oder Bodenanker liegt außerhalb der Ortsgrenzen (Schiff ist eng). Test in Task 1.
- Revanche (rematch) behält den Ort. Test in Task 3.
- Replay und Pause: Regeln wirken nur im Sim-Tick. Ist gegeben, weil alles in stepMatch läuft.
- Schiff-Schwanken schiebt niemanden durch den Gegner. separate() läuft danach. Test in Task 1.
- Ohne Ort im Setup (alte Aufrufer) ist es der Ring. Test in Task 1.

### Task 1: Sim-Orte
Dateien: Neu `src/sim/venue.ts`. Ändern: types, constants-Aufrufer, standup, grapple, ground, damage, match. Test: `tests/venue.test.ts`.
Liefert:
- `VenueId`, `VENUES`, `VENUE_ORDER`, `venueOf(m)`, `arenaLeft(m)`, `arenaRight(m)`
- `MatchConfig.venue?`
- Ereignisse `slip`, `shove`, `carAlarm`
- [ ] Tests: Standard Ring; Grenzen je Ort halten (KI-Kampf 3000 Ticks); Käfig ohne Herausdrehen; Takedown am Gitter wahrscheinlicher; Parkhaus-Wurfschaden ×1,6; Auto kostet Ausdauer und Alarm mit Abstand; Dach-Rutschen; Lagerhalle-Schubsen mit Abstand; Schiff schwankt und bleibt getrennt.
- [ ] Umsetzen, Suite grün, Commit.

### Task 2: Bild je Ort
Dateien: Neu `src/render/venues.ts`. Ändern: arena (drawArena `venue`), ropes (nur Ring), referee und animator (Grenzen), screens (drawWorld). Test: `tests/venue-view.test.ts`.
- [ ] Tests: Jeder Ort zeichnet ohne Fehler und anders als der Ring. Der Ring zeichnet genau wie vorher. Regen nur auf dem Dach. Der Ringrichter bleibt in den Grenzen.
- [ ] Umsetzen, Commit.

### Task 3: Wählen
Dateien: screens (SelectScreen, quickSetup), career (`careerVenue`), fightnight (Plakat und Setup), Ton (Cues), figure-Look (Dach nass). Test: `tests/venue-ui.test.ts`.
- [ ] Tests: ↑/↓ wechselt den Ort, Enter startet den Kampf am gewählten Ort; Revanche behält ihn; `careerVenue` schaltet nach Bekanntheit frei, Rivale im höchsten Ort; Plakat nennt den Ort; Dach macht die Haut nass.
- [ ] Umsetzen, Commit.

### Task 4: Abschluss
- [ ] Perf gegen main, E2E alle, Sichtprüfung je Ort, README, Build, Veröffentlichen, Push, Review, main.
