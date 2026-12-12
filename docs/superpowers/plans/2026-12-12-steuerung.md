# Etappe 6: Einfachere Kampfsteuerung – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jede Kampftaste hat in jeder Lage einen festen Job. Das Spiel wählt die Technik, und eine Hinweisleiste mit höchstens 4 Einträgen zeigt, was gerade geht.

**Architecture:**
- Die Eingabe-Auswertung in der Simulation (`src/sim/grapple.ts`, `src/sim/ground.ts`, `src/sim/submission.ts`) bekommt die neuen Regeln. Alte Kombos bleiben als stille Zweitwege.
- Die KI (`src/ai/ai.ts`) folgt denselben Regeln.
- Die Anzeige (`src/render/hud.ts`, `src/ui/screens.ts`) zeigt Hinweise als Tasten-Kästchen.
- Die Übungen (`src/drills/*`) werden auf Timing-Abwehr und "zum Gegner + I" umgestellt.

**Tech Stack:** TypeScript 5.9, Vite 8, Vitest (globals), Canvas 2D, Playwright für E2E.

**Spec:** `docs/superpowers/specs/2026-12-12-steuerung-design.md`

## Global Constraints

**Feste Tastenjobs:**
- J/K/L leicht/schwer/Kick; am Boden ist L die Submission.
- I greifen (Kontext).
- Leertaste Abwehr.
- ↑ raus: im Clinch halten = lösen, am Boden tippen = aufstehen.

**Stille Zweitwege bleiben:** ↓+I Shoot im Stand, ↓+I Befreien unten, ↑+I aufstehen, ↓+K/↓+L/↓+L-Submission. Nur ↓+I im Clinch (Guard ziehen, BJJ) bleibt als sichtbare Kombo.

**Zahlen:**
- Abwehrzone am Boden beginnt bei `ceil(window * 0.5)`.
- Sprawl-Fenster: `18 + tdDefense/100 * 10`.

**Regeln für Abwehr und Hinweise:**
- `PendingAction.defense` ist `'ok' | 'early' | null`.
- `dirKey` dient nur noch dem Bild und darf `m.rng` nicht verbrauchen. Seeds in Tests hängen an der Reihenfolge der Zufallszahlen.
- Hinweisleiste: höchstens 4 Einträge `{ keys: string[]; label: string }`.

**Grenzen:**
- Stadtsteuerung, ↓-Schlagvarianten in Pratzen-Übungen und die Balance (außer den genannten Fenstern) bleiben unverändert.
- Das Spiel soll nicht leichter werden. Bodenabwehr bleibt ein Timing-Test.
- Texte sind auf Deutsch.

**Commits:** Jeder Commit endet mit den zwei Zeilen
```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01F6qxUTjV5rfuGnomNf9VTq
```

**Testbefehl gesamt:** `npx vitest run` und `npx tsc --noEmit`.

## Review Focus

1. **Leertaste gehalten (Decken gegen Bodenschläge), dann startet der Gegner einen Pass.** Halten zählt nicht als Abwehr, ein neuer Druck in der Zone schon. Ein Druck gegen einen laufenden gegnerischen Bodenschlag darf die Abwehr nicht sperren. (Task 2)
2. **Rückwärts laufen + I** startet den Clinch-Griff, keinen Shoot. (Task 1)
3. **↑ unten in Side Control oder Mount**, wo man nicht aufstehen kann: Es passiert nichts, keine Aktion und keine Sperre. (Task 2)
4. **Kämpfer haben die Seiten getauscht:** Der Takedown-Pfeil in der Hinweisleiste folgt der Blickrichtung. (Task 4)
5. **Erster Druck einer Submission:** keine falsche "ZU LANGSAM"-Rückmeldung. (Task 3)

---

### Task 1: Stand und Clinch – Shoot mit "zum Gegner + I", großzügiger Sprawl, ↑ löst

