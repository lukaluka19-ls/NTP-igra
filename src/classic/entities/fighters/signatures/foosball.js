// Signature move: foosball trap. He plants marks where the opponent stands and goes on fighting; whoever
// steps on it gets launched by a table footballer. Jumping or rolling over it is safe.

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { POPUP, TRAP } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { drawFoosMan } from '../../props/staticProps.js';
import { dust } from '../../effects/particles.js';

const PLANT = 14, LAST_FRAME = 26;
const HIT_HEIGHT = 50, HIT_RADIUS = 30, FIGURE_HEIGHT = 170, DOWN = 12;

// each cast adds another one
function update(fighter, opponent) {
  if (fighter.t === PLANT) {
    fighter.traps.push({ x: opponent.x, age: 0, sprung: 0 });
    sfx('tick');
  }
  return fighter.t >= LAST_FRAME;
}

// someone already flying up does not set off a second one
function steppedOn(trap, opponent) {
  return trap.age >= TRAP.arm && opponent.vy >= 0 && opponent.y >= GROUND - 20 && Math.abs(opponent.x - trap.x) <= TRAP.reach && !opponent.invuln();
}

function spring(fighter, opponent, trap) {
  trap.sprung = 1;
  sfx('kickball');
  G.shake = Math.max(G.shake, 10);
  for (let i = 0; i < 8; i++) G.effects.push(dust(trap.x, GROUND));
  const away = Math.sign(opponent.x - fighter.x) || fighter.facing;
  tryHit(fighter, opponent, { ...POPUP, dirX: away }, [trap.x, GROUND - HIT_HEIGHT], HIT_RADIUS);
}

function updateTrap(fighter, opponent, trap) {
  trap.age++;
  if (trap.sprung) trap.sprung++;
  else if (steppedOn(trap, opponent)) spring(fighter, opponent, trap);
}

// every frame while traps are out
function linger(fighter, opponent) {
  if (G.phase !== 'fight') { fighter.traps = []; return; }       // the round is over
  for (const trap of fighter.traps) updateTrap(fighter, opponent, trap);
  fighter.traps = fighter.traps.filter(trap => trap.sprung <= TRAP.spring);
}

// faint while arming, flashing once live
function drawMark({ x, age }) {
  const armed = age >= TRAP.arm;
  ctx.save();
  ctx.globalAlpha = armed ? 1 : 0.4;
  ctx.strokeStyle = armed && age % 16 < 8 ? '#ff3d00' : '#ffcc00';
  ctx.lineWidth = 4;
  for (const size of [1, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND, TRAP.reach * size, 12 * size, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFigure(x, frame, facing) {
  const rise = frame < DOWN ? 1 : 1 - (frame - DOWN) / (TRAP.spring - DOWN);   // full height on the frame it hits
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 70, GROUND - FIGURE_HEIGHT - 20, 140, FIGURE_HEIGHT + 20);   // hidden below the floor
  ctx.clip();
  drawFoosMan(x, GROUND + (1 - rise) * FIGURE_HEIGHT, 0, 1, facing);
  ctx.restore();
}

registerSignature('foosball', {
  fatality: 'foosball',
  fatal: 'A giant foosball shot - GOOOAL!',
  desc: 'Leaves traps where you stand until the round ends. Step on it and a table footballer launches you. Jump over it.',
  ranged: true,
  update,
  linger,
  drawLingering({ traps, facing }) {
    for (const trap of traps) {
      if (trap.sprung) drawFigure(trap.x, trap.sprung, facing);
      else drawMark(trap);
    }
  },
  pose: fighter => fighter.t < PLANT ? POSES.foos : POSES.liftUp,
  drawProp() {},
});
