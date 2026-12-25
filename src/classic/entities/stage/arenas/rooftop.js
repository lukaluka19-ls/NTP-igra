// A rooftop over the neon city.

import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, radialGradient, fillRectWith, fillPolygon } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { nightSky, paintSkyline, floorOf } from './common.js';

function paintCity(b, w) {
  seedRandom(61);
  paintSkyline(b, w, { base: 430, min: 90, max: 220, color: '#2a1650', light: 'rgba(120,230,255,0.45)' });
  paintSkyline(b, w, { base: 500, min: 60, max: 160, color: '#140b2b', light: 'rgba(255,90,200,0.6)' });
}

function paintSign(b, x, y, text, color) {
  fillRectWith(b, radialGradient(b, x, y, 10, x, y, 130, [[0, color + '55'], [1, color + '00']]), x - 130, y - 90, 260, 180);
  fillRectWith(b, '#0c0816', x - 90, y - 34, 180, 68);
  b.strokeStyle = color;
  b.lineWidth = 3;
  b.strokeRect(x - 84, y - 28, 168, 56);
  b.fillStyle = color;
  b.font = '38px Impact, sans-serif';
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillText(text, x, y + 2);
  for (const leg of [-60, 54]) fillRectWith(b, '#0c0816', x + leg, y + 34, 6, FLOOR_Y - y - 34);
}

function paintWaterTank(b, x) {
  for (const leg of [-44, 0, 38]) fillRectWith(b, '#191021', x + leg, 430, 7, FLOOR_Y - 430);
  fillRectWith(b, linearGradient(b, x - 60, 0, x + 60, 0, [[0, '#24162e'], [0.4, '#5a3f66'], [1, '#160d1d']]), x - 56, 326, 112, 108);
  fillPolygon(b, '#1d1226', [[x - 66, 330], [x, 292], [x + 66, 330]]);
}

function paintRailing(b, w) {
  fillRectWith(b, '#3b3152', 0, FLOOR_Y - 24, w, 24);
  fillRectWith(b, 'rgba(200,160,255,0.35)', 0, FLOOR_Y - 24, w, 3);
  for (let x = 0; x < w; x += 46) fillRectWith(b, '#20192f', x, FLOOR_Y - 74, 5, 52);
  fillRectWith(b, '#574778', 0, FLOOR_Y - 80, w, 7);
}

function paintRoof(b, w) {
  seedRandom(67);
  paintSign(b, w * 0.5, 372, 'ARENA', '#ff3fa4');
  paintSign(b, w * 0.14, 430, 'ĆEVAPI', '#3fe0ff');
  paintSign(b, w * 0.86, 418, 'CORBA 24H', '#7dff6a');
  paintWaterTank(b, w * 0.31);
  paintWaterTank(b, w * 0.71);
  for (let x = 60; x < w; x += 260) fillRectWith(b, '#2a2140', x, seededRange(500, 520), 70, 60);
  paintRailing(b, w);
}

registerArena('rooftop', {
  name: 'THE ROOFTOP',
  sky: nightSky([[0, '#05031a'], [0.45, '#2b0f57'], [0.75, '#7a1f6a'], [1, '#1a0a26']], 7),
  far: paintCity,
  near: paintRoof,
  floor: floorOf([[0, '#3a3350'], [0.5, '#241f36'], [1, '#0f0c19']], 'rgba(0,0,0,0.45)'),
  fog: '60,20,80', floorLines: 'rgba(160,110,255,0.25)', embers: 0,
});
