# Gyms und Training (Etappe 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein eigener, gespeicherter Kämpfer trainiert in sieben individuell gestalteten Gyms (Übungen, Sparring, Schnelltraining), steigt in Rängen auf, lernt Techniken aller Stile und kämpft mit seinem Mix im Underground.

**Architecture:** Fortschritt (Profil, Techniken, Trainingsrechnung) ist reine Logik in `src/progress`. Vor jedem Kampf und jeder Übung wird das Profil mit `buildStyle` zu normalen `StyleDef`-Daten; die Kampf-Simulation bleibt bis auf bekannte Submissions und einen Schadensfaktor unverändert. Übungen (`src/drills`) sind Kampf-Simulationen mit Skript-Partner und Wertung. Gyms und Trainer sind Daten plus je eine Kulissen-Zeichnung. Speichern über eine Schnittstelle mit `db`- und `localStorage`-Umsetzung.

**Tech Stack:** TypeScript 5.9, Vite 8 + vite-plugin-singlefile, Vitest 5, Canvas 2D, Playwright (vorinstalliert) für den Browser-Test.

**Spec:** `docs/superpowers/specs/2026-12-10-gyms-training-design.md` (baut auf `docs/superpowers/specs/2026-12-10-kampf-kern-design.md` auf)

## Global Constraints

- Kein Gi, nirgends (auch nicht als Deko im No-Gi Lab oder Dojo). BJJ ist reines No-Gi.
- Kämpfer tragen nie Handschuhe und sind barfuß; nur Trainer halten Pratzen bzw. Thai-Pads.
- Alle Texte im Spiel auf Deutsch.
- Simulation und Übungen deterministisch: kein `Math.random`, Zufall nur über `Match.rng`/`random()`.
- 60 Ticks pro Sekunde, logische Bildgröße 1280×720, Boden bei `FLOOR_Y` 640.
- Spielstand hat `version: 1`; Laden darf nie still löschen.
- Bis zu drei Kämpfer (Speicherplätze).
- Gym- und Trainernamen genau wie im Spec: Kalles Boxkeller/Onkel Kalle, Fight Factory/Mira, Tiger-Camp/Kru Somchai, Ringerhalle Nord/Coach Brandt, Dojo Mori/Sensei Mori, No-Gi Lab/Rafa, Dojo Kiai/Sensei Ito.
- Ränge: BJJ Weiß, Blau, Lila, Braun, Schwarz; Judo und Karate Weiß, Gelb, Grün, Braun, Schwarz; sonst Neuling, Amateur, Fortgeschritten, Wettkämpfer, Meister.
- Gegnerstärken: Neuling 0.55, Amateur 0.70, Profi 0.85, Meister 1.0.
- Schnelltraining bringt etwa 40 % des Ertrags einer perfekten Übung.
- Bestehende Tests (inklusive Balance-Test 15–85 %) bleiben grün.

## Review Focus

1. **Alter, kaputter oder unvollständiger Spielstand** (fehlende Felder, unbekannte Technik-IDs, falscher Typ): Spiel startet, repariert mit Standardwerten, löscht nichts. → Test in Task 4.
2. **`db` nicht verfügbar oder langsam** (abgemeldet, `use("db")` braucht 60 s oder liefert `null`): Titelbild bleibt bedienbar, nach spätestens 10 s wird lokal gespeichert, mit Hinweis. → Test in Task 4.
3. **Belegung mit ungültiger Technik** (nicht gelernt, falscher Platz, leerer Pflichtplatz): `buildStyle` ersetzt sie durch die Grundstil-Technik. → Test in Task 2.
4. **Tasten-Hämmern und Nichtstun in jeder Übung**: Hämmern ergibt höchstens 2 Sterne, Nichtstun 1 Stern, keine Übung hängt. → Tests in Task 5 und 6.
5. **Werte laufen über**: kein Wert über 100 oder über der Gym-Decke, kein negativer Zuwachs, 50× Schnelltraining bringt einen Wert nicht auf die Decke. → Test in Task 3.

---

### Task 1: Simulation – bekannte Submissions, Schadensfaktor, Stile als Daten an `createMatch`

