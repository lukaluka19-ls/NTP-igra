// In front of the Vega IT tower in the centre of Novi Sad: the white stone building on the left, the tower with
// plants on every floor, wooden slats behind the sign, the entrance, and old houses on the right.
// The tower goes above y = 220, which is allowed here only because it stays left of the moon at every camera position.

import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, fillRectWith, fillCircleWith, fillPolygon } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { floorOf, daySky, paintTown } from './common.js';

const DARK = '#3a3f49', DARKER = '#262a32', STONE = '#d3d6d6';
const TOWER = { left: 490, right: 810, floors: 10, storey: 34, bottom: 334 };
const CANOPY = 462, SLATS_RIGHT = 1010;

function paintLeaves(b, x0, x1, y, drop) {
  const greens = ['#3f5a2c', '#56743a', '#2f4522', '#6d8748'];
  for (let x = x0; x < x1; x += 5) fillCircleWith(b, greens[seededRandom() * 4 | 0], x, y + seededRange(-3, drop), seededRange(2.5, 5));
}

// ---------- the white stone building ----------
const stoneRoof = x => 30 + x * 0.42;
const stoneLine = (x, part) => stoneRoof(x) + (FLOOR_Y - stoneRoof(x)) * part;

function paintStoneWindow(b, x, w, top, bottom, frame) {
  const pane = (left, right, from, to, color) => fillPolygon(b, color, [[left, stoneLine(left, from)], [right, stoneLine(right, from)], [right, stoneLine(right, to)], [left, stoneLine(left, to)]]);
  pane(x - 3, x + w + 3, top - 0.012, bottom, '#8f9494');
  pane(x, x + w, top, bottom, '#2c3f4e');
  pane(x, x + w, top + (bottom - top) * 0.4, bottom, '#6f93a6');
  if (frame) pane(x, x + w, top + (bottom - top) * 0.32, top + (bottom - top) * 0.44, '#c3c8c8');
}

function paintStoneBuilding(b) {
  const right = 372;
  fillPolygon(b, linearGradient(b, 0, 0, right, 0, [[0, '#b9bebf'], [0.6, STONE], [1, '#e6e7e4']]), [[0, stoneRoof(0)], [right, stoneRoof(right)], [right, FLOOR_Y], [0, FLOOR_Y]]);
  b.strokeStyle = 'rgba(90,100,105,0.22)';
  b.lineWidth = 1;
  b.beginPath();
  for (let part = 0.03; part < 1; part += 0.035) { b.moveTo(0, stoneLine(0, part)); b.lineTo(right, stoneLine(right, part)); }
  b.stroke();
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5; i++) paintStoneWindow(b, 14 + i * 74 + (row % 2) * 10, 42 - i * 3, 0.09 + row * 0.155, 0.175 + row * 0.155, true);
  for (let i = 0; i < 5; i++) paintStoneWindow(b, 12 + i * 74, 46 - i * 4, 0.74, 0.96, false);
  fillPolygon(b, '#4a5258', [[0, stoneRoof(0) - 12], [right + 16, stoneRoof(right) - 12], [right + 16, stoneRoof(right)], [0, stoneRoof(0)]]);
}

function paintGlassCorner(b, x, w, top) {
  fillRectWith(b, linearGradient(b, x, 0, x + w, 0, [[0, '#2d5f74'], [1, '#79aabd']]), x, top, w, 500 - top);
  for (let y = top; y < 500; y += 17) fillRectWith(b, '#35515f', x - 3, y, w + 8, 3);
  for (let column = x; column <= x + w; column += 14) fillRectWith(b, 'rgba(30,50,60,0.6)', column, top, 2, 500 - top);
  fillRectWith(b, '#5b666c', x + 10, 500, 6, FLOOR_Y - 500);
}

function paintBackBlock(b, x, w) {
  fillRectWith(b, '#cfcac0', x, 318, w, FLOOR_Y - 318);
  fillRectWith(b, '#a3a7a8', x + w - 26, 308, 26, FLOOR_Y - 308);
  for (let y = 334; y < 490; y += 32) for (const column of [10, 38]) fillRectWith(b, '#5a6b78', x + column, y, 15, 17);
  fillRectWith(b, '#6a5a3e', x, 510, w, FLOOR_Y - 510);
  fillRectWith(b, '#ffd98c', x + 8, 520, w - 16, 14);
}

// ---------- the tower ----------
function paintOfficeFloor(b, y) {
  const { left, right, storey } = TOWER, w = right - left;
  fillRectWith(b, linearGradient(b, left, 0, right, 0, [[0, '#7ea7d6'], [0.5, '#a9c8ea'], [1, '#5479a8']]), left, y, w, storey);
  b.strokeStyle = 'rgba(255,255,255,0.75)';
  b.lineWidth = 2;
  b.beginPath();
  for (let x = left + 20; x < right - 20; x += seededRange(16, 34)) {
    const slant = x > left + w * 0.45 ? 9 : 1;
    b.moveTo(x, y + 20);
    b.lineTo(x + slant, y + 11);
  }
  b.stroke();
  for (let x = left; x < right; x += 23) fillRectWith(b, 'rgba(30,38,52,0.75)', x, y, 2, storey);
  fillRectWith(b, DARKER, left - 8, y + storey - 9, w + 14, 9);
  fillRectWith(b, 'rgba(255,255,255,0.14)', left - 8, y + storey - 9, w + 14, 2);
  paintLeaves(b, left - 6, left + w * seededRange(0.5, 0.75), y + storey - 9, 7);
}

