# Etappe 29: Gewichtsklassen und Kämpferinnen — Design

## Warum
Der Nutzer wollte „Gewichtsklassen und Kämpferinnen“. Bisher sehen alle Kämpfer gleich gebaut aus und wiegen im Schnellkampf gleich viel. In der Karriere gibt es zwar Körpergewicht (Etappe 17), und der Kader hat Frauen nach Namen (Isabela Moraes, Leyla Demir, Amara Okafor, Nino Kapanadze), aber man sieht keine Kämpferinnen.

## Ziele
- **Drei Gewichtsklassen:** LEICHT (65 kg), MITTEL (75 kg), SCHWER (88 kg).
  - Im Kampf wirkt die Klasse, wenn beide eine haben (Schnellkampf, Spielmodi):
    - Schlagkraft: Gewichtsvorteil 0,8 % je kg Unterschied, höchstens ±15 %.
    - Tempo: Aktionen dauern je kg über 75 um 0,3 % länger, darunter kürzer.
    - Luft: Ausdauer kommt je kg über 75 um 0,6 % langsamer zurück, darunter schneller.
  - Gleiche Klasse bedeutet keinen Unterschied. MITTEL gegen MITTEL ist genau wie bisher.
  - Die Karriere bleibt bei ihrem eigenen Gewichtssystem.
- **Körperbau im Bild:** Leicht ist schmaler, schwer ist breiter mit etwas Bauch.
- **Kämpferinnen:** neue Körperform, wählbar als Kämpfer oder Kämpferin.
  - Form: schmalere Schultern, schmalere Taille, breitere Hüfte, angedeutete Brust, schmalere Arme, Pferdeschwanz.
  - Die Oberteile bedecken schon heute den Oberkörper, es braucht keine neue Kleidung.
- **Wo man wählt:**
  - Stilauswahl im Schnellkampf und in den Spielmodi: Q/E wechselt die Klasse, F schaltet Kämpfer/Kämpferin, jeweils für die gerade wählende Seite.
  - Turnier und Überleben: Die Gegner kämpfen in deiner Klasse, etwa die Hälfte sind Kämpferinnen.
  - Herausforderungen: Klasse MITTEL.
  - Eigener Kämpfer: neuer Schritt „Körper“ beim Anlegen (nach dem Grundstil). Alte Spielstände laden als Kämpfer.
  - Karriere: Moraes, Demir, Okafor und Kapanadze sind Kämpferinnen.

## Nicht-Ziele
- Keine getrennten Ranglisten nach Geschlecht oder Klasse in der Karriere.
- Keine anderen Figurengrößen: Die Gelenklängen bleiben gleich, damit Reichweite, Treffer und Clinch-Anker unverändert bleiben.

## Ansätze
1. **Klasse als `weightKg` am StyleDef, Körperform als `body`/`build` am Outfit** (gewählt). Die Simulation liest kg, das Bild liest Outfit. Alles ist optional, ohne Angabe bleibt alles wie bisher.
2. Andere Gelenklängen für schwere oder leichte Kämpfer: realistischer, aber Reichweite, IK, Clinch-Anker und alle Posen-Tests hängen an den Längen. Zu riskant.
3. Klassen nur als Werte-Faktor (scaleStyle): einfach, aber dann wäre ein schwerer Kämpfer einfach „besser“ in allem, auch im Tempo.

## Vom Bauenden zu entscheiden
Genaue Formen der Kämpferin und des Pferdeschwanzes, Texte.
