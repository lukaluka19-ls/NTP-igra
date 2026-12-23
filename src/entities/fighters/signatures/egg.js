// Rajs's signature: an egg with his own face on it.

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { drawEgg } from '../../props/staticProps.js';
import { drawHead } from '../bodyParts.js';

const RELEASE = 18;

registerSignature('egg', {
  fatality: 'tableflip',
  name: 'FACE EGG', shout: 'EGGSELLENT!', voice: 'Eggsellent!', fatal: 'Flips the foosball table on you.',
  desc: 'Throws an egg with his own face on it.',
  ranged: true,
  update(fighter, opponent) {
    if (throwAt(fighter, RELEASE, 'egg', opponent)) sfx('whoosh');
    return fighter.t >= 36;
  },
  pose: fighter => (fighter.t < RELEASE ? POSES.windBack : POSES.throwFwd),
  drawProp(fighter, hands) {
    if (fighter.t >= RELEASE) return;
    const [x, y] = hands.front, s = fighter.scale;
    drawEgg(x, y - 18 * s, 0, 1.3 * s);
    drawHead(fighter.char, x, y - 12 * s, 0, 0.4 * s, 1);
  },
});
