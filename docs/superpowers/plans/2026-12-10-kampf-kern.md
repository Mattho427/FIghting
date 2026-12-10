# Kampf-Kern (Etappe 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein im Browser spielbares 2D-Kampfspiel: 7 Stile, Distanz / Clinch / Boden mit Submissions, Underground-Look, Spieler gegen Computer.

**Architecture:** Reine, deterministische Simulation (`src/sim`, 60 Ticks/s, mutierendes `stepMatch(match, intents)`) ohne DOM-Abhängigkeit. KI (`src/ai`) erzeugt dieselben `Intent`s wie die Tastatur. Darstellung (`src/render`) liest nur den Match-Zustand und zeichnet Skelett-Figuren mit Outfits per Canvas 2D. Stile sind reine Daten (`src/sim/styles/*.ts`).

**Tech Stack:** TypeScript 5.x, Vite, Vitest, Playwright (vorinstalliert) für den Browser-Smoke-Test, vite-plugin-singlefile für den Einzeldatei-Build.

**Spec:** `docs/superpowers/specs/2026-12-10-kampf-kern-design.md`

## Global Constraints

- 2D-Seitenansicht, Canvas 2D, logische Auflösung 1280×720, skaliert aufs Fenster.
- Keine Handschuhe, kein Gi, alle barfuß, alle Outfits eng anliegend.
- 3 Runden à 2 Minuten (7200 Ticks bei 60 Ticks/s).
- Siegarten: KO, TKO (3 Niederschläge oder Ringrichterabbruch am Boden), Submission, Entscheidung, Unentschieden.
- Ringrichter stellt nach 600 Ticks ohne Bodenaktion hin; trennt Clinch nach 360 Ticks ohne Aktion.
- Tasten: Pfeiltasten, J leicht, K schwer, L Kick/Knie/Submission, Leertaste Block/Abwehr, I Greifen.
- Alle UI-Texte auf Deutsch.
- Simulation darf `Math.random` nicht benutzen, nur den Seed-RNG im Match.
- Ein neuer Stil = eine neue Datei in `src/sim/styles/` plus Eintrag in `index.ts`, keine Änderung an der Kampflogik.

## Review Focus

1. **Beide drücken gleichzeitig dieselbe Aktion** (z. B. beide greifen im selben Tick): kein Absturz, genau ein klarer Ausgang. → Test in Task 4.
2. **Kämpfer am Arenarand**: Wegdrücken, Takedown-Lunge und Aufstehen dürfen niemanden aus der Arena schieben. → Test in Task 3 und Task 5.
3. **Rundenende mitten in Submission/Bodenaktion**: Runde endet sauber, nächste Runde startet im Stand. → Test in Task 7.
4. **Gleicher Stil gegen sich selbst**: zweite Figur braucht andere Farben, Simulation funktioniert. → Test in Task 9.
5. **Dauer-Hämmern (Mashing) am Boden und in Submissions** darf nicht die beste Strategie sein. → Tests in Task 5 und 6.

---

### Task 1: Gerüst, Loop, RNG, Eingabe

**Files:** `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/core/loop.ts`, `src/core/rng.ts`, `src/core/input.ts`, `tests/core.test.ts`

**Interfaces – Produces:**
- `interface Buttons { left; right; up; down; light; heavy; kick; block; grab: boolean }`
- `interface Intent { held: Buttons; pressed: Buttons }`, `emptyButtons(): Buttons`, `makeIntent(prev: Buttons, now: Buttons): Intent`, `NO_INTENT`
- `class KeyboardInput { constructor(target: EventTarget); sample(): Intent }` (Arrow-Tasten, J/K/L, Space, I)
- `interface Rng { seed: number }`, `random(r: Rng): number` (mulberry32, [0,1))
- `TICK_RATE = 60`, `class FixedLoop { constructor(step: () => void, render: () => void); advance(ms: number): number; start(); stop() }` (max. 5 Ticks pro Aufruf)

