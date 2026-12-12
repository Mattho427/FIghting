# Etappe 11: Kampftiefe – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Treffer hinterlassen Spuren (Bein, Körper, Kopf), Abstand bestimmt die Wucht, man kann in die Seile gedrängt werden und sich herausdrehen, die Auslage wechseln und finten, und die KI nutzt all das und erkennt Muster.

**Architecture:**
- **Regeln in `src/sim`:**
  - Neue Werte am `Fighter`.
  - Neue Datei `zones.ts` mit Zonen, Abstand und Ausdauer-Grenze.
  - Neue Aktionen `pivot`, `switch`, `feint` in `standup.ts`.
  - `applyHit` rechnet Zonen, Abstand und Seile ein.
- **KI in `src/ai`:** neue Datei `memory.ts` für die Mustererkennung.
- **Darstellung:** liest die neuen Werte, nämlich Animator (Auslage, Hinken, Krümmung, Finte, Herausdrehen), `fightLook`, Einblendungen und Hinweise.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest, Canvas 2D, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-kampftiefe-design.md`

## Global Constraints

- **Bestimmtheit:** Gleiche Saat und gleiche Eingaben ergeben den gleichen Kampf. Zufall in der Simulation nur über `m.rng` (`random(m.rng)`), in der KI nur über ihr eigenes `rng`.
- **Nicht leichter:** Alles, was der Spieler neu kann, kann die KI auch. Bestehende Balance-Tests (`tests/ai.test.ts`: kein Stil über 85 %; K.o./T.K.o., Aufgabe und Entscheidung kommen vor) bleiben grün, ohne ihre Schwellen zu lockern.
- **Verständlich:** Jede neue Wirkung hat eine Einblendung oder ein sichtbares Zeichen an der Figur.
- **Keine neuen Abhängigkeiten,** keine Bilddateien. Ein Kampfbild braucht im Mittel höchstens 8 ms Zeichenzeit (wie Etappe 10).
- **Tasten:**
  - W in der Ringmitte: Auslage wechseln.
  - W in den Seilen: herausdrehen.
  - S + J: Finte.
- **Testbefehl:** `npx vitest run && npx tsc --noEmit`.
- **Commits** enden mit:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
  ```

## Review Focus

1. **Herausdrehen in der Ecke, wenn der Gegner ganz nah ist oder selbst fast an der Wand steht:** Beide bleiben in der Arena, keiner steht im anderen, die Blickrichtungen stimmen sofort. → Test in Task 2.
2. **Verzögerter Lebertreffer, während inzwischen Clinch, Boden, Niederschlag, Rundenpause oder Kampfende ist:** Er löst nur im Stand (`distance`) aus und verfällt sonst. → Test in Task 1.
3. **Dauer-Finten des Spielers gegen die KI:** Die KI fällt immer seltener darauf herein. → Test in Task 4.
4. **Gleiche Saat, gleiche Eingaben:** gleicher Kampfverlauf, obwohl der Lebertreffer zufällig ist. → Test in Task 1.
5. **Sparring (`damageScale` 0,5):** Bein- und Körperschaden wachsen halb so schnell. → Test in Task 1.

---

### Task 1: Trefferzonen, Abstand und Wucht

**Files:**
- Create: `src/sim/zones.ts`
- Modify: `src/sim/types.ts`, `src/sim/fighter.ts`, `src/sim/damage.ts`, `src/sim/standup.ts`, `src/sim/match.ts`, `src/sim/outcome.ts`
- Test: `tests/zones.test.ts`

**Interfaces:**
- **Produces in `types.ts`:**
  - `Fighter` bekommt diese Felder, alle in `createFighter` vorbelegt:
    - `leg: number`, `body: number`, `swell: number` (je 0..100, Start 0)
    - `stance: 'ortho' | 'south'` (Start `'ortho'`)
    - `openUntil: number` (Start −1)
    - `liverAt: number` (Start −1)
  - `MatchEventType` bekommt `'legBuckle' | 'liverShot' | 'feinted' | 'pivot' | 'stanceSwitch'`.
  - `MatchEvent` bekommt `glancing?: boolean`.
