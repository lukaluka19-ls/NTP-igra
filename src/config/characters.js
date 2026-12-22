// ================== FIGHTERS ==================
// Pictures live in public/images/fighters/. The fighter's name comes from the file name (zebi.png -> "Zebi").
// Add  name: "..."  to override it. FATALITY = type the opponent's name during FINISH HIM.
//
// enabled   : false = shown as "COMING SOON" on the select screen (all fighters are enabled now)
// signature : the fighter's own ability (mouse combo LEFT, RIGHT, RIGHT, LEFT)
//             "chair"    - throws a (big) Herman Miller chair      -> chair fatality
//             "foosball" - a footballer pops up under the opponent -> foosball fatality
//             "barbell", "probaj", "tokens", "book", "beer"        (Djox, Gari, Luka, Saki, Dragan)
//             "pumpkin", "headbutt", "psychic", "football"         (Ludaja, Zoki, Kosmajac, Kare)
// superAbility : the full-meter move (RIGHT, LEFT, LEFT, RIGHT). Left out = the stand-in "placeholder"
//             "centaur", "skewer", "bench", "penalty", "context", "overflow", "flood",
//             "pumpkinhead", "corner", "levitation", "tackle"  (in the order below)
// face      : where the face is in the picture, in pixels:
//             x, y = centre of the face, h = height from top of hair to chin
// locked    : number of fights you must win to unlock the fighter
// Colours   : skin, shorts, trim (waistband / armour stripe), gloves

export const CHARACTERS = [
  { file: "zebi.png",   signature: "chair", superAbility: "centaur", face: { x: 128, y: 112, h: 178 }, skin: "#ecbc98", shorts: "#ef6c00", trim: "#111111", gloves: "#0d47a1" },
  { file: "slavko.png", signature: "foosball", superAbility: "skewer", face: { x: 176, y: 124, h: 200 }, skin: "#edbb97", shorts: "#6a1b9a", trim: "#ffcc00", gloves: "#212121" },

  // ----- the rest of the crew -----
  { file: "djox.png", signature: "barbell", superAbility: "bench", face: { x: 90,  y: 86,  h: 162 }, skin: "#e8b48f", shorts: "#1f3fbf", trim: "#ffffff", gloves: "#151515" },
  { file: "gari.png", signature: "probaj", superAbility: "penalty",  face: { x: 88,  y: 90,  h: 146 }, skin: "#d9a07a", shorts: "#c62828", trim: "#ffcc00", gloves: "#8b0000" },
  { file: "luka.png", signature: "tokens", superAbility: "context",  face: { x: 170, y: 106, h: 148 }, skin: "#f0c09a", shorts: "#111111", trim: "#d97757", gloves: "#1565c0" },
  { file: "saki.png", signature: "book", superAbility: "overflow",    face: { x: 88,  y: 90,  h: 156 }, skin: "#e2ad88", shorts: "#2e7d32", trim: "#ffffff", gloves: "#111111" },
  { file: "dragan.png", name: "Dragan", locked: 3,
    signature: "beer", superAbility: "flood", face: { x: 112, y: 94, h: 178 }, skin: "#e9b896", shorts: "#000000", trim: "#ff1744", gloves: "#b71c1c" },
  { file: "Ludaja.png",   signature: "pumpkin", superAbility: "pumpkinhead",  face: { x: 72,  y: 90,  h: 152 }, skin: "#efc3a0", shorts: "#e65100", trim: "#1b1b1b", gloves: "#33691e" },
  { file: "Zoki.png",     signature: "headbutt", superAbility: "corner", face: { x: 148, y: 140, h: 212 }, skin: "#efbf9c", shorts: "#1565c0", trim: "#ffffff", gloves: "#0d47a1" },
  { file: "Kosmajac.png", signature: "psychic", superAbility: "levitation",  face: { x: 73,  y: 92,  h: 150 }, skin: "#e3ad8a", shorts: "#4a148c", trim: "#e1bee7", gloves: "#311b92" },
  { file: "Kare.png",     signature: "football", superAbility: "tackle", face: { x: 100, y: 108, h: 200 }, skin: "#f1c6a6", shorts: "#ffffff", trim: "#c62828", gloves: "#212121" },
];
