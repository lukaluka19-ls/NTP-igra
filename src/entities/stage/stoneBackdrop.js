// The stone wall behind the select screens of both games.

import { W, H } from '../../constants/screen.js';
import { seedRandom, seededRange } from '../../utils/math.js';
import { makeLayer } from '../../utils/cache.js';
import { linearGradient, radialGradient, fillRectWith } from '../../utils/canvas.js';

function paintStoneRow(b, w, y, row) {
  for (let x = -(row % 2) * 50; x < w;) {
    const width = 100 + seededRange(-16, 16), s = seededRange(20, 38) | 0;
    fillRectWith(b, `rgb(${s + 14},${s + 4},${s})`, x + 2, y + 2, width - 4, 36);
    fillRectWith(b, 'rgba(255,255,255,0.04)', x + 2, y + 2, width - 4, 3);
    x += width;
  }
}

function paintStone(b, w, h) {
  seedRandom(51);
  fillRectWith(b, '#120807', 0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 40, row++) paintStoneRow(b, w, y, row);
  fillRectWith(b, radialGradient(b, w / 2, h / 2, 100, w / 2, h / 2, 800, [[0, 'rgba(120,20,10,0.25)'], [1, 'rgba(0,0,0,0.85)']]), 0, 0, w, h);
  fillRectWith(b, linearGradient(b, 0, h - 200, 0, h, [[0, 'rgba(255,60,10,0)'], [1, 'rgba(255,60,10,0.3)']]), 0, h - 200, w, 200);
}

export let stoneBackdrop;

export function repaintStoneBackdrop() {
  stoneBackdrop = makeLayer(W, H, paintStone);
}
