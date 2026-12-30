#!/bin/bash
# phase_c_images.sh — RAM-Swap für "Die Verschwörung": 19 KI-Bilder via Qwen-Image-2.1-Turbo.
#
# Ablauf (1-Modell-im-RAM-Regel):
#   1. llama-server (Assistenten-Modell, Port 8080) stoppen
#   2. 19 Bilder generieren (4 Oberflächen, 5 Porträts, 9 Hinweis-Illustrationen)
#   3. llama-server wieder laden — via EXIT-Trap, passiert auch bei Abbruch/Fehler
#
# Nutzung:  nohup bash ~/games/detective-akte/build/phase_c_images.sh &
# Logs:     ~/games/detective-akte/build/phase_c.log
# Abbruch:  Vorgang beenden — der Trap lädt trotzdem das Assistenten-Modell.
set -u

PROJ="$HOME/games/detective-akte"
LOG="$PROJ/build/phase_c.log"
MFLUX="$HOME/.local/bin/mflux-generate-qwen-2.1"
MODEL_REPO="OsaurusAI/Qwen-Image-2.1-Turbo-mflux-4bit"   # non-commercial (privates Projekt)
BASE_MODEL="qwen-image-2.1-turbo"
STEPS=8
mkdir -p "$PROJ/assets/textures" "$PROJ/assets/portraits" "$PROJ/assets/clues"
: > "$LOG"

log() { echo "[$(date +%H:%M:%S)] $*" | tee -a "$LOG"; }

reload_assistant() {
  log "=== Lade Assistenten-Modell (llama-server, Port 8080) neu … ==="
  # Falls ein halbgestorbener llama-server-Prozess übrig ist: erst räumen
  # (NUR den LISTEN-Prozess killen — Clients auf :8080 sind Agent/Netzwerk!)
  local stale
  stale=$(lsof -ti :8080 -sTCP:LISTEN 2>/dev/null)
  [ -n "$stale" ] && kill $stale 2>/dev/null && sleep 2
  nohup "$HOME/start-qwen.sh" >> "$HOME/.hermes/cache/scratch/llama-reload.log" 2>&1 &
  for i in $(seq 1 48); do
    sleep 5
    if curl -s --max-time 3 http://127.0.0.1:8080/v1/models 2>/dev/null | grep -q "qwen4-35b"; then
      log "llama-server läuft wieder (Port 8080) ✓"
      return 0
    fi
  done
  log "WARNUNG: llama-server kam innerhalb von 240 s nicht zurück — manuell: ~/start-qwen.sh"
}

gen() { # gen <outfile> <width> <height> <seed> <prompt>
  local out="$1" w="$2" h="$3" seed="$4" prompt="$5"
  if [ -s "$out" ]; then log "vorhanden, überspringe: $(basename "$out")"; return 0; fi
  local t0 rc dt peak
  t0=$(date +%s)
  "$MFLUX" --model "$MODEL_REPO" --base-model "$BASE_MODEL" \
    --low-ram --vae-tiling \
    --prompt "$prompt" --width "$w" --height "$h" --steps "$STEPS" \
    --seed "$seed" --output "$out" >> "$LOG" 2>&1
  rc=$?; dt=$(( $(date +%s) - t0 ))
  if [ $rc -ne 0 ] || [ ! -s "$out" ]; then
    log "FEHLGESCHLAGEN: $(basename "$out") (rc=$rc, ${dt}s)"
    return 1
  fi
  peak=$(grep 'Peak MLX memory' "$LOG" | tail -1 | grep -o '[0-9.]* GB')
  log "OK: $(basename "$out") (${dt}s, peak=${peak:-?})"
}

# --- Gate: Assistenten-Modell entladen (Trap stellt wieder her) ----------------
trap reload_assistant EXIT
log "=== Phase C: 19 Bilder (Turbo, ${STEPS} Steps) ==="

# Startpuffer: der startende Agent-Session noch Zeit geben, ihren Turn abzuschließen,
# bevor Port 8080 (Assistenten-Inferenz) abgeschaltet wird.
sleep "${START_DELAY:-45}"

# NUR den LISTEN-Prozess killen — `lsof -ti :8080` ohne Filter listet auch
# Clients (Agent-Inferenz-Verbindungen) und würde fremde Prozesse/ den Job selbst killen!
PID8080=$(lsof -ti :8080 -sTCP:LISTEN 2>/dev/null)
if [ -n "$PID8080" ]; then
  log "Stoppe llama-server (PID $PID8080) …"
  kill $PID8080
fi
for i in $(seq 1 20); do sleep 3; lsof -ti :8080 -sTCP:LISTEN >/dev/null 2>&1 || break; done
if lsof -ti :8080 -sTCP:LISTEN >/dev/null 2>&1; then log "WARNUNG: Port 8080 (LISTEN) noch belegt — fahre trotzdem fort"; fi
sleep 5
log "Gate OK — RAM frei"

