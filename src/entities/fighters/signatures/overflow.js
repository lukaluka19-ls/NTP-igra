// Saki's super: history books fall out of the sky, each one at where the opponent is now.

import { GROUND } from '../../../constants/game.js';
import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { dropProj } from '../../projectiles/projectiles.js';
import { drawFloorMark } from '../../props/floorMark.js';

const FIRST = 12, EVERY = 18, BOOKS = 6, LAST_BOOK = FIRST + EVERY * (BOOKS - 1), LAST_FRAME = LAST_BOOK + 20;
const DROP_HEIGHT = 560;

function update(fighter, opponent) {
  const due = fighter.t >= FIRST && fighter.t <= LAST_BOOK && (fighter.t - FIRST) % EVERY === 0;
  if (due) {
    fighter.superX = opponent.x;
    dropProj(fighter, 'history', opponent.x, GROUND - DROP_HEIGHT);
    sfx('whoosh');
  }
  return fighter.t >= LAST_FRAME;
}

registerSignature('overflow', {
  name: 'STACK OVERFLOW', shout: 'STACK OVERFLOW!', voice: 'Stack overflow!', desc: 'Books fall where you stand, one after another. Keep moving.',
  ranged: true,
  update,
  pose: () => POSES.liftUp,
  drawProp(fighter) {
    if (fighter.t >= FIRST) drawFloorMark(fighter.superX, 40, fighter.t);
  },
});
