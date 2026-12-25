// How a fighter stands, walks and blocks, picked in the wardrobe (the stance slot of classic/config/wardrobe.js).
// Drawing only: hit boxes, reach and speed are the same in every stance.
//
// stand : the pose, in the angles of poses.js      block: what changes in it while blocking
// free  : where the hands that are not striking go; left out = as they are in the stance
// low   : the same for the hands in a crouch; left out = the ordinary guard
// sway  : how far the weight shifts (1 = calm)     bounce: [px, speed] of hopping on the toes

import { POSES } from './poses.js';

const HIGH_ARMS = { tA: -3, fSh: 62, fEl: 92, rSh: 12, rEl: 100 };
const TIGHT_ARMS = { tA: 2, fSh: 72, fEl: 108, rSh: 60, rEl: 120 };

export const STANCES = {
  karate: {
    stand: { tA: 3, fSh: 46, fEl: 62, rSh: -32, rEl: 112, fTh: 47, fKn: -50, rTh: -36, rKn: -3 },
    block: HIGH_ARMS,
    // the other fist is pulled back to the hip as one strikes
    free: { front: { fSh: -30, fEl: 112 }, rear: { rSh: -38, rEl: 116 } },
    low: { fSh: 74, fEl: 38, rSh: -22, rEl: 108 },
    sway: 1, bounce: [2.2, 0.11],
  },
  boxing: { stand: POSES.idle, block: POSES.block, sway: 1, bounce: [2.6, 0.16] },
  muaythai: {
    stand: { tA: -2, fSh: 74, fEl: 84, rSh: 58, rEl: 104, fTh: 24, fKn: -40, rTh: -14, rKn: -6 },
    block: TIGHT_ARMS, sway: 0.7, bounce: [4, 0.2],
  },
  // side on, light on the toes, the lead hand low
  dragon: {
    stand: { tA: -4, fSh: 30, fEl: 52, rSh: 42, rEl: 122, fTh: 36, fKn: -52, rTh: -34, rKn: -22 },
    block: HIGH_ARMS, sway: 0.8, bounce: [6, 0.27],
  },
  // on the rear leg, the front knee up and both arms spread like wings
  crane: {
    stand: { tA: 0, fSh: 112, fEl: 34, rSh: -112, rEl: -34, fTh: 92, fKn: -102, rTh: -2, rKn: -6 },
    block: { fSh: 70, fEl: 100, rSh: 50, rEl: 118 }, sway: 0.5, bounce: [1.2, 0.08],
  },
  wrestler: {
    stand: { tA: 34, fSh: 66, fEl: 26, rSh: 44, rEl: 44, fTh: 54, fKn: -78, rTh: -10, rKn: -48 },
    block: { tA: 26, fSh: 80, fEl: 98, rSh: 66, rEl: 112 }, sway: 1.6, bounce: [2.5, 0.12],
  },
  drunken: {
    stand: { tA: -10, fSh: 66, fEl: 78, rSh: 16, rEl: 104, fTh: 36, fKn: -46, rTh: -20, rKn: -34 },
    block: HIGH_ARMS, sway: 4.5, bounce: [4, 0.07],
  },
  // hands down, chin out
  cocky: {
    stand: { tA: -9, fSh: -4, fEl: 20, rSh: -14, rEl: 24, fTh: 18, fKn: -14, rTh: -14, rKn: -4 },
    block: TIGHT_ARMS, sway: 1.8, bounce: [2, 0.09],
  },
};

export const DEFAULT_STANCE = 'karate';
