# Der Zettel deines Trainers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Der Trainer führt je Runde eine Strichliste (Schläge, Treffer nach Zone, Takedowns) und zeigt sie in der Pause und nach dem Kampf.

**Architecture:** Zählen in `src/sim/tally.ts` mit Haken in Stand, Clinch, Boden und `applyHit`; Zeichnen in `src/render/tallysheet.ts`; Einbau in `FightScreen`/`ResultScreen` und das Kampfabend-Ergebnis.

**Tech Stack:** TypeScript, Canvas 2D, Vitest.

**Spec:** docs/superpowers/specs/2026-12-14-trainerzettel-design.md

## Global Constraints

- Keine neuen Abhängigkeiten, Bilddateien, Schriftdateien, Tasten; kein `ctx.filter`.
- Zählen ändert den Kampf nicht: kein Zufall, tests/ai.test.ts unverändert grün.
- Leistung: höchstens 1 ms über main beim Zeichnen.

## Review Focus

- Kampfende durch K.o. in Runde 1: der Gesamtzettel zählt nur Runde 1, ohne Fehler bei leeren Runden.
- Sehr viele Treffer (> 20): Zahl statt Strichen, nichts läuft aus dem Zettel.
- Abgebrochener Karrierekampf (`ABANDONED`): kein Zettel, kein Absturz.
- Zählen nach Rundenende (Treffer im letzten Tick, `m.round` > Anzahl Runden): landet in der letzten Runde.
- Pause im Spiel während der Rundenpause: Zettel bleibt stehen, flackert nicht.

---

### Task 1: Zählen in der Simulation

**Files:** Create `src/sim/tally.ts`; Modify `src/sim/types.ts`, `src/sim/match.ts`, `src/sim/standup.ts`, `src/sim/grapple.ts`, `src/sim/ground.ts`, `src/sim/damage.ts`; Test `tests/tally.test.ts`.

**Interfaces – Produces:** `interface Tally { thrown; landed; head; body; leg; tdTry; td: number }`, `emptyTally(): Tally`, `countThrow(m, side)`, `countLanded(m, side, zone: Zone)`, `countTakedown(m, side, ok: boolean)`, `fightTally(m, side): Tally`, `RoundStats.tally: [Tally, Tally]`.

- [ ] Tests: Jab im Stand zählt thrown 1; sauberer Kopftreffer landed 1 + head 1; geblockter Treffer nur thrown; Körper/Bein nach Zone; Takedown gelungen tdTry 1 td 1, abgewehrt tdTry 1 td 0; Bodenschlag zählt thrown; Zählen in Runde 2 landet in rounds[1]; `fightTally` summiert; Ereignis nach letzter Runde (m.round = rounds + 1) zählt in die letzte.
- [ ] Rot sehen, umsetzen, grün; ganze Suite + tsc.
- [ ] Commit „feat: der trainer zählt mit“.

### Task 2: Der Zettel im Bild

**Files:** Create `src/render/tallysheet.ts`; Modify `src/ui/screens.ts`, `src/career/night.ts` (FightOutcome.tally), `src/ui/fightnight.ts`; Test `tests/tally-view.test.ts`.

**Interfaces – Consumes:** Task 1. **Produces:** `tallyGroups(n): { groups: number; rest: number } | null` (null = Zahl einkreisen, n > 20), `tallyNote(you: Tally, opp: Tally): string` (Regeln der Spezifikation), `drawTallySheet(ctx, x, y, title: string, you: Tally, opp: Tally, note?: string)`.

- [ ] Tests: tallyGroups(0/4/5/7/20/21); jede Bemerkungsregel mit eigenem Fall, Reihenfolge; Zeichnen schreibt „Runde 1“, „Du“, „Er“, „12 von 34“ (fakeCtx); FightScreen in der Rundenpause zeichnet den Zettel der beendeten Runde, außerhalb der Pause nicht; ResultScreen zeichnet „Gesamt“ mit Bemerkung; outcomeOf trägt tally; Kampfabend-Ergebnis zeichnet den Zettel, ABANDONED nicht.
- [ ] Rot, umsetzen, grün; Suite + tsc; Leistung messen; Sichtprüfung (Pause, Ergebnis, Kampfabend).
- [ ] Commit „feat: der zettel deines trainers in pause und ergebnis“.

### Task 3: Abschluss

- [ ] E2E smoke/career/week grün.
- [ ] README-Abschnitt „Etappe 20: Der Zettel deines Trainers“, Spec-Link in der Design-Liste.
- [ ] Build, Artifact veröffentlichen, push, Selbst-Review, main vorspulen.
