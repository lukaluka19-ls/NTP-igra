// One fighter as plain data, and the one way their state changes.

import { MAX_GUARD, MAX_HEALTH, PERFECT_REPEAT } from './tuning.js';

export function createFighter(key, z, yaw) {
  return {
    key,
    pos: { x: 0, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, yaw, heading: yaw, passing: false,
    state: 'idle', stateTicks: 0,
    action: 0,           // rises with every new state and blow, so that a view can start its clip again
    attack: null,        // the blow under way: { name, tick, power, isHeld, hasHit }
    queued: null,        // a melee press waiting for its moment: { isHeld }
    health: MAX_HEALTH, guard: MAX_GUARD, energy: 0,
    healUsed: false,
    hurtTick: 0,         // the last tick a blow or shot cost health, kept in training
    stun: 0,             // ticks before a stunned, dazed or blocking fighter may move again
    tapTick: -PERFECT_REPEAT, isCleanTap: false,
    chases: 0, isChaseable: false,
    combo: { hits: 0, damage: 0 },    // landed since the opponent last had control
  };
}

export function enter(fighter, state) {
  Object.assign(fighter, { state, stateTicks: 0, action: fighter.action + 1, attack: null, queued: null, stun: 0 });
}

export function startAttack(fighter, state, name, { isHeld = false, power = 0 } = {}) {
  enter(fighter, state);
  fighter.attack = { name, tick: 0, power, isHeld, hasHit: false };
}

// standing on the ground or hanging in the air; the movement names it better afterwards
export const rest = fighter => enter(fighter, fighter.pos.y > 0 ? 'hover' : 'idle');
