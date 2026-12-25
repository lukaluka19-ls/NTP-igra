// Face photos cropped for the menus.

import { ctx } from '../../../shared/utils/context.js';
import { circlePath } from '../../../shared/utils/canvas.js';

// ---------- face photo cropped into a rectangle / circle (menus) ----------
function faceGeometry(character, height) {
  const iw = character.img.naturalWidth, ih = character.img.naturalHeight;
  const face = character.face || { x: iw / 2, y: ih / 2, h: ih * 0.8 };
  return { iw, ih, s: height / (face.h * 1.2), fx: face.x, fy: face.y };
}

export function drawFaceRect(character, x, y, w, h, gray) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#1a0e0a';
  ctx.fillRect(x, y, w, h);
  if (character.ok) {
    if (gray) ctx.filter = 'grayscale(1) brightness(0.4)';
    const g = faceGeometry(character, h);
    ctx.drawImage(character.img, x + w / 2 - g.fx * g.s, y + h / 2 - g.fy * g.s + h * 0.05, g.iw * g.s, g.ih * g.s);
    ctx.filter = 'none';
  }
  ctx.restore();
}

export function drawFaceCircle(character, x, y, radius) {
  ctx.save();
  circlePath(x, y, radius);
  ctx.clip();
  ctx.fillStyle = '#1a0e0a';
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  if (character.ok) {
    const g = faceGeometry(character, radius * 2);
    ctx.drawImage(character.img, x - g.fx * g.s, y - g.fy * g.s, g.iw * g.s, g.ih * g.s);
  }
  ctx.restore();
}
