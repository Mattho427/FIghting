# Spielmodi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turnier, Überleben, Herausforderungen und Zwei Spieler an einem Gerät.
**Architecture:** Reine Modus-Logik in `src/modes`, Bildschirme in `src/ui/modes.ts`, kleine Haken in FightScreen/SelectScreen/KeyboardInput.
**Tech Stack:** TypeScript, Vitest, Canvas.
**Spec:** docs/superpowers/specs/2026-12-16-spielmodi-design.md

## Global Constraints
- ai.test-Schwellen unverändert. Keine Abhängigkeiten, keine Bilder. Perf ≤ +1 ms. Bestehende Titel-Reihenfolge bleibt (E2E-Pfade).

## Review Focus
- Zwei Spieler: Tasten des einen bewegen nie den anderen; Pause und Esc gehen weiter.
- Turnier: Unentschieden blockiert nicht (Wiederholung), KI-gegen-KI endet immer.
- Überleben: Leben 0 nach einem Sieg (Doppel-K.o.) bleibt spielbar; Bestwert ohne Speicher (null) stürzt nicht ab.
- Herausforderung: Abbruch in der Pause zählt nicht als geschafft.
- Revanche (R) in Turnier/Überleben würde den Ablauf umgehen: dort aus.

---

### Task 1: Zwei Spieler und Kampf-Haken
Dateien: `src/core/input.ts` (`VERSUS_P1`, `VERSUS_P2`, `KeyboardInput.sampleVersus(): [Intent, Intent]`), `src/ui/screens.ts` (FightMode + 'tournament' | 'survival' | 'challenge' | 'versus'; FightSetup `versus?`, `p1Health?`, `observe?(m)`; SelectScreen Optionen `{ single?, titles?, start? }`; ResultScreen-Titel und R-Sperre). Test: `tests/versus.test.ts`.
- [ ] Tests: F drückt Spieler 1 leicht, J Spieler 2; Pfeil bewegt nur Spieler 2, D nur Spieler 1; Versus-Kampf ohne KI (Spieler 2 steht ohne Taste still); p1Health setzt das Leben; observe sieht jeden Tick; Ergebnis „SPIELER 1 GEWINNT“; R ohne Wirkung im Turnier.
- [ ] Umsetzen, Commit.

### Task 2: Modus-Logik
Dateien: `src/modes/tournament.ts` (`createTournament(player, seed)`, `playerOpponent(t)`, `recordPlayer(t, won)`, `aiBout(a, b, seed): Side`), `src/modes/survival.ts` (`survivalFoe(wins, seed)`, `carryHealth(h)`, `SURVIVAL_BEST`), `src/modes/challenges.ts` (`CHALLENGES`, `ChallengeWatch`, `judgeChallenge`). Test: `tests/modes.test.ts`.
- [ ] Tests: 8 Teilnehmer, du auf Platz 0, Stile aus FIGHT_STYLES, deterministisch je seed; nach Sieg Halbfinale mit einem Sieger der Nachbarpaarung; Niederlage beendet; Finale gewonnen → champion; aiBout endet immer mit Sieger. Überleben: Stärke/Reaktion je Sieg, Grenzen, carryHealth. Herausforderungen: jede Regel mit gestelltem Match (erfüllt/verfehlt).
- [ ] Umsetzen, Commit.

### Task 3: Bildschirme
Dateien: `src/ui/modes.ts` (`ModesScreen`, `TournamentScreen`, `SurvivalScreen`, `ChallengesScreen`), `src/ui/title.ts` (SPIELMODI als 4. Eintrag). Test: `tests/modes-ui.test.ts`.
- [ ] Tests: Titel → SPIELMODI → jeder der vier Wege startet einen Kampf mit richtigem Modus; Turnier-Sieg führt zurück zum Baum mit Halbfinale; Überleben zählt Siege und merkt den Bestwert; Herausforderung geschafft → Haken gemerkt; Pause-Abbruch zählt nicht.
- [ ] Umsetzen, Commit.

### Task 4: Abschluss
- [ ] Perf gegen main, E2E alle + neues `tests/e2e/modes.mjs` (Zwei Spieler bewegen sich getrennt), Sichtprüfung, README, Build, Veröffentlichen, Push, Review, main.
