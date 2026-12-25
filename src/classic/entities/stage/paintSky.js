// Sky, moon and mountains.

import { MOON } from '../../constants/stage.js';
import { TAU } from '../../../shared/constants/screen.js';
import { seedRandom, seededRange } from '../../../shared/utils/math.js';
import { linearGradient, radialGradient, fillRectWith, fillCircleWith } from '../../../shared/utils/canvas.js';

// ---------- sky ----------
export function paintStars(b, w, h) {
  for (let i = 0; i < 160; i++) {
    const color = `rgba(255,235,215,${seededRange(0.15, 0.8)})`, size = seededRange(0.8, 2);
    fillRectWith(b, color, seededRange(0, w), seededRange(0, h * 0.38), size, size);
  }
}

export function paintMoon(b, w, h) {
  const { x, y, r } = MOON;
  fillRectWith(b, radialGradient(b, x, y, 40, x, y, 300, [[0, 'rgba(255,140,70,0.35)'], [1, 'rgba(255,80,30,0)']]), 0, 0, w, h);
  fillCircleWith(b, radialGradient(b, x - 18, y - 18, 5, x, y, 66, [[0, '#fff6e0'], [0.7, '#f2c08a'], [1, '#d9824a']]), x, y, r);
  for (let i = 0; i < 9; i++) fillCircleWith(b, 'rgba(150,70,30,0.18)', x + seededRange(-40, 40), y + seededRange(-40, 40), seededRange(4, 12));
}

function paintCloud(b, w) {
  const x = seededRange(-100, w + 100), y = seededRange(110, 300), rx = seededRange(160, 340), ry = seededRange(9, 20);
  for (const [color, offset] of [['rgba(255,90,40,0.12)', 5], ['rgba(18,6,10,0.75)', 0]]) {
    b.fillStyle = color;
    b.beginPath();
    b.ellipse(x, y + offset, rx, ry, 0, 0, TAU);
    b.fill();
  }
}

function paintNightSky(b, w, h, moonAlpha) {
  seedRandom(11);
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, '#07030a'], [0.3, '#1d0a17'], [0.55, '#4a1410'], [0.72, '#7a2a10'], [1, '#1a0a06']]), 0, 0, w, h);
  paintStars(b, w, h);
  b.globalAlpha = moonAlpha;        // still painted when invisible, so the clouds stay where they were
  paintMoon(b, w, h);
  b.globalAlpha = 1;
  for (let i = 0; i < 10; i++) paintCloud(b, w);
}

export const paintSky = (b, w, h) => paintNightSky(b, w, h, 1);
export const paintMoonlessSky = (b, w, h) => paintNightSky(b, w, h, 0);

// ---------- mountains ----------
function paintRange(b, w, h, base, height, color, step) {
  b.beginPath();
  b.moveTo(0, h);
  for (let x = 0, up = true; x <= w + step; x += step * seededRange(0.6, 1.4), up = !up) {
    b.lineTo(x, base - (up ? seededRange(height * 0.5, height) : seededRange(0, height * 0.3)));
  }
  b.lineTo(w, h);
  b.closePath();
  b.fillStyle = color;
  b.fill();
}

function paintPagodaFloor(b, x, y, i) {
  const roof = 130 - i * 22;
  b.beginPath();
  b.moveTo(x - roof / 2 - 14, y + 4);
  b.quadraticCurveTo(x - roof / 2, y - 2, x - roof / 2 + 6, y - 14);
  b.lineTo(x + roof / 2 - 6, y - 14);
  b.quadraticCurveTo(x + roof / 2, y - 2, x + roof / 2 + 14, y + 4);
  b.closePath();
  b.fill();
  b.fillRect(x - roof / 2 + 16, y - 40, roof - 32, 28);
  b.fillStyle = 'rgba(255,150,60,0.5)';
  for (let k = 0; k < 3; k++) b.fillRect(x - 18 + k * 14, y - 32, 5, 9);
  b.fillStyle = '#12080f';
}

function paintPagoda(b, x) {
  let y = 336;
  b.fillStyle = '#12080f';
  b.fillRect(x - 40, y, 80, 80);
  for (let i = 0; i < 5; i++, y -= 38) paintPagodaFloor(b, x, y, i);
  b.fillRect(x - 2, y - 30, 4, 34);
}

export function paintMountains(b, w, h) {
  seedRandom(23);
  paintRange(b, w, h, 380, 170, '#2a1222', 70);
  paintRange(b, w, h, 420, 120, '#1a0c16', 55);
  paintPagoda(b, w * 0.42);
  paintRange(b, w, h, 470, 70, '#100710', 45);
  fillRectWith(b, linearGradient(b, 0, 340, 0, 480, [[0, 'rgba(140,40,25,0)'], [1, 'rgba(140,40,25,0.4)']]), 0, 340, w, 140);
}