**Files:**
- Modify: `src/sim/grapple.ts`, `src/ai/ai.ts`
- Test: `tests/grapple.test.ts`, `tests/ai.test.ts`

**Interfaces:**
- Produces: `sprawlWindow(def: Fighter): number` (neue Formel), `tryStartGrappleFromDistance(f, i)` mit neuer Regel.

- [ ] **Step 1: Failing tests** in `tests/grapple.test.ts`. Spieler 0 steht links und blickt nach rechts; nutze die bestehenden Helfer `run`, `tap`, `place`, `intoClinch`.
  - `test('zum gegner laufen + I startet den shoot')`: `place(m, 560, 640)`, `run(m, 1, tap({ grab: true }, { right: true }))`. Erwartung: `m.fighters[0].action` ist `{ kind: 'grapple', grapple: 'shoot' }` (per `toMatchObject`).
  - `test('I ohne laufen greift zum clinch')`: wie oben ohne `right`. Erwartung: `grapple: 'clinchEntry'`.
  - `test('rückwärts laufen + I greift zum clinch, kein shoot')`: mit `{ left: true }`. Erwartung: `grapple: 'clinchEntry'`.
  - `test('sprawl-fenster: 18 ticks ohne, 28 mit voller takedown-abwehr')`: Fighter-Objekt mit `style.stats.tdDefense` 0 bzw. 100 (Kopie von `createMatch(...).fighters[1]` mit überschriebenem Stat). Erwartung: `sprawlWindow` liefert 18 bzw. 28.
  - `test('↑ halten löst den clinch')`: `intoClinch(m)`, dann `run(m, clinchBreakHold(m.fighters[0], m.fighters[1]) + 2, intent({ up: true }))`. Erwartung: `m.phase === 'distance'`.
- [ ] **Step 2: Run** `npx vitest run tests/grapple.test.ts`. Expected: die 5 neuen Tests schlagen fehl, die alten laufen.
- [ ] **Step 3: Implementieren in `src/sim/grapple.ts`:**
  - `tryStartGrappleFromDistance`: Shoot, wenn `held.down` oder die Richtung zum Gegner gehalten wird (`facing === 1 ? right && !left : left && !right`). Sonst `clinchEntry`.
  - `sprawlWindow` = `18 + (tdDefense / 100) * 10`.
  - `stepClinch`: `away || i.held.up` zählt für `awayTicks`.
  - Doc-Kommentar zu `tryStartGrappleFromDistance` anpassen.
- [ ] **Step 4: Failing test** in `tests/ai.test.ts`: `test('ki schießt mit zum gegner + I, nie mit ↓')`. Zwei Wrestling-KIs, 3000 Ticks. Jeden Intent mit `pressed.grab` in Phase `distance` sammeln. Erwartung: mindestens einer vorhanden, und keiner hat `held.down`.
- [ ] **Step 5: Implementieren in `src/ai/ai.ts` `distance()`:** An beiden Shoot-Stellen (Shoot unter hohem Schlag, Grappler-Shoot) `hold[toward] = true` statt `hold.down = true`.
- [ ] **Step 6: Run** `npx vitest run tests/grapple.test.ts tests/ai.test.ts`. Expected: alles grün, auch Balance- und Konter-Tests.
- [ ] **Step 7: Commit** `feat: Takedown mit zum Gegner + I, großzügiger Sprawl, ↑ löst den Clinch`.

### Task 2: Boden – ↑ steht auf, Abwehr nur noch Timing

**Files:**
- Modify: `src/sim/types.ts`, `src/sim/ground.ts`, `src/render/animator.ts`, `src/ai/ai.ts`
- Test: `tests/ground.test.ts`, `tests/ai.test.ts`

**Interfaces:**
- Produces:
  - `defenseZoneStart(window: number): number` in `src/sim/ground.ts`, = `Math.ceil(window * 0.5)`.
  - `PendingAction.defense: 'ok' | 'early' | null`.
  - `PendingAction.dirKey`: nur Bild.