- [ ] Tests: `makeIntent` setzt `pressed` nur bei Flanke; `random` mit gleichem Seed ⇒ gleiche Folge, Werte in [0,1); `FixedLoop.advance(50)` ⇒ 3 Ticks, Rest wird übertragen; `advance(1000)` ⇒ höchstens 5.
- [ ] Implementieren, `npx vitest run` grün, `npx tsc --noEmit` grün, Commit.

### Task 2: Typen, Stil-Daten (Boxen, BJJ), Kämpfer

**Files:** `src/sim/types.ts`, `src/sim/constants.ts`, `src/sim/fighter.ts`, `src/sim/styles/boxing.ts`, `src/sim/styles/bjj.ts`, `src/sim/styles/index.ts`, `tests/styles.test.ts`

**Interfaces – Produces:**
- `StyleId = 'boxing'|'kickboxing'|'muaythai'|'wrestling'|'judo'|'bjj'|'karate'`
- `StyleStats` (0–100): `power, speed, footwork, headMovement, clinch, takedown, tdDefense, throws, groundOffense, groundDefense, submissions, cardio`
- `MoveDef { id; name; kind: 'punch'|'kick'|'knee'|'elbow'; height: 'high'|'mid'|'low'; startup; active; recovery; reach; damage; daze; stamina; hitstun; blockstun; lunge; anim: string }`
- `TakedownDef { id; name; kind: 'shoot'|'takedown'|'throw'; startup; range; lunge; damage; stamina; result: { position: GroundPosition; attackerTop: boolean }; anim: string }`
- `Outfit { top: 'rashguard'|'compression'|'tee'|'singlet'; topColor; accent; bottom: 'shorts'|'longPants'|'spats'|'singlet'; bottomColor; armbands?: string; belt?: string; skin; hair }`
- `AiProfile { preferredRange; aggression; grappleBias; groundStrikeBias; subBias; standUpBias }` (0–1 bzw. px)
- `StyleDef { id; name; description; stats; moves: { light; heavy; kick: MoveDef|null; downHeavy: MoveDef|null; downKick: MoveDef|null; clinchLight; clinchHeavy; clinchKnee }; grappling: { shoot: TakedownDef; clinchTakedown: TakedownDef; canPullGuard: boolean }; stance: string; outfit: Outfit; altColors: Pick<Outfit,'topColor'|'bottomColor'|'accent'>; ai: AiProfile }`
- `STYLES: Record<StyleId, StyleDef>`, `STYLE_ORDER: StyleId[]` (nur vorhandene Stile)
- `Fighter { side; style; x; facing: 1|-1; health; daze; stamina; knockdowns; action: FighterAction; actionTicks; blockPressedAt; defendLockout; colors }`
- `createFighter(style, side, x, alt: boolean): Fighter`, `staminaFactor(f): number` (1 bzw. 0.75 unter 25 Ausdauer), `spendStamina(f, n)`, `powerMult(f)`, `frames(f, n): number` (langsamer bei wenig Ausdauer)

- [ ] Tests: jeder Stil in `STYLE_ORDER` hat alle Stats in 0–100, alle Pflicht-Moves mit `startup>0`, `reach>0`; keine Outfit-Farbe leer; `altColors` unterscheidet sich von `outfit`; Boxen `power`/`speed` > BJJ, BJJ `submissions`/`groundDefense` > Boxen; Boxen hat `kick === null`.
- [ ] Implementieren, grün, Commit.

### Task 3: Distanz – Bewegen, Schlagen, Blocken, Ducken

**Files:** `src/sim/match.ts` (Grundgerüst: `createMatch`, `stepMatch`, Phasen-Weiche), `src/sim/standup.ts`, `src/sim/damage.ts`, `tests/standup.test.ts`

**Interfaces – Produces:**
- `Phase = 'distance'|'clinch'|'ground'|'submission'|'knockdown'|'roundBreak'|'over'`
- `Match { tick; round; roundTicks; phase; fighters: [Fighter, Fighter]; clinch; ground; submission; knockdown; breakTicks; score: [number, number][]; result: MatchResult|null; events: MatchEvent[]; rng: Rng; config: MatchConfig }`
- `createMatch(p1: StyleId, p2: StyleId, seed: number, config?: Partial<MatchConfig>): Match`, `stepMatch(m: Match, intents: [Intent, Intent]): void` (leert `events` zu Beginn jedes Ticks)
- `applyHit(m, attacker: Side, move: MoveDef, mult: number, opts: { blocked: boolean; counter: boolean }): void` (Schaden, Benommenheit, Punkte, löst KO / Niederschlag aus)
- Konstanten: Arena x ∈ [140, 1140], Start 470 / 810, `MIN_SEPARATION = 52`, Block lässt 40 % Schaden durch, Ducken lässt `high`-Schläge verfehlen.

