// ================== WARDROBE ==================
// Clothes a player picks after choosing a fighter. They only change how the fighter looks.
//
// Slots: head, face, top, hands, bottom, feet, stance. Each slot lists its items; the first is "nothing" (the plain fight shorts, bare feet...).
// color : the item's starting colour, an index into PALETTE (the player can change it)
// covers: body parts the cloth hides, as [from, to] along the bone (0 = first joint, 1 = second;
//         -9 / 9 = past the end). Parts: torso (hip to neck), upperArm, foreArm, thigh, shin, foot.
// extra : a shape drawn on top (hood, skirt, belt, suit, collar, vest, zip, cape), see classic/entities/fighters/clothes.js
// pattern: printed on the cloth: stripes (down the side), hoops (across), tartan, dots
// Hats and face pieces are drawn whole by clothes.js; add a drawer there for a new one.
// Hands are drawn by classic/entities/fighters/hands.js; a bat or sword is held in the front hand. Looks only: reach never changes.

export const PALETTE = [
  '#f5f5f5', '#1b1b1b', '#c62828', '#1565c0', '#2e7d32', '#f9a825',
  '#6a1b9a', '#ef6c00', '#ec407a', '#5d4037', '#546e7a', '#3949ab',
  '#00897b', '#fdd835', '#8d6e63', '#212f3d',
];

const ALL = [-9, 9];

