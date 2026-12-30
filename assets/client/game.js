// game.js — Spiel-Controller: Spieler, Kamera, Interaktion, Netzwerk, State-Machine.
import * as THREE from "three";
import { CLUES, CLUE_IDS, NPCs, DIALOGS, BOARD_POS, SPAWN, CLUE_THRESHOLD, rankForPoints } from "./data.js";
import { makeCharacter, animateCharacter, makeNameTag, makeExclaim } from "./actors.js";
import * as UI from "./ui.js";

const TILT = 71 * Math.PI / 180;          // Kameraneigung (steiles Top-Down)
const PLAYER_R = 0.32;                     // Kollisionsradius
const SPEED = 3.4;                         // m/s
const NET_INTERVAL = 100;                  // ms zwischen Positionsposts

export function initGame(THREE, renderer, scene, camera, models, world, templates) {
  // ---------- Zustand ----------
  const G = {
    pid: null, color: "#e8b923", name: "Ermittler",
    phase: "explore",                       // explore | dialog | clue | board | ended
    found: new Set(),                       // team-weite Hinweise
    clueBy: {},                             // cid -> Sammler-Name
    others: {},                             // pid -> {ch, tx, tz, tyaw}
    dialog: null,                           // {npc, idx}
    moveTarget: null,
    joy: { x: 0, y: 0 },               // Joystick-Vektor von touch.js (x rechts+, y unten+)
    actKind: null,                     // Kontext der Touch-Aktions-Taste: npc|clue|board|advance|null
    zoom: 12, zoomTarget: 12,
    az: 0, azTarget: 0,
    camTarget: new THREE.Vector3(SPAWN.x, 1.1, SPAWN.z),
    camPos: new THREE.Vector3(),
    boardEndsAt: 0,
    boardAnswered: 0,
    started: false,
  };

  // ---------- Spieler ----------
  const player = makeCharacter(THREE, templates.detective, { x: SPAWN.x, z: SPAWN.z, rotY: Math.PI });
  scene.add(player.group);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.66, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  player.group.add(ring);
  const playerLight = new THREE.PointLight(0xffd9a8, 6, 7, 2);   // physikal. Licht (r160): sichtbar stronger
  playerLight.position.set(0, 1.8, 0);
  player.group.add(playerLight);

  let px = SPAWN.x, pz = SPAWN.z, yaw = Math.PI;
  let vx = 0, vz = 0;

  // ---------- NPCs ----------
  const npcChars = [];
  for (const n of NPCs) {
    const ch = makeCharacter(THREE, templates[n.id], { x: n.x, z: n.z, rotY: 0 });
    const tag = makeNameTag(THREE, n.name, n.color);
    ch.group.add(tag);
    const ex = makeExclaim(THREE);
    ch.group.add(ex);
    scene.add(ch.group);
    world.colliders.push({ x1: n.x - 0.3, z1: n.z - 0.3, x2: n.x + 0.3, z2: n.z + 0.3 });
    npcChars.push({ data: n, ch, ex, collected: false });
  }
  // Zeuge schaut zur Eingangstür
  const zeuge = npcChars.find(n => n.data.id === "zeuge");
  if (zeuge) zeuge.ch.group.rotation.y = Math.atan2(SPAWN.x - zeuge.data.x, SPAWN.z - zeuge.data.z);

  // ---------- Eingabe ----------
  const keys = new Set();
  window.addEventListener("keydown", e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === " " || k === "e") { e.preventDefault(); handleInteract(); }
    if (k === "escape") closeClue();
    if (k === "h") UI.showHelp($("help-overlay").classList.contains("hidden"));
  });
  window.addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  renderer.domElement.addEventListener("wheel", e => {
    e.preventDefault();
    G.zoomTarget = Math.min(20, Math.max(6.5, G.zoomTarget * Math.exp(e.deltaY * 0.0012)));
  }, { passive: false });

  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const clickPoint = new THREE.Vector3();
  // Kamera per Maus-Drag um den Spieler drehen; reiner Klick bleibt Bewegung/Interaktion
  let ptrDown = false, camDragging = false, downX = 0, downY = 0, lastX = 0;
  renderer.domElement.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    ptrDown = true; camDragging = false;
    downX = lastX = e.clientX; downY = e.clientY;
  });
  window.addEventListener("pointermove", e => {
    if (!ptrDown) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    if (camDragging || Math.abs(e.clientX - downX) > 6 || Math.abs(e.clientY - downY) > 6) {
      camDragging = true;
      G.azTarget -= dx * 0.005;                 // horizontal ziehen laesst die Kamera um den Spieler kreisen
    }
  });
  window.addEventListener("pointerup", e => {
    if (!ptrDown) return;
    ptrDown = false;
    const wasDrag = camDragging; camDragging = false;
    if (wasDrag) return;                        // Drag war Kameradrehen -> kein Klick
    if (G.phase === "dialog") { dialogAdvance(); return; }
    if (G.phase !== "explore") return;
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(floorPlane, clickPoint)) {
      // nicht durch Wände hindurchlaufen
      G.moveTarget = { x: clickPoint.x, z: clickPoint.z };
      UI.SFX.click();
    }
  });
  // Klick auf die Dialogleiste selbst -> weiter
  document.getElementById("dialog-bar").addEventListener("pointerdown", e => {
    e.stopPropagation();
    if (G.phase === "dialog") dialogAdvance();
  });

  // ---------- Kollision ----------
  function hits(x, z) {
    for (const c of world.colliders) {
      const cx = Math.max(c.x1, Math.min(x, c.x2));
      const cz = Math.max(c.z1, Math.min(z, c.z2));
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < PLAYER_R * PLAYER_R) return true;
    }
    return false;
  }

  function movePlayer(dt, t) {
    // Eingaberichtung (kamerarelativ)
    let ix = 0, iz = 0;
    const f = { x: -Math.sin(G.az), z: -Math.cos(G.az) };
    const r = { x: -f.z, z: f.x };
    if (keys.has("w") || keys.has("arrowup")) { ix += f.x; iz += f.z; }
    if (keys.has("s") || keys.has("arrowdown")) { ix -= f.x; iz -= f.z; }
    if (keys.has("d") || keys.has("arrowright")) { ix += r.x; iz += r.z; }
    if (keys.has("a") || keys.has("arrowleft")) { ix -= r.x; iz -= r.z; }
    let hasKeys = ix !== 0 || iz !== 0;

    // Digitaler Joystick (Touch): kamera-relativ, mit analoger Geschwindigkeit
    let joyScale = 1;
    if (!hasKeys && G.joy) {
      const jm = Math.hypot(G.joy.x, G.joy.y);
      if (jm > 0.18) {                                 // Deadzone gegen Zittern
        hasKeys = true;                                // manuelle Steuerung -> Tap-Bewegung loeschen
        let jx = f.x * -G.joy.y + r.x * G.joy.x;       // Joystick nach oben = vorwaerts
        let jz = f.z * -G.joy.y + r.z * G.joy.x;
        const jl = Math.hypot(jx, jz);
        if (jl > 1) { jx /= jl; jz /= jl; }            // Diagonal bleibt gleich schnell
        ix += jx; iz += jz;
        joyScale = Math.min(1, jm * 1.25);             // sanftes Anfahren wie am Tastatur-Gamepad
      }
    }
    if (hasKeys) G.moveTarget = null;

    let mx = 0, mz = 0;
    if (hasKeys) {
      const l = Math.hypot(ix, iz);
      mx = ix / l * joyScale; mz = iz / l * joyScale;   // Normierte Richtung mal Joystick-Neigung
    } else if (G.moveTarget) {
      const dx = G.moveTarget.x - px, dz = G.moveTarget.z - pz;
      const d = Math.hypot(dx, dz);
      if (d < 0.2) G.moveTarget = null;
      else { mx = dx / d; mz = dz / d; }
    }

    const speed = SPEED * (hasKeys || G.moveTarget ? 1 : 0);
    vx = mx * speed; vz = mz * speed;

    // Achsweise auflösen (Wand-Slide)
    let nx = px + vx * dt;
    if (!hits(nx, pz)) px = nx; else G.moveTarget = null;
    let nz = pz + vz * dt;
    if (!hits(px, nz)) pz = nz; else G.moveTarget = null;
    px = Math.max(0.45, Math.min(25.55, px));
    pz = Math.max(0.45, Math.min(15.55, pz));

    // Blickrichtung
    const moving = Math.hypot(vx, vz) > 0.1;
    if (moving) {
      const targetYaw = Math.atan2(vx, vz);
      let dy = targetYaw - yaw;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      yaw += dy * Math.min(1, dt * 10);
      if (moving) UI.SFX.step(t);
    }
    player.group.position.set(px, 0, pz);
    player.group.rotation.y = yaw;
    animateCharacter(player, t, dt, moving ? 1 : 0);
    ring.material.opacity = 0.4 + 0.15 * Math.sin(t * 2.4);
    if (moving) G.azTarget = 0;   // bei Bewegung zurueck in die Ausgangslage
    return moving;
  }

  // ---------- Interaktion ----------
  let interactTarget = null; // {type:'npc'|'clue'|'board', ref}
  function findInteract() {
    let best = null, bestD = 1e9;
    for (const n of npcChars) {
      const d = Math.hypot(n.ch.group.position.x - px, n.ch.group.position.z - pz);
      if (d < 2.4 && d < bestD) { bestD = d; best = { type: "npc", ref: n }; }
    }
    for (const cid of CLUE_IDS) {
      if (world.markers[cid].collected) continue;
      const c = CLUES[cid];
      const d = Math.hypot(c.x - px, c.z - pz);
      if (d < 1.8 && d < bestD) { bestD = d; best = { type: "clue", ref: cid }; }
    }
    {
      const d = Math.hypot(BOARD_POS.x - px, BOARD_POS.z - pz);
      if (d < 2.9 && d < bestD) { bestD = d; best = { type: "board", ref: null }; }
    }
    return best;
  }

  function handleInteract() {
    if (G.phase === "dialog") { dialogAdvance(); return; }
    if (G.phase !== "explore" || !interactTarget) return;
    UI.SFX.click();
    if (interactTarget.type === "npc") startDialog(interactTarget.ref);
    else if (interactTarget.type === "clue") collectClue(interactTarget.ref);
    else tryBoard();
  }

  // ---------- Dialog ----------
  function startDialog(npcEntry) {
    G.phase = "dialog";
    G.dialog = { npc: npcEntry, idx: 0 };
    G.zoomTarget = 5.5;
    showLine();
  }
  function showLine() {
    const n = G.dialog.npc.data;
    const line = DIALOGS[n.id][G.dialog.idx];
    UI.showDialog(n.name, line.text, line.audio, n.portrait);
    const a = new Audio(`assets/audio/${line.audio}.mp3`);
    a.play().catch(() => {});
    // Kamera schaut zum NPC
    G.camTarget.set(n.x, 1.2, n.z);
  }
  function dialogAdvance() {
    const r = UI.advanceDialog();
    if (r === "skip") return;
    const npcEntry = G.dialog.npc;
    const n = npcEntry.data;
    G.dialog.idx++;
    if (G.dialog.idx < DIALOGS[n.id].length) { showLine(); return; }
    // Dialog Ende → Hinweis des NPCs automatisch übergeben
    UI.hideDialog();
    G.phase = "explore";
    G.dialog = null;
    G.zoomTarget = 12;
    collectClue(n.clue, true);
  }

  // ---------- Hinweise ----------
  async function collectClue(cid, fromDialog = false) {
    if (G.phase === "board" || G.phase === "ended") return;
    try {
      const res = await fetch("/api/collect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pid: G.pid, clue: cid }),
      });
      const j = await res.json();
      if (!res.ok) { UI.showToast(j.err || "Hinweis konnte nicht gesichert werden.", 2600); UI.SFX.error(); return; }
      if (!j.already && !G.found.has(cid)) {
        G.found.add(cid);
        G.clueBy[cid] = G.name;
        world.collectClue(cid);
        UI.updateClueCounter(G.found.size);
        UI.updateRank(G.found.size);
        UI.showClueCard(cid, { fresh: true });
        G.phase = "clue";
        if (G.found.size === CLUE_THRESHOLD) {
          setTimeout(() => UI.showToast("Genug Beweise! Das Fallbrett in der Mitte der Halle leuchtet — geht hin!", 5000), 1400);
          UI.SFX.unlock();
        }
      } else {
        UI.showClueCard(cid, { collector: G.clueBy[cid] || "Ein anderer Ermittler" });
      }
    } catch (e) {
      UI.showToast("Verbindungsfehler beim Sichern.", 2600); UI.SFX.error();
    }
  }

  // ---------- Fallbrett ----------
  async function tryBoard() {
    if (G.found.size < CLUE_THRESHOLD) {
      UI.showToast(`Das Fallbrett ist noch gesperrt — es fehlen noch ${CLUE_THRESHOLD - G.found.size} Hinweise.`, 3200);
      UI.SFX.error();
      return;
    }
    try {
      const res = await fetch("/api/board", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pid: G.pid }),
      });
      const j = await res.json();
      if (!res.ok) { UI.showToast(j.err || "Das Brett ist nicht bereit.", 2600); UI.SFX.error(); }
      // Erfolg: Server broadcastet 'board'-Event -> öffnet das Brett
    } catch (e) { UI.SFX.error(); }
  }

  function openBoard(questions) {
    G.phase = "board";
    G.boardEndsAt = Date.now() + 90_000;
    G.boardAnswered = 0;
    G.zoomTarget = 8;
    G.camTarget.set(BOARD_POS.x, 1.4, BOARD_POS.z);
    UI.showBoard(questions, async (qi, oi) => {
      G.boardAnswered++;
      try {
        await fetch("/api/deduce", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pid: G.pid, q: qi, choice: oi }),
        });
      } catch (e) { /* Server endet per Timeout */ }
      if (G.boardAnswered >= 3) {
        UI.showToast("Alle Fragen übermittelt — warte auf die anderen Ermittler …", 4000);
      }
    });
  }

  // ---------- Netzwerk ----------
  let es = null;
  function openStream() {
    es = new EventSource(`/api/stream?pid=${G.pid}`);
    es.addEventListener("msg", e => {
      let ev; try { ev = JSON.parse(e.data); } catch { return; }
      handleEvent(ev);
    });
    es.onerror = () => { /* EventSource reconnectet automatisch */ };
  }

  function handleEvent(ev) {
    switch (ev.type) {
      case "init": {
        for (const [cid, by] of Object.entries(ev.clues)) {
          if (by) { G.found.add(cid); G.clueBy[cid] = by; world.collectClue(cid); }
        }
        UI.updateClueCounter(G.found.size);
        UI.updateRank(G.found.size);
        syncPlayers(ev.players);
        if (ev.phase === "ended") finishGame(ev);
        break;
      }
      case "joined":
        // Achtung: 'joined' trägt 'player' (Singular), nicht 'players'!
        if (ev.player) syncPlayers([ev.player]);
        break;
      case "players":
        syncPlayers(ev.players);
        break;
      case "clue": {
        G.clueBy[ev.clue] = ev.by;
        if (!G.found.has(ev.clue)) {
          G.found.add(ev.clue);
          world.collectClue(ev.clue);
          UI.updateClueCounter(G.found.size);
          UI.updateRank(G.found.size);
          if (ev.by !== G.name) UI.showToast(`${ev.by} hat "${CLUES[ev.clue].name}" gefunden (${ev.count}/${ev.total}).`, 3200);
          if (G.found.size === CLUE_THRESHOLD) {
            UI.showToast("Das Fallbrett in der Mitte der Halle leuchtet!", 4500);
            UI.SFX.unlock();
          }
        }
        break;
      }
      case "board":
        if (G.phase !== "board") openBoard(ev.questions);
        break;
      case "ended":
        finishGame(ev);
        break;
      case "left": {
        for (const [pid, o] of Object.entries(G.others)) {
          if (o.name === ev.name) { scene.remove(o.ch.group); delete G.others[pid]; }
        }
        break;
      }
      case "reset":
        location.reload();
        break;
    }
  }

  function syncPlayers(list) {
    if (!Array.isArray(list)) return; // defensiv: Event ohne Spielerliste ignorieren
    const seen = new Set();
    for (const p of list) {
      if (p.id === G.pid) continue;
      seen.add(p.id);
      let o = G.others[p.id];
      if (!o) {
        const ch = makeCharacter(THREE, templates.detective, { x: p.x, z: p.y, rotY: 0 });
        const tag = makeNameTag(THREE, p.name, p.color);
        ch.group.add(tag);
        ch.group.userData.color = p.color;
        scene.add(ch.group);
        o = G.others[p.id] = { ch, tx: p.x, tz: p.y, tyaw: 0, name: p.name };
      }
      o.tx = p.x; o.tz = p.y;
      o.tyaw = (p.dir || 0) * Math.PI / 180;
    }
    for (const [pid, o] of Object.entries(G.others)) {
      if (!seen.has(pid)) { scene.remove(o.ch.group); delete G.others[pid]; }
    }
  }

  let lastNet = 0;
  async function netHeartbeat(t) {
    if (!G.pid || t - lastNet < NET_INTERVAL / 1000) return;
    lastNet = t;
    try {
      await fetch("/api/move", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pid: G.pid, x: +px.toFixed(2), y: +pz.toFixed(2), dir: Math.round(yaw * 180 / Math.PI) }),
      });
    } catch (e) { /* Server offline */ }
  }

  // ---------- Ende / Rang ----------
  function finishGame(ev) {
    if (G.phase === "ended") return;
    G.phase = "ended";
    UI.hideDialog(); UI.hideBoard(); UI.hideClueCard();
    UI.showRank({ pid: G.pid }, ev.players, ev.total_clues, async () => {
      await fetch("/api/reset", { method: "POST" });
      location.reload();
    });
  }

  // ---------- Kamera ----------
  const desired = new THREE.Vector3();
  function updateCamera(dt) {
    // Q/E-Schwenken (E dreht nur, wenn gerade nichts zum Interagieren da ist)
    if (keys.has("q")) G.azTarget -= 1.3 * dt;
    else if (keys.has("e") && !interactTarget) G.azTarget += 1.3 * dt;
    G.azTarget = Math.max(-2.6, Math.min(2.6, G.azTarget));   // weiter schwenkbarer Bereich fuer Maus-Rotation
    G.az += (G.azTarget - G.az) * Math.min(1, dt * 6);
    G.zoom += (G.zoomTarget - G.zoom) * Math.min(1, dt * 5);

    // Ziel: Spieler (oder Dialog/Board-Kamera)
    if (G.phase === "explore" || G.phase === "clue") {
      const t = new THREE.Vector3(px, 1.1, pz);
      G.camTarget.lerp(t, Math.min(1, dt * 6));
    }
    const h = Math.cos(TILT), v = Math.sin(TILT);
    desired.set(
      G.camTarget.x + Math.sin(G.az) * h * G.zoom,
      G.camTarget.y + v * G.zoom,
      G.camTarget.z + Math.cos(G.az) * h * G.zoom);
    if (G.camPos.lengthSq() === 0) G.camPos.copy(desired);
    G.camPos.lerp(desired, Math.min(1, dt * 8));
    camera.position.copy(G.camPos);
    camera.lookAt(G.camTarget);
  }

  // ---------- Prompt ----------
  const promptEl = document.getElementById("prompt");
  const isTouchUI = () => document.body.classList.contains("touch");
  function updatePrompt() {
    // Zustand fuer die Touch-Aktions-Taste (gilt auch ausserhalb des Prompts)
    G.actKind = G.phase === "dialog" ? "advance" : (interactTarget ? interactTarget.type : null);
    if (G.phase !== "explore" || !interactTarget) { promptEl.classList.add("hidden"); return; }
    promptEl.classList.remove("hidden");
    const key = isTouchUI() ? "" : "E — ";              // auf Touch zeigt die Aktions-Taste das Kommando
    if (interactTarget.type === "npc") promptEl.textContent = `${key}Sprechen mit ${interactTarget.ref.data.name}`;
    else if (interactTarget.type === "clue") promptEl.textContent = `${key}Durchsuchen`;
    else {
      promptEl.textContent = G.found.size >= CLUE_THRESHOLD
        ? `${key}Fallbrett konsultieren`
        : `Fallbrett gesperrt (${G.found.size}/${CLUE_THRESHOLD} Hinweise)`;
    }
  }

  // Hinweis-Karte schliessen und in den Explore-Zuruecksetzen (sonst blockiert das Spiel)
  function closeClue() { UI.hideClueCard(); if (G.phase === "clue") G.phase = "explore"; }

  // ---------- Haupt-Schleife ----------
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    if (!G.started) return;

    let moving = false;
    if (G.phase === "explore") moving = movePlayer(dt, t);
    else animateCharacter(player, t, dt, 0);

    // NPCs
    for (const n of npcChars) {
      animateCharacter(n.ch, t, dt, 0, 0.6);
      const d = Math.hypot(n.ch.group.position.x - px, n.ch.group.position.z - pz);
      n.ex.visible = d < 2.4 && G.phase === "explore";
      n.ex.position.y = 2.3 + Math.sin(t * 3) * 0.06;
    }
    // Andere Spieler
    for (const o of Object.values(G.others)) {
      const dx = o.tx - o.ch.group.position.x, dz = o.tz - o.ch.group.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.02) {
        const step = Math.min(d, dt * 6);
        o.ch.group.position.x += dx / d * step;
        o.ch.group.position.z += dz / d * step;
        let dy = o.tyaw - o.ch.group.rotation.y;
        while (dy > Math.PI) dy -= 2 * Math.PI;
        while (dy < -Math.PI) dy += 2 * Math.PI;
        o.ch.group.rotation.y += dy * Math.min(1, dt * 8);
        animateCharacter(o.ch, t, dt, Math.min(1, d * 2));
      } else animateCharacter(o.ch, t, dt, 0);
    }

    interactTarget = findInteract();
    updatePrompt();
    UI.tickDialog();
    world.update(t, dt, G.found.size);
    updateCamera(dt);

    if (G.phase === "board") {
      UI.setBoardTimer((G.boardEndsAt - Date.now()) / 90_000);
    }

    UI.drawMinimap(document.getElementById("minimap"), {
      found: G.found, others: Object.values(G.others).map(o => ({ x: o.tx, z: o.tz, color: o.ch.group.userData.color || "#38bdf8" })),
      me: { x: px, z: pz, dir: yaw },
      boardUnlocked: G.found.size >= CLUE_THRESHOLD,
    });

    netHeartbeat(t);
    renderer.render(scene, camera);
  });

  // ---------- Start (nach Join) ----------
  return {
    async join(name) {
      const res = await fetch("/api/join", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.err || "Beitritt fehlgeschlagen");
      G.pid = j.pid; G.color = j.color; G.name = j.name;
      G.started = true;
      openStream();
      return j;
    },
    teleport(x, z) { px = x; pz = z; G.moveTarget = null; }, // Debug/Test
    interact() { if (G.started) handleInteract(); },          // fuer die Touch-Aktions-Taste
    closeClue,                                                 // Hinweis-Karte schliessen + Phase zuruecksetzen
    G,
  };
}

function $(id) { return document.getElementById(id); }