- [ ] Tests: `jab trifft in Reichweite und senkt Gesundheit`; `jab außer Reichweite verfehlt` (Event `whiff`); `block reduziert schaden auf 40%`; `ducken lässt hohe schläge verfehlen, mittlere treffen`; `schlag kostet ausdauer`; `kämpfer laufen nicht durcheinander` (nach 200 Ticks aufeinander zu ≥ 52 Abstand); `rand hält kämpfer in der arena`; `treffer in der startup-phase unterbricht den angriff`.
- [ ] Implementieren, grün, Commit.

### Task 4: Takedown, Sprawl, Clinch, Würfe, Guard ziehen

**Files:** `src/sim/grapple.ts`, `tests/grapple.test.ts`

**Interfaces – Consumes:** `Match`, `applyHit`. **Produces:** `startGrapple(m, side, def: TakedownDef | 'clinchEntry' | 'pullGuard')`, `stepClinch(m, intents)`, `enterGround(m, top: Side, position: GroundPosition)` (wird in Task 5 ausgebaut), `ClinchState { ticks; idleTicks; anchorX }`.
- Distanz: `I` = Clinch-Versuch (Reichweite 80, Startup 10); `↓+I` = Shoot. Sprawl: Abwehr zählt, wenn Leertaste innerhalb `14 + tdDefense/100·8` Ticks vor Kontakt gedrückt wurde. Erfolgschance verteidigt `clamp(0.1 + (td − tdd)/200, 0.03, 0.35)`, sonst `clamp(0.85 + (td − tdd)/250, 0.45, 0.97)`. Gesprawlt ⇒ Angreifer `stumble` 36 Ticks.
- Clinch: J/K/L = Clinch-Schläge/Knie; `I` = Takedown/Wurf des Stils (gleiche Abwehr-Regel); `↓+I` = Guard ziehen (nur `canPullGuard`); 24 Ticks vom Gegner weg drücken = lösen; 360 Ticks ohne Aktion = Ringrichter trennt.

- [ ] Tests: `shoot ohne sprawl landet am boden` (Seed mit Erfolg, Position laut TakedownDef); `rechtzeitiger sprawl stoppt shoot` (Seed, Angreifer in `stumble`); `clinch-versuch in reichweite führt in den clinch`; `wurf aus dem clinch landet in side control`; `bjj zieht guard und liegt unten`; `weg drücken löst den clinch`; `ringrichter trennt untätigen clinch nach 360 ticks`; `beide greifen gleichzeitig: genau ein clinch, kein fehler`.
- [ ] Implementieren, grün, Commit.

### Task 5: Boden – Positionen, Lese-Duell, Schläge, Aufstehen

**Files:** `src/sim/ground.ts`, `tests/ground.test.ts`

**Interfaces – Produces:** `GroundPosition = 'closedGuard'|'halfGuard'|'sideControl'|'mount'|'backControl'`, `POSITIONS: Record<GroundPosition, PositionDef>` mit `{ name; advance; sweep; escape; escapeReverses; topSub; bottomSub; bottomSubAlt; strikeTop; strikeBottom; topCanStand; bottomCanStand; points }`, `GroundState { position; top; anchorX; dir; pending; cooldown: [number, number]; idleTicks; changedAt }`, `PendingAction { by; kind: 'advance'|'sweep'|'escape'|'standup'|'submission'; sub?: SubmissionId; dirKey: 'left'|'right'; frame; window; defense: 'left'|'right'|'none'|null }`, `stepGround(m, intents)`.

