// The office lounge at night: the round concrete pillar, red pipes and air conditioners under a bare ceiling,
// strip lights, the TV corner, the yellow sofa, table football and the plants.

import { TAU } from '../../../../shared/constants/screen.js';
import { FLOOR_Y } from '../../../constants/stage.js';
import { seedRandom, seededRandom, seededRange } from '../../../../shared/utils/math.js';
import { linearGradient, fillRectWith, fillCircleWith, fillPolygon, roundedPath } from '../../../../shared/utils/canvas.js';
import { registerArena } from './registry.js';
import { nightSky, paintSkyline, floorOf } from './common.js';

const CEILING = 306;                              // where the ceiling meets the back wall
const VANISH = { x: 874, y: 372 };                // the ceiling runs towards this point
const RED = '#a3262c', BLACK = '#1d1e20';

function stroke(b, color, width, points) {
  b.strokeStyle = color;
  b.lineWidth = width;
  b.lineCap = 'round';
  b.beginPath();
  points.forEach(([x, y], i) => (i ? b.lineTo(x, y) : b.moveTo(x, y)));
  b.stroke();
}

function box(b, color, x, y, w, h, radius) {
  b.fillStyle = color;
  roundedPath(b, x, y, w, h, radius);
  b.fill();
}

// a point on the line from (x, y) to the vanishing point
const towards = (x, y, part) => [x + (VANISH.x - x) * part, y + (VANISH.y - y) * part];
const depthOf = y => (y - VANISH.y) / -VANISH.y;   // 1 at the top of the screen, less further away

// ---------- outside ----------
function paintNightTown(b, w) {
  seedRandom(61);
  paintSkyline(b, w, { base: 500, min: 60, max: 170, color: '#141a26', light: 'rgba(255,214,140,0.6)', lit: 0.18 });
}

// ---------- the ceiling ----------
function paintConcreteCeiling(b, w) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, CEILING, [[0, '#7a6a5a'], [0.55, '#584d44'], [1, '#2e2b2a']]), 0, 0, w, CEILING);
  for (let x = -1400; x < w + 1400; x += 88) stroke(b, 'rgba(30,24,20,0.35)', 2, [[x, 0], towards(x, 0, 0.82)]);
  for (const y of [30, 84, 128, 166, 198, 226, 250, 270]) fillRectWith(b, 'rgba(25,20,18,0.28)', 0, y, w, 2);
  for (let i = 0; i < 160; i++) fillRectWith(b, `rgba(${seededRandom() < 0.5 ? '20,16,14' : '190,170,150'},0.08)`, seededRange(0, w), seededRange(0, 220), seededRange(20, 90), seededRange(2, 7));
}

function paintAcousticPanel(b, x0, x1, y0, y1) {
  const shift = (x, y) => VANISH.x + (x - VANISH.x) * depthOf(y) / depthOf(y0);
  fillPolygon(b, 'rgba(0,0,0,0.35)', [[x0, y0 + 8], [x1 + 4, y0 + 8], [shift(x1, y1) + 4, y1 + 8], [shift(x0, y1), y1 + 8]]);
  fillPolygon(b, linearGradient(b, 0, y0, 0, y1, [[0, '#a9a49b'], [1, '#c6c2b8']]), [[x0, y0], [x1, y0], [shift(x1, y1), y1], [shift(x0, y1), y1]]);
}

function paintCableTray(b) {
  const [left, right] = [towards(720, 0, 0.8), towards(790, 0, 0.8)];
  fillPolygon(b, '#3c4348', [[720, 0], [790, 0], right, left]);
  for (let part = 0; part < 0.8; part += 0.05) stroke(b, '#737d83', 2.5 * (1 - part), [towards(724, 0, part), towards(786, 0, part)]);
  stroke(b, '#8a949a', 3, [[720, 0], left]);
  stroke(b, '#8a949a', 3, [[790, 0], right]);
}

function paintPipe(b, x0, y0, x1, y1, width) {
  stroke(b, 'rgba(0,0,0,0.35)', width, [[x0, y0 + width * 0.7], [x1, y1 + width * 0.7]]);
  stroke(b, RED, width, [[x0, y0], [x1, y1]]);
  stroke(b, 'rgba(255,170,160,0.35)', width * 0.25, [[x0, y0 - width * 0.22], [x1, y1 - width * 0.22]]);
}

