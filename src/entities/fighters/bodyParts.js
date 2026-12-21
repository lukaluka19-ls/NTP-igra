// Gloves, heads and the capsule shapes of after-images.

import { D2R, TAU } from '../../constants/game.js';
import { L } from '../../constants/poses.js';
import { ctx, RES } from '../../utils/context.js';
import { shade, makeLayer, cachedSprite } from '../../utils/cache.js';
import { seg, outline } from '../../utils/canvas.js';

export const OUT = '#1e120b';
export const THIGH = [15, 10, 15.5], SHIN = [10, 6.5, 10.5], UPPER_ARM = [10.5, 8, 11.5], FOREARM = [8.5, 6.5, 9.5];

// a muscle: two round ends (ra, rb) joined by sides that bulge to rm
export function traceCapsule(a, b, ra, rb, rm) {
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1, nx = -dy / length, ny = dx / length;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, bulge = 2 * rm - (ra + rb) / 2;
  const angle = Math.atan2(ny, nx);
  ctx.moveTo(a[0] + nx * ra, a[1] + ny * ra);
  ctx.quadraticCurveTo(mx + nx * bulge, my + ny * bulge, b[0] + nx * rb, b[1] + ny * rb);
  ctx.arc(b[0], b[1], rb, angle, angle + Math.PI, true);
  ctx.quadraticCurveTo(mx - nx * bulge, my - ny * bulge, a[0] - nx * ra, a[1] - ny * ra);
  ctx.arc(a[0], a[1], ra, angle + Math.PI, angle, true);
  ctx.closePath();
}

export function glove(p, angle, color, skin) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate((90 - angle) * D2R);
  ctx.fillStyle = OUT;
  ctx.fillRect(-10, -11, 9, 22);
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(-9, -9.5, 7, 19);
  ctx.beginPath();
  ctx.ellipse(8, 0, 15, 13, 0, 0, TAU);
  const gradient = ctx.createRadialGradient(4, -5, 2, 8, 0, 16);
  gradient.addColorStop(0, shade(color, 0.4));
  gradient.addColorStop(1, color);
  ctx.fillStyle = gradient;
  ctx.fill();
  outline(OUT, 2.5);
  ctx.strokeStyle = skin;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const y of [-7, -2.5, 2, 6.5]) seg([19, y], [23, y]);
  ctx.restore();
}

// ---------- head (painted once per character, then copied) ----------
const HEAD_MARGIN = 4;

function paintHead(context, character) {
  const rx = L.HRX, ry = L.HRY, image = character.img;
  context.translate(rx + HEAD_MARGIN, ry + HEAD_MARGIN);
  context.beginPath();
  context.ellipse(0, 0, rx, ry, 0, 0, TAU);
  context.save();
  context.clip();
  const iw = image.naturalWidth, ih = image.naturalHeight, face = character.face;
  const scale = face ? (2 * ry * 1.02) / face.h : Math.max(2 * rx / iw, 2 * ry / ih);
  const fx = face ? face.x : iw / 2, fy = face ? face.y : ih / 2;
  context.drawImage(image, -fx * scale, -fy * scale, iw * scale, ih * scale);
  // soft shading so the photo sits in the scene lighting
  const gradient = context.createLinearGradient(-rx, -ry, rx, ry);
  gradient.addColorStop(0, 'rgba(255,190,120,0.08)');
  gradient.addColorStop(1, 'rgba(30,5,0,0.28)');
  context.fillStyle = gradient;
  context.fillRect(-rx, -ry, rx * 2, ry * 2);
  context.restore();
  context.lineWidth = 3;
  context.strokeStyle = OUT;
  context.stroke();
}

function headSprite(character) {
  const width = 2 * (L.HRX + HEAD_MARGIN), height = 2 * (L.HRY + HEAD_MARGIN);
  return cachedSprite('head|' + character.key, () => makeLayer(width, height, context => paintHead(context, character), RES * 1.5));
}

function drawBlankHead(character) {
  ctx.beginPath();
  ctx.ellipse(0, 0, L.HRX, L.HRY, 0, 0, TAU);
  ctx.fillStyle = character.skin;
  ctx.fill();
  outline(OUT, 3);
  ctx.fillStyle = '#222';
  ctx.fillRect(6, -10, 14, 4);
  ctx.fillRect(-14, -10, 12, 4);
  ctx.beginPath();
  ctx.arc(14, -2, 3, 0, TAU);
  ctx.arc(-8, -2, 3, 0, TAU);
  ctx.fill();
}

export function drawHead(character, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  if (character.ok) {
    const sprite = headSprite(character);
    ctx.drawImage(sprite, -L.HRX - HEAD_MARGIN, -L.HRY - HEAD_MARGIN, sprite.lw, sprite.lh);
  } else drawBlankHead(character);
  ctx.restore();
}
