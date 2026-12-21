// Signature move: barbell.

import { POSES } from '../../../constants/poses.js';
import { registerSignature, rumble, throwAt, trembling } from './registry.js';
import { drawBarbell } from '../../props/staticProps.js';

registerSignature('barbell', {
  fatality: 'german',
  name: '200 KG BARBELL', shout: '200 KG!', voice: 'Two hundred kilos!', fatal: 'Says one very long German word. It lands on you.', desc: 'Lifts a 200 kg barbell and throws it.',
  ranged: true,
  update(fighter, opponent) {
    rumble(fighter, 30, 6, 2);
    throwAt(fighter, 30, 'barbell', opponent);
    return fighter.t >= 50;
  },
  pose: fighter => fighter.t < 30 ? trembling(1.3, -6, 3)(fighter) : POSES.throwOver,
  drawProp(fighter, hands) { if (fighter.t < 30) drawBarbell(hands.mid[0], hands.mid[1] - 4, 0, 0.9 * fighter.scale); },
});
