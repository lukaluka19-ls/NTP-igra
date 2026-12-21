'use strict';
// Everything that changes during a session.

let totalWins = store.get('ntp_wins', 0);
const settings = Object.assign({ music: true, voice: true }, store.get('ntp_settings', {}));
const saveSettings = () => store.set('ntp_settings', settings);

// ---------- game state ----------
const G = {
  scene: 'title', phase: 'intro', phaseT: 0, frame: 0, round: 1, wins: [0, 0], time: 0,
  fighters: [], effects: [], projectiles: [], decals: [], combos: [null, null], banner: null,
  hitstop: 0, slowmo: 0, shake: 0, flash: 0, flashColor: '#fff', dark: 0, darkT: 0,
  winner: -1, lastHow: '', newUnlock: null, finisher: -1, finishT: 0, fat: null,
  cam: STAGE_W / 2, typed: '', cpuType: false, audioOn: false, hover: false,
};
