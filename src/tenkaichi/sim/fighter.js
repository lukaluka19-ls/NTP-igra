// One fighter as plain data, and the one way their state changes.

import { MAX_CHASES, MAX_GUARD, MAX_HEALTH, PERFECT_REPEAT, THROW_PRESS_WINDOW } from './tuning.js';

export const OVERTIME_KEY = 'overtime';    // of the power-up of overtime.js
const NEVER_PRESSED = -THROW_PRESS_WINDOW - 1;    // a tick too long ago to count towards a throw

// abilities: { signature, super }, the keys of their moves; a missing one gets the stand-in
export function createFighter(key, z, yaw, abilities = {}, { x = 0, team = 0, target = 1 } = {}) {
  return {
    key, team,
    target,              // the index of the one they are locked on to, see teams.js
    abilities: { signature: abilities.signature ?? null, super: abilities.super ?? null },
    pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, yaw, heading: yaw, passing: false,
    state: 'idle', stateTicks: 0,
    action: 0,           // rises with every new state and blow, so that a view can start its clip again
    attack: null,        // the blow under way: { name, tick, power, isHeld, hasHit, string }, string being the buttons pressed so far; a smash may have a way, see hits.js; a throw its victim, see throw.js
    queued: null,        // a press of melee, P, or kick, K, waiting for its moment: { button, isHeld }
    health: MAX_HEALTH, guard: MAX_GUARD, energy: 0,
    healUsed: false,
    hurtTick: 0,         // the last tick a blow or shot cost health, kept in training
    stun: 0,             // ticks before a stunned, dazed or blocking fighter may move again
    ability: null,       // the move under way: { key, slot, foe, braces, spins, passes, control, rush }
    boost: null,         // a power-up: { key, ticks, damage, speed, size, armor?, chases? }
    wading: null,        // under the surface of what a move has filled the arena with: { key, pace, left }
    burn: null,          // health draining away: { left, rate, key }
    heavyHead: 0,        // ticks left of not flying up or down
    reversed: 0,         // ticks left of the stick working the wrong way round
    reversedKey: null,   // while reversed: the ability whose look marks it
    doom: 0,             // ticks left to win the fight in before they drop dead
    dazeHits: 0,         // hits that a daze from a move still lasts through
    dazeKey: null,       // while dazeHits: the ability whose look marks the daze
    heldBy: null,        // while held: the index of the one who has them
    dazeWait: 0,         // ticks of control still needed before a move can daze them again
    tapTick: -PERFECT_REPEAT, isCleanTap: false, tapSide: 0,    // the side held with that tap: -1, 0 or 1
    meleeTick: NEVER_PRESSED, kickTick: NEVER_PRESSED,         // when each was last pressed, for a throw
    struckWay: null,     // the way the last blow sent them, a unit vector: for the view
    bounce: 0,           // how fast one slammed down comes off the ground again
    brimTicks: 0,        // of charge held on with a full bar, towards overtime
    chases: 0, isChaseable: false,
    combo: { hits: 0, damage: 0 },    // landed since the opponent last had control
    juggle: createJuggle(),           // what has landed on them since they last had control, whoever it was
    lastCombo: null,                  // the one before that, for the training read-out
    hasBlasted: false,                // the one blast of the combo is spent
  };
}

export function enter(fighter, state) {
  Object.assign(fighter, { state, stateTicks: 0, action: fighter.action + 1, attack: null, queued: null, stun: 0, ability: null, dazeHits: 0, heldBy: null, brimTicks: 0, bounce: 0 });
}

export function startAttack(fighter, state, name, { isHeld = false, power = 0, string = '' } = {}) {
  enter(fighter, state);
  fighter.attack = { name, tick: 0, power, isHeld, hasHit: false, string };
}

// hits, damage and what the burns among them take on top, and who landed them
function createJuggle() {
  return { hits: 0, damage: 0, drain: 0, by: [] };
}

export function endJuggle(fighter) {
  if (fighter.juggle.hits > 0 || fighter.juggle.drain > 0) fighter.juggle = createJuggle();
}

// the combo, with what goes by it, is over
export function endCombo(fighter) {
  if (fighter.combo.hits > 0) fighter.lastCombo = fighter.combo;
  Object.assign(fighter, { combo: { hits: 0, damage: 0 }, chases: 0, hasBlasted: false });
}

// standing on the ground or hanging in the air; the movement names it better afterwards
export const rest = fighter => enter(fighter, fighter.pos.y > 0 ? 'hover' : 'idle');

export const isInOvertime = fighter => fighter.boost?.key === OVERTIME_KEY;
// how many chases a combo of theirs may hold
export const countMaxChases = fighter => MAX_CHASES + (fighter.boost?.chases ?? 0);