**Files:** Modify `src/sim/types.ts`, `src/sim/ground.ts`, `src/ai/ai.ts`, `src/sim/damage.ts`, `src/sim/match.ts`, `src/sim/styles/*.ts`; Create `src/sim/scale.ts`; Test `tests/ground.test.ts`, `tests/match.test.ts`

**Interfaces:**
- Produces: `type SubFamily = 'armbar' | 'triangle' | 'kimura' | 'rnc'`; `SUB_FAMILY: Record<SubmissionId, SubFamily>` (armbarGuard→armbar, kimuraHalf→kimura) in `ground.ts`; `StyleDef.submissions: SubFamily[]`; `availableSub(f: Fighter, pos: GroundPosition, top: boolean, alt: boolean): SubmissionId | null`; `MatchConfig.damageScale: number` (Standard 1); `createMatchFromDefs(a: StyleDef, b: StyleDef, seed: number, config?: Partial<MatchConfig>): Match` (`createMatch` ruft es auf); `scaleStyle(s: StyleDef, factor: number): StyleDef` (alle Werte × factor, gerundet, mindestens 1).
- Style-Submissions: bjj alle vier; judo armbar, kimura, rnc; wrestling kimura; boxing, kickboxing, muaythai, karate keine.

- [ ] **Step 1: Failing tests**
  - `ground.test.ts` › `'ohne gelernte submission passiert bei L am boden nichts'`: boxing oben in `mount`, L gedrückt → kein `pending`, Phase bleibt `ground`.
  - `ground.test.ts` › `'bjj kann aus der guard triangle und armbar, judo keine triangle'`: `availableSub` für bjj unten closedGuard → `'triangle'`, mit alt → `'armbarGuard'`; judo unten closedGuard ohne alt → `null`, mit alt → `'armbarGuard'`.
  - `match.test.ts` › `'damageScale 0.5 halbiert den schaden'`: gleicher Jab in zwei Kämpfen, Gesundheitsverlust mit 0.5 ist halb so groß (±0.01).
  - `match.test.ts` › `'createMatchFromDefs nimmt fertige stildaten, scaleStyle senkt werte'`: `scaleStyle(boxing, 0.55).stats.power === 47`; Kampf mit skaliertem Stil läuft 600 Ticks ohne Fehler.
- [ ] **Step 2:** `npx vitest run tests/ground.test.ts tests/match.test.ts` → die neuen Tests scheitern.
- [ ] **Step 3:** Umsetzen. `groundActionFor` und die KI-Bodenwahl nutzen beide `availableSub`. `applyHit` multipliziert mit `m.config.damageScale`.
- [ ] **Step 4:** `npx vitest run` → alles grün, Balance-Test inklusive.
- [ ] **Step 5:** Commit `feat: gelernte Submissions, Schadensfaktor und fertige Stildaten im Kampf`.

### Task 2: Kämpfer-Profil, Technik-Katalog, `buildStyle`

**Files:** Create `src/progress/types.ts`, `src/progress/techniques.ts`, `src/progress/profile.ts`; Test `tests/progress.test.ts`

**Interfaces:**
- Consumes: `STYLES`, `StyleDef`, `SubFamily` (Task 1).
- Produces:
  - `type SlotId = 'j'|'k'|'l'|'downK'|'downL'|'clinchJ'|'clinchK'|'clinchL'|'shoot'|'clinchTakedown'|'pullGuard'`
  - `interface TechniqueDef { id: string; style: StyleId; rank: number; slot: SlotId | 'sub'; name: string; move?: MoveDef; takedown?: TakedownDef; sub?: SubFamily }` – ID-Schema `${style}.${slot}` bzw. `${style}.sub.${family}`.
  - `TECHNIQUES: TechniqueDef[]`, `techniqueById(id): TechniqueDef | undefined`, `techniquesOf(style, maxRank): TechniqueDef[]`.
  - `interface Appearance { skin; hair; top: TopGarment; bottom: BottomGarment; topColor; bottomColor; accent }`
  - `interface FighterProfile { version: 1; id: string; name: string; baseStyle: StyleId; appearance: Appearance; stats: StyleStats; ranks: Partial<Record<StyleId, { rank: number; xp: number }>>; known: string[]; loadout: Partial<Record<SlotId, string | null>>; subs: SubFamily[] (ausgewählte, gelernte) }`
  - `createProfile(name: string, baseStyle: StyleId, appearance: Appearance, id: string): FighterProfile`
  - `buildStyle(p: FighterProfile): StyleDef`
