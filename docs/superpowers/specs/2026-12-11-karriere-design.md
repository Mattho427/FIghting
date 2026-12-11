# Design: Etappe 3 „Karriere“

## Absicht

Etappe 1 hat den Kampf gebaut, Etappe 2 Gyms, Training und den eigenen Kämpfer.
Bisher zählen Kämpfe aber nicht: Im Underground gibt es keinen Fortschritt.
Etappe 3 macht daraus eine **Karriere**: Du kämpfst gegen Gegner mit echter
Persönlichkeit und steigst auf, in der **Rangliste**, in der **Bekanntheit** und
im **Respekt** der anderen Kämpfer. Training ist der Weg, stark genug für die
nächsten Gegner zu werden; die Karriere gibt dem Training ein Ziel.

Der Nutzer wünscht sich ausdrücklich: **Es soll nicht einfach sein.**

## Ziele (Etappe 3)

- Eine Underground-**Rangliste** mit erfundenen Kämpfern; du startest unten, oben steht ein Champion.
- **Kampfabende mit Veranstalter:** Jeden Samstag ist Kampfabend, unter der Woche bietet der Veranstalter dir einen Kampf an.
- **Tage und Schlaf:** Die Zeit läuft in Tagen; ein Tag endet, wenn du schlafen gehst. Training kostet Energie.
- **Bekanntheit** und **Respekt** als zwei getrennte Werte mit eigener Wirkung.
- **Gegner mit echter Persönlichkeit:** Name, Spitzname, Look, Stil-Mix, Kampfverhalten, Sprüche. Dazu ein **Rivale**.
- **Niederlagen haben Folgen:** Du fällst zurück, eine Revanche gibt es erst später.

## Nicht in Etappe 3

- Geld (Preisgeld, Miete, Gym-Beiträge). Kann später kommen.
- Was passiert, wenn man Champion ist (Titelverteidigung, Ende der Karriere): später.
- Mehrspieler, weitere Stile, Verletzungen über die Erholungstage hinaus.

## Anti-Ziele

- **Zu leicht:** Ein frischer Kämpfer darf nicht in ein paar Abenden Champion werden. Die oberen Plätze sind ohne
  wochenlanges Training nicht zu schaffen.
- **Grind ohne Entscheidungen:** Wer einfach immer dasselbe trainiert und jeden Kampf annimmt, soll schlechter fahren
  als jemand, der plant (welches Gym, wann kämpfen, wann aussetzen).
- **Austauschbare Gegner:** Zwei Gegner dürfen sich nie nur in Zahlen unterscheiden.
- Weiterhin: keine Handschuhe, enge Kleidung, barfuß, Underground-Stil.

## Wege, die wir betrachtet haben

| Weg | Idee | Abwägung |
|---|---|---|
| A) Herausforderungs-Leiter | Du forderst Gegner über dir selbst heraus | einfach, du entscheidest alles; weniger lebendig |
| **B) Kampfabende mit Veranstalter** (gewählt) | Kalender, wöchentlicher Kampfabend, der Veranstalter bietet Kämpfe an | lebendiger, echte Wochenplanung; mehr zu bauen |
| C) Feste Geschichte | Kämpfe in fester Reihenfolge mit Szenen | keine eigene Wahl; passt nicht zu Respekt |

Der Nutzer hat **B** gewählt. Für die Zeit hat er die flexible Variante gewählt: Kampfabende darf man auslassen, dafür
sinkt die Bekanntheit, und ein Tag endet mit dem Schlafen.

## Entschieden mit dem Nutzer

- **Rangliste** mit Gegnern, du startest unten, Champion oben.
- **Bekanntheit:** Was die Zuschauer von dir halten. Sie steigt mit Siegen, vor allem spektakulären (KO, Submission,
  Sieg als Außenseiter). Sie bringt **größere Kämpfe**: höher platzierte Gegner, Hauptkampf des Abends, volle Halle.
- **Respekt:** Was die anderen Kämpfer von dir halten. Du bekommst ihn, wenn du dich mit Stärkeren anlegst und gut
  aussiehst, auch bei einer knappen Niederlage. **Ohne Respekt lassen sich die Top-Leute nicht mit dir ansetzen.**