- [ ] **Step 1: Failing tests** in `tests/ground.test.ts`. Die zwei Richtungstests werden ersetzt.
  - `test('leertaste in der zone wehrt den pass ab')`: Spieler 0 oben startet Pass. Spieler 1 drückt Block genau beim Tick, an dem `pending.frame === defenseZoneStart(pending.window)`. Erwartung: Event-Text `'ABGEWEHRT!'`, Position unverändert. Mit `m.rng.seed = seedWhere(false)` (erste Zufallszahl > 0.97) scheitert ein abgewehrter Pass sicher; Aufbau wie im alten Test `richtige abwehrseite stoppt den pass`.
  - `test('leertaste vor der zone ist zu früh und wehrt nicht ab')`: Druck bei `frame === 1`. Erwartung: `pending.defense === 'early'` direkt nach dem Druck. Mit `seedWhere(true)` gelingt der Pass (Position `halfGuard`).
  - `test('gehaltene leertaste ohne neuen druck wehrt nicht ab')`: Spieler 1 hält Block die ganze Zeit (der erste Druck liegt vor dem Pass). Erwartung: `pending.defense === null` am Ende des Fensters.
  - `test('leertaste gegen laufenden bodenschlag sperrt die abwehr nicht')`: Spieler 0 oben schlägt (J). Spieler 1 drückt Block, während `g.strike` läuft. Erwartung: `m.fighters[1].defendLockout === 0`.
  - `test('↑ tippen steht aus der guard auf')`: oben in closedGuard, `tap({ up: true })`, mit `seedWhere(true)`. Erwartung: nach dem Fenster `m.phase === 'distance'`.
  - `test('unten in side control: ↑ macht nichts')`: Erwartung: `ground.pending === null` und `defendLockout === 0`.
  - Den bestehenden Spam-Test so anpassen, dass ein Druck **ohne Richtung** auch sperrt.
- [ ] **Step 2: Run** `npx vitest run tests/ground.test.ts`. Expected: neue und angepasste Tests schlagen fehl.
- [ ] **Step 3: Implementieren:**
  - `types.ts`: `defense: 'ok' | 'early' | null`. Kommentar: `dirKey` nur fürs Bild.
  - `ground.ts` `groundActionFor`: Aufstehen bei `pressed.up` oder `pressed.grab && held.up`.
  - `ground.ts` Abwehrschleife:
    - Druck bei gegnerischer Aktion mit `defense === null` und ohne Sperre: `frame >= defenseZoneStart(window)` setzt `'ok'`, sonst `'early'`.
    - Sonst sperrt ein Druck `DEFEND_LOCKOUT`, außer ein gegnerischer `g.strike` läuft.
  - `dirKey` beim Start: gehaltene Richtung, sonst `m.tick % 2 === 0 ? 'left' : 'right'`. Kein `random`.
  - `resolvePending`: `defended = p.defense === 'ok'`.
  - `sideKey` bleibt für `dirKey`.
- [ ] **Step 4: `animator.ts`:** Verschiebung nur bei `p.defense === 'ok'`, Richtung aus `p.dirKey`.
- [ ] **Step 5: KI-Abwehr in `ai.ts` `ground()`:**
  - Pro Aktion einmal würfeln, ob sie richtig abwehrt: Wahrscheinlichkeit `0.4 + groundDefense/100*0.3`, wie heute. Gemerkt über die Aktions-ID `m.tick - pending.frame`.
  - Bei "richtig": `press.push('block')`, sobald `frame >= max(defenseZoneStart(window), reaction)`.
  - Bei "falsch": nicht drücken.
  - Keine Richtungstasten mehr.
  - Aufstehen: `hold.up` + `press 'grab'` bleibt (Zweitweg).
- [ ] **Step 6: Run** `npx vitest run tests/ground.test.ts tests/ai.test.ts tests/animator.test.ts`. Expected: grün, auch `reaktionszeit ist einstellbar`.
- [ ] **Step 7: Commit** `feat: Bodenabwehr nur noch Timing, ↑ steht auf`.

