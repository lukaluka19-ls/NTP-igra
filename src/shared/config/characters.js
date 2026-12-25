// ================== FIGHTERS ==================
// Pictures live in public/images/fighters/. The fighter's name comes from the file name (zebi.png -> "Zebi").
// Add  name: "..."  to override it. FATALITY = type the opponent's name during FINISH HIM.
//
// enabled   : false = shown as "COMING SOON" on the select screen (all fighters are enabled now)
// signature : the fighter's own ability (in the 2D game the mouse combo LEFT, RIGHT, RIGHT, LEFT)
//             "chair"    - throws a (big) Herman Miller chair      -> chair fatality
//             "foosball" - a footballer pops up under the opponent -> foosball fatality
//             "barbell", "probaj", "tokens", "book", "beer"        (Djox, Gari, Luka, Saki, Dragan)
//             "pumpkin", "headbutt", "psychic", "football"         (Ludaja, Zoki, Kosmajac, Kare)
//             "sniff"    - snorts glue: 15% stronger for 2 s          (Mare) -> glued fatality
//             "tiger"    - a tiger pounces once and runs away        (Kumara) -> party fatality
//             "tickets"  - three Azure DevOps tickets in a fan          (Neven) -> padel fatality
//             "pills"    - 4 red pills: +50% damage, win in 15 s or die  (Mirta, also his super)
//             "guitar"   - a riff that swaps left and right           (Kofi) -> piano fatality
//             "egg"      - an egg with his face on it                 (Rajs) -> tableflip fatality
//             "trovanje" - spits poison that drains health         (Vladimir) -> bill fatality
// superAbility : the full-meter move (in the 2D game RIGHT, LEFT, LEFT, RIGHT). Left out = the stand-in "placeholder"
//             "centaur", "skewer", "bench", "penalty", "context", "overflow", "flood",
//             "pumpkinhead", "corner", "levitation", "tackle", "superglue", "elephant",
//             "rage", "pills", "prava", "lift", "timesheet"  (in the order below)
// head      : the head cut out of a photo (no background, no neck), in public/images/heads/; worn in the fight.
//             Without it the fight shows the photo in an oval.
// eyes      : the pupils in the head photo, in pixels [left x, y, right x, y]; mouth: the middle of the lips [x, y].
//             Glasses, moustaches and other face pieces are fitted to them.
// crown     : the top of the hair, then the left and right edge of the head across the forehead, in pixels [top, left, right].
//             Hats are fitted to it.
// looks     : "left" when the face in the head photo is turned to the left, so it is mirrored to look where the fighter faces
// face      : where the face is in the picture, in pixels:
//             x, y = centre of the face, h = height from top of hair to chin
// flag      : a flag dropped from the top of the screen when he wins the match ("thai"; FLAGS in classic/entities/props/winFlag.js)
// locked    : number of fights you must win to unlock the fighter
// Colours   : skin, shorts, trim (waistband and stripes of the trunks), gloves

