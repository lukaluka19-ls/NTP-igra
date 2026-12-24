// What a hit can leave on a fighter for a while: health that drains away (burn), a heavy head that
// keeps them from flying up or down (heavyHead), and a stick that works the wrong way round
// (reversed). The last two count the ticks left; reverseKey says whose look marks the swapped controls.

const startBurn = ({ ticks, damage, key }) => ({ left: ticks, rate: damage / ticks, key });

// move: the blow that got through. One who spins shakes off all but the swapped controls
export function afflict(fighter, { burn, heavyHead, reverse, reverseKey = null }) {
  const isSpinning = Boolean(fighter.ability?.spins);
  if (burn && !isSpinning) fighter.burn = startBurn(burn);
  if (heavyHead && !isSpinning) fighter.heavyHead = heavyHead;
  if (reverse) Object.assign(fighter, { reversed: reverse, reversedKey: reverseKey });
}

// draining never takes the last point, and counts as being hurt
function drain(fighter, tick) {
  const { burn } = fighter;
  if (!burn) return;
  if (fighter.health > 1) {
    fighter.health = Math.max(1, fighter.health - burn.rate);
    fighter.hurtTick = tick;
  }
  burn.left--;
  if (burn.left === 0) fighter.burn = null;
}

// one tick of them
export function wearAilments(fighter, tick) {
  drain(fighter, tick);
  if (fighter.heavyHead > 0) fighter.heavyHead--;
  if (fighter.reversed > 0) fighter.reversed--;
}

export function cure(fighter) {
  Object.assign(fighter, { boost: null, wading: null, burn: null, heavyHead: 0, reversed: 0, reversedKey: null, doom: 0 });
}

// what the fighter's body makes of what is asked of it; subtracted from 0, so that there is no -0
export function feelInput({ heavyHead, reversed }, input) {
  if (!heavyHead && !reversed) return input;
  const way = reversed ? { x: 0 - input.x, z: 0 - input.z } : null;
  return { ...input, ...way, ...(heavyHead && { y: 0 }) };
}
