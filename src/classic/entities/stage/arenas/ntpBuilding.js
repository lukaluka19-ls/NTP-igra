// In front of the Science and Technology Park by day: the curved glass wing, the dark block with the entrance,
// the tower, and the car park with its bikes.

import { TAU } from '../../../../shared/constants/screen.js';
import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRandom } from '../../../../shared/utils/math.js';
import { linearGradient, fillRectWith, fillCircleWith, strokeCircle, fillPolygon } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { floorOf, daySky, paintTown } from './common.js';

const GLASS = [[0, '#2f5f96'], [0.5, '#7fa9d0'], [1, '#2c4a68']];
const PANEL = '#4d4e50', SEAM = 'rgba(255,255,255,0.07)';
const LOBBY = 462;                                // where the glass ground floor starts

// ---------- the building ----------
const glass = (b, top, bottom) => linearGradient(b, 0, top, 0, bottom, GLASS);

// the curved wing: storeys fan out towards the near corner on the right
function paintCurvedWing(b, x0, x1) {
  const roof = x => 262 - 48 * Math.sin((x - x0) / (x1 - x0) * TAU / 4);
  const line = (x, part) => roof(x) + (LOBBY - roof(x)) * part;
  const edge = [];
  for (let x = x0; x <= x1; x += 10) edge.push([x, roof(x)]);
  fillPolygon(b, glass(b, 214, FLOOR_Y), [...edge, [x1, FLOOR_Y], [x0, FLOOR_Y]]);
  const FLOORS = 6, step = 17;
  for (let floor = 0; floor < FLOORS; floor++) {
    for (let x = x0; x < x1 - 1; x += step) {
      const right = Math.min(x1, x + step), [top, bottom] = [floor / FLOORS, (floor + 1) / FLOORS];
      const pane = seededRandom();
      const color = pane < 0.3 ? '#e6ebf0' : pane < 0.55 ? 'rgba(20,40,70,0.45)' : 'rgba(170,210,245,0.25)';
      const width = pane < 0.3 ? 7 : right - x - 2;
      fillPolygon(b, color, [[x, line(x, top)], [x + width, line(x + width, top)], [x + width, line(x + width, bottom)], [x, line(x, bottom)]]);
    }
    for (let x = x0; x < x1; x += 10) fillRectWith(b, '#3a4048', x, line(x, floor / FLOORS), 10, floor ? 3 : 7);
  }
  fillRectWith(b, PANEL, x0, LOBBY - 6, x1 - x0, 16);
  for (let x = x0; x < x1; x += 34) fillRectWith(b, '#39414a', x, LOBBY + 10, 3, FLOOR_Y - LOBBY);
}

function paintMetalPanels(b, x, y, w, h, light) {
  fillRectWith(b, linearGradient(b, x, 0, x + w, 0, [[0, light], [0.6, PANEL], [1, '#3c3d40']]), x, y, w, h);
  for (let row = y; row < y + h; row += 12) fillRectWith(b, SEAM, x, row, w, 1);
  for (let column = x; column < x + w; column += 42) fillRectWith(b, SEAM, column, y, 1, h);
}

// one long strip of windows, a few of them open
function paintWindowStrip(b, x, y, w) {
  fillRectWith(b, linearGradient(b, 0, y, 0, y + 22, [[0, '#3f78b5'], [1, '#a4c8e8']]), x, y, w, 22);
  for (let pane = x; pane < x + w; pane += 27) {
    if (seededRandom() < 0.22) fillRectWith(b, '#23344a', pane, y, 27, 22);
    fillRectWith(b, '#26292d', pane, y, 3, 22);
  }
  fillRectWith(b, '#2b2d30', x, y + 22, w, 3);
}

function paintLetteredGlass(b, x, y, lines) {
  b.fillStyle = '#fff';
  b.textAlign = 'left';
  b.textBaseline = 'middle';
  b.font = 'bold 10px Arial, sans-serif';
  lines.forEach((text, i) => b.fillText(text, x, y + i * 11));
}

