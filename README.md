# Underground Fight

2D-Kampfspiel im Browser: Du wählst einen von elf Stilen und kämpfst selbst gegen einen Computergegner, ohne Handschuhe, in engen Klamotten, in einer Underground-Halle.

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

## Etappe 3: Karriere

Es gibt kein Geld, nur deinen Platz in der Rangliste, **Bekanntheit** und **Respekt**.

- **Tage und Energie:** Eine Woche geht von Montag bis Sonntag. Ein Tag endet erst, wenn du **Zuhause** schläfst (Bett, Spind, Kalender; der Spind ist von der Straße dorthin umgezogen). Jeden Morgen gibt es eine Morgenmeldung mit Energie, Neuigkeiten und Angeboten. Training kostet Energie: Übung 30, Sparring 40, Schnelltraining 15, Trainingskampf 20. Unter 30 Energie bringt Training nur noch die Hälfte, bei 0 ein Viertel. Nach einem harten Kampf bist du nicht sofort wieder fit (nach KO oder Aufgabe zwei Tage nur 50 Energie).
- **Veranstalter und Angebote:** Montags bis freitags bietet dir der Veranstalter im Underground einen Kampf für Samstag an, ab Bekanntheit 30 auch zwei zur Auswahl. Wie weit nach oben er dich schickt, hängt von deiner Bekanntheit ab (2, 3 oder 4 Plätze). Die ersten drei Plätze kämpfen nur gegen dich, wenn du genug Respekt hast (40, 55, 70). Als Außenseiter zusagen bringt Respekt, absagen kostet welchen; wer nicht erscheint, verliert ebenfalls Respekt.
- **Kampfabend am Samstag:** Plakat mit Hauptkampf und den anderen Kämpfen, Gegenüberstellung mit einem Spruch des Gegners, dann der Kampf vor Publikum, das mit deiner Bekanntheit voller wird. Die anderen Kämpfe des Abends verschieben die Rangliste ebenfalls. Esc im Kampf heißt Aufgeben und zählt als Niederlage.
- **Folgen:** Ein Sieg gegen einen besser Platzierten nimmt dessen Platz ein und bringt Respekt. Siege bringen Bekanntheit, vorzeitige mehr, Hauptkampf, Außenseiter und der Rivale noch mehr. Eine Niederlage kostet Bekanntheit und zwei Plätze, und die Revanche gibt es erst nach zwei Wochen und drei Trainingseinheiten: zurückfallen und vorher stärker werden. Wer zwei Wochen nicht kämpft, wird langsam vergessen.
- **Zwölf Gegner mit Persönlichkeit:** jeder mit Namen, Spitznamen, Herkunft, eigenem Stil-Mix (zum Beispiel Kickboxen mit Double Leg), eigenem Aussehen samt Tattoos, Narben oder Bart, eigener Kampfweise der KI und eigenen Sprüchen vor und nach dem Kampf. Ganz oben steht Dragan Vukov „Der Eiserne“. **Jace Kowalski „Kralle“** hat am selben Tag wie du angefangen, ist dein Rivale und lässt dir montags ausrichten, was er von dir hält. Die Gegner werden jede Woche ein wenig stärker, der Rivale schneller. Leicht ist es nicht.
- **Trainingskampf:** Der freie Kampf aus Etappe 2 (Stil und Stärke wählbar, kein Fortschritt) liegt jetzt im Underground und kostet 20 Energie.
- **Speichern:** Spielstände aus Etappe 2 bleiben erhalten und starten mit einer neuen Karriere in Woche 1.

## Etappe 4: Ton und Feinschliff

- **Ton ohne Audiodateien:** Alle Geräusche und die Musik entstehen im Browser (Web Audio), das Spiel bleibt eine einzige Datei. Schläge, Tritte, Blocks, Fehlschläge, Clinch, Takedowns und Würfe, Niederschläge, Abklopfen und die Ringglocke klingen verschieden; Treffer kommen von links oder rechts, je nachdem, wo sie landen. Auf die Pratzen im Gym klatscht es satt.
- **Publikum:** In der Halle rauscht das Publikum, je bekannter du bist, desto lauter; es jubelt bei Kontern, Aufgaben und dem Ende eines Kampfes und raunt beim Niederschlag.
- **Musik je Ort:** ruhige Fläche im Titelbild, ein schleppender Beat nachts in der Stadt, eine leise Spieluhr zu Hause, Boom-Bap im Gym, treibend im Schnellkampf, große Trommeln am Kampfabend.
- **Taste M:** Ton laut, leise oder aus; das Spiel merkt es sich. Ton gibt es erst nach dem ersten Tastendruck oder Klick (so wollen es die Browser).
- **Feinschliff:** Der Spind speichert einmal beim Verlassen und passt auch mit allen Submissions auf den Bildschirm. Der Hinweis zum Speichern im Browser kommt nur einmal. Weiterspielen mitten am Tag zeigt „Weiter geht’s“ statt „Guten Morgen“, Samstagabend nach dem Kampf „Guten Abend“. Revanche-Einheiten zählen nur, wenn du mit mindestens 30 Energie trainierst.

## Etappe 5: Die Stadt

- **Frei laufen:** Aus der einen Straße ist eine kleine Stadt geworden, die man schräg von oben sieht. Mit den Pfeiltasten läufst du in alle acht Richtungen, mit kurzem Anlaufen und Abbremsen. An Hauswänden, Containern und Zäunen gleitest du entlang, an Ecken rutschst du vorbei statt hängen zu bleiben. Quer durch die ganze Stadt dauert es etwa 13 Sekunden; Laufen kostet keine Energie und keine Zeit.
- **Sechs Gegenden:**
  - Am **Hafen** liegen Kalles Boxkeller und die Fight Factory.
  - In der **Altstadt** stehen Dojo Mori und Dojo Kiai.
  - Im **Wohnviertel** findest du dein Zuhause, den Kiosk und den Park.
  - Auf dem **Thai-Markt** ist das Tiger-Camp.
  - Im **Sportpark** gibt es die Ringerhalle Nord und das No-Gi Lab.
  - Im **Industriegebiet** liegt das Underground.

  Betrittst du eine neue Gegend, blendet ihr Name ein.
