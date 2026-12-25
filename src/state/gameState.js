// What changes during a fight.

import { STAGE_W } from '../constants/game.js';

export const G = {
  phase: 'intro', phaseT: 0, frame: 0, round: 1, wins: [0, 0], time: 0,
  fighters: [], effects: [], projectiles: [], decals: [], combos: [null, null], banner: null,
  hitstop: 0, slowmo: 0, shake: 0, flash: 0, flashColor: '#fff', dark: 0, darkT: 0,
  winner: -1, lastHow: '', newUnlock: null, finisher: -1, finishT: 0, fat: null, moonBroken: false,
  cam: STAGE_W / 2, typed: '', cpuType: false,
  showBoxes: false,     // tuning view, F2
  punch: 0, punchX: 0, punchY: 0,      // camera punch-in on hard hits
  arena: null, zoom: 1,
  training: false, dummyMode: 0, trainingStats: null,
  lowestShare3d: 1,     // share of their health the worse off has left in the 3D fight
};
