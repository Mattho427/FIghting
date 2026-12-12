# Etappe 5: Die Stadt – Design

## Absicht

Bisher ist das „Viertel“ eine einzige Straße in der Seitenansicht: Mit ←/→ springt man von Tür zu Tür. Das soll eine
**kleine Stadt** werden, durch die man **frei läuft**. Ziel des Spielers (wörtlich): „man soll fühlen, ob man eine
wirkliche Wahl hat und sich bewegen kann.“ Gemeint ist: das Gefühl, an einem Ort zu sein und selbst zu entscheiden,
wohin man geht – nicht ein Menü mit Türen.

## Ziele

- Freie Bewegung in alle Richtungen (auch schräg) durch Straßen, Plätze und Gassen.
- Die sieben Gyms, das Underground und das Zuhause liegen an **verschiedenen Orten** mit eigenem Charakter.
- Die Stadt wirkt belebt: Laternen, Passanten, eine Katze, und gelegentlich einer der zwölf Gegner mit einem Spruch.
- Man findet sich zurecht: kleine Karte in der Ecke, Schilder an den Türen, Hinweis „Enter: …“ vor einer Tür.

## Nicht-Ziele

- Keine neuen Spielregeln: Laufen kostet **keine Energie**, die Zeit vergeht dabei **nicht** (der Tag endet weiterhin
  nur mit dem Schlafen). Keine Zufallskämpfe auf der Straße, kein Geld, keine Läden.
- Alles hinter den Türen bleibt unverändert (Gym-Bildschirme, Rangliste, Kampfabend, Zuhause, Spind).
- Keine Tag-/Nacht-Wechsel: Es bleibt Nacht wie bisher.
- Kein Anklicken eines Ziels, zu dem die Figur selbst läuft (Wegfindung) – Maus nur für Türen in der Nähe.

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch läuft)

- Die Stadt fühlt sich wie eine Karte mit Knöpfen an (Teleport, Menü, Raster-Sprünge statt flüssigem Laufen).
- Man verirrt sich oder sucht ewig ein Gym (deshalb: kleine Karte, Schilder, kurze Wege – quer durch die Stadt höchstens
  etwa 15 Sekunden).
- Hängenbleiben an Ecken oder in Wänden, ruckelige Bewegung.
- Die Stadt wird langsam: Zeichnen muss auch auf schwächeren Rechnern flüssig sein (nur sichtbare Teile zeichnen).

## Ansätze

| Ansatz | Gewinn | Preis |
|---|---|---|
| **A) Stadt von oben (schräge Draufsicht), frei laufen** – *gewählt* | echte Bewegung, echte Wahl, ein Ort | neue Figur von oben, Kollision, ganze Stadt neu zeichnen |
| B) Mehrere Seitenansicht-Straßen mit Kreuzungen | passt zum jetzigen Stil | weiter nur links/rechts, kein Gefühl von Freiheit |
| C) Stadtplan zum Anklicken plus kurze Szenen | schnell gebaut | Menü statt Bewegung – genau das Gegenteil des Ziels |

Der Spieler hat **A** gewählt.

## Was entschieden ist

### Aufbau der Stadt

Etwa **drei Bildschirme breit und zwei hoch** (rund 3840 × 2160 Pixel Weltfläche bei 1280 × 720 Bild). Sechs Gegenden:

```
 ┌─────────────── HAFEN ───────────────┬──────── ALTSTADT ────────┐
 │ ≈≈≈≈ Kai ≈≈≈≈    [Kalles Boxkeller] │ [Dojo Mori]   Brunnen    │
 │ Container  [Fight Factory]          │        [Dojo Kiai]       │
 ├──────────── Hauptstraße ────────────┼──────────────────────────┤
 │ WOHNVIERTEL                         │ THAI-MARKT               │
 │ [ZUHAUSE]  Kiosk   Park             │ Garküchen  [Tiger-Camp]  │
 ├─────────────────────────────────────┼──────────────────────────┤
 │ SPORTPARK                           │ INDUSTRIEGEBIET          │
 │ [Ringerhalle Nord]  [No-Gi Lab]     │ Lagerhallen [UNDERGROUND]│
 └─────────────────────────────────────┴──────────────────────────┘
```