- **Türen:** Steht man vor einer Tür, leuchtet sie auf und unten erscheint, was einen drinnen erwartet. Enter (oder Leertaste/J) geht hinein. Kommt man heraus, steht man wieder vor derselben Tür. Nach dem Aufwachen, nach dem Laden und als neuer Kämpfer startest du vor deiner Haustür.
- **Zurechtfinden:** Oben rechts ist eine kleine Karte mit allen Türen und einem Pfeil für dich. **Tab** öffnet den großen Stadtplan mit Namen; Tab oder Esc schließt ihn.
- **Leben in der Stadt:**
  - Laternen, beleuchtete Fenster, Wasser im Hafen, Lichterketten auf dem Markt.
  - Passanten drehen ihre Runden, eine Katze sitzt jeden Tag woanders.
  - Jeden Tag hängen ein oder zwei der zwölf Gegner an Treffpunkten herum, Kralle öfter als die anderen. Kommst du nah, sagen sie etwas. Wer am Samstag gegen dich kämpft, macht schon eine Ansage.
  - Samstags ist vor dem Underground viel los.
- **Ton:** leise Schritte beim Laufen; die Pfeiltasten piepen in der Stadt nicht mehr.

## Etappe 6: Einfachere Steuerung

- **Jede Taste hat einen festen Job:**
  - J, K und L schlagen; am Boden setzt L die Submission an.
  - I greift; das Spiel sucht die passende Technik aus:
    - im Stand: Clinch, oder Takedown, wenn du dabei auf den Gegner zuläufst;
    - im Clinch: Takedown oder Wurf;
    - am Boden: Pass, Sweep oder Befreien.
  - Die Leertaste wehrt ab.
  - ↑ bringt dich raus: halten löst den Clinch, tippen steht vom Boden auf.
- **Abwehr am Boden ist Timing:** Der Zeitbalken einer gegnerischen Aktion hat eine gelbe Zone. Leertaste in der Zone wehrt ab, davor ist sie zu früh. Die Richtung spielt keine Rolle mehr.
- **Sprawl:** Das Zeitfenster ist etwas großzügiger.
- **Submission:** Ein Ring gibt den Takt vor; nach jedem Druck steht da „GUT“, „ZU SCHNELL“ oder „ZU LANGSAM“.
- **Hinweisleiste:** Unten im Kampf zeigt eine Leiste höchstens vier Tasten mit dem, was sie gerade tun, z. B. welche Submission L gerade ansetzt.
- **Alte Kombos:** ↓+I, ↑+I und ↓+K/L funktionieren weiter, stehen aber nicht mehr im Hinweis. Nur Guard ziehen (BJJ) bleibt ↓+I im Clinch.

## Etappe 7: Fitnessstudio

- **Eisenwerk:** Bodos Studio steht im Industriegebiet, gleich neben dem Sportpark. Jede Einheit kostet 25 Energie.
- **Krafttraining (Hantel):** 12 Wiederholungen, J im Takt von „HOCH!“. Das Tempo zieht an. Bringt Schlagkraft und Muskeln.
- **Kardio (Laufband):** etwa 20 Sekunden lang A und D (oder ← und →) abwechselnd im Takt. Bringt Kondition.
- **Ertrag nach Sternen:** Das Studio bringt Schlagkraft und Kondition bis 85. Wer einfach hämmert, bekommt höchstens 2 Sterne. Esc bricht ab, ohne Ertrag und ohne Energie zu kosten.
- **Muskeln (0–100):**
  - Sie machen deinen Kämpfer sichtbar breiter: Schultern, Oberarme und Oberschenkel bis +35 %. Das gilt im Kampf, in der Stadt und überall sonst.
  - Im Kampf schlägst du bis zu 10 % härter, verbrauchst aber bis zu 20 % mehr Ausdauer.
  - Nach 7 Tagen ohne Krafttraining bauen sie langsam ab.
- **Anzeige:** Zuhause und im Spind siehst du Schlagkraft, Kondition und Muskeln.

## Etappe 8: Grafik

- **Kämpfer:** Muskeln mit Licht und Schatten, Fäuste mit Knöcheln und Daumen, Gesicht mit Augen, Brauen, Nase und Ohr, Haare mit Glanz, Kleidung mit Falten und Nähten.
- **Im Kampf:** Mit sinkender Ausdauer glänzt die Haut und das Shirt wird dunkel vor Schweiß. Harte Treffer lassen Schweißtropfen fliegen. Wer viel einsteckt, bekommt Rötungen und Schwellungen im Gesicht.
- **Kulissen:** Alle sieben Gyms, die Arena, das Zimmer und das Fitnessstudio haben Mauerwerk, Holz, Beton und Matten mit Struktur, dazu Lichtkegel, Dunst und Schatten am Boden.
- **Stadt:** Gehwege, Bordsteine, Gullys, Risse im Asphalt, geparkte Autos (man läuft um sie herum), Häuser mit Fenstersimsen, Dachaufbauten und Regenrinnen, eine genauere Figur.
- **Tempo:** Was sich nicht bewegt, wird einmal gezeichnet und zwischengespeichert. Ein Kampfbild braucht so weniger Zeit als vor der Etappe.

## Etappe 9: Bewegung

- **Flüssig:** Zwischen zwei Spielschritten werden Zwischenbilder gezeichnet, auch auf Bildschirmen mit mehr als 60 Hz. Steht das Spiel (Pause), steht auch die Figur still.
- **Trägheit:** Jedes Gelenk folgt seiner Zielhaltung wie an einer Feder: ruhig in der Grundhaltung, schnell im Block, explosiv im Schlag. Treffer, Abstand und Reichweite kommen weiter genau aus dem Spiel, nichts hinkt hinterher.
- **Schläge:** Ausholen, Beschleunigen, Treffpunkt, Nachschwingen, Zurückziehen. Kicks und Overhands holen aus der Hüfte aus, das Gewicht geht mit.
- **Beinarbeit:** Die Füße stehen fest auf dem Boden und machen echte Schritte (vorwärts der vordere Fuß zuerst). Beim Seitenwechsel dreht sich der Kämpfer sichtbar um.
- **Atmung und Müdigkeit:** Ruhiges Atmen bei voller Ausdauer, schnelles, tiefes Atmen und sinkende Deckung, wenn die Kraft ausgeht.
- **Treffer:** Gerade Schläge reißen den Kopf nach hinten, Haken drehen ihn zur Seite, Körpertreffer krümmen, Lowkicks knicken das Bein. Ein Niederschlag fällt in Etappen zu Boden und federt nach.
- **Übergänge:** Clinch, Takedown, Wurf, Bodenwechsel und Aufstehen laufen über weiche Zwischenhaltungen statt zu springen.

## Etappe 10: Kampfbild

