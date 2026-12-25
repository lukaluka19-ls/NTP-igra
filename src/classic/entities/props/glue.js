// Mare's glue on the stage: a thick, milky, see-through mass that sets around a fighter, the pool it spreads
// into on the floor, and the stream from the tube. Drawn each frame with plain fills (no gradients).

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { ctx } from '../../../shared/utils/context.js';

const MILK = 'rgba(246,243,232,0.66)', CORE = 'rgba(255,255,255,0.22)', RIM = 'rgba(160,150,118,0.85)';
const SET = 'rgba(236,226,190,0.8)', SHINE = 'rgba(255,255,255,0.92)';
// where bubbles sit trapped in the glue, as shares of its width and height
const TRAPPED = [[-0.5, 0.2, 3], [0.35, 0.35, 4], [-0.2, 0.55, 2.5], [0.55, 0.7, 3], [-0.6, 0.8, 2], [0.1, 0.12, 2.5]];
// drips down the outside: share of the width, how far down they start, longest length
const DRIPS = [[-1.02, 0.3, 34], [1.0, 0.45, 26], [-0.98, 0.7, 20], [1.04, 0.15, 40]];

// the outline: bulging sides and either a rippling surface or, once it is full, a dome over the head
function traceMass(x, half, height, ripple, dome) {
  const top = GROUND - height;
  ctx.beginPath();
  ctx.moveTo(x - half - 24, GROUND + 3);
  ctx.bezierCurveTo(x - half - 18, GROUND - height * 0.35, x - half + 6, top + height * 0.2, x - half + 10, top + 14);
  if (dome) ctx.quadraticCurveTo(x, top - height * 0.12, x + half - 10, top + 14);
  else for (let i = 1; i <= 10; i++) ctx.lineTo(x - half + 10 + i * (2 * half - 20) / 10, top + 10 + Math.sin(ripple + i * 1.4) * 5);
  ctx.bezierCurveTo(x + half - 6, top + height * 0.2, x + half + 18, GROUND - height * 0.35, x + half + 24, GROUND + 3);
  ctx.closePath();
}

function drawShine(x, half, height) {
  const top = GROUND - height;
  ctx.strokeStyle = SHINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - half + 4, GROUND - 16);
  ctx.quadraticCurveTo(x - half - 4, GROUND - height * 0.5, x - half + 18, top + 26);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + half - 14, top + 34);
  ctx.quadraticCurveTo(x + half - 4, GROUND - height * 0.55, x + half - 8, GROUND - height * 0.3);
  ctx.stroke();
  ctx.fillStyle = SHINE;
  ctx.beginPath();
  ctx.ellipse(x - half * 0.35, top + 22, 9, 4, -0.4, 0, TAU);
  ctx.fill();
}

function drawTrapped(x, half, height) {
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  for (const [across, up, r] of TRAPPED) {
    if (up > 0.92) continue;
    ctx.beginPath();
    ctx.arc(x + across * half, GROUND - up * height, r, 0, TAU);
    ctx.stroke();
  }
}

function drawDrips(x, half, height, age) {
  ctx.fillStyle = MILK;
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 1.5;
  for (const [across, down, longest] of DRIPS) {
    const length = Math.min(longest, age * 0.4), dx = x + across * half, y = GROUND - height + down * height;
    if (length < 4 || y + length > GROUND) continue;
    ctx.beginPath();
    ctx.moveTo(dx - 5, y);
    ctx.lineTo(dx - 3.5, y + length);
    ctx.arc(dx, y + length, 3.5, Math.PI, 0, true);
    ctx.lineTo(dx + 5, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// the pool it spreads into on the floor
export function drawGluePool(x, rx, ry) {
  ctx.save();
  ctx.fillStyle = MILK;
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, GROUND, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = SHINE;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.4, GROUND - ry * 0.35, rx * 0.22, ry * 0.25, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// glue standing round a fighter: centre x, half its width, its height from the floor
// age: frames since it was poured (drips grow), set: 0 runny .. 1 hardened, dome: it covers the head
export function drawGlueMass(x, half, height, { age = 0, set = 0, dome = false } = {}) {
  if (height < 4) return;
  ctx.save();
  traceMass(x, half, height, age * 0.22 * (1 - set), dome);
  ctx.fillStyle = set > 0 ? SET : MILK;
  ctx.fill();
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.translate(x, GROUND);
  ctx.scale(0.62, 0.9);
  ctx.translate(-x, -GROUND);
  traceMass(x, half, height, age * 0.22 * (1 - set), dome);
  ctx.fillStyle = CORE;
  ctx.fill();
  ctx.restore();
  ctx.save();
  drawTrapped(x, half, height);
  drawDrips(x, half, height, age);
  drawShine(x, half, height);
  ctx.restore();
}

// the thick stream from the tube's nozzle, arcing down to a point
export function drawGlueStream(from, to) {
  const [x0, y0] = from, [x1, y1] = to, midX = (x0 + x1) / 2, midY = Math.min(y0, y1) - 50;
  ctx.save();
  ctx.lineCap = 'round';
  for (const [color, width] of [[RIM, 20], ['rgba(248,246,236,0.96)', 15], [SHINE, 4]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - (width === 4 ? 4 : 0));
    ctx.quadraticCurveTo(midX, midY - (width === 4 ? 4 : 0), x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}
