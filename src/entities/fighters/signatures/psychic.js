// Signature move: psychic blast.

import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { ring } from '../../effects/particles.js';

const RELEASE = 34;

function focus(fighter) {
  if (fighter.t % 8 !== 0) return;
  ring(fighter.toWorld(fighter.sk.head), 18, 3, 16, '#c77dff');
  sfx('tick');
}

registerSignature('psychic', {
  fatality: 'stomp',
  name: 'PSYCHIC BLAST', shout: 'MIND CONTROL!', voice: 'Look into my eyes.', fatal: 'Grows ten metres tall and steps on you.', desc: 'A psychic wave from his head. No damage, but stuns you for 3 seconds or three hits.',
  ranged: true, shoutStyle: 'red',
  update(fighter, opponent) {
    if (fighter.t < RELEASE) focus(fighter);
    if (throwAt(fighter, RELEASE, 'psychic', opponent)) {
      sfx('swarm');
      G.flash = 0.25;
      G.flashColor = '#b46bff';
    }
    return fighter.t >= 50;
  },
  pose: fighter => fighter.t < RELEASE ? POSES.mind : POSES.cast,
  drawProp() {},
});
