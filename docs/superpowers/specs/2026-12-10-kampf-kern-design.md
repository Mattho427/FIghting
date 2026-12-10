# Design: Kampfsport-Spiel – Etappe 1 „Kampf-Kern“

Stand: 2026-12-10

## Worum es geht

Ein großes Kampfsport-Spiel, in dem man **selbst kämpft**. Es gibt viele Stile
(Boxen, Kickboxen, Ringen, BJJ, Karate, …), und **jeder Stil
kämpft anders**. Der Kampf läuft auf drei Ebenen: Distanz, Clinch und Boden.
**Am Boden geht der Kampf weiter**, mit Positionen und Submissions.

**Underground-Stil:** Gekämpft wird **mit bloßen Fäusten, ohne Handschuhe**.
**Es gibt keinen Gi.** Alle tragen eng anliegende Kleidung, also Rashguard oder
Kompressionsshirt und enge Shorts oder Spats. Die Stile unterscheiden sich über
Farben, Schnitt und Details.

Das Spiel ist ein Langzeitprojekt und wird in Etappen gebaut:

1. **Kampf-Kern** (dieses Dokument): sieben Stile, alle drei Ebenen, gegen den Computer.
2. Training und Fortschritt: Gym, Techniken freischalten, eigener Stil-Mix.
3. Drumherum: Karriere, mehr Gegner, weitere Stile, Mehrspieler.

Etappe 1 soll zeigen, ob sich der Kampf gut anfühlt und ob die Stile sich
wirklich unterscheiden. Alles Spätere baut darauf auf.

## Ziele (Etappe 1)

- Im Browser spielbar: 1 Spieler gegen einen Computergegner.
- **Sieben Stile**, alle auswählbar für Spieler und Gegner (Nutzerwunsch: viele Stile, nicht nur zwei).
- **Underground-Stil** (Nutzerwunsch): **niemand trägt Handschuhe**, alle kämpfen mit bloßen Fäusten.
- **Kein Gi, alle in enger Kleidung** (Nutzerwunsch). Es gibt also keine Gi-Griffe und keine Kragenwürger, und Judo kämpft mit No-Gi-Griffen und Würfen.

| Stil | Outfit (eng anliegend, ohne Handschuhe) | Stark | Schwach |
|---|---|---|---|
| **Boxen** | Kompressionsshirt, enge Shorts | Schläge, Tempo, Kopfbewegung (Slip) | Keine Kicks, Clinch, Boden |
| **Kickboxen** | Rashguard, lange enge Hose | Schlag-Kick-Kombos, Low Kicks | Clinch, Boden |
| **Muay Thai** | Enges Shirt, enge Shorts, Armbänder | Clinch mit Knien und Ellbogen, harte Kicks | Boden |
| **Ringen** | Ringertrikot | Takedowns, Takedown-Abwehr, Kontrolle oben | Schläge, Submissions |
| **Judo** | Rashguard, Spats | Würfe aus dem Clinch (Hüftwurf, Körperwurf, Fußfeger) | Schläge, Kicks |
| **BJJ** | Rashguard, enge Shorts | Bodenspiel, Submissions, Guard ziehen | Schläge, Kicks |
| **Karate** | Kompressionsshirt, enge Hose, Gürtel in der Stilfarbe | Distanz, schnelle Ein- und Ausstiege, Konter-Kicks | Clinch, Boden |

*Meine Entscheidungen:*
- **Alle sind barfuß**, passend zum Underground-Stil.
- **Bloße Fäuste kämpfen sich anders:** Schläge treffen härter und machen schneller benommen. Ein Block hält weniger ab als mit Handschuhen.
- **Jeder Stil hat eigene Farben**, damit man die Kämpfer auseinanderhält.
- **Schauplatz Untergrund:** zum Beispiel eine Lagerhalle oder ein Keller, mit Zuschauern im Kreis um die Kämpfer, schwachem Licht und Betonboden mit Matte.
- Drei Ebenen mit fließenden Übergängen: Distanz → Clinch → Boden und zurück, zum Beispiel durch Aufstehen oder Lösen.
- Bodenkampf mit echten Positionen, Positionswechseln, Schlägen am Boden und Submissions.
- Siegarten: KO, Aufgabe (Submission) oder Punktentscheidung nach den Runden.
- Erkennbare Figuren in Stil-Outfits, flüssig animiert.

## Nicht in Etappe 1

- Gi, Gi-Griffe und Handschuhe (vom Nutzer ausgeschlossen)
- Weitere Stile (Taekwondo, Sambo, Kung Fu und andere). Sie lassen sich später als neue Datendateien ergänzen.
- Training, Fortschritt, Karriere
- Mehrspieler (die Architektur hält ihn aber offen, siehe unten)
- Gamepad, Sound über ein paar einfache Effekte hinaus, aufwendige Menüs

## Was es auf keinen Fall werden darf

