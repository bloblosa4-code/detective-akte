// world.js — baut die 3D-Welt: Böden, Wände, Requisiten, Licht, Hinweis-Marker, Fallbrett.
// Karte v2 (26×16): Archiv | Druckerei | Lesesaal | Büro (je z 0..9.5) + Halle (z 9.5..16).
import * as THREE from "three";
import { CLUES, CLUE_IDS, DOORS, BOARD_POS } from "./data.js";

const WALL_H = 2.7, WALL_T = 0.4, INNER_T = 0.3;

// ---------- prozedurale Texturen ----------
function makeParquetTexture(THREE) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const base = ["#8a5a33", "#946138", "#7d5030", "#9c6a3e", "#875731"];
  const T = 128; // Parquet-Quadrat
  for (let q = 0; q < 4; q++) {
    const qx = (q % 2) * T, qy = Math.floor(q / 2) * T;
    const horiz = (q % 3) !== 1; // Muster: abwechselnd horizontal/vertikal
    for (let p = 0; p < 2; p++) {
      g.fillStyle = base[(q * 2 + p) % base.length];
      if (horiz) g.fillRect(qx, qy + p * (T / 2), T, T / 2 - 1.5);
      else g.fillRect(qx + p * (T / 2), qy, T / 2 - 1.5, T);
      // Maserung
      g.strokeStyle = "rgba(60,35,15,0.25)"; g.lineWidth = 1;
      for (let l = 1; l < 4; l++) {
        g.beginPath();
        if (horiz) { g.moveTo(qx, qy + p * (T / 2) + l * (T / 8)); g.lineTo(qx + T, qy + p * (T / 2) + l * (T / 8)); }
        else { g.moveTo(qx + p * (T / 2) + l * (T / 8), qy); g.lineTo(qx + p * (T / 2) + l * (T / 8), qy + T); }
        g.stroke();
      }
    }
    g.strokeStyle = "rgba(35,20,8,0.55)"; g.lineWidth = 2;
    g.strokeRect(qx + 1, qy + 1, T - 2, T - 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(26 / 2.6, 16 / 2.6);
  tex.anisotropy = 4;
  return tex;
}

function makeWallTexture(THREE) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#8a6a4a"; g.fillRect(0, 0, 128, 128);
  // vertikale Bretter — hellere Tönung, damit die Wände nicht dunkel wirken
  for (let x = 0; x < 128; x += 16) {
    g.fillStyle = x % 32 === 0 ? "#9a7a52" : "#8a6a4a";
    g.fillRect(x, 0, 15, 128);
    g.strokeStyle = "rgba(80,58,35,0.55)"; g.beginPath(); g.moveTo(x + 15.5, 0); g.lineTo(x + 15.5, 128); g.stroke();
  }
  // horizontale Leiste
  g.fillStyle = "#6b5236"; g.fillRect(0, 60, 128, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- Prop-Oberflächendetails (prozedural je Materialfamilie) ----------
// Props sind sonst flat (nur baseColorFactor). Diese Canvas-Detail-Texturen werden
// pro Materialname zugeordnet und mit der Materialfarbe multipliziert
// (helle Basis + dunklere Maserung/Struktur => Grundton bleibt erhalten).

function makeWoodDetail(THREE) {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#f8f3ea"; g.fillRect(0, 0, S, S);
  // breite Tonbänder (Jahresringe) — auch aus der Ferne lesbar
  for (let i = 0; i < 6; i++) {
    const x = (i * 43 + 17) % S, w = 16 + (i * 11) % 20;
    const gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, "rgba(115,76,38,0)");
    gr.addColorStop(0.5, `rgba(110,70,32,${(0.12 + (i % 3) * 0.06).toFixed(2)})`);
    gr.addColorStop(1, "rgba(115,76,38,0)");
    g.fillStyle = gr; g.fillRect(x - w, 0, w * 2, S);
  }
  // kräftige Maserung
  for (let x = 0; x < S; x += 8) {
    const a = 0.20 + 0.24 * Math.abs(Math.sin(x * 0.19) * Math.sin(x * 0.06 + 1.3));
    g.strokeStyle = `rgba(84,52,22,${a.toFixed(3)})`;
    g.lineWidth = (x % 24 === 0) ? 3 : 1.5;
    g.beginPath();
    for (let y = 0; y <= S; y += 8) g.lineTo(x + Math.sin(y * 0.04 + x * 0.15) * 3, y);
    g.stroke();
  }
  // helle Faser-Highlights
  for (let x = 4; x < S; x += 14) {
    g.strokeStyle = "rgba(255,250,238,0.55)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 1, S); g.stroke();
  }
  // starke Äste (Knoten)
  for (let k = 0; k < 3; k++) {
    const kx = 28 + ((k * 89) % 200), ky = 36 + ((k * 67) % 184);
    for (let r = 15; r >= 2; r -= 2) {
      g.strokeStyle = `rgba(66,38,14,${(0.34 - r * 0.014).toFixed(3)})`;
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(kx, ky, r, r * 1.6, 0.5, 0, Math.PI * 2); g.stroke();
    }
  }
  // Holzkorn-Rauschen
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makeMetalDetail(THREE) {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f4f6"; g.fillRect(0, 0, S, S);
  // gebürstete horizontale Streifen (kräftig)
  for (let y = 0; y < S; y++) {
    const v = Math.sin(y * 0.55) * 0.5 + Math.sin(y * 0.11) * 0.5;
    const a = Math.abs(v) * 0.22;
    g.strokeStyle = v > 0 ? `rgba(255,255,255,${(a * 0.7).toFixed(3)})` : `rgba(30,30,40,${a.toFixed(3)})`;
    g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
  }
  // kräftige reflektive Bänder
  for (let i = 0; i < 6; i++) {
    const y = (i * 43 + 15) % S;
    const gr = g.createLinearGradient(0, y - 10, 0, y + 10);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.5, "rgba(255,255,248,0.30)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, y - 10, S, 20);
  }
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makeStoneDetail(THREE) {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#f0efeb"; g.fillRect(0, 0, S, S);
  // große gefleckte Muster
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 14 + Math.random() * 34;
    const dark = Math.random() < 0.55;
    const a = 0.12 + Math.random() * 0.16;
    const col = dark ? "56,48,36" : "255,252,242";
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${col},${a.toFixed(2)})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // kräftige Risse
  for (let i = 0; i < 7; i++) {
    let x = Math.random() * S, y = Math.random() * S, ang = Math.random() * Math.PI * 2;
    g.strokeStyle = "rgba(36,28,18,0.55)"; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 9; s++) { ang += (Math.random() - 0.5) * 1.4; x += Math.cos(ang) * 15; y += Math.sin(ang) * 15; g.lineTo(x, y); }
    g.stroke();
  }
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function makePaperDetail(THREE) {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#fbf8f0"; g.fillRect(0, 0, S, S);
  // Papierfasern (fein)
  for (let i = 0; i < 320; i++) {
    const x = Math.random() * S, y = Math.random() * S, len = 3 + Math.random() * 8;
    const a = 0.05 + Math.random() * 0.07;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(140,115,75,${a.toFixed(3)})` : `rgba(255,255,250,${a.toFixed(3)})`;
    g.lineWidth = 1;
    g.beginPath();
    if (Math.random() < 0.5) { g.moveTo(x, y); g.lineTo(x + len, y); } else { g.moveTo(x, y); g.lineTo(x, y + len); }
    g.stroke();
  }
  // Alterungs-Flecken (kräftiger)
  for (let i = 0; i < 9; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 16 + Math.random() * 36;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(148,116,66,0.14)"); gr.addColorStop(1, "rgba(148,116,66,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // einzelne kräftige Fasern
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * S, y = Math.random() * S, len = 10 + Math.random() * 18;
    g.strokeStyle = "rgba(120,95,55,0.16)"; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (Math.random() - 0.5) * 4); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function makeFabricDetail(THREE) {
  const S = 256;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f1ec"; g.fillRect(0, 0, S, S);
  // Webung (größeres Schachbrett)
  const cell = 16;
  for (let y = 0; y < S; y += cell) for (let x = 0; x < S; x += cell) {
    const even = ((x / cell) + (y / cell)) % 2 === 0;
    g.fillStyle = even ? "rgba(255,255,255,0.55)" : "rgba(64,48,32,0.16)";
    g.fillRect(x, y, cell, cell);
  }
  // Fäden
  for (let y = 0; y < S; y += 4) { g.strokeStyle = "rgba(56,42,26,0.10)"; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  for (let x = 0; x < S; x += 4) { g.strokeStyle = "rgba(255,255,255,0.45)"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Materialname -> Texturfamilie. Nur visuell dominante Familien;
// Buchrücken (book_*), Glas, Flamme/Licht (emissiv) bleiben flach.
const PROP_TEX_FAM = {
  wood_dark: "wood", wood_mid: "wood", wood_light: "wood", wood_red: "wood",
  brass: "metal", brass_dark: "metal", gold: "metal", iron: "metal", iron_dark: "metal",
  stone: "stone", stone_dark: "stone", marble: "stone",
  paper_white: "paper", parchment: "paper", cream: "paper",
  red_cloth: "fabric", rug_base: "fabric", rug_field: "fabric", rug_border: "fabric",
  rug_blue: "fabric", hat_felt: "fabric",
  leather: "fabric", leather_d: "fabric", coat_brown: "fabric",
};

const propTexCache = {};
const getPropTex = (fam) => {
  if (!propTexCache[fam]) {
    propTexCache[fam] =
      fam === "wood" ? makeWoodDetail(THREE) :
      fam === "metal" ? makeMetalDetail(THREE) :
      fam === "stone" ? makeStoneDetail(THREE) :
      fam === "paper" ? makePaperDetail(THREE) :
      makeFabricDetail(THREE);
  }
  return propTexCache[fam];
};
const applyPropTexture = (o) => {
  const m = o.material;
  if (!m || !m.name || m.map) return;       // schon texturiert / ohne Namen
  const fam = PROP_TEX_FAM[m.name];
  if (!fam) return;                          // unbekannt -> flach lassen
  m.map = getPropTex(fam);
  m.needsUpdate = true;
};

// ---------- Haupt-Bau ----------
export function buildWorld(scene, models) {
  const colliders = [];            // {x1,z1,x2,z2}
  const markers = {};              // clueId -> {group, mag, ring, collected}
  const flickerLights = [];        // Candle-/Feuer-Lights für Flackern
  let boardGlow = null, boardCards = [];

  const addCollider = (x, z, w, d, rotY = 0) => {
    // rotierte AABBs auf Achsen projizieren (90°-Schritte)
    const r = ((rotY % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    const swap = Math.abs(r - Math.PI / 2) < 0.01;
    const hw = (swap ? d : w) / 2, hd = (swap ? w : d) / 2;
    colliders.push({ x1: x - hw, z1: z - hd, x2: x + hw, z2: z + hd });
  };

  // --- Böden ---
  // Dunkler Untergrund außerhalb des Museums (verhindert schwarze Lücken am Bildrand)
  const voidFloor = new THREE.Mesh(new THREE.PlaneGeometry(300, 300),
    new THREE.MeshStandardMaterial({ color: 0x0c0805, roughness: 1 }));
  voidFloor.rotation.x = -Math.PI / 2;
  voidFloor.position.set(13, -0.06, 8);
  voidFloor.receiveShadow = true;
  scene.add(voidFloor);

  const floorMat = new THREE.MeshStandardMaterial({ map: makeParquetTexture(THREE), roughness: 0.85 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(13, 0, 8);
  floor.receiveShadow = true;
  scene.add(floor);

  // Hallen-Teppich (rot, vom Lesesaal-Eingang Richtung Spawn)
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x7a1f1f, roughness: 0.95 });
  const carpet = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.02, 4.3), carpetMat);
  carpet.position.set(16.5, 0.011, 12.35); carpet.receiveShadow = true;
  scene.add(carpet);
  // Goldrand
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.015, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x8a6d2f, roughness: 0.8 }));
  trim.position.set(16.5, 0.006, 12.35);
  scene.add(trim);

  // --- Wände ---
  const wallTexBase = makeWallTexture(THREE);
  const wallMats = [];
  const wallMat = (len) => {
    const rx = Math.max(1, len / 1.6);
    const t = wallTexBase.clone(); t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, 1);
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
    m.userData.rep = [rx, 1];
    wallMats.push(m);
    return m;
  };
  const wall = (cx, cz, sx, sz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, WALL_H, sz), wallMat(Math.max(sx, sz)));
    m.position.set(cx, WALL_H / 2, cz);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    addCollider(cx, cz, sx, sz);
    return m;
  };
  // Außenwände (Innenseiten exakt auf x=0/26, z=0/16)
  wall(13, -WALL_T / 2, 26 + 2 * WALL_T, WALL_T);
  wall(13, 16 + WALL_T / 2, 26 + 2 * WALL_T, WALL_T);
  wall(-WALL_T / 2, 8, WALL_T, 16 + 2 * WALL_T);
  wall(26 + WALL_T / 2, 8, WALL_T, 16 + 2 * WALL_T);
  // innere Querwand z=9.5 mit 4 Türöffnungen (±0.85) bei x=3.2/9.2/16.5/22.5
  const segs = [[0, 2.35], [4.05, 8.35], [10.05, 15.65], [17.35, 21.65], [23.35, 26]];
  for (const [a, b] of segs) wall((a + b) / 2, 9.5, b - a, INNER_T);
  // innere Längswände x=7 / x=13.5 / x=20 (nur bis z=9.5)
  wall(7, 4.75, INNER_T, 9.5);
  wall(13.5, 4.75, INNER_T, 9.5);
  wall(20, 4.75, INNER_T, 9.5);
  // Türrahmen
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2e1f12, roughness: 0.8 });
  for (const d of DOORS) {
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, INNER_T + 0.1), frameMat);
      jamb.position.set(d.x + s * 0.92, 1.05, d.z); scene.add(jamb);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.5, INNER_T + 0.1), frameMat);
    lintel.position.set(d.x, 2.35, d.z); scene.add(lintel);
  }

  // === Straße vor dem Haus (außerhalb der Südmauer, z > 16.4) ===
  // Füllt das bisherige "schwarz-braune Nichts" südlich des Hauses.
  {
    const canvasTex = (draw, rep) => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      draw(c.getContext("2d"));
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.repeat.set(rep[0], rep[1]);
      t.anisotropy = 4;
      return t;
    };
    // Gehweg: helle Betonschalen mit Fugen
    const concreteTex = canvasTex((g) => {
      g.fillStyle = "#9a958a"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2200; i++) {
        const v = 140 + Math.random() * 40;
        g.fillStyle = `rgba(${v | 0},${(v - 5) | 0},${(v - 13) | 0},0.22)`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      g.strokeStyle = "rgba(58,56,50,0.5)"; g.lineWidth = 2;
      g.strokeRect(3, 3, 122, 122); g.strokeRect(131, 3, 122, 122);
      g.strokeRect(3, 131, 122, 122); g.strokeRect(131, 131, 122, 122);
    }, [10, 1]);
    // Straße: dunkler Asphalt mit Korn
    const asphaltTex = canvasTex((g) => {
      g.fillStyle = "#3a3a3c"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5200; i++) {
        const v = 42 + Math.random() * 50;
        g.fillStyle = `rgba(${v | 0},${v | 0},${(v + 3) | 0},0.32)`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
    }, [12, 3]);
    // Erdreich/Grün ringsum (verdeckt das Void unter- und umhalb des Hauses)
    const dirtTex = canvasTex((g) => {
      g.fillStyle = "#2b2118"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4200; i++) {
        const v = 0.5 + Math.random() * 0.6;
        g.fillStyle = `rgba(${(52 * v) | 0},${(42 * v) | 0},${(30 * v) | 0},0.4)`;
        g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
      for (let i = 0; i < 950; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        g.strokeStyle = `rgba(${(42 + Math.random() * 30) | 0},${(66 + Math.random() * 30) | 0},${(34 + Math.random() * 18) | 0},0.3)`;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y - 3 - Math.random() * 4); g.stroke();
      }
    }, [11, 8]);

    // Erdreiches-Fläche (groß, um das Haus herum)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 48),
      new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(13, -0.04, 20);
    ground.receiveShadow = true;
    scene.add(ground);

    // Gehweg (hausseitig + gegenüberliegend)
    const walkMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.95 });
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(29, 2.2), walkMat);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(13, 0.0, 17.6);
    walk.receiveShadow = true;
    scene.add(walk);
    const walk2 = new THREE.Mesh(new THREE.PlaneGeometry(29, 1.8), walkMat);
    walk2.rotation.x = -Math.PI / 2;
    walk2.position.set(13, 0.0, 25.3);
    walk2.receiveShadow = true;
    scene.add(walk2);

    // Bordstein
    const curb = new THREE.Mesh(new THREE.BoxGeometry(29, 0.1, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x6b675e, roughness: 0.9 }));
    curb.position.set(13, 0.05, 18.82);
    curb.castShadow = true; curb.receiveShadow = true;
    scene.add(curb);

    // Asphaltstraße
    const road = new THREE.Mesh(new THREE.PlaneGeometry(29, 5.3),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.98 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(13, 0.0, 21.6);
    road.receiveShadow = true;
    scene.add(road);

    // Gestrichelte Mittellinie
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xd9d0a2, roughness: 0.8 });
    for (let x = -0.5; x <= 26.5; x += 2.3) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.15), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.012, 21.6);
      scene.add(dash);
    }

    // Straßenlaternen (emissive Schirme, KEINE zusätzlichen Lichter -> kein Overexposure)
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5, metalness: 0.7 });
    const lampGlow = new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: 0.4, metalness: 0.5, emissive: 0xffc478, emissiveIntensity: 0.7 });
    for (const lx of [2.5, 13, 23.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.3, 10), ironMat);
      pole.position.set(lx, 1.65, 16.95);
      pole.castShadow = true;
      scene.add(pole);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.55, 8), ironMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(lx + 0.24, 3.24, 16.95);
      scene.add(arm);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lampGlow);
      head.position.set(lx + 0.46, 3.16, 16.95);
      scene.add(head);
    }

    // Bäume
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e4a26, roughness: 0.95 });
    for (const [tx, tz] of [[7.5, 17.5], [18, 17.5], [26.5, 25.3]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.4, 8), trunkMat);
      trunk.position.set(tx, 0.7, tz);
      trunk.castShadow = true;
      scene.add(trunk);
      const fol = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), leafMat);
      fol.position.set(tx, 1.95, tz);
      fol.scale.set(1, 1.15, 1);
      fol.castShadow = true;
      scene.add(fol);
    }

    // Feuerhydrant
    const hydMat = new THREE.MeshStandardMaterial({ color: 0x8a2f2a, roughness: 0.6 });
    const hyd = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.5, 10), hydMat);
    hyd.position.set(15.5, 0.25, 17.0);
    hyd.castShadow = true;
    scene.add(hyd);
    const hydCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hydMat);
    hydCap.position.set(15.5, 0.52, 17.0);
    scene.add(hydCap);

    // Bank
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x5f4832, roughness: 0.9 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.42), benchMat);
    seat.position.set(20.5, 0.42, 17.4);
    seat.castShadow = true;
    scene.add(seat);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.38), benchMat);
      leg.position.set(20.5 + s * 0.55, 0.21, 17.4);
      scene.add(leg);
    }

    // Briefkasten
    const mb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.26),
      new THREE.MeshStandardMaterial({ color: 0x2f4a5c, roughness: 0.5, metalness: 0.4 }));
    mb.position.set(10, 1.0, 17.0);
    mb.castShadow = true;
    scene.add(mb);
    const mbPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), ironMat);
    mbPole.position.set(10, 0.5, 17.0);
    scene.add(mbPole);
  }

  // --- Requisiten-Platzierung ---
  // Konvention: lokal +Z = Vorderseite. Wandprope: rotY so wählen, dass +Z in den Raum zeigt.
  // z=0-Wand: 0 | z=16-Wand: π | x=0-Wand: +π/2 | x=26-Wand: -π/2
  const prop = (name, x, z, rotY = 0, opts = {}) => {
    const g = models[name].clone(true);
    g.position.set(x, opts.y || 0, z);
    g.rotation.y = rotY;
    if (opts.scale) g.scale.setScalar(opts.scale);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; applyPropTexture(o); } });
    scene.add(g);
    if (opts.collar) addCollider(x, z, opts.collar[0], opts.collar[1], rotY);
    return g;
  };

  // Archiv (x 0..7)
  prop("bookshelf", 1.4, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 3.4, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 5.4, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 0.45, 2.2, Math.PI / 2, { collar: [1.9, 0.5] });
  prop("bookshelf", 0.45, 4.4, Math.PI / 2, { collar: [1.9, 0.5] });
  prop("bookshelf", 0.45, 6.6, Math.PI / 2, { collar: [1.9, 0.5] });
  prop("desk", 6.7, 4.0, -Math.PI / 2, { collar: [1.6, 0.9] });
  prop("chair", 5.9, 4.0, Math.PI / 2);
  prop("banker_lamp", 6.7, 3.5, 0, { y: 0.78 });
  prop("candle", 6.7, 4.5, 0, { y: 0.78 });
  prop("cabinet", 6.55, 1.5, -Math.PI / 2, { collar: [0.6, 1.0] });
  prop("reading_stand", 2.2, 5.6, 0.4, { collar: [0.7, 0.6] });
  prop("rug", 3.5, 4.6, 0, { y: 0.004 });
  prop("stack_of_books", 1.2, 8.2, 0.3);
  prop("stack_of_books", 6.2, 8.6, -0.2);
  prop("wall_painting", 1.2, 9.40, Math.PI);
  prop("wall_sconce", 0.08, 7.8, Math.PI / 2, { y: 1.7 });
  prop("wall_sconce", 6.7, 0.08, 0, { y: 1.7 });

  // Druckerei-Werkstatt (x 7..13.5)
  prop("printing_press", 10.2, 3.2, 0, { collar: [1.8, 1.5] });
  prop("small_table", 10.2, 5.6, 0.3, { collar: [1.0, 0.7] });
  prop("type_case", 10.2, 5.6, 0.3, { y: 0.78 });
  prop("desk", 11.8, 7.8, Math.PI, { collar: [1.6, 0.9] });
  prop("chair", 11.8, 8.6, Math.PI);
  prop("typewriter", 11.8, 7.7, 0, { y: 0.78 });
  prop("paper_drier", 12.9, 1.8, -Math.PI / 2, { collar: [0.8, 0.6] });
  prop("barrel", 7.8, 1.2, 0, { collar: [0.62, 0.62] });
  prop("barrel", 7.8, 2.1, 0, { collar: [0.62, 0.62] });
  prop("paper_stack", 11.0, 2.0, 0.4);
  prop("paper_stack", 12.4, 4.4, -0.2);
  prop("paper_stack", 9.0, 1.0, 0.2);
  prop("blackboard", 13.42, 6.5, -Math.PI / 2);
  prop("wall_clock", 8.0, 0.08, 0, { y: 1.9 });
  prop("wall_painting", 11.5, 9.40, Math.PI);
  prop("wall_sconce", 7.23, 5.5, Math.PI / 2, { y: 1.7 });
  prop("stack_of_books", 12.8, 8.8, 0.5);

  // Lesesaal (x 13.5..20)
  prop("bookshelf", 14.6, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 16.6, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 18.6, 0.45, 0, { collar: [1.9, 0.5] });
  prop("reading_stand", 15.0, 3.4, -0.2, { collar: [0.7, 0.6] });
  prop("reading_stand", 17.6, 3.4, 0.15, { collar: [0.7, 0.6] });
  prop("reading_stand", 16.3, 5.4, 0.05, { collar: [0.7, 0.6] });
  prop("desk", 18.9, 6.9, Math.PI * 0.9, { collar: [1.6, 0.9] });
  prop("chair", 18.6, 7.7, Math.PI * 0.9);
  prop("banker_lamp", 19.2, 6.7, 0, { y: 0.78 });
  prop("candle", 18.6, 7.1, 0, { y: 0.78 });
  prop("globe", 14.3, 7.9, 0, { collar: [0.55, 0.55] });
  prop("small_table", 19.0, 2.2, 0, { collar: [1.0, 0.7] });
  prop("open_book", 19.0, 2.2, 0.5, { y: 0.78 });
  prop("rug", 16.5, 5.0, 0, { y: 0.004 });
  prop("wall_clock", 19.6, 0.08, 0, { y: 1.9 });
  prop("wall_painting", 14.6, 9.40, Math.PI);
  prop("wall_sconce", 19.77, 4.5, -Math.PI / 2, { y: 1.7 });

  // Direktorenbüro (x 20..26)
  prop("reception_desk", 24.0, 7.6, Math.PI, { collar: [2.0, 0.8] });
  prop("chair", 24.0, 6.8, 0);
  prop("banker_lamp", 24.6, 7.5, 0, { y: 1.02 });
  prop("bookshelf", 21.2, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 23.2, 0.45, 0, { collar: [1.9, 0.5] });
  prop("bookshelf", 25.55, 3.0, -Math.PI / 2, { collar: [1.9, 0.5] });
  prop("cabinet", 20.45, 2.0, Math.PI / 2, { collar: [0.6, 1.0] });
  prop("display_case", 21.5, 4.5, 0, { collar: [0.85, 0.85] });
  prop("plant", 20.7, 8.7, 0, { collar: [0.6, 0.6] });
  prop("stack_of_books", 22.0, 3.0, 0.2);
  prop("stack_of_books", 25.0, 8.5, -0.3);
  prop("floor_lamp", 25.2, 6.2, 0, { collar: [0.4, 0.4] });
  prop("wall_clock", 25.0, 0.08, 0, { y: 1.9 });
  prop("wall_painting", 20.8, 9.40, Math.PI);
  prop("wall_sconce", 25.77, 6.5, -Math.PI / 2, { y: 1.7 });

  // Eingangshalle (x 0..26, z 9.5..16)
  prop("fireplace", 0.30, 12.5, Math.PI / 2);
  addCollider(0.60, 12.5, 1.2, 1.9); // Kamin: Fußabdruck x 0..1.2, z 11.55..13.45
  prop("column", 6.5, 11.3, 0, { collar: [0.66, 0.66] });
  prop("column", 6.5, 14.7, 0, { collar: [0.66, 0.66] });
  prop("column", 19.5, 11.3, 0, { collar: [0.66, 0.66] });
  prop("column", 19.5, 14.7, 0, { collar: [0.66, 0.66] });
  prop("grandfather_clock", 2.0, 15.75, Math.PI, { collar: [0.7, 0.45] });
  prop("coat_stand", 14.2, 15.55, 0, { collar: [0.45, 0.45] });
  prop("bench", 8.0, 15.55, Math.PI, { collar: [1.5, 0.55] });
  prop("bench", 21.0, 15.55, Math.PI, { collar: [1.5, 0.55] });
  prop("rug_round", 13.0, 12.5, 0, { y: 0.004 });
  prop("rug", 3.5, 14.2, 0, { y: 0.004 });
  prop("plant", 1.0, 10.3, 0, { collar: [0.6, 0.6] });
  prop("plant", 25.0, 10.3, 0, { collar: [0.6, 0.6] });
  prop("plant", 13.0, 15.3, 0, { collar: [0.6, 0.6] });
  prop("floor_lamp", 2.2, 14.8, 0, { collar: [0.4, 0.4] });
  prop("floor_lamp", 23.5, 13.5, 0, { collar: [0.4, 0.4] });
  prop("display_case", 10.5, 10.6, 0, { collar: [0.85, 0.85] });
  prop("bust", 17.2, 15.0, Math.PI, { collar: [0.6, 0.6] });
  prop("stack_of_books", 9.0, 14.8, 0.3);
  prop("stack_of_books", 24.2, 11.5, -0.2);
  prop("bookshelf", 4.5, 15.77, Math.PI, { collar: [1.9, 0.5] });
  prop("bookshelf", 24.0, 15.77, Math.PI, { collar: [1.9, 0.5] });
  prop("wall_painting", 13.0, 15.92, Math.PI);
  prop("wall_painting", 22.5, 15.92, Math.PI);
  prop("wall_sconce", 6.5, 15.92, Math.PI, { y: 1.7 });
  prop("wall_sconce", 20.0, 15.92, Math.PI, { y: 1.7 });
  prop("wall_clock", 10.5, 15.92, Math.PI, { y: 1.9 });

  // --- Licht ---
  scene.add(new THREE.HemisphereLight(0xffe0b8, 0x2a1c10, 1.25));
  const sun = new THREE.DirectionalLight(0xffd9a8, 2.5);
  sun.position.set(15, 30, 12);
  sun.target.position.set(13, 0, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 5; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const lamp = (x, y, z, intensity = 20, dist = 8, color = 0xffc478) => {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y, z); scene.add(l); return l;
  };
  lamp(6.7, 1.15, 3.9);            // Archiv-Schreibtisch
  lamp(18.9, 1.15, 6.6);           // Lesesaal
  lamp(10.2, 1.6, 4.2, 16, 9);    // Druckerei (Pressenlicht)
  lamp(24.6, 1.5, 7.4, 14, 7);    // Direktorenbüro (Empfangstisch)
  flickerLights.push(lamp(0.9, 0.6, 12.5, 22, 7, 0xff8844)); // Kaminfeuer
  for (const [cx, cz] of [[4.0, 11.2], [12.2, 11.0], [21.5, 12.5]]) {
    // Leuchter-Ständer + Kerzenlicht
    const stand = models["candle"].clone(true);
    stand.position.set(cx, 0, cz);
    stand.scale.setScalar(1.6);
    stand.traverse(o => { if (o.isMesh) { o.castShadow = true; applyPropTexture(o); } });
    scene.add(stand);
    addCollider(cx, cz, 0.5, 0.5);
    flickerLights.push(lamp(cx, 1.5, cz, 15, 9, 0xffb066));
  }

  // --- Hinweis-Marker (Sockel + Dokument + Lupe + Ring) ---
  const magMat = new THREE.MeshStandardMaterial({
    color: 0xffd24a, emissive: 0xffb300, emissiveIntensity: 1.4,
    metalness: 0.4, roughness: 0.35,
  });
  for (const cid of CLUE_IDS) {
    const c = CLUES[cid];
    const grp = new THREE.Group();
    grp.position.set(c.x, 0, c.z);
    const ped = models["clue_pedestal"].clone(true);
    ped.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; applyPropTexture(o); } });
    grp.add(ped);
    const docName = c.doc === "scroll" ? "scroll" : c.doc === "book" ? "open_book" : "paper_stack";
    const doc = models[docName].clone(true);
    doc.position.y = 0.66;
    doc.rotation.y = (c.x * 7 + c.z * 13) % 3;
    doc.traverse(o => { if (o.isMesh) { o.castShadow = true; applyPropTexture(o); } });
    grp.add(doc);
    const mag = models["magnifier"].clone(true);
    mag.position.y = 1.55;
    mag.traverse(o => { if (o.isMesh) o.material = magMat; });
    grp.add(mag);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.52, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
    grp.add(ring);
    scene.add(grp);
    addCollider(c.x, c.z, 0.55, 0.55);
    markers[cid] = { group: grp, mag, ring, collected: false };
  }

  // --- Fallbrett ---
  const board = new THREE.Group();
  board.position.set(BOARD_POS.x, 0, BOARD_POS.z);
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x3a2718, roughness: 0.85 });
  const legGeo = new THREE.BoxGeometry(0.09, 2.0, 0.09);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, woodDark);
    leg.position.set(s * 0.75, 0.95, 0.18); leg.rotation.x = 0.16;
    leg.castShadow = true; board.add(leg);
    const back = new THREE.Mesh(legGeo, woodDark);
    back.position.set(s * 0.75, 0.95, -0.35); back.rotation.x = -0.22;
    back.castShadow = true; board.add(back);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.08), woodDark);
  cross.position.set(0, 0.55, 0.1); board.add(cross);
  // Korkbrett
  const cork = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.25, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xb08d5a, roughness: 0.95 }));
  cork.position.set(0, 1.45, 0.16); cork.rotation.x = -0.1;
  cork.castShadow = true; board.add(cork);
  // Rahmen
  for (const [w, h, x, y] of [[1.82, 0.09, 0, 2.1], [1.82, 0.09, 0, 0.82], [0.09, 1.35, -0.87, 1.45], [0.09, 1.35, 0.87, 1.45]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), woodDark);
    f.position.set(x, y, 0.17); f.rotation.x = -0.1; board.add(f);
  }
  // Glow-Rahmen (leuchtet wenn freigeschaltet)
  boardGlow = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.5, 0.05),
    new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
  boardGlow.position.set(0, 1.45, 0.12); boardGlow.rotation.x = -0.1;
  board.add(boardGlow);
  // Beweis-Karten (erscheinen mit gesammelten Hinweisen)
  const cardMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.42), cardMat);
    const col = i % 3, row = Math.floor(i / 3);
    card.position.set(-0.5 + col * 0.5, 1.85 - row * 0.42, 0.21);
    card.rotation.x = -0.1;
    card.rotation.z = ((i * 37) % 10 - 5) * 0.012;
    card.visible = false;
    board.add(card); boardCards.push(card);
  }
  // rotes Siegel
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20),
    new THREE.MeshStandardMaterial({ color: 0x8a1f1f, roughness: 0.6 }));
  seal.position.set(0.62, 0.98, 0.22); seal.rotation.x = -0.1;
  board.add(seal);
  board.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(board);
  addCollider(BOARD_POS.x, BOARD_POS.z + 0.1, 1.9, 0.8);

  // --- NPC-Anker (visuelle Marker, Figuren kommen aus actors.js) ---
  const npcAnchors = {};

  // --- Update / Aktionen ---
  const api = {
    colliders, markers, npcAnchors,
    collectClue(cid) {
      const m = markers[cid];
      if (!m || m.collected) return;
      m.collected = true;
      m.mag.visible = false;
      m.ring.visible = false;
      const idx = CLUE_IDS.indexOf(cid);
      if (idx >= 0 && boardCards[idx]) boardCards[idx].visible = true;
    },
    setClueCount(n) {
      CLUE_IDS.forEach((cid, i) => { if (boardCards[i]) boardCards[i].visible = i < n; });
    },
    update(t, dt, cluesFound) {
      for (const cid of CLUE_IDS) {
        const m = markers[cid];
        if (m.collected) continue;
        m.mag.position.y = 1.55 + Math.sin(t * 2 + m.group.position.x) * 0.08;
        m.mag.rotation.y = t * 1.2;
        m.ring.material.opacity = 0.4 + 0.25 * Math.sin(t * 3 + m.group.position.z);
        m.ring.scale.setScalar(1 + 0.06 * Math.sin(t * 3 + m.group.position.x));
      }
      for (let i = 0; i < flickerLights.length; i++) {
        flickerLights[i].intensity = 0.75 + 0.18 * Math.sin(t * 9 + i * 2.1) + 0.07 * Math.sin(t * 23 + i);
      }
      if (boardGlow) {
        const target = (cluesFound >= 6) ? 0.16 + 0.08 * Math.sin(t * 2.5) : 0;
        boardGlow.material.opacity += (target - boardGlow.material.opacity) * Math.min(1, dt * 4);
      }
    },
  };
  // --- KI-Oberflächentexturen (Phase C; Fallback: prozedural, wenn PNG fehlt) ---
  const tryTexture = (url, apply) => {
    new THREE.TextureLoader().load(url + "?v=2", (t) => {  // ?v=2 umgeht einen alten Browser-Cache
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      apply(t);
    }, undefined, () => { /* PNG fehlt -> prozedurale Textur bleibt */ });
  };
  tryTexture("assets/textures/parquet.png", (t) => {
    t.repeat.set(10, 6.15);
    floorMat.map = t;
    floorMat.needsUpdate = true;
  });
  tryTexture("assets/textures/vertafelung.png", (t) => {
    for (const m of wallMats) {
      const tt = t.clone();
      tt.needsUpdate = true;
      tt.repeat.set(m.userData.rep[0], m.userData.rep[1]);
      m.map = tt;
      m.needsUpdate = true;
    }
  });
  tryTexture("assets/textures/teppich.png", (t) => {
    t.repeat.set(1, 2); // Läufer: Muster 2× über die Länge
    carpetMat.map = t;
    carpetMat.color.set(0xffffff); // Farb-Tönung entfernen, sonst wird das Bild rot eingefärbt
    carpetMat.needsUpdate = true;
    // Rug-Props (rug.glb / rug_round.glb): Qwen-Teppich statt prozeduraler Stofftextur.
    // Materialien sind über alle Instanzen geteilt -> traverse setzt sie konsistent.
    scene.traverse((o) => {
      if (o.isMesh && o.material &&
          (o.material.name === "rug_field" || o.material.name === "rug_border")) {
        const tt = t.clone(); tt.needsUpdate = true;
        tt.repeat.set(1, 1);
        o.material.map = tt;
        o.material.color.set(0xffffff);
        o.material.needsUpdate = true;
      }
    });
  });
  tryTexture("assets/textures/pergament.png", (t) => {
    cardMat.map = t; // Beweis-Karten am Fallbrett = Pergament-Urkunden
    cardMat.color.set(0xffffff);
    cardMat.needsUpdate = true;
  });

  return api;
}