Die Skizze zeigt die Zuordnung, nicht die genauen Maße. Jede Gegend hat eigene Farben, Boden und Kleinkram
(Hafen: Kaimauer, Wasser, Container, Kräne; Altstadt: Kopfsteinpflaster, Brunnen, Laternen; Thai-Markt: Garküchen,
Lichterketten; Wohnviertel: Häuserzeilen, Kiosk, kleiner Park; Sportpark: Rasen, Laufbahn-Rest, Flutlicht;
Industrie: Lagerhallen, Zäune, Paletten). Jedes Gebäude mit Tür trägt seine bekannte Fassadenfarbe und sein Schild
(wie heute im Viertel).

### Ansicht und Bewegung

- **Schräg von oben** („Dreiviertel-Ansicht“): Böden von oben, Gebäude mit sichtbarer Front, damit Türen und Schilder
  lesbar sind. Weiter vorne (weiter unten) Stehendes verdeckt weiter hinten Stehendes.
- Pfeiltasten bewegen die Figur in **acht Richtungen** mit gleichmäßigem Tempo, kurzem Anlaufen und Abbremsen.
  Gebäude, Wasser, Zäune und Brunnen sind fest; an Kanten **gleitet** man entlang statt stecken zu bleiben.
- Die **Kamera** folgt weich und bleibt innerhalb der Stadtgrenzen.
- Steht man vor einer Tür (in einem Bereich davor), erscheint ein Hinweis mit dem Namen und den Infos, die heute die
  Leiste im Viertel zeigt (Trainer, Stil, Rang bzw. Rangliste/Kampfabend bzw. Bett/Spind). **Enter** (auch Leertaste
  oder J) geht hinein. **Esc** führt wie bisher zum Titelbild.
- Kommt man aus einem Gebäude, steht man **vor dessen Tür**, mit Blick zur Straße. Nach dem Aufwachen (Morgenmeldung)
  steht man vor der **Haustür**; beim Weiterspielen nach dem Laden ebenfalls.
- Maus: Klick auf eine Tür, vor der man steht, geht hinein; sonst nichts (keine Wegfindung).

### Die eigene Figur von oben

Eine eigene, kleinere Zeichnung „von oben/schräg“ (nicht das Seiten-Skelett aus dem Kampf), in den Farben des
Spielers (Haut, Haare, Oberteil, Hose, Akzent) und mit seinen Zubehörteilen soweit von oben sichtbar (Glatze, graue
Haare, Bart, Zopf, Stirnband). Vier Blickrichtungen (vorne, hinten, links, rechts; schräg nimmt die nähere) mit
Laufbewegung (Arme und Beine schwingen) und Atmen im Stand. Schatten unter der Figur.

### Leben in der Stadt

- **Laternen** mit Lichtkegeln, beleuchtete Fenster, im Hafen sich bewegendes Wasser.
- **Passanten**: einige wenige (etwa 6–8) laufen feste Wege ab; sie sind nicht fest (man läuft durch sie hindurch
  bzw. sie weichen nicht aus – keine Kollision, damit niemand den Weg versperrt). Eine **Katze** sitzt mal hier, mal da.
- **Gegner unterwegs**: Pro Tag hängen **ein bis zwei** der zwölf Gegner an festen Treffpunkten herum (Kiosk,
  Brunnen, Garküche, Kai, vor dem Underground, Sportpark). Wer wo steht, hängt nur vom Tag ab (aus dem Karriere-Seed),
  ändert sich also beim Neuladen nicht. Kommt man nah, zeigt er eine Sprechblase mit einem Spruch, der zur Lage passt
  (neue Spruchart „unterwegs“, zwei bis drei Sprüche pro Gegner; der Rivale Kralle ist häufiger zu sehen). Man kann sie
  nicht ansprechen oder herausfordern – es ist Atmosphäre und Persönlichkeit.
- **Samstag** mit Kampfabend: Vor dem Underground stehen mehr Leute, das Schild flackert heller.

### Anzeige

