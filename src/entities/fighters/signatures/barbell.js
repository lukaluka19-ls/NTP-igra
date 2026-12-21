// Signature move: barbell whirlwind.

import { TAU } from '../../../constants/game.js';
import { SPIN, SPIN_HIT } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../utils/context.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { drawBarbell } from '../../props/staticProps.js';

const LAST_FRAME = SPIN.hits * SPIN.every + 10;

function steer(fighter) {
  fighter.vx = fighter.heldDirection() * SPIN.speed;
}

// the body turns by mirroring, so the barbell passes in front and behind
function turn(fighter) {
  fighter.facing = Math.floor(fighter.t / SPIN.turn) % 2 ? -1 : 1;
}

function sweepAround(fighter, opponent) {
  if (fighter.t % SPIN.every !== 0 || fighter.t > SPIN.hits * SPIN.every) return false;
  const center = [fighter.x, fighter.y - SPIN.height * fighter.scale];
  const away = Math.sign(opponent.x - fighter.x) || fighter.facing;
  const wasStanding = opponent.hp > 0;
  sfx('whoosh');
  tryHit(fighter, opponent, { ...SPIN_HIT, dirX: away }, center, SPIN.reach * fighter.scale);
  return wasStanding && opponent.hp <= 0;
}

function spin(fighter, opponent) {
  steer(fighter);
  turn(fighter);
  const tookLastHealth = sweepAround(fighter, opponent);
  const done = tookLastHealth || fighter.t >= LAST_FRAME;
  if (done) fighter.faceOpp(opponent);
  return done;
}

function drawWind(fighter) {
  const y = fighter.y - SPIN.height * fighter.scale;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const start = fighter.t * 0.5 + i * TAU / 3;
    ctx.beginPath();
    ctx.ellipse(fighter.x, y + (i - 1) * 45, SPIN.reach * fighter.scale, 24, 0, start, start + 2);
    ctx.stroke();
  }
  ctx.restore();
}

registerSignature('barbell', {
  fatality: 'german',
  name: '200 KG WHIRLWIND', shout: '200 KG!', voice: 'Two hundred kilos!', fatal: 'Says one very long German word. It lands on you.', desc: 'Spins with a 200 kg barbell. Walk while spinning; nothing stops, pushes or stuns him, and he takes less damage.',
  ranged: false, reach: [0, 330], spins: true,
  update: spin,
  pose: () => POSES.grab,
  drawProp(fighter, hands) {
    drawWind(fighter);
    drawBarbell(hands.mid[0] + fighter.facing * 60, hands.mid[1], 0, 0.9 * fighter.scale);
  },
});
