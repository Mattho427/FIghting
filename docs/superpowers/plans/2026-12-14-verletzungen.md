# Verletzungen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kämpfe hinterlassen Verletzungen, die über Tage heilen, im nächsten Kampf wirken und vom Doc im Hinterzimmer beraten (nicht verboten) werden.

**Architecture:** Neues Modul `src/career/injury.ts` (Daten, Entstehen, Heilen, Rat, Spritze). `outcomeOf` liefert den Endzustand deines Kämpfers mit, `applyFight` trägt Verletzungen ein. Im Kampf wirken sie über Startwerte (`FightSetup.p1Wear`) und zwei Stil-Werte (`concussion`, `armHurt`). Ein `DocScreen` teilt sich das Hinterzimmer mit der Wiege-Szene.

**Tech Stack:** TypeScript, Vitest, Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-14-verletzungen-design.md`

## Global Constraints

- Keine neuen Abhängigkeiten, keine Bilddateien, keine neue Taste, kein ctx.filter.
- tests/ai.test.ts-Schwellen nicht lockern; das Spiel darf nicht leichter werden.
- Simulation bleibt deterministisch (keine Zufallsquellen außer m.rng / gehashten Seeds).
- Alte Spielstände laden ohne Fehler (`injuries` fehlt → []).

## Review Focus

1. Kampf abgebrochen / neu geladen (ABANDONED, kein Match) → keine Verletzung, kein Absturz.
2. Unentschieden oder Sieg mit hohem Körperschaden → Rippen trotzdem (nicht nur bei Niederlage).
3. Spritze zweimal → nur einmal; Spritze ohne Rippen/Bein/Arm → nicht angeboten.
4. Verletzung heilt genau am `heal`-Tag und verschwindet; Restwert nie negativ.
5. Trainingskampf im Underground mit Verletzung → Heilung +1 Tag, kein Karriere-Eintrag.

---

### Task 1: Verletzungen in der Karriere

**Files:**
- Create: `src/career/injury.ts`
- Modify: `src/career/state.ts` (Injury, CareerState.injuries, Offer.numbed, repair), `src/career/night.ts` (FightOutcome.wear, outcomeOf, applyFight, FightReport.injuries), `src/career/week.ts` (sleep heilt, train('sparring') verzögert), `src/ui/underground.ts` (Trainingskampf verzögert)
- Test: `tests/career-injury.test.ts`

**Interfaces:**
- Produces:
  - `type InjuryKind = 'cut' | 'ribs' | 'leg' | 'head' | 'arm'`
  - `interface Injury { kind: InjuryKind; sev: number; since: number; heal: number }`
  - `interface FightWear { cut: number; body: number; leg: number; knockdowns: number; sub: SubmissionId | null }`
  - `FightOutcome.wear?: FightWear`; `FightReport.injuries: InjuryKind[]` (neu oder schlimmer)
  - `injury.ts`: `INJURY_NAMES`, `HEAL_DAYS`, `residual(i, day)`, `daysLeft(i, day)`, `injure(c, kind, s)`, `injuriesFromFight(c, o: FightOutcome): InjuryKind[]`, `healNight(c): InjuryKind[]` (verheilt, entfernt), `hardTraining(c)`, `adviceDays(c)`, `injuryLine(c)`, `canNumb(c)`, `numb(c)`, `afterNumbed(c)`, `repairInjuries(raw)`

- [ ] Tests: Entstehen je Art mit den Schwellen der Spec; Würger verletzt nicht; ABANDONED verletzt nicht; Sieg mit body 80 → Rippen; Rest linear bis `heal`, dann 0 und beim Schlafen entfernt mit Meldung; Wiederverletzung nach Formel; Sparring +1 Tag; alter Spielstand ohne `injuries`; Spritze nur einmal und nur mit Rippen/Bein/Arm; nach dem Kampf mit Spritze ist die betäubte Verletzung schlimmer.
- [ ] Umsetzen, Suite + tsc grün. Commit `feat: verletzungen in der karriere`.

### Task 2: Verletzungen im Kampf

**Files:**
- Modify: `src/sim/types.ts` (StyleDef.concussion?, StyleDef.armHurt?), `src/sim/fighter.ts` (powerMult × (1 − 0.15·armHurt)), `src/sim/damage.ts` (daze × (1 + 0.6·concussion)), `src/ui/screens.ts` (FightSetup.p1Wear), `src/career/night.ts` (fightSetupData liefert wear, concussion, armHurt; Spritze 30 %), `src/ui/fightnight.ts`
- Test: `tests/career-injury-fight.test.ts`

**Interfaces:**
- Consumes: `residual`, `Offer.numbed`
- Produces: `fightSetupData(...)` zusätzlich `{ p1Wear: { cut: number; body: number; leg: number }; concussion: number; armHurt: number }`; `FightSetup.p1Wear?`

- [ ] Tests: Werte aus der Tabelle (60·r, 70·r, 70·r, r, r); Spritze ×0,3 nur für Rippen/Bein/Arm; FightScreen setzt die Startwerte; Kopf macht mehr Benommenheit, Arm weniger Kraft (sim-Unit-Test).
- [ ] Umsetzen, Suite + tsc grün. Commit `feat: verletzungen wirken im kampf`.

### Task 3: Der Doc

**Files:**
- Create: `src/ui/doc.ts` (DocScreen), `src/render/backroom.ts` (Hinterzimmer aus weighin.ts herausgelöst)
- Modify: `src/ui/weighin.ts`, `src/ui/fightnight.ts` (Ergebnis → Doc bei neuen Verletzungen), `src/ui/ranking.ts` (Aktion 'doc', Warnung bei Angeboten), `src/ui/morning.ts` (Zeile Verletzt), Gegenüberstellung
- Test: `tests/ui-injury.test.ts`

- [ ] Tests: Ergebnis mit Verletzung → Enter → 'doc' → Enter → zurück; ohne Verletzung direkt zurück; Rangliste zeigt 'doc' nur verletzt; Spritze im Doc (Taste Enter auf „Spritze“) setzt numbed und speichert; Morgen zeigt „Verletzt:“; Angebot zeigt „Doc: noch“.
- [ ] Umsetzen, Browser-Sichtprüfung, Suite + tsc grün. Commit `feat: der doc im hinterzimmer`.

### Task 4: Abschluss

- [ ] E2E smoke/career/week grün.
- [ ] README „Etappe 18: Verletzungen“, Spec-Link.
- [ ] Build, Artifact veröffentlichen, Push; Selbst-Review; in main übernehmen.
