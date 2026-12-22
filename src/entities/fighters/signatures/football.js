// Signature move: football.

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { GROUND } from '../../../constants/game.js';
import { PROJ } from '../../../constants/moves.js';
import { registerSignature, throwAt } from './registry.js';
import { drawBall } from '../../props/staticProps.js';

const STRIKE = 16;

registerSignature('football', {
  fatality: 'bicycle',
  name: 'FOOTBALL SHOT', shout: 'GOLAZO!', voice: 'Golazo!', fatal: 'Bicycle kick. The ball goes through your head.', desc: 'A ball that stays in play for 5 s and bounces about. Any punch or kick sends it back at the other one.',
  ranged: true,
  update(fighter, opponent) {
    if (throwAt(fighter, STRIKE, 'football', opponent)) sfx('kickball');
    return fighter.t >= 34;
  },
  pose: fighter => fighter.t < STRIKE - 4 ? POSES.shotWind : POSES.shot,
  drawProp(fighter) {
    if (fighter.t < STRIKE) drawBall(fighter.x + fighter.facing * 70, GROUND - PROJ.football.r, PROJ.football.r, 0);
  },
});
