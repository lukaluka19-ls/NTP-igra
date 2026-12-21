// Painting shared by the arenas. The sky always holds the moon at the same spot: Gari's fatality breaks it.

import { H, FLOOR_Y } from '../../../constants/game.js';
import { seedRandom, seededRandom, seededRange } from '../../../utils/math.js';
import { linearGradient, fillRectWith } from '../../../utils/canvas.js';
import { paintStars, paintMoon } from '../paintSky.js';

export const nightSky = (stops, seed) => (b, w, h, moonAlpha) => {
  seedRandom(seed);
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, stops), 0, 0, w, h);
  paintStars(b, w, h);
  b.globalAlpha = moonAlpha;
  paintMoon(b, w, h);
  b.globalAlpha = 1;
};

// a row of buildings with some windows lit
export function paintSkyline(b, w, { base, min, max, color, light, lit = 0.25 }) {
  for (let x = 0; x < w;) {
    const width = seededRange(50, 130), height = seededRange(min, max), top = base - height;
    fillRectWith(b, color, x, top, width, H - top);
    for (let wy = top + 10; wy < base - 8; wy += 18) {
      for (let wx = x + 8; wx < x + width - 10; wx += 16) if (seededRandom() < lit) fillRectWith(b, light, wx, wy, 6, 8);
    }
    x += width + seededRange(2, 14);
  }
}

export const floorOf = (stops, seam) => (b, w, h) => {
  fillRectWith(b, linearGradient(b, 0, 0, 0, H - FLOOR_Y, stops), 0, 0, w, h);
  for (let y = 0, step = 7; y < H - FLOOR_Y; step *= 1.3) {
    y += step;
    fillRectWith(b, seam, 0, y, w, 2);
  }
};
