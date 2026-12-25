// Floor, fog, vignette, emblem and flame sprites.

import { H } from '../../../shared/constants/screen.js';
import { FLOOR_Y } from '../../constants/stage.js';
import { linearGradient, radialGradient, fillRectWith, strokeCircle } from '../../../shared/utils/canvas.js';
import { paintLetters } from './paintWall.js';

// ---------- floor, fog, emblem ----------
function paintFloorLine(b, style, y, width) {
  b.strokeStyle = style;
  b.beginPath();
  b.moveTo(0, y);
  b.lineTo(width, y);
  b.stroke();
}

export function paintFloorBase(b, w, h) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, H - FLOOR_Y, [[0, '#3e2b22'], [0.4, '#2c1d16'], [1, '#120b08']]), 0, 0, w, h);
  b.lineWidth = 2;
  for (let y = 0, step = 7; y < H - FLOOR_Y;) {
    y += step;
    step *= 1.3;
    paintFloorLine(b, 'rgba(0,0,0,0.5)', y, w);
    paintFloorLine(b, 'rgba(255,170,120,0.05)', y + 2, w);
  }
}

export function paintFloorShadow(b, w, h) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0)']]), 0, 0, w, h);
}

export function paintFog(b, w, h, rgb) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, `rgba(${rgb},0)`], [1, `rgba(${rgb},1)`]]), 0, 0, w, h);
}

export function paintVignette(b, w, h) {
  fillRectWith(b, radialGradient(b, w / 2, h / 2, 300, w / 2, h / 2, 820, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.55)']]), 0, 0, w, h);
}

export function paintFloorEmblem(b, w, h) {
  b.translate(w / 2, h / 2);
  b.scale(1, 0.17);
  strokeCircle(b, 'rgba(150,25,15,0.45)', 20, 0, 0, 340);
  strokeCircle(b, 'rgba(150,25,15,0.45)', 6, 0, 0, 300);
  paintLetters(b, 'rgba(150,25,15,0.35)', 170, 0, 0);
}

export function paintFlame(b) {
  fillRectWith(b, radialGradient(b, 32, 32, 0, 32, 32, 32, [[0, 'rgba(255,240,180,1)'], [0.25, 'rgba(255,170,50,0.9)'], [0.6, 'rgba(220,50,10,0.45)'], [1, 'rgba(120,0,0,0)']]), 0, 0, 64, 64);
}
