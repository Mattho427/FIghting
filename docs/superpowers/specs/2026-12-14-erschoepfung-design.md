# Etappe 19: Erschöpfung im Körper – Design

## Absicht

Bisher ist Müdigkeit ein Schalter: unter 25 Ausdauer schlägt man ein Viertel schwächer und langsamer. Echte Erschöpfung kommt schleichend und sitzt an bestimmten Stellen. Die Arme werden schwer vom Schlagen und vom Blocken. Die Deckung sinkt, und plötzlich kommen Schläge durch, die vorher hängen geblieben wären. Ein sauberer Körpertreffer nimmt einem die Luft; für einen Moment erholt man sich gar nicht.

Ziele:
- **Schwere Arme:** eigener Wert `arms` (0..100) je Kämpfer, getrennt von der Ausdauer (Luft).
- **Deckung sinkt:** mit schweren Armen oder wenig Luft hält der Block weniger.
- **Luft weg:** saubere Körpertreffer ziehen Ausdauer ab und stoppen die Erholung kurz.
- Sichtbar: Fäuste hängen tiefer, der Atem geht nach Körpertreffern stoßweise, „LUFT WEG!“ bei harten Körpertreffern, und die Ecke sagt etwas dazu.
- Die KI unterliegt denselben Regeln und nimmt mit schweren Armen Tempo raus.

Nicht-Ziele: müde Beine (Kicks bleiben wie sie sind), neue Tasten, eine neue Anzeige-Leiste.

Anti-Ziel: Das Spiel darf nicht leichter werden (tests/ai.test.ts-Schwellen bleiben).

## Ansätze

1. **Eigener Armwert plus Luft-weg-Fenster in der Simulation** (gewählt): deterministisch, wirkt für Spieler und KI gleich, Darstellung liest nur Zustand.
2. Ausdauer feiner staffeln (statt Schalter eine Kurve): einfacher, aber Arme und Luft wären dasselbe – kein „Arme schwer, aber noch Luft“.
3. Nur Darstellung (Deckung sinkt optisch): sähe so aus, hätte aber keine Folgen.

## Regeln

### Arme (`Fighter.arms`, 0..100)

- Jeder Schlag mit Faust oder Ellbogen (Stand, Clinch, Boden): `+ (3 + 0,4 · Schaden)`. Geht er ins Leere, zusätzlich `+ 2`.
- Einen Treffer im Block abfangen: `+ 0,6 · Schaden`.
- Die Deckung oben halten (Block): `+ 0,02` je Tick.
- Trainierte Schultern: Alle Armkosten × `(1,5 − Tempo/100)` – schnelle Hände (Boxer 0,6) ermüden langsamer als langsame (BJJ 1,0). Ohne das fallen Boxer gegen die KI unter die Balance-Grenze.
- Erholung, wenn man nicht schlägt und nicht blockt: `0,05 · (0,7 + Kondition/200)` je Tick. In der Rundenpause: `arms × 0,4`.
- **Schwer** `h = clamp((arms − 30) / 70)`:
  - Faustschläge und Ellbogen: Anlauf und Erholung × `(1 + 0,3·h)`, Wucht × `(1 − 0,25·h)`.

### Deckung (`guardDrop`)

- `droop = max(clamp((arms − 40) / 60), clamp((40 − Ausdauer) / 40))`.
- Geblockte **Kopf**treffer: Schaden × `(BLOCK_DAMAGE + 0,25·droop)` statt BLOCK_DAMAGE, Benommenheit × `(BLOCK_DAZE + 0,3·droop)`.
- Bild: Die Fäuste sinken mit `droop` (die bisherige Ausdauer-Regel unter 40 bleibt der zweite Teil davon).

### Luft weg

- Sauberer (nicht geblockter) Körpertreffer: Ausdauer `− 0,5 · Schaden · Wucht`.
- Dazu `winded = 20 + 3 · Schaden` Ticks (zählt jeden Tick herunter): so lange keine Erholung der Ausdauer, und Aktionen dauern × 1,15.
- Ab Schaden ≥ 10 mit einem Ausdauer-Verlust ≥ 6: Ereignis `winded` mit Text „LUFT WEG!“.
- Bild: stoßweiser Atem (schneller Atemtakt), solange die Luft weg ist.

### Ecke

Neue Sätze, vor den bisherigen Zonen-Sätzen:
- eigene Arme ≥ 60: „Deine Arme sind schwer – weniger schlagen, mehr bewegen.“
- Gegner-Arme ≥ 60: „Seine Hände kommen runter – jetzt zum Kopf!“

### KI

- Mit `arms ≥ 65` schlägt die KI seltener aus dem Leerlauf an (Angriffswahrscheinlichkeit × 0,6) und weicht öfter aus.
- Steht der Gegner mit weggebliebener Luft da (winded > 0), geht die KI öfter zum Körper nach (Körperschlag bevorzugt).

### Speichern

Nichts: alles lebt nur im Kampf.

## Dem Bauenden überlassen

Feinabstimmung der Darstellung, wo genau die Armkosten im Boden-Code verbucht werden.
