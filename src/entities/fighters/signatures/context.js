// Luka's super: a context window closes around where the opponent stands. Whoever is still inside
// when it shuts is locked in while tokens rain down.

import { GROUND } from '../../../constants/game.js';
import { RAIN_DROP, RAIN_END } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../utils/context.js';
import { clamp } from '../../../utils/math.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { drawFloorMark } from '../../props/floorMark.js';
import { drawToken } from '../../props/liveProps.js';
import { TOKENS } from '../../effects/particles.js';

const SHUT = 44, DROP_EVERY = 14, DROPS = 5, END = SHUT + DROP_EVERY * (DROPS + 1);
const MISSED = SHUT + 12, LAST_FRAME = END + 16;
const HALF_WIDTH = 150, HEIGHT = 340, BODY_HALF = 30;

function shut(fighter, opponent) {
  fighter.pj = !opponent.invuln() && Math.abs(opponent.x - fighter.superX) < HALF_WIDTH;
  sfx(fighter.pj ? 'clank' : 'tick');
}

function lockIn(fighter, opponent) {
  const edge = HALF_WIDTH - BODY_HALF;
  opponent.x = clamp(opponent.x, fighter.superX - edge, fighter.superX + edge);
}

function rain(fighter, opponent) {
  const frame = fighter.t - SHUT;
  if (frame === 0 || frame % DROP_EVERY !== 0) return;
  const move = fighter.t === END ? RAIN_END : RAIN_DROP;
  sfx('swarm');
  tryHit(fighter, opponent, { ...move, dirX: fighter.facing }, [opponent.x, opponent.y - 180], 60);
  if (fighter.t === END) fighter.pj = false;
}

function update(fighter, opponent) {
  if (fighter.t === 1) fighter.superX = opponent.x;
  if (fighter.t === SHUT) shut(fighter, opponent);
  if (fighter.pj) {
    lockIn(fighter, opponent);
    rain(fighter, opponent);
  }
  if (fighter.t >= SHUT && fighter.t < END && !fighter.pj) return fighter.t >= MISSED;
  return fighter.t >= LAST_FRAME;
}

function drawWalls(x, frame) {
  const closing = Math.min(1, frame / SHUT);
  const height = HEIGHT * closing;
  ctx.save();
  ctx.strokeStyle = '#d97757';
  ctx.lineWidth = frame < SHUT ? 3 : 8;
  ctx.strokeRect(x - HALF_WIDTH, GROUND - height, HALF_WIDTH * 2, height);
  ctx.restore();
}

function drawRain(x, frame) {
  for (let i = 0; i < 14; i++) {
    const column = x - HALF_WIDTH + 20 + (i * 97) % (HALF_WIDTH * 2 - 40);
    const fall = (frame * 9 + i * 71) % HEIGHT;
    drawToken(TOKENS[i % TOKENS.length], '#e8875b', column, GROUND - HEIGHT + fall);
  }
}

registerSignature('context', {
  name: 'CONTEXT WINDOW', shout: 'CONTEXT WINDOW!', voice: 'Context window!', desc: 'A window closes around you and tokens rain inside. Walk out before it shuts.',
  ranged: true, shoutStyle: 'red',
  update,
  braces: () => true,
  pose: () => POSES.cast,
  drawProp(fighter) {
    const shutAndEmpty = fighter.t >= SHUT && !fighter.pj;
    if (shutAndEmpty) return;
    drawWalls(fighter.superX, fighter.t);
    if (fighter.pj) drawRain(fighter.superX, fighter.t);
    else drawFloorMark(fighter.superX, HALF_WIDTH, fighter.t);
  },
});
