// Signature move: beer.

import { GROUND } from '../../../constants/stage.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { BOOSTS } from '../../../constants/fighter.js';
import { registerSignature } from './registry.js';
import { popText, aura } from '../../effects/particles.js';
import { drawBarrel } from '../../props/staticProps.js';

function drinkBeer(fighter) {
  if (fighter.t < 75 && fighter.t % 14 === 0) sfx('glug');
  if (fighter.t === 75) {
    Object.assign(fighter, { buff: BOOSTS.beer.frames, boost: 'beer' });
    sfx('burp');
    G.shake = 8;
    popText(fighter.x, GROUND - 380, 'BURP! POWER UP!', 44, 'gold');
    for (let i = 0; i < 30; i++) G.effects.push(aura(fighter));
  }
  return fighter.t >= 92;
}

registerSignature('beer', {
  fatality: 'drunk',
  fatal: 'Falls down drunk. That is the whole fatality.', desc: 'Drinks a barrel of beer: bigger and stronger for 6 s.',
  ranged: false, boosts: true,
  update: drinkBeer,
  pose: fighter => fighter.t < 75 ? POSES.drink : POSES.flex,
  drawProp(fighter, hands) { if (fighter.t < 75) drawBarrel(hands.mid[0] - fighter.facing * 8, hands.mid[1] - 22, fighter.facing * 0.9, 0.9 * fighter.scale); },
});
