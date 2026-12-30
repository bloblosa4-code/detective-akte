// data.js — Alle Spieldaten: Hinweise, Dialoge, Fragen, Ränge, Platzierungen.
// Texte wörtlich aus dokumentation/02-dialoge.md und 03-hinweise.md.
// v2: Karte verkleinert auf 26×16 (Halle 26×6.5), Räume dichter bestückt.

export const CLUE_IDS = ["grundloge","bulle","joseph2","barruel","robison",
                         "humanum","protokolle","taxil","sruendebock"];

export const CLUES = {
  grundloge: {
    name: "Die erste Großloge (1717)", x: 2.3, z: 7.6, room: "archiv",
    doc: "scroll",
    text: "1717 organisierte sich die Freimaurerei mit der ersten Großloge in London. Von dort verbreitete sie sich durch ganz Europa — mit den Idealen der Aufklärung: Vernunft, Toleranz, Brüderlichkeit."
  },
  bulle: {
    name: "Die Bulle 'In eminenti' (1738)", x: 5.3, z: 6.3, room: "archiv",
    doc: "scroll",
    text: "1738 verurteilte Papst Clemens XII. die Freimaurerei mit der Bulle 'In eminenti'. Der Anfang einer langen Reihe kirchlicher Verbote — 1821 folgte das nächste päpstliche Verbot."
  },
  joseph2: {
    name: "Das Joseph-II-Verbot", x: 2.6, z: 3.2, room: "archiv",
    doc: "papers",
    text: "Kaiser Joseph II. verbot Geheimbünde wie Freimaurer und Illuminaten. Staatliche Verbote drängten den Orden in den Untergrund — wo Mythen ungestärkt wachsen konnten."
  },
  barruel: {
    name: "Barruels dreifache Verschwörung", x: 15.2, z: 6.8, room: "leesaal",
    doc: "book",
    text: "Abbé Augustin Barruel behauptete nach der Französischen Revolution: Freimaurer, Illuminaten und Philosophen (Voltaire, Diderot …) hätten gemeinsam Thron und Altar gestürzt — nachzulesen in seinen 'Mémoires pour servir à l'histoire du jacobinisme'."
  },
  robison: {
    name: "Robisons 'Beweise' (1797)", x: 18.3, z: 5.6, room: "leesaal",
    doc: "book",
    text: "John Robison lieferte 1797 mit 'Beweise einer Verschwörung gegen alle Religionen' den 'Nachweis' einer Weltverschwörung. Die These eroberte Europa — auch die USA (Pastor Jedidiah Morse)."
  },
  humanum: {
    name: "Enzyklika 'Humanum genus' (1884)", x: 22.2, z: 7.2, room: "buero",
    doc: "scroll",
    text: "Papst Leo XIII. verurteilte 1884 mit der Enzyklika 'Humanum genus' die Freimaurerei — die Fiktion der 'bösen Sekte' war bis in den Vatikan verankert."
  },
  protokolle: {
    name: "Die Protokolle der Weisen von Zion", x: 9.9, z: 6.9, room: "druckerei",
    doc: "papers",
    text: "Die 'Protokolle der Weisen von Zion' sind eine erwiesene Fälschung — wurden aber zum zentralen Propaganda-Text der jüdisch-freimaurerischen Weltverschwörungs-Legende."
  },
  taxil: {
    name: "Taxils Geständnis (1897)", x: 8.3, z: 3.4, room: "druckerei",
    doc: "book",
    text: "Léo Taxil, Autor von 'Synagogen des Satans', gestand 1897 öffentlich: seine Verschwörungsgeschichten waren erfunden — der größte Hoax dieser Art. Doch die Theorien lebten weiter und wurden immer neu belebt."
  },
  sruendebock: {
    name: "Heise & Wichtl (1919): Der Sündenbock", x: 6.2, z: 12.2, room: "halle",
    doc: "papers",
    text: "Nach dem 1. Weltkrieg wurden Freimaurer für die Niederlage und den Versailler 'Diktatfrieden' verantwortlich gemacht — Karl Heise und Friedrich Wichtl prägten 1919 die Legende. Seit über drei Jahrhunderte spielt diese Gruppe die Sündenbock-Rolle."
  }
};

export const ROOMS = {
  archiv:    { name: "Archiv",              x1: 0,    z1: 0,   x2: 7,    z2: 9.5 },
  druckerei: { name: "Druckerei-Werkstatt", x1: 7,    z1: 0,   x2: 13.5, z2: 9.5 },
  leesaal:   { name: "Lesesaal",            x1: 13.5, z1: 0,   x2: 20,   z2: 9.5 },
  buero:     { name: "Direktorenbüro",      x1: 20,   z1: 0,   x2: 26,   z2: 9.5 },
  halle:     { name: "Eingangshalle",       x1: 0,    z1: 9.5, x2: 26,   z2: 16 },
};

// Türdurchbrüche in der inneren Wand (z=9.5): Archiv, Druckerei, Lesesaal, Büro
export const DOORS = [ { x: 3.2, z: 9.5 }, { x: 9.2, z: 9.5 },
                       { x: 16.5, z: 9.5 }, { x: 22.5, z: 9.5 } ];