// the thick one comes from the top right and gets thinner with distance
function paintMainPipe(b) {
  const [x0, y0, x1, y1] = [1236, -6, 968, 286];
  fillPolygon(b, 'rgba(0,0,0,0.3)', [[x0 - 4, y0 + 14], [x0 + 38, y0 + 14], [x1 + 10, y1 + 8], [x1, y1 + 8]]);
  fillPolygon(b, RED, [[x0 - 18, y0], [x0 + 20, y0], [x1 + 6, y1], [x1 - 4, y1]]);
  fillPolygon(b, '#c94a4c', [[x0 - 12, y0], [x0 - 2, y0], [x1 - 1, y1], [x1 - 3, y1]]);
  for (const part of [0.38, 0.52, 0.8]) {
    const x = x0 + (x1 - x0) * part, y = y0 + (y1 - y0) * part, size = 24 * (1 - part * 0.6);
    fillPolygon(b, '#7e1b21', [[x - size, y - size * 0.3], [x + size * 0.7, y - size * 0.9], [x + size, y + size * 0.2], [x - size * 0.7, y + size * 0.8]]);
  }
}

// a ceiling air conditioner: the dark box with its white grille hanging below
function paintAirConditioner(b, x, y, size) {
  const at = points => points.map(([px, py]) => [x + px * size, y + py * size]);
  for (const hanger of [-60, 62]) stroke(b, BLACK, 3 * size, at([[hanger, -78], [hanger, -130]]));
  fillPolygon(b, '#55534f', at([[-86, -62], [-66, -84], [76, -84], [92, -60], [92, -8], [-86, -4]]));
  fillPolygon(b, '#6a6863', at([[-86, -62], [-66, -84], [76, -84], [92, -60]]));
  stroke(b, 'rgba(0,0,0,0.35)', 2 * size, at([[8, -56], [80, -56], [80, -22], [8, -22], [8, -56]]));
  fillPolygon(b, '#eceae4', at([[-78, 2], [132, -6], [84, 46], [-108, 46]]));
  fillPolygon(b, '#fff', at([[-108, 46], [84, 46], [84, 51], [-108, 51]]));
  fillPolygon(b, '#b9b6ae', at([[-34, 10], [78, 6], [54, 36], [-54, 36]]));
  for (let i = 0; i < 6; i++) stroke(b, '#8d8a83', 1.5 * size, at([[-37 - i * 3.4, 13 + i * 4], [75 - i * 4, 9 + i * 4.8]]));
  fillPolygon(b, '#3a3936', at([[-68, 12], [-52, 12], [-76, 36], [-92, 36]]));
  fillPolygon(b, '#3a3936', at([[92, 6], [106, 6], [84, 34], [70, 34]]));
}

function paintAirDuct(b, w) {
  fillPolygon(b, linearGradient(b, 0, 196, 0, 300, [[0, '#8b8f90'], [0.5, '#5b5f61'], [1, '#2f3133']]), [[1420, 258], [w, 196], [w, 262], [1420, 298]]);
  for (let x = 1436; x < w; x += 20) stroke(b, 'rgba(220,225,225,0.25)', 2, [[x, 258 - (x - 1420) * 0.189], [x + 5, 298 - (x - 1420) * 0.11]]);
}

function paintTrack(b, points, width) {
  stroke(b, BLACK, width, points);
  stroke(b, 'rgba(255,255,255,0.1)', width * 0.2, points.map(([x, y]) => [x, y - width * 0.35]));
}

function paintStripLight(b, x0, y0, x1, y1, width) {
  for (let halo = 12; halo > 1; halo -= 0.6) stroke(b, `rgba(225,238,255,${0.035 / halo + 0.006})`, width * halo, [[x0, y0], [x1, y1]]);
  stroke(b, '#fff', width, [[x0, y0], [x1, y1]]);
}

