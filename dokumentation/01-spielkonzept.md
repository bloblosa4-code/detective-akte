# 1 · Spielkonzept

## Titel

**DIE VERSCHWÖRUNG** —-Detective-Multiplayer für den Browser.
Bis zu 4 Spieler im selben WLAN, geteilte Welt.

## Prämisse

Die Spieler werden Ermittler im **„Museum der Verschwörung"**. Sie erkunden vier Räume,
befragen vier Zeugen-Charaktere, sammeln Hinweise aus drei Jahrhunderten
Freimaurer-/Illuminaten-Geschichte — und lösen am **Fallbrett**, warum die Freimaurer
immer wieder Sündenböcke wurden.

Geschichte-Intro (Join-Screen, wörtlich):

> „Ihr seid Ermittler im Museum der Verschwörung. Sprecht mit den Zeugen, sammelt
> Hinweise aus drei Jahrhunderten — und löst am Fallbrett, warum die Freimaurer
> immer wieder Sündenböcke wurden. (4 Spieler, geteilte Welt, echte Charaktere.)"

## Lernziel

Jede Dialogzeile und jeder Hinweis vermittelt einen **echten historischen Fakt**
(Großloge 1717, Bulle 1738, Barruel/Robison ~1797/98, Protokoll-Fälschung,
Taxil-Geständnis 1897, Heise & Wichtl 1919 …) und trennt ihn klar von der
Verschwörungs-Legende. Das Spiel ist ein Lernspiel: Was war wirklich — und was wurde
daraus gemacht?

**Stoffquelle:** Helmut Reinalter, „Illuminaten-Freimaurer — Das Imperium schlägt
zurück", ZEIT Geschichte 3/2020.

## Schauplatz: vier Räume des Museums

- **ARCHIV** — Zeuge: *Archivar*. Hinweis-Objekte: Gründungs­dokument, Kaiserliches Dekret
- **STUDIERZIMMER** — Zeuge: *Historiker*. Hinweis-Objekte: Verdächtiges Buch, Enzyklika
- **DRUCKEREI** — Zeuge: *Typograf*. Hinweis-Objekt: Zeitungszeugen
- **EINGANGSHALLE** — Zeuge: *Der Zeitzeuge*. Hinweis-Objekt (via Gespräch): Heise & Wichtl
  · außerdem: **Fallbrett** (Mittel der Halle) und Spawn-Punkt

## Die vier Zeugen

| Charakter | Raum | Ausstrahlung | Übergibt Hinweis |
|---|---|---|---|
| **Archivar** | Archiv | ruhig, gelehrig | Die Bulle „In eminenti" (1738) |
| **Historiker** | Studierzimmer | sachlich, grundständig | Barruels dreifache Verschwörung |
| **Typograf** | Druckerei | flink, nervös | Die Protokolle der Weisen von Zion |
| **Der Zeitzeuge** | Eingangshalle | alt, bedächtig | Heise & Wichtl (1919): Der Sündenbock |

Für jeden Charakter gibt es eine eigene Stimme (MP3-Clip, see [04-audio-uebersicht.md](04-audio-uebersicht.md)).
Der Fallback (Browser-eigene Sprachausgabe) nutzt pro Charakter Pitch/Rate:
Archivar 0.8/0.95, Historiker 1.0/1.0, Typograf 1.3/1.12, Zeitzeuge 0.7/0.88.

## Spielablauf (Phasen)

### Phase 1 — Beitreten (`explore`, vorher)
Name eingeben (max. 20 Zeichen). Bis zu 4 Ermittler, jeder mit eigener Farbe
(gold, hellblau, pink, grün). **Auto-Rejoin:** Die Session bleibt über eine
Spieler-ID im Browser-Speicher erhalten — Reload, WLAN-Wechsel oder Tab-Pause
überleben.

