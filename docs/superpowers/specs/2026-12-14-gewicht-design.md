# Etappe 17: Gewicht machen – Design

## Warum

Bisher hat ein Kampf am Samstag keine Vorbereitung. Im Underground verlangt der Veranstalter aber ein Gewichtslimit, und wer es macht, entscheidet in der Woche davor, wie hart er abkocht. Das koppelt die Woche an den Kampf: Essen, Training, Sauna und das Wiegen am Freitagabend im Hinterzimmer. Wer hart abkocht, ist am Samstag schwerer als der Gegner, aber ausgezehrt; wer zu schwer auf die Waage steigt, zahlt dafür.

## Ziele

- Jedes Angebot nennt ein Limit (kg); wer zusagt, muss es am Freitag machen.
- Dein Gewicht verändert sich über die Woche: Essen (normal oder knapp), Schwitzen beim Training, Sauna.
- Wiegen am Freitagabend im Hinterzimmer des Underground (oder automatisch beim Schlafen am Freitag).
- Folgen im Kampf: ausgezehrt (weniger Luft, schwächeres Kinn), dafür Gewichtsvorteil, wenn man schwerer in den Ring geht.
- Die Gegner machen auch Gewicht und verfehlen es manchmal.

## Nicht-Ziele

- Keine offiziellen Gewichtsklassen, kein Verband, keine Kommission.
- Keine Ernährungs-Simulation (Kalorien, Mahlzeiten).
- Keine Änderung an Schnellkampf, Sparring oder Trainingskampf (dort zählt Gewicht nicht).

## Anti-Ziele

- Das Spiel darf nicht leichter werden (`tests/ai.test.ts` bleibt unverändert grün).
- Ein neuer Spieler darf nicht ahnungslos einen Kampf verlieren: Limit, eigenes Gewicht und was noch fehlt, stehen sichtbar beim Angebot, zuhause und in der Morgenmeldung.

## Regeln

**Natürliches Gewicht.** Du: `75 + Muskeln/10` kg (Muskeln aus dem Fitnessstudio machen schwerer). Gegner haben ein festes Gewicht in der Rangliste (66–90 kg).

**Zustand (Karriere):** `weight` (kg ohne Wasserverlust), `water` (kg ausgeschwitzt, 0..5), `diet` (knapp essen an/aus). Die Waage zeigt `weight − water`.

**Jede Nacht (Schlafen):**
- Knapp essen: `weight −0.35`; am nächsten Morgen höchstens 85 Energie.
- Normal: `weight` geht auf das natürliche Gewicht zu, höchstens +0.3 bzw. −0.15 je Nacht.
- Wasser: 75 % kommen zurück (`water × 0.25`). Nach dem Wiegen trinkt man alles zurück (`water = 0`).

**Schwitzen:** jede Trainingseinheit (Gym, Sparring, Schnelltraining, Trainingskampf, Fitnessstudio) `water +0.3`. **Sauna** im Fitnessstudio: `water +1.5`, kostet 15 Energie, zählt nicht als Training. `water` höchstens 5.

**Limit eines Angebots:** `(Gegnergewicht + dein natürliches Gewicht)/2 − 2`, begrenzt auf `[deins − 4, deins + 3]`, auf 0,5 kg gerundet. Die Angebotszeile nennt das Limit und wie viel dir fehlt.

**Wiegen** (Freitag, Underground → „Wiegen“, nur mit zugesagtem Kampf; sonst automatisch beim Schlafen am Freitag mit denselben Zahlen):
- Bis 0,5 kg zu schwer: gilt als gemacht („der Veranstalter drückt ein Auge zu“).
- 0,5 bis 2 kg zu schwer: der Kampf findet statt, der Gegner verlangt einen Vorteil: du startest mit 15 Ausdauer weniger, −3 Respekt.
- Mehr als 2 kg: der Gegner sagt ab (der Rivale nie, der will dich): −5 Respekt, −2 Bekanntheit, keine Kampf-Folgen sonst.
- Ausgezehrt: `drained = clamp((water − 1)/3, 0, 1)` beim Wiegen (bis 1 kg Wasser ist frei).

**Gegner:** Sie kochen nur Wasser ab: `cut = Gegnergewicht − Limit`; `drained = clamp((cut − 1)/3, 0, 1)` (bei `cut ≤ 0` 0). Verfehlen fest aus Samen, Woche und Gegner mit Wahrscheinlichkeit `0.05 + 0.04 · max(0, cut − 3)`, dann um 0,6–1,8 kg zu schwer: er startet mit 15 Ausdauer weniger, du bekommst +2 Respekt. Beim Wiegen sieht man ihm an, wenn `drained > 0.4` („wirkt ausgezehrt“).

**Im Kampf (`StyleDef.drained`, `StyleDef.weightEdge`):**
- `drained` d: Ausdauerverbrauch × (1 + 0.25 d), Erholung × (1 − 0.2 d), eingesteckte Betäubung × (1 + 0.35 d).
- Gewichtsvorteil: Kampfgewicht du = `weight` (Wasser zurück), Gegner = sein natürliches Gewicht. `weightEdge = clamp(Unterschied · 0.01, −0.06, 0.06)` auf die Schlagkraft (beide Seiten gegengleich).

**Anzeige:**
- Angebot: „Limit 73 kg · du wiegst 75,0 (−2,0)“.
- Zuhause: Menüpunkt „Essen: normal / knapp“ (Umschalten), Gewicht, Limit und Wasser im Übersichtsfeld.
- Morgenmeldung mit Kampf: „Limit 73 kg am Freitag, du wiegst 74,1 kg.“
- Fitnessstudio: „Sauna · −1,5 kg Wasser · 15 Energie“ mit kurzer Rückmeldung.
- Underground am Freitag: „Wiegen“; Wiege-Szene im Hinterzimmer: Glühbirne, alte Waage mit Zeiger, erst du, dann der Gegner, Zahlen und Urteil; Gegner-Spruch, wenn er ausgezehrt ist oder verfehlt.
- Rangliste: Gegnerdetail zeigt sein Gewicht.

**Speichern:** neue Felder werden repariert (fehlend → natürliches Gewicht, kein Wasser, normal essen; altes Angebot ohne Limit bekommt das berechnete Limit).

## Vorgehen

Gewählt: Gewicht als Teil der Karriere (`src/career/weight.ts`), Folgen über zwei optionale Felder in `StyleDef`, die nur der Karrierekampf setzt. Verworfen: Gewicht im Profil als Kampfwert (hätte Schnellkampf und Gyms verändert) und Gewichtsklassen mit Ranglisten je Klasse (gegen den Underground-Gedanken, viel mehr Umbau).

## Dem Umsetzer überlassen

Aussehen der Wiege-Szene im Rahmen oben; genaue Wortwahl der Sprüche; Reihenfolge der Menüpunkte, solange bestehende Wege (Zuhause: ↓ = Spind) gleich bleiben.