- **Produces in `zones.ts`:**
  - `type Zone = 'head' | 'body' | 'leg'`
  - `zoneOf(move: MoveDef): Zone`: `high` ist Kopf, `mid` Körper, `low` Bein.
  - `reachFactor(move: MoveDef, dist: number): number`:
    - `dist / move.reach > 0.9` ergibt 0.65.
    - `< 0.35` ergibt 0.7, aber nur, wenn der Schlag nicht nah-tauglich ist. Nah-tauglich sind `kind` `knee` oder `elbow` oder `anim` in `hook`, `bodyHook`, `uppercut`, `overhand`, `clinchPunch`, `clinchUppercut`.
    - Sonst 1.
  - `maxStamina(f: Fighter): number` = `100 − 0.35·body`.
  - Konstanten: `LEG_BUCKLE = 85`, `LIVER_MIN = 60`, `LIVER_DELAY = 20`, `ZONE_RECOVERY = 8`.
- **Produces in `damage.ts`:**
  - `HitOptions` bekommt `dist?: number` (nur Stand-Schläge, nicht im Clinch) und `ropes?: boolean`.
  - `tickDelayed(m: Match): void` löst fällige Lebertreffer aus.
- **Produces in `standup.ts`:**
  - `atRopes(f: Fighter, opp: Fighter): boolean`:
    - `opp.x > f.x && f.x − ARENA_LEFT ≤ 14`, oder
    - `opp.x < f.x && ARENA_RIGHT − f.x ≤ 14`.
- **Regeln in `applyHit`:**
  - Mit Abstand: `mult *= reachFactor(...)`. Ist der Faktor 0.65, gibt es `glancing: true` und den Text `'GESTREIFT'`, sofern kein Konter.
  - Mit `ropes`: Schaden × 1.1.
  - **Zonenwert:**
    - `w = move.damage · mult · m.config.damageScale · (blocked ? 0.3 : 1)`.
    - Bein `leg += 1.4·w`, Körper `body += 1.5·w`, Kopf `swell += 0.8·w`, alles auf höchstens 100 begrenzt.
    - Kopf-Benommenheit × `(1 + 0.003·swell)`, mit der Schwellung vor diesem Treffer gerechnet.
  - **Bein knickt weg:**
    - Bedingung: sauberer `low`-Treffer mit `move.damage ≥ 8`, `leg ≥ LEG_BUCKLE` nach dem Treffer, und `m.phase === 'distance'`.
    - Folge: `def.daze = KNOCKDOWN_DAZE` und Event `legBuckle` mit `side` = Angreifer und Text `'BEIN KNICKT WEG!'`.
  - **Leber:**
    - Bedingung: sauberer `mid`-Treffer mit `move.damage ≥ 8`, `body ≥ LIVER_MIN` nach dem Treffer, kein Termin offen, und `random(m.rng) < (body − 40) / 100`.
    - Folge: `def.liverAt = m.tick + LIVER_DELAY`.
- **`tickDelayed`:**
  - Ist `liverAt ≥ 0` und `m.tick ≥ liverAt`, dann `liverAt = −1`.
  - Nur wenn `m.phase === 'distance'`: `daze = KNOCKDOWN_DAZE` und Event `liverShot` mit `side` = Gegner und Text `'LEBERTREFFER!'`.
  - Aufgerufen in `stepMatch` direkt vor `checkFinish`.
  - `endRound` setzt `liverAt = −1`.
- **Wirkungen:**
  - `walkSpeed` × `(1 − 0.35·leg/100)`.
  - `regenStamina(f, mult)` erholt mit `mult · (1 − body/200)` und höchstens bis `maxStamina(f)`.
  - `stepDistance` übergibt in den Seilen `mult · 0.5`.
  - `stepRoundBreak`: `leg` und `body` sinken um `ZONE_RECOVERY`, die Ausdauer steigt höchstens bis `maxStamina`, `swell` bleibt.
