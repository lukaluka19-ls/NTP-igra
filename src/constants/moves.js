// Attack and projectile data.

import { GROUND } from './game.js';

// ============================================================
//  MOVE DATA  (frames are 1/60 s)
//  Mouse strings: L = left punch, R = right punch
//    L jab · R cross · L R L hook · R R body kick · L L R roundhouse · L R R L signature
//    S + L uppercut · S + R sweep · in the air L / R · forward + R up close = throw
// ============================================================
export const ATTACKS = {
  jab:        { pose: 'jab',        startup: 3,  active: 3,  recover: 7,  dmg: 4,  limb: 'fHand', kb: 2,  stun: 14, type: 'high', hitstop: 5, blockstop: 4, blockstun: 10 },
  cross:      { pose: 'cross',      startup: 4,  active: 3,  recover: 9,  dmg: 7,  limb: 'rHand', kb: 3,  stun: 17, type: 'high', hitstop: 6, blockstop: 4, blockstun: 12 },
  hook:       { pose: 'hook',       startup: 5,  active: 4,  recover: 12, dmg: 9,  limb: 'fHand', kb: 7,  stun: 20, type: 'high', heavy: true, hitstop: 9, blockstop: 6, blockstun: 15 },
  bodykick:   { pose: 'kick',       startup: 7,  active: 4,  recover: 13, dmg: 9,  limb: 'fToe',  kb: 8,  stun: 20, type: 'mid', heavy: true, hitstop: 9, blockstop: 6, blockstun: 15 },
  roundhouse: { pose: 'roundhouse', startup: 9,  active: 5,  recover: 17, dmg: 13, limb: 'fToe',  kb: 12, launch: -10, knockdown: true, type: 'high', heavy: true, hitstop: 12, blockstop: 7, blockstun: 18 },
  uppercut:   { pose: 'uppercut',   startup: 5,  active: 5,  recover: 16, dmg: 11, limb: 'fHand', kb: 5,  launch: -15, knockdown: true, type: 'mid', heavy: true, hitstop: 11, blockstop: 7, blockstun: 17 },
  sweep:      { pose: 'sweep',      startup: 7,  active: 5,  recover: 16, dmg: 8,  limb: 'fToe',  kb: 3,  launch: -6, knockdown: true, type: 'low', hitstop: 9, blockstop: 6, blockstun: 15 },
  jpunch:     { pose: 'jpunch',     startup: 4,  active: 10, recover: 6,  dmg: 7,  limb: 'fHand', kb: 5,  stun: 16, type: 'overhead', air: true, hitstop: 6, blockstop: 4, blockstun: 12 },
  jkick:      { pose: 'jkick',      startup: 5,  active: 12, recover: 6,  dmg: 10, limb: 'fToe',  kb: 7,  stun: 18, type: 'overhead', air: true, heavy: true, hitstop: 9, blockstop: 6, blockstun: 14 },
};
// how far from the fist or foot an attack still connects
export const HIT_RADIUS = 17;
// hitstop / blockstop = frames both freeze on a hit / a block; blockstun = frames the blocker is held
// stun lock guard: this many hits in a row knock the defender down, out of reach
export const COMBO_LIMIT = 4;
export const MAX_JUGGLES = 3;
export const THROW = { dmg: 12, kb: -9, launch: -12, knockdown: true, type: 'throw', heavy: true };
// what a signature that hits does; the ones that stun (daze) do none
export const SIGNATURE_DAMAGE = 14;
export const BURN_PER_FRAME = 0.07;
const SWARM_BURN = 130;
// Slavko's footballer from the floor
export const POPUP = { special: true, dmg: SIGNATURE_DAMAGE, kb: 4, launch: -17, knockdown: true, heavy: true, big: true, type: 'mid' };
// frames before it is live, how close counts as stepping on it, and the pop-up itself
export const TRAP = { arm: 30, reach: 40, spring: 18 };
// stand-in super until each fighter gets their own
export const SLAM = { special: true, dmg: 24, kb: 16, launch: -13, knockdown: true, heavy: true, big: true, type: 'mid' };
// break-away: no damage, only room to breathe
export const BURST = { dmg: 0, kb: 22, launch: -10, knockdown: true, heavy: true, big: true, special: true, type: 'unblockable' };
// the long run-up pays for the harder hit
export const PROBAJ = { special: true, dmg: 20, kb: 24, launch: -16, knockdown: true, spin: true, heavy: true, big: true, type: 'mid' };
// daze = frames the opponent stands stunned (stars) and cannot act
export const HEADBUTT = { special: true, dmg: 0, kb: 4, daze: 150, heavy: true, big: true, type: 'mid' };

// Djox's whirlwind: small hits all around him that never stagger
// share of the damage Djox still takes while he spins
export const SPIN_DAMAGE_TAKEN = 0.75;
export const SPIN = { hits: 7, every: 20, speed: 3, reach: 170, height: 110, turn: 6 };
export const SPIN_HIT = { special: true, dmg: SIGNATURE_DAMAGE / SPIN.hits, kb: 0, graze: true, type: 'mid' };

export const PROJ = {
  chair:   { special: true, dmg: SIGNATURE_DAMAGE, kb: 11, launch: -10, knockdown: true, r: 58, vx: 11,   vy: -4,   g: 0.35, vr: 0.2,  heavy: true, big: true, type: 'mid' },
  book:    { special: true, dmg: SIGNATURE_DAMAGE, kb: 7,  stun: 24,                     r: 22, vx: 17,   vy: -1.5, g: 0.05, vr: 0.35, type: 'mid' },
  // the burn afterwards is part of the swarm's damage
  swarm:   { special: true, dmg: SIGNATURE_DAMAGE - SWARM_BURN * BURN_PER_FRAME, kb: 2, stun: 14, r: 20, vx: 6.5, vy: 0, g: 0, vr: 0, type: 'mid', burn: SWARM_BURN },
  pumpkin: { special: true, dmg: SIGNATURE_DAMAGE, kb: 9,  launch: -8,  knockdown: true, r: 34, vx: 12,   vy: -7,   g: 0.4,  vr: 0.22, heavy: true, type: 'mid' },
  // live: it stays in play and bounces; see BALL below
  football:{ special: true, live: true, dmg: 11, kb: 8, stun: 22,            r: 21, vx: 13,   vy: -7,   g: 0.5,  vr: 0,    heavy: true, type: 'mid' },
  // dazeHits: the stun ends with a knockdown on this hit
  psychic: { special: true, dazeHits: 3, dmg: 0,  kb: 1,  daze: 180,                    r: 38, vx: 9,    vy: 0,    g: 0,    vr: 0,    type: 'mid' },
};

// Kare's ball: how long it lives, how many hits it has (the two together beat other signatures), and its speeds
export const BALL = { life: 300, hits: 2, laterDamage: 6, bounce: 9, returnSpeed: 18, lift: 6, field: 600 };

export const SWARM_HEIGHT = GROUND - 40;      // shin height, so it can be jumped
export const TWO_HANDED = { chair: 5 };   // how far above the hands it leaves
export const LAUNCH_POINT = { swarm: 'head', psychic: 'head' };   // thrown from here instead of the front hand