- **Kamera:** Sie folgt den Kämpfern und zoomt, je näher sie sich kommen; im Clinch und am Boden bis fast aufs Doppelte. Beide Kämpfer bleiben immer ganz im Bild. Harte Treffer geben einen kleinen Ruck, bei Pause und Ergebnis steht sie still.
- **Treffer:** Ein Lichtblitz an der Trefferstelle (Konter golden), Schweiß spritzt in Schlagrichtung, bei sehr harten Kopftreffern selten auch Blut. Landende Tropfen bleiben als Flecken auf der Matte und verblassen von Runde zu Runde.
- **K.o.-Zeitlupe:** Bei K.o. und T.K.o. läuft der Fall eineinhalb Sekunden lang in dreifacher Zeitlupe, die Kamera fährt auf den Getroffenen. Punktsiege und Aufgaben enden wie bisher.
- **Ring:** Seile in Rot-Weiß-Rot mit Stahlpfosten und Eckpolstern. Wer in die Seile gedrückt wird, beult sie aus, und sie schwingen nach. Auf der Matte das UNDERGROUND-Logo, Gebrauchsspuren und Klebenähte.
- **Zuschauer:** Jeder sieht anders aus (Hautfarbe, Haare, Kleidung, Kappe oder Kapuze). Bei harten Treffern und Niederschlägen springt die vordere Reihe auf.
- **Anzeige:** Porträts der beiden Kämpfer (mit Schwellungen, wenn es weh tut), Balken mit Verlauf und Glanz.

## Etappe 11: Kampftiefe

- **Trefferzonen:** Schläge gehen auf Kopf, Körper oder Bein und hinterlassen dort Spuren. Viele Lowkicks lassen den Gegner hinken, bis ihm das Bein wegknickt (wie ein Niederschlag). Körpertreffer krümmen ihn, senken seine höchste Ausdauer und können einen verzögerten Lebertreffer auslösen. Kopftreffer lassen das Gesicht anschwellen und machen anfälliger für Wirkungstreffer. In der Rundenpause heilt ein Teil davon.
- **Abstand:** Wer zu weit weg steht, streift nur (grau „GESTREIFT“, weniger Wucht). Wer zu nah steht, hat nur kurze Schläge (Haken, Uppercuts, Knie, Ellbogen) voll, gerade Schläge und Tritte verlieren an Kraft.
- **Seile:** Wer in den Seilen steht, erholt sich langsamer und nimmt etwas mehr Schaden. Mit W dreht man sich um den Gegner herum heraus, ist dabei aber kurz verwundbar.
- **Auslage:** W in der Ringmitte wechselt die Auslage (Links- und Rechtsauslage). Je nach Auslage beider Kämpfer werden schwere Schläge und Tritte stärker oder schwächer.
- **Finte:** S + J täuscht einen Jab an. Wer darauf mit Block, Ducken oder Schlag reagiert, ist kurz offen, und der nächste Treffer zählt als Konter.
- **KI:** Der Computergegner nutzt all das auch. Er fintet, drängt in die Seile, dreht sich selbst heraus und wechselt die Auslage. Er merkt sich, welcher Schlag bei dir auf welchen folgt, und liest feste Kombinationen nach ein paar Wiederholungen. Auf Dauer-Finten fällt er immer seltener herein.

## Etappe 12: Ringregeln

- **Punktrichter:** Drei Richter werten jede Runde nach dem 10-Punkte-System (10:9, mit Niederschlag oder klarer Überlegenheit 10:8, ausgeglichen 10:10). Okafor achtet mehr auf Schläge, Lindqvist mehr aufs Ringen, Weber auf beides. Nach der letzten Runde stehen ihre Zettel auf dem Ergebnisbildschirm: einstimmig, geteilt oder Mehrheit, auch beim Unentschieden.
- **Ecke:** In der Rundenpause (jetzt 4 Sekunden) gibt dir die Ecke einen Rat: Cut schützen, Bein schonen, auf den Körper gehen, seinen besten Schlag abfangen. Vor der letzten Runde sagt sie dir, ob du nach Punkten vorn oder hinten liegst. Der Cutman schließt den Cut ein Stück, Eis nimmt Schwellung.
- **Cuts:** Harte Treffer auf ein geschwollenes Gesicht (Ellbogen besonders) können die Braue aufreißen. Der Cut blutet sichtbar und wird mit jedem Kopftreffer schlimmer. In der Pause schaut sich der Ringarzt einen schlimmen Cut an und bricht womöglich ab. Ein ganz offener Cut beendet den Kampf sofort (T.K.O., Ringarzt). Im Sparring gibt es keine Cuts.
- **Ringrichter:** Steht im Ring zwischen euch, trennt im Clinch, zählt Niedergeschlagene laut an (die Zahl steht über ihm), ruft „BOX!“, schaut am Boden zu, winkt bei K.o. und Abbruch ab und hebt am Ende die Hand des Siegers (beim Unentschieden beide). Im Sparring und im Gym gibt es keinen.
- **KI:** Liegt der Gegner in der letzten Runde auf Webers Zettel hinten, greift er häufiger an.

## Etappe 13: Clinch und Boden

- **Griffkampf im Clinch:** Tippe zum Gegner (D bzw. A), um um die Innenposition zu kämpfen (Pummeln). Ein Balken oben zeigt, wer vorn liegt; ab der Hälfte steht dort „INNEN: DU“ oder „INNEN: GEGNER“, und die Punktrichter schreiben einen Punkt fürs Ringen. Wer innen ist, schlägt im Clinch härter, wirft leichter, löst sich schneller und schiebt den Gegner in die Seile. Wer kontrolliert wird, braucht länger zum Lösen. Pummeln kostet etwas Ausdauer.
- **Gewicht am Boden:** Halte A oder D. Oben drückst du dein Gewicht hinein (Druck), unten schaffst du mit Armen und Hüfte Raum. Der Balken unter dem Positionsschild zeigt RAUM gegen DRUCK. Wer den Vorteil hat, passiert, sweept und befreit sich leichter und schneller und schlägt härter; ohne Arbeit gelingt weniger als früher. Nach jedem Positionswechsel fängt das Erarbeiten neu an.
- **Im Bild:** Wer innen ist, hat die Hände am Nacken des Gegners, der andere die Arme außen und tiefer; beim Pummeln schwimmt ein Arm hinein. Am Boden sinkt der Obere bei Druck tiefer und lehnt sich vor, der Untere stemmt bei Raum die Arme gegen ihn.
- **KI:** Pummelt im Clinch (öfter, wenn sie kontrolliert wird), hält am Boden Gewicht und wartet mit Pass, Sweep und Submission auf Vorteil.

## Etappe 14: Figuren

