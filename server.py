#!/usr/bin/env python3
"""Die Verschwörung — 2D-Detective-Multiplayer. Stdlib only (http.server + SSE)."""
import json, os, queue, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

PORT = int(os.environ.get("PORT", 8792))
BASE = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE, "assets")
MAX_PLAYERS = 4
CLUE_THRESHOLD = 6
BOARD_POS = (18.9, 10.15)
SPAWN = (16.0, 14.0)
COLORS = ["#e8b923", "#38bdf8", "#f472b6", "#4ade80"]

CLUES = {
    "grundloge":  {"name": "Die erste Großloge (1717)",            "x": 2.3,  "y": 7.6},
    "bulle":      {"name": "Die Bulle 'In eminenti' (1738)",       "x": 5.3,  "y": 6.3},
    "joseph2":    {"name": "Das Joseph-II-Verbot",                 "x": 2.6,  "y": 3.2},
    "barruel":    {"name": "Barruels dreifache Verschwörung",      "x": 15.2, "y": 6.8},
    "robison":    {"name": "Robisons 'Beweise' (1797)",            "x": 18.3, "y": 5.6},
    "humanum":    {"name": "Enzyklika 'Humanum genus' (1884)",     "x": 22.2, "y": 7.2},
    "protokolle": {"name": "Die Protokolle der Weisen von Zion",   "x": 9.9,  "y": 6.9},
    "taxil":      {"name": "Taxils Geständnis (1897)",             "x": 8.3,  "y": 3.4},
    "sruendebock":{"name": "Heise & Wichtl (1919): Der Sündenbock","x": 6.2,  "y": 12.2},
}

BOARD_QUESTIONS = [
    {"q": "Was verbirgt sich hinter den 'Protokollen der Weisen von Zion'?",
     "options": ["Eine erwiesene Fälschung — Propaganda gegen Juden und Freimaurer",
                 "Ein echtes Dokument einer alten Loge",
                 "Ein Bauplan der Templer",
                 "Ein Friedensvertrag aus dem Jahr 1717"],
     "correct": 0},
    {"q": "Warum wurden Freimaurer nach 1918 zum Sündenbock gemacht?",
     "options": ["Weil sie den Versailler Frieden erfunden hatten",
                 "Um Niederlage und 'Diktatfrieden' zu erklären — es wurde ein innerer Feind gesucht",
                 "Weil sie die Sklaverei erfunden hatten",
                 "Weil sie die Illuminaten führten"],
     "correct": 1},
    {"q": "Was gestand Léo Taxil 1897?",
     "options": ["Dass er die Protokolle geschrieben hatte",
                 "Dass seine Verschwörungsgeschichten erfunden waren",
                 "Dass er selbst Freimaurer wurde",
                 "Dass alles, was er behauptete, wahr war"],
     "correct": 1},
]


def dist(ax, ay, bx, by):
    return ((ax - bx) ** 2 + (ay - by) ** 2) ** 0.5


WORLD = {
    "lock": threading.RLock(),
    "players": {},          # pid -> {id,name,color,x,y,dir,last}
    "clues": {cid: None for cid in CLUES},   # cid -> collector name or None
    "phase": "explore",     # explore | deduction | ended
    "deduction": {},        # pid -> [choice,...]
    "deduction_started": 0.0,
    "chat": [],
    "clients": [],
    "timer": None,
}


def players_snapshot():
    return [{"id": p["id"], "name": p["name"], "color": p["color"],
             "x": round(p["x"], 2), "y": round(p["y"], 2), "dir": p["dir"]}
            for p in WORLD["players"].values()]


def init_payload(pid=None):
    with WORLD["lock"]:
        you = None
        if pid and pid in WORLD["players"]:
            p = WORLD["players"][pid]
            you = {"pid": pid, "name": p["name"], "color": p["color"]}
        return {"type": "init", "you": you, "players": players_snapshot(),
                "clues": dict(WORLD["clues"]), "phase": WORLD["phase"],
                "chat": WORLD["chat"][-20:], "threshold": CLUE_THRESHOLD,
                "max_players": MAX_PLAYERS}


