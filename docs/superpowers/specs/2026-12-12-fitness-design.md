# Etappe 7: Fitnessstudio – Design

## Absicht

Der Nutzer will in der Stadt ein Fitnessstudio, in dem man **Kraft** und **Kardio** trainiert. Krafttraining soll den Kämpfer **sichtbar muskulöser** machen.

Das Training wird **selbst gespielt**, wie die Übungen in den Gyms; ein bloßer Menüklick reicht nicht. Der Nutzer hat den Entwurf mit "passt so" angenommen.

Warum: Man soll den eigenen Kämpfer wachsen sehen und beim Trainieren eine echte Wahl haben.

## Ziele

**Ort:**
- Im Sportpark ersetzt das Studio **"Eisenwerk"** das Wohnhaus bei (2420, 1730).
- Es hat eigene Tür, Schild, Fassade, Infotext und einen Eintrag auf dem Stadtplan.
- Trainer: **Bodo**, mit kurzen Sätzen zu Begrüßung, Lob, Tadel und "zu müde".

**Drinnen:**
- Ein Menü wie im Gym mit zwei Einheiten, je **25 Energie**: Krafttraining und Kardio.
- Darunter stehen die aktuellen Werte Kraft, Kondition und Muskeln.

**Krafttraining (gespielt):**
- Der Kämpfer steht mit Langhantel im Bild.
- Bodo ruft **"Hoch!"** im Takt, 12 Wiederholungen. Der Abstand wird mit den Sätzen kürzer (Start etwa 70 Ticks, Ende etwa 45).
- **J** im Fenster (±8 Ticks um den Ruf) ist eine saubere Wiederholung: die Hantel geht hoch.
- Zu früh, zu spät oder Hämmern ist ein Fehlversuch. Hämmern zählt zusätzlich als Abzug.
- Ergebnis: Qualität 0..1 und 1–5 Sterne, wie bei den Übungen.

**Kardio (gespielt):**
- Der Kämpfer läuft auf einem Laufband.
- Ein Taktanzeiger gibt Schritte vor: **← und → abwechselnd** im Takt, etwa 20 Sekunden lang. Das Tempo steigt langsam (Schrittabstand etwa 24 Ticks am Anfang, etwa 14 am Ende).
- Ein Schritt im Takt (±5 Ticks) mit der richtigen Seite zählt.
- Falsche Seite, außer Takt oder zweimal dieselbe Seite ist ein Fehlschritt.

**Ertrag** (mit Müdigkeit wie bei den Gyms: unter 30 Energie halb, bei 0 ein Viertel):
- **Kraft:** `Kraft += (85 − Kraft) × 0,10 × Qualität × Müdigkeit`, nur wenn Kraft < 85.
- **Muskeln:** `Muskeln += 6 × Qualität × Müdigkeit`, höchstens 100.
- **Kardio:** `Kondition += (85 − Kondition) × 0,10 × Qualität × Müdigkeit`, nur wenn Kondition < 85.
- Werte über 85 (aus Kampfstil-Training) werden nie gesenkt.

**Muskeln (0–100, Start 0):**
- **Aussehen:** Arme, Schultern, Brust und Oberschenkel werden breiter, bei 100 etwa +35 %. Das gilt überall, wo der eigene Kämpfer gezeichnet wird: Kampf, Übungen, Stadt, Zuhause, Erstellung.
- **Im Kampf:**
  - Schlagwirkung bis **+10 %** bei 100 Muskeln.
  - Ausdauerverbrauch bis **+20 %** bei 100 Muskeln.
  - Gute Kondition gleicht das aus. Das ist die echte Wahl.
- **Abbau:** Wer **7 Tage** kein Krafttraining gemacht hat, verliert ab dann beim Aufwachen 2 Muskelpunkte pro Tag (nie unter 0).

**Weitere Stellen:**
- **Zuhause und Spind** zeigen Kraft, Kondition und Muskeln.
- **Speichern:** Das Profil bekommt `fitness: { muscle, lastLiftDay }`. Alte Spielstände bekommen `muscle 0` und `lastLiftDay` = aktueller Tag.
- **Gegner:** haben keine Muskeln (0) und sehen aus wie bisher.

## Nicht-Ziele

- Keine weiteren Geräte, Ernährung oder Gewicht/Gewichtsklassen.
- Kein Schnelltraining im Studio.
- Keine Muskeln für Gegner.
- Keine Änderungen an den Kampf-Gyms.

## Anti-Ziele

- Das Studio darf die Kampf-Gyms nicht überflüssig machen. Deshalb gilt die Grenze 85, und Techniken und Ränge gibt es nur dort.
- Muskeln dürfen nicht reine Optik ohne Folgen sein, aber auch kein Muss. Vorteil und Nachteil halten sich die Waage.

## Ansätze

1. **Eigene Fitness-Übungen ohne Kampf-Simulation (gewählt):** zwei kleine Taktspiele mit eigenem Bildschirm. Sie sind einfach, schnell und passen zu "selbst gespielt". Sterne und Qualität gibt es wie bei den Übungen.
2. **Als Übung im bestehenden Übungs-System:** Das hängt an einem laufenden Kampf (Match mit Partner) und passt nicht zu Hantel und Laufband.
3. **Nur Menü:** Das hat der Nutzer abgelehnt.

## Festgelegtes zum Wie (meine Entscheidungen)

**Neuer Ordner `src/fitness/`:**
- Logik der beiden Taktspiele, deterministisch mit Seed, `step(intent)` und `result()`.
- Ertragsrechnung und Muskelabbau.

**Bildschirm:** ein neuer Studio-Bildschirm (Menü, Spiel, Ergebnis) im Stil des Gym-Bildschirms.

**Muskeln auf Stildaten und Kampf:**
- Als optionaler Wert `muscle` (0..100) auf den Stildaten (aus dem Profil).
- Im Kampf als Faktor auf Schlagwirkung und Ausdauerverbrauch.
- Fürs Bild über das Outfit an die Figur.

**Energie:** Ist sie 0, darf man trotzdem trainieren, wie in den Gyms (Ertrag ein Viertel).

## Dem Bauenden überlassen

- Aussehen von Studio-Innenraum, Hantel, Laufband und Taktanzeigen.
- Bodos genaue Sätze.
