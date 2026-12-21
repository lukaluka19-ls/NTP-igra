// Cached 3D and plain text.

import { measureCtx, cachedSprite, textSprite, drawTextSprite } from '../../utils/cache.js';

export const FONT = 'Impact, Haettenschweiler, "Arial Black", sans-serif';

const TEXT_STYLES = {
  gold:  ['#fff7c2', '#ffd21f', '#e07a00', '#7a2400'],
  red:   ['#ffe08a', '#ff7a1a', '#e01b00', '#5a0000'],
  blood: ['#ff8080', '#e00000', '#9a0000', '#3a0000'],
  green: ['#e0ffe0', '#7dff9a', '#1fbf4a', '#0a5a1a'],
  white: ['#ffffff', '#f0f0f0', '#c8c8c8', '#808080'],
  gray:  ['#bbbbbb', '#888888', '#666666', '#333333'],
};
const TEXT_DEPTH_COLORS = { blood: '#2a0000', green: '#002a0a' };

function paintTitleText(b, text, x, y, size, style, font) {
  b.font = font;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.lineJoin = 'round';
  const depth = Math.max(2, size / 16) | 0;
  b.fillStyle = TEXT_DEPTH_COLORS[style] || '#2a0c00';
  for (let i = depth; i > 0; i--) b.fillText(text, x + i * 0.5, y + i);
  b.lineWidth = Math.max(3, size / 9);
  b.strokeStyle = '#000';
  b.strokeText(text, x, y);
  const gradient = b.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  TEXT_STYLES[style].forEach((color, i) => gradient.addColorStop([0, 0.35, 0.65, 1][i], color));
  b.fillStyle = gradient;
  b.fillText(text, x, y);
}

export function mkText(text, x, y, size, style = 'gold', align = 'center') {
  const font = `${size}px ${FONT}`;
  const margin = Math.ceil(Math.max(3, size / 9) + Math.max(2, size / 16));
  const sprite = cachedSprite(`3d|${size}|${style}|${text}`, () => textSprite(text, font, size, margin, (b, cx, cy) => paintTitleText(b, text, cx, cy, size, style, font)));
  drawTextSprite(sprite, x, y, align);
}

function paintPlainText(b, text, x, y, color, font) {
  b.font = font;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.lineWidth = 3;
  b.strokeStyle = 'rgba(0,0,0,0.8)';
  b.strokeText(text, x, y);
  b.fillStyle = color;
  b.fillText(text, x, y);
}
const plainFont = (size, weight) => `${weight} ${size}px "Segoe UI", Arial, sans-serif`;

export function plainText(text, x, y, size, color = '#ddd', align = 'center', weight = 'bold') {
  const font = plainFont(size, weight);
  const sprite = cachedSprite(`2d|${font}|${color}|${text}`, () => textSprite(text, font, size, 4, (b, cx, cy) => paintPlainText(b, text, cx, cy, color, font)));
  drawTextSprite(sprite, x, y, align);
}

export function wrapText(text, x, y, maxWidth, lineHeight, size, color) {
  measureCtx.font = plainFont(size, 'normal');
  const lines = [''];
  for (const word of text.split(' ')) {
    const current = lines[lines.length - 1];
    const candidate = current ? current + ' ' + word : word;
    if (measureCtx.measureText(candidate).width > maxWidth && current) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  lines.filter(Boolean).forEach((line, i) => plainText(line, x, y + i * lineHeight, size, color, 'center', 'normal'));
}
