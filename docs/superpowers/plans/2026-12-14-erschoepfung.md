# Erschöpfung im Körper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Schwere Arme, sinkende Deckung und Luft weg nach Körpertreffern – in der Simulation, im Bild, in der Ecke und bei der KI.

**Architecture:** Neue Kämpfer-Felder `arms` und `windedUntil` in `src/sim/types.ts`; Regeln in einem neuen Modul `src/sim/fatigue.ts` (Kosten, Erholung, Faktoren), aufgerufen aus standup/grapple/ground/damage/corner. Darstellung liest `droop` und `winded` über figureState/animator.

**Tech Stack:** TypeScript, Vitest, Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-14-erschoepfung-design.md`

## Global Constraints

- Deterministisch; keine neuen Abhängigkeiten, keine neue Taste, kein ctx.filter.
- tests/ai.test.ts-Schwellen nicht lockern; das Spiel darf nicht leichter werden.
- Perf: Kampf-Zeichnen höchstens 1 ms über origin/main.

## Review Focus

1. Kicks und Knie kosten keine Armkraft; Ellbogen schon.
2. Block-Halten im Clinch/Boden: keine endlose Armkosten außerhalb des Stands (nur Stand-Block zählt).
3. `windedUntil` überlebt keine Rundenpause (in der Pause zurücksetzen).
4. Niederschlag/Boden: Armwerte bleiben, keine NaN.
5. Alte Kämpfe ohne Ermüdung (Trainings-Drills, Szenen) laufen weiter.

---

### Task 1: Arme, Deckung, Luft in der Simulation

**Files:**
- Create: `src/sim/fatigue.ts`
- Modify: `src/sim/types.ts`, `src/sim/fighter.ts`, `src/sim/standup.ts`, `src/sim/grapple.ts`, `src/sim/ground.ts`, `src/sim/damage.ts`, `src/sim/corner.ts` (Pause, Ecke), `src/sim/match.ts` falls nötig
- Test: `tests/fatigue.test.ts`

**Interfaces:**
- Produces: `Fighter.arms: number`, `Fighter.windedUntil: number`; `fatigue.ts`: `armCost(f, move)`, `armWhiff(f)`, `armBlock(f, move)`, `armHold(f)`, `armRecover(f)`, `heavy(f)`, `droop(f)`, `isWinded(m, f)`, `windHit(m, def, move, mult)`, `ARM_BREAK = 0.4`

- [ ] Tests: Kosten je Faust/Ellbogen, keine für Kick/Knie; Fehlschlag +2; Block +0,6·Schaden; Halten +0,02/Tick; Erholung im Leerlauf mit Kondition; Pause ×0,4 und windedUntil zurück; schwere Arme verlangsamen und schwächen nur Faust/Ellbogen; geblockter Kopftreffer mit droop 1 lässt mehr durch, Körper nicht; Körpertreffer zieht Luft und stoppt Erholung; „LUFT WEG!“ nur bei Schaden ≥ 10 und Verlust ≥ 8; Ecke sagt die neuen Sätze.
- [ ] Umsetzen, Suite + tsc grün (ai.test.ts unverändert). Commit `feat: schwere arme, sinkende deckung, luft weg`.

### Task 2: Bild und KI

**Files:**
- Modify: `src/render/motion/body.ts` (breathe mit droop/winded), `src/render/animator.ts`, `src/render/motion/figureState.ts`, `src/ai/ai.ts`
- Test: `tests/fatigue-view.test.ts`, `tests/ai-fatigue.test.ts`

- [ ] Tests: breathe senkt die Fäuste mit droop auch bei voller Ausdauer; Atemtakt schneller, wenn winded; KI mit arms 80 greift seltener an als mit 0 (gleicher Seed, gezählte Angriffe); KI wählt gegen einen Gegner mit weggebliebener Luft öfter Körperschläge.
- [ ] Umsetzen, Perf-Messung, Sichtprüfung, Suite + tsc grün. Commit `feat: erschöpfung sichtbar, ki teilt sich die kraft ein`.

### Task 3: Abschluss

- [ ] E2E smoke/career/week grün.
- [ ] README „Etappe 19: Erschöpfung im Körper“, Spec-Link.
- [ ] Build, Artifact veröffentlichen, Push; Selbst-Review; in main übernehmen.