### Task 3: Submission – Rückmeldung pro Druck

**Files:**
- Modify: `src/sim/types.ts` (SubmissionState), `src/sim/submission.ts`, `src/render/hud.ts` (`drawStruggle`)
- Test: `tests/submission.test.ts`

**Interfaces:**
- Produces:
  - `export type PressQuality = 'good' | 'fast' | 'slow'` (in `types.ts`).
  - `SubmissionState.lastQuality: [PressQuality | null, PressQuality | null]`.
  - `pressQuality(interval: number): PressQuality`: `< RHYTHM_MIN` gibt `'fast'`, `<= RHYTHM_MAX` gibt `'good'`, sonst `'slow'`.

- [ ] **Step 1: Failing tests:**
  - `test('rückmeldung: erster druck ohne urteil, dann gut, zu schnell, zu langsam')`:
    - Angreifer drückt bei Tick 0. Erwartung: `lastQuality[att] === null`.
    - Dann +12 Ticks. Erwartung: `'good'`.
    - Dann +3 Ticks. Erwartung: `'fast'`.
    - Dann +40 Ticks. Erwartung: `'slow'`.
  - `test('pressQuality grenzen')`: `pressQuality(7) === 'fast'`, `8` und `24` geben `'good'`, `25` gibt `'slow'`.
- [ ] **Step 2: Run** `npx vitest run tests/submission.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementieren:**
  - `startSubmission` setzt `lastQuality: [null, null]`.
  - In `stepSubmission`: Urteil nur, wenn der vorige Druck in diesem Griff lag (`lastPress >= m.tick - s.ticks`), sonst `null`. `rhythmFactor` bleibt.
  - `drawStruggle`:
    - Unter dem Ring für den Spieler `GUT` (#66bb6a), `ZU SCHNELL` (#ef5350) oder `ZU LANGSAM` (#ffca28`), solange `m.tick - lastPress[player] < 30`.
    - Untertitel: `IM TAKT DES RINGS DRÜCKEN – ZUDRÜCKEN!` bzw. `… – BEFREIEN!`.
- [ ] **Step 4: Run** `npx vitest run tests/submission.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: Submission zeigt pro Druck, ob er im Takt war`.

### Task 4: Hinweisleiste, Abwehrzone im HUD, Texte

**Files:**
- Modify: `src/render/hud.ts`, `src/ui/screens.ts`, `src/ui/locker.ts`
- Create test: `tests/hud-hints.test.ts`
- Test: `tests/ui-fight.test.ts`

**Interfaces:**
- Consumes: `defenseZoneStart`, `availableSub`, `POSITIONS`, `SUBMISSIONS`.
- Produces: `export interface ControlHint { keys: string[]; label: string }` und `export function controlHints(m: Match, player: Side): ControlHint[]`. Ersetzt `controlsHint`.

**Inhalte (exakt):**
- `distance`:
  1. `J K L` Schläge
  2. `I` Clinch
  3. `→ I` bzw. `← I` (nach `facing` des Spielers) Takedown
  4. `LEER` Block · Sprawl
- `clinch`:
  1. `J K L` Knie · kurze Schläge
  2. `I` Wurf, wenn `style.grappling.clinchTakedown.kind === 'throw'`, sonst Takedown
  3. `LEER` Abwehr
  4. `↑` lösen (halten)
- `ground`, in dieser Reihenfolge und nur was möglich ist:
  1. `I`: oben `Pass` (wenn `advance`); unten `Sweep` (wenn `sweep`), sonst `Befreien` (wenn `escape`)
  2. `L` Name der Submission aus `availableSub(f, pos, top, false)` über `SUBMISSIONS[id].name`
  3. `J K` Schläge, wenn der Schlag-Faktor > 0
  4. `↑` Aufstehen, wenn erlaubt