- **Gesichter:** Wer zuschlägt oder ringt, kneift die Augen zusammen, zieht die Brauen herab und beißt auf den Mundschutz. Nach einem Treffer verzieht sich das Gesicht vor Schmerz, benommene Kämpfer schauen mit hängenden Lidern, müde atmen mit offenem Mund. Beim K.o. sind die Augen zu und der Mund steht offen. Jeder Kämpfer trägt einen Mundschutz in seiner Akzentfarbe.
- **Muskeln und Haut:** Beim Schlag oder Tritt spannt sich die schlagende Gliedmaße an, beim Blocken beide Arme. Ein Körpertreffer drückt den Bauch kurz ein, ein Lowkick den Oberschenkel. Kopftreffer röten kurz das Gesicht, Lowkicks den Oberschenkel (mit dem Beinschaden bleibt die Rötung), viel Blocken die Unterarme.
- **Kleidung:** Kurze Hosen weiten sich am tretenden Bein und wehen gegen die Bewegung, der T-Shirt-Saum flattert. Die Gürtelenden der Karateka hängen nach unten, auch im Liegen, und schwingen beim Laufen nach hinten. Im Kampf tragen Boxer, Kickboxer und Muay-Thai-Kämpfer Bandagen an Handgelenk und Knöcheln, die mit dem Schweiß dunkler werden.
- **Nur Bild:** Am Kampf selbst ändert sich nichts. Figuren außerhalb des Kampfs (Gym, Stadt, Spind) sehen aus wie bisher.

## Etappe 15: Licht und Inszenierung

- **Schatten von den Lampen:** Jede der zwei Lampen wirft einen eigenen, weichen Schatten der Kämpfer auf die Matte, von der Lampe weg; wer springt oder tritt, wirft einen längeren. Fern einer Lampe wird ihr Schatten blasser.
- **Dunst und Staub:** In den Lichtkegeln treiben flache Dunstschwaden und Staubkörner, die zur Mitte des Kegels heller funkeln.
- **Blitzlichter:** Bei harten Treffern blitzen Handys im Publikum, beim Niederschlag mehrere, beim K.o. ein ganzes Gewitter, das die Halle kurz aufhellt. Eine halb leere Halle blitzt seltener, im Sparring und vor dem Gym gar nicht.
- **Bewegungsunschärfe:** Schnelle Schläge und Tritte ziehen eine kurze, durchscheinende Wischspur hinter Faust oder Fuß.
- **Trefferstopp:** Ein harter Treffer oder Konter hält das Bild für einen Wimpernschlag an (4 bzw. 6 Bildschirm-Ticks), ein Niederschlag etwas länger. Getippte Tasten gehen dabei nicht verloren.
- **K.o.-Wiederholung:** Nach einem K.o. in der Arena läuft die letzte Sekunde noch einmal halb so schnell, nah am Kopf des Getroffenen, tiefer und leicht gekippt, mit schwarzen Balken und „WIEDERHOLUNG“. Enter, Leertaste oder Esc überspringen sie. Nach Entscheidung, Aufgabe, Abbruch und im Sparring gibt es keine Wiederholung.
- **Nur Bild:** Am Kampf selbst ändert sich nichts.

## Etappe 16: Raumtiefe

- **Tiefe im Ring:** Die Kämpfer stehen nicht mehr auf einer Linie, sondern auch weiter vorn oder hinten im Ring. Hinten stehen sie höher und etwas kleiner, vorn tiefer und größer; wer hinten steht, wird zuerst gezeichnet, der Ringrichter steht ganz hinten. Die Kamera geht mit dem vorderen Kämpfer mit.
- **Seitschritt:** Leertaste halten und W tippen tritt nach hinten in den Ring, Leertaste + S nach vorn. Er kostet etwas Ausdauer und dauert gut eine Fünftelsekunde; wer dabei getroffen wird, wird gekontert. An der Ringkante geht es nicht weiter.
- **Linie und Eindrehen:** Jeder Kämpfer dreht sich zum Gegner ein, mit guter Beinarbeit schneller. Gerade Schläge (Jab, Gerade, Uppercut, Front-Kick) gehen vorbei, sobald der Gegner neben der Linie steht („VORBEI“, nach einem Seitschritt „SEITSCHRITT“); Haken, Overhand, Roundhouse, Low-Kick und Ellbogen kommen im Bogen und erwischen ihn noch.
- **Flanke:** Wer aus einem Winkel schlägt, in den der Gegner noch nicht eingedreht ist, kommt an der Deckung vorbei („FLANKE!“).
- **Gehen:** Wer auf den Gegner zugeht, kommt auch in der Tiefe auf ihn zu. Im Clinch und am Boden stehen beide auf derselben Tiefe, jede Runde beginnt in der Mitte.
- **Die KI:** Gegner mit guter Beinarbeit treten geraden Schlägen seitlich aus, schlagen danach aus dem Winkel, umkreisen einen ab und zu und antworten auf deinen Seitschritt mit Haken.
- **Tastenleiste:** zeigt im Stand zusätzlich „LEER + W/S Seitschritt“.

## Etappe 17: Gewicht machen

- **Dein Gewicht:** Zuhause steht unter den Werten, was du wiegst, wie viel Wasser du gerade ausgeschwitzt hast und – wenn du einen Kampf zugesagt hast – das Limit. Wie schwer du von Natur aus bist, hängt an den Muskeln (75 kg plus ein Zehntel deiner Muskeln).
- **Limit:** Jedes Angebot hat ein Gewichtslimit zwischen deinem und dem des Gegners, sichtbar in der Morgenmeldung und in der Rangliste („Limit 73,5 kg · du 75,0 (noch −1,5)“). Jeder der zwölf Gegner hat sein eigenes Gewicht.
- **Abnehmen:** Zuhause „Essen: knapp“ nimmt pro Nacht gut ein Drittel Kilo ab, morgens hast du dann höchstens 85 Energie. Training schwitzt etwas Wasser aus, die Sauna im Eisenwerk 1,5 kg für 15 Energie. Über Nacht kommt das Wasser zum großen Teil zurück.
- **Wiegen:** Freitagabend im Hinterzimmer des Underground, erst du, dann der Gegner, auf einer alten Waage unter einer nackten Glühbirne. Bis ein halbes Kilo drüber geht durch. Bis zwei Kilo drüber kämpfst du müde (−15 Ausdauer, −3 Respekt); mehr als zwei Kilo, und der Gegner sagt ab (−5 Respekt, −2 Bekanntheit) – nur der Rivale steigt trotzdem in den Ring. Wer nicht hingeht, wird spät abends noch auf die Waage gestellt.
- **Der Gegner:** kocht auch ab. Wer viel abkochen muss, verpasst das Limit manchmal (dann ist er müde und du bekommst 2 Respekt) oder kommt ausgezehrt in den Ring.
- **Im Kampf:** Wer mit viel ausgeschwitztem Wasser in den Ring geht, ist ausgezehrt: Ausdauer geht schneller weg und kommt langsamer wieder, Treffer schütteln einen mehr durch. Wer schwerer ist, schlägt bis zu 6 % härter.

