// ui.js — HUD, Dialog, Akte, Fallbrett, Rang-Screen, Minimap, Toasts, SFX.
import { CLUES, CLUE_IDS, NPCs, ROOMS, DOORS, BOARD_POS, CLUE_THRESHOLD, rankForPoints } from "./data.js";

const $ = (id) => document.getElementById(id);

// ============ SFX (WebAudio, prozedural) ============
const SFX = (() => {
  let ctx = null, master = null, muted = false, lastStep = 0;
  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return !muted;
  }
  // iOS/Safari lassen HTML-Audio erst zu, wenn einmal in einer echten Nutzeraktion
  // gespielt wurde. Ein winziger stiller Clip im ersten Klick aktiviert das dauerhaft.
  let mediaUnlocked = false;
  function silentWavUri() {
    const sr = 8000, n = Math.floor(sr * 0.1);           // 0.1 s Stille
    const buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    const ws = (o, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
    ws(0, "RIFF"); dv.setUint32(4, 36 + n * 2, true); ws(8, "WAVE"); ws(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    ws(36, "data"); dv.setUint32(40, n * 2, true);       // Nutzdaten bleiben null = Stille
    return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  }
  function unlockMedia() {
    ensure();                                            // WebAudio-Context im Gestus fortsetzen …
    if (mediaUnlocked) return;
    mediaUnlocked = true;
    try { const a = new Audio(silentWavUri()); a.play().catch(() => {}); } catch (_) {}  // … und HTML-Audio freispielen
  }
  function tone(freq, t0, dur, type = "sine", vol = 0.2, glide = 0) {
    if (!ensure()) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime + t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, ctx.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, ctx.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + dur);
    o.connect(g); g.connect(master);
    o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + dur + 0.05);
  }
  function noise(t0, dur, vol = 0.08, hp = 800) {
    if (!ensure()) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master);
    s.start(ctx.currentTime + t0);
  }
  return {
    step(now) { if (now - lastStep > 0.27) { lastStep = now; noise(0, 0.07, 0.05, 300); } },
    click() { tone(880, 0, 0.06, "triangle", 0.12); },
    chime() { tone(1046, 0, 0.12, "sine", 0.14); tone(1318, 0.08, 0.18, "sine", 0.12); },
    error() { tone(160, 0, 0.25, "sawtooth", 0.1, 110); },
    clue() { [659, 830, 988, 1318].forEach((f, i) => tone(f, i * 0.09, 0.16, "triangle", 0.16)); },
    unlock() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.15)); },
    boardOpen() { tone(220, 0, 0.5, "sawtooth", 0.06, 440); tone(440, 0.15, 0.4, "triangle", 0.1); },
    rank() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.34, "triangle", 0.16)); },
    unlockMedia,
    toggle() { muted = !muted; return !muted; },
    get muted() { return muted; },
  };
})();

// ============ Porträts (Fallback prozedural) ============
function fallbackPortrait(id) {
  const c = document.createElement("canvas"); c.width = 96; c.height = 96;
  const g = c.getContext("2d");
  const npc = NPCs.find(n => n.id === id) || { color: "#c084fc", name: "?" };
  const grad = g.createRadialGradient(48, 40, 8, 48, 48, 60);
  grad.addColorStop(0, "#3a2c20"); grad.addColorStop(1, "#171009");
  g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
  // Schultern
  g.fillStyle = npc.color; g.globalAlpha = 0.85;
  g.beginPath(); g.ellipse(48, 92, 34, 26, 0, Math.PI, 0); g.fill();
  g.globalAlpha = 1;
  // Kopf
  g.fillStyle = "#e8c49a";
  g.beginPath(); g.arc(48, 44, 20, 0, Math.PI * 2); g.fill();
  // Hut/Mütze je Rolle
  g.fillStyle = "#2a1c10";
  if (id === "archivar") { g.fillRect(24, 26, 48, 6); g.fillRect(34, 12, 28, 16); }        // Zylinder
  else if (id === "typograf") { g.fillRect(28, 24, 40, 8); g.fillRect(36, 16, 24, 10); }    // Schiffermütze
  else if (id === "zeuge") { g.beginPath(); g.arc(48, 30, 20, Math.PI, 0); g.fill(); }     // Kopfbedeckung
  else { g.fillRect(26, 28, 44, 5); g.fillRect(32, 18, 32, 12); }                          // Historiker-Hut
  // Augen
  g.fillStyle = "#1a1208";
  g.fillRect(40, 42, 4, 4); g.fillRect(54, 42, 4, 4);
  // Brillanz bei Gelehrten
  if (id === "archivar" || id === "historiker" || id === "zeuge") {
    g.strokeStyle = "#d4af37"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(42, 44, 6, 0, Math.PI * 2); g.arc(56, 44, 6, 0, Math.PI * 2); g.stroke();
  }
  return c.toDataURL();
}

// ============ Toasts ============
export function showToast(text, ms = 3200, cls = "") {
  const box = $("toasts");
  const el = document.createElement("div");
  el.className = `toast ${cls}`;
  el.textContent = text;
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 400); }, ms);
}

