# Underground Fight

2D-Kampfspiel im Browser: Du wählst einen von sieben Stilen und kämpfst selbst gegen einen Computergegner, ohne Handschuhe, in engen Klamotten, in einer Underground-Halle.

**Stile:** Boxen, Kickboxen, Muay Thai, Ringen, Judo, BJJ, Karate. Jeder Stil hat eigene Werte, Techniken, Takedowns, Outfit und KI-Verhalten.

**Kampf:** Distanz, Clinch und Boden (Closed Guard, Half Guard, Side Control, Mount, Back Control) mit Submissions (Armbar, Triangle, Kimura, Rear Naked Choke). Sieg durch KO, TKO, Submission oder Punktentscheidung nach 3 × 2 Minuten.

## Etappe 2: Gyms und Training

Im Titelbild wählst du **Mein Kämpfer** (Karriere) oder **Schnellkampf** (wie in Etappe 1).

- **Eigener Kämpfer:** bis zu drei Speicherplätze. Name, Grundstil und Aussehen (Hautton, Haare, enge Kleidung, zwei Farben) wählst du selbst. Gelöscht wird nur nach Bestätigung.
- **Das Viertel:** eine nächtliche Straße mit sieben Gyms, dem **Underground** und deinem **Spind**.
- **Sieben Gyms mit eigenen Trainern:**

| Gym | Trainer | Übung 1 | Übung 2 |
|---|---|---|---|
| Kalles Boxkeller | Onkel Kalle | Pratzen | Kopfbewegung |
| Fight Factory | Mira | Pratzen (Hand und Fuß) | Distanz |
| Tiger-Camp | Kru Somchai | Thai-Pads | Clinch-Knie |
| Ringerhalle Nord | Coach Brandt | Shoot unter dem Schlag | Sprawl |
| Dojo Mori | Sensei Mori | Würfe | Osaekomi |
| No-Gi Lab | Rafa | Positions-Drill | Submission-Kette |
| Dojo Kiai | Sensei Ito | Ein- und Ausstieg | Konter-Kick |

- **Training:** zwei Übungen als kleine Spiele (1 bis 5 Sterne; Tasten-Hämmern gibt Abzug), **Sparring** (eine Runde, halber Schaden, bei Gesundheit 0 bricht der Trainer ab) und **Schnelltraining** per Menü (weniger Ertrag, erst wieder nach einer echten Einheit).
- **Ränge:** fünf je Gym. BJJ, Judo und Karate vergeben Gürtel, die anderen Gyms Stufen von Neuling bis Meister. Jeder Rang hebt die Decke deiner Werte und bringt neue Techniken.
- **Spind:** Werte mit Decken, Ränge aller Gyms, Belegung jedes Tasten-Platzes mit gelernten Techniken aus allen Gyms, Submissions an/aus, Aussehen ändern.
- **Underground:** dein Kämpfer gegen jeden Stil. Die Gegnerstärke ist wählbar: Neuling, Amateur, Profi oder Meister (55, 70, 85 oder 100 % der Stilwerte). Diese Kämpfe bringen noch keinen Fortschritt.
- **Speichern:** In der veröffentlichten Seite privat pro Person in der Datenbank der Seite, sonst im Browser (`localStorage`). Dann weist das Spiel einmal darauf hin.

## Steuerung

| Lage | Tasten |
|---|---|
| Stand | ←/→ bewegen · J leicht · K schwer · L Kick/Haken · ↓ ducken · ↓+K/L Varianten · Leertaste blocken |
| Greifen | I Clinch · ↓+I Takedown · Sprawl: Leertaste kurz bevor der Takedown ankommt |
| Clinch | I Takedown/Wurf · ↓+I Guard ziehen (BJJ) · J/K/L kurze Schläge, Knie · vom Gegner weg halten: lösen |
| Boden | I Pass/Sweep/Befreien (mit ←/→ Richtung) · L Submission · J/K Schläge · ↑+I aufstehen · Leertaste + gleiche Richtung wie der Gegner: abwehren |
| Submission | J im Rhythmus drücken (Hämmern zählt kaum) |
| Allgemein | Esc Pause |

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:5173  (?gallery zeigt alle Posen)
npm test           # Vitest: Simulation, KI, Balance, Animation
npm run typecheck
npm run build      # dist/index.html als eine einzige Datei
node tests/e2e/smoke.mjs http://localhost:5173/    # Browser-Test Schnellkampf (Playwright)
node tests/e2e/career.mjs http://localhost:5173/   # Browser-Test Karriere: anlegen, Gym, Übung, speichern, neu laden
```

`?gym=boxing` (oder ein anderer Stil) zeigt die Kulisse eines Gyms, `&t=30` hält sie bei einem festen Zeitpunkt an.

Aufbau: `src/sim` deterministische Simulation (60 Ticks/s, Stile als Daten in `src/sim/styles`), `src/ai` Computergegner, `src/render` Skelett-Figuren, Arena, HUD, Gym-Kulissen (`src/render/gyms`) und Viertel auf Canvas, `src/drills` Übungen auf der echten Simulation, `src/progress` Profil, Techniken, Ränge und Training, `src/gyms` Gyms und Trainer, `src/save` Speichern (Datenbank oder Browser), `src/ui` Bildschirme. Design: `docs/superpowers/specs/2026-12-10-kampf-kern-design.md` (Etappe 1) und `docs/superpowers/specs/2026-12-10-gyms-training-design.md` (Etappe 2).
