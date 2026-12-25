// What was chosen for the 3D fight, on its screens or by the address, and how low it has got.

export const state3d = {
  keys: [null, null], arena: 'river', isBench: false, isTraining: false, lowestShare: 1, online: null, flight: null,
};
// keys: who fights, you first, then your teammates, then as many opponents, as chosen or asked for by the address
// arena: where they fight, a key of the arena table or 'random'
// isBench: the address asks for the benchmark, until the fight takes it
// lowestShare: share of their health the worse off has left in the fight
// online: the link to the other players of an online match (online/matchLink.js), or null
// flight: the one on screen, for the console (window.__state3d) alone
