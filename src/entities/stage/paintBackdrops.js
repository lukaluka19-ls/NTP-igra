// Menu backgrounds.

import { TAU } from '../../constants/game.js';
import { seedRandom, seededRange } from '../../utils/math.js';
import {
  linearGradient,
  radialGradient,
  fillRectWith,
  fillCircleWith,
  strokeCircle,
  fillPolygon,
} from '../../utils/canvas.js';

// ---------- menu backgrounds ----------
function paintStoneRow(b, w, y, row) {
  for (let x = -(row % 2) * 50; x < w;) {
    const width = 100 + seededRange(-16, 16), s = seededRange(20, 38) | 0;
    fillRectWith(b, `rgb(${s + 14},${s + 4},${s})`, x + 2, y + 2, width - 4, 36);
    fillRectWith(b, 'rgba(255,255,255,0.04)', x + 2, y + 2, width - 4, 3);
    x += width;
  }
}

export function paintStone(b, w, h) {
  seedRandom(51);
  fillRectWith(b, '#120807', 0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 40, row++) paintStoneRow(b, w, y, row);
  fillRectWith(b, radialGradient(b, w / 2, h / 2, 100, w / 2, h / 2, 800, [[0, 'rgba(120,20,10,0.25)'], [1, 'rgba(0,0,0,0.85)']]), 0, 0, w, h);
  fillRectWith(b, linearGradient(b, 0, h - 200, 0, h, [[0, 'rgba(255,60,10,0)'], [1, 'rgba(255,60,10,0.3)']]), 0, h - 200, w, 200);
}

function paintSunRays(b, x, y) {
  b.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) {
    const a0 = i / 28 * TAU, a1 = a0 + 0.07;
    fillPolygon(b, 'rgba(255,90,30,0.045)', [[x, y], [x + Math.cos(a0) * 1200, y + Math.sin(a0) * 1200], [x + Math.cos(a1) * 1200, y + Math.sin(a1) * 1200]]);
  }
  b.globalCompositeOperation = 'source-over';
}

function paintEmblemRing(b, x, y) {
  const gold = linearGradient(b, x - 240, y - 240, x + 240, y + 240, [[0, '#ffe58a'], [0.5, '#8a5a08'], [1, '#ffd24a']]);
  strokeCircle(b, gold, 16, x, y, 236);
  strokeCircle(b, gold, 3, x, y, 214);
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU;
    b.beginPath();
    b.moveTo(x + Math.cos(a) * 218, y + Math.sin(a) * 218);
    b.lineTo(x + Math.cos(a) * 228, y + Math.sin(a) * 228);
    b.stroke();
  }
  fillCircleWith(b, radialGradient(b, x, y, 20, x, y, 212, [[0, 'rgba(90,10,5,0.6)'], [1, 'rgba(20,0,0,0.85)']]), x, y, 212);
}

export function paintTitle(b, w, h) {
  fillRectWith(b, radialGradient(b, w / 2, 300, 0, w / 2, 300, 820, [[0, '#6a1010'], [0.4, '#260507'], [1, '#040102']]), 0, 0, w, h);
  paintSunRays(b, w / 2, 300);
  paintEmblemRing(b, w / 2, 300);
  fillRectWith(b, linearGradient(b, 0, h - 260, 0, h, [[0, 'rgba(255,70,10,0)'], [1, 'rgba(255,90,20,0.55)']]), 0, h - 260, w, 260);
}