function paintCeiling(b, w) {
  paintConcreteCeiling(b, w);
  paintAcousticPanel(b, 386, 640, 34, 176);
  paintAcousticPanel(b, 596, 742, 222, 262);
  paintAcousticPanel(b, 1330, 1640, 10, 120);
  paintCableTray(b);
  paintPipe(b, 0, 122, w, 126, 8);
  paintPipe(b, 0, 214, w, 216, 5);
  paintAirDuct(b, w);
  paintTrack(b, [[1130, 292], [w, 96]], 13);
  paintTrack(b, [[1150, 236], [1560, 60]], 9);
  paintTrack(b, [[440, 288], [1240, 290]], 9);
  paintMainPipe(b);
  paintAirConditioner(b, 1310, 150, 1.1);
  paintAirConditioner(b, 1086, 254, 0.56);
  paintAirConditioner(b, 566, 292, 0.42);
}

function paintStripLights(b) {
  paintStripLight(b, 446, 296, 786, 297, 8);
  paintStripLight(b, 606, 344, 650, 374, 7);
  paintStripLight(b, 1002, 366, 1070, 344, 6);
  paintStripLight(b, 1094, 336, 1156, 316, 7);
  paintStripLight(b, 1252, 268, 1394, 226, 10);
}

// ---------- the back wall ----------
function paintWindowWall(b, w) {
  fillRectWith(b, 'rgba(14,17,22,0.72)', 0, CEILING, w, FLOOR_Y - CEILING);
  for (let i = 0; i < 16; i++) {                    // the lamps mirrored in the glass
    const x = seededRange(480, w), y = seededRange(334, 420);
    stroke(b, 'rgba(230,240,255,0.4)', 2.5, [[x, y], [x + seededRange(24, 60), y - 4]]);
  }
  for (let x = 452; x < w; x += 74) {
    fillRectWith(b, '#3b3e42', x, CEILING, 9, FLOOR_Y - CEILING);
    fillRectWith(b, 'rgba(255,255,255,0.12)', x, CEILING, 2, FLOOR_Y - CEILING);
  }
  fillRectWith(b, '#2a2b2d', 0, CEILING - 4, w, 18);
  for (const [x, width] of [[508, 62], [650, 34], [1204, 46]]) fillRectWith(b, linearGradient(b, x, 0, x + width, 0, [[0, '#4c4c4d'], [1, '#383839']]), x, CEILING + 10, width, FLOOR_Y - CEILING - 10);
  fillRectWith(b, '#b4501f', 0, FLOOR_Y - 9, w, 9);
}

function paintColumn(b, x, width) {
  fillRectWith(b, linearGradient(b, x, 0, x + width, 0, [[0, '#8d8880'], [0.4, '#c9c5bc'], [1, '#97928a']]), x, CEILING - 26, width, FLOOR_Y - CEILING + 22);
  fillRectWith(b, 'rgba(0,0,0,0.25)', x, CEILING - 26, width, 30);
}

function paintTvCorner(b) {
  paintColumn(b, 812, 104);
  stroke(b, BLACK, 3, [[868, 290], [868, 326]]);    // the projector
  box(b, '#c9c6bf', 846, 326, 44, 13, 3);
  fillCircleWith(b, '#33363a', 858, 333, 4);
  fillRectWith(b, '#0b0c0e', 790, 392, 148, 84);
  fillPolygon(b, 'rgba(150,180,215,0.1)', [[794, 396], [870, 396], [820, 472], [794, 472]]);
  fillRectWith(b, '#33363a', 790, 474, 148, 3);
  fillRectWith(b, '#2b2c2e', 796, 516, 138, 8);
  for (const leg of [800, 926]) fillRectWith(b, '#2b2c2e', leg, 524, 4, FLOOR_Y - 530);
  fillPolygon(b, '#f3f4f6', [[852, 516], [855, 484], [860, 484], [860, 516]]);      // the games console
  fillRectWith(b, '#16181c', 860, 487, 4, 29);
  fillPolygon(b, '#f3f4f6', [[864, 516], [864, 484], [869, 484], [872, 516]]);
  fillRectWith(b, '#e8ebee', 806, 498, 8, 18);
}

// ---------- plants ----------
const GREENS = ['#2f5d33', '#417a3f', '#24482a', '#5a9150'];

