// Attack and projectile data.

import { GROUND } from './stage.js';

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
// Every signature that hits does this much in all, and every super this much: a move with several hits shares it out.
// Combos, counters and power-ups do not change it (dealDamage in classic/engine/combat.js).
export const SIGNATURE_DAMAGE = 10, SUPER_DAMAGE = 20;
export const BURN_PER_FRAME = 0.05;
// Ludaja's pumpkin stays on the head this long: no jumping, no crouching
export const HEAVY_HEAD_FRAMES = 180;
const SWARM_BURN = 130, POISON_BURN = 150;
// Slavko's footballer from the floor
// Kumara's tiger: one pounce, then it runs away
export const TIGER = { special: true, dmg: SIGNATURE_DAMAGE, kb: 10, stun: 26, heavy: true, type: 'mid' };
export const POPUP = { special: true, dmg: SIGNATURE_DAMAGE, kb: 4, launch: -17, knockdown: true, heavy: true, big: true, type: 'mid' };
// frames before it is live, how close counts as stepping on it, and the pop-up itself
export const TRAP = { arm: 30, reach: 40, spring: 18 };
// ---------- supers ----------
const superHit = { special: true, heavy: true, big: true, type: 'mid' };
const hold = { special: true, graze: true, kb: 0, type: 'unblockable' };
const finisher = { special: true, heavy: true, big: true, knockdown: true, type: 'unblockable' };
export const CHARGE = { ...superHit, dmg: SUPER_DAMAGE, kb: 18, launch: -14, knockdown: true };
// Kumara's elephant tramples you and leaves you seeing stars for 3 s
export const TRAMPLED_FRAMES = 180;
export const TRAMPLE = { ...superHit, dmg: SUPER_DAMAGE, kb: 2, daze: TRAMPLED_FRAMES, dazeText: 'TRAMPLED!' };
export const SKEWER_BLOCKED = { ...superHit, dmg: SUPER_DAMAGE, kb: 8 };
// three turns and the fling
export const SKEWER_SPIN = { ...hold, dmg: 3 };
export const SKEWER_FLING = { ...finisher, dmg: SUPER_DAMAGE - 3 * SKEWER_SPIN.dmg, kb: 20, launch: -14 };
// three presses and the drop
export const BENCH_PRESS = { ...hold, dmg: 4 };
export const BENCH_DROP = { ...finisher, dmg: SUPER_DAMAGE - 3 * BENCH_PRESS.dmg, kb: 12, launch: -9 };
// which of the two it is depends on whether down is held as the ball is struck
export const PENALTY = {
  low: { ...superHit, dmg: SUPER_DAMAGE, kb: 14, launch: -10, knockdown: true, type: 'low' },
  high: { ...superHit, dmg: SUPER_DAMAGE, kb: 14, launch: -10, knockdown: true, type: 'overhead' },
};
// five drops and the end
export const RAIN_DROP = { special: true, graze: true, dmg: 2.5, kb: 0, type: 'mid' };
export const RAIN_END = { ...superHit, dmg: SUPER_DAMAGE - 5 * RAIN_DROP.dmg, kb: 9, launch: -12, knockdown: true };
export const SLAM_BLOCKED = { ...superHit, dmg: SUPER_DAMAGE, kb: 8 };
// two walls and the drop
export const SLAM_WALL = { ...hold, dmg: 6 };
export const SLAM_DROP = { ...finisher, dmg: SUPER_DAMAGE - 2 * SLAM_WALL.dmg, kb: 4, launch: -8 };
// the slide, three kicks and the last one
export const TACKLE = { special: true, graze: true, dmg: 5, kb: 0, type: 'low' };
export const TACKLE_KICK = { ...hold, dmg: 3 };
export const TACKLE_END = { ...finisher, dmg: SUPER_DAMAGE - TACKLE.dmg - 3 * TACKLE_KICK.dmg, kb: 18, launch: -14 };
// Dragan's flood: how long it lasts, what it drains a frame (a super's damage if you never leave it), and how it changes walking speed
const FLOOD_FRAMES = 360;
export const FLOOD = { life: FLOOD_FRAMES, drain: SUPER_DAMAGE / FLOOD_FRAMES, slow: 0.45, haste: 0.35 };
export const REVERSED_FRAMES = 360;
// Mare's super: how long the glue holds the opponent (frames)
export const GLUED_FRAMES = 120;
// Rajs lifts the arena: the opponent slides down to the low side and slams into the edge
export const TILT_FRAMES = 240;
export const TILT_SLIDE = { special: true, dmg: 4, kb: 0, daze: TILT_FRAMES, dazeText: 'WHOAAA!', type: 'unblockable' };
export const TILT_SLAM = { ...superHit, dmg: SUPER_DAMAGE - TILT_SLIDE.dmg, kb: 0, type: 'unblockable' };
// Kofi's guitar: left and right swapped this long
const OUT_OF_TUNE_FRAMES = 240;

// the fallback for a fighter without a super
export const SLAM = { special: true, dmg: SUPER_DAMAGE, kb: 16, launch: -13, knockdown: true, heavy: true, big: true, type: 'mid' };
// break-away: no damage, only room to breathe
export const BURST = { dmg: 0, kb: 22, launch: -10, knockdown: true, heavy: true, big: true, special: true, type: 'unblockable' };
export const PROBAJ = { special: true, dmg: SIGNATURE_DAMAGE, kb: 24, launch: -16, knockdown: true, spin: true, heavy: true, big: true, type: 'mid' };
// daze = frames the opponent stands stunned (stars) and cannot act
export const HEADBUTT = { special: true, dmg: SIGNATURE_DAMAGE, kb: 4, daze: 150, heavy: true, big: true, type: 'mid' };