export const NPCs = [
  { id: "archivar",   name: "Archivar",       x: 4.3,  z: 5.3,  color: "#c084fc", clue: "bulle",
    portrait: "archivar",   mood: "Ruhig, gelehrig" },
  { id: "historiker", name: "Historiker",     x: 15.6, z: 5.2,  color: "#60a5fa", clue: "barruel",
    portrait: "historiker", mood: "Sachlich, grundständig" },
  { id: "typograf",   name: "Typograf",       x: 9.4,  z: 5.4,  color: "#fb923c", clue: "protokolle",
    portrait: "typograf",   mood: "Flink, nervös" },
  { id: "zeuge",      name: "Der Zeitzeuge",  x: 7.6,  z: 13.0, color: "#f87171", clue: "sruendebock",
    portrait: "zeuge",      mood: "Alt, bedächtig" },
];

// 16 Zeugen-Dialogzeilen (audio-Key = assets/audio/<key>.mp3)
export const DIALOGS = {
  archivar: [
    { audio: "archivar-0", text: "Aha, ein Ermittler! Ich bin der Archivar dieses Museums. Sie wollen wissen, warum die Freimaurer so verhasst waren?" },
    { audio: "archivar-1", text: "Alles begann 1717 mit der ersten Großloge in London. Vernunft, Toleranz, Brüderlichkeit — Ideale der Aufklärung. Aber die Mächtigen wurden misstrauisch." },
    { audio: "archivar-2", text: "1738 verurteilte Papst Clemens XII. die Freimaurerei mit der Bulle 'In eminenti'. Es folgten staatliche Verbote — zum Beispiel von Kaiser Joseph II." },
    { audio: "archivar-3", text: "Je mehr man verbot, desto mehr mystisierte man. Aus Vorurteilen wurden Verschwörungstheorien. Nehmen Sie diesen Abdruck mit — er ist der Anfang aller Legende." },
  ],
  historiker: [
    { audio: "historiker-0", text: "Sie wollen die Wurzel der Verschwörungstheorien kennen? Nach der Französischen Revolution war der Adel zerrissen — und suchte Schuldige." },
    { audio: "historiker-1", text: "Abbé Augustin Barruel erfand den Masterplan: Freimaurer, Illuminaten und Philosophen wie Voltaire und Diderot — alle gemeinsam gegen Thron und Altar." },
    { audio: "historiker-2", text: "Sein Werk 'Mémoires pour servir à l'histoire du jacobinisme' machte die Legende weltberühmt. John Robison lieferte 1797 die 'Beweise' hinterher." },
    { audio: "historiker-3", text: "Hier, das Originalpassage aus Barruel. Bewahren Sie sie gut auf — sie ist der Kern, auf den alle späteren Mythen aufbauten." },
  ],
  typograf: [
    { audio: "typograf-0", text: "Pssst! Du musst mir helfen. Ich bin der Typograf — und ich habe einmal etwas Schreckliches gedruckt." },
    { audio: "typograf-1", text: "Die 'Protokolle der Weisen von Zion'! Eine Fälschung, keine Sekunde echt — aber sie wurden als 'Beweis' für eine jüdisch-freimaurerische Weltverschwörung verkauft." },
    { audio: "typograf-2", text: "Tausende Male, in alle Welt. Ein Gift, das die Geschichte über ein Jahrhundert vergiftete." },
    { audio: "typograf-3", text: "Nimm die Protokolle mit — und lies sie genau: Das ist Propaganda, keine Geschichte. Die Zeitungszeugen dort hinten wissen noch mehr." },
  ],
  zeuge: [
    { audio: "zeuge-0", text: "Junger Ermittler … 1918: Der Krieg ist verloren, und alle suchen einen Schuldigen." },
    { audio: "zeuge-1", text: "Nicht das Militär. Nicht die Politik. Ein innerer Feind! Die Freimaurer! Sie sollen die Niederlage und den 'Diktatfrieden' von Versailles verantwortet haben." },
    { audio: "zeuge-2", text: "Karl Heise und Friedrich Wichtl schrieben es 1919 schwarz auf weiß. Aus Vorurteilen werden Verschwörungstheorien — aus einem Orden werden Sündenböcke." },
    { audio: "zeuge-3", text: "Drei Jahrhunderte schon spielt diese Gruppe die Sündenbock-Rolle. Nimm dieses Dokument mit — es zeigt, wie hoch die Welle damals war." },
  ],
};

export const RANKS = [
  { min: 12, id: "legend", name: "Legende der Aufklärung", audio: "rank-legend" },
  { min: 9,  id: "chef",   name: "Chef-Ermittler",          audio: "rank-chef" },
  { min: 6,  id: "junior", name: "Junior-Detektiv",         audio: "rank-junior" },
  { min: 0,  id: "zeug",   name: "Zeugenanwärter",          audio: "rank-zeug" },
];

export function rankForPoints(points) {
  for (const r of RANKS) if (points >= r.min) return r;
  return RANKS[RANKS.length - 1];
}

export const BOARD_POS = { x: 18.9, z: 10.15 };
export const SPAWN = { x: 16.0, z: 14.0 };
export const CLUE_THRESHOLD = 6;