function paintPalm(b, x, y, size) {
  for (let i = 0; i < 17; i++) {
    const angle = -Math.PI / 2 + (i - 8) * 0.19, reach = size * seededRange(0.75, 1.1);
    const tip = [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + Math.abs(i - 8) * size * 0.05];
    b.strokeStyle = GREENS[i % 4];
    b.lineWidth = 5;
    b.beginPath();
    b.moveTo(x, y);
    b.quadraticCurveTo(x + Math.cos(angle) * reach * 0.5, y + Math.sin(angle) * reach * 0.85, ...tip);
    b.stroke();
  }
  fillPolygon(b, '#d8d5cd', [[x - 14, y - 2], [x + 14, y - 2], [x + 10, FLOOR_Y - 5], [x - 10, FLOOR_Y - 5]]);
}

function paintLeaves(b, x, y, width, height, count) {
  for (let i = 0; i < count; i++) {
    b.fillStyle = GREENS[i % 4];
    b.beginPath();
    b.ellipse(x + seededRange(-width, width), y + seededRange(-height, height), 13, 6, seededRange(0, TAU), 0, TAU);
    b.fill();
  }
}

function paintBigPlant(b, x) {
  for (const lean of [-16, 0, 14]) stroke(b, '#5b4a35', 4, [[x, 524], [x + lean, 440]]);
  paintLeaves(b, x, 436, 52, 52, 95);
  fillPolygon(b, '#e2dfd8', [[x - 17, 518], [x + 17, 518], [x + 13, FLOOR_Y - 4], [x - 13, FLOOR_Y - 4]]);
}

function paintPlanterStand(b, x, width) {
  for (const leg of [0, width * 0.5, width - 4]) fillRectWith(b, BLACK, x + leg, 520, 4, FLOOR_Y - 520);
  fillRectWith(b, BLACK, x, FLOOR_Y - 6, width, 4);
  paintLeaves(b, x + width / 2, 474, width * 0.46, 20, 46);
  fillRectWith(b, '#26272a', x, 488, width, 36);
  fillRectWith(b, '#b4501f', x, 488, width, 4);
}

// ---------- furniture ----------
const BEIGE = ['#a3968a', '#8a7d72', '#6d6259'], YELLOW = ['#cfc04a', '#b5a63a', '#8f822a'], GREY = ['#57534f', '#45413e', '#302d2b'];

function paintShadow(b, x, width) {
  b.fillStyle = 'rgba(0,0,0,0.35)';
  b.beginPath();
  b.ellipse(x + width / 2, FLOOR_Y - 2, width / 2 + 8, 7, 0, 0, TAU);
  b.fill();
}

// a sofa seen from behind: the back cushions over two blocks
function paintSofaBack(b, x, y, width, [light, middle, dark]) {
  paintShadow(b, x, width);
  box(b, dark, x + 4, y + 22, width - 8, FLOOR_Y - y - 26, 6);
  for (let i = 0; i < 2; i++) {
    const left = x + 8 + i * (width / 2 - 4), w = width / 2 - 10;
    fillPolygon(b, light, [[left, y + 4], [left + w * 0.5, y + 9], [left + w, y], [left + w - 3, y + 34], [left + 4, y + 34]]);
    stroke(b, dark, 1.5, [[left + 6, y + 30], [left + w * 0.5, y + 14], [left + w - 6, y + 28]]);
  }
  for (const left of [x, x + width * 0.52]) {
    box(b, middle, left, y + 26, width * 0.4, FLOOR_Y - y - 28, 5);
    box(b, light, left + 3, y + 28, width * 0.4 - 6, 7, 3);
  }
}

// a seat with its back on the left
function paintArmchair(b, x, y, width, [light, middle, dark]) {
  paintShadow(b, x, width);
  fillPolygon(b, light, [[x - 4, y], [x + width * 0.46, y + 2], [x + width * 0.54, y + 48], [x + 6, y + 40]]);
  box(b, middle, x, y + 26, width * 0.44, FLOOR_Y - y - 28, 5);
  box(b, light, x + width * 0.42, y + 46, width * 0.58, 18, 6);
  box(b, dark, x + width * 0.43, y + 62, width * 0.56, FLOOR_Y - y - 64, 4);
}