def broadcast(event):
    data = f"event: msg\ndata: {json.dumps(event, ensure_ascii=False)}\n\n".encode("utf-8")
    dead = []
    for q in WORLD["clients"]:
        try:
            q.put_nowait(data)
        except Exception:
            dead.append(q)
    for q in dead:
        if q in WORLD["clients"]:
            WORLD["clients"].remove(q)


def finish_deduction():
    with WORLD["lock"]:
        if WORLD["phase"] != "deduction":
            return
        WORLD["phase"] = "ended"
        if WORLD["timer"]:
            WORLD["timer"].cancel()
            WORLD["timer"] = None
        n_clues = sum(1 for v in WORLD["clues"].values() if v)
        rows = []
        for p in WORLD["players"].values():
            answers = WORLD["deduction"].get(p["id"], [])
            correct = sum(1 for i, a in enumerate(answers)
                          if i < len(BOARD_QUESTIONS) and a == BOARD_QUESTIONS[i]["correct"])
            rows.append({"id": p["id"], "name": p["name"], "color": p["color"],
                         "correct": correct, "answered": len(answers)})
        ev = {"type": "ended", "clues": n_clues, "total_clues": len(CLUES), "players": rows}
    broadcast(ev)


def schedule_deduction_timeout():
    def force():
        finish_deduction()
    t = threading.Timer(90, force)
    t.daemon = True
    with WORLD["lock"]:
        if WORLD["timer"]:
            WORLD["timer"].cancel()
        WORLD["timer"] = t
    t.start()


def deduction_complete():
    """True, wenn jeder registrierte Spieler alle Fragen beantwortet hat."""
    with WORLD["lock"]:
        if WORLD["phase"] != "deduction":
            return False
        return all(
            len(WORLD["deduction"].get(pp, [])) == len(BOARD_QUESTIONS) and
            all(a is not None for a in WORLD["deduction"].get(pp, []))
            for pp in WORLD["players"]
        )


def sweep_stale():
    while True:
        time.sleep(5)
        now = time.time()
        gone = []
        with WORLD["lock"]:
            for pid, p in list(WORLD["players"].items()):
                if now - p["last"] > 15:
                    gone.append((pid, p["name"]))
                    del WORLD["players"][pid]
        for pid, name in gone:
            broadcast({"type": "left", "name": name})
        # Wenn ein Abgemeldeter die Ablage completion blockierte: neu prüfen
        if gone and deduction_complete():
            finish_deduction()


threading.Thread(target=sweep_stale, daemon=True).start()


