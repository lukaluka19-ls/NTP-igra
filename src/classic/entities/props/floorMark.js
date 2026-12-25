// The flashing ring on the floor that warns where something is about to happen.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { ctx } from '../../../shared/utils/context.js';

export function drawFloorMark(x, halfWidth, frame) {
  ctx.save();
  ctx.strokeStyle = frame % 16 < 8 ? '#ff3d00' : '#ffcc00';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, GROUND, halfWidth, 12, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