- **`resolveStrike`:**
  - Ohne Clinch übergibt es `dist` und `ropes: atRopes(defender, attacker)`.
  - Im Clinch keins von beiden.

- [ ] **Step 1: Tests in `tests/zones.test.ts`** (Kämpfe mit `createMatch('muaythai','boxing',1)`, Treffer direkt über `applyHit`, sofern nicht anders gesagt):
  - `zone: lowkick füllt bein, nicht körper oder kopf`
  - `zone: bein macht langsamer`: `walkSpeed` bei `leg` 100 ≈ 0.65 × bei 0.
  - `zone: bein knickt weg ab 85`: `leg` 80, dann ein sauberer Lowkick, danach `checkFinish`. Ergebnis: Phase `knockdown` und Event `legBuckle`.
  - `zone: geblockter lowkick knickt nichts weg und zählt 30 %`
  - `zone: körperschaden senkt maximale ausdauer`: `maxStamina` bei `body` 100 ist 65. Erholung aus 60 steigt nie über 65.
  - `zone: lebertreffer verzögert`: `body` 95, `m.rng` so gesetzt, dass der Wurf trifft (Saat durchprobieren, bis `random` < 0.55 ist). Nach dem Treffer noch kein Niederschlag. Nach 20 Ticks `stepMatch` mit leerem Intent: Phase `knockdown` und Event `liverShot`.
  - `zone: lebertreffer verfällt außerhalb des stands`: wie oben, aber vor Ablauf `m.phase = 'ground'` (mit `enterGround`). Kein Niederschlag, `liverAt` ist −1.
  - `zone: schwellung verstärkt benommenheit`: Gleicher Cross bei `swell` 0 und 100. Die Benommenheit ist um den Faktor 1.3 größer.
  - `abstand: spitze streift`: `resolveStrike` bei `dist` = 0.95·reach. Schaden ≈ 0.65 × voll, Event mit `glancing` und Text `'GESTREIFT'`.
  - `abstand: zu nah gestaucht, haken nicht`
  - `seile: in den seilen 10 % mehr schaden und halbe erholung`
  - `pause: bein und körper sinken um 8, schwellung bleibt`
  - `sparring: zonen wachsen halb so schnell`: `damageScale` 0.5.
  - `bestimmtheit: gleiche saat, gleiche eingaben, gleicher kampf`: Zwei KI-gegen-KI-Kämpfe, Saat 7, 3000 Ticks. Beide Male gleiche `leg`, `body`, `swell` und gleiche Event-Folge.
- [ ] **Step 2:** `npx vitest run tests/zones.test.ts`. Expected: FAIL (`zones` fehlt).
- [ ] **Step 3:** Umsetzen wie in den Interfaces.
- [ ] **Step 4:** Ganze Suite grün. Schlägt `tests/ai.test.ts` bei der Balance fehl, das Feintuning (Faktoren 1.4/1.5/0.8, `LEG_BUCKLE`) als Ruling ins Ledger. Keine Testschwellen lockern.
- [ ] **Step 5: Commit** `feat: trefferzonen, abstand und wucht`.

### Task 2: Seile, Herausdrehen und Auslage

**Files:**
- Modify: `src/sim/types.ts`, `src/sim/standup.ts`
- Test: `tests/ropes-sim.test.ts`

**Interfaces:**
- **Consumes:** `atRopes` und die Felder aus Task 1.
- **Produces in `types.ts`:** `FighterAction` bekommt `{ kind: 'pivot'; frame: number; total: number }` und `{ kind: 'switch'; frame: number; total: number }`.
- **Produces in `standup.ts`:**
  - `pivotFrames(f: Fighter): number` = `round(22 − footwork/100·8)`. Herausdrehen kostet 6 Ausdauer.
  - `SWITCH_FRAMES = 10`.
  - `stanceMult(att: Fighter, def: Fighter, move: MoveDef): number`:
    - Bei gleicher Auslage 1.
    - Sonst `move === att.style.moves.j` ergibt 0.9; `move === att.style.moves.k` oder `move.kind === 'kick'` ergibt 1.1; sonst 1.
