# 4 · Audio-Übersicht

Alle **32 Sprach-Clips** des Spiels — vollständig, mit Zuordnung, Laufzeit
und Größe. Vollständige Dialogtexte: [02-dialoge.md](02-dialoge.md) · Hinweise:
[03-hinweise.md](03-hinweise.md)

## Generierung

- **Engine:** VoiceStudio/OmniVoice (lokal, `127.0.0.1:3900`)
- **Stimme:** Clone „Bunker-Erzähler" (One-Shot, Voice-ID `35acbf55`) — menschlich
  klingend, bewusst gewählt (siehe AI-SESSION-MEMORY.md)
- **Format:** MP3, Mono · **Skript:** `assets/build-assets.sh` (RAM-Swap-Regel:
  Assistenten-Modell entladen → Generierung → Modell wieder laden)
- **Referenzdaten:** `assets/manifest.tsv` (ID, Text, Speed pro Clip)
- **Abruf im Spiel:** `/assets/audio/<key>.mp3` (lazy geladecached)
- **Fallback:** Browser-eigene Sprachausgabe (`speechSynthesis`, de-DE) mit
  Charakter-Pitch/-Rate, falls ein Clip fehlt

**Gesamt:** 32 Clips · 4 min 53 s Sprechzeit · 4.5 MB

## 4.1 Zeugen-Dialoge (16 Clips)

| Key | Kontext | Speed | Länge | Größe | Text (Anfang) |
|---|---|---|---|---|---|
| `archivar-0` | Archivar · Dialogzeile 1 (Archiv) | 0.95 | 7.5 s | 117 KB | Aha, ein Ermittler! Ich bin der Archivar dieses Museums. Sie wollen … |
| `archivar-1` | Archivar · Dialogzeile 2 (Archiv) | 0.95 | 10.8 s | 168 KB | Alles begann 1717 mit der ersten Großloge in London. Vernunft, … |
| `archivar-2` | Archivar · Dialogzeile 3 (Archiv) | 0.95 | 10.3 s | 162 KB | 1738 verurteilte Papst Clemens XII. die Freimaurerei mit der Bulle 'In … |
| `archivar-3` | Archivar · Dialogzeile 4 (Archiv) | 0.95 | 10.3 s | 161 KB | Je mehr man verbot, desto mehr mystisierte man. Aus Vorurteilen wurden … |
| `historiker-0` | Historiker · Dialogzeile 1 (Studierzimmer) | 1 | 8.6 s | 134 KB | Sie wollen die Wurzel der Verschwörungstheorien kennen? Nach der … |
| `historiker-1` | Historiker · Dialogzeile 2 (Studierzimmer) | 1 | 9.0 s | 140 KB | Abbé Augustin Barruel erfand den Masterplan: Freimaurer, Illuminaten … |
| `historiker-2` | Historiker · Dialogzeile 3 (Studierzimmer) | 1 | 9.5 s | 148 KB | Sein Werk 'Mémoires pour servir à l'histoire du jacobinisme' machte die … |
| `historiker-3` | Historiker · Dialogzeile 4 (Studierzimmer) | 1 | 7.2 s | 112 KB | Hier, das Originalpassage aus Barruel. Bewahren Sie sie gut auf — sie … |
| `typograf-0` | Typograf · Dialogzeile 1 (Druckerei) | 1.12 | 5.3 s | 82 KB | Pssst! Du musst mir helfen. Ich bin der Typograf — und ich habe einmal … |
| `typograf-1` | Typograf · Dialogzeile 2 (Druckerei) | 1.12 | 8.7 s | 136 KB | Die 'Protokolle der Weisen von Zion'! Eine Fälschung, keine Sekunde … |
| `typograf-2` | Typograf · Dialogzeile 3 (Druckerei) | 1.12 | 5.0 s | 78 KB | Tausende Male, in alle Welt. Ein Gift, das die Geschichte über ein … |
| `typograf-3` | Typograf · Dialogzeile 4 (Druckerei) | 1.12 | 6.9 s | 108 KB | Nimm die Protokolle mit — und lies sie genau: Das ist Propaganda, keine … |
| `zeuge-0` | Der Zeitzeuge · Dialogzeile 1 (Eingangshalle) | 0.88 | 6.6 s | 102 KB | Junger Ermittler … 1918: Der Krieg ist verloren, und alle suchen einen … |
| `zeuge-1` | Der Zeitzeuge · Dialogzeile 2 (Eingangshalle) | 0.88 | 10.5 s | 164 KB | Nicht das Militär. Nicht die Politik. Ein innerer Feind! Die … |
| `zeuge-2` | Der Zeitzeuge · Dialogzeile 3 (Eingangshalle) | 0.88 | 11.4 s | 179 KB | Karl Heise und Friedrich Wichtl schrieben es 1919 schwarz auf weiß. Aus … |
| `zeuge-3` | Der Zeitzeuge · Dialogzeile 4 (Eingangshalle) | 0.88 | 8.6 s | 134 KB | Drei Jahrhunderte schon spielt diese Gruppe die Sündenbock-Rolle. Nimm … |

## 4.2 Hinweis-Vorlesungen (9 Clips)

Der Clip enthält Titel + vollständigen Hinweistext (wird beim Öffnen des Hinweises
vorgelesen).