- Rang-Tabelle (Rang 1 immer: j, k, clinchJ, clinchK, clinchL, shoot, clinchTakedown):
  - boxing: l 2, downK 2, downL 3
  - kickboxing: downL 1, l 2, downK 3
  - muaythai: l 1, downK 2, downL 2
  - wrestling: sub kimura 3
  - judo: l 2, sub armbar 2, kimura 3, rnc 4
  - bjj: pullGuard 1, sub kimura 1, l 2, sub armbar 2, triangle 3, rnc 4
  - karate: l 1, downL 2
- Startwerte: `max(15, round(Grundstil × 0.45))`; Grundstil Rang 1 mit 0 EP; `known` = alle Rang-1-Techniken des Grundstils; `loadout` = deren Plätze; `subs` = bekannte Familien.

- [ ] **Step 1: Failing tests** in `tests/progress.test.ts`:
  - `'neuer boxer startet mit 45 % der werte, mindestens 15'`: power 38, submissions 15.
  - `'katalog: jeder stil hat rang-1-techniken für alle pflichtplätze'`.
  - `'buildStyle liefert einen kampffähigen stil'`: `createMatchFromDefs(buildStyle(p), STYLES.bjj, 1)` läuft 600 Ticks.
  - `'buildStyle repariert ungültige belegung'`: `loadout.j = 'bjj.sub.armbar'`, `loadout.k = 'gibtsnicht'`, `loadout.l = 'karate.l'` (nicht gelernt) → j und k sind die Grundstil-Techniken, l ist `null`.
  - `'gelernte technik eines anderen stils landet im kampf'`: Boxer mit `known` + `loadout.shoot = 'wrestling.shoot'` → `buildStyle(p).grappling.shoot.name === 'Double Leg'`; `subs: ['armbar']` → `submissions` enthält `'armbar'`.
  - `'aussehen bestimmt outfit, keine handschuhe-option'`: Outfit-Felder gleich `appearance`.
- [ ] **Step 2:** `npx vitest run tests/progress.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen. Katalog wird aus `STYLES` plus Rang-Tabelle erzeugt, nicht abgeschrieben. `buildStyle`: Werte aus Profil, Moves/Takedowns aus gültiger Belegung, sonst Grundstil; `stance` und `ai` vom Grundstil; `id` = Grundstil.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: eigener Kämpfer mit Technik-Katalog und Stil-Bau`.

### Task 3: Trainingsrechnung – Decken, Zuwachs, EP, Ränge, neue Techniken

**Files:** Create `src/progress/training.ts`; Test `tests/training.test.ts`

**Interfaces:**
- Produces:
  - `trainedStats(gym: StyleId): (keyof StyleStats)[]` – alle Werte des Stils ≥ 60, plus `cardio`.
  - `capFactor(rank: number): number` – 0 bei Rang 0, sonst `0.4 + 0.12 × rank`.
  - `statCap(p, stat): number` – Maximum über alle Gyms mit Rang ≥ 1, die den Wert trainieren: `round(Stilwert × capFactor(rang))`; nie unter dem aktuellen Wert; höchstens 100.
  - `type SessionKind = 'drill' | 'sparring' | 'quick'`
  - `interface SessionResult { xp: number; gains: Partial<Record<keyof StyleStats, number>>; rankUp: number | null; learned: TechniqueDef[] }`
  - `visitGym(p, gym): TechniqueDef[]` – erster Besuch: Rang 1, Rang-1-Techniken gelernt.
  - `applySession(p: FighterProfile, gym: StyleId, kind: SessionKind, quality: number, focus?: keyof StyleStats): SessionResult` (verändert `p`).
  - `rankName(gym, rank): string`; `RANK_XP = [0, 0, 120, 300, 600, 1000]` (EP für Rang 0..5).