- **Eingabe in `stepDistance`:** Ist der Kämpfer handlungsfähig und `i.pressed.up`, dann Herausdrehen bei `atRopes(f, opp)`, sonst Auslagenwechsel. Vorrang vor Schlag und Griff.
- **Herausdrehen:**
  - Zählt in `tickAction` hoch.
  - Am Ende: `d = opp.x − f.x`, `f.x = opp.x + sign(d)·max(|d|, 60)`, auf die Arena begrenzt. Danach beide `facing` neu setzen und Event `pivot` (ohne Text).
  - `isVulnerable` ist während `pivot` wahr. Ein Treffer bricht es ab, wie jeder Treffer die Aktion ersetzt.
- **Auslagenwechsel:** Am Ende von `switch` wird `stance` umgeschaltet, Event `stanceSwitch`. Nicht konteranfällig.
- **Wo der Faktor wirkt:** `resolveStrike` multipliziert `stanceMult` in den Treffer, im Stand wie im Clinch.
- **Handlungsfähigkeit:** `isActionable` ist bei `pivot` und `switch` falsch.

- [ ] **Step 1: Tests:**
  - `seile: in den seilen nur mit rücken zur grenze`: `atRopes` wahr bei x = 150 mit dem Gegner rechts, falsch mit dem Gegner links und falsch bei x = 200.
  - `herausdrehen: w in den seilen tauscht die seite`: Spieler bei 150, Gegner bei 220. W drücken, dann `pivotFrames` + 1 Ticks: Spieler rechts vom Gegner, beide in der Arena, `facing` stimmt, Ausdauer um 6 gesunken (mit Effizienz gerechnet ist es ≥ 4).
  - `herausdrehen: in der ecke mit gegner dicht dran bleibt alles in der arena`: Gegner bei 150 + 52, Gegner selbst nah an der Grenze. Danach Abstand ≥ `MIN_SEPARATION` und beide in [ARENA_LEFT, ARENA_RIGHT] (Review Focus 1).
  - `herausdrehen: ist konteranfällig`: Ein Treffer während `pivot` ist ein `counter`-Event.
  - `auslage: w in der mitte wechselt nach 10 ticks`
  - `auslage: offene auslage – k und tritte +10 %, j −10 %`
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün.
- [ ] **Step 5: Commit** `feat: seile mit herausdrehen, auslage wechseln`.

### Task 3: Finten

**Files:**
- Modify: `src/sim/types.ts`, `src/sim/standup.ts`
- Test: `tests/feint.test.ts`

**Interfaces:**
- **Produces:**
  - `FighterAction` bekommt `{ kind: 'feint'; frame: number; total: number }`.
  - `startFeint(f: Fighter): void`: `total = frames(f, 10)`, kostet 2 Ausdauer.
- **Eingabe:** `i.pressed.light && i.held.down` startet eine Finte statt eines Schlags.
- **Am Ende der Finte (`frame ≥ total`):** Wenn der Gegner jetzt `block`, `duck` oder `strike` hat und `opp.actionTicks ≤ total` (er hat in dieser Zeit neu damit angefangen):
  - `opp.openUntil = m.tick + 24`.
  - Event `feinted`, `side` = Fintierender, Text `'GETÄUSCHT!'`.
- **Offen (`m.tick < def.openUntil`), in `resolveStrike`:**
  - `blocked` ist falsch.
  - Ducken weicht nicht aus.
  - Ein Treffer zählt als Konter.