- Ein Button-Mash-Spiel, in dem der Stil egal ist.
- Ein Bodenkampf, der nur eine Zwischensequenz oder ein reines Quick-Time-Event ist.
- Bodenpositionen, bei denen man nicht erkennt, wer wo ist und wer gerade vorne liegt.
- Code, in dem jeder neue Stil Umbauten an der Kampflogik braucht.

## Rahmenbedingungen

- Browser-Spiel, 2D-Seitenansicht (Entscheidung des Nutzers).
- Muss in dieser Cloud-Umgebung baubar und testbar sein, ohne Engine-Editor.
- Keine fertigen Grafiken vorhanden. Die Figuren werden per Code gezeichnet.

## Ansätze

| Ansatz | Vorteil | Nachteil |
|---|---|---|
| **A) 2D-Seitenansicht im Browser, Figuren aus Knochen und Gelenken** | Schnell spielbar, hier komplett bau- und testbar, Bodenkampf von der Seite gut lesbar, Grafik später austauschbar | Wirkt weniger realistisch als 3D |
| B) 3D im Browser | Moderner Look | Grappling-Animationen in 3D ohne Motion-Capture sehr schwer und steif, viel langsamer |
| C) Godot oder Unity, Desktop | Später Steam oder Konsole möglich | Hier weder startbar noch testbar, Nutzer müsste alles einrichten |

**Gewählt: A.** Der Nutzer hat sich für A entschieden, weil wir damit am schnellsten zu
etwas Spielbarem kommen, an dem sich der Kampf ausprobieren lässt.

## Vom Nutzer entschieden

- Man kämpft selbst, in Echtzeit.
- Die Stile verhalten sich unterschiedlich, auch am Boden.
- Am Boden geht der Kampf weiter.
- Jeder kämpft in seinem Stil-Outfit, immer eng anliegend und ohne Gi.
- Underground-Stil: niemand trägt Handschuhe.
- 2D im Browser.
- Es soll ein großes Spiel werden, gebaut in Etappen.

## Meine Entscheidungen (zur Korrektur durch den Nutzer)

### Spielgefühl: halbrealistisch
Keine Feuerbälle und keine Spezialattacken-Kombos. Ein sauberer Treffer kann
einen Niederschlag bringen. Die Ausdauer entscheidet viel. *Grund:* Nur so
spielen echte Stilunterschiede eine Rolle.

### Regeln: Underground mit wenigen Regeln
Stile treffen gemischt aufeinander, also gilt alles von Schlägen über Kicks bis
zu Würfen und Submissions. Es gibt **3 Runden à 2 Minuten**. Am Boden sind
Schläge erlaubt. Ein Ringrichter trennt die Kämpfer nur, wenn am Boden etwa 10
Sekunden lang nichts passiert. Dann stellt er beide wieder hin.

- **Niederschlag**: Wer niedergeschlagen wird, liegt kurz. Der Gegner kann nachsetzen, also auf den Boden folgen, oder ihn aufstehen lassen. Wer dreimal niedergeschlagen wird, verliert durch TKO.
- **Punkte** für die Entscheidung gibt es für saubere Treffer, Takedowns, Niederschläge, dominante Positionen und Submission-Versuche. Pro Runde zählt, wer vorne liegt.

### Werte eines Kämpfers
- **Gesundheit**: sinkt durch Treffer. Bei 0 ist er KO.
- **Benommenheit**: steigt durch harte Kopftreffer. Ist sie voll, geht er zu Boden oder wackelt kurz.
- **Ausdauer**: jede Aktion kostet Ausdauer, in Ruhe füllt sie sich wieder. Ist sie leer, wird alles langsamer und schwächer.
- **Stilwerte**: Schlagkraft, Tempo, Takedown, Takedown-Abwehr, Bodenangriff, Bodenverteidigung und weitere. Sie kommen aus den Stil-Daten.

### Steuerung (Tastatur)
- Pfeiltasten: bewegen und ducken. Am Boden geben sie die Richtung für Aktionen an.
- **J** leichter Schlag, **K** schwerer Schlag, **L** Kick oder Knie
- **Leertaste**: blocken oder abwehren. Kurz vor einem gegnerischen Takedown gedrückt: Sprawl.
- **I**: greifen, also in den Clinch gehen, Takedown, Guard ziehen.
- Am Boden haben dieselben Tasten Bodenbedeutungen: verbessern, Schläge, Submission, aufstehen oder entkommen.

### Die drei Ebenen
**Distanz:** Abstand und Timing zählen. Boxer und Kickboxer haben schnellere
und stärkere Schläge, Kickboxer, Muay-Thai-Kämpfer und Karateka treffen mit
Kicks aus größerer Distanz. Ringer, Judoka und BJJ-Kämpfer schlagen schwach
und wollen die Distanz schließen. Jeder Stil hat eigene Techniken: Der Boxer
zum Beispiel Jab, Cross, Haken und Uppercut, der Karateka Gyaku-Zuki und
Mawashi-Geri.