| Key | Kontext | Speed | Länge | Größe | Text (Anfang) |
|---|---|---|---|---|---|
| `clue-grundloge` | Hinweis-Vorlesung: Die erste Großloge (1717) | 0.97 | 15.1 s | 236 KB | Die erste Großloge (1717). 1717 organisierte sich die Freimaurerei mit … |
| `clue-bulle` | Hinweis-Vorlesung: Die Bulle 'In eminenti' (1738) | 0.97 | 15.3 s | 239 KB | Die Bulle 'In eminenti' (1738). 1738 verurteilte Papst Clemens XII. die … |
| `clue-joseph2` | Hinweis-Vorlesung: Das Joseph-II-Verbot | 0.97 | 12.0 s | 187 KB | Das Joseph-II-Verbot. Kaiser Joseph II. verbot Geheimbünde wie … |
| `clue-barruel` | Hinweis-Vorlesung: Barruels dreifache Verschwörung | 0.97 | 17.6 s | 276 KB | Barruels dreifache Verschwörung. Abbé Augustin Barruel behauptete nach … |
| `clue-robison` | Hinweis-Vorlesung: Robisons 'Beweise' (1797) | 0.97 | 14.9 s | 233 KB | Robisons 'Beweise' (1797). John Robison lieferte 1797 mit 'Beweise … |
| `clue-humanum` | Hinweis-Vorlesung: Enzyklika 'Humanum genus' (1884) | 0.97 | 12.5 s | 195 KB | Enzyklika 'Humanum genus' (1884). Papst Leo XIII. verurteilte 1884 mit … |
| `clue-protokolle` | Hinweis-Vorlesung: Die Protokolle der Weisen von Zion | 0.97 | 12.2 s | 191 KB | Die Protokolle der Weisen von Zion. Die 'Protokolle der Weisen von … |
| `clue-taxil` | Hinweis-Vorlesung: Taxils Geständnis (1897) | 0.97 | 16.2 s | 254 KB | Taxils Geständnis (1897). Léo Taxil, Autor von 'Synagogen des Satans', … |
| `clue-sruendebock` | Hinweis-Vorlesung: Heise & Wichtl (1919): Der Sündenbock | 0.97 | 18.3 s | 287 KB | Heise & Wichtl (1919). Nach dem 1. Weltkrieg wurden Freimaurer für die … |

## 4.3 Fallbrett-Fragen (3 Clips)

| Key | Kontext | Speed | Länge | Größe | Text (Anfang) |
|---|---|---|---|---|---|
| `q-0` | Fallbrett · Frage 1 | 0.97 | 4.1 s | 63 KB | Was verbirgt sich hinter den 'Protokollen der Weisen von Zion'? |
| `q-1` | Fallbrett · Frage 2 | 0.97 | 4.1 s | 65 KB | Warum wurden Freimaurer nach 1918 zum Sündenbock gemacht? |
| `q-2` | Fallbrett · Frage 3 | 0.97 | 2.5 s | 39 KB | Was gestand Léo Taxil 1897? |

## 4.4 Rang-Ansagen (4 Clips)

| Key | Kontext | Speed | Länge | Größe | Text (Anfang) |
|---|---|---|---|---|---|
| `rank-legend` | Rang-Ansage: Legende der Aufklärung | 0.95 | 3.3 s | 52 KB | Fall abgeschlossen. Dein Rang: Legende der Aufklärung. |
| `rank-chef` | Rang-Ansage: Chef-Ermittler | 0.95 | 2.8 s | 44 KB | Fall abgeschlossen. Dein Rang: Chef-Ermittler. |
| `rank-junior` | Rang-Ansage: Junior-Detektiv | 0.95 | 3.2 s | 50 KB | Fall abgeschlossen. Dein Rang: Junior-Detektiv. |
| `rank-zeug` | Rang-Ansage: Zeugenanwärter | 0.95 | 3.2 s | 50 KB | Fall abgeschlossen. Dein Rang: Zeugenanwärter. |

## 4.5 Prozedurale Soundeffekte (keine Dateien)

Neun Soundeffekte werden in Echtzeit per WebAudio synthetisiert (Oszillatoren + Noise-Bursts)
erzeugt — keine Audiodateien:

| Effekt | Klang | Auslöser |
|---|---|---|
| `talk` | kurzer Ton (500 Hz, Dreieck) | Gespräch mit Zeuge beginnt |
| `step` | gefilterter Noise-Burst (650–1000 Hz) | Schritte beim Laufen (~alle 0,34 s) |
| `page` | zwei Noise-Bursts (1900/1100 Hz) | Hinweis-Datei geöffnet (Seitenwenden) |
| `clue` | Tonfolge 660→880→1318 Hz | Hinweis eingesammelt |
| `board` | Tonfolge 392–523–659–784 Hz | Fallbrett geöffnet |
| `bad` | tiefer Sawtooth-Ton (150 Hz) | Fallbrett-Verweigerung/Fehler |
| `join` | Tonfolge 523–659–784 Hz | Spieler tritt bei |
| `over` | Tonfolge 523–1047 Hz (6 Töne) | Fall abgeschlossen (Endscreen) |
| `pop` | kurzer Ton (880 Hz) | UI-Schalter (Sound/Stimme) |

## Hinweise

- Die Clip-Texte in `assets/manifest.tsv` sind **identisch** mit den Spieltexten
  (maschinenextrahiert aus `index.html`, damit keine Abweichungen entstehen).
- Die 4 Rang-Clips (`rank-*`) wurden vor den übrigen generiert und galten als
  „skip (ok)" beim letzten Build-Durchlauf — alle 32 Clips sind verifiziert
  (Größe > 2 KB + Decodierung im Browser, Laufzeiten stimmen mit ffprobe überein).
