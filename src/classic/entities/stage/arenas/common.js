// Painting shared by the arenas. The sky always holds the moon at the same spot: Gari's fatality breaks it.

import { H } from '../../../../shared/constants/screen.js';
import { FLOOR_Y, MOON } from '../../../constants/stage.js';
import { seedRandom, seededRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, fillRectWith, fillCircleWith } from '../../../../shared/utils/canvas.js';
import { paintStars, paintMoon } from '../paintSky.js';

export const nightSky = (stops, seed) => (b, w, h, moonAlpha) => {
  seedRandom(seed);
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, stops), 0, 0, w, h);
  paintStars(b, w, h);
  b.globalAlpha = moonAlpha;
  paintMoon(b, w, h);
  b.globalAlpha = 1;
};

// the moon is there by day too, only pale
export const daySky = stops => (b, w, h, moonAlpha) => {
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, stops), 0, 0, w, h);
  b.globalAlpha = moonAlpha * 0.75;
  fillCircleWith(b, '#eef4fa', MOON.x, MOON.y, MOON.r);
  for (const [x, y, r] of [[-20, -14, 13], [16, 8, 17], [-8, 28, 9], [26, -26, 8]]) fillCircleWith(b, 'rgba(120,160,200,0.35)', MOON.x + x, MOON.y + y, r);
  b.globalAlpha = 1;
};

// low houses and trees far behind, by day
export function paintTown(b, w) {
  seedRandom(19);
  for (let x = -20; x < w; x += seededRange(60, 110)) {
    const top = seededRange(400, 450);
    fillRectWith(b, '#c9b8a8', x, top, 90, H - top);
    fillRectWith(b, '#a9573f', x - 4, top - 12, 98, 14);
  }
  for (let x = 0; x < w; x += 26) fillCircleWith(b, seededRandom() < 0.5 ? '#5c8a3c' : '#49752f', x, seededRange(490, 510), seededRange(24, 40));
}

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
