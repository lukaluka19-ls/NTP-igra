// Mirta's one and only move (signature and super): four red pills. He hits 50% harder, but unless he
// wins the round within PILL_DOOM_FRAMES he drops dead and the round goes to the opponent (tickDoom).

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { BOOSTS, PILL_DOOM_FRAMES } from '../../../constants/fighter.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { popText, aura } from '../../effects/particles.js';

const SWALLOWS = [14, 24, 34, 44], KICK_IN = 54, LAST_FRAME = 70;

function kickIn(fighter) {
  // a second dose does not buy more time
  Object.assign(fighter, { buff: BOOSTS.pills.frames, boost: 'pills', doom: fighter.doom || PILL_DOOM_FRAMES, headSnap: -0.5 });
  G.shake = 10;
  sfx('bigwhoosh');
  popText(fighter.x, GROUND - 400, '+50% DAMAGE', 44, 'red', 80);
  popText(fighter.x, GROUND - 350, 'WIN IN 15 s OR DIE', 30, 'white', 90);
  for (let i = 0; i < 24; i++) G.effects.push(aura(fighter));
}

function update(fighter) {
  const swallowed = SWALLOWS.indexOf(fighter.t);
  if (swallowed >= 0) {
    sfx('tick');
    fighter.headSnap = -0.3;
    popText(fighter.x, GROUND - 330, String(swallowed + 1), 34, 'red', 30);
  }
  if (fighter.t === KICK_IN) kickIn(fighter);
  return fighter.t >= LAST_FRAME;
}

// the pills still in his palm
function drawPills(x, y, count) {
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#4a0000';
  for (let i = 0; i < count; i++) {
    ctx.beginPath();
    ctx.ellipse(x - 9 + i * 6, y - 6 - (i % 2) * 4, 6, 3.2, 0.5, 0, TAU);
    ctx.fillStyle = '#e53935';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

const pills = {
  fatality: 'cane', fatal: 'Throws a giant walking stick that splits you in half.',
  desc: 'Swallows 4 red pills: hits 50% harder, but must win the round within 15 s or he drops dead.',
  ranged: false, boosts: true,
  update,
  pose: fighter => (fighter.t < KICK_IN ? POSES.sip : POSES.flex),
  drawProp(fighter, hands) {
    const left = SWALLOWS.filter(frame => frame > fighter.t).length;
    if (left) drawPills(hands.front[0], hands.front[1], left);
  },
};
registerSignature('pills', pills);
