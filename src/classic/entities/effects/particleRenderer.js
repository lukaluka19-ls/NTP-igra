// Draws each particle type.

import { W } from '../../../shared/constants/screen.js';
import { clamp } from '../../../shared/utils/math.js';
import { ctx } from '../../../shared/utils/context.js';
import { circlePath, outline, fillDot } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { drawBall } from '../props/staticProps.js';
import { drawToken } from '../props/liveProps.js';
import { mkText } from '../../../shared/utils/text.js';

function glowingDot(x, y, radius, color, alpha) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  fillDot(x, y, radius, color);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawDebris(e, alpha) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(e.x, e.y);
  ctx.rotate(e.rot);
  ctx.fillStyle = e.color;
}

function drawConfetti(e, a) {
  drawDebris(e, a * 3);
  ctx.fillRect(-5, -3, 10, 6);
  ctx.restore();
}

function drawPlate(e, a) {
  drawDebris(e, a * 2);
  ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-e.w / 2, -e.h / 2, e.w, e.h);
  ctx.restore();
}

function drawRing(e, a) {
  ctx.globalAlpha = a;
  circlePath(e.x, e.y, e.r);
  outline(e.color, 4 * a + 1);
  ctx.globalAlpha = 1;
}

function drawPlus(e, a) {
  const s = e.size, w = s * 0.38;
  ctx.globalAlpha = Math.min(1, a * 1.5);
  ctx.fillStyle = '#7dff9a';
  ctx.beginPath();
  ctx.rect(e.x - w, e.y - s, w * 2, s * 2);
  ctx.rect(e.x - s, e.y - w, s * 2, w * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawTokenBit(e, a) {
  ctx.globalAlpha = a;
  drawToken(e.text, e.color, e.x, e.y);
  ctx.globalAlpha = 1;
}

function drawBubble(e, a) {
  ctx.globalAlpha = Math.min(1, a * 1.5);
  fillDot(e.x, e.y, e.size, '#76d82a');
  outline('#2f6b0c', 1.5);
  ctx.globalAlpha = 1;
}

// floating words pop in big, then settle; kept inside the visible part of the stage
function drawPopText(e, a) {
  const pop = 1 + Math.max(0, (e.life - e.max + 8) / 8) * 0.6;
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 2);
  ctx.translate(clamp(e.x, G.cam - W / 2 + 160, G.cam + W / 2 - 160), e.y);
  ctx.scale(pop, pop);
  mkText(e.text, 0, 0, e.size, e.style);
  ctx.restore();
}

const EFFECT_DRAWERS = {
  spark: (e, a) => glowingDot(e.x, e.y, e.size, e.color, a),
  flame: (e, a) => glowingDot(e.x, e.y, e.size * a, a > 0.5 ? '#ffb300' : '#ff3d00', a * 0.8),
  blood: e => fillDot(e.x, e.y, e.size, '#9a0000'),
  sweat: (e, a) => fillDot(e.x, e.y, e.size, `rgba(220,240,255,${a * 0.8})`),
  dust: (e, a) => fillDot(e.x, e.y, e.size, `rgba(190,170,150,${0.3 * a})`),
  ball: e => drawBall(e.x, e.y, 9, e.rot || 0),
  confetti: drawConfetti,
  plate: drawPlate,
  ring: drawRing,
  plus: drawPlus,
  tok: drawTokenBit,
  bubble: drawBubble,
  text: drawPopText,
};

export function drawEffects() {
  for (const effect of G.effects) EFFECT_DRAWERS[effect.type](effect, effect.life / effect.max);
}