- Werte: EP drill `round(10 + 40q)`, sparring `round(15 + 55q)`, quick `20`; Zuwachs pro trainiertem Wert `(cap − aktuell) × rate × q` mit rate drill 0.10, sparring 0.12, quick 0.04 (q = 1); Schnelltraining mit `focus` trainiert nur diesen Wert, mit doppelter Rate. Neue Ränge fügen alle Techniken bis zu diesem Rang zu `known` hinzu; neue Submissions zusätzlich zu `subs`.

- [ ] **Step 1: Failing tests** in `tests/training.test.ts`:
  - `'erster besuch gibt rang 1 und die rang-1-techniken'`.
  - `'perfekte übung: 50 ep, werte steigen, nie über die decke'`.
  - `'rang 2 bei 120 ep, mit neuen techniken'`: Boxer im Boxkeller, 3 perfekte Übungen → Rang 2, `learned` enthält `'boxing.l'`.
  - `'decke wächst mit dem rang: schwarzgurt bjj = bjj-meisterwerte'`: Rang 5 → `statCap(p, 'submissions') === 90`.
  - `'50× schnelltraining erreicht die decke nicht und bleibt unter 100'`.
  - `'qualität 0 bringt ep, aber keinen wertezuwachs; nie negativ'`.
  - `'cross-training: boxer im no-gi lab lernt kimura und kann sie im kampf'`.
- [ ] **Step 2:** `npx vitest run tests/training.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Trainingsrechnung mit Gym-Decken, EP und Rängen`.

### Task 4: Spielstand – Schnittstelle, `localStorage`, `db`, Reparatur

**Files:** Create `src/save/store.ts`, `src/save/claude.d.ts`; Test `tests/save.test.ts`

**Interfaces:**
- Produces:
  - `interface SaveStore { readonly kind: 'db' | 'local'; load(): Promise<(FighterProfile | null)[]>; saveSlot(i: 0|1|2, p: FighterProfile | null): Promise<void> }`
  - `class LocalStore implements SaveStore` (Schlüssel `underground-fight.v1.slot{i}`; nimmt ein `Storage`-Objekt, Standard `window.localStorage`; fängt Fehler ab).
  - `class DbStore implements SaveStore` (nimmt das `db`-Namespace-Objekt und die Nutzer-ID; Dokumente `data/users/<id>/slot0..2`, eins pro Platz; schreibt nur bei Änderung).
  - `openStore(win?: Window, timeoutMs = 10000): Promise<SaveStore>` – versucht `claude.use("db")` und `claude.use("user")`; bei `null`, Fehler oder Zeitüberschreitung `LocalStore`. Bei `DbStore` wird zusätzlich lokal mitgeschrieben.
  - `repairProfile(raw: unknown): FighterProfile | null` – ergänzt fehlende Felder mit Standardwerten, entfernt unbekannte Technik-IDs, begrenzt Werte auf 0..100; gibt `null` nur bei völlig unbrauchbaren Daten (kein Name und kein Grundstil).
- Capabilities der Seite: `{ db: {}, user: {} }`.

- [ ] **Step 1: Failing tests** in `tests/save.test.ts` (mit Fake-`Storage` und Fake-`db`):
  - `'lokal speichern und laden ergibt dasselbe profil'`.
  - `'db-store schreibt ein dokument pro platz unter data/users/<id>'`.
  - `'openStore fällt nach zeitüberschreitung auf lokal zurück'` (Fake-`claude.use` antwortet nie, Timeout 50 ms).
  - `'openStore nimmt lokal, wenn use("db") null liefert'`.
  - `'kaputter spielstand wird repariert, nicht gelöscht'`: fehlende `ranks`, `stats.power = 300`, `known` mit unbekannter ID → geladen, power 100, ID entfernt.
  - `'speicherfehler (quota) bricht das spiel nicht ab'`.
- [ ] **Step 2:** `npx vitest run tests/save.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Spielstand privat in der Datenbank oder lokal, mit Reparatur`.

### Task 5: Übungs-Kern und Schlag-Übungen

**Files:** Create `src/drills/types.ts`, `src/drills/core.ts`, `src/drills/striking.ts`; Test `tests/drills-striking.test.ts`, `tests/drillbot.ts`