export const WARDROBE = {
  head: [
    { key: 'none', name: 'Nothing' },
    { key: 'cap', name: 'Cap', color: 2 },
    { key: 'beanie', name: 'Beanie', color: 1 },
    { key: 'kippah', name: 'Kippah', color: 11 },
    { key: 'cowboy', name: 'Cowboy hat', color: 9 },
    { key: 'headband', name: 'Headband', color: 2 },
    { key: 'party', name: 'Party hat', color: 8 },
    { key: 'crown', name: 'Crown', color: 5 },
    { key: 'viking', name: 'Viking helmet', color: 10 },
    { key: 'beret', name: 'Beret', color: 1 },
    { key: 'tophat', name: 'Top hat', color: 1 },
    { key: 'bucket', name: 'Bucket hat', color: 14 },
    { key: 'hardhat', name: 'Hard hat', color: 13 },
    { key: 'santa', name: 'Santa hat', color: 2 },
    { key: 'chef', name: 'Chef hat', color: 0 },
    { key: 'wizard', name: 'Wizard hat', color: 6 },
    { key: 'bandana', name: 'Bandana', color: 3 },
    { key: 'mohawk', name: 'Mohawk', color: 8 },
  ],
  face: [
    { key: 'none', name: 'Nothing' },
    { key: 'sunglasses', name: 'Sunglasses', color: 1 },
    { key: 'glasses', name: 'Round glasses', color: 9 },
    { key: 'mustache', name: 'Moustache', color: 9 },
    { key: 'eyepatch', name: 'Eye patch', color: 1 },
    { key: 'clown', name: 'Clown nose', color: 2 },
    { key: 'mouthguard', name: 'Mouthguard', color: 3 },
  ],
  top: [
    { key: 'none', name: 'Nothing' },
    { key: 'tshirt', name: 'T-shirt', color: 0, covers: { torso: [0.1, 0.95], upperArm: [-9, 0.5] } },
    { key: 'tank', name: 'Tank top', color: 1, covers: { torso: [0.1, 0.92] } },
    { key: 'longsleeve', name: 'Long sleeve', color: 3, covers: { torso: [0.1, 0.95], upperArm: ALL, foreArm: [-9, 0.9] } },
    { key: 'hoodie', name: 'Hoodie', color: 10, covers: { torso: [0.02, 0.95], upperArm: ALL, foreArm: [-9, 0.92] }, extra: 'hood' },
    { key: 'gi', name: 'Karate gi', color: 0, covers: { torso: [0.02, 0.95], upperArm: ALL, foreArm: [-9, 0.45] }, extra: 'belt' },
    { key: 'polo', name: 'Polo shirt', color: 12, covers: { torso: [0.1, 0.95], upperArm: [-9, 0.45] }, extra: 'collar' },
    { key: 'jersey', name: 'Football shirt', color: 2, covers: { torso: [0.1, 0.95], upperArm: [-9, 0.5] }, pattern: 'hoops' },
    { key: 'tracktop', name: 'Track jacket', color: 11, covers: { torso: [0.04, 0.95], upperArm: ALL, foreArm: [-9, 0.9] }, pattern: 'stripes', extra: 'zip' },
    { key: 'leather', name: 'Leather jacket', color: 1, covers: { torso: [0.04, 0.95], upperArm: ALL, foreArm: [-9, 0.9] }, extra: 'zip' },
    { key: 'suit', name: 'Suit and tie', color: 15, covers: { torso: [0.02, 0.95], upperArm: ALL, foreArm: [-9, 0.88] }, extra: 'suit' },
    { key: 'vest', name: 'Waistcoat', color: 9, covers: { torso: [0.1, 0.9] }, extra: 'vest' },
    { key: 'cape', name: 'Superhero cape', color: 2, extra: 'cape' },
  ],
  hands: [
    { key: 'none', name: 'Own gloves' },
    { key: 'boxing', name: 'Boxing gloves', color: 2 },
    { key: 'mma', name: 'MMA gloves', color: 1 },
    { key: 'bare', name: 'Bare knuckles', color: 0 },
    { key: 'knuckles', name: 'Brass knuckles', color: 5 },
    { key: 'bat', name: 'Baseball bat', color: 14 },
    { key: 'sword', name: 'Sword', color: 9 },
  ],
  bottom: [
    { key: 'none', name: 'Fight shorts' },
    { key: 'trousers', name: 'Trousers', color: 1, covers: { torso: [-9, 0.16], thigh: ALL, shin: [-9, 0.92] } },
    { key: 'jeans', name: 'Jeans', color: 11, covers: { torso: [-9, 0.16], thigh: ALL, shin: [-9, 0.92] } },
    { key: 'joggers', name: 'Joggers', color: 10, covers: { torso: [-9, 0.16], thigh: ALL, shin: [-9, 0.8] } },
    // the skirt shape is drawn on top; covers paints the same cloth over the trunks, so none peeks out when he bends
    { key: 'skirt', name: 'Skirt', color: 8, extra: 'skirt', covers: { torso: [-9, 0.16], thigh: [-9, 0.8] } },
    { key: 'kilt', name: 'Kilt', color: 4, extra: 'skirt', pattern: 'tartan', covers: { torso: [-9, 0.16], thigh: [-9, 0.8] } },
    { key: 'trackpants', name: 'Track pants', color: 11, covers: { torso: [-9, 0.16], thigh: ALL, shin: [-9, 0.88] }, pattern: 'stripes' },
    { key: 'cargo', name: 'Cargo shorts', color: 14, covers: { torso: [-9, 0.16], thigh: [-9, 0.95] } },
    { key: 'board', name: 'Beach shorts', color: 12, covers: { torso: [-9, 0.16], thigh: [-9, 0.9] }, pattern: 'dots' },
  ],
  feet: [
    { key: 'none', name: 'Barefoot' },
    { key: 'sneakers', name: 'Sneakers', color: 0, covers: { foot: ALL, shin: [0.9, 9] } },
    { key: 'boots', name: 'Boots', color: 9, covers: { foot: ALL, shin: [0.6, 9] } },
    { key: 'socks', name: 'Long socks', color: 0, covers: { foot: ALL, shin: [0.45, 9] } },
    { key: 'hightops', name: 'High-tops', color: 2, covers: { foot: ALL, shin: [0.72, 9] } },
    { key: 'dress', name: 'Dress shoes', color: 1, covers: { foot: ALL, shin: [0.95, 9] } },
    { key: 'sandals', name: 'Sandals', color: 9 },
  ],
  // not cloth: how he stands, see classic/constants/stances.js
  stance: [
    { key: 'karate', name: 'Karate' },
    { key: 'boxing', name: 'Boxing' },
    { key: 'muaythai', name: 'Muay Thai' },
    { key: 'dragon', name: 'Dragon' },
    { key: 'crane', name: 'Crane kick' },
    { key: 'wrestler', name: 'Wrestler' },
    { key: 'drunken', name: 'Drunken master' },
    { key: 'cocky', name: 'Hands down' },
  ],
};

export const SLOTS = Object.keys(WARDROBE);

// what a fighter wears when nobody chose: nothing but the fight shorts, in the first stance
export const PLAIN_OUTFIT = Object.freeze(Object.fromEntries(SLOTS.map(slot => [slot, Object.freeze({ item: WARDROBE[slot][0].key, color: 0 })])));