## Etappe 18: Verletzungen

- **Was hängen bleibt:** Nach jedem Karrierekampf zählt, was dein Kämpfer abbekommen hat: ein Cut über dem Auge, viel Körperschaden (Rippen), viele Lowkicks (Bein), ein K.o. oder zwei Niederschläge (Gehirnerschütterung), abgeklopft bei Armbar oder Kimura (Ellbogen und Schulter). Auch nach einem Sieg. Würger verletzen nicht.
- **Heilen:** Jede Verletzung heilt über die Tage, je schwerer, desto länger (Cut und Bein bis 14 Tage, Rippen und Arm bis 21, Kopf bis 28). Sparring und Trainingskämpfe verzögern die Heilung um einen Tag. Die Morgenmeldung zeigt „Verletzt: Rippen (noch 5 Tage)“ und meldet, wenn etwas verheilt ist.
- **Der Doc:** Nach einem Kampf mit Verletzung geht es ins Hinterzimmer. Der Doc, Kittel voller Flecken, Zigarette, schaut dich an und sagt, wie lange du Pause machen solltest. Verbieten tut er nichts: „Kämpfen kannst du trotzdem – es ist dein Körper.“ Solange du verletzt bist, sitzt er auch in der Rangliste („Doc im Hinterzimmer“), und über den Angeboten steht „Doc: noch X Tage Pause“.
- **Verletzt kämpfen:** Wer zu früh wieder kämpft, geht mit dem Rest in den Ring: der Cut ist schon offen, Rippen und Bein sind vorgeschädigt, nach einer Gehirnerschütterung bist du schneller benommen, mit kaputtem Arm schlägst du schwächer. Wird es wieder getroffen, wird es schlimmer.
- **Die Spritze:** Vor einem gebuchten Kampf gibt dir der Doc auf Wunsch eine Spritze. Rippen, Bein und Arm spürst du dann im Kampf kaum, danach ist die Verletzung schlimmer als vorher. Cut und Kopf hilft keine Spritze.

## Etappe 19: Erschöpfung im Körper

- **Schwere Arme:** Jeder Schlag mit der Hand oder dem Ellbogen kostet Kraft in den Armen, ein Luftloch noch mehr, auch geblockte Treffer und langes Blocken zehren. Schnelle Kämpfer haben ausdauernde Arme, langsame ermüden früher. Die Arme erholen sich, wenn du nicht schlägst, in der Rundenpause zum großen Teil.
- **Was schwere Arme tun:** Ab etwa einem Drittel werden Schläge langsamer und schwächer. Die Fäuste sinken, auch wenn die Ausdauer noch voll ist, und ein geblockter Kopftreffer kommt dann zum Teil durch. Bei wenig Ausdauer passiert dasselbe.
- **Luft weg:** Ein sauberer Körpertreffer nimmt Ausdauer und für einen Moment die Luft: Die Ausdauer erholt sich nicht, alles wird etwas langsamer, der Atem geht schnell, der Mund steht offen. Bei harten Treffern steht „LUFT WEG!“ über dem Getroffenen.
- **Die Ecke:** In der Pause sagt dir die Ecke „Deine Arme sind schwer – weniger schlagen, mehr bewegen.“ oder „Seine Hände kommen runter – jetzt zum Kopf!“.
- **Der Gegner auch:** Die KI teilt sich die Kraft ein. Mit schweren Armen schlägt sie seltener und hält mehr Abstand. Bekommst du keine Luft, kommt sie heran und geht zum Körper.

## Etappe 20: Der Zettel deines Trainers

- **Er zählt mit:** Dein Trainer führt an der Ecke eine Strichliste für jede Runde: geworfene Schläge und wie viele davon sauber durchkamen, Treffer an Kopf, Körper und Bein, Takedown-Versuche und gelungene Takedowns. Für dich und für den Gegner.
- **In der Pause:** Der Zettel der eben beendeten Runde schiebt sich unten rechts ins Bild, mit Fünferbündeln wie auf einem echten Zettel. Bei mehr als 20 Strichen schreibt er die Zahl hin und kreist sie ein.
- **Nach dem Kampf:** Auf dem Ergebnis liegt der Zettel über den ganzen Kampf, unten eine Bemerkung von ihm, etwa „Zu viel ins Leere.“, „Die Lowkicks! Bein hoch, checken.“ oder „Mehr getroffen als er. Gut.“. In der Karriere liegt er auf dem Ergebnis des Kampfabends.
- Keine Einblendungen wie im Fernsehen: Es ist ein Zettel, mit Bleistift geschrieben.

## Etappe 21: Halle und Zurufe

- **Zurufe:** Aus dem Publikum kommen kurze Rufe, die über den Köpfen stehen und verblassen: „BLUT!“ nach einem Cut, „AM BODEN!“ nach einem Takedown, „ZUM KÖRPER!“, wenn einem die Luft wegbleibt, „OHHH!“ beim Niederschlag, und zwischendurch „BEWEG DICH!“ oder „MACH IHN FERTIG!“.
- **Pfiffe:** Wirft 5 Sekunden lang keiner einen Schlag, pfeift die Halle und ruft „LANGWEILIG!“ oder „ICH WILL MEIN GELD ZURÜCK!“, alle 4 Sekunden wieder, bis endlich etwas passiert.
- **Brüllen:** Geht es hin und her und treffen beide mehrmals kurz hintereinander, brüllt die ganze Halle, die vordere Reihe springt auf.
- **Der Promoter:** Vor einem Kampfabend und vor Trainingskämpfen im Underground ruft der Promoter die Namen: „LEUTE! HEUTE NACHT HIER UNTEN:“, „IN DIESER ECKE … KIM!“, „UND DA DRÜBEN … „KRALLE“ KARL KRUG!“. Nach jedem Namen tobt die Halle. Enter überspringt ihn.
- Keine Kommentatoren, kein Fernsehen: Es ist ein Keller voller Leute, die Geld gesetzt haben. Ist die Halle halb leer, wird weniger gerufen.

## Etappe 22: Steuerung für Handy und Controller

- **Mit den Fingern:** Sobald du den Bildschirm berührst, erscheinen Bedienelemente. Im Kampf, in der Übung und im Fitness-Spiel: links ein Steuerkreuz (auch schräg, mit dem Daumen gleiten), rechts LEICHT, SCHWER, KICK, GREIFEN und BLOCK, oben rechts Pause. In Menüs und in der Stadt: Steuerkreuz, OK und ZURÜCK, in der Stadt zusätzlich PLAN, überall TON. Tippst du daneben, ist es ein Klick ins Bild.
- **Namen tippen:** Bei der Namenseingabe öffnet der Knopf TASTATUR die Bildschirmtastatur des Handys.
- **Hochkant:** Das Spiel bittet dich, das Handy quer zu halten.
- **Mit dem Controller:** Ein Gamepad (Xbox, PlayStation oder ähnlich) geht ohne Einrichten; beim ersten Knopfdruck erscheint „Controller verbunden“. Belegung siehe unten.
- Tastatur und Maus funktionieren wie bisher. Touch und Controller drücken im Hintergrund dieselben Tasten, deshalb gilt überall dasselbe.

