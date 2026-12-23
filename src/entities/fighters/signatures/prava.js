// Kofi's super: PRAVA VISINA. He shrinks to half his size but hits 50% harder for 8 s (BOOSTS.prava).

import { GROUND } from '../../../constants/game.js';
import { BOOSTS } from '../../../constants/fighter.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { popText, puffDust, sparks } from '../../effects/particles.js';

const SHRINK = 30, LAST_FRAME = 56;

function shrink(fighter) {
  Object.assign(fighter, { buff: BOOSTS.prava.frames, boost: 'prava' });
  Object.assign(G, { shake: 10, flash: 0.3, flashColor: '#ffd54f' });
  sfx('bigwhoosh');
  puffDust(24, fighter.x, 90);
  sparks([fighter.x, GROUND - 120], '#ffd54f', 30, 10);
  popText(fighter.x, GROUND - 400, 'PRAVA VISINA!', 56, 'gold', 90);
  popText(fighter.x, GROUND - 340, 'HALF THE SIZE, +50% DAMAGE', 26, 'white', 90);
}

registerSignature('prava', {
  name: 'PRAVA VISINA', shout: 'PRAVA VISINA!', voice: 'Prava visina!',
  desc: 'Shrinks to half his size but hits 50% harder for 8 s.',
  ranged: false, boosts: true,
  update(fighter) {
    if (fighter.t === SHRINK) shrink(fighter);
    return fighter.t >= LAST_FRAME;
  },
  pose: fighter => (fighter.t < SHRINK ? POSES.crouch : POSES.flex),
});
