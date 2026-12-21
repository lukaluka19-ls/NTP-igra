// Draws each projectile kind.

import { G } from '../../state/gameState.js';
import { drawChair, drawFoosTable, drawBook, drawBarbell } from '../props/staticProps.js';
import { drawSwarm } from '../props/liveProps.js';

const PROJECTILE_DRAWERS = {
  chair: (p, flip) => drawChair(p.x, p.y, p.rot, 1.6, flip),
  table: (p, flip) => drawFoosTable(p.x, p.y, p.rot, 0.95, flip),
  book: p => drawBook(p.x, p.y, p.rot, 1),
  barbell: p => drawBarbell(p.x, p.y, p.rot, 0.95),
  swarm: p => drawSwarm(p.x, p.y, 34, 46),
};

export function drawProjectiles() {
  for (const p of G.projectiles) PROJECTILE_DRAWERS[p.kind](p, Math.sign(p.vx) || 1);
}