function paintEntrance(b, x, w) {
  fillRectWith(b, '#1b1d20', x, LOBBY - 22, w, FLOOR_Y - LOBBY + 22);
  fillRectWith(b, linearGradient(b, 0, LOBBY - 10, 0, FLOOR_Y, [[0, '#5b6c7a'], [0.5, '#39434d'], [1, '#c5a878']]), x + 14, LOBBY - 10, w - 28, FLOOR_Y - LOBBY + 10);
  for (let lamp = x + 20; lamp < x + w - 10; lamp += 22) fillCircleWith(b, '#fff3cf', lamp, LOBBY - 16, 2);
  for (let door = x + 14; door <= x + w - 14; door += (w - 28) / 6) fillRectWith(b, '#15171a', door - 1, LOBBY + 34, 3, FLOOR_Y - LOBBY - 34);
  fillRectWith(b, '#20262c', x + 14, LOBBY + 2, w - 28, 34);
  paintLetteredGlass(b, x + 20, LOBBY + 9, ['SCIENCE', 'TECHNOLOGY', 'PARK']);
  paintLetteredGlass(b, x + w - 98, LOBBY + 9, ['НАУЧНО', 'ТЕХНОЛОШКИ', 'ПАРК']);
}

function paintMainBlock(b, x0, x1) {
  const facade = x0 + 120;
  paintMetalPanels(b, x0, 214, x1 - x0, FLOOR_Y - 214, '#8f9092');
  for (let y = 226; y < LOBBY - 40; y += 45) paintWindowStrip(b, facade, y, x1 - facade - 14);
  const lobby = facade + 200;
  fillRectWith(b, glass(b, LOBBY - 22, FLOOR_Y), lobby, LOBBY - 22, x1 - lobby, FLOOR_Y - LOBBY + 22);
  fillRectWith(b, 'rgba(90,120,70,0.45)', lobby, LOBBY + 42, x1 - lobby, FLOOR_Y - LOBBY - 42);
  for (let x = lobby; x < x1; x += 30) fillRectWith(b, '#2c333a', x, LOBBY - 22, 3, FLOOR_Y - LOBBY + 22);
  fillRectWith(b, '#2c333a', lobby, LOBBY + 40, x1 - lobby, 3);
  paintEntrance(b, facade - 26, 226);
}

function paintTower(b, x0, x1) {
  fillRectWith(b, glass(b, 236, FLOOR_Y), x0, 236, 50, FLOOR_Y - 236);
  for (let y = 236; y < FLOOR_Y; y += 22) fillRectWith(b, '#33414f', x0, y, 50, 2);
  paintMetalPanels(b, x0 + 50, 218, 150, FLOOR_Y - 218, '#6b6c6e');
  fillRectWith(b, glass(b, 240, 470), x0 + 200, 240, 26, 270);
  for (let y = 240; y < 510; y += 16) fillRectWith(b, '#e6ebf0', x0 + 200, y, 26, 2);
  fillPolygon(b, linearGradient(b, x0 + 226, 0, x1, 0, [[0, '#58595b'], [1, '#77787a']]), [[x0 + 226, 236], [x1 - 70, 228], [x1, 500], [x0 + 226, 510]]);
  fillRectWith(b, '#eceff1', x0 + 50, 508, x1 - x0 + 60, FLOOR_Y - 508);
  fillRectWith(b, '#39434d', x0 + 60, 514, 200, 14);
}

// ---------- the car park ----------
function paintCar(b, x, color, spare) {
  const y = FLOOR_Y - 6;
  b.fillStyle = 'rgba(0,0,0,0.35)';
  b.beginPath();
  b.ellipse(x, y + 2, 74, 8, 0, 0, TAU);
  b.fill();
  for (const wheel of [-52, 32]) fillRectWith(b, '#17181a', x + wheel, y - 22, 20, 24);
  fillPolygon(b, color, [[x - 50, y - 84], [x + 50, y - 84], [x + 62, y - 50], [x + 64, y - 14], [x - 64, y - 14], [x - 62, y - 50]]);
  fillPolygon(b, '#22303d', [[x - 42, y - 79], [x + 42, y - 79], [x + 51, y - 53], [x - 51, y - 53]]);
  fillPolygon(b, 'rgba(255,255,255,0.2)', [[x - 38, y - 79], [x - 12, y - 79], [x - 24, y - 53], [x - 47, y - 53]]);
  fillRectWith(b, 'rgba(255,255,255,0.35)', x - 61, y - 49, 122, 2);
  for (const lamp of [-63, 49]) fillRectWith(b, '#d3281f', x + lamp, y - 46, 14, 17);
  fillRectWith(b, 'rgba(0,0,0,0.35)', x - 64, y - 22, 128, 8);
  if (!spare) { fillRectWith(b, '#eef1f4', x - 20, y - 38, 40, 10); return; }
  fillCircleWith(b, '#d9dbd6', x, y - 40, 24);
  strokeCircle(b, 'rgba(0,0,0,0.3)', 2, x, y - 40, 24);
}