**Clinch:** Man erreicht ihn mit *Greifen* aus kurzer Distanz. Von hier aus gibt
es Takedown (Ringen), Wurf (Judo), Guard ziehen (BJJ), Knie und Ellbogen
(Muay Thai) oder Lösen. Der Verteidiger kann mit
richtigem Timing abwehren. Erfolg hängen von den Stilwerten, der Ausdauer und
dem Timing ab.

**Boden:** Die Positionen bilden ein Netz, jeweils mit oben und unten:
Geschlossene Guard, Half Guard, Side Control, Mount, Back Control.

- Oben kann man passen, also die Position verbessern, am Boden schlagen oder eine Submission ansetzen.
- Unten kann man sweepen (umdrehen), entkommen, aufstehen oder eine Submission aus der Guard ansetzen.
- **Wie eine Bodenaktion ausgeht:** Der Angreifer wählt eine Aktion über Richtung plus Taste. Der Verteidiger hat ein kurzes Reaktionsfenster und muss die *passende* Abwehr treffen. Es ist ein Lese- und Timing-Duell, kein festes Knopf-Drücken. Die Stilwerte verschieben die Chancen deutlich.
- **Submissions** in Etappe 1: Armbar (aus Mount oder Guard), Triangle (aus Guard), Kimura (aus Side Control oder Guard), Rear Naked Choke (vom Rücken). Bei einer Submission startet ein **Kraftduell**: Beide drücken im Rhythmus, Ausdauer und Bodenwerte zählen. Gewinnt der Angreifer, klopft der Gegner ab. Sonst kommt der Verteidiger raus, und der Angreifer verliert meist seine Position.
- Ein Positionsschild in der Anzeige sagt immer, wer wo ist, zum Beispiel „Mount – du oben“.

### Computergegner
Er arbeitet mit Zuständen und spielt **nach seinem Stil**. Der Boxer bleibt auf
Distanz, kontert und wehrt Takedowns ab. Der Muay-Thai-Kämpfer sucht den
Clinch für Knie. Der Ringer schießt auf Takedowns und kontrolliert oben. Der
BJJ-Kämpfer sucht den Boden und Submissions. Er reagiert mit einer kleinen, einstellbaren Verzögerung,
damit er schlagbar bleibt. Etappe 1 hat eine Schwierigkeitsstufe.

### Reihenfolge beim Bauen (innerhalb von Etappe 1)
Zuerst entsteht der Kern mit zwei gegensätzlichen Stilen, Boxen und BJJ,
bis Distanz, Clinch und Boden gut funktionieren. Danach kommen die übrigen
fünf Stile als Daten, Outfits und eigene Techniken dazu. So wird nicht für
sieben Stile gleichzeitig an einer Logik gebaut, die noch nicht stimmt.

### Technik
- **TypeScript + Vite**, Zeichnen mit dem Canvas 2D des Browsers.
- **Feste Spiellogik mit 60 Schritten pro Sekunde**, getrennt vom Zeichnen. So ist die Logik vorhersehbar und testbar, und späterer Online-Mehrspieler bleibt möglich.
- **Figuren aus Knochen**: ein Skelett mit etwa 15 Teilen. Bewegungen sind Schlüsselposen, zwischen denen weich übergeblendet wird. Bodenpositionen werden als **Posen für beide Körper zusammen** angelegt.
- **Outfits in Schichten** über dem Körper, immer eng anliegend: Rashguard oder Kompressionsshirt (Oberkörper und Arme), enge Shorts, Spats oder Trikot, dazu Armbänder oder Gürtel je nach Stil. Bloße Hände und Füße. Farben sind wählbar.
- **Stile als Daten**: Werte, Techniken, Outfit und Verhalten des Computergegners. Ein neuer Stil soll eine neue Datendatei sein, kein neuer Code.
- **Tests**: Vitest für die Kampflogik, also Positionswechsel, Schaden, Rundenende und Siegbedingungen. Dazu ein Browser-Test mit Playwright: Spiel startet, Kampf läuft, Screenshot.
- **Bildschirme**: Stilauswahl für dich und den Gegner → Kampf → Ergebnis.

## Bleibt dem Entwickler überlassen

- Genaue Zahlenwerte und das Feintuning der Balance
- Die genauen Posen und Animationen
- Feinheiten des Computergegners
- Wie die spielbare Version bereitgestellt wird, zum Beispiel als Link

## Erfolg für Etappe 1

- Ein ganzer Kampf lässt sich im Browser spielen, mit allen drei Ebenen.
- Alle sieben Stile fühlen sich klar unterschiedlich an. Wer einen Stil spielt, merkt, auf welcher Ebene er hin will und wo er wegbleiben muss.
- Am Boden erkennt man immer, wer wo ist und was man tun kann.
- Alle drei Siegarten kommen tatsächlich vor.
