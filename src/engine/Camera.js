'use strict';
// Follows the fighters and shakes the view.

function updateCamera() {
  const live = G.fighters.filter(f => !f.gone);
  const middle = live.length ? live.reduce((sum, f) => sum + f.x, 0) / live.length : G.cam;
  G.cam += (clamp(middle, W / 2, STAGE_W - W / 2) - G.cam) * 0.12;
}

function shakeScreen() {
  if (!G.shake) return;
  ctx.translate(rnd(-G.shake, G.shake), rnd(-G.shake, G.shake) * 0.6);
}
