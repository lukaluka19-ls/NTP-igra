// Tuning view (F2): hurt boxes, the attack circle and the phase of the current move.

import { HIT_RADIUS } from '../../constants/moves.js';
import { ctx } from '../../../shared/utils/context.js';
import { seg } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { plainText } from '../../../shared/utils/text.js';

const PHASES = {
  startup: { label: 'STARTUP', color: '#ffd21f' },
  active:  { label: 'ACTIVE',  color: '#ff3b30' },
  recover: { label: 'RECOVER', color: '#4fc3f7' },
};

function drawHurtBox(fighter) {
  const color = fighter.invuln() ? '#9e9e9e' : '#3dff7a';
  for (const shape of fighter.hurtShapes()) drawCapsule(shape, color);
}

function drawCapsule({ a, b, r }, color) {
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 2;
  seg(a, [b[0] + 0.01, b[1]]);       // a line of no length is not drawn
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

// counts from 1 inside each phase, so it can be checked against classic/constants/moves.js
function phaseCount({ f, startup, active, recover }, phase) {
  if (phase === 'startup') return [f, startup];
  if (phase === 'active') return [f - startup, active];
  return [f - startup - active, recover];
}

function drawAttack(fighter) {
  const attack = fighter.attack;
  if (fighter.state !== 'attack' || !attack) return;
  const phase = fighter.attackPhase(), { label, color } = PHASES[phase];
  const point = fighter.hitWorld(attack.limb);
  drawCapsule({ a: fighter.strikeBase(attack.limb), b: point, r: HIT_RADIUS }, color);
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