- **Niederlage:** Du fällst in der Rangliste zurück. Gegen denselben Gegner gibt es erst wieder einen Kampf, wenn du
  vorher stärker geworden bist (trainiert hast).
- **Richtige Persönlichkeit** für jeden Gegner, dazu ein Rivale.
- **Nicht einfach.**
- **Tage:** Ein Tag endet, wenn man schläft. Energie pro Tag, Samstag Kampfabend, Angebote unter der Woche, Auslassen
  erlaubt, aber zu lange ohne Kampf kostet Bekanntheit; nach harten Kämpfen braucht man Erholung.
- **Kein Geld** in dieser Etappe.

## Der Ablauf

### Ein Tag
- Morgens im **Zuhause** (neue Tür im Viertel, eine kleine Wohnung): kurze **Morgenmeldung** mit Wochentag, Energie
  und Neuigkeiten (Angebot des Veranstalters, Ergebnisse vom letzten Kampfabend, Sprüche des Rivalen).
- Tagsüber: trainieren in den Gyms (Übungen, Sparring, Schnelltraining), Spind, Rangliste ansehen.
- Abends: im Zuhause **schlafen** → nächster Tag. Der Spind zieht in die Wohnung (die Spind-Tür wird zum Zuhause).

### Energie *(meine Zahlen, Builder kann feinjustieren)*
- 100 Energie pro Tag. Übung −30, Sparring −40, Schnelltraining −15.
- Unter 30 Energie bringt Training nur noch die Hälfte (müde trainiert man schlecht), bei 0 Energie nur noch 25 %.
  Gesperrt wird nichts.
- Energie wirkt auch im Kampf: Du startest den Kampfabend mit Ausdauer = max(60, Energie). Wer samstags vorher
  hart trainiert, geht müde in den Kampf.
- Schlafen füllt auf 100, abzüglich **Erholung** nach Kämpfen: am Tag nach einem harten Kampf (Entscheidung) nur
  70, nach einer Niederlage durch KO/TKO zwei Tage lang nur 50.
- Das bisherige „Schnelltraining nur einmal zwischen zwei echten Einheiten“ bleibt.

### Die Woche
- Sieben Tage, Montag bis Sonntag. **Samstag ist Kampfabend.**
- **Montag morgens** kommt das **Angebot** des Veranstalters: ein Gegner, sein Platz, wer Favorit ist, ob es ein
  Vorkampf oder der Hauptkampf ist. Du sagst bis Freitag zu oder ab. Ab mittlerer Bekanntheit kommen **zwei Angebote**
  zur Wahl.
- Sagst du zu, gehst du am Samstag durch die Underground-Tür zum Kampfabend. Gehst du nicht hin (schläfst durch),
  zählt das wie eine kampflose Absage.
- **Absagen** ist erlaubt. Bekanntheit sinkt erst, wenn du **zwei Wochen in Folge** nicht gekämpft hast, dann jede
  weitere Woche spürbar.

### Der Kampfabend
- Ein **Kampfabend-Bildschirm** zeigt die Karte des Abends: 3–4 Kämpfe zwischen Ranglisten-Kämpfern, deiner ist
  darunter (Vorkampf oder Hauptkampf, je nach Bekanntheit).
- Vor deinem Kampf: Gegenüberstellung mit Spruch des Gegners. Dann der Kampf wie bisher (3 × 2 Minuten),
  die Halle umso voller und lauter, je bekannter du bist.
- Nach deinem Kampf: Ergebnis, Spruch des Gegners passend zum Ausgang, Änderungen bei Platz, Bekanntheit und Respekt.
- Die **anderen Kämpfe** des Abends werden im Hintergrund entschieden (nach Stärke, mit Zufall) und als Ergebnisse
  gezeigt. So verschiebt sich die Rangliste auch ohne dich.

### Rangliste *(meine Zahlen)*
- **12 Kämpfer** in der Rangliste, einer davon ist dein Rivale. Platz 1 ist der **Champion**. Du startest auf
  Platz 13 (unter allen). Eine neue Karriere beginnt am Montag der ersten Woche.
- **Sieg gegen einen besser Platzierten:** Du übernimmst seinen Platz, er rutscht einen nach unten.
  **Sieg gegen einen schlechter Platzierten:** kein Platzgewinn, aber Bekanntheit.
