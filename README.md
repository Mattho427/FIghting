# Underground Fight

2D-Kampfspiel im Browser: Du wählst einen von sieben Stilen und kämpfst selbst gegen einen Computergegner, ohne Handschuhe, in engen Klamotten, in einer Underground-Halle.

**Stile:** Boxen, Kickboxen, Muay Thai, Ringen, Judo, BJJ, Karate. Jeder Stil hat eigene Werte, Techniken, Takedowns, Outfit und KI-Verhalten.

**Kampf:** Distanz, Clinch und Boden (Closed Guard, Half Guard, Side Control, Mount, Back Control) mit Submissions (Armbar, Triangle, Kimura, Rear Naked Choke). Sieg durch KO, TKO, Submission oder Punktentscheidung nach 3 × 2 Minuten.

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
node tests/e2e/smoke.mjs http://localhost:5173/   # Browser-Smoke-Test (Playwright)
```

Aufbau: `src/sim` deterministische Simulation (60 Ticks/s, Stile als Daten in `src/sim/styles`), `src/ai` Computergegner, `src/render` Skelett-Figuren, Arena und HUD auf Canvas, `src/ui` Bildschirme. Design: `docs/superpowers/specs/2026-12-10-kampf-kern-design.md`.