function paintBike(b, x, color) {
  const y = FLOOR_Y - 20;
  strokeCircle(b, '#1d1f22', 3, x - 21, y, 16);
  strokeCircle(b, '#1d1f22', 3, x + 21, y, 16);
  b.strokeStyle = color;
  b.lineWidth = 3;
  b.beginPath();
  for (const [i, [px, py]] of [[-21, 0], [-10, -22], [14, -22], [0, 0], [-21, 0]].entries()) b[i ? 'lineTo' : 'moveTo'](x + px, y + py);
  b.lineTo(x, y);
  b.lineTo(x - 12, y - 29);
  b.moveTo(x + 21, y);
  b.lineTo(x + 13, y - 32);
  b.lineTo(x + 21, y - 35);
  b.stroke();
  fillRectWith(b, '#1d1f22', x - 19, y - 32, 14, 4);
}

function paintParkingSign(b, x) {
  fillRectWith(b, '#9ba1a6', x - 2, 440, 5, FLOOR_Y - 440);
  fillRectWith(b, '#fff', x - 19, 424, 38, 52);
  fillRectWith(b, '#1b62b5', x - 17, 426, 34, 48);
  b.fillStyle = '#fff';
  b.font = 'bold 34px Arial, sans-serif';
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillText('P', x, 451);
}

function paintLampPost(b, x) {
  fillPolygon(b, '#a9adb0', [[x - 3, 262], [x + 3, 262], [x + 6, FLOOR_Y], [x - 6, FLOOR_Y]]);
  b.strokeStyle = '#a9adb0';
  b.lineWidth = 5;
  b.beginPath();
  b.moveTo(x, 264);
  b.lineTo(x + 46, 240);
  b.stroke();
  b.fillStyle = '#d8d3bd';
  b.beginPath();
  b.ellipse(x + 62, 234, 26, 8, -0.35, 0, TAU);
  b.fill();
}

function paintFront(b, w) {
  seedRandom(29);
  const entrance = w / 2;
  paintTower(b, entrance + 330, w - 60);
  paintCurvedWing(b, 20, entrance - 200);
  paintMainBlock(b, entrance - 200, entrance + 330);
  fillRectWith(b, '#6f9a45', entrance + 215, FLOOR_Y - 14, w, 14);
  fillRectWith(b, '#c9c5bd', 0, FLOOR_Y - 6, w, 8);
  [['#33405a', false], ['#55565a', false], ['#c9c7bd', true]].forEach(([color, spare], i) => paintCar(b, 170 + i * 165, color, spare));
  paintParkingSign(b, entrance - 170);
  const colors = ['#c0392b', '#2e6da4', '#222', '#3d8b57', '#8a8f94'];
  for (let i = 0; i < 9; i++) paintBike(b, entrance + 250 + i * 37, colors[i % colors.length]);
  paintLampPost(b, entrance + 610);
  paintCar(b, w - 130, '#7d2622', false);
}

registerArena('ntpBuilding', {
  name: 'THE NTP BUILDING',
  sky: daySky([[0, '#2f7fd0'], [0.45, '#8cc3ee'], [0.8, '#e4f1fa']]),
  far: paintTown,
  near: paintFront,
  floor: floorOf([[0, '#b9b0a4'], [0.5, '#a0978b'], [1, '#6d665d']], 'rgba(60,50,40,0.18)'),
  fog: '190,185,175', floorLines: 'rgba(240,195,60,0.55)', embers: 0,
});