// ============ Ladebildschirm ============
export function setLoadProgress(pct, label) {
  $("join-bar-fill").style.width = Math.round(pct * 100) + "%";
  if (label) $("join-status").textContent = label;
}
export function showJoinScreen(onStart) {
  $("join-screen").classList.remove("hidden");
  $("join-start").onclick = () => {
    const name = ($("join-name").value || "").trim() || "Ermittler";
    SFX.unlockMedia();                                   // iOS: Audio im ersten Klick-Gestus freischalten (im SFX-Objekt exported!)
    SFX.click();
    onStart(name);
  };
  $("join-name").addEventListener("keydown", e => { if (e.key === "Enter") $("join-start").click(); });
}
export function hideJoinScreen() { $("join-screen").classList.add("hidden"); }

// ============ HUD ============
export function updateClueCounter(n) {
  $("clue-counter").textContent = `CLUES: ${n}/9`;
  $("clue-counter").classList.toggle("ready", n >= CLUE_THRESHOLD);
}
export function updateRank(points) {
  const r = rankForPoints(points);
  $("rank-name").textContent = r.name.toUpperCase();
  $("rank-fill").style.width = Math.min(100, (points / 12) * 100) + "%";
  return r;
}

// ============ Dialog-Leiste ============
let dialogState = null;
export function showDialog(speakerName, text, audioKey, portraitId) {
  const bar = $("dialog-bar");
  bar.classList.remove("hidden");
  $("dialog-name").textContent = speakerName;
  // Portrait: Qwen-Bild wenn vorhanden, sonst Fallback
  const img = $("dialog-portrait");
  const trySrc = `assets/portraits/${portraitId}.png`;
  img.src = trySrc;
  img.onerror = () => { img.onerror = null; img.src = fallbackPortrait(portraitId); };
  // Typewriter
  dialogState = { full: text, shown: 0, done: false, t: performance.now() };
  $("dialog-text").textContent = "";
  return dialogState;
}
export function tickDialog() {
  if (!dialogState || dialogState.done) return;
  const elapsed = (performance.now() - dialogState.t) / 1000;
  const n = Math.floor(elapsed * 42); // ~42 Zeichen/s
  if (n >= dialogState.full.length) { dialogState.shown = dialogState.full.length; dialogState.done = true; }
  else dialogState.shown = n;
  $("dialog-text").textContent = dialogState.full.slice(0, dialogState.shown) + (dialogState.done ? "" : "▌");
}
export function advanceDialog() {
  if (!dialogState) return null;
  if (!dialogState.done) { // erst Text aufdecken, dann weiter
    dialogState.done = true;
    dialogState.shown = dialogState.full.length;
    $("dialog-text").textContent = dialogState.full;
    return "skip";
  }
  return "next";
}
export function hideDialog() {
  dialogState = null;
  $("dialog-bar").classList.add("hidden");
}

// ============ Hinweis-Karte ============
let clueAudio = null;
export function showClueCard(cid, { fresh, collector } = {}) {
  const c = CLUES[cid];
  const card = $("clue-card");
  card.classList.remove("hidden");
  $("clue-title").textContent = c.name;
  $("clue-text").textContent = c.text;
  const img = $("clue-img");
  img.src = `assets/clues/${cid}.png`;
  img.onerror = () => { img.onerror = null; img.removeAttribute("src"); };
  const btn = $("clue-audio-btn");
  btn.onclick = () => playClueAudio(cid);
  if (fresh) {
    SFX.clue();
    playClueAudio(cid);
  } else if (collector) {
    showToast(`${collector} hat "${c.name}" bereits gefunden.`, 3000);
  }
}
export function hideClueCard() {
  $("clue-card").classList.add("hidden");
  if (clueAudio) { clueAudio.pause(); clueAudio = null; }
}
export function playClueAudio(cid) {
  if (clueAudio) clueAudio.pause();
  clueAudio = new Audio(`assets/audio/clue-${cid}.mp3`);
  clueAudio.play().catch(() => {});
}

// ============ Detektiv-Akte ============
export function showAkte(found) {
  const grid = $("akte-grid");
  grid.innerHTML = "";
  for (const cid of CLUE_IDS) {
    const c = CLUES[cid];
    const slot = document.createElement("div");
    if (found.has(cid)) {
      slot.className = "akte-slot found";
      slot.innerHTML = `<div class="akte-num">${CLUE_IDS.indexOf(cid) + 1}</div>
        <div class="akte-name">${c.name}</div>
        <div class="akte-text">${c.text}</div>`;
    } else {
      slot.className = "akte-slot locked";
      slot.innerHTML = `<div class="akte-num">?</div><div class="akte-name">— noch nicht gefunden —</div>`;
    }
    grid.appendChild(slot);
  }
  $("akte-overlay").classList.remove("hidden");
}

