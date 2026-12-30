#!/usr/bin/env python3
"""E2E-Test für 'Die Verschwörung' — Server-API + statische Assets.

Voraussetzung: server.py läuft (Default http://127.0.0.1:8792).
Nutzung:       python3 test_e2e.py [BASE_URL]
"""
import json
import sys
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8792").rstrip("/")

# Mustervereinbarung mit server.py (CLUES/BOARD_QUESTIONS) — nur für den Test gespiegelt.
CLUE_POS = {
    "grundloge": (2.3, 7.6), "bulle": (5.3, 6.3), "joseph2": (2.6, 3.2),
    "barruel": (15.2, 6.8), "robison": (18.3, 5.6), "humanum": (22.2, 7.2),
    "protokolle": (9.9, 6.9), "taxil": (8.3, 3.4), "sruendebock": (6.2, 12.2),
}
BOARD_POS = (18.9, 10.15)
CORRECT = [0, 1, 1]  # BOARD_QUESTIONS[*]["correct"]

_passed = failed = 0


def check(name, cond, detail=""):
    global _passed, failed
    if cond:
        _passed += 1
        print(f"  ✓ {name}")
    else:
        failed += 1
        print(f"  ✗ {name}  {detail}")


def req(method, path, body=None, raw=False):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method,
                               headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=10) as resp:
            payload = resp.read()
            ct = resp.headers.get("Content-Type", "")
            return resp.status, (payload if raw else json.loads(payload)), ct
    except urllib.error.HTTPError as e:
        payload = e.read()
        try:
            return e.code, json.loads(payload), e.headers.get("Content-Type", "")
        except Exception:
            return e.code, payload, e.headers.get("Content-Type", "")


def post(path, body):
    return req("POST", path, body)