**Interfaces:**
- Consumes: `createMatchFromDefs`, `stepMatch`, `Intent`.
- Produces:
  - `type DrillId = 'pads' | 'evade' | 'counter' | 'inout' | 'thaiPads' | 'kickPads' | 'clinchKnees' | 'throws' | 'shootTiming' | 'sprawl' | 'positions' | 'osaekomi' | 'subChain' | 'counterKick'`
  - `type PressKey = 'light' | 'heavy' | 'kick' | 'grab' | 'block'`
  - `interface TrainerLines { greet: string[]; praise: string[]; scold: string[]; rankUp: string[]; locked: string[]; quick: string[] }`
  - `interface DrillCall { text: string; key: PressKey; down?: boolean; opensAt: number; closesAt: number }`
  - `interface Drill { readonly id: DrillId; readonly match: Match; tick: number; done: boolean; call: DrillCall | null; trainerLine: string | null; step(i: Intent): void; result(): DrillResult }`
  - `interface DrillResult { quality: number; stars: 1|2|3|4|5; hits: number; misses: number; extras: number }`
  - `stars(q)`: ≥0.9→5, ≥0.7→4, ≥0.5→3, ≥0.3→2, sonst 1.
  - `createDrill(id: DrillId, player: StyleDef, partner: StyleDef, seed: number, lines: TrainerLines): Drill`
- Schlag-Übungen (Partner per Skript, nicht per KI; Schadensfaktor 0.3):
  - `pads`, `kickPads`, `thaiPads`: 8 Kombinationen à 2–4 Schläge aus den Tasten des Spielers, Takt 30 Ticks, Fenster ±8 Ticks; `quality = max(0, (treffer − 0.5 × extras) / gesamt)`. Partner hält Pratzen (blockt, nimmt keinen Schaden).
  - `evade`: 12 Angriffe mit sichtbarem Ausholen; ausgewichen 1, geblockt 0.5, getroffen 0.
  - `counter`, `counterKick`: 10 Angriffe; ausgewichen plus eigener Treffer (bei `counterKick` ein Kick) binnen 45 Ticks 1, nur ausgewichen 0.4.
  - `inout`: 60 s; saubere Aktion = Treffer mit J aus ≥ 130 px Abstand und binnen 40 Ticks wieder ≥ 130 px ohne Gegentreffer; `quality = min(1, sauber / 8)`.
- Test-Helfer `tests/drillbot.ts`: `runDrill(d, bot: (d) => Intent, maxTicks)`, Bots `perfectBot` (liest `d.call` bzw. Partner-Aktion), `idleBot`, `mashBot` (drückt jeden 2. Tick reihum J/K/L/Leertaste/I).

- [ ] **Step 1: Failing tests** in `tests/drills-striking.test.ts`, für jede der Schlag-Übungen (`pads`, `kickPads`, `thaiPads`, `evade`, `counter`, `counterKick`, `inout`):
  - `'<id>: perfekter bot bekommt 5 sterne'` (quality ≥ 0.9).
  - `'<id>: nichtstun gibt 1 stern und endet'` (done innerhalb der Höchstdauer).
  - `'<id>: hämmern gibt höchstens 2 sterne'`.
  - `'<id>: gleicher seed, gleiche eingaben, gleiches ergebnis'`.
- [ ] **Step 2:** `npx vitest run tests/drills-striking.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Übungs-Kern und Schlag-Übungen`.

### Task 6: Grappling-Übungen

**Files:** Create `src/drills/grappling.ts`; Modify `src/drills/core.ts` (Registrierung); Test `tests/drills-grappling.test.ts`

