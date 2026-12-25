// Cached comic lettering and plain text. There is one face, Bangers.

import { HAZE, HOT, INK, MINT, PAPER, RED, TAPE } from '../constants/palette.js';
import { SPRITES, measureCtx, cachedSprite, textSprite, drawTextSprite } from './cache.js';

export const FONT = 'Bangers, Impact, "Arial Black", sans-serif';

// text painted before the font arrives is cached in the fallback, so it is painted again
export function loadFonts() {
  document.fonts.load(`20px ${FONT}`)
    .then(() => SPRITES.clear())
    .catch(error => console.warn('Fonts did not load', error));
}

const fontOf = size => `${size}px ${FONT}`;

function write(text, x, y, size, align, margin, key, paint) {
  const font = fontOf(size);
  const sprite = cachedSprite(`${key}|${size}|${text}`, () => textSprite(text, font, size, margin, (b, cx, cy) => {
    Object.assign(b, { font, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round' });
    paint(b, cx, cy);
  }));
  drawTextSprite(sprite, x, y, align);
}

export function measureLettering(text, size) {
  measureCtx.font = fontOf(size);
  return measureCtx.measureText(text).width;
}

// Heavy words with an ink outline, so they can be read against any sky. drop: the colour of a second
// print thrown down and to the right, as of a sound word, or none
export function lettering(text, x, y, size, { fill = PAPER, align = 'center', drop = null } = {}) {
  const line = Math.max(4, size / 7), thrown = drop ? Math.max(3, size / 14) : 0;
  const overhang = size * 0.15;    // the letters lean out past their measured width
  write(text, x, y, size, align, Math.ceil(line / 2 + thrown + overhang), `lettering|${fill}|${drop}`, (b, cx, cy) => {
    b.strokeStyle = INK;
    b.lineWidth = line;
    if (drop) {
      b.strokeText(text, cx + thrown, cy + thrown);
      b.fillStyle = drop;
      b.fillText(text, cx + thrown, cy + thrown);
    }
    b.strokeText(text, cx, cy);
    b.fillStyle = fill;
    b.fillText(text, cx, cy);
  });
}

// the named looks of a heading: its fill and the colour of its second print
const TEXT_STYLES = {
  gold: [TAPE, RED], red: [HOT, INK], blood: [RED, INK], green: [MINT, INK], white: [PAPER, HOT], gray: [HAZE, INK],
};

export function mkText(text, x, y, size, style = 'gold', align = 'center') {
  const [fill, drop] = TEXT_STYLES[style];
  lettering(text, x, y, size, { fill, drop, align });
}

export function plainText(text, x, y, size, color = '#ddd', align = 'center') {
  write(text, x, y, size, align, 4, `plain|${color}`, (b, cx, cy) => {
    b.lineWidth = 3;
    b.strokeStyle = INK;
    b.strokeText(text, cx, cy);
    b.fillStyle = color;
    b.fillText(text, cx, cy);
  });
}

// bare ink on a light ground, without an outline
export function inkText(text, x, y, size, color = INK, align = 'center') {
  write(text, x, y, size, align, 4, `ink|${color}`, (b, cx, cy) => {
    b.fillStyle = color;
    b.fillText(text, cx, cy);
  });
}

export function wrapLines(text, maxWidth, size) {
  measureCtx.font = fontOf(size);
  const lines = [''];
  for (const word of text.split(' ')) {
    const current = lines[lines.length - 1];
    const candidate = current ? current + ' ' + word : word;
    if (measureCtx.measureText(candidate).width > maxWidth && current) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  return lines.filter(Boolean);
}

// write: plainText on a dark ground, inkText on a light one
export function wrapText(text, x, y, maxWidth, lineHeight, size, color, write = plainText) {
  wrapLines(text, maxWidth, size).forEach((line, i) => write(line, x, y + i * lineHeight, size, color));
}
