# Etappe 12: Ringregeln – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drei Punktrichter nach dem 10-Punkte-System, eine Ecke mit Rat und Cutman, Cuts mit Ringarzt und ein sichtbarer Ringrichter.

**Architecture:**
- **Regeln in `src/sim`:** Punkte nach Kategorien in `m.rounds`. Neue Datei `judges.ts` wertet am Rundenende und fällt das Urteil. Neue Datei `corner.ts` enthält Cutman, Ringarzt und den Rat. Cuts entstehen in `applyHit`.
- **Darstellung:** Neue Datei `src/render/referee.ts` (reine Zustandsfunktion plus Zeichnen). Dazu Cut-Blut in `figure.ts` und `portrait.ts`, Ergebnis- und Pausenbild in `screens.ts`.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest, Canvas 2D, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-ringregeln-design.md`

## Global Constraints

- **Bestimmtheit:** Gleiche Saat und gleiche Eingaben ergeben den gleichen Kampf. Zufall in der Simulation nur über `random(m.rng)`.
- **Nicht leichter:** `tests/ai.test.ts` bleibt grün, ohne die Schwellen zu lockern.
- **Keine unerklärten Abbrüche:** Jeder Abbruch hat eine Einblendung und eine Begründung in `result.detail`.
- **Keine neuen Abhängigkeiten,** keine Bilddateien. Ein Kampfbild braucht im Mittel höchstens 1 ms mehr als `origin/main`, gemessen zur selben Zeit.
- **Testbefehl:** `npx vitest run && npx tsc --noEmit`.
- **Commits** enden mit:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
  ```

## Review Focus

1. **Kampf endet vorzeitig (K.o., Aufgabe, Arzt):** Es gibt keine Zettel, `result.cards` fehlt, und der Ergebnis-Bildschirm zeigt keine leeren Zettel. → Test in Task 1.
2. **Ringarzt bricht in der Rundenpause ab:** Das Ergebnis steht in der richtigen Runde, die Pause endet sofort, und der Ringrichter winkt ab. → Tests in Task 2 und Task 4.
3. **Sparring und Szenen ohne Ring:** keine Cuts, kein Ringrichter, das Sparring-Ergebnis wie bisher. → Tests in Task 2 und Task 4.
4. **Unentschieden** (alle Zettel gleich, geteiltes Unentschieden): `winner === null`, Methode `Unentschieden`, die Karriere verbucht es wie bisher. → Test in Task 1.
5. **Gleiche Saat, gleiche Eingaben:** gleiche Zettel, obwohl die Richter Zufall nutzen. → Test in Task 1.

---

### Task 1: Punkte nach Kategorien, drei Richter, Urteil

**Files:**
- Create: `src/sim/judges.ts`
- Modify: `src/sim/types.ts`, `src/sim/scoring.ts`, `src/sim/match.ts`, `src/sim/outcome.ts`, `src/sim/damage.ts`, `src/sim/grapple.ts`, `src/sim/ground.ts`
- Test: `tests/judges.test.ts`

**Interfaces:**
- **Produces in `types.ts`:**
  - `type PointKind = 'strike' | 'grapple' | 'knockdown'`
  - `interface RoundStats { strike: [number, number]; grapple: [number, number]; knockdowns: [number, number]; landed: [Record<string, number>, Record<string, number>] }`: `landed[side][moveId]` zählt saubere Treffer im Stand.
  - `Match.rounds: RoundStats[]`, eine Runde je `config.rounds`.
  - `Match.cards: [number, number][][]`, also `cards[richter][runde]`.
  - `MatchResult.cards?: [number, number][]`, die Summen je Richter.
- **`addPoints(m, side, n, kind: PointKind = 'strike')`** zählt in `m.score` und in `m.rounds[r][kind]`. Die Aufrufer setzen die Art:
  - Takedown, Sprawl, Position, Sweep, Submission-Ansatz: `'grapple'`
  - Niederschlag: `'knockdown'`. `knockdowns[side]` zählt dabei den, der am Boden war.
