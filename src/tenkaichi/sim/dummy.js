// The training dummy: stands, blocks, attacks or fights back.

import { findThreat, headFor, look } from './cpu.js';
import { IDLE_INPUT } from './input.js';

const ATTACK_EVERY = 45, ATTACK_FROM = 1.5;    // ticks between its punches, and metres away it throws them

// the guard goes up only against something, or it would never get to refill
function block(match, index) {
  const isThreatened = findThreat(look(match, index)) !== null;
  const isStillBlocking = match.fighters[index].stun > 0;
  return { ...IDLE_INPUT, block: isThreatened || isStillBlocking };
}

// comes up and throws one punch at a time, to practise against
function attack(match, index) {
  const sight = look(match, index);
  const isNear = sight.reach <= ATTACK_FROM;
  return { ...IDLE_INPUT, ...(isNear ? {} : headFor(sight)), melee: isNear && match.tick % ATTACK_EVERY === 0 };
}

const MODES = Object.freeze({ stand: () => IDLE_INPUT, block, attack });

// read(match, index, mode): what it asks for in that mode; 'fight' is the computer's own
export function createDummy(cpu) {
  return (match, index, mode) => (mode === 'fight' ? cpu(match, index) : MODES[mode](match, index));
}
