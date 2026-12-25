// A slanted comic slab with an ink edge and a hard shadow. Painted on whatever context is set.

import { INK } from '../constants/palette.js';
import { ctx } from './context.js';

const LEAN = 0.3;    // how far the top of a slab stands right of its foot, for each pixel of height
const EDGE = 3, SHADOW = 5;

// the outline of a slab whose middle line fills the box from x to x + width
function trace(x, y, width, height, lean) {
  const half = height * lean / 2;
  ctx.beginPath();
  ctx.moveTo(x + half, y);
  ctx.lineTo(x + width + half, y);
  ctx.lineTo(x + width - half, y + height);
  ctx.lineTo(x - half, y + height);
  ctx.closePath();
}

// shadow: how far it is thrown, 0 for none; edge: the width of the ink line, 0 for none
export function slab(x, y, width, height, fill, { lean = LEAN, shadow = SHADOW, edge = EDGE } = {}) {
  if (shadow) {
    trace(x + shadow, y + shadow, width, height, lean);
    ctx.fillStyle = INK;
    ctx.fill();
  }
  trace(x, y, width, height, lean);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!edge) return;
  ctx.lineWidth = edge;
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = INK;
  ctx.stroke();
}