- **Niederlage:** Du fällst **zwei Plätze** zurück (nicht unter 13). Eine **Revanche** gegen diesen Gegner bietet der
  Veranstalter frühestens zwei Wochen später an, und nur, wenn du seitdem mindestens drei Einheiten trainiert hast.
- Kämpfe im Hintergrund: Der Sieger tauscht mit dem Verlierer, wenn dieser höher stand.

### Bekanntheit und Respekt *(meine Zahlen)*
- Beide 0–100.
- **Bekanntheit** steigt bei Siegen: +6 Punktsieg, +10 KO/TKO/Submission, +5 extra als Außenseiter, +4 extra im
  Hauptkampf. Sie sinkt bei Niederlagen (−4) und nach zwei Wochen ohne Kampf (−3 pro Woche).
  Sie bestimmt, **wie weit oben** die angebotenen Gegner stehen (bis zu 2 Plätze über dir bei wenig, bis zu 4 bei viel
  Bekanntheit), ob du im Hauptkampf stehst und wie voll die Halle ist.
- **Respekt** steigt, wenn du dich mit Stärkeren anlegst: +8 für einen Sieg gegen einen besser Platzierten,
  +3 für eine **knappe Niederlage** (Punktniederlage mit mindestens 40 % der Punkte) gegen einen besser Platzierten,
  +2 für jedes angenommene Angebot, bei dem du Außenseiter bist. Er sinkt, wenn du Angebote gegen Stärkere absagst (−3).
  **Plätze 1–3 lassen sich erst ab Respekt 40 / 55 / 70 mit dir ansetzen** (Platz 3 / 2 / 1).

### Schwierigkeit *(nicht einfach)*
- Jeder Gegner hat eine **eigene, feste Stärke** (nicht an den Platz gebunden): Der anfangs Zwölfte hat etwa **55 %**
  der Werte seines Stil-Mixes, der Champion **100 %**, dazwischen gleichmäßig. Alle Gegner werden pro Woche ein wenig
  stärker (+0,5 Prozentpunkte, höchstens 100 %), damit die Welt nicht stillsteht. Wer im Hintergrund aufsteigt, ist
  also wirklich besser geworden oder hatte Glück. Ein frischer Kämpfer (45 % seines Grundstils) ist schon gegen den
  Zwölften kein Favorit.
- Bessere Gegner reagieren schneller (Reaktionszeit der KI von 20 Ticks unten bis 10 Ticks oben).
- Der eigene Kämpfer erreicht 100 % nur mit hohen Rängen in passenden Gyms; der Champion verlangt also echtes
  Training in mehreren Gyms. Zielgröße: Champion frühestens nach etwa **10–15 Spielwochen** mit guter Planung.

## Die Gegner

### Was jeder Gegner hat
- **Name und Spitzname** (erfunden), Herkunft in einem Satz.
- **Look:** Hautton, Frisur und Haarfarbe, eigene Farben, Zubehör. Glatze, Bart, Zopf und Stirnband gibt es schon;
  neu dazu kommen **Tattoos** (Arm, Brust) und **Narben**. Weiterhin keine Handschuhe, enge Kleidung, barfuß.
- **Stil-Mix:** Grundstil plus Techniken aus anderen Gyms, gebaut wie der eigene Kämpfer (Profil mit Belegung), z. B.
  ein Ringer mit Boxhänden oder eine Karateka mit Submissions.
- **Kampfverhalten:** eigenes KI-Profil (Aggression, Wunschdistanz, Hang zum Takedown, zu Submissions, zum Aufstehen)
  und eigene Reaktionszeit. Beispiele: einer drängt immer nach vorn, einer wartet auf Konter, eine will um jeden Preis
  auf den Boden.
- **Sprüche** (je 2–4): vor dem Kampf, nach seinem Sieg, nach seiner Niederlage, bei einer Revanche, wenn er dich
  respektiert, wenn er dich nicht ernst nimmt.

### Der Rivale
- Einer der 12, der **mit dir anfängt** (Startplatz 12), aber schneller stärker wird als die anderen (+1,5 Punkte pro
  Woche) und so ungefähr mit dir aufsteigt.