## Etappe 23: Der erste Abend

- **Für Neue:** Legst du einen Kämpfer an, beginnt zuerst ein Abend in deinem Gym. Dein Trainer steht selbst auf der Matte und zeigt dir die Grundlagen, Schritt für Schritt: rangehen und rausgehen, blocken, Jab, schwerer Schlag, (wenn du sie schon kannst) die L-Technik, Takedown abwehren, Clinch, Clinch lösen, selbst zu Boden bringen und aufstehen.
- **So sieht's aus:** Oben steht die Aufgabe groß mit den Tasten (auch mit dem Namen des Touch-Knopfs), Punkte zeigen, wie viel noch fehlt. Der Trainer sagt in der Sprechblase, worauf es ankommt, und wiederholt es, wenn es länger nicht klappt. Scheitern kann man nicht, es wird einfach noch mal gemacht.
- **Überspringen:** Esc überspringt jederzeit. Im Titelbild gibt es außerdem **ERSTER ABEND**, um es jederzeit (als Kickboxer in der Fight Factory) zu wiederholen.
- Keine Erfahrungspunkte, nichts wird gespeichert: Der Abend macht das Spiel nicht leichter.

## Etappe 24: Körperphysik

- **Fallen wie ein Körper:** Wer niedergeschlagen oder k.o. geschlagen wird, fällt als Gliederpuppe mit Schwerkraft und Boden. Wie er fällt, hängt vom letzten Treffer ab: Nach einer Geraden fliegt der Kopf nach hinten und er kippt rückwärts, nach einem Haken dreht er weg und die Arme schlagen mit, nach einem Körpertreffer klappt er nach vorn zusammen, nach einem Lowkick werden ihm die Beine weggezogen. Kopf und Arme schlagen schlaff auf. Beim Niederschlag steht er danach auf wie bisher, beim K.o. bleibt er liegen.
- **Treffer sitzen:** Im Treffermoment landet die Faust genau am Kopf, an den Rippen oder am Oberschenkel des Gegners, Kicks genauso mit Fuß und Schienbein. Ist er knapp außer Reichweite, streckt sich der Arm ganz zu ihm hin. Ellbogen und Knie bleiben, wie sie sind.
- **Clinch:** Wer innen ist, hat die Hände hinter dem Kopf des Gegners verschränkt, wer außen ist, hält Schulter und Oberarm.
- **Gewicht:** Schwere Schläge schieben das Becken weiter nach vorn als leichte. Harte Treffer schieben den Getroffenen sichtbar zurück (geblockte weniger), dann federt er in seine Position zurück.
- **Nachschwingen:** Pferdeschwanz und Gürtelenden hängen an Pendeln. Laufen, Schläge und Treffer bringen sie zum Schwingen, danach beruhigen sie sich.
- **Ruhiger:** Außer bei Schlägen und Treffern dreht sich kein Glied mehr ruckartig (höchstens 30° je Bild). Das glättet auch das frühere Zucken der Unterarme am Boden.
- Nur fürs Auge: Treffer, Reichweiten und Ergebnisse rechnet das Spiel wie bisher.

## Etappe 25: Grafik

- **Licht von oben:** Glieder, Oberkörper und Kopf haben oben eine helle Lichtkante und darunter einen Kernschatten. Ganz unten hellt das Licht von der Matte wieder etwas auf. Unter dem Kinn liegt ein weicher Schatten am Hals.
- **Haut:** Der Schweiß sammelt sich über die Runden. Ab Runde 2 bleibt die Haut nass, auch wenn die Luft wieder da ist. Wer arbeitet und müde ist, bekommt eine gerötete Haut.
- **Muskeln:** Je kräftiger ein Kämpfer ist, desto deutlicher sieht man Muskeltrennungen an Unterarm, Oberschenkel und Wade. Spannt ein kräftiger Kämpfer den Arm an, tritt eine Ader am Unterarm hervor.
- **Treffer:**
  - Ein harter Kopftreffer staucht das Gesicht kurz in Schlagrichtung, danach schwingt es nach.
  - Ab mittlerer Stärke spritzt zu den Tropfen ein feiner Schweißnebel weg.
  - Wer einen blutenden Gegner am Kopf trifft, hat danach Blut an der Faust oder am Fuß. Es verblasst nur langsam.
- Gym, Stadt und Spind sehen aus wie bisher. Die neuen Details gibt es nur im Kampf.
- **Nachgebessert:**
  - In der Pause bleibt eine stürzende Figur stehen.
  - Funken und Tropfen entstehen dort, wo der zurückgeschobene Körper gerade steht.
  - Der Blutfleck an Faust und Fuß ist kleiner.
  - Den Schweißnebel gibt es auch in der K.o.-Wiederholung.

## Etappe 26: Schauplätze

Gekämpft wird nicht mehr nur im Ring im Keller. Fünf neue Orte haben je eine eigene Regel und ein eigenes Bild:

| Ort | Regel |
|---|---|
| **Käfig** | Gitter statt Seilen: Man kann nicht herausdrehen (W wechselt nur die Auslage). Am Gitter sind Takedowns leichter und Knie härter. |
| **Parkhaus** | Auf Beton tun Würfe und Takedowns mehr weh. Wer gegen ein Auto gedrückt wird, verliert Luft, und die Alarmanlage heult. |
| **Dach im Regen** | Auf dem nassen Boden rutschen Tritte manchmal weg („AUSGERUTSCHT!“). Gute Beinarbeit hilft. Die Haut ist nass. |
| **Lagerhalle** | Kein Ring, die Leute stehen im Kreis. Wer an den Rand kommt, wird zurück in die Mitte geschubst („ZURÜCK REIN!“). Die Fläche ist enger. |
| **Schiffsbauch** | Eng und niedrig. Der Boden schwankt beide Kämpfer langsam hin und her. |

