// main.js — Boot: Renderer, Szene, GLB-Assets laden, Welt bauen, Spiel starten.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildWorld } from "./world.js";
import { initGame } from "./game.js";
import * as UI from "./ui.js";
import { initTouchControls, detectTouch } from "./touch.js";

const CHARACTERS = ["detective", "archivar", "historiker", "typograf", "zeuge"];
const PROPS = ["bookshelf", "desk", "chair", "reading_stand", "cabinet", "printing_press",
  "type_case", "banker_lamp", "paper_stack", "open_book", "scroll", "blackboard",
  "small_table", "globe", "wall_clock", "candle", "bench", "reception_desk",
  "plant", "rug", "magnifier", "clue_pedestal",
  // v2: neue Requisiten (mehr Detailtiefe + Dichte)
  "display_case", "wall_painting", "floor_lamp", "stack_of_books", "typewriter",
  "paper_drier", "barrel", "coat_stand", "bust", "grandfather_clock",
  "fireplace", "column", "wall_sconce", "rug_round"];

async function boot() {
  // --- Touch-Geraet erkennen (iPad/Handy): steuert CSS + Tastatur-Ersatz-Buttons ---
  if (detectTouch()) {
    document.body.classList.add("touch");
    const hint = document.getElementById("dialog-hint");
    if (hint) hint.textContent = "👆 Tippen — Weiter ▸";
  }

  // --- Renderer ---
  const canvas = document.getElementById("scene");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    document.getElementById("join-status").textContent = "WebGL steht nicht zur Verfügung.";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120c07);
  scene.fog = new THREE.FogExp2(0x120c07, 0.009);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --- Assets laden ---
  const loader = new GLTFLoader();
  const models = {};
  const total = CHARACTERS.length + PROPS.length;
  let loaded = 0;
  const tasks = [];
  for (const id of CHARACTERS) {
    tasks.push(new Promise((res, rej) => loader.load(
      `assets/models/characters/${id}.glb`, g => { loaded++; UI.setLoadProgress(loaded / total, `Lade Figur ${id} …`); res(g.scene); },
      undefined, rej)));
  }
  for (const name of PROPS) {
    tasks.push(new Promise((res, rej) => loader.load(
      `assets/models/props/${name}.glb`, g => { loaded++; UI.setLoadProgress(loaded / total, `Lade Requisiten …`); res(g.scene); },
      undefined, rej)));
  }
  const results = await Promise.all(tasks);
  CHARACTERS.forEach((id, i) => { models[id] = results[i]; });
  PROPS.forEach((name, i) => { models[name] = results[CHARACTERS.length + i]; });

  // --- Welt bauen ---
  UI.setLoadProgress(1, "Baue das Museum …");
  const world = buildWorld(scene, models);
  const game = initGame(THREE, renderer, scene, camera, models, world, models);
  window.__game = game; // Debug-Handle (Test/Spielentwicklung)
  if (document.body.classList.contains("touch")) initTouchControls(game);   // iPad/Handy: Joystick + Akt-Taste

  // --- HUD-Verdrahtung ---
  document.getElementById("akte-btn").onclick = () => { UI.SFX.click(); UI.showAkte(game.G.found); };
  document.getElementById("akte-close").onclick = () => { UI.SFX.click(); document.getElementById("akte-overlay").classList.add("hidden"); };
  document.getElementById("clue-close").onclick = () => { UI.SFX.click(); game.closeClue(); };
  document.getElementById("help-btn").onclick = () => { UI.SFX.click(); UI.showHelp(true); };
  document.getElementById("help-close").onclick = () => { UI.SFX.click(); UI.showHelp(false); };
  document.getElementById("sound-btn").onclick = (e) => {
    const on = UI.SFX.toggle();
    e.currentTarget.textContent = on ? "🔊" : "🔇";
  };

  // --- Join-Screen ---
  UI.showJoinScreen(async (name) => {
    try {
      UI.setLoadProgress(1, "Trete bei …");
      await game.join(name);
      document.getElementById("hud").classList.remove("hidden");
      UI.hideJoinScreen();
      UI.showToast("Willkommen, Ermittler! Sprich mit den Zeugen und suche Hinweise — 9 Stück.", 5000);
    } catch (err) {
      UI.setLoadProgress(0, err.message);
    }
  });

  // --- Los ---
  renderer.render(scene, camera);
}

boot().catch(err => {
  console.error(err);
  const s = document.getElementById("join-status");
  if (s) s.textContent = "Fehler beim Laden: " + err.message;
});