- **`judges.ts`:**
  - `JUDGES: { name: string; strike: number; grapple: number }[]` = Okafor 1.2/0.8, Weber 1/1, Lindqvist 0.8/1.2
  - `scoreRound(m, r): void`: hängt für jeden Richter die Rundenwertung an `m.cards[j]` an.
    - Rohwert = `strike·w + grapple·w + knockdown-Punkte`, mal `(0.9 + 0.2·random(m.rng))` je Seite.
    - 10:10 bei einem Unterschied unter 1.
    - 10:8 bei Niederschlag-Differenz ≥ 2, oder bei ≥ 1 und Sieger ≥ 2× Verlierer.
    - sonst 10:9.
  - `verdict(m): MatchResult`:
    - Mehrheit der Richter.
    - `detail`: `einstimmig` | `geteilt` | `Mehrheit` | `geteiltes Unentschieden` | `einstimmig unentschieden`, gefolgt von den Zetteln, z. B. `geteilt 29:28, 28:29, 29:28`.
    - `cards` gesetzt.
- **`endRound`:** ruft `scoreRound(m, m.round - 1)` vor allem anderen auf. Bei der letzten Runde fällt `verdict(m)` das Urteil statt `decide(m)`.

- [ ] **Step 1: Tests:**
  - `richter: klare runde 10:9 bei allen`
  - `richter: niederschlag und doppelte punkte gibt 10:8`
  - `richter: nichts passiert gibt 10:10`
  - `richter: schläger- und ringer-richter können verschieden werten` (eine Runde nur mit Ringpunkten gegen etwas mehr Schlagpunkte, ohne Unschärfe-Einfluss auf das Ergebnis)
  - `urteil: geteilte entscheidung aus 2:1 zetteln` (Zettel direkt setzen)
  - `urteil: unentschieden bei gleichstand der richter, winner null`
  - `urteil: k.o. hat keine zettel` (Review Focus 1)
  - `urteil: gleiche saat gleiche zettel` (zwei KI-Kämpfe bis zur Entscheidung, Review Focus 5)
  - `punkte: takedown zählt als ringen, treffer als schlag, niederschlag als niederschlag`
- [ ] **Step 2:** Expected: FAIL (`judges` fehlt).
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün, insbesondere `tests/ai.test.ts` (Entscheidungen kommen vor).
- [ ] **Step 5: Commit** `feat: drei punktrichter nach dem 10-punkte-system`.

### Task 2: Cuts, Ecke und Ringarzt

**Files:**
- Create: `src/sim/corner.ts`
- Modify: `src/sim/types.ts`, `src/sim/fighter.ts`, `src/sim/damage.ts`, `src/sim/outcome.ts`, `src/sim/constants.ts`, `src/ai/ai.ts`
- Test: `tests/corner.test.ts`

**Interfaces:**
- **`Fighter.cut: number`** (0 = kein Cut).
- **`MatchEventType`** bekommt `'cut' | 'doctor'`.
- **`BREAK_TICKS = 240`**
- **`applyHit`:** Cuts nur bei `m.config.damageScale >= 1`, sauber (nicht geblockt), Zone Kopf.
  - **Offener Cut:** `cut = min(100, cut + damage·0.8)`.
  - **Neuer Cut:** wenn `swell ≥ 30` und (`move.damage ≥ 9` oder `move.kind === 'elbow'`) und `random(m.rng) < (swell − 20)/200 · (elbow ? 2 : 1)`. Dann `cut = 20` und Event `cut` mit Text `'CUT!'`.
  - **`cut` erreicht 100:** `endMatch(m, angreifer, 'TKO', 'Ringarzt bricht ab (Cut)')` und Event `doctor` mit Text `'RINGARZT!'`.