class Handler(BaseHTTPRequestHandler):
    server_version = "DetectiveQuiz/1.0"

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _json(self):
        n = int(self.headers.get("Content-Length", 0))
        try:
            return json.loads(self.rfile.read(n).decode("utf-8")) if n else {}
        except Exception:
            return {}

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/":
            with open(os.path.join(BASE, "index.html"), "rb") as f:
                self._send(200, f.read(), "text/html; charset=utf-8")
        elif u.path.startswith("/assets/"):
            self._send_asset(u.path)
        elif u.path == "/api/health":
            with WORLD["lock"]:
                self._send(200, json.dumps({"ok": True, "players": len(WORLD["players"]), "phase": WORLD["phase"]}))
        elif u.path == "/api/stream":
            pid = (parse_qs(u.query).get("pid") or [""])[0]
            q = queue.Queue(maxsize=300)
            WORLD["clients"].append(q)
            # state-on-connect: full snapshot immediately
            try:
                q.put_nowait(f"event: msg\ndata: {json.dumps(init_payload(pid or None), ensure_ascii=False)}\n\n".encode("utf-8"))
            except Exception:
                pass
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            try:
                while True:
                    try:
                        item = q.get(timeout=10)
                        self.wfile.write(item)
                    except queue.Empty:
                        self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
            except Exception:
                pass
            finally:
                if q in WORLD["clients"]:
                    WORLD["clients"].remove(q)
        else:
            self._send(404, json.dumps({"err": "not found"}))

    ASSET_TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                   ".webp": "image/webp", ".mp3": "audio/mpeg", ".wav": "audio/wav",
                   ".ogg": "audio/ogg", ".json": "application/json",
                   ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
                   ".html": "text/html; charset=utf-8",
                   ".glb": "model/gltf-binary", ".gltf": "model/gltf+json",
                   ".bin": "application/octet-stream"}

    def _send_asset(self, path):
        # nur Dateien unter BASE/assets ausliefern (kein Pfad-Ausbruch)
        rel = os.path.normpath(path[len("/assets/"):])
        if rel.startswith("..") or os.path.isabs(rel):
            self._send(403, json.dumps({"err": "forbidden"})); return
        full = os.path.join(BASE, "assets", rel)
        if not os.path.isfile(full):
            self._send(404, json.dumps({"err": "not found"})); return
        ext = os.path.splitext(full)[1].lower()
        ct = self.ASSET_TYPES.get(ext, "application/octet-stream")
        try:
            data = open(full, "rb").read()
        except OSError:
            self._send(404, json.dumps({"err": "not found"})); return
        self.send_response(200)
        self.send_header("Content-Type", ct)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")  # Dev: immer frisch, damit Textur-/Asset-Änderungen sofort greifen
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_POST(self):
        u = urlparse(self.path)
        body = self._json()

        if u.path == "/api/join":
            name = (body.get("name") or "?").strip()[:20] or "?"
            old_pid = body.get("pid")
            with WORLD["lock"]:
                if old_pid and old_pid in WORLD["players"]:
                    p = WORLD["players"][old_pid]
                    p["name"] = name
                    p["last"] = time.time()
                    pid = old_pid
                    color = p["color"]
                else:
                    if len(WORLD["players"]) >= MAX_PLAYERS:
                        self._send(403, json.dumps({"err": "Versammelt sind bereits 4 Ermittler. Später wieder versuchen!"}))
                        return
                    used = {p["color"] for p in WORLD["players"].values()}
                    color = next((c for c in COLORS if c not in used), COLORS[0])
                    pid = uuid.uuid4().hex[:8]
                    WORLD["players"][pid] = {"id": pid, "name": name, "color": color,
                                             "x": SPAWN[0], "y": SPAWN[1], "dir": 0, "last": time.time()}
            broadcast({"type": "joined", "player": players_snapshot()[-1]})
            broadcast({"type": "players", "players": players_snapshot()})
            self._send(200, json.dumps({"pid": pid, "color": color, "name": name}))

        elif u.path == "/api/move":
            pid = body.get("pid")
            with WORLD["lock"]:
                p = WORLD["players"].get(pid)
                if not p:
                    self._send(403, json.dumps({"err": "nicht im Spiel"}))
                    return
                try:
                    x = max(0.5, min(39.5, float(body.get("x", p["x"]))))
                    y = max(0.5, min(23.5, float(body.get("y", p["y"]))))
                except (TypeError, ValueError):
                    x, y = p["x"], p["y"]
                p["x"], p["y"] = x, y
                if isinstance(body.get("dir"), int):
                    p["dir"] = body["dir"]
                p["last"] = time.time()
            broadcast({"type": "players", "players": players_snapshot()})
            self._send(200, json.dumps({"ok": True}))

        elif u.path == "/api/collect":
            pid = body.get("pid")
            cid = body.get("clue")
            with WORLD["lock"]:
                p = WORLD["players"].get(pid)
                if not p:
                    self._send(403, json.dumps({"err": "nicht im Spiel"}))
                    return
                if cid not in CLUES:
                    self._send(400, json.dumps({"err": "unbekannter Hinweis"}))
                    return
                c = CLUES[cid]
                if dist(p["x"], p["y"], c["x"], c["y"]) > 3.0:
                    self._send(400, json.dumps({"err": "zu weit entfernt"}))
                    return
                already = WORLD["clues"][cid] is not None
                if not already:
                    WORLD["clues"][cid] = p["name"]
            if not already:
                n = sum(1 for v in WORLD["clues"].values() if v)
                broadcast({"type": "clue", "clue": cid, "by": p["name"], "count": n, "total": len(CLUES)})
            self._send(200, json.dumps({"ok": True, "already": already}))

        elif u.path == "/api/board":
            pid = body.get("pid")
            with WORLD["lock"]:
                p = WORLD["players"].get(pid)
                if not p:
                    self._send(403, json.dumps({"err": "nicht im Spiel"}))
                    return
                if dist(p["x"], p["y"], BOARD_POS[0], BOARD_POS[1]) > 4.0:
                    self._send(400, json.dumps({"err": "zu weit vom Brett entfernt"}))
                    return
                if WORLD["phase"] != "explore":
                    self._send(400, json.dumps({"err": "das Brett ist bereits beschäftigt"}))
                    return
                n = sum(1 for v in WORLD["clues"].values() if v)
                if n < CLUE_THRESHOLD:
                    self._send(400, json.dumps({"err": f"es fehlen noch Hinweise ({n}/{CLUE_THRESHOLD} gesammelt)"}))
                    return
            with WORLD["lock"]:
                WORLD["phase"] = "deduction"
                WORLD["deduction"] = {}
                WORLD["deduction_started"] = time.time()
            broadcast({"type": "board", "questions": BOARD_QUESTIONS, "threshold": CLUE_THRESHOLD})
            schedule_deduction_timeout()
            self._send(200, json.dumps({"ok": True}))

        elif u.path == "/api/deduce":
            pid = body.get("pid")
            qi = body.get("q")
            choice = body.get("choice")
            with WORLD["lock"]:
                if WORLD["phase"] != "deduction":
                    self._send(400, json.dumps({"err": "keine Ablage aktiv"}))
                    return
                p = WORLD["players"].get(pid)
                if not p:
                    self._send(403, json.dumps({"err": "nicht im Spiel"}))
                    return
                if not (isinstance(qi, int) and 0 <= qi < len(BOARD_QUESTIONS)):
                    self._send(400, json.dumps({"err": "ungültige Frage"}))
                    return
                if not (isinstance(choice, int) and 0 <= choice < 4):
                    self._send(400, json.dumps({"err": "ungültige Antwort"}))
                    return
                answers = WORLD["deduction"].setdefault(pid, [])
                while len(answers) <= qi:
                    answers.append(None)
                if answers[qi] is not None:
                    self._send(400, json.dumps({"err": "dort schon geantwortet"}))
                    return
                answers[qi] = choice
                # Ende erst, wenn ALLE Spieler ALLE Fragen beantwortet haben
                everyone = all(
                    len(WORLD["deduction"].get(pp, [])) == len(BOARD_QUESTIONS) and
                    all(a is not None for a in WORLD["deduction"].get(pp, []))
                    for pp in WORLD["players"]
                )
            if everyone:
                finish_deduction()
            self._send(200, json.dumps({"ok": True}))

        elif u.path == "/api/chat":
            pid = body.get("pid")
            text = str(body.get("text", ""))[:120].strip()
            with WORLD["lock"]:
                p = WORLD["players"].get(pid)
                if not p:
                    self._send(403, json.dumps({"err": "nicht im Spiel"}))
                    return
                if not text:
                    self._send(400, json.dumps({"err": "leere Nachricht"}))
                    return
                msg = {"name": p["name"], "color": p["color"], "text": text, "t": time.time()}
                WORLD["chat"].append(msg)
                WORLD["chat"] = WORLD["chat"][-30:]
            broadcast({"type": "chat", "msg": msg})
            self._send(200, json.dumps({"ok": True}))

        elif u.path == "/api/reset":
            with WORLD["lock"]:
                if WORLD["timer"]:
                    WORLD["timer"].cancel()
                    WORLD["timer"] = None
                WORLD["phase"] = "explore"
                WORLD["clues"] = {cid: None for cid in CLUES}
                WORLD["deduction"] = {}
                for p in WORLD["players"].values():
                    p["x"], p["y"], p["dir"] = SPAWN[0], SPAWN[1], 0
            broadcast({"type": "reset", "players": players_snapshot()})
            self._send(200, json.dumps({"ok": True}))

        else:
            self._send(404, json.dumps({"err": "not found"}))


def main():
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Detective-World läuft auf http://0.0.0.0:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
