// Who is picked on the select screen.

export const SEL = { cur: 0, p1: -1, cpu: -1, cpuCur: 0, phase: 'p1', t: 0, left: null, right: null, cache: {}, online: null, training: false,
  outfits: [null, null], wardrobe: { slot: 0 }, arenaPicker: { cur: 0 }, arena: null,
  keys3d: [null, null], arena3d: 'river', bench3d: false };
// keys3d: who you and your opponent are in the 3D fight, as chosen or asked for by the address
// arena3d: where they fight, a key of the 3D mode's arena table or 'random'
// bench3d: the address asks for the benchmark, until the fight takes it
// outfits: what each side wears (state/outfitState.js); wardrobe: the row picked in the wardrobe
// arenaPicker: the arena under the cursor; arena: the one picked, null for a random one each match
// online, when two people play over the network: { controllers: [seat 0, seat 1] }
