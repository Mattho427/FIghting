# Etappe 28: Spielmodi — Design

## Warum
Neben Karriere und Schnellkampf fehlt Abwechslung für kurze Runden und für zwei Leute an einem Gerät. Der Nutzer wollte „Turnier mit 8 Kämpfern, Überleben, Herausforderungen (z. B. gewinne nur mit Tritten), zwei Spieler an einem Gerät“. Keine Geschichte, kein Online.

## Ziele
- Titelbild bekommt **SPIELMODI** (als letzten Eintrag, die bisherigen behalten ihren Platz). Darin: Turnier, Überleben, Herausforderungen, Zwei Spieler.
- **Turnier:** Du wählst einen Stil und einen Ort. Acht Kämpfer im Baum (du + 7 Computergegner mit Straßennamen und zufälligen Stilen aus allen elf). Viertelfinale, Halbfinale, Finale. Die anderen Paarungen werden mit der echten Simulation (KI gegen KI) ausgekämpft. Gegner werden pro Runde stärker (Werte 85 % / 95 % / 100 %, Reaktion 16 / 13 / 10 Ticks). Unentschieden: der Kampf wird wiederholt. Ein Bildschirm zeigt den Baum zwischen den Kämpfen. Niederlage: ausgeschieden.
- **Überleben:** Ein Stil, Gegner nacheinander, je eine Runde. Leben trägt sich in den nächsten Kampf (+25 zwischen den Kämpfen, höchstens 100), Ausdauer wird voll. Jeder Gegner stärker (Werte 75 % + 5 % je Sieg, höchstens 115 %; Reaktion 16 − Siege, mindestens 8). Bestwert wird im Browser gemerkt.
- **Herausforderungen:** Sechs feste Aufgaben mit festem Stil, Gegner und Ort, je mit eigener Regel:
  1. Nur mit den Beinen — Taekwondo gegen Boxen: gewinnen, im Stand nur Tritte gelandet.
  2. Schnelles Ende — Muay Thai gegen Kickboxen: K.o./TKO in Runde 1.
  3. Abklopfen lassen — BJJ gegen Ringen im Käfig: per Aufgabe gewinnen.
  4. Mit halbem Leben — Boxen gegen Karate: mit 50 Leben starten, gewinnen.
  5. Bleib stehen — Kickboxen gegen Sambo: gewinnen, ohne einmal zu Boden gebracht zu werden.
  6. Auf nassem Dach — Capoeira gegen Kung Fu auf dem Dach: per K.o./TKO gewinnen.
  Geschaffte werden im Browser gemerkt und mit Haken gezeigt. Nach dem Kampf steht „GESCHAFFT!“ oder der Grund.
- **Zwei Spieler:** Beide wählen nacheinander einen Stil (und den Ort), dann ohne KI. Tasten: Spieler 1 W A S D bewegen, F leicht, G schwer, H Kick, E greifen, Leertaste blocken. Spieler 2 Pfeiltasten, J/K/L (oder Ziffernblock 1/2/3) leicht/schwer/Kick, I (oder Ziffernblock 5) greifen, rechte Umschalttaste (oder Ziffernblock 0) blocken. Statt der Hinweisleiste stehen beide Belegungen unten. Ergebnis: „SPIELER 1 GEWINNT“.

## Nicht-Ziele
- Keine Online-Partien, kein Controller oder Touch für Spieler 2 (später).
- Karriere und KI bleiben unverändert; die KI wird nicht leichter.

## Ansätze
1. **Modi als eigene Logik-Module plus dünne Bildschirme** (gewählt): `src/modes/{tournament,survival,challenges}.ts` rein, testbar ohne Canvas; Bildschirme in `src/ui/modes.ts`. FightScreen bekommt nur kleine Haken (versus, p1Health, observe).
2. Alles in FightScreen-Varianten: weniger Dateien, aber FightScreen ist schon groß.
3. Turnier ohne echte Simulation (Zufall nach Werten): schneller, aber unglaubwürdig; die echte Simulation kostet nur wenige ms pro Kampf.

## Vom Bauenden zu entscheiden
Namen der Turniergegner, Aussehen des Baums, Texte.
