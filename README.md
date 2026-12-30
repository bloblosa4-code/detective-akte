# Die Verschwörung — 3D-Detective-Multiplayer

Ein echtes Browser-Spiel (keine Quiz-Show): Man schlüpft in einen **Detektiv** in einer
3D-Top-Down-Welt (ein Museum der Verschwörung), erkundet vier Räume, spricht mit
**NPC-Zeugen**, sammelt Hinweise aus drei Jahrhunderten Freimaurer-/Illuminaten-Geschichte
und löst am **Fallbrett** zum Abschluss drei Deduktionsfragen.

Stoff: Helmut Reinalter, „Illuminaten-Freimaurer — Das Imperium schlägt zurück",
ZEIT Geschichte 3/2020.

## Starten

```bash
python3 ~/games/detective-akte/server.py
```

Dann im Browser öffnen: **http://localhost:8792**
(Andere Geräte im selben WLAN: http://<MAC-IP>:8792)

## Spielablauf

1. **Beitreten** — Name eingeben (bis zu 4 Ermittler, jeder mit eigener Farbe).
2. **Erkunden** — WASD/Pfeile laufen, Klick auf den Boden = dorthin gehen,
   Q/E = Kamera schwenken, Mausrad = Zoom. Vier Räume: Archiv, Leseraal,
   Druckerei-Werkstatt, Eingangshalle.
3. **Ermitteln** — Mit den 4 Zeugen-NPCs sprechen (goldene „!"-Blasen, E bzw. Leertaste)
   und 9 Hinweis-Objekte (gold umrandete Lupen) untersuchen. Jeder Gesprächs-/Fund-Text
   erklärt einen echten historischen Punkt (Großloge 1717, Bulle 1738, Barruel 1797,
   Protokolle-Fälschung, Taxil-Geständnis 1897, Heise & Wichtl 1919 …).
4. **Fallbrett** — Ab 6 gesammelten Hinweisen leuchtet das Fallbrett in der Eingangshalle.
   Interagieren startet die gemeinsame **Ablage**: 3 Multiple-Choice-Fragen, alle Spieler
   antworten, danach Rangfolge (Zeugenanwärter / Junior-Detektiv / Chef-Ermittler /
   Legende der Aufklärung).
5. **Neue Ermittlung** — Nach Ende kann jeder einen Reset starten.

## Technik

- **Client:** Three.js 0.160 (lokal gebündelt unter `assets/vendor/`, kein CDN),
  ES-Module unter `assets/client/`:
  - `data.js` — alle Spieldaten (Hinweise, Dialoge, Ränge; wörtlich aus `dokumentation/`)
  - `world.js` — prozedurale Welt: Böden, Wände, Requisiten, Licht, Hinweis-Marker, Fallbrett
  - `actors.js` — Low-Poly-Charaktere aus GLB, Pivot-Animation (Laufen/Idle)
  - `ui.js` — HUD, Dialogleiste (Typewriter), Hinweis-Karten, Fallbrett, Rang-Screen,
    Minimap, WebAudio-SFX (synthetisiert, keine Sounddateien)
  - `game.js` — Spielzustand, Kamera (Top-Down ~71°, Smooth Follow), Kollision,
    Netz-Sync (~100 ms Heartbeat, SSE-Events)
  - `main.js` — Boot: Renderer, Modell-Loads, Weltbau
- **Server:** reine Python-Stdlib (`http.server` + SSE) — keine Abhängigkeiten.
  `server.py`: Raum-State (Spieler, Hinweise, Phase, Chat), SSE-Stream,
  REST (`/api/join`, `/api/move`, `/api/collect`, `/api/board`, `/api/deduce`,
  `/api/chat`, `/api/reset`, `/api/health`).
- **Multiplayer:** Positionen alle ~100 ms an den Server; andere Spieler interpoliert.
  Inaktive Spieler (>15 s) werden gesweept. Port **8792**.
- **Audio:** 32 fertige Sprach-Clips (`assets/audio/*.mp3`, 4:53 min Sprechzeit) für
  Dialoge, Hinweise und Ränge.

## 3D-Assets (Blender)

Alle Charakter- und Requisiten-Modelle werden deterministisch per Skript exportiert:

```bash
blender --background --python build/build_3d_assets.py
```

Ergebnis: `assets/models/characters/*.glb` (5 Figuren mit Animations-Pivots
`legL/legR/armL/armR/head/body`) und `assets/models/props/*.glb` (22 Requisiten).
Normen: Origin am Boden zentriert, 1 Einheit = 1 Meter.

## KI-Bilder (optional, Phase C)

Das Spiel läuft vollständig mit prozeduralen Texturen und Fallback-Porträts.
Für die Premium-Version (Qwen-Image-2.1-Turbo, ~2 min/Bild, Non-Commercial):

```bash
bash build/phase_c_images.sh
```

Hält sich an die 1-Modell-im-RAM-Regel: entlädt llama-server (Port 8080),
generiert 19 Bilder (4 Oberflächen, 5 Porträts, 9 Hinweis-Illustrationen),
lädt llama-server über einen EXIT-Trap wieder (passiert auch bei Abbruch).
Ergebnisse: `assets/textures/*.png`, `assets/portraits/*.png`, `assets/clues/*.png`.
Der Client nutzt sie automatisch (Fallback bleibt erhalten). Logs: `build/phase_c.log`.

## Testen

```bash
python3 ~/games/detective-akte/test_e2e.py
```

Deckt ab: Health, Asset-Auslieferung (MIME-Typen), Join, Bewegung, Hinweissammeln
inkl. Distanz-Check, Fallbrett-Schwelle, Ablage mit allen Antworten, Chat, Reset.

## Dokumentation

Vollständige Referenz unter `dokumentation/`:

- `dokumentation/README.md` — Übersicht & Inhaltsverzeichnis
- `dokumentation/01-spielkonzept.md` — Prämisse, Räume, Charaktere, Ablauf, Ränge
- `dokumentation/02-dialoge.md` — alle 16 Zeugen-Dialoge, 3 Fallbrett-Fragen, 4 Rang-Ansagen (wörtlich)
- `dokumentation/03-hinweise.md` — alle 9 Hinweise mit historischem Hintergrund + Zeitleiste
- `dokumentation/04-audio-uebersicht.md` — alle 32 Sprach-Clips (Zuordnung, Laufzeit, Größe)