### Phase 2 — Erkunden (`explore`)
WASD/Pfeile laufen (am Handy: linke Bildschirmhälfte = Joystick). Mit den Zeugen
sprechen (goldene „!"-Blasen, E/Leertaste bzw. rechte Touch-Taste) und die 5
Hinweis-Objekte untersuchen. Jeder gefundene Hinweis wird im Fallakte-Ordner
(einsehbar von allen Spielern) notiert — „gefunden von <Name>".

### Phase 3 — Hinweise sammeln (9 insgesamt)
- **5 aus Objekten** in den Räumen:
  1. Gründungs­dokument (Archiv) → „Die erste Großloge (1717)"
  2. Kaiserliches Dekret (Archiv) → „Das Joseph-II-Verbot"
  3. Verdächtiges Buch (Studierzimmer) → „Robisons 'Beweise' (1797)"
  4. Enzyklika (Studierzimmer) → „Enzyklika 'Humanum genus' (1884)"
  5. Zeitungszeugen (Druckerei) → „Taxils Geständnis (1897)"
- **4 aus Zeugen-Gesprächen** (jeweils die letzte Dialogzeile):
  6. Archivar → „Die Bulle 'In eminenti' (1738)"
  7. Historiker → „Barruels dreifache Verschwörung"
  8. Typograf → „Die Protokolle der Weisen von Zion"
  9. Der Zeitzeuge → „Heise & Wichtl (1919): Der Sündenbock"

Ein Hinweis wird pro Spiel einmal eingesammelt (wer zuerst ist, bekommt die Nennung;
alle sehen den Fund). Details zu allen Hinweisen: [03-hinweise.md](03-hinweise.md).

### Phase 4 — Fallbrett (`deduction`)
Ab **6 gesammelten Hinweisen** leuchtet das Fallbrett in der Eingangshalle.
Interagieren startet die gemeinsame **Ablage**: 3 Multiple-Choice-Fragen, alle
Spieler antworten gleichzeitig, **90-Sekunden-Timer**. Sobald alle geantwortet haben
(or umgekehrt der Timer abläuft), wird der Fall abgeschlossen.
Fragen + Antworten: [02-dialoge.md](02-dialoge.md).

### Phase 5 — Auswertung & Rang (`ended`)
Rangliste (🥇🥈🥉 nach richtigen Antworten), eigener Rang, Statistik
(„Fallakte: X/9 Hinweise · Ablage: Y/3 richtig"). Rang-Ansage wird vorgelesen.
Jeder Spieler kann anschließend einen **Reset** („Neue Ermittlung") starten.

## Steuerung

- **Tastatur:** WASD/Pfeile = laufen · E/Leertaste = sprechen & untersuchen · T = Chat
- **Sound & Stimme:** Schalter 🔊 / 🗣️ oben links
- **Handy:** linker Bereich = virtueller Joystick, rechte Taste = E
- **Toast-Meldungen:** „<Name> ist eingetroffen", „🗂 <Name> fand: <Hinweis>", …

## Punkte & Ränge

- **Team-Punkte:** gesammelte Hinweise (max. 9) — für alle gleich
- **Persönliche Punkte:** korrekt beantwortete Fallbrett-Fragen (max. 3)
- **Rang-Punkte = Hinweise + richtige Antworten** (max. 12)

| Rang | Bedingung |
|---|---|
| 🏆 **Legende der Aufklärung** | ≥ 12 Punkte (alle 9 Hinweise + alle 3 Fragen richtig) |
| 🎖 **Chef-Ermittler** | ≥ 9 Punkte |
| 🔎 **Junior-Detektiv** | ≥ 6 Punkte |
| ☕ **Zeugenanwärter** | < 6 Punkte |

## Multiplayer & Technik (Kurzfassung)

- **Max. 4 Spieler**, geteilte Welt: alle sehen, wo sich die anderen Ermittler
  aufhalten (Position + Blickrichtung)
- **Server:** Python-Standardbibliothek allein (`http.server` + SSE), Port **8792** —
  keine Abhängigkeiten, kein Build-Schritt
- **Client:** HTML5 Canvas + Vanilla JS, Mobile-first
- **Kommunikation:** REST-API (join/move/interact/deduce/reset) + Event-Stream
  (players/clues/board/chat/ended/reset)
- **Ausdünnung:** inaktive Spieler werden vom Server entfernt und können sich
  automatisch wieder beitreten
- **Adressen:** `http://localhost:8792` · im WLAN: `http://<Mac-IP>:8792`

## Audio- & Stimmkonzept

- **32 vorbereitete Sprach-Clips (MP3)** — generiert mit VoiceStudio/OmniVoice,
  Stimm-Clone „Bunker-Erzähler". Vollständige Übersicht und Laufzeiten:
  [04-audio-uebersicht.md](04-audio-uebersicht.md)
- **Fallback:** Browser-eigene Sprachausgabe (`speechSynthesis`, Deutsch), pro
  Charakter mit eigenem Pitch/Rate
- **9 prozedurale Soundeffekte** (WebAudio, keine Dateien): Sprechen, Schritte,
  Seitenwenden, Hinweis gefunden, Fallbrett, falsche Antwort, Spieler beitritt,
  Fall abgeschlossen, UI-Klick
- Stimmen werden vorgelesen bei: Zeugen-Dialogen, Hinweis-Fund/Öffnen,
  Fallbrett-Fragen, Rang-Ansage