- Er meldet sich in der Morgenmeldung mit Spott oder, wenn du ihn geschlagen hast, mit grimmigem Respekt.
- Der Veranstalter bietet den Kampf gegen ihn öfter an, weil die Leute ihn sehen wollen (Bonus auf Bekanntheit).

### Die Liste
Der Builder schreibt die 12 Persönlichkeiten (einschließlich Rivale) aus. Die Stile sollen gleichmäßig verteilt sein, keine
zwei Gegner mit demselben Grundstil und demselben Verhalten. Die Namen kommen aus verschiedenen Ländern, wie es zu
einer Underground-Szene passt. Der Champion bekommt den stärksten Auftritt.

## Speichern

- Der Karriere-Stand gehört zum Kämpfer (ein Speicherplatz = eine Karriere): Tag, Woche, Energie, Erholung,
  Bekanntheit, Respekt, Rangliste (Reihenfolge der Kämpfer), offenes Angebot, angenommener Kampf, Kampfbilanz,
  Revanche-Sperren, Einheiten seit letzter Niederlage, Neuigkeiten.
- Profil-Version 2. Alte Spielstände (Version 1) bekommen eine frische Karriere auf Platz 13, alles andere bleibt.
  Kaputte oder unvollständige Karriere-Daten werden wie bisher repariert, nicht gelöscht.
- Gespeichert wird nach jeder Einheit, nach dem Schlafen, nach Zu-/Absage und nach dem Kampfabend.

## Was bleibt, was sich ändert

- **Schnellkampf** bleibt unverändert.
- Die Underground-Tür zeigt unter der Woche die **Rangliste** und das Angebot (zusagen/absagen), samstags den
  **Kampfabend**. Die freien Underground-Kämpfe aus Etappe 2 (Stil und Stärke wählen) bleiben als
  **Trainingskampf** erhalten: kein Fortschritt, kostet 20 Energie.
- Die Spind-Tür wird zum **Zuhause** (Bett, Spind, Kalender).
- Das Viertel zeigt oben Wochentag und Energie.

## Technik

- Weiter TypeScript, Vite, Canvas 2D, feste Simulation mit 60 Schritten pro Sekunde. Kampflogik bleibt unverändert.
- Karriere-Logik als reine, deterministische Funktionen (Woche weiterschalten, Angebote erzeugen, Hintergrundkämpfe
  auswürfeln, Ergebnis einrechnen) mit festem Zufallssamen pro Woche: voll testbar ohne Bildschirm.
- Gegner werden wie der eigene Kämpfer über `buildStyle` zu normalen Stildaten zusammengesetzt; das KI-Profil des
  Gegners ersetzt das des Grundstils, die Reaktionszeit geht an den `AiController`.
- Neues Zubehör (Tattoos, Narben) in `src/render/accessories.ts`; Kämpfer dürfen dieses Zubehör tragen.

## Was der Builder entscheidet

- Genaue Texte der Sprüche, Namen, Looks und Verhalten der 12 Kämpfer (in den Leitplanken oben).
- Feinabstimmung aller oben als „meine Zahlen“ markierten Werte, solange die Anti-Ziele halten.
- Aussehen von Zuhause, Morgenmeldung, Ranglisten- und Kampfabend-Bildschirm.
- Ob die Hintergrundkämpfe nur als Ergebnis oder als kurze Zusammenfassung gezeigt werden.

## Erfolg für Etappe 3

- Ein neuer Kämpfer kann eine Woche durchspielen: trainieren, schlafen, Angebot annehmen, am Samstag kämpfen,
  Folgen sehen, weiter.
- Die Rangliste lebt: Auch ohne dich verschiebt sie sich, der Rivale steigt mit.
- Ein frischer Kämpfer verliert gegen die oberen Plätze klar; mit Planung und Training wird man in mehreren
  Wochen besser, und das ist spürbar.
- Jeder Gegner ist am Look, am Verhalten und an seinen Sprüchen zu erkennen.
- Alte Spielstände laden ohne Verlust.
- Tests: Karriere-Logik (Woche, Angebote, Ergebnisse, Bekanntheit, Respekt, Revanche-Sperre, Abfall ohne Kampf),
  Speichern und Reparieren, Browser-Test „eine Woche mit Kampfabend, neu laden, Stand ist da“.
