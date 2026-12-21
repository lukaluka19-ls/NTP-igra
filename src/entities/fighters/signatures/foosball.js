// Signature move: foosball. A marker shows on the floor where the opponent stands, then a table
// footballer shoots up there on its rod. Walking or jumping off the mark dodges it.

import { GROUND, TAU } from '../../../constants/game.js';
import { POPUP } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { drawFoosMan } from '../../props/staticProps.js';
import { dust } from '../../effects/particles.js';

const MARK = 8, POP = 44, DOWN = 56, LAST_FRAME = 62;
const HIT_HEIGHT = 50, HIT_RADIUS = 30, MARKER_RADIUS = 55, FIGURE_HEIGHT = 170;

function popUp(fighter, opponent) {
  sfx('kickball');
  G.shake = Math.max(G.shake, 10);
  for (let i = 0; i < 8; i++) G.effects.push(dust(fighter.markX, GROUND));
  const away = Math.sign(opponent.x - fighter.x) || fighter.facing;
  tryHit(fighter, opponent, { ...POPUP, dirX: away }, [fighter.markX, GROUND - HIT_HEIGHT], HIT_RADIUS);
}

function update(fighter, opponent) {
  if (fighter.t === MARK) { fighter.markX = opponent.x; sfx('tick'); }
  if (fighter.t === POP) popUp(fighter, opponent);
  return fighter.t >= LAST_FRAME;
}

function drawMarker(x, t) {
  ctx.save();
  ctx.strokeStyle = t % 8 < 4 ? '#ffcc00' : '#ff3d00';
  ctx.lineWidth = 4;
  for (const size of [1, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND, MARKER_RADIUS * size, 13 * size, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFigure(x, t, facing) {
  const rise = t < DOWN ? 1 : 1 - (t - DOWN) / (LAST_FRAME - DOWN);   // full height on the frame it hits
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 70, GROUND - FIGURE_HEIGHT - 20, 140, FIGURE_HEIGHT + 20);   // hidden below the floor
  ctx.clip();
  drawFoosMan(x, GROUND + (1 - rise) * FIGURE_HEIGHT, 0, 1, facing);
  ctx.restore();
}

registerSignature('foosball', {
  fatality: 'foosball',
  name: 'FOOSBALL POP-UP', shout: 'FOOSBALL!', voice: 'Foosball!', fatal: 'A giant foosball shot - GOOOAL!',
  desc: 'Marks the floor under you, then a table footballer shoots up and launches you. Move off the mark.',
  ranged: true,
  update,
  pose: fighter => fighter.t < POP ? POSES.foos : POSES.liftUp,
  drawProp(fighter) {
    if (fighter.t < MARK) return;
    if (fighter.t < POP) drawMarker(fighter.markX, fighter.t);
    else drawFigure(fighter.markX, fighter.t, fighter.facing);
  },
});
