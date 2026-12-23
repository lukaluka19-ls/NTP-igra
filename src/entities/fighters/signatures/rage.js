// Neven's super: goes big and red in the face and body for 6 s (bigger only to look at): harder hits, and he takes less (BOOSTS.rage).

import { GROUND } from '../../../constants/game.js';
import { BOOSTS } from '../../../constants/fighter.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, trembling } from './registry.js';
import { popText, aura, ring } from '../../effects/particles.js';

const BLOW_UP = 40, LAST_FRAME = 64;

function blowUp(fighter) {
  Object.assign(fighter, { buff: BOOSTS.rage.frames, boost: 'rage' });
  Object.assign(G, { shake: 16, flash: 0.35, flashColor: '#ff3d00' });
  sfx('heavy');
  sfx('bigwhoosh');
  popText(fighter.x, GROUND - 420, 'SPRINT DEADLINE RAGE!', 44, 'red', 90);
  for (let i = 0; i < 3; i++) ring([fighter.x, GROUND - 130], 20, 8 + i * 4, 28, '#ff5a3c');
  for (let i = 0; i < 30; i++) G.effects.push(aura(fighter));
}

registerSignature('rage', {
  name: 'SPRINT RAGE', shout: 'WHO BROKE THE BUILD?!', voice: 'Who broke the build?',
  desc: 'Goes big and red for 6 s: hits 25% harder and takes 40% less.',
  ranged: false, boosts: true,
  update(fighter) {
    if (fighter.t < BLOW_UP && fighter.t % 8 === 0) G.shake = Math.max(G.shake, 4);
    if (fighter.t === BLOW_UP) blowUp(fighter);
    return fighter.t >= LAST_FRAME;
  },
  pose: trembling(0.9, 6, 4),
});