T="$PROJ/assets/textures"; P="$PROJ/assets/portraits"; C="$PROJ/assets/clues"
CLUE_STYLE="dark academia oil painting illustration, 19th century museum archive atmosphere, warm candlelight, chiaroscuro, aged paper and parchment, moody, painterly brushwork, no readable text, only suggestive blurred handwriting"
PORTRAIT_STYLE="oil painting portrait bust, 19th century dark academia style, warm candlelight from the side, dark muted background, painterly brushwork, museum quality, head and shoulders composition, no text"

# --- 4 Oberflächen-Texturen (1024×1024, seamless) ------------------------------
gen "$T/parquet.png" 1024 1024 1901 "seamless tileable texture of a herringbone parquet floor, warm honey-brown oak wood planks, 19th century European museum, perfectly flat top-down view, even diffuse lighting, no shadows, photorealistic, high detail"
gen "$T/teppich.png" 1024 1024 1902 "seamless tileable texture of an antique Persian carpet, deep crimson red field with ornate floral medallion and intricate border pattern, muted gold and midnight blue accents, worn wool fibers, flat top-down view, even lighting, no shadows"
gen "$T/vertafelung.png" 1024 1024 1903 "seamless tileable texture of dark walnut wood wall paneling, elegant 19th century library wainscoting with subtle wood grain and faint vertical panel seams, flat view, even diffuse lighting, no shadows, photorealistic"
gen "$T/pergament.png" 1024 1024 1904 "seamless tileable texture of aged parchment paper, warm cream-beige, subtle fiber structure, light foxing stains and worn edges, flat scan, even lighting, no shadows"

# --- 5 Charakter-Porträts (768×768) --------------------------------------------
gen "$P/archivar.png" 768 768 1911 "$PORTRAIT_STYLE, stern elderly male archivist with wire-rim glasses and receding hairline, dark waistcoat with old pocket watch chain, holding a leather-bound ledger, calm scholarly expression"
gen "$P/historiker.png" 768 768 1912 "$PORTRAIT_STYLE, passionate middle-aged male historian with bushy dark hair and white cravat, tweed jacket with elbow patches, serious thoughtful expression, books in background"
gen "$P/typograf.png" 768 768 1913 "$PORTRAIT_STYLE, weathered male typesetter from a 19th century print shop, ink-stained fingers, work apron, flat cap, nervous alert expression, printing workshop background"
gen "$P/zeuge.png" 768 768 1914 "$PORTRAIT_STYLE, elderly female witness with white hair in a bun and dark shawl, solemn weary expression, 1919 era clothing, dim room background"
gen "$P/detective.png" 768 768 1915 "$PORTRAIT_STYLE, 1940s noir detective in trench coat and fedora hat, hat brim casting shadow over keen eyes, warm rim light, dark office background"

# --- 9 Hinweis-Illustrationen (1024×576, 16:9) ---------------------------------
gen "$C/grundloge.png" 1024 576 1921 "$CLUE_STYLE, an old foundation scroll from 1717 London lying on a wooden desk, quill pen and red wax seal, faint masonic compass-and-square symbol, candlelight, engraved lettering suggested but blurred"
gen "$C/bulle.png" 1024 576 1922 "$CLUE_STYLE, a papal bull document from 1738 with ornate calligraphy and a large leaden papal seal (bulla) on hanging silk ribbons, candlelight glowing on parchment"
gen "$C/joseph2.png" 1024 576 1923 "$CLUE_STYLE, an imperial edict scroll from 1780s Vienna on a state desk, golden double-eagle wax seal, official ribbon, candlelight, heavy official paper"
gen "$C/barruel.png" 1024 576 1924 "$CLUE_STYLE, an open 18th century French book standing on a carved wooden lectern, dense aged typography blurred and unreadable, quill and inkwell beside it, candlelight"
gen "$C/robison.png" 1024 576 1925 "$CLUE_STYLE, a bound 1797 English book on a dark wooden table with reading spectacles and a candle beside it, aged gilt-edged pages, moody light"
gen "$C/humanum.png" 1024 576 1926 "$CLUE_STYLE, a Vatican encyclical document from 1884, formal church decree on fine parchment with crimson wax seal and gold ribbon, candlelight, ecclesiastical elegance"
gen "$C/protokolle.png" 1024 576 1927 "$CLUE_STYLE, a stack of early 1900s printed pamphlets with ominous bold display typography (blurred, unreadable) on yellowed paper, single candle on a dark table, forensic examination atmosphere"
gen "$C/taxil.png" 1024 576 1928 "$CLUE_STYLE, an 1897 newspaper page with a scandalous headline (text blurred, unreadable) beside a magnifying glass and candle on a desk, old print texture"
gen "$C/sruendebock.png" 1024 576 1929 "$CLUE_STYLE, a 1919 pamphlet and newspaper clipping about a manufactured scapegoat legend, blurred text, wartime-era yellowed paper, candlelight, dark academia still life"

log "=== Batch abgeschlossen ==="