**Interfaces:**
- Consumes: `Drill`, `DrillCall`, Bots aus Task 5; Bodenphase, `availableSub`.
- Produces Übungen:
  - `clinchKnees`: Start im Clinch; 10 Ansagen „Knie!“, Knie (Clinch-K oder -L) im Fenster zählt, Knie außerhalb blockt der Partner und zählt als Extra.
  - `throws`: Start im Clinch; 8 Ansagen „Jetzt!“; Clinch-Takedown im Fenster gelingt sicher, außerhalb sprawlt der Partner.
  - `shootTiming`: Partner jabbt 10× in zufälligen Abständen (60–120 Ticks); Shoot, der während des Jab-Startups beginnt, gelingt; sonst sprawlt der Partner. Nach jedem Versuch neuer Start im Stand.
  - `sprawl`: Partner schießt 10× aus wechselnden Abständen; Sprawl-Ereignis zählt; Leertaste ohne laufenden Shoot ist ein Extra.
  - `positions`: 8 Bodenangriffe des Partners abwehren, dann 6 Ansagen für eigene Aktionen (Pass/Sweep/Befreien) mit Erfolg.
  - `osaekomi`: oben in Side Control, Partner versucht 12× zu befreien; Abwehr zählt.
  - `subChain`: 5 Submissions aus passender Position, die der Spieler kennt (Fallback: Kimura aus Side Control); Aufgabe binnen 300 Ticks zählt, schneller zählt mehr.
- Jede Übung hat eine Höchstdauer und endet danach sicher.

- [ ] **Step 1: Failing tests** in `tests/drills-grappling.test.ts`, für jede der sieben Übungen dieselben vier Tests wie in Task 5 (perfekt 5 Sterne, Nichtstun 1 Stern und Ende, Hämmern ≤ 2 Sterne, Determinismus).
- [ ] **Step 2:** `npx vitest run tests/drills-grappling.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Grappling-Übungen`.

### Task 7: Figuren-Zubehör, Trainer-Looks, Pratzen

**Files:** Modify `src/render/figure.ts`, `src/render/gallery.ts`; Create `src/render/accessories.ts`; Test `tests/accessories.test.ts`

**Interfaces:**
- Produces: `type Accessory = 'flatCap' | 'towel' | 'headband' | 'whistle' | 'pads' | 'thaiPads' | 'bald' | 'greyHair' | 'beard' | 'ponytail' | 'glasses'`; `FigureLook.accessories?: Accessory[]`; `drawAccessories(ctx, joints, look, layer: 'back' | 'front')`.
- Kämpfer bekommen nie `pads`/`thaiPads` (nur Trainer-Looks).

