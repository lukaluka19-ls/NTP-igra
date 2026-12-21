// Follows the fighters and shakes the view.

import { W, STAGE_W } from '../constants/game.js';
import { rnd, clamp } from '../utils/math.js';
import { ctx } from '../utils/context.js';
import { G } from '../state/gameState.js';

export function updateCamera() {
  const live = G.fighters.filter(f => !f.gone);
  const middle = live.length ? live.reduce((sum, f) => sum + f.x, 0) / live.length : G.cam;
  G.cam += (clamp(middle, W / 2, STAGE_W - W / 2) - G.cam) * 0.12;
}

export function shakeScreen() {
  if (!G.shake) return;
  ctx.translate(rnd(-G.shake, G.shake), rnd(-G.shake, G.shake) * 0.6);
}