- [ ] **Step 1: Tests:**
  - `finte: s+j macht keinen schaden und dauert ~10 ticks`
  - `finte: wer darauf blockt, ist 24 ticks offen`: Gegner beginnt im Tick 3 zu blocken. Nach der Finte trifft ein Cross trotz Block als Konter.
  - `finte: wer schon vorher blockte, ist nicht getäuscht`
  - `finte: s+j ist kein jab mehr` (Gegenprobe: J allein schlägt).
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün.
- [ ] **Step 5: Commit** `feat: finten`.

### Task 4: KI nutzt alles und erkennt Muster

**Files:**
- Create: `src/ai/memory.ts`
- Modify: `src/ai/ai.ts`
- Test: `tests/ai-depth.test.ts`, bestehend `tests/ai.test.ts`

**Interfaces:**
- **Produces in `memory.ts`:** `class AttackMemory`
  - `constructor(minSamples: number)`
  - `observe(id: string): void`: zählt das Paar (vorige ID → diese ID).
  - `predict(): string | null`: Liefert die wahrscheinlichste nächste ID nach der zuletzt gesehenen, wenn diese Folge mindestens `minSamples` Mal vorkam und ihr Anteil ≥ 0.6 ist.
- **`PressKey`** bekommt `'up'`.
- **KI-Regeln:**
  - **Finten durchschauen:**
    - Eine Finte des Gegners (`oa.kind === 'feint'`) behandelt sie mit der Wahrscheinlichkeit `clamp(0.25 + reaction/40, 0.25, 0.8) · 0.5^k` wie einen Schlag (Block, also getäuscht). `k` = Finten des Gegners in den letzten 180 Ticks.
    - Sonst ignoriert sie die Finte.
  - **Selbst finten:** Statt eines Angriffs fintet sie mit 15 % (`hold.down` + `press light`). In den nächsten 30 Ticks schlägt sie zu, sobald `opp.openUntil > m.tick` ist und ein Schlag in Reichweite liegt.
  - **Seile:**
    - Steht der Gegner in den Seilen und ist `aggression > 0.5`, dann geht sie auf ihn zu, und die Angriffs-Wahrscheinlichkeit steigt × 1.5.
    - Steht sie selbst in den Seilen und wird nicht gerade angegriffen, drückt sie W mit der Wahrscheinlichkeit `0.02·(0.5 + footwork/100)` je Tick.
  - **Auslage:** Bei `dist > 150` und nicht in den Seilen wechselt sie mit 0.0015 je Tick, bei `stance` `kickboxing`, `karate` und `muaythai` mit 0.003.
  - **Muster:**
    - `AttackMemory(reaction ≤ 14 ? 3 : 5)` nimmt jeden neu begonnenen Schlag des Gegners auf (`move.id`).
    - Beginnt der Gegner einen Schlag mit `id === predict()` (vor dem Aufnehmen gefragt), dann `seeAt = 2` und Abwehr-Wahrscheinlichkeit 0.85.
    - In den folgenden 40 Ticks bestraft sie offene Gegner mit 0.6 statt 0.25.
  - **Abstand:** `movesInRange` nimmt einen Schlag nur im Bereich `[0.55, 0.88]·reach`. Für nah-taugliche Schläge (wie in `reachFactor`) gilt `[0.3, 0.88]`.

- [ ] **Step 1: Tests:**
  - `memory: lernt jab→cross nach 3 wiederholungen`, `memory: ohne klares muster keine vorhersage`
  - `ki: durchschaut wiederholte angriffe`: Ein Skript-Spieler wiederholt Jab, Cross, Jab, Cross … Die Blockquote der KI in den letzten 20 Angriffen ist höher als in den ersten 10.
  - `ki: fällt auf dauer-finten immer seltener herein`: Ein Skript-Spieler fintet alle 40 Ticks. Die Anzahl `feinted` in den Finten 11–20 ist kleiner als in 1–10 (Review Focus 3).
  - `ki: dreht sich aus den seilen heraus` (innerhalb von 300 Ticks ein `pivot`-Event).
  - `ki: nutzt finten und wechselt die auslage` (über 10 KI-Kämpfe kommen beide Events vor).
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün, insbesondere `tests/ai.test.ts`. Abweichungen beim Feintuning als Ruling ins Ledger, keine Testschwellen lockern.
- [ ] **Step 5: Commit** `feat: ki nutzt seile, finten, auslage und erkennt muster`.