function paintTower(b) {
  const { right, floors, storey, bottom } = TOWER, top = bottom - floors * storey;
  fillPolygon(b, linearGradient(b, right, 0, right + 90, 0, [[0, '#4b5160'], [1, '#5f6675']]), [[right, top], [right + 18, top], [right + 76, bottom], [right + 76, bottom + 20], [right, bottom + 20]]);
  for (let y = top + 10; y < bottom; y += storey) {
    const x = right + 6 + (y - top) * 0.045;
    fillPolygon(b, '#a9c8ea', [[x, y], [x + 7, y + 2], [x + 9, y + 21], [x + 2, y + 21]]);
  }
  for (let floor = 0; floor < floors; floor++) paintOfficeFloor(b, top + floor * storey);
}

// ---------- the podium: slats, sign and entrance ----------
function paintSlats(b, x0, x1, y0, y1) {
  fillRectWith(b, '#3b2f33', x0, y0, x1 - x0, y1 - y0);
  for (let x = x0; x < x1; x += 9) {
    fillRectWith(b, '#8a4f36', x, y0, 5, y1 - y0);
    fillRectWith(b, '#b5714f', x, y0, 2, y1 - y0);
  }
  for (let y = y0 + 40; y < y1; y += 42) fillRectWith(b, 'rgba(30,22,26,0.45)', x0, y, x1 - x0, 3);
}

function paintSign(b, x, y) {
  b.textBaseline = 'alphabetic';
  b.textAlign = 'left';
  for (const [color, shift] of [['rgba(20,14,16,0.7)', 4], ['#eef3fb', 0]]) {
    b.fillStyle = color;
    b.font = '92px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    b.fillText('vega', x + shift, y + shift);
    b.font = '46px "Courier New", monospace';
    b.lineWidth = 3;
    b.strokeStyle = color;
    const after = x + 208 + shift;
    b.strokeText('IT', after, y - 20 + shift);
    b.fillText('IT', after, y - 20 + shift);
  }
}

function paintPoster(b, x, y) {
  fillRectWith(b, '#f3f1ec', x, y, 40, 66);
  b.textAlign = 'left';
  b.textBaseline = 'middle';
  b.font = 'bold 13px Impact, sans-serif';
  ['ŽIVO', 'PRE', 'DUZET', 'NIKA'].forEach((text, i) => {
    b.fillStyle = i ? '#e2412b' : '#2b2f36';
    b.fillText(text, x + 5, y + 12 + i * 15);
  });
}

function paintEntrance(b) {
  const { left } = TOWER, right = 800;
  fillRectWith(b, DARK, left, CANOPY, right - left, FLOOR_Y - CANOPY);
  const pane = (x, y, w, h) => {
    fillRectWith(b, linearGradient(b, 0, y, 0, y + h, [[0, '#8fb0cf'], [0.5, '#8d6e63'], [1, '#e0c08c']]), x, y, w, h);
    for (let bar = x; bar <= x + w; bar += w / 4) fillRectWith(b, DARKER, bar - 1, y, 3, h);
  };
  pane(left + 22, CANOPY + 14, 116, 26);
  pane(left + 160, CANOPY + 14, 120, 26);
  pane(left + 22, CANOPY + 50, 116, 34);
  pane(left + 160, CANOPY + 46, 120, FLOOR_Y - CANOPY - 46);
}

// the slanted beam that carries the canopy down to the ground
function paintCanopy(b) {
  fillPolygon(b, DARK, [[TOWER.left - 26, CANOPY - 14], [812, CANOPY - 14], [930, FLOOR_Y], [900, FLOOR_Y], [798, CANOPY + 4], [TOWER.left - 26, CANOPY + 4]]);
  fillPolygon(b, 'rgba(255,255,255,0.14)', [[TOWER.left - 26, CANOPY - 14], [812, CANOPY - 14], [815, CANOPY - 11], [TOWER.left - 26, CANOPY - 11]]);
}

function paintPodium(b) {
  fillPolygon(b, linearGradient(b, SLATS_RIGHT, 0, SLATS_RIGHT + 90, 0, [[0, '#4b5160'], [1, '#626979']]), [[TOWER.right, 334], [SLATS_RIGHT + 50, 340], [SLATS_RIGHT + 90, FLOOR_Y], [TOWER.right, FLOOR_Y]]);
  for (const y of [360, 420, 480]) fillPolygon(b, '#a9c8ea', [[SLATS_RIGHT + 18, y], [SLATS_RIGHT + 46, y + 3], [SLATS_RIGHT + 54, y + 34], [SLATS_RIGHT + 22, y + 34]]);
  paintSlats(b, TOWER.left + 6, SLATS_RIGHT, 332, FLOOR_Y);
  paintEntrance(b);
  paintCanopy(b);
  paintPoster(b, 806, 484);
  paintSign(b, TOWER.left + 22, 424);
}

