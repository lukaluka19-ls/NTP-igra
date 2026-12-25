// PERSONAL SPACE: melee pressed with the block held, for energy. A ring goes out round the fighter and
// knocks a close opponent away, without damage. One that meets nobody is paid for all the same.

import { measureReach } from './body.js';
import { startAttack } from './fighter.js';
import { canBeHit, listInWay, report, shoveAway } from './hits.js';
import { isActive } from './moves.js';
import { ENERGY_COSTS, SHOVE } from './tuning.js';

const canShove = (fighter, input) => input.block && input.melee && fighter.energy >= ENERGY_COSTS.shove;

// false when it is not asked for or cannot be paid: then the block is only a block
export function tryShove(fighter, input) {
  if (!canShove(fighter, input)) return false;
  fighter.energy -= ENERGY_COSTS.shove;
  startAttack(fighter, 'shove', 'shove');
  return true;
}

const isShoving = ({ state }) => state === 'shove';

function findShove(attacker, defender) {
  if (!isShoving(attacker) || attacker.attack.hasHit || !isActive(SHOVE, attacker.attack.tick)) return null;
  if (!canBeHit(defender, SHOVE) || measureReach(attacker, defender) > SHOVE.reach) return null;
  return { attacker, defender, attack: attacker.attack };
}

// Everyone within the ring. All are looked at before any lands, so that two on the same tick trade
export const findShoves = match => match.fighters
  .flatMap(fighter => listInWay(match, fighter).map(foe => findShove(fighter, foe))).filter(Boolean);

export function landShoves(match, shoves) {
  shoves.forEach(({ attacker, defender, attack }) => {
    attack.hasHit = true;
    shoveAway(match, attacker, defender);
  });
}

// the ring is seen and heard as it goes out, whether or not it meets anyone
export function ringShoves(match) {
  match.fighters.filter(fighter => isShoving(fighter) && fighter.attack.tick === SHOVE.startup)
    .forEach(fighter => report(match, 'shoved', fighter));
}
