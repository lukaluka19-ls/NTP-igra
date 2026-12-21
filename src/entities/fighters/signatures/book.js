// Signature move: book.

import { POSES } from '../../../constants/poses.js';
import { registerSignature, throwAt } from './registry.js';
import { drawBook } from '../../props/staticProps.js';

registerSignature('book', {
  fatality: 'joke',
  name: 'HISTORY BOOK', shout: 'HISTORY LESSON!', voice: 'History lesson!', fatal: 'Tells a joke so good your head explodes.', desc: 'Throws the HISTORY book.',
  ranged: true,
  update(fighter, opponent) {
    throwAt(fighter, 14, 'book', opponent);
    return fighter.t >= 30;
  },
  pose: fighter => fighter.t < 14 ? POSES.windBack : POSES.throwFwd,
  drawProp(fighter, hands) { if (fighter.t < 14) drawBook(hands.front[0], hands.front[1], -fighter.facing * 0.5, 0.9); },
});
