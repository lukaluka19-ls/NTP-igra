// Mare's super: squeezes the whole tube with both hands into one big blob of glue.
// It hits hard and glues the opponent to the floor for 2 s (GLUED_FRAMES): he stands frozen, his legs set in glue.

import { GLUED_FRAMES } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature, throwAt } from './registry.js';
import { drawGlueTube, drawGlueDrop } from '../../props/staticProps.js';
import { drawGlueMass, drawGluePool } from '../../props/glue.js';

const FIRE = 30, LAST_FRAME = 46;
// the blob is in the air this long at most; a stun that starts within it is the glue's
const FLIGHT = 90;
// how big the glue is: the pool, and the mass that holds him up to the waist
const POOL = 135, LEGS_HALF = 66, LEGS_HIGH = 135;

function update(fighter, opponent) {
  if (fighter.t < FIRE && fighter.t % 10 === 0) sfx('glug');
  if (throwAt(fighter, FIRE, 'superglue', opponent)) {
    fighter.glueShot = FLIGHT;
    sfx('squish');
    G.shake = Math.max(G.shake, 6);
  }
  return fighter.t >= LAST_FRAME;
}

// counts down the flight, then the glue holds for as long as the stun it gave; the opponent stands frozen in it
function linger(fighter, opponent) {
  if (G.phase !== 'fight') fighter.glueShot = fighter.glueHeld = 0;
  if (fighter.glueShot > 0) {
    fighter.glueShot--;
    if (opponent.state === 'dazed' && opponent.stun > GLUED_FRAMES - 3) {
      fighter.glueShot = 0;
      fighter.glueHeld = GLUED_FRAMES;
    }
  }
  if (fighter.glueHeld > 0) fighter.glueHeld = opponent.state === 'dazed' ? fighter.glueHeld - 1 : 0;
  opponent.stuck = fighter.glueHeld > 0;
}

const stuckOne = fighter => G.fighters[1 - fighter.idx];
// grows in over the first frames, and melts away at the end
const amount = fighter => Math.min(1, (GLUED_FRAMES - fighter.glueHeld + 1) / 10, fighter.glueHeld / 15);

// the pool round his feet, under him
function drawPool(fighter) {
  if (fighter.glueHeld <= 0) return;
  drawGluePool(stuckOne(fighter).x, POOL * amount(fighter), 22 * amount(fighter));
}

// and the glue set round his legs, over him
function drawLegs(fighter) {
  if (fighter.glueHeld <= 0) return;
  const stuck = stuckOne(fighter);
  drawGlueMass(stuck.x, LEGS_HALF, LEGS_HIGH * amount(fighter), { age: GLUED_FRAMES - fighter.glueHeld });
}

registerSignature('superglue', {
  name: 'SUPERGLUE', shout: 'SUPERGLUE!', voice: 'Superglue!',
  desc: 'One big blob of glue: hits hard and glues you to the floor for 2 seconds.',
  ranged: true,
  update,
  linger,
  drawLingering: drawPool,
  drawOver: drawLegs,
  pose: fighter => fighter.t < FIRE ? POSES.foos : POSES.throwFwd,
  // both hands on the tube while the blob swells at the nozzle
  drawProp(fighter, hands) {
    const facing = fighter.facing, [x, y] = hands.front;
    drawGlueTube(x, y, 0, 1.15, facing);
    if (fighter.t < FIRE) drawGlueDrop(x + facing * (50 + fighter.t * 1.1), y, facing > 0 ? 0 : Math.PI, 0.5 + fighter.t / FIRE * 2.2);
  },
});