- `submission`: `J` im Takt des Rings.
- `knockdown`, wenn der Gegner liegt: `I` nachsetzen.
- Sonst `[]`.

- [ ] **Step 1: Failing tests** in `tests/hud-hints.test.ts`:
  - `test('stand: vier hinweise, takedown-pfeil folgt der blickrichtung')`: Erwartung mit `facing 1`: Keys enthalten `['→','I']`. Nach `m.fighters[0].facing = -1`: `['←','I']`. Länge 4.
  - `test('clinch: judo wirft, boxer macht takedown, ↑ löst')`.
  - `test('boden: bjj unten in der guard zeigt sweep und triangle, nie mehr als 4')`.
  - `test('boden: unten im mount steht befreien, kein aufstehen')`.
  - `test('abwehrzone: zu früh wird angezeigt')`: `drawHud` mit `fakeCtx`, gegnerische `pending` mit `defense: 'early'`. Erwartung: Texte enthalten `ZU FRÜH`. Bei `frame >= defenseZoneStart` und `defense null` enthalten sie `LEERTASTE!`.
- [ ] **Step 2: Run** `npx vitest run tests/hud-hints.test.ts`. Expected: FAIL (`controlHints` fehlt).
- [ ] **Step 3: Implementieren:**
  - `controlHints` in `hud.ts`.
  - `drawPending`:
    - Zeitbalken mit gelb markierter Zone, ab `defenseZoneStart`.
    - Eigene Aktion: nur der Name, ohne Pfeil.
    - Gegneraktion:
      - vor der Zone `GLEICH …` (grau);
      - in der Zone pulsierend `LEERTASTE!` (gelb);
      - `defense 'ok'` → `ABWEHR GESETZT`;
      - `'early'` → `ZU FRÜH`.
  - Kampfbildschirm (`screens.ts`): untere Leiste zeichnet jede Taste als Kästchen (heller Rahmen, Zeichen darin) und daneben das Wort, mittig zentriert. `controlsHint` wird entfernt.
- [ ] **Step 4: Texte:** `screens.ts` Steuerungs-Kasten der Stil-Auswahl, exakt:
  ```
  'STAND:  ← → bewegen   J leicht   K schwer   L Kick   ↓ ducken   LEERTASTE blocken',
  'GREIFEN:  I Clinch   zum Gegner laufen + I Takedown   –   LEERTASTE, wenn er schießt: Sprawl',
  'CLINCH:  J/K/L kurze Schläge, Knie   I Takedown/Wurf   ↑ halten: lösen   (BJJ: ↓+I Guard ziehen)',
  'BODEN:  I Pass/Sweep/Befreien   L Submission   J/K Schläge   ↑ aufstehen   LEERTASTE in der gelben Zone',
  'SUBMISSION:  im Takt des Rings drücken   ·   ESC im Kampf: Pause',
  ```
  In `locker.ts`: `shoot: 'Shoot: zum Gegner + I'`.
- [ ] **Step 5: Test** in `tests/ui-fight.test.ts`: `test('kampf zeigt die hinweisleiste als tasten mit wort')`. Schnellkampf starten, ein paar Ticks, zeichnen mit `fakeCtx`. Erwartung: Texte enthalten `Clinch` und `Takedown`.
- [ ] **Step 6: Run** `npx vitest run tests/hud-hints.test.ts tests/ui-fight.test.ts`, dann `npx tsc --noEmit`. Expected: grün und sauber.
- [ ] **Step 7: Commit** `feat: Hinweisleiste mit höchstens 4 Tasten, Abwehrzone im HUD`.

### Task 5: Übungen umstellen

**Files:**
- Modify: `src/drills/grappling.ts`, `src/drills/types.ts`, `src/drills/info.ts`
- Modify: `tests/drillbot.ts`
- Test: `tests/drills-grappling.test.ts`

