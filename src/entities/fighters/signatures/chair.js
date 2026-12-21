// Signature move: chair.

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, rumble, throwAt, trembling } from './registry.js';
import { drawChair } from '../../props/staticProps.js';

registerSignature('chair', {
  fatality: 'chair',
  name: 'HERMAN MILLER CHAIR', shout: 'HERMAN MILLER!', voice: 'Herman Miller!', fatal: 'A giant Herman Miller chair falls from the sky',
  desc: 'Lifts a GIANT Herman Miller chair over his head and hurls it. Huge hit, knocks down.',
  ranged: true,
  update(fighter, opponent) {
    rumble(fighter, 22, 7, 2);
    if (throwAt(fighter, 22, 'chair', opponent)) sfx('bigwhoosh');
    return fighter.t >= 40;
  },
  pose: fighter => fighter.t < 22 ? trembling(1.1, -6, 2)(fighter) : POSES.throwOver,
  drawProp(fighter, hands) { if (fighter.t < 22) drawChair(hands.mid[0], hands.mid[1] - 72, -fighter.facing * 0.15, 1.5 * fighter.scale, fighter.facing); },
});
