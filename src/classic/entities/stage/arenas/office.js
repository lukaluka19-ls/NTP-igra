// The NTP office after hours: city in the windows, desks, screens, a whiteboard and the plants.

import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, radialGradient, fillRectWith, fillCircleWith, strokeCircle } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { nightSky, paintSkyline, floorOf } from './common.js';
import { paintLetters } from '../paintWall.js';

const SILL = 340, SPACING = 330;

function paintCity(b, w) {
  seedRandom(5);
  paintSkyline(b, w, { base: 360, min: 40, max: 130, color: '#141c33', light: 'rgba(255,214,130,0.55)' });
}

// dark frames across the top, so the sky reads as one big window
function paintWindows(b, w) {
  fillRectWith(b, '#2b2f36', 0, 0, w, 34);
  for (let x = 40; x < w; x += 260) {
    fillRectWith(b, '#2b2f36', x, 0, 10, SILL);
    fillRectWith(b, 'rgba(255,255,255,0.08)', x, 0, 2, SILL);
    const lamp = x + 130;
    fillRectWith(b, '#e8f4ff', lamp - 70, 30, 140, 8);
    fillRectWith(b, radialGradient(b, lamp, 40, 5, lamp, 40, 120, [[0, 'rgba(200,230,255,0.28)'], [1, 'rgba(200,230,255,0)']]), lamp - 120, 34, 240, 120);
  }
}

function paintWallPanel(b, w) {
  fillRectWith(b, linearGradient(b, 0, SILL, 0, FLOOR_Y, [[0, '#8d9299'], [1, '#4c5058']]), 0, SILL, w, FLOOR_Y - SILL);
  fillRectWith(b, '#d7dbe0', 0, SILL - 6, w, 10);
  fillRectWith(b, 'rgba(0,0,0,0.3)', 0, FLOOR_Y - 12, w, 12);
}

function paintMonitor(b, x, y) {
  fillRectWith(b, '#15181d', x - 34, y - 46, 68, 46);
  fillRectWith(b, '#0e2233', x - 30, y - 42, 60, 38);
  for (let line = 0; line < 6; line++) fillRectWith(b, ['#6fd3ff', '#7dff9a', '#ffd21f'][line % 3], x - 25 + (line % 2) * 8, y - 38 + line * 6, seededRange(16, 40), 2);
  fillRectWith(b, '#15181d', x - 4, y, 8, 10);
  fillRectWith(b, '#15181d', x - 16, y + 9, 32, 4);
}

function paintChairBack(b, x) {
  fillRectWith(b, '#1c1e24', x - 24, 440, 48, 62);
  fillRectWith(b, '#2c2f37', x - 18, 446, 36, 50);
  fillRectWith(b, '#111', x - 4, 502, 8, 44);
  fillRectWith(b, '#111', x - 28, 546, 56, 7);
}

function paintDesk(b, x) {
  paintMonitor(b, x - 46, 462);
  paintMonitor(b, x + 34, 462);
  fillRectWith(b, '#b98a57', x - 110, 475, 220, 12);
  fillRectWith(b, 'rgba(255,255,255,0.3)', x - 110, 475, 220, 3);
  for (const leg of [-100, 92]) fillRectWith(b, '#3a3d44', x + leg, 487, 8, FLOOR_Y - 497);
  fillCircleWith(b, '#c0392b', x + 90, 468, 8);
  paintChairBack(b, x + 6);
}

function paintPlant(b, x) {
  for (let i = 0; i < 16; i++) fillCircleWith(b, i % 3 ? '#2f7d3b' : '#3f9a4a', x + seededRange(-30, 30), seededRange(420, 505), seededRange(9, 19));
  fillRectWith(b, '#a4533a', x - 22, 505, 44, FLOOR_Y - 517);
  fillRectWith(b, '#c0694c', x - 26, 505, 52, 8);
}

function paintWhiteboard(b, x) {
  fillRectWith(b, '#9aa0a8', x - 116, 356, 232, 116);
  fillRectWith(b, '#f4f6f8', x - 110, 362, 220, 104);
  strokeCircle(b, '#d32f2f', 3, x - 60, 414, 26);
  paintLetters(b, '#1565c0', 34, x + 40, 392);
  b.fillStyle = '#222';
  b.font = '20px Impact, sans-serif';
  b.fillText('SHIP IT FRIDAY', x + 36, 436);
}

function paintOffice(b, w) {
  seedRandom(41);
  paintWindows(b, w);
  paintWallPanel(b, w);
  const middle = w / 2;
  for (let x = middle - SPACING * 2; x < w + 100; x += SPACING) if (x !== middle) paintDesk(b, x);
  paintWhiteboard(b, middle);
  for (let x = middle - SPACING * 2.5; x < w; x += SPACING) paintPlant(b, x);
}

registerArena('office', {
  name: 'THE OFFICE',
  sky: nightSky([[0, '#0a1024'], [0.5, '#27365e'], [1, '#10131c']], 3),
  far: paintCity,
  near: paintOffice,
  floor: floorOf([[0, '#5b6470'], [0.5, '#424a55'], [1, '#1d2128']], 'rgba(0,0,0,0.3)'),
  fog: '30,38,52', floorLines: 'rgba(0,0,0,0.3)', embers: 0,
});