// ---------- the street ----------
function paintHouses(b, x) {
  fillPolygon(b, '#dcdad4', [[x, 430], [x + 70, 396], [x + 190, 396], [x + 190, FLOOR_Y], [x, FLOOR_Y]]);
  fillPolygon(b, '#8d5a48', [[x - 6, 432], [x + 70, 390], [x + 196, 390], [x + 196, 398], [x + 72, 398], [x - 6, 440]]);
  fillRectWith(b, '#d99a3a', x + 60, 458, 250, FLOOR_Y - 458);
  fillRectWith(b, '#a8552f', x + 52, 446, 266, 14);
  for (let i = 0; i < 6; i++) {
    fillRectWith(b, '#f4e6c4', x + 74 + i * 40, 474, 24, 38);
    fillRectWith(b, '#54707f', x + 77 + i * 40, 477, 18, 32);
  }
  fillRectWith(b, '#c9b8a8', x + 318, 424, 320, FLOOR_Y - 424);
  fillRectWith(b, '#9a4f3a', x + 310, 412, 330, 14);
  for (let i = 0; i < 7; i++) for (const y of [440, 488]) fillRectWith(b, '#5c7280', x + 336 + i * 42, y, 18, 28);
}

function paintAutumnTree(b, x, size) {
  fillRectWith(b, '#5a4636', x - 5, 470, 10, FLOOR_Y - 470);
  const leaves = ['#c9a238', '#a99a35', '#7d8a35', '#d9b65a'];
  for (let i = 0; i < 46; i++) fillCircleWith(b, leaves[i % 4], x + seededRange(-size, size), 448 + seededRange(-size * 0.75, size * 0.6), seededRange(9, 20));
}

function paintPlanter(b, x0, x1) {
  fillRectWith(b, linearGradient(b, 0, FLOOR_Y - 30, 0, FLOOR_Y, [[0, '#a3abb2'], [1, '#717980']]), x0, FLOOR_Y - 30, x1 - x0, 32);
  for (let pass = 0; pass < 3; pass++) paintLeaves(b, x0 + 3, x1 - 2, FLOOR_Y - 34 - pass * 9, 6);
}

function paintSteps(b, x0, x1) {
  ['#b6bcc2', '#a5acb3', '#959ca4'].forEach((color, i) => {
    fillRectWith(b, color, x0 - i * 12, FLOOR_Y - 14 + i * 5, x1 - x0 + i * 24, 6);
    fillRectWith(b, 'rgba(255,255,255,0.35)', x0 - i * 12, FLOOR_Y - 14 + i * 5, x1 - x0 + i * 24, 1);
  });
}

function paintRailing(b, x0, x1) {
  for (let y = FLOOR_Y - 44; y < FLOOR_Y; y += 12) fillRectWith(b, '#8a9197', x0, y, x1 - x0, 2);
  for (let x = x0; x <= x1; x += 36) fillRectWith(b, '#747b82', x, FLOOR_Y - 48, 4, 50);
}

function paintCone(b, x) {
  fillRectWith(b, '#c94a1c', x - 13, FLOOR_Y - 5, 26, 6);
  fillPolygon(b, '#f0602a', [[x - 9, FLOOR_Y - 5], [x - 2, FLOOR_Y - 44], [x + 2, FLOOR_Y - 44], [x + 9, FLOOR_Y - 5]]);
  fillPolygon(b, '#fff', [[x - 6, FLOOR_Y - 20], [x - 4, FLOOR_Y - 31], [x + 4, FLOOR_Y - 31], [x + 6, FLOOR_Y - 20]]);
}

function paintStreet(b, w) {
  seedRandom(73);
  paintHouses(b, SLATS_RIGHT + 100);
  for (const [x, size] of [[1300, 62], [1490, 74], [1660, 66]]) paintAutumnTree(b, x, size);
  paintStoneBuilding(b);
  paintGlassCorner(b, 372, 48, 196);
  paintBackBlock(b, 420, 72);
  paintTower(b);
  paintPodium(b);
  fillRectWith(b, '#8b9299', 0, FLOOR_Y - 5, w, 7);
  paintRailing(b, 90, 380);
  paintSteps(b, 510, 860);
  paintPlanter(b, 444, 502);
  paintPlanter(b, 900, 1310);
  paintCone(b, 398);
  paintCone(b, 424);
}

registerArena('vegaIT', {
  name: 'VEGA IT',
  sky: daySky([[0, '#8fbfe8'], [0.4, '#cfe3f3'], [0.8, '#f6f5f1']]),
  far: paintTown,
  near: paintStreet,
  floor: floorOf([[0, '#a4abb2'], [0.5, '#8b929a'], [1, '#575d65']], 'rgba(40,48,58,0.2)'),
  fog: '180,186,192', floorLines: 'rgba(50,58,68,0.3)', embers: 0,
});
