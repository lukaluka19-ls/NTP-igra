// A super that has hold of the opponent: taking them, hurting them while held and letting go.

import { GROUND, STAGE_W, WALL_MARGIN } from '../../constants/stage.js';
import { clamp } from '../../../shared/utils/math.js';
import { hitReact } from '../../engine/combat.js';

export function seize(fighter, victim) {
  fighter.grab = victim;
  victim.setState('held');
  Object.assign(victim, { heldBy: fighter, grabbedStunned: true, vx: 0, vy: 0, attack: null, queue: null });
}

// height is above the floor
export function carry(victim, x, height, rot) {
  victim.x = clamp(x, WALL_MARGIN, STAGE_W - WALL_MARGIN);
  victim.y = GROUND - height;
  victim.rot = rot;
}

const chestOf = victim => [victim.x, victim.y - 110];

// a knockout ends the hold by itself, as the blow drops them
export function strikeHeld(fighter, move) {
  const victim = fighter.grab;
  hitReact(fighter, victim, { ...move, dirX: fighter.facing }, chestOf(victim));
  if (victim.state !== 'held') fighter.grab = null;
}

export function letGo(fighter, move) {
  const victim = fighter.grab;
  fighter.grab = null;
  victim.heldBy = null;
  victim.setState('fall');
  hitReact(fighter, victim, { ...move, dirX: fighter.facing }, chestOf(victim));
}
