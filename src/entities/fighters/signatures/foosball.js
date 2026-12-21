// Signature move: foosball.

import { POSES } from '../../../constants/poses.js';
import { rnd } from '../../../utils/math.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt, trembling } from './registry.js';
import { drawFoosTable } from '../../props/staticProps.js';

registerSignature('foosball', {
  fatality: 'foosball',
  name: 'FOOSBALL TABLE', shout: 'FOOSBALL!', voice: 'Foosball!', fatal: 'A giant foosball shot - GOOOAL!',
  desc: 'Rips a whole foosball table off the floor and throws it. Balls fly everywhere.',
  ranged: true,
  update(fighter, opponent) {
    if (fighter.t < 30 && fighter.t % 6 === 0) { G.shake = Math.max(G.shake, 3); sfx('step'); }
    if (throwAt(fighter, 30, 'table', opponent)) sfx('bigwhoosh');
    return fighter.t >= 50;
  },
  pose: fighter => fighter.t < 30 ? Object.assign(trembling(1.3, -8, 3)(fighter), { fKn: -40, rKn: -30 }) : POSES.throwOver,
  drawProp(fighter, hands) { if (fighter.t < 30) drawFoosTable(hands.mid[0] + rnd(-1, 1), hands.mid[1] - 40, fighter.facing * 0.05, 0.95 * fighter.scale, fighter.facing); },
});
