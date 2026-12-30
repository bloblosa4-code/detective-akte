// touch.js — Touch-Steuerung für iPad & Smartphone: virtueller Joystick (links),
// Aktions-Taste rechts (ersetzt E / Leertaste) und Zoom +/− (ersetzt das Mausrad).
// Eingebunden von main.js, sobald das Gerät als Touch erkannt wurde (body.touch).
import * as UI from "./ui.js";

const $ = id => document.getElementById(id);

export function detectTouch() {
  const forced = new URLSearchParams(location.search).get("touch");
  if (forced === "1") return true;    // erzwingen, z. B. für Tests am Desktop: ?touch=1
  if (forced === "0") return false;   // deaktivieren, z. B. Hybrid-Gerät mit Touchscreen
  return !!(window.matchMedia && matchMedia("(pointer: coarse)").matches)
    || navigator.maxTouchPoints > 1
    || "ontouchstart" in window;
}

export function initTouchControls(game) {
  const G = game.G;

  // ---------- Joystick (links unten; Pointer-Capture macht ihn Multi-Touch-sicher) ----------
  const zone = $("joy-zone"), base = $("joy-base"), knob = $("joy-knob");
  const R = 52;                        // max. Auslenkung des Knopfs in Pixeln
  let joyId = null;                    // aktiver Zeiger (Finger); null = frei

  function setKnob(dx, dy) { knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`; }
  function resetJoy() {
    joyId = null; G.joy.x = 0; G.joy.y = 0;
    zone.classList.remove("active"); setKnob(0, 0);
  }

  zone.addEventListener("pointerdown", e => {
    if (joyId !== null) return;                          // nur ein Finger steuert den Joystick
    joyId = e.pointerId;
    try { zone.setPointerCapture(joyId); } catch (_) {}  // Events bleiben beim Joystick …
    zone.classList.add("active");
    e.preventDefault(); e.stopPropagation();             // … und erreichen die Kamera nicht
  });
  zone.addEventListener("pointermove", e => {
    if (e.pointerId !== joyId) return;
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy);
    if (m > R) { dx *= R / m; dy *= R / m; }             // Knopfbewegung bleibt im Kreis
    setKnob(dx, dy);
    G.joy.x = dx / R;                                     // Bildschirmkoordinaten: x rechts+, y unten+
    G.joy.y = dy / R;
    e.preventDefault(); e.stopPropagation();
  });
  const joyEnd = e => {
    if (e.pointerId !== joyId) return;
    resetJoy(); e.preventDefault(); e.stopPropagation();
  };
  zone.addEventListener("pointerup", joyEnd);
  zone.addEventListener("pointercancel", joyEnd);
  zone.addEventListener("contextmenu", e => e.preventDefault());   // kein Lupen-Menü bei Langdruck

  // ---------- Aktions-Taste (rechts unten) — dieselbe Logik wie E / Leertaste ----------
  const actBtn = $("act-btn"), actIco = actBtn.querySelector(".act-ico");
  let shownKind;                                       // zuletzt angezeigter Zustand
  function paintAct() {
    const kind = G.actKind || null;                    // game.js liefert: npc | clue | board | advance | null
    if (kind === shownKind) return;
    shownKind = kind;
    actBtn.classList.toggle("ready", !!kind);
    actIco.textContent = kind === "npc" ? "💬" : kind === "clue" ? "🔍"
      : kind === "board" ? "⚖️" : kind === "advance" ? "▸" : "·";
  }
  setInterval(paintAct, 120);                          // Prompt-Zustand ändert sich nur langsam
  actBtn.addEventListener("pointerdown", e => {
    e.preventDefault(); e.stopPropagation();
    if (G.started) game.interact();                    // exakt dieselbe Logik wie die E-Taste
  });

  // ---------- Zoom +/− — ersetzt das Mausrad ----------
  function zoomBy(d) { G.zoomTarget = Math.max(6.5, Math.min(20, G.zoomTarget + d)); }
  $("zoom-in").addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); zoomBy(-1.4); });
  $("zoom-out").addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); zoomBy(+1.4); });

  // ---------- iOS/Safari: Audio bei der ersten Berührung freischalten ----------
  document.addEventListener("pointerdown", () => UI.SFX.unlockMedia(), { once: true });
}