**Interfaces:**
- Consumes: `defenseZoneStart`, `PendingAction.defense`.
- Produces: `DrillCall.toward?: boolean`. `callKeys` zeigt dafür `→ + I`; der Spieler steht in Übungen links und blickt nach rechts, das ist in Step 3 zu prüfen.

- [ ] **Step 1: Failing test:** `test('positions: leertaste vor der zone zählt nicht')`. Ein Bot, der bei jeder Partneraktion sofort (Frame 1) Block drückt, bekommt höchstens 2 Sterne.
- [ ] **Step 2: Run** `npx vitest run tests/drills-grappling.test.ts`. Expected: der neue Test schlägt fehl, ebenso die Perfekt-Bot-Tests für osaekomi/positions (der Bot drückt noch mit Richtung).
- [ ] **Step 3: Implementieren:**
  - `grappling.ts` `rollFor` (Positionen/Osaekomi): Verteidigung `'ok'` nach denselben Regeln wie in der Simulation.
  - Partner-Angriff ohne Richtungstaste.
  - Ansage ohne Pfeil. Das Fenster öffnet, wenn die Zone beginnt, und schließt am Fensterende.
  - Shoot-Timing-Ansage: `toward: true` statt `down: true`.
  - `info.ts`: `callKeys` für `toward`; neue Texte exakt:
    - shootTiming: `Der Partner jabbt. Sobald er ausholt: auf ihn zu laufen und I – unter dem Schlag zum Takedown.`
    - osaekomi: `Oben halten. Will der Partner raus: Leertaste, sobald der Balken die gelbe Zone erreicht – nicht früher.`
    - positions: `Angriffe des Partners: Leertaste in der gelben Zone. Bei „Pass!“, „Sweep!“, „Befreien!“ selbst mit I.`
    - subChain: `Bei der Ansage mit L (↓L) ansetzen, dann im Takt des Rings drücken – nicht hämmern.`
  - `drillbot.ts`: Abwehr ohne Richtung, Druck bei `frame >= defenseZoneStart(window)`. Bei `c.toward` die Richtung zum Gegner halten.
- [ ] **Step 4: Run** `npx vitest run` (ganze Suite) und `npx tsc --noEmit`. Expected: alles grün.
- [ ] **Step 5: Commit** `feat: Übungen nutzen Timing-Abwehr und zum Gegner + I`.

### Task 6: E2E, README, Build, Veröffentlichen, Push

**Files:**
- Modify: `README.md`, ggf. `tests/e2e/smoke.mjs`

- [ ] **Step 1:** README:
  - Steuerungstabelle:
    - Stand: wie Kasten.
    - Greifen: `I Clinch · zum Gegner laufen + I Takedown · Sprawl: Leertaste, wenn er schießt`.
    - Clinch: `I Takedown/Wurf · ↓+I Guard ziehen (BJJ) · J/K/L kurze Schläge, Knie · ↑ halten: lösen`.
    - Boden: `I Pass/Sweep/Befreien · L Submission · J/K Schläge · ↑ aufstehen · Leertaste in der gelben Zone: abwehren`.
    - Submission: `im Takt des Rings drücken`.
  - Abschnitt "Etappe 6" mit 3–4 Sätzen.
- [ ] **Step 2:** `npm run build`. Vite-Preview auf Port 4173 im Hintergrund starten. `node tests/e2e/smoke.mjs`, `career.mjs`, `week.mjs` ausführen. Expected: alle OK.
- [ ] **Step 3:** Screenshots (deviceScaleFactor 1) prüfen: Stand-Hinweisleiste, Boden mit gegnerischer Aktion (Zone sichtbar), Submission mit Rückmeldung. Danach den Preview-Server stoppen.
- [ ] **Step 4:** Commit `docs: README Etappe 6`. Artifact `6b359fe3-fa54-4a34-bbfb-0e56c8bf9bc1` mit `dist/index.html` neu veröffentlichen (vorher `list_files`). Push auf `claude/confident-allen-tv72cy`.
