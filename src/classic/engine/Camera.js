// Follows the fighters, zooms in when they are close, and shakes the view. Drawing only.

import { W } from '../../shared/constants/screen.js';
import { STAGE_W } from '../constants/stage.js';
import { rnd, clamp } from '../../shared/utils/math.js';
import { ctx } from '../../shared/utils/context.js';
import { G } from '../state/gameState.js';

const MAX_ZOOM = 1.22, NEAR = 200, FAR = 700;      // full zoom when this close, none when this far apart
const PIVOT_Y = 690;                              // the floor stays put while zooming
const HEADROOM = 240, HUD_BOTTOM = 100;           // a fighter's height, and where the health bars end

// close up for a brawl, but never so much that a jump leaves the screen
function wantedZoom(live) {
  if (live.length < 2 || G.phase === 'finish' || G.phase === 'fatality') return 1;
  const closeness = clamp((FAR - Math.abs(live[0].x - live[1].x)) / (FAR - NEAR), 0, 1);
  const top = Math.min(...live.map(f => f.y)) - HEADROOM;
  return clamp(Math.min(1 + closeness * (MAX_ZOOM - 1), (PIVOT_Y - HUD_BOTTOM) / (PIVOT_Y - top)), 1, MAX_ZOOM);
}

export function updateCamera() {
  const live = G.fighters.filter(f => !f.gone);
  const wanted = wantedZoom(live);
  G.zoom += (wanted - G.zoom) * (wanted < G.zoom ? 0.15 : 0.04);   // out quickly, in gently
  const middle = live.length ? live.reduce((sum, f) => sum + f.x, 0) / live.length : G.cam;
  const half = W / 2 / G.zoom;
  G.cam += (clamp(middle, half, STAGE_W - half) - G.cam) * 0.12;
}

export function zoomView() {
  ctx.translate(W / 2, PIVOT_Y);
  ctx.scale(G.zoom, G.zoom);
  ctx.translate(-W / 2, -PIVOT_Y);
}

export function shakeScreen() {
  if (!G.shake) return;
  ctx.translate(rnd(-G.shake, G.shake), rnd(-G.shake, G.shake) * 0.6);
}