- **`corner.ts`:**
  - `cornerWork(m): void`, am Anfang der Rundenpause:
    - Für jeden Kämpfer `cut = max(0, cut − 20)`, `swell = max(0, swell − 10)`.
    - Danach je Kämpfer mit `cut ≥ 70`: Event `doctor` mit Text `'RINGARZT!'`, und mit `random(m.rng) < (cut − 60)/40` endet der Kampf mit `'TKO', 'Ringarzt bricht ab (Cut)'`.
  - `cornerAdvice(m, side): string` gemäß Spec-Reihenfolge 1–8. Bei Regel 5 nennt der Rat den Schlagnamen (`move.name` aus den Moves des Gegners per `id`).
  - `behindOnCards(m, side): boolean` vergleicht die Summe von Webers bisherigen Runden.
- **`endRound`:** nach `scoreRound`, bei Pause: `cornerWork(m)`. Endet der Kampf dort, gibt es keine Pause.
- **`m.rounds[r].landed`:** wird in `applyHit` gezählt (sauber, nicht im Boden).
- **KI:** In der letzten Runde mit `behindOnCards(m, side)` gilt Angriffs-Wahrscheinlichkeit × 1.3.

- [ ] **Step 1: Tests:**
  - `cut: harter kopftreffer mit schwellung öffnet cut, ohne schwellung nie`
  - `cut: sparring hat keine cuts` (Review Focus 3)
  - `cut: offener cut wächst bis 100 und der arzt bricht ab` (T.K.o. mit Begründung)
  - `ecke: cutman und eis in der pause`
  - `ecke: arzt in der pause kann abbrechen, ergebnis in der richtigen runde` (Review Focus 2)
  - `rat: cut vor bein vor leber …` (Reihenfolge der Regeln)
  - `rat: nennt den häufigsten treffer des gegners`
  - `ki: liegt hinten und drückt in der letzten runde` (`behindOnCards` true und messbar mehr Angriffe als mit false; über die öffentliche Wirkung: Anzahl begonnener Schläge in 600 Ticks)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün, `tests/ai.test.ts` ohne gelockerte Schwellen. Tuning als Ruling.
- [ ] **Step 5: Commit** `feat: cuts, ecke und ringarzt`.

### Task 3: Anzeige: Zettel, Pause, Blut, Einblendungen

**Files:**
- Modify: `src/ui/screens.ts`, `src/render/figure.ts`, `src/render/portrait.ts`, `src/render/hud.ts` (falls das Porträt dort gezeichnet wird)
- Test: `tests/rules-view.test.ts`

**Interfaces:**
- **`fightLook(f)`** gibt zusätzlich `cut: f.cut/100` zurück. `FigureLook.cut?: number` zeichnet Blut von der Augenbraue: eine Linie plus Rinnsal, Länge und Deckkraft ∝ cut.
- **Porträt:** rote Linie über dem Auge bei `cut > 0`.
- **`ResultScreen`:**
  - Bei `cards`: Zeile `PUNKTENTSCHEIDUNG – EINSTIMMIG|GETEILT|MEHRHEIT` und darunter die drei Zettel mit Namen. Die Rundenzeilen entfallen.
  - Ohne `cards`: wie bisher, aber ohne die Rundenpunkte bei vorzeitigem Ende.
- **Rundenpause:** `RUNDE n VORBEI`, `ECKE: <cornerAdvice(m, 0)>`, und bei einem `doctor`-Event in dieser Pause `DER RINGARZT SCHAUT SICH DEN CUT AN`.
- **Einblendungen:** `cut` und `doctor` kommen in `BIG_EVENTS`. Bei Cuts mehr Blut-Tropfen (vorhandenes `bloodDrops` mit Cut-Bonus).
- **Testbare Hilfsfunktion in `screens.ts`:** `export function resultLines(r: MatchResult): string[]`.

