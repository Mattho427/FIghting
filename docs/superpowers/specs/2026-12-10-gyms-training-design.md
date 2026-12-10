# Design: Etappe 2 „Gyms und Training“

## Worum es geht

Der Nutzer wollte von Anfang an ein Spiel, in dem man „verschiedene Stile
trainieren“ kann. Etappe 1 hat den Kampf gebaut: sieben Stile, Distanz, Clinch,
Boden, Kampf gegen den Computer. Jetzt kommt das Training dazu.

Der Nutzer will **für jede Sportart ein eigenes Gym zum Trainieren**, jedes mit
**individuellem Design, eigenem Trainer und mit Liebe zum Detail**. Man spielt
**einen eigenen Kämpfer**, der in **allen Gyms** trainieren kann und so zu
einem eigenen Stil-Mix wird (Variante A). Trainiert wird auf **alle drei
Arten**: echte Übungen als kleine Spiele, Schnelltraining per Menü und
Sparring. **BJJ ist reines No-Gi.**

## Ziele (Etappe 2)

- Einen eigenen Kämpfer anlegen (Name, Aussehen, Grundstil), der gespeichert wird.
- Ein Viertel mit sieben Gyms: Boxen, Kickboxen, Muay Thai, Ringen, Judo, BJJ (No-Gi), Karate.
- Jedes Gym hat einen eigenen Look, einen eigenen Trainer mit Namen, Aussehen und Art zu reden, und Leben im Hintergrund.
- In jedem Gym: zwei Übungen als kleine Spiele, Sparring und Schnelltraining.
- Training macht den Kämpfer messbar besser (Werte) und bringt neue Techniken. Jedes Gym hat Ränge; in BJJ, Judo und Karate sind es Gürtel.
- Der Kämpfer kann Techniken aus allen Gyms mischen und tritt damit im Underground an.

## Nicht in Etappe 2

- Karriere, Rangliste, Turniere, Geld (Etappe 3)
- Mehrspieler
- Sound über ein paar einfache Effekte hinaus, Gamepad, Handy-Steuerung
- Gi in irgendeiner Form (vom Nutzer ausgeschlossen)

## Was es auf keinen Fall werden darf

- Gyms, die nur umgefärbte Kopien voneinander sind.
- Ein Trainer, der nur ein Textkasten ist.
- Übungen, die man durch Tasten-Hämmern gewinnt.
- Training, bei dem man per Menü in Minuten alles auf Maximum klickt.
- Ein eigener Kämpfer, der sich nach drei Gyms genauso spielt wie jeder andere.
- Verlorener Spielstand ohne Warnung.

## Vom Nutzer entschieden

- Jedes Gym ist zum Trainieren da, mit individuellem Design und eigenem Trainer, mit Liebe gemacht.
- Ein Kämpfer, alle Gyms (Cross-Training, eigener Mix).
- BJJ nur No-Gi.
- Alle drei Trainingsarten: Übungen als Spiele, Schnelltraining per Menü, Sparring.
- Weiterhin: enge Kleidung, keine Handschuhe beim Kämpfen, Underground-Stil.

## Ansätze

| Ansatz | Vorteil | Nachteil |
|---|---|---|
| **A) Das bestehende Spiel erweitern** (neue Bildschirme, Übungen auf der vorhandenen Kampf-Simulation, Kämpfer wird zu Stil-Daten zusammengesetzt) | Übungen fühlen sich genau wie der Kampf an, alles Gelernte gilt sofort im Kampf, Kampflogik bleibt unverändert | Viele neue Bildschirme und Zeichnungen |
| B) Training als eigenes, getrenntes Spiel mit eigener Logik | Freier in der Gestaltung | Übungen fühlen sich anders an als der Kampf, doppelte Logik |

**Gewählt: A** (meine Entscheidung, der Nutzer hat das Wie übergeben). B würde
das Gelernte vom Kampf trennen.

