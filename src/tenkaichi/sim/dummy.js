// The training dummy: stands, blocks, attacks or fights back.

import { findThreat, headFor, isMenaced, look } from './cpu.js';
import { IDLE_INPUT } from './input.js';
import { SHOVE, THROW } from './tuning.js';

const ATTACK_EVERY = 45, ATTACK_FROM = 1.5;    // ticks between its punches, and metres away it throws them
const THROW_TURN = 3;    // every so many of its attacks is a throw, to practise breaking out of

// the guard goes up only against something, or it would never get to refill
function block(match, index) {
  const sight = look(match, index);
  // a mark left in wait, as a trap or the rod, is no threat on its way, but the guard goes up for it
  const isShoved = sight.foe.state === 'shove' && sight.reach <= SHOVE.reach;
  // no guard holds against a throw, which the player is to see
  const isReachedFor = sight.foe.state === 'throw' && sight.reach <= THROW.reach;
  const isThreatened = isShoved || isReachedFor || findThreat(sight) !== null || isMenaced(sight, false);
  const isStillBlocking = match.fighters[index].stun > 0;
  return { ...IDLE_INPUT, block: isThreatened || isStillBlocking };
}

// comes up and attacks one blow or throw at a time, to practise against
function attack(match, index) {
  const sight = look(match, index);
  const isThrowTurn = Math.floor(match.tick / ATTACK_EVERY) % THROW_TURN === THROW_TURN - 1;
  const isNear = sight.reach <= (isThrowTurn ? THROW.reach : ATTACK_FROM);
  const isNow = isNear && match.tick % ATTACK_EVERY === 0;
  return { ...IDLE_INPUT, ...(isNear ? {} : headFor(sight)), melee: isNow, kick: isNow && isThrowTurn };
}

const MODES = Object.freeze({ stand: () => IDLE_INPUT, block, attack });

// read(match, index, mode): what it asks for in that mode; 'fight' is the computer's own
export function createDummy(cpu) {
  return (match, index, mode) => (mode === 'fight' ? cpu(match, index) : MODES[mode](match, index));
}