- [ ] **Step 1: Failing test** `'zubehör: jedes accessory wird ohne fehler gezeichnet'` (Fake-Canvas-Kontext, der Aufrufe zählt; jedes Accessory erzeugt mindestens einen Zeichenaufruf) und `'kämpfer-outfits enthalten keine pratzen'` (alle `STYLES` und `createProfile`-Standardaussehen).
- [ ] **Step 2:** `npx vitest run tests/accessories.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen; Galerie (`?gallery`) zeigt zusätzlich alle sieben Trainer.
- [ ] **Step 4:** `npx vitest run`, Galerie-Screenshot ansehen: Trainer sind unterscheidbar, Pratzen sitzen an den Händen.
- [ ] **Step 5:** Commit `feat: Zubehör und Trainer-Looks`.

### Task 8: Gyms als Daten und Kulissen

**Files:** Create `src/gyms/types.ts`, `src/gyms/data.ts`, `src/render/gyms/{boxing,kickboxing,muaythai,wrestling,judo,bjj,karate}.ts`, `src/render/gyms/index.ts`; Test `tests/gyms.test.ts`

**Interfaces:**
- Consumes: `TrainerLines`, `DrillId` (Task 5), `FigureLook` mit `accessories` (Task 7).
- Produces:
  - `interface GymDef { id: StyleId; name: string; trainer: { name: string; look: FigureLook; lines: TrainerLines }; drills: [DrillId, DrillId]; sign: { text: string; color: string } }`
  - `GYMS: Record<StyleId, GymDef>`, `GYM_ORDER: StyleId[]` (wie `STYLE_ORDER`)
  - `drawGymScene(ctx, gym: StyleId, t: number): void` – füllt 1280×720, Boden bei 640, mit eigener Bewegung im Hintergrund (mindestens ein trainierender Hintergrund-Kämpfer plus ein bewegtes Objekt je Gym).
- Übungen je Gym: boxing pads/evade, kickboxing kickPads/counter, muaythai thaiPads/clinchKnees, wrestling shootTiming/sprawl, judo throws/osaekomi, bjj positions/subChain, karate inout/counterKick.

- [ ] **Step 1: Failing tests** in `tests/gyms.test.ts`:
  - `'sieben gyms mit namen und trainern laut spec'`.
  - `'jeder trainer hat je mindestens drei sätze für begrüßung, lob, kritik, aufstieg'`.
  - `'die übungen jedes gyms laufen mit den rang-1-techniken dieses gyms'`: neuer Kämpfer mit beliebigem Grundstil, `visitGym`, `createDrill` für beide Übungen → perfekter Bot ≥ 4 Sterne.
  - `'jede kulisse zeichnet ohne fehler'` (Fake-Kontext).
- [ ] **Step 2:** `npx vitest run tests/gyms.test.ts` → FAIL.
- [ ] **Step 3:** Umsetzen. Kulissen laut Spec-Tabelle; kein Gi als Deko.
- [ ] **Step 4:** `npx vitest run`; Screenshot jeder Kulisse über `?gym=<id>` ansehen.
- [ ] **Step 5:** Commit `feat: sieben Gyms mit Trainern und Kulissen`.

### Task 9: Titel, Speicherplätze, Kämpfer anlegen

**Files:** Create `src/ui/title.ts`, `src/ui/slots.ts`, `src/ui/create.ts`, `src/ui/widgets.ts`; Modify `src/ui/screens.ts` (Schnellkampf-Rückweg zum Titel); Test `tests/ui-create.test.ts`

**Interfaces:**
- Consumes: `SaveStore`, `createProfile`, `Screen`.
- Produces: `class TitleScreen implements Screen` (Mein Kämpfer, Schnellkampf); `class SlotScreen` (drei Plätze, Anlegen, Löschen mit Bestätigung „Wirklich löschen? J/N“); `class CreateScreen` (Schritte: Name per Tastatur, Grundstil, Haut, Haare, Oberteil, Unterteil, Farben; Vorschau-Figur); `interface GameContext { store: SaveStore; slots: (FighterProfile | null)[]; active: number | null; save(): Promise<void> }`.

- [ ] **Step 1: Failing tests** `tests/ui-create.test.ts` (Bildschirme über `tick` mit Fake-Eingaben, ohne Canvas):
  - `'anlegen: name tippen, stil wählen, bestätigen → profil im platz und gespeichert'`.
  - `'leerer name wird nicht angenommen'`.
  - `'löschen nur nach bestätigung'`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Titelbild, Speicherplätze und Kämpfer anlegen`.

### Task 10: Viertel, Gym, Übung, Schnelltraining

**Files:** Create `src/ui/hub.ts`, `src/ui/gym.ts`, `src/ui/drill.ts`, `src/render/hubScene.ts`; Test `tests/ui-gym.test.ts`

**Interfaces:**
- Produces: `class HubScreen` (sieben Gym-Türen, Underground, Spind; ←/→, Enter, Maus); `class GymScreen` (Begrüßung, Rang und EP-Balken, Menü: Übung 1, Übung 2, Sparring, Schnelltraining, Zurück; gesperrte Einträge mit Trainer-Satz); `class DrillScreen` (zeichnet Kulisse, Figuren über `Animator`, Ansage, Fortschritt; der Trainer steht immer im Bild – bei Pratzen-Übungen als Partner, sonst am Mattenrand – und spricht in einer Sprechblase; am Ende Sterne, EP, Zuwachs, neue Techniken; Rangaufstieg als eigener Moment mit Gürtel bzw. Rangname); Schnelltraining als Menü im `GymScreen` mit Wahl des Schwerpunkts.
- Gespeichert wird nur nach abgeschlossener Einheit.

