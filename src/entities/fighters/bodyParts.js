// Muscles, armour, gloves, feet and heads.

import { D2R, TAU } from '../../constants/game.js';
import { L } from '../../constants/poses.js';
import { lerpPoint } from '../../utils/math.js';
import { ctx, RES } from '../../utils/context.js';
import { shade, makeLayer, cachedSprite } from '../../utils/cache.js';
import { circlePath, seg, outline } from '../../utils/canvas.js';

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
  return [nx, ny, mx, my];
}

function capsulePath(a, b, ra, rb, rm) {
  ctx.beginPath();
  return traceCapsule(a, b, ra, rb, rm);
}

export function capsule(a, b, ra, rb, rm, hex, k) {
  const [nx, ny, mx, my] = capsulePath(a, b, ra, rb, rm);
  const gradient = ctx.createLinearGradient(mx + nx * rm, my + ny * rm, mx - nx * rm, my - ny * rm);
  gradient.addColorStop(0, shade(hex, k + 0.28));
  gradient.addColorStop(0.45, shade(hex, k));
  gradient.addColorStop(1, shade(hex, k - 0.35));
  ctx.fillStyle = gradient;
  ctx.fill();
}

export function capsuleOutline(a, b, ra, rb, rm) {
  capsulePath(a, b, ra + 2.5, rb + 2.5, rm + 2.5);
  ctx.fillStyle = OUT;
  ctx.fill();
}

export function limb(a, b, c, upper, lower, hex, k) {
  capsuleOutline(a, b, ...upper);
  capsuleOutline(b, c, ...lower);
  capsule(a, b, ...upper, hex, k);
  capsule(b, c, ...lower, hex, k);
}

export function metalFill(x0, y0, x1, y1, dark) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  const stops = dark
    ? [[0, '#8d969e'], [0.5, '#4f575f'], [1, '#2c3238']]
    : [[0, '#f2f5f8'], [0.35, '#b3bcc4'], [0.7, '#66707a'], [1, '#9aa4ad']];
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

export function armorPiece(a, b, ra, rb, dark, trim) {
  const [nx, ny, mx, my] = capsulePath(a, b, ra + 2, rb + 2, (ra + rb) / 2 + 2);
  ctx.fillStyle = OUT;
  ctx.fill();
  capsulePath(a, b, ra, rb, (ra + rb) / 2);
  ctx.fillStyle = metalFill(mx + nx * ra, my + ny * ra, mx - nx * ra, my - ny * ra, dark);
  ctx.fill();
  if (!trim) return;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  const c = lerpPoint(a, b, 0.15);
  seg([c[0] + nx * (ra - 2), c[1] + ny * (ra - 2)], [c[0] - nx * (ra - 2), c[1] - ny * (ra - 2)]);
}

export function kneeCap(knee, radius, dark) {
  const [x, y] = knee;
  circlePath(x, y, radius);
  ctx.fillStyle = metalFill(x - 10, y - 10, x + 10, y + 10, dark);
  ctx.fill();
  outline(OUT, 2.5);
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

export function foot(p, shinAngle, hex, k) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate(-shinAngle * D2R);
  ctx.beginPath();
  ctx.ellipse(9, 3, 16, 7.5, 0, 0, TAU);
  ctx.fillStyle = shade(hex, k);
  ctx.fill();
  outline(OUT, 2.5);
  for (let i = 0; i < 4; i++) {
    circlePath(23 - i * 0.5, -1 + i * 2.2, 2.2);
    ctx.fill();
  }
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
