// Zoki's super: the corner comes in, Zoki dives and heads it at the opponent.

import { GROUND } from '../../../constants/game.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { aimProj } from '../../projectiles/projectiles.js';
import { drawBall } from '../../props/staticProps.js';

const DIVE = 18, HEAD = 32, FLIGHT = 15, LAST_FRAME = 56;
const JUMP = -14, LUNGE = 4;
// where the corner is taken from, behind Zoki
const CORNER = { back: 460, height: 520 };

function dive(fighter) {
  fighter.vy = JUMP;
  sfx('jump');
}

function headIt(fighter, opponent) {
  aimProj(fighter, 'header', fighter.limbWorld('head'), opponent.limbWorld('sh'), FLIGHT);
  sfx('kickball');
  G.shake = Math.max(G.shake, 8);
}

function update(fighter, opponent) {
  if (fighter.t === 1) sfx('kickball');
  if (fighter.t < DIVE) fighter.faceOpp(opponent);
  if (fighter.t === DIVE) dive(fighter);
  fighter.vx = fighter.t >= DIVE && !fighter.grounded ? fighter.facing * LUNGE : 0;
  if (fighter.t === HEAD) headIt(fighter, opponent);
  return fighter.t >= LAST_FRAME;
}

// arcs from the corner down onto the head
function drawCross(fighter) {
  const progress = fighter.t / HEAD;
  const [headX, headY] = fighter.limbWorld('head');
  const startX = fighter.x - fighter.facing * CORNER.back, startY = GROUND - CORNER.height;
  const arc = -120 * Math.sin(progress * Math.PI);
  drawBall(startX + (headX - startX) * progress, startY + (headY - startY) * progress + arc, 24, fighter.t * 0.4);
}

registerSignature('corner', {
  name: 'CORNER KICK', shout: 'KORNER!', voice: 'Korner!', desc: 'Meets a corner with a diving header. Block it or duck.',
  ranged: true,
  update,
  braces: fighter => fighter.t < HEAD,
  pose: fighter => fighter.t < DIVE ? POSES.windBack : POSES.headbutt,
  drawProp(fighter) {
    if (fighter.t < HEAD) drawCross(fighter);
  },
});