- [ ] **Step 1: Tests:**
  - `ergebnis: geteilte entscheidung zeigt drei zettel mit namen`
  - `ergebnis: k.o. zeigt keine zettel`
  - `bild: cut färbt das gesicht` (`drawFigure` mit `cut` 0 und 1 auf `fakeCtx`: mehr Füllungen in Blutrot)
  - `pause: zeigt den rat der ecke` (FightScreen-Zeichnung auf `fakeCtx` in `roundBreak` enthält den Text `ECKE:`)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün.
- [ ] **Step 5: Commit** `feat: zettel, ecke und blut im bild`.

### Task 4: Ringrichter

**Files:**
- Create: `src/render/referee.ts`
- Modify: `src/ui/screens.ts`
- Test: `tests/referee.test.ts`

**Interfaces:**
- **Typen:**
  - `type RefGesture = 'idle' | 'separate' | 'count' | 'watch' | 'waveOff' | 'raise' | 'raiseBoth' | 'boxOn'`
  - `interface RefTarget { x: number; gesture: RefGesture; count: number; side?: Side }`
- **`refereeTarget(m: Match, since: { lastBreak: number; getUp: number }): RefTarget`:** reine Funktion.
  - **Mitte:** zwischen beiden Kämpfern (`count` 0).
  - **Trennen:** nach `refBreak`/`refStandup` für 40 Ticks.
  - **Anzählen:** im Niederschlag beim Niedergeschlagenen. `count = 1 + floor(ticks / (KNOCKDOWN_TICKS / 8))`, höchstens 8.
  - **`boxOn`:** 30 Ticks nach `getUp`.
  - **`watch`:** am Boden am `anchorX`.
  - **`waveOff`:** bei Ergebnis K.o., T.K.o. oder Aufgabe in den ersten 90 Ticks nach Kampfende, danach `raise` beim Sieger.
  - **Entscheidung:** `raise`, bei Unentschieden `raiseBoth`.
  - **Rundenpause:** x am Rand (`ARENA_LEFT + 60`).
- **`class Referee`:**
  - `update(m): void` geht mit höchstens 3,5 px je Tick zum Ziel und merkt sich die Ereignis-Ticks.
  - `draw(ctx, m): void` zeichnet ihn mit `drawFigure` (weißes `tee`, schwarze `longPants`, Fliege als kleines Dreieck), um 8 % verkleinert und 14 px höher, vor den Kämpfern und hinter ihnen.
  - `label(): string | null` liefert die Zählzahl oder `'BOX!'` für eine große Einblendung über ihm.
- **`FightScreen`:** nur ohne `setup.scene` und nicht im Sparring:
  - `referee.update` in `captureFigures`, wenn die Simulation weiterlief.
  - zeichnen vor den Kämpfern
  - die Zählzahl über ihm

- [ ] **Step 1: Tests:**
  - `ringrichter: steht in der mitte`
  - `ringrichter: zählt im niederschlag beim niedergeschlagenen bis 8`
  - `ringrichter: trennt nach refBreak`
  - `ringrichter: winkt bei k.o. ab, hebt danach die hand des siegers`
  - `ringrichter: hebt bei unentschieden beide hände`
  - `ringrichter: arzt-abbruch in der pause: winkt ab` (Review Focus 2)
  - `ringrichter: geht höchstens 3,5 px je tick`
  - `ringrichter: kein ringrichter mit szene oder im sparring` (FightScreen-Zeichnung mit `scene` ruft kein Referee-Zeichnen; über ein öffentliches Feld `fight.referee === null`, Review Focus 3)
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen. Posen aus den Gelenkwinkeln, mit Gehbewegung beim Laufen.
- [ ] **Step 4:** Ganze Suite grün. Sichtprüfung: Kontaktbogen mit Anzählen, Trennen, Abwinken und Hand heben.
- [ ] **Step 5: Commit** `feat: ringrichter im ring`.

### Task 5: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung gegen `origin/main`, abwechselnd je 4 Läufe. Expected: Mittel ≤ main + 1 ms.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 12: Ringregeln“ und der Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5: Commit** `docs: Etappe 12 Ringregeln im README`.
