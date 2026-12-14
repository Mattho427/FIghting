# Etappe 22: Steuerung für Handy und Controller – Design

## Absicht

Das Spiel soll ohne Tastatur spielbar sein: auf Handy und Tablet mit den Fingern und am Rechner oder Fernseher mit einem Gamepad. Das ist die Voraussetzung, um es später als App anzubieten. Tastatur und Maus bleiben unverändert.

## Ziele

1. **Touch:** Sobald der Bildschirm zum ersten Mal berührt wird, erscheinen halbtransparente Bedienelemente über dem Bild (Touch-Modus).
   - **Im Kampf, in Übungen und in den Fitness-Spielen** (Aktions-Belegung): links ein Steuerkreuz (8 Richtungen, Finger darf gleiten), rechts LEICHT (J), SCHWER (K), KICK (L), GREIFEN (I), BLOCK (Leertaste) und oben rechts PAUSE (Esc). Mehrere Finger gleichzeitig (z. B. Block halten + Steuerkreuz für den Seitschritt).
   - **In Menüs und in der Stadt** (Menü-Belegung): Steuerkreuz, OK (Enter), ZURÜCK (Esc), in der Stadt zusätzlich PLAN (Tab), überall TON (M).
   - Ein Tipp außerhalb der Bedienelemente wirkt wie ein Mausklick auf den Bildschirm (wie bisher).
   - Namenseingabe: ein Knopf TASTATUR öffnet die Bildschirmtastatur des Geräts; getippter Text kommt im Namensfeld an, Löschen und Enter funktionieren.
   - Hochkant gehalten: Hinweis „Bitte quer halten“.
2. **Gamepad** (Standard-Belegung, z. B. Xbox/PlayStation):
   - Aktion: Steuerkreuz und linker Stick → Richtungen; X/□ LEICHT, Y/△ SCHWER, B/○ KICK, A/✕ GREIFEN, Schultertasten und Trigger BLOCK, Start PAUSE.
   - Menü: Steuerkreuz/Stick → Pfeile, A/✕ OK, B/○ ZURÜCK, Y/△ PLAN, Start ZURÜCK/PAUSE.
   - Beim Wechsel der Belegung (z. B. Kampf endet) zählt ein noch gehaltener Knopf erst nach dem Loslassen wieder.
   - Beim Anschließen erscheint kurz „Controller verbunden“.
3. Wer gerade was spielt, entscheidet der Bildschirm: `controls` ist `'action'` (Kampf ohne Pause, Übung läuft, Fitness-Spiel läuft) oder sonst `'menu'`.

## Ansatz

Touch und Gamepad erzeugen **dieselben Tastendrücke wie die Tastatur** (Tastatur-Ereignisse am Fenster). Dadurch funktionieren alle Bildschirme, Klicktöne, Ton an/aus und Pause ohne Änderung an den Bildschirmen. Ein Verteiler (`VirtualKeys`) sammelt die gehaltenen Tasten je Quelle (Touch, Gamepad) und schickt nur Änderungen.

Verworfen: jede Eingabeart in jedem Bildschirm einzeln behandeln (viel Code, leicht vergessen); nur Maus-Klicks auf Menüpunkte (viele Bildschirme sind tastengesteuert, im Kampf unbrauchbar).

## Nicht-Ziele

- Keine neuen Abhängigkeiten, keine Bilddateien; Bedienelemente werden gezeichnet.
- Keine frei belegbaren Knöpfe, kein Vibrieren.
- Revanche (R) auf dem Ergebnisbild bleibt Tastatur-only.

## Dem Bauenden überlassen

Genaue Größen und Positionen, Totzone von Stick und Steuerkreuz, Farben.
