// Who is picked on the 2D select screen.

export const SEL = { cur: 0, p1: -1, cpu: -1, cpuCur: 0, phase: 'p1', t: 0, left: null, right: null, cache: {}, online: null, training: false,
  outfits: [null, null], wardrobe: { slot: 0 }, arenaPicker: { cur: 0 }, arena: null };
// outfits: what each side wears (classic/state/outfitState.js); wardrobe: the row picked in the wardrobe
// arenaPicker: the arena under the cursor; arena: the one picked, null for a random one each match
// online, when two people play over the network: { controllers: [seat 0, seat 1] }