**Speichern** (meine Entscheidung): privat pro Person über die Datenbank der
Artefakt-Seite (`db`, Pfad `data/users/<id>/`), damit der Kämpfer auch auf
anderen Geräten da ist. Ist sie nicht verfügbar (abgemeldet, lokal), wird im
Browser gespeichert (`localStorage`), und das Spiel sagt einmal deutlich, dass
der Spielstand nur in diesem Browser liegt.

## Meine Entscheidungen (zur Korrektur durch den Nutzer)

### Das Viertel (Startpunkt)
Neu ist ein Titelbild mit zwei Wegen: **Mein Kämpfer** (Kämpfer wählen oder
anlegen, dann ins Viertel) und **Schnellkampf** (der bisherige Ablauf: zwei
Stile wählen, sofort kämpfen). Das Viertel ist eine nächtliche Straße mit sieben
Gym-Eingängen, jeder mit eigenem Schild und Licht, dazu der Eingang zum
**Underground** (Kämpfe) und dein **Spind** (Werte, Ränge, Techniken, Aussehen).
Steuerung mit ←/→ und Enter oder Maus.

### Dein Kämpfer
- **Anlegen:** Name, Hautton, Haare, Oberteil (Rashguard, Kompressionsshirt,
  enges Shirt, Ringertrikot), Unterteil (Shorts, Spats, lange enge Hose,
  Trikot), zwei Farben, Grundstil. Immer barfuß, ohne Handschuhe.
- **Startwerte:** etwa 45 % der Werte des Grundstils, mindestens 15. Dazu die
  Rang-1-Techniken des Grundstils und Rang 1 in dessen Gym.
- **Bis zu drei Kämpfer** (Speicherplätze). Löschen nur nach Bestätigung.

### Fortschritt
- **Ränge pro Gym**, 1 bis 5:
  - BJJ: Gürtel Weiß, Blau, Lila, Braun, Schwarz
  - Judo und Karate: Gürtel Weiß, Gelb, Grün, Braun, Schwarz
  - Boxen, Kickboxen, Muay Thai, Ringen: Neuling, Amateur, Fortgeschritten, Wettkämpfer, Meister
- **Erfahrung (EP) pro Gym** aus jeder Einheit; genug EP heben den Rang.
  Der Rangaufstieg ist ein kleiner Moment mit dem Trainer (Gürtelübergabe bei BJJ, Judo, Karate).
- **Werte:** Jedes Gym trainiert die Stärken seines Stils, also alle Werte, die
  der Stil mit mindestens 60 hat (Boxen: Schlagkraft, Tempo, Beinarbeit,
  Kopfbewegung; BJJ: Clinch, Bodenangriff, Bodenverteidigung, Submissions; usw.).
  Kondition steigt in jedem Gym ein wenig. Ein Wert steigt nie über die **Gym-Decke**: Wert des
  Stils × Rang ÷ 5. Erst ein Schwarzgurt im BJJ hat BJJ-Meisterwerte am Boden.
  Kann man einen Wert in mehreren Gyms trainieren, gilt die höchste Decke.
- **Abnehmender Zuwachs:** Je näher ein Wert an der Decke ist, desto weniger
  bringt eine Einheit.
- **Techniken:** Jede Technik eines Stils ist in seinem Gym lernbar, mit
  Rangvoraussetzung (einfache zuerst, starke später). Dazu gehören Schläge,
  Kicks, Clinch-Techniken, Takedowns, Würfe, Guard ziehen und **Submissions**.
- **Submissions muss man lernen:** Ab Etappe 2 kann ein Kämpfer nur
  Submissions ansetzen, die er kennt. Die sieben Stile bekommen dafür eine
  Liste in ihren Daten (BJJ: alle vier; Judo: Armbar, Kimura, Rear Naked
  Choke; Ringen: Kimura; die Schlagstile: keine). Das ändert das Verhalten der
  Computergegner kaum, weil Striker heute fast nie Submissions versuchen.

