// Mare's signature: snorts the glue from his big GLUE tube and fights 15% stronger and faster for 2 s
// (BOOSTS.glue in classic/constants/fighter.js).

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { BOOSTS } from '../../../constants/fighter.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { popText, aura } from '../../effects/particles.js';
import { drawGlueTubeAt } from '../../props/staticProps.js';

const SNIFFS = [12, 26, 40], SNORT = 54, LAST_FRAME = 72;

function snort(fighter) {
  Object.assign(fighter, { buff: BOOSTS.glue.frames, boost: 'glue', headSnap: -0.6 });
  sfx('bigwhoosh');
  G.shake = 8;
  popText(fighter.x, GROUND - 380, 'GLUE RUSH! +15%', 42, 'gold');
  for (let i = 0; i < 24; i++) G.effects.push(aura(fighter));
}

function update(fighter) {
  if (SNIFFS.includes(fighter.t)) { sfx('tick'); fighter.headSnap = -0.25; }
  if (fighter.t === SNORT) snort(fighter);
  return fighter.t >= LAST_FRAME;
}

// fumes drifting from the nozzle up into his nose
function drawFumes(from, to, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(245,245,235,0.75)';
  for (let i = 0; i < 4; i++) {
    const along = ((t * 0.06) + i / 4) % 1;
    ctx.beginPath();
    ctx.arc(from[0] + (to[0] - from[0]) * along + Math.sin(t * 0.4 + i) * 3, from[1] + (to[1] - from[1]) * along, 3 + along * 4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

registerSignature('sniff', {
  fatality: 'glued',
  fatal: 'Glues you up head to toe until you run out of breath.',
  desc: 'Snorts his glue: hits 15% harder and walks 15% faster for 2 s.',
  ranged: false, boosts: true,
  update,
  pose: fighter => fighter.t < SNORT ? POSES.sip : POSES.flex,
  // the tube held up with its nozzle under his nose
  drawProp(fighter, hands) {
    if (fighter.t >= SNORT) return;
    const [x, y] = hands.front, nose = fighter.toWorld(fighter.sk.head);
    const angle = Math.atan2(nose[1] + 14 - y, nose[0] - x);
    drawGlueTubeAt(x, y, angle, 0.9);
    drawFumes([x + Math.cos(angle) * 40, y + Math.sin(angle) * 40], [nose[0], nose[1] + 14], fighter.t);
  },
});
