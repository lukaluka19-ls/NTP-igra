// The server room, under a skylight.

import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRandom } from '../../../../shared/utils/math.js';
import { linearGradient, fillRectWith, fillCircleWith } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { nightSky, floorOf } from './common.js';

const TOP = 240, RACK_W = 120;

// the ceiling: girders with the sky between them
function paintGirders(b, w) {
  for (let x = 0; x < w; x += 300) {
    b.strokeStyle = '#0c1a1c';
    b.lineWidth = 12;
    b.beginPath();
    b.moveTo(x, TOP);
    b.lineTo(x + 60, 0);
    b.stroke();
  }
  fillRectWith(b, '#0c1a1c', 0, TOP - 22, w, 22);
  fillRectWith(b, '#1fd6c4', 0, TOP - 4, w, 3);
}

function paintRack(b, x) {
  fillRectWith(b, linearGradient(b, x, 0, x + RACK_W, 0, [[0, '#0b1214'], [0.5, '#1d2b2f'], [1, '#080d0e']]), x, TOP, RACK_W, FLOOR_Y - TOP);
  for (let y = TOP + 14; y < FLOOR_Y - 20; y += 22) {
    fillRectWith(b, '#05090a', x + 10, y, RACK_W - 20, 16);
    for (let led = 0; led < 6; led++) {
      if (seededRandom() < 0.55) fillCircleWith(b, ['#3dff8a', '#3dff8a', '#ffb300', '#ff3b30'][seededRandom() * 4 | 0], x + 20 + led * 9, y + 8, 2.5);
    }
  }
}

function paintCable(b, x, color) {
  b.strokeStyle = color;
  b.lineWidth = 4;
  b.beginPath();
  b.moveTo(x, TOP);
  b.quadraticCurveTo(x + 90, TOP + 110, x + 190, TOP);
  b.stroke();
}

function paintRoom(b, w) {
  seedRandom(71);
  paintGirders(b, w);
  fillRectWith(b, '#071012', 0, TOP, w, FLOOR_Y - TOP);
  for (let x = 20; x < w; x += RACK_W + 26) paintRack(b, x);
  for (let x = 60; x < w; x += 380) {
    paintCable(b, x, '#1565c0');
    paintCable(b, x + 40, '#f9a825');
  }
}

registerArena('serverRoom', {
  name: 'THE SERVER ROOM',
  sky: nightSky([[0, '#020b10'], [0.4, '#0a2a33'], [1, '#04100f']], 13),
  far: () => {},
  near: paintRoom,
  floor: floorOf([[0, '#1f3a3c'], [0.5, '#132527'], [1, '#081011']], 'rgba(31,214,196,0.22)'),
  fog: '10,60,60', floorLines: 'rgba(31,214,196,0.3)', embers: 0,
});