- **Wählen:** Im Schnellkampf wechselt ↑/↓ (W/S) auf der Stilauswahl den Ort. In der Karriere schalten sich die Orte mit der Bekanntheit frei (Lagerhalle ab 10, Parkhaus 25, Dach 40, Schiff 55, Käfig 70). Gegen den Rivalen und die ersten drei kämpfst du im höchsten freien Ort. Das Plakat nennt den Ort.
- **Bild:** Jeder Ort hat eine eigene Rückwand, einen eigenen Boden und einen eigenen Rand: Maschendraht, Autos mit Scheinwerfern, Stadt bei Nacht mit Regen, stehende Menge, Bordwand mit schwingender Lampe. Die Zuschauer bleiben überall.
- **Ton:** Ausrutschen, Schubsen und die Alarmanlage haben eigene Geräusche.
- Der Ring sieht aus und spielt sich wie bisher.

## Etappe 27: Neue Stile

Vier neue Kampfstile kommen dazu. Es gibt jetzt elf:

| Stil | Was ihn ausmacht |
|---|---|
| **Capoeira** | Ginga: tief, beweglich, schwer zu treffen. Meia-Lua de Compasso ist ein Drehtritt mit großer Reichweite und dem stärksten Wirkungstreffer im Stand. Die Rasteira fegt die Beine weg. |
| **Taekwondo** | Fast nur Beine: schnelle Halbkreistritte, ein Drehtritt (Dwi-Huryeo-Chagi) und der Axttritt (Naeryeo-Chagi), bei dem die Ferse von oben fällt. Im Clinch und am Boden schwach. |
| **Sambo** | Würfe aus dem Clinch, die direkt in der Mount landen, dazu Armhebel und Kimura. |
| **Kung Fu** | Der schnellste Schlag im Spiel (Kettenschlag), Handflächenstoß, Seittritt und Feger. |

- **Drehtritte:** Wer beim Eindrehen getroffen wird, zeigt kurz den Rücken und nimmt mehr Schaden (×1,2). Im Bild dreht sich der Kämpfer beim Ausholen einmal ganz herum.
- **Wo:** Im Schnellkampf und im Underground (Trainingskampf). Die Stilauswahl zeigt sieben Karten und blättert mit ← →; Pfeile am Rand zeigen, dass es weitergeht. Standard bleibt Boxen gegen Boxen.
- **Nicht in der Karriere:** Es gibt keine neuen Gyms. Dein eigener Grundstil bleibt einer der sieben, die Gegner der Karriere bleiben gleich. Alte Spielstände laden wie bisher.
- **Ausgewogen:** Über viele Computerkämpfe gewinnen die neuen Stile 31–60 % gegen alle anderen. Die alten liegen bei 27–72 %.

## Etappe 28: Spielmodi

Im Titelbild gibt es jetzt **SPIELMODI** (letzter Eintrag) mit vier kurzen Modi ohne Karriere:

- **Turnier:** Du wählst Stil und Ort, dann geht es gegen sieben Gegner mit Straßennamen und zufälligen Stilen in einem Baum mit acht Plätzen. Viertelfinale, Halbfinale, Finale. Die Gegner werden von Runde zu Runde stärker und reagieren schneller. Die anderen Paarungen kämpft der Computer mit der echten Simulation aus. Bei Unentschieden gibt es den Kampf nochmal. Wer in der Pause abbricht, hat aufgegeben.
- **Überleben:** Ein Gegner nach dem anderen, je eine Runde. Dein Leben trägt sich in den nächsten Kampf, nach jedem Sieg kommen 25 zurück. Jeder Gegner ist etwas stärker als der letzte. Der Bestwert (Siege in Folge) wird im Browser gemerkt.
- **Herausforderungen:** Sechs Aufgaben mit festem Stil, Gegner und Ort, zum Beispiel „Nur mit den Beinen“ (Taekwondo gegen Boxen, im Stand nur Tritte landen), „Abklopfen lassen“ (BJJ im Käfig per Aufgabe gewinnen) oder „Bleib stehen“ (Kickboxen gegen Sambo, ohne zu Boden gebracht zu werden). Geschaffte bekommen einen Haken. Nach jedem Versuch steht da, warum es nicht gereicht hat.
- **Zwei Spieler:** Zu zweit an einer Tastatur, ohne Computergegner.

| | Spieler 1 | Spieler 2 |
|---|---|---|
| Bewegen | W A S D | Pfeiltasten |
| Leicht / Schwer / Kick | F / G / H | J / K / L oder Ziffernblock 1 / 2 / 3 |
| Greifen | E | I oder Ziffernblock 5 |
| Blocken | Leertaste | rechte Umschalttaste oder Ziffernblock 0 |

Die Belegung steht im Kampf unten im Bild. Esc hält an. Controller und Touch steuern im Zweispieler-Modus noch nicht.

## Etappe 29: Gewichtsklassen und Kämpferinnen

- **Drei Gewichtsklassen:** LEICHT (65 kg), MITTEL (75 kg) und SCHWER (88 kg). In der Stilauswahl wechselt **Q / E** die Klasse und **F** schaltet zwischen Kämpfer und Kämpferin um, jeweils für die Seite, die gerade wählt (bei zwei Spielern für jeden Spieler einzeln).
- **Im Kampf:** Der Schwerere schlägt härter (0,8 % je kg, höchstens 15 %). Dafür ist er langsamer und bekommt seine Luft langsamer zurück. Ein Leichter ist flinker und hat länger Luft. MITTEL gegen MITTEL rechnet genau wie bisher. Die Karriere behält ihr eigenes Gewicht mit dem Wiegen.
- **Im Bild:** Leichte Kämpfer sind schmaler, schwere breiter und haben etwas Bauch. Kämpferinnen haben schmalere Schultern, Taille und Arme, eine breitere Hüfte und einen Pferdeschwanz, der beim Bewegen mitschwingt.
- **Spielmodi:** Im Turnier und im Überleben kämpfen die Gegner in deiner Klasse, etwa die Hälfte sind Kämpferinnen. Die Herausforderungen bleiben in MITTEL. Revanche und „neue Auswahl“ behalten Klasse und Körper.
- **Eigener Kämpfer:** Beim Anlegen gibt es nach dem Grundstil den Schritt **Körper** (Kämpfer oder Kämpferin, nur das Aussehen). Alte Spielstände laden als Kämpfer. In der Karriere sind Isabela Moraes, Leyla Demir, Amara Okafor und Nino Kapanadze jetzt auch im Bild Kämpferinnen.

## Steuerung

Gelenkt wird mit **W A S D**. Die Pfeiltasten gehen weiterhin, auch beide gemischt. In Menüs wählen W/S und A/D wie ↑/↓ und ←/→.

