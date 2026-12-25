// Overtime: charge held on with a full bar spends all of it on a power-up of flying faster and chasing
// once more. It hits no harder. It takes the one place of a power-up, so it cannot be had while another
// runs, and no signature or super is cast while it lasts (see casting.js).

import { OVERTIME_KEY } from './fighter.js';
import { report } from './hits.js';
import { MAX_ENERGY, OVERTIME, OVERTIME_HOLD_TICKS } from './tuning.js';

const POWER = Object.freeze({ key: OVERTIME_KEY, damage: 1, size: 1, ...OVERTIME });

// one tick of charge; true when it has just begun
export function buildOvertime(match, fighter) {
  const isBrimming = fighter.energy >= MAX_ENERGY && !fighter.boost;
  fighter.brimTicks = isBrimming ? fighter.brimTicks + 1 : 0;
  if (fighter.brimTicks < OVERTIME_HOLD_TICKS) return false;
  fighter.energy = 0;
  fighter.boost = { ...POWER };
  report(match, 'overtime', fighter);
  return true;
}
