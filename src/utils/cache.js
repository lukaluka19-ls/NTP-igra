// Paint expensive things once, then only copy them.

import { clamp } from './math.js';
import { ctx, RES } from './context.js';

const MAX_SPRITES = 500;
export const SPRITES = new Map();
const SHADES = new Map();
export const measureCtx = document.createElement('canvas').getContext('2d');

// lighten (amount > 0) or darken (amount < 0) a "#rrggbb" color; the result is "#rrggbb" too, so it can be shaded again
function mixShade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = v => clamp(Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount), 0, 255);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => mix(v).toString(16).padStart(2, '0')).join('');
}

export function shade(hex, amount) {
  const key = hex + amount;
  let color = SHADES.get(key);
  if (!color) SHADES.set(key, color = mixShade(hex, amount));
  return color;
}

export function makeLayer(width, height, paint, resolution = RES) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * resolution);
  canvas.height = Math.ceil(height * resolution);
  const context = canvas.getContext('2d');
  context.scale(resolution, resolution);
  paint(context, width, height);
  canvas.lw = canvas.width / resolution;
  canvas.lh = canvas.height / resolution;
  return canvas;
}

export function cachedSprite(key, build) {
  let sprite = SPRITES.get(key);
  if (sprite) return sprite;
  if (SPRITES.size >= MAX_SPRITES) SPRITES.clear();
  SPRITES.set(key, sprite = build());
  return sprite;
}

export function textSprite(text, font, size, margin, paint) {
  measureCtx.font = font;
  const textWidth = measureCtx.measureText(text).width;
  const height = size * 1.4 + margin * 2;
  const sprite = makeLayer(textWidth + margin * 2, height, context => paint(context, margin + textWidth / 2, height / 2));
  sprite.textWidth = textWidth;
  sprite.margin = margin;
  return sprite;
}

export function drawTextSprite(sprite, x, y, align) {
  const offset = align === 'center' ? sprite.textWidth / 2 : align === 'right' ? sprite.textWidth : 0;
  ctx.drawImage(sprite, x - offset - sprite.margin, y - sprite.lh / 2, sprite.lw, sprite.lh);
}

// soft round light, painted once per color
function glowSprite(inner, outer) {
  return cachedSprite(`glow|${inner}|${outer}`, () => makeLayer(128, 128, context => {
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }, 1));
}

export function drawGlow(x, y, radiusX, radiusY, inner, outer) {
  ctx.drawImage(glowSprite(inner, outer), x - radiusX, y - radiusY, radiusX * 2, radiusY * 2);
}