| Lage | Tasten |
|---|---|
| Stand | A/D bewegen · J leicht · K schwer · L Kick · S ducken · Leertaste blocken |
| Taktik | W Auslage wechseln, in den Seilen herausdrehen · S + J Finte · Leertaste + W/S Seitschritt |
| Greifen | I Clinch · zum Gegner laufen (D bzw. A) + I Takedown · Sprawl: Leertaste, wenn er schießt |
| Clinch | I Takedown/Wurf · S+I Guard ziehen (BJJ) · J/K/L kurze Schläge, Knie · zum Gegner tippen (D bzw. A): Innenposition · W halten: lösen |
| Boden | I Pass/Sweep/Befreien · A/D halten: Druck (oben) bzw. Hüfte raus (unten) · L Submission · J/K Schläge · W aufstehen · Leertaste in der gelben Zone: abwehren |
| Submission | im Takt des Rings drücken (Hämmern zählt kaum) |
| Stadt | W A S D laufen (auch schräg) · Enter/Leertaste/J hinein · Tab Stadtplan · Esc Titelbild |
| Fitnessstudio | Hantel: J auf „HOCH!“ · Laufband: A und D abwechselnd im Takt |
| Allgemein | Esc Pause · M Ton laut/leise/aus · Enter Promoter überspringen |
| Touch | Steuerkreuz links · LEICHT/SCHWER/KICK/GREIFEN/BLOCK rechts · II Pause · in Menüs OK, ZURÜCK, PLAN, TON · TASTATUR bei der Namenseingabe |
| Controller | Kampf: Steuerkreuz/linker Stick bewegen · X/□ leicht · Y/△ schwer · B/○ Kick · A/✕ greifen · Schultertasten blocken · Start Pause · Menü: A/✕ OK · B/○ zurück · Y/△ Stadtplan |

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:5173  (?gallery zeigt alle Posen)
npm test           # Vitest: Simulation, KI, Balance, Animation
npm run typecheck
npm run build      # dist/index.html als eine einzige Datei
node tests/e2e/smoke.mjs http://localhost:5173/    # Browser-Test Schnellkampf (Playwright)
node tests/e2e/career.mjs http://localhost:5173/   # Browser-Test Karriere: anlegen, durch die Stadt laufen, Gym, Übung, speichern, neu laden
node tests/e2e/week.mjs http://localhost:5173/     # Browser-Test Woche: Angebot, fünf Nächte, Kampfabend, neu laden
node tests/e2e/controls.mjs http://localhost:5173/ # Browser-Test Touch und Controller: mit Fingern und Gamepad bis in den Kampf
node tests/e2e/lesson.mjs http://localhost:5173/   # Browser-Test erster Abend: aus dem Titelbild die ersten Schritte, Esc zurück
node tests/e2e/modes.mjs http://localhost:5173/    # Browser-Test Spielmodi: Turnierbaum, Herausforderungen, zwei Spieler bewegen sich getrennt
```

`?gym=boxing` (oder ein anderer Stil) zeigt die Kulisse eines Gyms, `&t=30` hält sie bei einem festen Zeitpunkt an. `?scene=arena` (oder `home`, `morning`, `fitness`) zeigt die übrigen Kulissen.

Aufbau: `src/sim` deterministische Simulation (60 Ticks/s, Stile als Daten in `src/sim/styles`), `src/ai` Computergegner, `src/render` Skelett-Figuren (Bewegung in `src/render/motion`), Arena mit Ring und Kamera, Treffer-Effekte, HUD mit Porträts, Gym-Kulissen (`src/render/gyms`) und die Stadt (`townScene`, `townFigure`) auf Canvas, `src/town` die Stadt als Daten (Gebäude, Hindernisse, Treffpunkte), Laufen mit Kollision und wer wo steht, `src/drills` Übungen auf der echten Simulation, `src/progress` Profil, Techniken, Ränge und Training, `src/gyms` Gyms und Trainer, `src/audio` Ton (Geräusche aus Kampf-Ereignissen, Musik als Schrittmuster, Web-Audio-Klangerzeugung), `src/fitness` Fitnessstudio (Taktspiele, Ertrag, Muskeln), `src/career` Karriere (Woche, Energie, Angebote, Gewicht und Wiegen, Verletzungen und der Doc, Kampfabend, die zwölf Gegner), `src/modes` Spielmodi (Turnier, Überleben, Herausforderungen), `src/save` Speichern (Datenbank oder Browser), `src/ui` Bildschirme. Design: `docs/superpowers/specs/2026-12-10-kampf-kern-design.md` (Etappe 1), `docs/superpowers/specs/2026-12-10-gyms-training-design.md` (Etappe 2), `docs/superpowers/specs/2026-12-11-karriere-design.md` (Etappe 3) `docs/superpowers/specs/2026-12-12-stadt-design.md` (Etappe 5) `docs/superpowers/specs/2026-12-12-steuerung-design.md` (Etappe 6) `docs/superpowers/specs/2026-12-12-fitness-design.md` (Etappe 7) `docs/superpowers/specs/2026-12-12-grafik-design.md` (Etappe 8), `docs/superpowers/specs/2026-12-12-bewegung-design.md` (Etappe 9) `docs/superpowers/specs/2026-12-12-kampfbild-design.md` (Etappe 10) `docs/superpowers/specs/2026-12-13-kampftiefe-design.md` (Etappe 11) `docs/superpowers/specs/2026-12-13-ringregeln-design.md` (Etappe 12), `docs/superpowers/specs/2026-12-13-clinch-boden-design.md` (Etappe 13) `docs/superpowers/specs/2026-12-13-figuren-design.md` (Etappe 14) `docs/superpowers/specs/2026-12-13-licht-inszenierung-design.md` (Etappe 15) `docs/superpowers/specs/2026-12-14-raumtiefe-design.md` (Etappe 16), `docs/superpowers/specs/2026-12-14-gewicht-design.md` (Etappe 17), `docs/superpowers/specs/2026-12-14-verletzungen-design.md` (Etappe 18), `docs/superpowers/specs/2026-12-14-erschoepfung-design.md` (Etappe 19), `docs/superpowers/specs/2026-12-14-trainerzettel-design.md` (Etappe 20), `docs/superpowers/specs/2026-12-14-halle-design.md` (Etappe 21), `docs/superpowers/specs/2026-12-14-touch-controller-design.md` (Etappe 22), `docs/superpowers/specs/2026-12-14-erster-abend-design.md` (Etappe 23) `docs/superpowers/specs/2026-12-14-koerperphysik-design.md` (Etappe 24) `docs/superpowers/specs/2026-12-14-grafik-realismus-design.md` (Etappe 25) `docs/superpowers/specs/2026-12-16-schauplaetze-design.md` (Etappe 26), `docs/superpowers/specs/2026-12-16-neue-stile-design.md` (Etappe 27) `docs/superpowers/specs/2026-12-16-spielmodi-design.md` (Etappe 28) und `docs/superpowers/specs/2026-12-16-gewichtsklassen-design.md` (Etappe 29).
