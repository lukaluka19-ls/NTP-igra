'use strict';
// Draws each projectile kind.

const PROJECTILE_DRAWERS = {
  chair: (p, flip) => drawChair(p.x, p.y, p.rot, 1.6, flip),
  table: (p, flip) => drawFoosTable(p.x, p.y, p.rot, 0.95, flip),
  book: p => drawBook(p.x, p.y, p.rot, 1),
  barbell: p => drawBarbell(p.x, p.y, p.rot, 0.95),
  swarm: p => drawSwarm(p.x, p.y, 34, 46),
};

function drawProjectiles() {
  for (const p of G.projectiles) PROJECTILE_DRAWERS[p.kind](p, Math.sign(p.vx) || 1);
}
