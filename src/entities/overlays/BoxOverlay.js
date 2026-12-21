// Tuning view (F2): hurt boxes, the attack circle and the phase of the current move.

import { HIT_RADIUS } from '../../constants/moves.js';
import { ctx } from '../../utils/context.js';
import { circlePath } from '../../utils/canvas.js';
import { G } from '../../state/gameState.js';
import { plainText } from './text.js';

const PHASES = {
  startup: { label: 'STARTUP', color: '#ffd21f' },
  active:  { label: 'ACTIVE',  color: '#ff3b30' },
  recover: { label: 'RECOVER', color: '#4fc3f7' },
};

function drawHurtBox(fighter) {
  const { x0, y0, x1, y1 } = fighter.hurtbox();
  ctx.strokeStyle = fighter.invuln() ? '#9e9e9e' : '#3dff7a';
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
}

// counts from 1 inside each phase, so it can be checked against constants/moves.js
function phaseCount({ f, startup, active, recover }, phase) {
  if (phase === 'startup') return [f, startup];
  if (phase === 'active') return [f - startup, active];
  return [f - startup - active, recover];
}

function drawAttack(fighter) {
  const attack = fighter.attack;
  if (fighter.state !== 'attack' || !attack) return;
  const phase = fighter.attackPhase(), { label, color } = PHASES[phase];
  const point = fighter.limbWorld(attack.limb);
  circlePath(point[0], point[1], HIT_RADIUS);
  ctx.strokeStyle = color;
  ctx.stroke();
  if (phase === 'active') {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const [count, total] = phaseCount(attack, phase);
  plainText(`${attack.name} · ${label} ${count}/${total}`, fighter.x, fighter.hurtbox().y0 - 18, 18, color);
}

export function drawBoxes() {
  ctx.save();
  ctx.lineWidth = 2;
  for (const fighter of G.fighters) {
    if (fighter.gone || fighter.hidden) continue;
    drawHurtBox(fighter);
    drawAttack(fighter);
  }
  ctx.restore();
}
