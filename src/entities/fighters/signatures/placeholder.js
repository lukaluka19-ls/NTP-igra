// Stand-in super (full meter): a ground slam. Every fighter uses it until they get their own.

import { SLAM } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { ring } from '../../effects/particles.js';

const IMPACT = 24, LAST_FRAME = 52, REACH = 220;

function slam(fighter, opponent) {
  const feet = [fighter.x, fighter.y - 20];
  for (let i = 0; i < 3; i++) ring(feet, 30, 12 + i * 6, 24, '#ffb300');
  sfx('thud');
  G.shake = 20;
  tryHit(fighter, opponent, { ...SLAM, dirX: Math.sign(opponent.x - fighter.x) || fighter.facing }, [fighter.x, fighter.y - 60], REACH);
}

registerSignature('placeholder', {
  name: 'GROUND SLAM', shout: 'GROUND SLAM!', voice: 'Ground slam!', desc: 'Stand-in super: stomps and hits everything close.',
  ranged: false, reach: [0, 240],
  update(fighter, opponent) {
    if (fighter.t === IMPACT) slam(fighter, opponent);
    return fighter.t >= LAST_FRAME;
  },
  pose: fighter => fighter.t < IMPACT ? POSES.stompUp : POSES.stompDown,
  drawProp() {},
});
