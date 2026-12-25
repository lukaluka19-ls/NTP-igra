// Dragan's super: beer floods the floor. It slows and drains whoever stands in it; Dragan wades faster.

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND, STAGE_W } from '../../../constants/stage.js';
import { FLOOD } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { registerSignature } from './registry.js';

const POUR = 30, LAST_FRAME = 48;
const DEPTH = 34;
const WADING = ['walk', 'run'];

function update(fighter) {
  if (fighter.t === POUR) {
    fighter.flood = FLOOD.life;
    sfx('burp');
    G.shake = Math.max(G.shake, 10);
  }
  return fighter.t >= LAST_FRAME;
}

// adds a share of this frame's step, or takes it away
function wade(fighter, share) {
  if (fighter.grounded && WADING.includes(fighter.state)) fighter.x += fighter.vx * share;
}

function drain(opponent) {
  if (!opponent.grounded || opponent.ko || opponent.hp <= 1 || G.training) return;
  opponent.hp = Math.max(1, opponent.hp - FLOOD.drain);
  opponent.lastHit = G.frame;
}

function linger(fighter, opponent) {
  if (fighter.flood <= 0) return;
  if (G.phase !== 'fight') { fighter.flood = 0; return; }
  fighter.flood--;
  wade(fighter, FLOOD.haste);
  wade(opponent, -FLOOD.slow);
  drain(opponent);
}

function drawFoam(depth) {
  ctx.fillStyle = '#fff8e1';
  for (let x = 0; x <= STAGE_W; x += 40) {
    ctx.beginPath();
    ctx.arc(x, GROUND - depth + Math.sin(x + G.frame * 0.1) * 4, 14, 0, TAU);
    ctx.fill();
  }
}

registerSignature('flood', {
  desc: 'Floods the floor for 6 s. Wading in it is slow and drains health; jumping keeps you dry.',
  ranged: true,
  update,
  linger,
  drawLingering({ flood }) {
    if (flood <= 0) return;
    const depth = DEPTH * Math.min(1, flood / 40, (FLOOD.life - flood + 1) / 20);
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#f0a81e';
    ctx.fillRect(0, GROUND - depth, STAGE_W, depth + 20);
    drawFoam(depth);
    ctx.restore();
  },
  pose: fighter => fighter.t < POUR ? POSES.drink : POSES.flex,
  drawProp() {},
});
