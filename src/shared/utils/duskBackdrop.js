// The sky behind the menus of both games: dusk on a worn tape, with a striped sun going down behind a town.
// Painted once and copied.

import { TAU, W, H } from '../constants/screen.js';
import { INK } from '../constants/palette.js';
import { seedRandom, seededRange } from './math.js';
import { makeLayer } from './cache.js';
import { linearGradient, radialGradient, fillRectWith } from './canvas.js';

const SKY_STOPS = [[0, '#1a0530'], [0.35, '#4a1463'], [0.62, '#a3257f'], [0.82, '#ee5d6f'], [1, '#ff9d45']];
const HORIZON = 0.86;    // of the height, where the sky meets the town

function paintSun(b, x, y, radius) {
  b.save();
  b.beginPath();
  b.arc(x, y, radius, 0, TAU);
  b.clip();
  fillRectWith(b, linearGradient(b, 0, y - radius, 0, y + radius, [[0, '#ffe14d'], [0.55, '#ff8a3d'], [1, '#ff4fd8']]),
    x - radius, y - radius, radius * 2, radius * 2);
  // the sky shows through in stripes that widen towards the foot, as on an old tape sleeve
  for (let i = 1; i < 9; i++) b.clearRect(x - radius, y + i * radius / 9, radius * 2, 2 + i * 1.6);
  b.restore();
}

function paintTown(b, w, h, top) {
  seedRandom(51);
  for (let x = -20; x < w;) {
    const width = seededRange(46, 120), rise = seededRange(14, 92);
    fillRectWith(b, INK, x, top - rise, width + 1, h - top + rise);
    for (let row = top - rise + 12; row < h - 16; row += 18) {
      for (let col = x + 10; col < x + width - 12; col += 16) {
        if (seededRange(0, 1) < 0.1) fillRectWith(b, 'rgba(255,225,77,0.55)', col, row, 6, 8);
      }
    }
    x += width;
  }
}

function paintScanlines(b, w, h) {
  for (let y = 0; y < h; y += 4) fillRectWith(b, 'rgba(10,0,20,0.16)', 0, y, w, 2);
  fillRectWith(b, radialGradient(b, w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.65, [[0, 'rgba(10,0,20,0)'], [1, 'rgba(10,0,20,0.55)']]), 0, 0, w, h);
}

// sun: where it stands and how big, or null for none. shade: how far the whole is dimmed behind what is read
export function paintDusk(b, w, h, { sun = null, shade = 0 } = {}) {
  const horizon = h * HORIZON;
  const sky = linearGradient(b, 0, 0, 0, horizon, SKY_STOPS);
  fillRectWith(b, sky, 0, 0, w, h);
  if (sun) {
    // drawn apart, so that the stripes cut the sun and not the sky behind it
    const disc = makeLayer(w, h, context => paintSun(context, sun.x, sun.y, sun.radius));
    b.drawImage(disc, 0, 0, w, h);
  }
  paintTown(b, w, h, horizon);
  if (shade) fillRectWith(b, `rgba(26,5,48,${shade})`, 0, 0, w, h);
  paintScanlines(b, w, h);
}

export let duskBackdrop;

export function repaintDuskBackdrop() {
  duskBackdrop = makeLayer(W, H, (b, w, h) => paintDusk(b, w, h, { shade: 0.22 }));
}