| Position | Oben `I` | Unten `I` | Unten `↓+I` | Oben `L` | Unten `L` / `↓+L` | Schlag oben/unten | Aufstehen oben/unten |
|---|---|---|---|---|---|---|---|
| closedGuard | → halfGuard | Sweep → mount (Sweeper oben) | – | – | triangle / armbarGuard | 0.6 / 0.3 | ja / ja |
| halfGuard | → sideControl | Sweep → halfGuard (Sweeper oben) | Escape → closedGuard | – | kimuraHalf | 0.8 / 0.3 | ja / ja |
| sideControl | → mount | Escape → halfGuard | – | kimura | – | 1.0 / 0.2 | ja / nein |
| mount | → backControl | Escape → halfGuard | – | armbar | – | 1.4 / 0.1 | ja / nein |
| backControl | – | Escape → closedGuard, Escaper oben | – | rnc | – | 1.1 / 0 | ja / nein |

- Aktion = Taste + gehaltene Richtung (links/rechts; keine ⇒ RNG). Fenster `clamp(26 + (defSkill − attSkill)/100·14, 14, 40)` Ticks. Verteidiger drückt Leertaste mit Richtung: gleiche Seite = abgewehrt. Erfolg abgewehrt `clamp(0.05 + (att − def)/250, 0.02, 0.3)`, sonst `clamp(0.88 + (att − def)/300, 0.55, 0.98)`. Leertaste+Richtung ohne laufende Gegneraktion ⇒ 30 Ticks Sperre (Anti-Mashing). Nach jeder Auflösung 20 Ticks Pause für beide.
- J/K = Bodenschläge (Startup 8/20), Unten hält Leertaste ⇒ 40 %. Oben `↑+I` / Unten `↑+I` = Aufstehen (als Duell-Aktion).
- 600 Ticks ohne gestartete Aktion oder Treffer ⇒ Ringrichter stellt hin.

- [ ] Tests: `advance-kette guard bis back`; `richtige abwehrseite stoppt den pass`; `falsche seite lässt pass durch`; `sweep dreht oben und unten`; `aufstehen bringt beide in distanz innerhalb der arena`; `spam der abwehr ohne gegneraktion sperrt 30 ticks`; `ringrichter stellt nach 600 ticks hin`; `bodenschlag in mount macht mehr schaden als in guard`.
- [ ] Implementieren, grün, Commit.

### Task 6: Submissions – Kraftduell

**Files:** `src/sim/submission.ts`, `tests/submission.test.ts`

**Interfaces – Produces:** `SubmissionId = 'armbar'|'armbarGuard'|'triangle'|'kimura'|'kimuraHalf'|'rnc'`, `SUBMISSIONS: Record<SubmissionId, { name; onEscape: { position: GroundPosition; top: 'attacker'|'defender' } }>`, `SubmissionState { id; attacker; progress; ticks; lastPress: [number, number] }`, `startSubmission(m, attacker, id)`, `stepSubmission(m, intents)`.
- Start 35. Druck (J/K/L/I-Flanke) = `4.5 · rhythm · (0.6 + skill/100·0.8) · staminaFactor`; `rhythm` 1.0 bei 7–20 Ticks Abstand, 0.35 darunter, 0.8 darüber. Passiv `(subAtt − defDef)/100·0.08` pro Tick. ≥100 ⇒ Aufgabe, ≤0 oder 480 Ticks ⇒ Escape laut `onEscape`. Druck kostet 1.2 Ausdauer.

- [ ] Tests: `rhythmisches drücken des angreifers erzwingt aufgabe` (Ergebnis `Submission`); `verteidiger entkommt und position laut onEscape`; `mashing ist schwächer als rhythmus` (gleiche Tickzahl, Rhythmus erreicht mehr Fortschritt); `nach 480 ticks entkommt der verteidiger`.
- [ ] Implementieren, grün, Commit.

### Task 7: Kampfablauf – Niederschlag, KO, Runden, Punkte

**Files:** `src/sim/match.ts`, `src/sim/scoring.ts`, `tests/match.test.ts`

