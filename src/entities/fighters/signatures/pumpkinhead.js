// Ludaja's super: a pumpkin drops onto the opponent's head and swaps their left and right.

import { GROUND } from '../../../constants/game.js';
import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { dropProj } from '../../projectiles/projectiles.js';
import { drawPumpkin } from '../../props/staticProps.js';

const RELEASE = 20, LAST_FRAME = 40;
const DROP_HEIGHT = 540;

function update(fighter, opponent) {
  if (fighter.t === RELEASE) {
    dropProj(fighter, 'pumpkinhat', opponent.x, GROUND - DROP_HEIGHT);
    sfx('whoosh');
  }
  return fighter.t >= LAST_FRAME;
}

registerSignature('pumpkinhead', {
  name: 'PUMPKIN HEAD', shout: 'PUMPKIN HEAD!', voice: 'Pumpkin head!', desc: 'A pumpkin drops on your head. Left and right are swapped for 6 s.',
  ranged: true,
  update,
  pose: fighter => fighter.t < RELEASE ? POSES.liftUp : POSES.throwOver,
  drawProp(fighter, hands) {
    if (fighter.t < RELEASE) drawPumpkin(hands.mid[0], hands.mid[1] - 40, 0, 1.3 * fighter.scale);
  },
});
