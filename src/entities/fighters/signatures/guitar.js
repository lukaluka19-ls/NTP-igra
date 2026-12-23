// Kofi's signature: a guitar riff that makes you dizzy (left and right swapped, PROJ.riff).

import { GROUND } from '../../../constants/game.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { popText } from '../../effects/particles.js';
import { drawGuitar } from '../../props/staticProps.js';
import { drawNote } from '../../props/liveProps.js';

const RELEASE = 26, LAST_FRAME = 46;

function update(fighter, opponent) {
  if (fighter.t % 6 === 0 && fighter.t < RELEASE) sfx('tick');
  if (throwAt(fighter, RELEASE, 'riff', opponent)) {
    sfx('whoosh');
    G.shake = 6;
    popText(fighter.x, GROUND - 380, 'SOLO!', 40, 'gold', 50);
  }
  return fighter.t >= LAST_FRAME;
}

registerSignature('guitar', {
  fatality: 'piano',
  name: 'DIZZY RIFF', shout: 'ONE, TWO, THREE, FOUR!', voice: 'One, two, three, four!', fatal: 'A piano falls on you. Grand finale.',
  desc: 'Plays a riff that makes you dizzy: left and right swapped for 4 s.',
  ranged: true,
  update,
  // the strumming hand goes up and down
  pose: fighter => Object.assign({}, POSES.guitar, { fEl: 85 + Math.sin(fighter.t * 0.9) * 22 }),
  drawProp(fighter, hands) {
    const [x, y] = hands.front, [nx, ny] = hands.rear;
    drawGuitar(x, y, Math.atan2(ny - y, nx - x), 0.85 * fighter.scale);
    if (fighter.t % 10 < 5) drawNote(x - fighter.facing * 20, y - 50 - (fighter.t % 10) * 4, 1, '#ffd54f');
  },
});