**Interfaces – Produces:** `MatchResult { winner: Side|null; method: 'KO'|'TKO'|'Submission'|'Entscheidung'|'Unentschieden'; round; timeTicks; detail }`, `addPoints(m, side, n)`, `decide(m): MatchResult`, `KnockdownState { downed; ticks }`.
- Benommenheit ≥ 100 im Stand ⇒ Niederschlag (3. ⇒ TKO); am Boden ⇒ TKO. Gesundheit 0 ⇒ KO. Niedergeschlagener steht nach 150 Ticks auf; Gegner kann mit `I` (≤ 130 px) nachsetzen ⇒ Boden, Side Control oben.
- Runde vorbei ⇒ `roundBreak` 180 Ticks, dann Reset (Startpositionen, Ausdauer +60, Benommenheit 0, Gesundheit +8). Nach Runde 3 ⇒ `decide`.
- Punkte: Treffer 1 (Schaden ≤ 6) / 2, Niederschlag 8, Takedown/Wurf 4, Sprawl 1, Side Control 2, Mount/Back 3, Sweep 3, Submission-Versuch 2, Bodentreffer 1.

- [ ] Tests: `gesundheit 0 ist ko`; `dritter niederschlag ist tko`; `nachsetzen nach niederschlag führt zu side control`; `runde endet nach 7200 ticks und neue runde startet im stand`; `rundenende während submission beendet sie sauber`; `entscheidung nach punkten`; `gleichstand ist unentschieden`.
- [ ] Implementieren, grün, Commit.

### Task 8: Computergegner

**Files:** `src/ai/ai.ts`, `tests/ai.test.ts`

**Interfaces – Produces:** `class AiController { constructor(seed: number, reaction?: number); decide(m: Match, side: Side): Intent }` (Reaktionszeit Standard 14 Ticks, eigene Zufallszahlen, liest `style.ai`).
- Distanz: zu `preferredRange` bewegen, in Reichweite schlagen (Häufigkeit `aggression`), Grappler greifen/shooten (`grappleBias`), auf gegnerische Startups nach Reaktionszeit blocken/ducken, Sprawl gegen Shoots abhängig von `tdDefense`.
- Clinch: Grappler werfen, Muay Thai knien, Striker lösen. Boden: gegnerische Aktion nach Reaktionszeit mit 70 % richtiger Seite abwehren; eigene Aktionen nach Profil; Striker unten bevorzugen Aufstehen. Submission: drücken im Abstand 9–15 Ticks.

- [ ] Tests: `ki gegen ki: 40 kämpfe mit zufälligen stilpaaren enden alle mit ergebnis` (max. 3·7200+2000 Ticks); `über alle kämpfe kommen ko/tko, submission und entscheidung vor`; `bjj-ki landet öfter am boden als boxer-ki`.
- [ ] Implementieren, grün, Commit.

### Task 9: Figuren zeichnen – Skelett, Posen, Outfits, Arena

**Files:** `src/render/skeleton.ts`, `src/render/poses.ts`, `src/render/figure.ts`, `src/render/arena.ts`, `src/render/gallery.ts`, `tests/skeleton.test.ts`

**Interfaces – Produces:**
- `SegmentId = 'torso'|'head'|'uArmN'|'fArmN'|'uArmF'|'fArmF'|'thighN'|'shinN'|'thighF'|'shinF'`
- `Pose { x; y; a: Record<SegmentId, number> }` (Becken relativ zum Anker, Winkel in Grad absolut, 0 = vorwärts, 90 = nach unten)
- `solvePose(p: Pose, ax: number, ay: number, mirror: 1|-1): Joints`, `lerpPose(a, b, t): Pose` (kürzester Winkelweg)
- `POSES: Record<string, Pose>`, `PAIRS: Record<string, { top: Pose; bottom: Pose; topFirst?: boolean }>` (clinch, alle 5 Bodenpositionen, alle 6 Submissions, downed)
- `drawFigure(ctx, joints, look: FigureLook)`, `FigureLook { outfit; colors }`, `drawArena(ctx, t)`; Galerie unter `?gallery`.