### Technik-Belegung (im Spind)
Die Tasten-Plätze bleiben wie im Kampf: J, K, L, ↓K, ↓L, Clinch J/K/L,
Shoot (↓+I), Clinch-Takedown (I im Clinch), Guard ziehen. Für jeden Platz wählt
man aus den gelernten Techniken, die dazu passen. Ein Boxer mit BJJ-Blaugurt
kann zum Beispiel Jab, Cross und Haken behalten, aber den Single Leg als Shoot
und die Armbar am Boden nutzen. Der Grundstil bestimmt die Grundhaltung.

### Das Training
In jedem Gym stehen vier Dinge zur Wahl:

1. **Übung 1 und Übung 2** (kleine Spiele, je etwa 45–90 Sekunden). Sie laufen
   auf der echten Kampf-Simulation mit Trainer oder Partner. Bewertet werden
   Treffsicherheit und Timing, nicht Tempo: Tasten-Hämmern gibt Abzug.
   Ergebnis: 1 bis 5 Sterne, EP und Wertezuwachs, dazu ein Satz vom Trainer.
2. **Sparring:** eine Runde (2 Minuten) gegen einen Partner aus dem Gym, dessen
   Stärke zu deinem Rang passt. Leichter Schaden, kein KO: bei Gesundheit 0
   bricht der Trainer ab. EP nach Leistung (Treffer, Takedowns, Positionen).
3. **Schnelltraining:** per Menü einen Schwerpunkt wählen, sofortiges Ergebnis,
   aber nur etwa 40 % des Ertrags einer guten Übung.

Die Übungen pro Gym:

| Gym | Übung 1 | Übung 2 |
|---|---|---|
| Boxen | **Pratzen:** Trainer sagt Kombinationen an (z. B. J–J–K), du schlägst im Takt auf die Pratzen | **Kopfbewegung:** Trainer schlägt mit sichtbarem Ausholen, du duckst, blockst oder gehst raus |
| Kickboxen | **Pratzen:** Hand-Fuß-Kombos (z. B. J–K–↓L) | **Distanz:** im richtigen Abstand bleiben und kontern |
| Muay Thai | **Thai-Pads:** Kicks, Ellbogen, Teep auf Ansage | **Clinch-Knie:** im Clinch Knie landen, Befreiungen des Partners kontern |
| Ringen | **Shoot unter dem Schlag:** Partner jabbt, du tauchst im richtigen Moment zum Takedown ab | **Sprawl:** Partner schießt aus wechselnden Abständen, du sprawlst rechtzeitig |
| Judo | **Würfe:** im Clinch auf Ansage des Sensei werfen | **Osaekomi:** oben halten, Befreiungsversuche lesen und abwehren |
| BJJ (No-Gi) | **Positions-Drill:** Lese-Duell aus Guard, Half Guard, Side Control, oben und unten | **Submission-Kette:** Submission im richtigen Rhythmus durchziehen |
| Karate | **Ein- und Ausstieg:** mit Kizami-Zuki aus der Distanz treffen und sofort raus | **Konter-Kick:** auf den Angriff des Partners mit Mawashi- oder Mae-Geri kontern |

Die Techniken, die beide Übungen eines Gyms brauchen, lernt man dort schon mit
Rang 1. So kann jeder in jedem Gym sofort anfangen; spätere Techniken bauen die
Übungen aus (z. B. mehr Kombinationen bei den Pratzen).

### Die sieben Gyms und ihre Trainer
Alle Namen sind erfunden. Jedes Gym ist ein eigenes, gezeichnetes Bild mit
Bewegung im Hintergrund (andere Kämpfer trainieren, Licht, Gegenstände).

