// Signature move: tokens.

import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { drawSwarm } from '../../props/liveProps.js';

registerSignature('tokens', {
  fatality: 'claude',
  name: 'AI AMATERASU', shout: 'AMATERASU.AI', voice: 'Amaterasu', fatal: 'Turns into Claude and takes over the whole screen.', desc: 'A low swarm of Claude tokens. Jump it or block it, or burn.',
  ranged: true, shoutStyle: 'red',
  update(fighter, opponent) {
    if (throwAt(fighter, 28, 'swarm', opponent)) sfx('swarm');
    return fighter.t >= 46;
  },
  pose: () => POSES.cast,
  drawProp(fighter, hands) { if (fighter.t < 30) drawSwarm(hands.front[0], hands.front[1], 6 + fighter.t, 10 + fighter.t * 0.8); },
});