function paintCornerSofa(b, x) {
  paintShadow(b, x, 236);
  fillPolygon(b, GREY[0], [[x + 100, 470], [x + 142, 462], [x + 154, 512], [x + 96, 512]]);
  fillPolygon(b, BEIGE[0], [[x + 150, 462], [x + 200, 468], [x + 206, 514], [x + 142, 514]]);
  box(b, GREY[1], x, 508, 92, FLOOR_Y - 512, 9);
  box(b, GREY[0], x + 3, 508, 88, 17, 7);
  box(b, BEIGE[1], x + 88, 510, 148, FLOOR_Y - 514, 9);
  box(b, BEIGE[0], x + 90, 510, 144, 18, 7);
  box(b, YELLOW[0], x + 104, 501, 66, 13, 6);
}

function paintBarStool(b, x, y, size) {
  const teal = '#5f9ba3', foot = FLOOR_Y - 4;
  for (const [top, bottom] of [[-16, -20], [16, 20], [-9, -10], [9, 10]]) stroke(b, '#4b7c84', 3.5 * size, [[x + top * size, y + 38 * size], [x + bottom * size, foot]]);
  stroke(b, '#4b7c84', 3 * size, [[x - 18 * size, foot - 22 * size], [x + 18 * size, foot - 22 * size]]);
  box(b, teal, x - 19 * size, y, 38 * size, 24 * size, 5);
  box(b, '#7bb5bc', x - 20 * size, y + 34 * size, 40 * size, 8 * size, 4);
}

function paintTableFootball(b, x) {
  for (const leg of [6, 98]) fillPolygon(b, '#17181a', [[x + leg, 508], [x + leg + 14, 508], [x + leg + 11, FLOOR_Y - 3], [x + leg + 3, FLOOR_Y - 3]]);
  fillPolygon(b, '#2f8a4a', [[x + 6, 478], [x + 112, 478], [x + 118, 486], [x, 486]]);
  fillRectWith(b, '#17181a', x, 485, 118, 26);
  fillRectWith(b, '#e8eaed', x, 484, 118, 3);
  for (let i = 0; i < 5; i++) {
    stroke(b, '#c9ced3', 2.5, [[x + 12 + i * 23, 476], [x + 12 + i * 23, 494]]);
    fillRectWith(b, i % 2 ? '#c0392b' : '#2e6da4', x + 8 + i * 23, 473, 8, 9);
    fillCircleWith(b, BLACK, x + 12 + i * 23, 496, 4);
  }
}

function paintPouf(b, x) {
  paintShadow(b, x, 46);
  box(b, GREY[1], x, 520, 46, FLOOR_Y - 524, 6);
  box(b, GREY[0], x, 518, 46, 10, 5);
}

function paintBarTable(b, x, width, stoolX) {
  paintBarStool(b, stoolX, 442, 1.35);
  for (const leg of [x + 10, x + width - 16]) fillRectWith(b, BLACK, leg, 442, 8, FLOOR_Y - 446);
  fillRectWith(b, BLACK, x + 10, 520, width - 20, 5);
  fillRectWith(b, '#b98a57', x, 430, width, 14);
  fillRectWith(b, '#d8ab75', x, 430, width, 4);
}

// ---------- the near left: orange wall and concrete pillar ----------
function paintOrangeWall(b) {
  fillRectWith(b, linearGradient(b, 0, 60, 0, FLOOR_Y, [[0, '#8f2f1c'], [0.5, '#c94a1f'], [1, '#d8601f']]), 0, 74, 236, FLOOR_Y - 74);
  const sign = radius => Array.from({ length: 8 }, (_, i) => [120 + Math.cos((i + 0.5) * TAU / 8) * radius, 330 + Math.sin((i + 0.5) * TAU / 8) * radius]);
  fillPolygon(b, '#efe9e0', sign(78));
  fillPolygon(b, '#d2571f', sign(68));
  fillRectWith(b, '#efe9e0', 82, 306, 76, 6);
  fillRectWith(b, '#efe9e0', 92, 322, 56, 6);
  fillRectWith(b, '#efe9e0', 100, 338, 40, 6);
  fillRectWith(b, '#4b4744', 0, 452, 236, FLOOR_Y - 452);
  fillRectWith(b, '#6d6864', 0, 446, 236, 9);
}