| Gym | Ort und Look | Trainer |
|---|---|---|
| **Kalles Boxkeller** | Gewölbekeller, alter Ring mit durchhängenden Seilen, Sandsäcke an Ketten, verblasste Plakate, eine nackte Glühbirne | **Onkel Kalle**: alter Boxer, Schiebermütze, Handtuch über der Schulter, grummelig, lobt selten, dann aber richtig |
| **Fight Factory** | Fabrikhalle, Neonröhren, Graffiti, Spiegelwand, Kettenzug | **Mira**: Ex-Kickbox-Meisterin, Stirnband, laut und antreibend |
| **Tiger-Camp** | Offene Holzhalle mit Wellblechdach, Ventilatoren, Autoreifen, Seil-Springer | **Kru Somchai**: ruhig, streng, Thai-Pads, zählt die Kicks mit |
| **Ringerhalle Nord** | Alte Schulturnhalle, Sprossenwand, dicke Matten, Kletterseil | **Coach Brandt**: Trainingsanzug, Trillerpfeife, Drill-Sergeant mit Herz |
| **Dojo Mori** | Tatami, Holzbalken, Papierwände, Schrein-Ecke | **Sensei Mori**: älter, wenige Worte, verbeugt sich (alle trainieren No-Gi) |
| **No-Gi Lab** | Helle Halle, Matten von Wand zu Wand, Whiteboard mit Positionen, Pflanzen | **Rafa**: entspannt, erklärt gern, feiert jede saubere Technik |
| **Dojo Kiai** | Heller Holzboden, Spiegel, Makiwara, Kalligrafie-Rolle | **Sensei Ito**: präzise, korrigiert jede Kleinigkeit |

Der Trainer steht in jeder Übung im Bild, sagt an (Sprechblase), lobt und
schimpft passend zu deiner Leistung. Jeder Trainer hat eigene Sätze für
Begrüßung, Ansagen, Lob, Kritik und Rangaufstieg.
**Pratzen und Thai-Pads** trägt nur der Trainer zum Halten der Ziele; die
Kämpfer selbst tragen weiterhin nie Handschuhe.

### Underground mit deinem Kämpfer
Im Underground wählst du einen Gegner-Stil und eine **Gegnerstärke**
(Neuling, Amateur, Profi, Meister: 55 %, 70 %, 85 % und 100 % der Stilwerte).
Kämpfe bringen in Etappe 2 noch keinen Fortschritt; das kommt mit der Karriere
in Etappe 3.

### Technik
- Weiter TypeScript, Vite, Canvas 2D, feste Simulation mit 60 Schritten pro Sekunde.
- Der eigene Kämpfer wird vor jedem Kampf oder jeder Übung zu ganz normalen
  Stil-Daten zusammengesetzt (`buildStyle(profil)`). Die Kampflogik bleibt
  unverändert; neu ist nur die Liste der bekannten Submissions.
- Übungen sind Kampf-Simulationen mit Sonderregeln (Startlage, Partner-Skript,
  Wertung). Sie sind wie der Kampf deterministisch und testbar.
- Gyms und Trainer sind Daten (Look, Farben, Sätze, Übungen) plus je eine
  Zeichenfunktion für die Kulisse.
- Speichern hinter einer kleinen Schnittstelle mit zwei Umsetzungen (`db` und
  `localStorage`); der Spielstand hat eine Versionsnummer, damit spätere
  Etappen alte Spielstände umwandeln können.
- Tests: Fortschritt (Decke, abnehmender Zuwachs, Rang), Zusammensetzen des
  Kämpfers, gelernte Submissions, Wertung jeder Übung (inklusive Abzug fürs
  Hämmern), Speichern und Laden, Browser-Test Viertel → Gym → Übung → Ergebnis
  → gespeichert.

## Bleibt dem Entwickler überlassen

- Genaue Zahlen: EP pro Rang, Zuwachs pro Einheit, Notengrenzen
- Welche Technik ab welchem Rang
- Genaue Kulissen, Posen und Sätze der Trainer
- Feinheiten der Übungen (Länge, Ansagen, Partner-Verhalten)

## Erfolg für Etappe 2

- Man legt einen Kämpfer an, trainiert in mehreren Gyms und spürt im Kampf,
  was man gelernt hat.
- Jedes Gym ist auf den ersten Blick zu erkennen und fühlt sich anders an.
- Ein Boxer, der im No-Gi Lab Blaugurt geworden ist, spielt sich spürbar
  anders als ein reiner Boxer.
- Der Spielstand übersteht einen Neustart des Browsers.
