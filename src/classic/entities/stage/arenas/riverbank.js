// A raft bar on the river at sunset.

import { H } from '../../../../shared/constants/screen.js';
import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, radialGradient, fillRectWith, fillCircleWith, fillPolygon } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { nightSky, paintSkyline, floorOf } from './common.js';

const WATER = 420;

function paintFarBank(b, w) {
  seedRandom(83);
  paintSkyline(b, w, { base: WATER, min: 14, max: 70, color: '#4a2a4a', light: 'rgba(255,220,140,0.8)', lit: 0.2 });
  fillRectWith(b, linearGradient(b, 0, WATER, 0, H, [[0, '#d9704a'], [0.25, '#6a3a5c'], [1, '#14142e']]), 0, WATER, w, H - WATER);
  for (let i = 0; i < 260; i++) fillRectWith(b, 'rgba(255,200,140,0.28)', seededRange(0, w), seededRange(WATER + 4, FLOOR_Y), seededRange(14, 60), 2);
}

function paintPost(b, x) {
  fillRectWith(b, '#3a2112', x - 8, 262, 16, FLOOR_Y - 262);
  fillRectWith(b, 'rgba(255,190,120,0.3)', x - 8, 262, 3, FLOOR_Y - 262);
}

function paintLights(b, from, to) {
  b.strokeStyle = '#2a160c';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(from, 268);
  b.quadraticCurveTo((from + to) / 2, 330, to, 268);
  b.stroke();
  for (let i = 1; i < 8; i++) {
    const t = i / 8, x = from + (to - from) * t, y = 268 + 124 * t * (1 - t) + 8;
    fillRectWith(b, radialGradient(b, x, y, 2, x, y, 22, [[0, 'rgba(255,200,90,0.6)'], [1, 'rgba(255,200,90,0)']]), x - 22, y - 22, 44, 44);
    fillCircleWith(b, '#ffe9a8', x, y, 5);
  }
}

function paintUmbrella(b, x, color) {
  fillRectWith(b, '#2a160c', x - 3, 420, 6, FLOOR_Y - 420);
  fillPolygon(b, color, [[x - 78, 430], [x, 386], [x + 78, 430]]);
  fillRectWith(b, '#6b4222', x - 40, 500, 80, 9);
  fillRectWith(b, '#3a2112', x - 4, 509, 8, FLOOR_Y - 509);
  for (const bottle of [-24, 16]) fillRectWith(b, '#2e7d32', x + bottle, 478, 9, 22);
}

function paintRaft(b, w) {
  seedRandom(89);
  const posts = [];
  for (let x = 60; x < w + 200; x += 400) posts.push(x);
  posts.slice(1).forEach((x, i) => paintLights(b, posts[i], x));
  posts.forEach(x => paintPost(b, x));
  posts.slice(1).forEach((x, i) => paintUmbrella(b, (posts[i] + x) / 2, i % 2 ? '#c62828' : '#1565c0'));
  fillRectWith(b, '#6b4222', 0, FLOOR_Y - 40, w, 9);
  for (let x = 0; x < w; x += 58) fillRectWith(b, '#4a2c17', x, FLOOR_Y - 34, 7, 34);
}

registerArena('riverbank', {
  name: 'THE SPLAV',
  sky: nightSky([[0, '#1b1440'], [0.3, '#5a2b63'], [0.5, '#d9604a'], [0.6, '#ffb060'], [1, '#2a1830']], 17),
  far: paintFarBank,
  near: paintRaft,
  floor: floorOf([[0, '#8a5a30'], [0.5, '#5c3a1e'], [1, '#241509']], 'rgba(0,0,0,0.4)'),
  fog: '90,45,40', floorLines: 'rgba(0,0,0,0.4)', embers: 0.12,
});
