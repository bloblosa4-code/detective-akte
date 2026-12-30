// actors.js — Low-Poly-Charaktere: Laden, Instanziieren, Wipp-Animation.
import * as THREE from "three";

// Lädt eine GLB-Datei zu einer geklont-bereiten Vorlage
export function loadCharacter(THREE, loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
  });
}

// Findet benannte Pivot-Knoten in der geklonten Figur
function findPivots(root) {
  const p = {};
  root.traverse(o => {
    if (["legL", "legR", "armL", "armR", "head", "body"].includes(o.name)) p[o.name] = o;
  });
  return p;
}

export function makeCharacter(THREE, template, opts = {}) {
  const g = template.clone(true);
  g.position.set(opts.x || 0, 0, opts.z || 0);
  g.rotation.y = opts.rotY || 0;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  const pivots = findPivots(g);
  // farbiger Akzent (Hut/Kragen) — Material des Kopfmeshes einfärben wenn gewünscht
  return {
    group: g,
    pivots,
    phase: Math.random() * 6,
    baseY: 0,
    walkAmt: 0,        // 0..1 gleitend
    name: opts.name || null,
    color: opts.color || null,
  };
}

// t = globale Zeit, dt = Delta, moveAmt = Ziel-Bewegungsamount (0..1)
export function animateCharacter(ch, t, dt, moveAmt, speed = 1) {
  ch.walkAmt += (moveAmt - ch.walkAmt) * Math.min(1, dt * 8);
  const w = ch.walkAmt;
  if (w > 0.02) ch.phase += dt * 7.5 * (0.4 + 0.6 * w) * speed;
  const s = Math.sin(ch.phase), c = Math.cos(ch.phase);
  const P = ch.pivots;
  if (P.legL) P.legL.rotation.x = s * 0.55 * w;
  if (P.legR) P.legR.rotation.x = -s * 0.55 * w;
  if (P.armL) P.armL.rotation.x = -s * 0.42 * w + Math.sin(t * 1.6) * 0.02 * (1 - w);
  if (P.armR) P.armR.rotation.x = s * 0.42 * w + Math.sin(t * 1.6 + 1) * 0.02 * (1 - w);
  if (P.head) {
    P.head.rotation.y = Math.sin(t * 0.7 + ch.phase * 0.1) * 0.06 * (1 - w);
    P.head.rotation.x = Math.sin(t * 1.3) * 0.02;
  }
  if (P.body) P.body.rotation.z = s * 0.03 * w;
  // Body-Bob + leichte Idle-Atmung
  ch.group.position.y = ch.baseY + Math.abs(s) * 0.035 * w + Math.sin(t * 2.2) * 0.006;
}

// Namenskarte über dem Kopf (Sprite mit Canvas-Text)
export function makeNameTag(THREE, text, color = "#ffd24a") {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 30px Georgia, serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(15,10,5,0.72)";
  const w = g.measureText(text).width + 28;
  const x0 = (256 - w) / 2;
  g.beginPath();
  g.roundRect ? g.roundRect(x0, 10, w, 44, 10) : g.rect(x0, 10, w, 44);
  g.fill();
  g.strokeStyle = color; g.lineWidth = 2; g.stroke();
  g.fillStyle = color;
  g.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(1.7, 0.425, 1);
  spr.position.y = 2.15;
  return spr;
}

// Goldenes "!"-Sprite für NPC-Interaktion
export function makeExclaim(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 52px Georgia, serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#ffd24a";
  g.shadowColor = "rgba(255,180,0,0.9)"; g.shadowBlur = 10;
  g.fillText("!", 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(0.4, 0.4, 1);
  spr.position.y = 2.3;
  spr.visible = false;
  return spr;
}