function paintConcretePillar(b, x, width) {
  const right = x + width, foot = FLOOR_Y - 4;
  b.fillStyle = linearGradient(b, x, 0, right, 0, [[0, '#6b655b'], [0.3, '#a39c8f'], [0.6, '#8f887b'], [1, '#4d4841']]);
  b.fillRect(x, 0, width, foot);
  for (let i = 0; i < 210; i++) fillRectWith(b, `rgba(${seededRandom() < 0.6 ? '40,36,30' : '205,198,184'},0.16)`, seededRange(x, right - 12), seededRange(0, foot), seededRange(2, 12), seededRange(1, 5));
  for (let i = 0; i < 34; i++) fillCircleWith(b, 'rgba(35,31,26,0.55)', seededRange(x + 6, right - 6), seededRange(0, foot), seededRange(0.8, 2.4));
  stroke(b, 'rgba(50,45,38,0.4)', 2, [[x + 52, 0], [x + 52, foot]]);
  for (const y of [176, 372]) stroke(b, 'rgba(50,45,38,0.35)', 2, [[x, y], [x + width / 2, y + 7], [right, y]]);
  b.fillStyle = BLACK;
  b.beginPath();
  b.moveTo(x - 2, foot - 16);
  b.quadraticCurveTo(x + width / 2, foot - 4, right + 2, foot - 16);
  b.lineTo(right + 2, foot);
  b.lineTo(x - 2, foot);
  b.fill();
}

function paintLounge(b, w) {
  seedRandom(97);
  paintCeiling(b, w);
  paintWindowWall(b, w);
  paintColumn(b, 1326, 92);
  paintTvCorner(b);
  paintStripLights(b);
  paintPalm(b, 762, 520, 70);
  paintPalm(b, 968, 520, 82);
  paintBigPlant(b, 1262);
  paintPouf(b, 1192);
  paintTableFootball(b, 626);
  paintBarStool(b, 598, 470, 0.95);
  paintBarStool(b, 1014, 484, 0.8);
  paintSofaBack(b, 1042, 484, 132, BEIGE);
  paintArmchair(b, 462, 476, 132, BEIGE);
  paintSofaBack(b, 772, 478, 176, YELLOW);
  paintSofaBack(b, 950, 478, 94, GREY);
  paintPlanterStand(b, 1562, 92);
  paintPlanterStand(b, 1660, 80);
  paintCornerSofa(b, 1312);
  paintOrangeWall(b);
  paintConcretePillar(b, 236, 176);
  paintBarTable(b, 0, 84, 112);
  paintBarTable(b, w - 78, 110, w - 104);
  b.lineCap = 'butt';
  fillRectWith(b, linearGradient(b, 0, 0, 0, CEILING, [[0, 'rgba(0,0,0,0.3)'], [1, 'rgba(0,0,0,0)']]), 0, 0, w, CEILING);
}

// ---------- the floor: grey carpet squares, some dark, a few orange, and pale stone further forward ----------
const CARPET = ['#a7a6a2', '#b4b3ae', '#9b9a97', '#adaca8', '#a19f9b'], DARK_CARPET = ['#6b6967', '#777572'], STONE = ['#c9c5be', '#d0ccc5'];
const ORANGE = new Set(['8,4', '15,1', '1,2', '12,6', '3,5']);
const mix = (column, row) => Math.abs(column * 7 + row * 13 + column * row * 3);

function loungeTile(column, row) {
  if (ORANGE.has(column + ',' + row)) return '#b9521f';
  if (row >= 4 && [0, 1, 2].includes(((column + (row > 5 ? 1 : 0)) % 6 + 6) % 6)) return STONE[(column + row) & 1];
  const n = mix(column, row);
  return n % 11 < (row < 2 ? 5 : 2) ? DARK_CARPET[n & 1] : CARPET[n % 5];
}

registerArena('lounge', {
  name: 'THE LOUNGE',
  roof: true,
  sky: nightSky([[0, '#080c18'], [0.6, '#182238'], [1, '#0d1018']], 7),
  far: paintNightTown,
  near: paintLounge,
  floor: floorOf([[0, '#8f8e8a'], [1, '#a5a39e']], 'rgba(0,0,0,0)'),
  tile: loungeTile,
  fog: '60,60,62', floorLines: 'rgba(60,58,55,0.16)', embers: 0,
});
