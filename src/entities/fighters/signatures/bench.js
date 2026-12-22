// Djox's super: grabs the opponent and bench presses them three times. Short range, cannot be blocked.

import { BENCH_PRESS, BENCH_DROP } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { sfx } from '../../../engine/soundHandler.js';
import { registerSignature } from './registry.js';
import { seize, carry, strikeHeld, letGo } from '../holding.js';

const GRAB = 12, REACH = 240, MISSED = 46;
const PRESS_FRAMES = 24, PRESSES = 3, DROP = GRAB + PRESSES * PRESS_FRAMES + 6;
const LOW = 120, LIFT = 110;

function tryGrab(fighter, opponent) {
  const close = Math.abs(opponent.x - fighter.x) <= REACH;
  if (close && opponent.grounded && !opponent.invuln()) seize(fighter, opponent);
}

// up and down once; the blow lands at the top
function press(fighter) {
  const frame = fighter.t - GRAB;
  const phase = (frame % PRESS_FRAMES) / PRESS_FRAMES;
  const height = LOW + LIFT * Math.sin(phase * Math.PI);
  carry(fighter.grab, fighter.x + fighter.facing * 30, height, -fighter.facing * Math.PI / 2);
  if (frame < PRESSES * PRESS_FRAMES && frame % PRESS_FRAMES === PRESS_FRAMES / 2) {
    sfx('thud');
    strikeHeld(fighter, BENCH_PRESS);
  }
}

function update(fighter, opponent) {
  fighter.vx = 0;
  if (fighter.t === GRAB) tryGrab(fighter, opponent);
  if (!fighter.grab) return fighter.t >= MISSED;
  if (fighter.t === DROP) letGo(fighter, BENCH_DROP);
  else press(fighter);
  return false;
}

registerSignature('bench', {
  name: 'BENCH PRESS', shout: 'BENCH PRESS!', voice: 'Bench press!', desc: 'Grabs you and presses you three times. Cannot be blocked, but the reach is short.',
  ranged: false, reach: [0, 230],
  update,
  braces: () => true,
  pose: fighter => fighter.grab ? POSES.liftUp : POSES.grab,
  drawProp() {},
});
