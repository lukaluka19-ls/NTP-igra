'use strict';
// ============================================================
//  NTP FIGHTING CHAMPIONSHIP
//  Scenes: title -> select (MK3 style) -> vs -> fight
//  Every fighter is driven by an INPUT object each frame (see BLANK in input.js).
//  The local player (mouse + keyboard) and the CPU both produce that object;
//  for LAN / online play a network peer only has to send the same object.
// ============================================================
const W = 1280, H = 720;
const GROUND = 632, FLOOR_Y = 566, GRAVITY = 0.95, JUMP_VELOCITY = -19.5;
const STAGE_W = 2000, WALL_MARGIN = 60, MAX_SEPARATION = W - 160;
const MAX_HP = 100, MAX_ARMOR = 30;
const SIG_CD = 300;      // frames between signature moves
const CORBA_TIME = 60;   // frames spent drinking (a hit interrupts it)
const CORBA_HEAL = 25;   // 25% of max HP, once per match
const D2R = Math.PI / 180, TAU = Math.PI * 2;

const cv = document.getElementById('game');
const mainCtx = cv.getContext('2d', { alpha: false });
let ctx = mainCtx, RES = 1;

// ---------- math ----------
const rnd = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => value < min ? min : value > max ? max : value;
const lerpPoint = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pickRandom = list => list[(Math.random() * list.length) | 0];

// seeded random, so painted scenery looks the same every time
let SEED = 1;
function seededRandom() {
  let t = (SEED += 0x6D2B79F5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const seededRange = (min, max) => min + seededRandom() * (max - min);

// ---------- save data ----------
const store = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value == null ? fallback : JSON.parse(value);
    } catch (error) {
      console.warn('Could not read saved data', key, error);
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn('Could not save data', key, error);
    }
  },
};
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
