// Signature move: pumpkin.

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { drawPumpkin } from '../../props/staticProps.js';

const RELEASE = 18;

registerSignature('pumpkin', {
  fatality: 'pumpkin',
  name: 'PUMPKIN THROW', shout: 'PUMPKIN!', voice: 'Pumpkin!', fatal: 'A giant pumpkin. You are the pie now.', desc: 'Throws a pumpkin that sticks: no jumping or ducking.',
  ranged: true,
  update(fighter, opponent) {
    if (throwAt(fighter, RELEASE, 'pumpkin', opponent)) sfx('whoosh');
    return fighter.t >= 36;
  },
  pose: fighter => fighter.t < RELEASE ? POSES.windBack : POSES.throwFwd,
  drawProp(fighter, hands) { if (fighter.t < RELEASE) drawPumpkin(hands.front[0], hands.front[1] - 10, -fighter.facing * 0.3, 1.1 * fighter.scale); },
});
