// Gari's super: a penalty. Holding down as the ball is struck sends it low, otherwise high;
// the other one has to block the right way.

import { W, H } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { PENALTY } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { popText } from '../../effects/particles.js';
import { registerSignature } from './registry.js';
import { drawBall } from '../../props/staticProps.js';

const KICK = 28, FLIGHT = 12, ARRIVE = KICK + FLIGHT, LAST_FRAME = ARRIVE + 24;
const AIM = { low: 'fAnk', high: 'head' };

const spotOf = fighter => [fighter.x + fighter.facing * 70, GROUND - 21];

function strike(fighter) {
  fighter.pj = fighter.input.down ? 'low' : 'high';
  sfx('kickball');
}

function arrive(fighter, opponent) {
  const point = opponent.limbWorld(AIM[fighter.pj]);
  tryHit(fighter, opponent, { ...PENALTY[fighter.pj], dirX: fighter.facing }, point, 50);
}

function update(fighter, opponent) {
  if (fighter.t === 1) popText(opponent.x, GROUND - 330, 'HIGH OR LOW?', 34, 'white');
  if (fighter.t < KICK) fighter.faceOpp(opponent);
  if (fighter.t === KICK) strike(fighter);
  if (fighter.t === ARRIVE) arrive(fighter, opponent);
  return fighter.t >= LAST_FRAME;
}

function dimPitch() {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(G.cam - W, -H, W * 2, H * 3);
}

// from the spot to the opponent, bowed up or down so the height can be read in flight
function flyingBall(fighter) {
  const progress = (fighter.t - KICK) / FLIGHT;
  const [x, y] = spotOf(fighter);
  const target = G.fighters[1 - fighter.idx].limbWorld(AIM[fighter.pj]);
  const bow = fighter.pj === 'high' ? -90 * Math.sin(progress * Math.PI) : 0;
  drawBall(x + (target[0] - x) * progress, y + (target[1] - y) * progress + bow, 21, fighter.t * 0.5);
}

registerSignature('penalty', {
  desc: 'A penalty, high or low. Block high standing, low crouching. Gari holds down to aim low.',
  ranged: true,
  update,
  braces: () => true,
  pose: fighter => fighter.t < KICK - 14 ? POSES.cr7 : fighter.t < KICK ? POSES.shotWind : POSES.shot,
  drawProp(fighter) {
    if (fighter.t < KICK) {
      dimPitch();
      drawBall(...spotOf(fighter), 21, 0);
    } else if (fighter.t < ARRIVE) flyingBall(fighter);
  },
});