export const CHARACTERS = [
  { file: "zebi.png", head: "zebi.png", eyes: [44, 107, 97, 106], mouth: [70, 157], crown: [7, 9, 151], looks: "left",   signature: "chair", superAbility: "centaur",    face: { x: 128, y: 112, h: 178 }, skin: "#ddaf94", shorts: "#ef6c00", trim: "#111111", gloves: "#0d47a1" },
  { file: "slavko.png", head: "slavko.png", eyes: [56, 99, 110, 99], mouth: [83, 154], crown: [4, 18, 131], signature: "foosball", superAbility: "skewer", face: { x: 176, y: 124, h: 200 }, skin: "#e6c4a8", shorts: "#6a1b9a", trim: "#ffcc00", gloves: "#212121" },

  // ----- the rest of the crew -----
  { file: "djox.png", head: "djox.png", eyes: [34, 88, 71, 82], mouth: [59, 122], crown: [5, 5, 115], looks: "left", signature: "barbell", superAbility: "bench", face: { x: 90,  y: 86,  h: 162 }, skin: "#e9bca0", shorts: "#1f3fbf", trim: "#ffffff", gloves: "#151515" },
  { file: "gari.png", head: "gari.png", eyes: [28, 75, 67, 74], mouth: [43, 111], crown: [6, 4, 103], looks: "left", signature: "probaj", superAbility: "penalty",  face: { x: 88,  y: 90,  h: 146 }, skin: "#e4aa80", shorts: "#c62828", trim: "#ffcc00", gloves: "#8b0000" },
  { file: "luka.png", head: "luka.png", eyes: [56, 79, 89, 83], mouth: [69, 119], crown: [4, 13, 108], signature: "tokens", superAbility: "context",  face: { x: 170, y: 106, h: 148 }, skin: "#f1c1a1", shorts: "#111111", trim: "#d97757", gloves: "#1565c0" },
  { file: "saki.png", head: "saki.png", eyes: [33, 56, 64, 55], mouth: [47, 86], crown: [4, 10, 80], signature: "book", superAbility: "overflow",    face: { x: 88,  y: 90,  h: 156 }, skin: "#dbac96", shorts: "#2e7d32", trim: "#ffffff", gloves: "#111111" },
  { file: "dragan.png", head: "dragan.png", eyes: [65, 105, 118, 105], mouth: [93, 156], crown: [5, 13, 136], name: "Dragan",
    signature: "beer", superAbility: "flood", face: { x: 112, y: 94, h: 178 }, skin: "#dcb39f", shorts: "#000000", trim: "#ff1744", gloves: "#b71c1c" },
  { file: "Ludaja.png", head: "ludaja.png", eyes: [46, 80, 89, 82], mouth: [67, 123], crown: [7, 7, 115],   signature: "pumpkin", superAbility: "pumpkinhead",  face: { x: 72,  y: 90,  h: 152 }, skin: "#e1bba9", shorts: "#e65100", trim: "#1b1b1b", gloves: "#33691e" },
  { file: "Zoki.png", head: "zoki.png", eyes: [42, 107, 94, 99], mouth: [76, 161], crown: [5, 4, 141], looks: "left",     signature: "headbutt", superAbility: "corner", face: { x: 148, y: 140, h: 212 }, skin: "#edbb9d", shorts: "#1565c0", trim: "#ffffff", gloves: "#0d47a1" },
  { file: "Kosmajac.png", head: "kosmajac.png", eyes: [41, 74, 83, 70], mouth: [72, 113], crown: [4, 6, 93], signature: "psychic", superAbility: "levitation",  face: { x: 73,  y: 92,  h: 150 }, skin: "#dba380", shorts: "#4a148c", trim: "#e1bee7", gloves: "#311b92" },
  { file: "Kare.png", head: "kare.png", eyes: [56, 105, 101, 106], mouth: [79, 156], crown: [5, 5, 143],     signature: "football", superAbility: "tackle", face: { x: 100, y: 108, h: 200 }, skin: "#dfad8f", shorts: "#ffffff", trim: "#c62828", gloves: "#212121" },
  { file: "mare.png", head: "mare.png", eyes: [91, 129, 161, 130], mouth: [122, 207], crown: [4, 5, 197], signature: "sniff", superAbility: "superglue", face: { x: 115, y: 140, h: 255 }, skin: "#dcab92", shorts: "#ff8f00", trim: "#c62828", gloves: "#eceff1" },
  { file: "kumara.png", head: "kumara.png", eyes: [37, 92, 78, 91], mouth: [58, 136], crown: [4, 8, 120], signature: "tiger", superAbility: "elephant", flag: "thai", face: { x: 84, y: 135, h: 205 }, skin: "#e9bea6", shorts: "#1a237e", trim: "#d32f2f", gloves: "#d32f2f" },
  { file: "neven.png", head: "neven.png", eyes: [45, 91, 88, 91], mouth: [65, 129], crown: [4, 10, 114], signature: "tickets", superAbility: "rage", face: { x: 106, y: 105, h: 190 }, skin: "#ebbfa5", shorts: "#0078d4", trim: "#ffffff", gloves: "#111111" },
  { file: "mirta.png", head: "mirta.png", eyes: [30, 81, 75, 78], mouth: [56, 128], crown: [3, 9, 115], signature: "pills", superAbility: "pills", face: { x: 113, y: 115, h: 190 }, skin: "#d9a68a", shorts: "#b71c1c", trim: "#ffffff", gloves: "#fdd835" },
  { file: "kofi.png", head: "kofi.png", eyes: [25, 73, 61, 73], mouth: [43, 99], crown: [4, 5, 80], signature: "guitar", superAbility: "prava", face: { x: 89, y: 88, h: 150 }, skin: "#efc3a8", shorts: "#5d4037", trim: "#ffd54f", gloves: "#4e342e" },
  { file: "rajs.png", head: "rajs.png", eyes: [20, 74, 61, 74], mouth: [44, 117], crown: [3, 14, 120], looks: "left", signature: "egg", superAbility: "lift", face: { x: 88, y: 98, h: 170 }, skin: "#dcb29b", shorts: "#2e7d32", trim: "#ffffff", gloves: "#1565c0" },
  { file: "vladimir.png", head: "vladimir.png", eyes: [39, 82, 80, 81], mouth: [63, 127], crown: [3, 6, 113], signature: "trovanje", superAbility: "timesheet", face: { x: 121, y: 118, h: 162 }, skin: "#dda98a", shorts: "#1a237e", trim: "#7cff3a", gloves: "#2e7d32" },
];