- [ ] Tests: `gelenke haben knochenlängen`; `lerpPose nimmt kürzesten winkelweg (350° → 10°)`; `spiegeln kehrt x um`; `alle paare haben top und bottom`; `gleicher stil gegeneinander: zweite figur nutzt altColors` (via `createMatch('bjj','bjj')`).
- [ ] Galerie mit Playwright screenshotten, Posen begutachten und korrigieren, bis Positionen erkennbar sind.
- [ ] Commit.

### Task 10: Animator – Zustand → Posen

**Files:** `src/render/animator.ts`, `tests/animator.test.ts`

**Interfaces – Produces:** `class Animator { update(m: Match): RenderFigure[] }`, `RenderFigure { side; pose; ax; ay; mirror: 1|-1; order: number }`. Stand: Stil-Stance, Gehen, Schlag-Animationen nach `move.anim` (Ausholen → Treffer → zurück), Block, Ducken, getroffen, Shoot, Stolpern, Niederschlag. Clinch und Boden über `PAIRS` mit Übergangsblende (12 Ticks). Bodenschläge und Submission-Wackeln als Überlagerung.

- [ ] Tests: `jede move.anim aller stile hat eine pose`; `jede bodenposition und submission liefert zwei figuren`; `animator liefert immer zwei figuren in jeder phase` (KI-gegen-KI-Lauf, jeden 30. Tick prüfen).
- [ ] Commit.

### Task 11: HUD, Bildschirme, Hauptprogramm, Browser-Test

**Files:** `src/render/hud.ts`, `src/ui/screens.ts`, `src/main.ts`, `tests/e2e/smoke.mjs`

- HUD: Gesundheit, Ausdauer, Benommenheit, Namen + Stil, Runde + Uhr, Positionsschild („Mount – du oben“), Pfeil für laufende Bodenaktion, Kraftduell-Balken, Ereignistexte (TAKEDOWN!, NIEDERSCHLAG!, ABGEKLOPFT! …), Rundenpausen-Anzeige.
- Bildschirme: Auswahl (7 Karten, ←→ wählen, Enter bestätigen, erst Spieler dann Gegner, Steuerungshilfe) → Kampf (Esc = Pause/zurück) → Ergebnis (Sieger, Art, Runde, Zeit; Enter = zurück zur Auswahl).
- [ ] `tests/e2e/smoke.mjs`: Vite-Preview starten, Auswahl durchklicken, 5 s Tasten drücken, Screenshot, keine Konsolenfehler.
- [ ] Screenshots ansehen, Commit.

### Task 12: Die übrigen fünf Stile

**Files:** `src/sim/styles/{kickboxing,muaythai,wrestling,judo,karate}.ts`, `src/sim/styles/index.ts`, ggf. neue Posen in `src/render/poses.ts`

| Stil | Moves (J / K / L, ↓K / ↓L) | Shoot / Clinch-Takedown | Outfit |
|---|---|---|---|
| Kickboxen | Jab / Cross / Roundhouse, Body-Haken / Low Kick | schwach / schwach | Rashguard, lange enge Hose |
| Muay Thai | Jab / Ellbogen / Roundhouse, Teep / Low Kick; Clinch-Knie stark | schwach / Clinch-Sweep | enges Shirt, Shorts, Armbänder |
| Ringen | Jab / Overhand / – , – / – | Double Leg → halfGuard oben / Body Lock → sideControl | Ringertrikot |
| Judo | Jab / Overhand / Fußfeger-Kick, – / – | Single Leg / Hüftwurf (throw) → sideControl + Schaden | Rashguard, Spats |
| Karate | Kizami-Zuki (Lunge) / Gyaku-Zuki / Mawashi-Geri, – / Mae-Geri | schwach / schwach | Kompressionsshirt, enge Hose, Gürtel |

- [ ] `tests/styles.test.ts` prüft automatisch alle 7; KI-gegen-KI-Test läuft mit allen; Balance-Lauf (je Paarung 10 Kämpfe): kein Stil gewinnt > 85 % gesamt.
- [ ] Commit.

### Task 13: Einzeldatei-Build und Veröffentlichung

- [ ] `vite build` mit vite-plugin-singlefile ⇒ `dist/index.html`; Smoke-Test gegen den Build; als Artefakt veröffentlichen; Commit + Push.