- Oben links wie bisher: Name, Grundstil, Tag, Energie, „Heute Kampfabend!“.
- **Kleine Karte** oben rechts: Umriss der Gegenden, Punkte für alle Türen (in der Farbe ihrer Fassade), ein Pfeil für
  dich. Taste **Tab** vergrößert sie zu einer großen Übersicht mit Namen (nochmal Tab oder Esc schließt).
- **Gegend-Name** blendet kurz ein, wenn man eine neue Gegend betritt („HAFEN“, „ALTSTADT“ …).
- Fußzeile: „Pfeiltasten laufen · Enter hinein · Tab Karte · Esc Titelbild“.

### Ton

- Neue Musik-Szene ist nicht nötig: Die Stadt nutzt die bisherige Szene „Viertel“.
- Schritte als leises Geräusch beim Laufen; am Hafen leises Wasserrauschen wäre schön, ist aber kein Muss.

### Technik-Rahmen

- Die Stadt ersetzt den bisherigen `HubScreen` (Name `hub` bleibt, damit Musik, Tests und Browser-Tests weiter
  passen). Der Konstruktor nimmt wie heute den Ort, vor dem man startet (`HubEntry`), statt einer Tür-Nummer.
- Die Stadt ist **Daten**: Gegenden, Gebäude (Rechteck, Tür, Schild, Fassade), feste Hindernisse, Deko, Treffpunkte,
  Passanten-Wege. Logik (Bewegung, Kollision, Türen, wer wo steht) ist getrennt vom Zeichnen und ohne Canvas testbar.
- Gezeichnet wird nur, was im Bild ist. Statische Teile (Böden, Straßen) dürfen in ein Zwischenbild gezeichnet werden,
  wenn es flüssiger ist.
- Speicherstand ändert sich nicht (die Position in der Stadt wird nicht gespeichert; man startet vor einer Tür).

## Was dem Bauenden überlassen ist

- Genaue Maße, Formen und Zeichnung der Gebäude, Straßenführung und Deko innerhalb der Skizze.
- Laufgeschwindigkeit, Kamera-Weichheit, Größe des Tür-Bereichs – Hauptsache flüssig und „quer durch die Stadt in
  höchstens etwa 15 Sekunden“.
- Wege der Passanten, Platz der Katze, Wortlaut der neuen Gegner-Sprüche (im Ton der vorhandenen Sprüche).
- Ob die große Karte die Stadt verkleinert zeichnet oder schematisch.

## Tests, die das Ziel absichern

- Bewegung: in alle acht Richtungen; an Wänden entlang gleiten; nie in ein Hindernis hinein; nie aus der Stadt hinaus.
- Jede der neun Türen ist von der Haustür aus **erreichbar** (Weg ohne Hindernis, z. B. per Breitensuche über ein
  Raster) – damit nie ein Gym verbaut ist.
- Tür-Bereich: davor stehen + Enter öffnet das richtige Ziel (Gym/Rangliste/Kampfabend/Zuhause), zurück steht man
  vor derselben Tür.
- Gegner unterwegs: gleicher Tag → gleiche Gegner am gleichen Ort; Sprechblase nur in der Nähe.
- Browser-Tests (Karriere, Woche) laufen weiter: sie gehen jetzt durch die Stadt zur Tür.

## Beim Gegenlesen entschieden (meine Entscheidungen)

- **Neuer Kämpfer** startet ebenfalls vor der Haustür (wie nach dem Aufwachen und nach dem Laden).
- **Tab** darf im Browser nicht den Fokus wegspringen lassen: Die Taste wird im Spiel abgefangen.
- **Browser-Tests**: Sie prüfen einmal echtes Laufen (Taste halten → Figur bewegt sich, bleibt an einer Wand stehen)
  und dürfen sich danach über einen Test-Zugang direkt vor eine Tür stellen lassen, statt lange Wege abzulaufen. Dass
  jede Tür wirklich erreichbar ist, sichern die Unit-Tests mit der Breitensuche.
- **Passanten und Gegner unterwegs** nutzen dieselbe Figur von oben wie der Spieler, nur in ihren eigenen Farben.
- Die alte Seitenansicht des Viertels (`hubScene.ts`) wird nicht mehr gebraucht; die Fassadenfarben und Schilder
  wandern in die Stadtdaten.