### Task 5: Sichtbare Folgen, Einblendungen und Steuerung

**Files:**
- Modify: `src/render/animator.ts`, `src/render/figure.ts`, `src/ui/screens.ts`, `src/render/hud.ts`, `README.md`
- Test: `tests/depth-view.test.ts`, bestehend `tests/hud-hints.test.ts`

**Interfaces:**
- **Consumes:** Felder und Aktionen aus Tasks 1–3.
- **Produces:**
  - `fightLook(f: { stamina: number; health: number; swell?: number })`: `bruise = clamp01(max(swell/100, (100 − health)/200))`.
  - **Animator:**
    - Bei `stance === 'south'` tauscht die Stand-Haltung N- und F-Winkel: `uArm`, `fArm`, `thigh`, `shin`.
    - Finte: die Jab-Haltung, zu höchstens 40 % ausgestreckt, dann zurück.
    - `pivot`: Drehung, `turn` von 1 nach −1, `ax` gleitet zum Ziel.
    - `switch`: kurzer Wechselschritt.
    - **Hinken** ab `leg > 30`: Im Gang sinkt das Becken auf der Seite des getroffenen Beins periodisch, bis 6 px bei `leg` 100.
    - **Krümmung** ab `body > 50`: Rumpf bis +12° nach vorn, hintere Hand tiefer am Körper.
  - **FightScreen:**
    - `legBuckle`, `liverShot` und `feinted` kommen in `BIG_EVENTS`.
    - Bei Treffern mit `glancing` gibt es die Einblendung `'GESTREIFT'` (klein, grau).
  - **`controlHints`:** In `distance` und in den Seilen ersetzt `{ keys: ['W'], label: 'Herausdrehen' }` den Clinch-Hinweis. Weiter genau 4 Hinweise.
  - **Steuerung** (Auswahl-Bildschirm, STAND-Zeile): `W Auslage / aus den Seilen   S+J Finte` ergänzen. Passt die Zeile nicht, eine Zeile `TAKTIK:` dazu.
  - **README:** in der Steuerungstabelle W und S + J.

- [ ] **Step 1: Tests:**
  - `bild: linksauslage tauscht vorderen fuß`: Stand-Ziel mit `south` hat `thighN`/`thighF` vertauscht gegenüber `ortho`.
  - `bild: hinken senkt das becken im gang`: Über 60 Ticks Gehen ist die `ay`-Schwankung bei `leg` 100 größer als bei 0.
  - `bild: körperschaden krümmt`
  - `bild: schwellung im gesicht aus der schwellung`: `fightLook({stamina:100, health:100, swell:80}).bruise === 0.8`.
  - `hinweise: in den seilen steht w herausdrehen, sonst clinch`
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** Ganze Suite grün. Sichtprüfung im Browser: Kontaktbogen mit Lowkicks bis zum Wegknicken, Finte, Herausdrehen, Linksauslage.
- [ ] **Step 5: Commit** `feat: sichtbare folgen, einblendungen und steuerung`.

### Task 6: Leistung, E2E, README, Veröffentlichen

**Files:** `README.md`

- [ ] **Step 1:** Browser-Messung: im Mittel ≤ 8 ms, Vergleich mit `origin/main`.
- [ ] **Step 2:** `smoke.mjs`, `career.mjs`, `week.mjs`. Expected: OK.
- [ ] **Step 3:** README: Abschnitt „Etappe 11: Kampftiefe“ und der Spec-Verweis in der Design-Liste.
- [ ] **Step 4:** Build, Artifact neu veröffentlichen, Push.
- [ ] **Step 5: Commit** `docs: Etappe 11 Kampftiefe im README`.
