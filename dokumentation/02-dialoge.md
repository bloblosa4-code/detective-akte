# 2 · Dialoge — vollständig, wörtlich

Alle Dialogtexte so, wie sie im Spiel vorkommen. **Audio-Key** = Dateiname in
`assets/audio/<key>.mp3` (siehe [04-audio-uebersicht.md](04-audio-uebersicht.md)).
**Speed** = TTS-Geschwindigkeit, die bei der Sprachgenerierung verwendet wurde.

Inhalt: 16 Zeugen-Dialogzeilen + 3 Fallbrett-Fragen + 4 Rang-Ansagen + 9 Hinweis-
Vorlesungen = alle 32 Sprach-Clips des Spiels.

---

## 2.1 Zeugen-Dialoge (4 Charaktere × 4 Zeilen)

Jeder Zeuge erzählt im Gespräch der Reihe nach 4 Zeilen (Tippen/Drücken blättert
weiter). Die **4. Zeile gibt immer den Hinweis** dieses Charakters. Die Zeilen
werden beim Abspielen vorgelesen (MP3-Clip, Fallback: Browser-Stimme).

### Archivar — Archiv
*Ruhig, gelehrig · Farbe #c084fc · Speed 0.95 · Hinweis: „Die Bulle 'In eminenti' (1738)"*

1. `archivar-0` — „Aha, ein Ermittler! Ich bin der Archivar dieses Museums. Sie
   wollen wissen, warum die Freimaurer so verhasst waren?"
2. `archivar-1` — „Alles begann 1717 mit der ersten Großloge in London. Vernunft,
   Toleranz, Brüderlichkeit — Ideale der Aufklärung. Aber die Mächtigen wurden
   misstrauisch."
3. `archivar-2` — „1738 verurteilte Papst Clemens XII. die Freimaurerei mit der
   Bulle 'In eminenti'. Es folgten staatliche Verbote — zum Beispiel von Kaiser
   Joseph II."
4. `archivar-3` — „Je mehr man verbot, desto mehr mystisierte man. Aus Vorurteilen
   wurden Verschwörungstheorien. Nehmen Sie diesen Abdruck mit — er ist der Anfang
   aller Legende." *(→ Übergabe des Hinweises)*

### Historiker — Studierzimmer
*Sachlich, grundständig · Farbe #60a5fa · Speed 1.0 · Hinweis: „Barruels dreifache Verschwörung"*

1. `historiker-0` — „Sie wollen die Wurzel der Verschwörungstheorien kennen? Nach
   der Französischen Revolution war der Adel zerrissen — und suchte Schuldige."
2. `historiker-1` — „Abbé Augustin Barruel erfand den Masterplan: Freimaurer,
   Illuminaten und Philosophen wie Voltaire und Diderot — alle gemeinsam gegen Thron
   und Altar."
3. `historiker-2` — „Sein Werk 'Mémoires pour servir à l'histoire du jacobinisme'
   machte die Legende weltberühmt. John Robison lieferte 1797 die 'Beweise'
   hinterher."
4. `historiker-3` — „Hier, das Originalpassage aus Barruel. Bewahren Sie sie gut
   auf — sie ist der Kern, auf den alle späteren Mythen aufbauten." *(→ Übergabe)*

### Typograf — Druckerei
*Flink, nervös · Farbe #fb923c · Speed 1.12 · Hinweis: „Die Protokolle der Weisen von Zion"*

1. `typograf-0` — „Pssst! Du musst mir helfen. Ich bin der Typograf — und ich habe
   einmal etwas Schreckliches gedruckt."
2. `typograf-1` — „Die 'Protokolle der Weisen von Zion'! Eine Fälschung, keine
   Sekunde echt — aber sie wurden als 'Beweis' für eine jüdisch-freimaurerische
   Weltverschwörung verkauft."
3. `typograf-2` — „Tausende Male, in alle Welt. Ein Gift, das die Geschichte über
   ein Jahrhundert vergiftete."
4. `typograf-3` — „Nimm die Protokolle mit — und lies sie genau: Das ist
   Propaganda, keine Geschichte. Die Zeitungszeugen dort hinten wissen noch mehr."
   *(→ Übergabe)*

