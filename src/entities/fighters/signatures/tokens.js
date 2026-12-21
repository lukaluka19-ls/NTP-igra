'use strict';
// Signature move: tokens.

registerSignature('tokens', {
  name: 'AI AMATERASU', shout: 'AMATERASU.AI', voice: 'Amaterasu', fatal: 'Rocket uppercut', desc: 'A swarm of Claude tokens. Unblockable, burns.',
  ranged: true, shoutStyle: 'red',
  update(fighter, opponent) {
    if (throwAt(fighter, 28, 'swarm', opponent)) sfx('swarm');
    return fighter.t >= 46;
  },
  pose: () => POSES.cast,
  drawProp(fighter, hands) { if (fighter.t < 30) drawSwarm(hands.front[0], hands.front[1], 6 + fighter.t, 10 + fighter.t * 0.8); },
});