- [ ] **Step 1: Failing tests** `tests/ui-gym.test.ts`:
  - `'erster gym-besuch gibt rang 1 und speichert'`.
  - `'übung bis zum ende → ergebnis → ep im profil und gespeichert'` (perfekter Bot über `DrillScreen.drill`).
  - `'schnelltraining mit schwerpunkt erhöht nur diesen wert und cardio nicht'`.
  - `'esc in der übung bricht ohne fortschritt ab'`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run`; Screenshots Viertel, Gym-Menü, Übung, Ergebnis, Rangaufstieg ansehen.
- [ ] **Step 5:** Commit `feat: Viertel, Gyms, Übungen und Schnelltraining spielbar`.

### Task 11: Sparring, Underground mit eigenem Kämpfer, Spind

**Files:** Modify `src/ui/screens.ts` (`FightScreen` nimmt `FightSetup`); Create `src/ui/underground.ts`, `src/ui/locker.ts`; Test `tests/ui-fight.test.ts`

**Interfaces:**
- Produces:
  - `interface FightSetup { p1: StyleDef; p2: StyleDef; seed: number; names: [string, string]; config?: Partial<MatchConfig>; scene?: (ctx, t) => void; mode: 'quick' | 'underground' | 'sparring'; onEnd: (m: Match) => Screen }`
  - Sparring: eine Runde, `damageScale` 0.5, Partner `scaleStyle(Gym-Stil, min(1, 0.45 + 0.12 × Rang))`, Kulisse des Gyms; Gesundheit 0 heißt „Trainer bricht ab“ statt KO; Qualität = Anteil eigener Punkte an allen Punkten (mit Sieg mindestens 0.6).
  - `UndergroundScreen`: Gegner-Stil und Gegnerstärke wählen; Kampf wie bisher, danach zurück ins Viertel; kein Fortschritt.
  - `LockerScreen`: Werte mit Balken und Decken, Ränge aller Gyms, Belegung je Platz mit ←/→ aus gelernten Techniken, Submissions an/aus, Aussehen ändern.
- [ ] **Step 1: Failing tests** `tests/ui-fight.test.ts`:
  - `'sparring endet nach einer runde und bringt ep'`.
  - `'sparring: gesundheit 0 → trainer bricht ab, kein ko-text'`.
  - `'underground mit neuling-gegner nutzt 55 % der werte'`.
  - `'spind: belegung ändern wirkt im nächsten kampf'`.
  - `'schnellkampf läuft wie bisher'`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** `npx vitest run` → grün.
- [ ] **Step 5:** Commit `feat: Sparring, Underground mit eigenem Kämpfer und Spind`.

### Task 12: Zusammenbau, Speichern beim Start, Browser-Test

**Files:** Modify `src/main.ts`; Create `tests/e2e/career.mjs`; Modify `tests/e2e/smoke.mjs`

**Interfaces:**
- Consumes: alles Vorige.
- `main.ts`: Start mit `TitleScreen`; `openStore()` im Hintergrund, „Mein Kämpfer“ zeigt „Lade Spielstand …“ bis der Store da ist; Hinweis „Spielstand nur in diesem Browser“ einmal, wenn `kind === 'local'`. `?gym=<id>` zeigt eine Kulisse (für Screenshots).

- [ ] **Step 1:** `tests/e2e/career.mjs`: Titel → Mein Kämpfer → Platz 1 → Name „Test“ → Boxen → bestätigen → Viertel → No-Gi Lab → Übung 1 → 20 s Eingaben → Esc oder Ende → Ergebnis → Viertel; Seite neu laden → Platz 1 zeigt „Test“; keine Konsolenfehler.
- [ ] **Step 2:** Ausführen gegen `npm run dev` → FAIL (Bildschirme fehlen im Ablauf).
- [ ] **Step 3:** Verdrahten.
- [ ] **Step 4:** `node tests/e2e/career.mjs http://localhost:5173/ <scratch>` → OK; `node tests/e2e/smoke.mjs` (Schnellkampf) → OK; Screenshots prüfen.
- [ ] **Step 5:** Commit `feat: Etappe 2 verdrahtet, Spielstand beim Start`.

### Task 13: Build, Veröffentlichen, Push

- [ ] `npm run build`; beide Browser-Tests gegen `vite preview` → OK.
- [ ] `declare_capabilities` für das bestehende Artefakt mit `{ db: {}, user: {} }` (vor dem Veröffentlichen), dann `publish_files` mit `dist/index.html` und `base_version` des Artefakts; danach mit `db_list` prüfen, dass nichts kaputt ist (leere Liste ist in Ordnung).
- [ ] README um Etappe 2 ergänzen; Commit `docs: Etappe 2 im README`; Push auf `claude/confident-allen-tv72cy`.