// Djox's whirlwind: small hits all around him that never stagger
// share of the damage Djox still takes while he spins
export const SPIN_DAMAGE_TAKEN = 0.5;
export const SPIN = { hits: 7, every: 20, speed: 3, reach: 170, height: 110, turn: 6 };
export const SPIN_HIT = { special: true, dmg: SIGNATURE_DAMAGE / SPIN.hits, kb: 0, graze: true, type: 'mid' };

export const PROJ = {
  chair:   { special: true, dmg: SIGNATURE_DAMAGE, kb: 11, launch: -10, knockdown: true, r: 58, vx: 11,   vy: -4,   g: 0.35, vr: 0.2,  heavy: true, big: true, type: 'mid' },
  book:    { special: true, dmg: SIGNATURE_DAMAGE, kb: 7,  stun: 24,                     r: 22, vx: 17,   vy: -1.5, g: 0.05, vr: 0.35, type: 'mid' },
  // the burn afterwards is part of the swarm's damage
  swarm:   { special: true, dmg: SIGNATURE_DAMAGE - SWARM_BURN * BURN_PER_FRAME, kb: 2, stun: 14, r: 20, vx: 6.5, vy: 0, g: 0, vr: 0, type: 'mid', burn: SWARM_BURN },
  pumpkin: { special: true, dmg: SIGNATURE_DAMAGE, kb: 9, stun: 30,          r: 34, vx: 12,   vy: -7,   g: 0.4,  vr: 0.22, heavy: true, type: 'mid', heavyHead: HEAVY_HEAD_FRAMES },
  // live: it stays in play and bounces; see BALL below
  football:{ special: true, live: true, dmg: SIGNATURE_DAMAGE, kb: 8, stun: 22,            r: 32, vx: 13,   vy: -7,   g: 0.5,  vr: 0,    heavy: true, type: 'mid' },
  // the next three are dropped or headed by supers
  // six books
  history: { special: true, dmg: SUPER_DAMAGE / 6, kb: 1, stun: 20,                        r: 24, vx: 0,    vy: 14,   g: 0.3,  vr: 0.3,  type: 'mid' },
  pumpkinhat: { special: true, dmg: SUPER_DAMAGE, kb: 2, stun: 22, reverse: REVERSED_FRAMES, r: 34, vx: 0, vy: 9, g: 0.25, vr: 0, homing: 3, type: 'mid' },
  header:  { special: true, dmg: SUPER_DAMAGE, kb: 16, launch: -12, knockdown: true,   r: 26, vx: 0,    vy: 0,    g: 0,    vr: 0.5,  heavy: true, big: true, type: 'mid' },
  // dazeHits: the stun ends with a knockdown on this hit
  psychic: { special: true, dazeHits: 3, dmg: SIGNATURE_DAMAGE,  kb: 1,  daze: 180,                    r: 38, vx: 9,    vy: 0,    g: 0,    vr: 0,    type: 'mid' },
  // Vladimir's spit: most of its damage is the poison
  poison:  { special: true, dmg: SIGNATURE_DAMAGE - POISON_BURN * BURN_PER_FRAME, kb: 3, stun: 18, r: 22, vx: 13, vy: -3, g: 0.25, vr: 0, type: 'mid', burn: POISON_BURN, burnKind: 'poison' },
  // and his super
  bill:    { special: true, dmg: SUPER_DAMAGE, kb: 16, launch: -12, knockdown: true,   r: 34, vx: 17,   vy: 0,    g: 0,    vr: 0,    heavy: true, big: true, type: 'mid' },
  // Mare's super: a big blob of glue that glues you in place for 2 s
  // Neven's Azure DevOps tickets, three in a fan; together they do a signature's damage
  ticket:  { special: true, dmg: SIGNATURE_DAMAGE / 3, kb: 4, stun: 14, r: 24, vx: 15, vy: -2, g: 0.08, vr: 0.25, type: 'mid' },
  // Kofi's guitar riff: dizzy, left and right swapped
  riff:    { special: true, dmg: SIGNATURE_DAMAGE, kb: 3, stun: 20, reverse: OUT_OF_TUNE_FRAMES, reverseMark: 'notes', r: 40, vx: 10, vy: 0, g: 0, vr: 0, type: 'mid' },
  // Rajs's egg with his face on it
  egg:     { special: true, dmg: SIGNATURE_DAMAGE, kb: 8, stun: 26, r: 32, vx: 14, vy: -6, g: 0.3, vr: 0.15, heavy: true, type: 'mid' },
  superglue: { special: true, dmg: SUPER_DAMAGE, kb: 2, daze: GLUED_FRAMES, dazeText: 'GLUED!', heavy: true, big: true, r: 52, vx: 11, vy: 0, g: 0, vr: 0, type: 'mid' },
};

// Kare's ball: how long it lives, how many hits it has (only the first does damage, the second just staggers), and its speeds
export const BALL = { life: 300, hits: 2, laterDamage: 0, bounce: 9, returnSpeed: 18, lift: 6, field: 600 };

export const SWARM_HEIGHT = GROUND - 40;      // shin height, so it can be jumped
export const TWO_HANDED = { chair: 5 };   // how far above the hands it leaves
export const LAUNCH_POINT = { swarm: 'head', psychic: 'head', poison: 'head' };   // thrown from here instead of the front hand
