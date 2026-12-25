// Slavko's super: a table rod drops through the opponent, spins them like a foosball man and flings them off.

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { SKEWER_BLOCKED, SKEWER_SPIN, SKEWER_FLING } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { seize, carry, strikeHeld, letGo } from '../holding.js';
import { drawFloorMark } from '../../props/floorMark.js';

const DROP = 34, FALL_FRAMES = 8, MISSED = DROP + 24;
const TURN_FRAMES = 15, TURNS = 4, FLING = DROP + TURN_FRAMES * TURNS, LAST_FRAME = FLING + 20;
const REACH = 80;
// the middle of the spun body, above the floor, and how far that is from its feet
const PIVOT = 230, MIDDLE = 110;

function strikeDown(fighter, opponent) {
  sfx('clank');
  G.shake = Math.max(G.shake, 10);
  if (opponent.invuln() || Math.abs(opponent.x - fighter.superX) > REACH) return;
  if (!opponent.isBlocking(SKEWER_BLOCKED.type)) seize(fighter, opponent);
  else tryHit(fighter, opponent, { ...SKEWER_BLOCKED, dirX: fighter.facing }, opponent.limbWorld('sh'), 60);
}

// turns the body about its middle, though a fighter is placed by the feet
function spin(fighter) {
  const frame = fighter.t - DROP;
  const angle = fighter.facing * TAU * frame / TURN_FRAMES;
  const lift = 24 * Math.abs(Math.sin(angle));
  const height = PIVOT - MIDDLE * Math.cos(angle) - lift;
  carry(fighter.grab, fighter.superX - MIDDLE * Math.sin(angle), height, angle);
  if (fighter.t === FLING) letGo(fighter, SKEWER_FLING);
  else if (frame > 0 && frame % TURN_FRAMES === 0) {
    sfx('whoosh');
    strikeHeld(fighter, SKEWER_SPIN);
  }
}

function update(fighter, opponent) {
  if (fighter.t === 1) fighter.superX = opponent.x;
  if (fighter.t === DROP) strikeDown(fighter, opponent);
  if (fighter.grab) spin(fighter);
  else if (fighter.t >= MISSED && fighter.t < FLING) return true;
  return fighter.t >= LAST_FRAME;
}

function drawRod(x, tip) {
  ctx.fillStyle = '#d5dade';
  ctx.fillRect(x - 7, -40, 14, tip + 40);
  ctx.fillStyle = '#212121';
  ctx.fillRect(x - 11, tip - 260, 22, 70);
  ctx.beginPath();
  ctx.arc(x, tip, 13, 0, TAU);
  ctx.fill();
}

registerSignature('skewer', {
  desc: 'A rod drops through you, spins you like a table footballer and flings you off. Move off the mark or block.',
  ranged: true,
  update,
  braces: () => true,
  pose: fighter => fighter.t < DROP ? POSES.foos : POSES.cast,
  drawProp(fighter) {
    if (fighter.t < DROP) drawFloorMark(fighter.superX, REACH, fighter.t);
    const fallen = (fighter.t - DROP + FALL_FRAMES) / FALL_FRAMES;
    const held = fighter.grab || fighter.t <= DROP + 4;
    if (fallen > 0 && held) drawRod(fighter.superX, (GROUND - PIVOT) * Math.min(1, fallen));
  },
});
