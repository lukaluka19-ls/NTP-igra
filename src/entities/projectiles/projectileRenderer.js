// Draws each projectile kind.

import { G } from '../../state/gameState.js';
import { drawChair, drawBook, drawBarbell, drawBall, drawPumpkin, drawGlueDrop, drawTicket, drawEgg, drawPoisonDrop, drawBill } from '../props/staticProps.js';
import { drawSwarm, drawPsychicWave, drawRiff } from '../props/liveProps.js';
import { drawHead } from '../fighters/bodyParts.js';

// Rajs's egg wears the thrower's face
function drawFaceEgg(p) {
  drawEgg(p.x, p.y, p.rot, 1.5);
  drawHead(p.owner.char, p.x - Math.sin(p.rot) * 6, p.y + Math.cos(p.rot) * 6, p.rot, 0.46, 1);
}

const PROJECTILE_DRAWERS = {
  chair: (p, flip) => drawChair(p.x, p.y, p.rot, 1.6, flip),
  book: p => drawBook(p.x, p.y, p.rot, 1),
  barbell: p => drawBarbell(p.x, p.y, p.rot, 0.95),
  swarm: p => drawSwarm(p.x, p.y, 34, 46),
  pumpkin: p => drawPumpkin(p.x, p.y, p.rot, 1.1),
  football: p => drawBall(p.x, p.y, p.r, p.rot),
  history: p => drawBook(p.x, p.y, p.rot, 1.2),
  pumpkinhat: p => drawPumpkin(p.x, p.y, p.rot, 1.2),
  header: p => drawBall(p.x, p.y, 26, p.rot),
  psychic: p => drawPsychicWave(p.x, p.y, p.life, Math.sign(p.vx) || 1),
  ticket: p => drawTicket(p.x, p.y, p.rot, 1.1),
  riff: p => drawRiff(p.x, p.y, p.life, Math.sign(p.vx) || 1),
  egg: drawFaceEgg,
  poison: p => drawPoisonDrop(p.x, p.y, Math.atan2(p.vy, p.vx), 1.3 + Math.sin(p.life * 0.5) * 0.1),
  bill: p => drawBill(p.x, p.y, Math.sin(p.life * 0.5) * 0.07, 1.1, 1.1),
  superglue: p => drawGlueDrop(p.x, p.y, Math.atan2(p.vy, p.vx) + Math.sin(p.life * 0.5) * 0.08, 2.8 + Math.sin(p.life * 0.4) * 0.15),
};

export function drawProjectiles() {
  for (const p of G.projectiles) PROJECTILE_DRAWERS[p.kind](p, Math.sign(p.vx) || 1);
}
