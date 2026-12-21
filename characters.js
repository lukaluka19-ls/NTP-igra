// ================== FIGHTERS ==================
// The fighter's name comes from the picture's file name (zebi.png -> "Zebi").
// Add  name: "..."  to override it. FATALITY = type the opponent's name during FINISH HIM.
//
// enabled   : false = shown as "COMING SOON" on the select screen (all fighters are enabled now)
// signature : the fighter's own ability (mouse combo LEFT, RIGHT, RIGHT, LEFT)
//             "chair"    - throws a (big) Herman Miller chair      -> chair fatality
//             "foosball" - throws the whole foosball table         -> foosball fatality
//             "barbell", "probaj", "tokens", "book", "beer"        (Djox, Gari, Luka, Saki, Dragan)
// face      : where the face is in the picture, in pixels:
//             x, y = centre of the face, h = height from top of hair to chin
// locked    : number of fights you must win to unlock the fighter
// Colours   : skin, shorts, trim (waistband / armour stripe), gloves

window.CHARACTERS = [
  { file: "zebi.png",   signature: "chair",    face: { x: 128, y: 112, h: 178 }, skin: "#ecbc98", shorts: "#ef6c00", trim: "#111111", gloves: "#0d47a1" },
  { file: "slavko.png", signature: "foosball", face: { x: 176, y: 124, h: 200 }, skin: "#edbb97", shorts: "#6a1b9a", trim: "#ffcc00", gloves: "#212121" },

  // ----- the rest of the crew -----
  { file: "djox.png", signature: "barbell", face: { x: 90,  y: 86,  h: 162 }, skin: "#e8b48f", shorts: "#1f3fbf", trim: "#ffffff", gloves: "#151515" },
  { file: "gari.png", signature: "probaj",  face: { x: 88,  y: 90,  h: 146 }, skin: "#d9a07a", shorts: "#c62828", trim: "#ffcc00", gloves: "#8b0000" },
  { file: "luka.png", signature: "tokens",  face: { x: 170, y: 106, h: 148 }, skin: "#f0c09a", shorts: "#111111", trim: "#d97757", gloves: "#1565c0" },
  { file: "saki.png", signature: "book",    face: { x: 88,  y: 90,  h: 156 }, skin: "#e2ad88", shorts: "#2e7d32", trim: "#ffffff", gloves: "#111111" },
  { file: "dragan(locked character) win 3 fights to unlock it.png", name: "Dragan", locked: 3,
    signature: "beer", face: { x: 112, y: 94, h: 178 }, skin: "#e9b896", shorts: "#000000", trim: "#ff1744", gloves: "#b71c1c" },
];