// ============ Fallbrett ============
export function showBoard(questions, onAnswer) {
  const box = $("board-questions");
  box.innerHTML = "";
  questions.forEach((q, qi) => {
    const block = document.createElement("div");
    block.className = "board-q";
    block.innerHTML = `<div class="board-qtext">${qi + 1}. ${q.q}</div>`;
    const opts = document.createElement("div");
    opts.className = "board-options";
    q.options.forEach((opt, oi) => {
      const b = document.createElement("button");
      b.className = "board-opt";
      b.textContent = opt;
      b.onclick = () => {
        if (block.dataset.done) return;
        block.dataset.done = "1";
        opts.querySelectorAll("button").forEach(x => x.disabled = true);
        b.classList.add("picked");
        SFX.click();
        onAnswer(qi, oi);
      };
      opts.appendChild(b);
    });
    block.appendChild(opts);
    box.appendChild(block);
  });
  $("board-overlay").classList.remove("hidden");
  SFX.boardOpen();
}
export function setBoardTimer(fraction) {
  $("board-timer-fill").style.width = Math.max(0, fraction * 100) + "%";
}
export function hideBoard() { $("board-overlay").classList.add("hidden"); }

// ============ Rang-Screen ============
export function showRank(you, rows, totalClues, onReset) {
  const correct = rows.find(r => r.id === you.pid)?.correct ?? 0;
  const points = totalClues + correct;
  const rank = rankForPoints(points);
  $("rank-title").textContent = rank.name.toUpperCase();
  $("rank-sub").textContent = `${totalClues}/9 Hinweise + ${correct}/3 richtige Antworten = ${points} Punkte`;
  $("rank-list").innerHTML = rows
    .sort((a, b) => b.correct - a.correct)
    .map(r => `<div class="rank-row${r.id === you.pid ? " me" : ""}">
        <span class="rank-dot" style="background:${r.color}"></span>
        <span class="rank-pname">${r.name}</span>
        <span class="rank-pcorrect">${r.correct}/3 ✓</span></div>`).join("");
  $("rank-overlay").classList.remove("hidden");
  SFX.rank();
  const audio = new Audio(`assets/audio/${rank.audio}.mp3`);
  audio.play().catch(() => {});
  $("rank-reset").onclick = () => { SFX.click(); onReset(); };
}
export function hideRank() { $("rank-overlay").classList.add("hidden"); }

// ============ Hilfe ============
export function showHelp(v) { $("help-overlay").classList.toggle("hidden", !v); }

// ============ Minimap ============
export function drawMinimap(canvas, state) {
  const g = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const sx = W / 26, sz = H / 16;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(20,14,8,0.85)";
  g.fillRect(0, 0, W, H);
  // Räume
  for (const key of Object.keys(ROOMS)) {
    const r = ROOMS[key];
    g.fillStyle = "rgba(90,64,38,0.5)";
    g.fillRect(r.x1 * sx, r.z1 * sz, (r.x2 - r.x1) * sx, (r.z2 - r.z1) * sz);
  }
  // Wände (Querverlauf z=9.5 mit Türdurchbrüchen)
  g.strokeStyle = "#c9a86a"; g.lineWidth = 1.5;
  g.strokeRect(1, 1, W - 2, H - 2);
  g.beginPath();
  let zx = 0;
  for (const d of DOORS) {
    g.moveTo(zx * sx, 9.5 * sz); g.lineTo((d.x - 0.85) * sx, 9.5 * sz);
    zx = d.x + 0.85;
  }
  g.moveTo(zx * sx, 9.5 * sz); g.lineTo(26 * sx, 9.5 * sz);
  g.stroke();
  g.beginPath();
  g.moveTo(7 * sx, 0); g.lineTo(7 * sx, 9.5 * sz);
  g.moveTo(13.5 * sx, 0); g.lineTo(13.5 * sx, 9.5 * sz);
  g.moveTo(20 * sx, 0); g.lineTo(20 * sx, 9.5 * sz);
  g.stroke();
  // Hinweise
  for (const cid of CLUE_IDS) {
    const c = CLUES[cid];
    g.fillStyle = state.found.has(cid) ? "rgba(200,170,90,0.45)" : "#ffd24a";
    g.beginPath(); g.arc(c.x * sx, c.z * sz, 2.4, 0, Math.PI * 2); g.fill();
  }
  // Fallbrett
  g.fillStyle = state.boardUnlocked ? "#ff6b4a" : "#7a5a3a";
  g.fillRect((BOARD_POS.x - 0.8) * sx, (BOARD_POS.z - 0.4) * sz, 1.6 * sx, 0.8 * sz);
  // NPCs
  for (const n of NPCs) {
    g.fillStyle = n.color;
    g.beginPath(); g.arc(n.x * sx, n.z * sz, 2, 0, Math.PI * 2); g.fill();
  }
  // andere Spieler
  for (const p of state.others) {
    g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x * sx, p.z * sz, 2.6, 0, Math.PI * 2); g.fill();
  }
  // Du (Dreieck)
  const me = state.me;
  if (me) {
    g.save();
    g.translate(me.x * sx, me.z * sz);
    g.rotate(-me.dir + Math.PI); // dir = Yaw in Radiant, Karte zeigt +z nach unten
    g.fillStyle = "#fff";
    g.strokeStyle = "#ffd24a"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, -4.5); g.lineTo(3.2, 3.5); g.lineTo(-3.2, 3.5); g.closePath();
    g.fill(); g.stroke();
    g.restore();
  }
}

export { SFX };