### Der Zeitzeuge — Eingangshalle
*Alt, bedächtig · Farbe #f87171 · Speed 0.88 · Hinweis: „Heise & Wichtl (1919): Der Sündenbock"*

1. `zeuge-0` — „Junger Ermittler … 1918: Der Krieg ist verloren, und alle suchen
   einen Schuldigen."
2. `zeuge-1` — „Nicht das Militär. Nicht die Politik. Ein innerer Feind! Die
   Freimaurer! Sie sollen die Niederlage und den 'Diktatfrieden' von Versailles
   verantwortet haben."
3. `zeuge-2` — „Karl Heise und Friedrich Wichtl schrieben es 1919 schwarz auf weiß.
   Aus Vorurteilen werden Verschwörungstheorien — aus einem Orden werden
   Sündenböcke."
4. `zeuge-3` — „Drei Jahrhunderte schon spielt diese Gruppe die Sündenbock-Rolle.
   Nimm dieses Dokument mit — es zeigt, wie hoch die Welle damals war."
   *(→ Übergabe)*

---

## 2.2 Fallbrett-Fragen (3 clips: `q-0`, `q-1`, `q-2`)

Beim Öffnen des Fallbretts (ab 6 Hinweisen) wird jede Frage vorgelesen
(`q-0`…`q-2`). Alle Spieler antworten gleichzeitig; 90 Sekunden Zeit.

**Frage 1** (`q-0`) — Was verbirgt sich hinter den „Protokollen der Weisen von
Zion"?
- ○ Eine erwiesene Fälschung — Propaganda gegen Juden und Freimaurer ✔ *(richtig)*
- ○ Ein echtes Dokument einer alten Loge
- ○ Ein Bauplan der Templer
- ○ Ein Friedensvertrag aus dem Jahr 1717

**Frage 2** (`q-1`) — Warum wurden Freimaurer nach 1918 zum Sündenbock gemacht?
- ○ Weil sie den Versailler Frieden erfunden hatten
- ○ Um Niederlage und „Diktatfrieden" zu erklären — es wurde ein innerer Feind
  gesucht ✔ *(richtig)*
- ○ Weil sie die Sklaverei erfunden hatten
- ○ Weil sie die Illuminaten führten

**Frage 3** (`q-2`) — Was gestand Léo Taxil 1897?
- ○ Dass er die Protokolle geschrieben hatte
- ○ Dass seine Verschwörungsgeschichten erfunden waren ✔ *(richtig)*
- ○ Dass er selbst Freimaurer wurde
- ○ Dass alles, was er behauptete, wahr war

---

## 2.3 Rang-Ansagen (4 clips)

Nach Abschluss des Falls wird der eigene Rang vorgelesen:

- `rank-legend` — „Fall abgeschlossen. Dein Rang: Legende der Aufklärung."
  *(≥ 12 Punkte: alle 9 Hinweise + alle 3 Fragen richtig)*
- `rank-chef` — „Fall abgeschlossen. Dein Rang: Chef-Ermittler." *(≥ 9 Punkte)*
- `rank-junior` — „Fall abgeschlossen. Dein Rang: Junior-Detektiv." *(≥ 6 Punkte)*
- `rank-zeug` — „Fall abgeschlossen. Dein Rang: Zeugenanwärter." *(< 6 Punkte)*

---

## 2.4 Hinweis-Vorlesungen (9 clips: `clue-*`)

Beim Öffnen eines Hinweises (Fallakte-Ordner oder „Vorlesen"-Knopf) wird der
Hinweis vorgelesen. Der Clip enthält immer Titel + vollständigen Hinweistext
(der Text steht in [03-hinweise.md](03-hinweise.md)):

- `clue-grundloge` — Die erste Großloge (1717)
- `clue-bulle` — Die Bulle „In eminenti" (1738)
- `clue-joseph2` — Das Joseph-II-Verbot
- `clue-barruel` — Barruels dreifache Verschwörung
- `clue-robison` — Robisons „Beweise" (1797)
- `clue-humanum` — Enzyklika „Humanum genus" (1884)
- `clue-protokolle` — Die Protokolle der Weisen von Zion
- `clue-taxil` — Taxils Geständnis (1897)
- `clue-sruendebock` — Heise & Wichtl (1919): Der Sündenbock