def main():
    print(f"E2E-Test gegen {BASE}")

    # --- 1. Health & statische Assets -------------------------------------
    print("\n[1] Health & Auslieferung")
    st, j, _ = req("GET", "/api/health")
    check("GET /api/health -> 200", st == 200, f"status={st}")
    # Welt für den Test in einen definierten Zustand bringen (Phase=explore, clues leer)
    post("/api/reset", {})

    st, body, ct = req("GET", "/", raw=True)
    check("GET / liefert index.html", st == 200 and b"<title" in body, f"status={st}")

    st, body, ct = req("GET", "/assets/client/main.js", raw=True)
    check("JS wird als text/javascript ausgeliefert",
          st == 200 and "javascript" in ct, f"status={st} ct={ct}")

    st, body, ct = req("GET", "/assets/models/characters/detective.glb", raw=True)
    check("GLB wird als model/gltf-binary ausgeliefert",
          st == 200 and "gltf-binary" in ct, f"status={st} ct={ct}")

    st, body, ct = req("GET", "/assets/audio/archivar-0.mp3", raw=True)
    check("MP3-Assets erreichbar", st == 200 and len(body) > 0, f"status={st}")

    # --- 2. Join -----------------------------------------------------------
    print("\n[2] Beitritt")
    st, j, _ = post("/api/join", {"name": "E2E-Tester"})
    if st == 403:
        # Welt womöglich voll (andere aktive Spieler) — Sweep entfernt Inaktive nach 15 s.
        print("  (Welt voll — warte auf Sweep und versuche erneut …)")
        import time as _t
        _t.sleep(16)
        st, j, _ = post("/api/join", {"name": "E2E-Tester"})
    check("Join liefert pid+color", st == 200 and j.get("pid") and j.get("color"), str(j))
    pid = j.get("pid")

    # --- 3. Bewegung -------------------------------------------------------
    print("\n[3] Bewegung")
    st, j, _ = post("/api/move", {"pid": pid, "x": 16.0, "y": 14.0, "dir": 180})
    check("Move akzeptiert", st == 200 and j.get("ok"), str(j))
    st, j, _ = post("/api/move", {"pid": "gibtsnicht", "x": 1, "y": 1})
    check("Move mit fremder pid -> 403", st == 403, f"status={st}")

    # --- 4. Hinweise: Nähe-Prüfung ----------------------------------------
    print("\n[4] Hinweise")
    st, j, _ = post("/api/collect", {"pid": pid, "clue": "grundloge"})  # weit weg (Spawn)
    check("Collect in großer Ferne -> 400", st == 400, f"status={st}")
    st, j, _ = post("/api/collect", {"pid": pid, "clue": "gibtsnicht"})
    check("Unbekannter Hinweis -> 400", st == 400, f"status={st}")

    for cid, (x, y) in CLUE_POS.items():
        post("/api/move", {"pid": pid, "x": x + 0.4, "y": y + 0.4})
        st, j, _ = post("/api/collect", {"pid": pid, "clue": cid})
        if not (st == 200 and j.get("ok")):
            check(f"Collect {cid}", False, f"status={st} {j}")
            break
    else:
        check("Alle 9 Hinweise einsammelbar (jeweils in der Nähe)", True)

    post("/api/move", {"pid": pid, "x": 5.7, "y": 6.7})  # nah an 'bulle' (5.3/6.3)
    st, j, _ = post("/api/collect", {"pid": pid, "clue": "bulle"})  # schon eingesammelt
    check("Doppel-Collect meldet 'already'", st == 200 and j.get("already") is True, str(j))

    # --- 5. Fallbrett ------------------------------------------------------
    print("\n[5] Fallbrett")
    st, j, _ = post("/api/board", {"pid": pid})  # weit vom Brett weg
    check("Board aus der Ferne -> 400", st == 400, f"status={st}")

    post("/api/move", {"pid": pid, "x": BOARD_POS[0], "y": BOARD_POS[1] + 1.5})
    st, j, _ = post("/api/board", {"pid": pid})
    check("Board mit 9 Hinweisen öffnet (Deduktion)", st == 200 and j.get("ok"), str(j))
    st, j, _ = post("/api/board", {"pid": pid})
    check("Board doppelt -> 400 (bereits beschäftigt)", st == 400, f"status={st}")

    # --- 6. Deduktion ------------------------------------------------------
    print("\n[6] Deduktion")
    st, j, _ = post("/api/deduce", {"pid": pid, "q": 9, "choice": 0})
    check("Ungültige Frage -> 400", st == 400, f"status={st}")
    for qi in range(3):
        st, j, _ = post("/api/deduce", {"pid": pid, "q": qi, "choice": CORRECT[qi]})
        if st != 200:
            check(f"Deduce q{qi}", False, f"status={st} {j}")
    st, j, _ = post("/api/deduce", {"pid": pid, "q": 0, "choice": 1})
    check("Doppelantwort -> 400", st == 400, f"status={st}")

    # Ende, wenn alle geantwortet haben (hier: 1 Spieler)
    st, body, _ = req("GET", "/api/health")
    ended = False
    if isinstance(body, dict):
        ended = body.get("phase") == "ended"
    if not ended:
        # Health enthält ggf. keine Phase — dann über Stream/Reset-Logik prüfen:
        check("Phase 'ended' nach letzten Antworten", False, f"health={body}")
    else:
        check("Phase 'ended' nach letzten Antworten", True)

    # --- 7. Chat & Reset ---------------------------------------------------
    print("\n[7] Chat & Reset")
    st, j, _ = post("/api/chat", {"pid": pid, "text": "Testnachricht"})
    check("Chat akzeptiert", st == 200 and j.get("ok"), str(j))
    st, j, _ = post("/api/chat", {"pid": pid, "text": ""})
    check("Leerer Chat -> 400", st == 400, f"status={st}")

    st, j, _ = post("/api/reset", {})
    check("Reset akzeptiert", st == 200 and j.get("ok"), str(j))
    st, j, _ = post("/api/collect", {"pid": pid, "clue": "bulle"})
    post("/api/move", {"pid": pid, "x": 5.7, "y": 6.7})
    st, j, _ = post("/api/collect", {"pid": pid, "clue": "bulle"})
    check("Nach Reset erneut einsammelbar", st == 200 and j.get("already") is False, str(j))

    # --- Fazit -------------------------------------------------------------
    print(f"\n{_passed} bestanden, {failed} fehlgeschlagen.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())