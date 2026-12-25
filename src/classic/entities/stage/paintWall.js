// Temple wall, gate, banners and pillars.

import { FLOOR_Y } from '../../constants/stage.js';
import { seedRandom, seededRandom, seededRange } from '../../../shared/utils/math.js';
import {
  linearGradient,
  radialGradient,
  fillRectWith,
  fillCircleWith,
  strokeCircle,
  fillPolygon,
} from '../../../shared/utils/canvas.js';

// ---------- temple wall ----------
const WALL_TOP = 262, GATE_WIDTH = 230, GATE_TOP = 330;

function paintEave(b, w) {
  fillRectWith(b, '#140807', 0, WALL_TOP - 40, w, 40);
  b.fillStyle = '#0c0405';
  for (let x = 0; x < w; x += 24) {
    b.beginPath();
    b.arc(x + 12, WALL_TOP - 40, 12, Math.PI, 0);
    b.fill();
  }
  fillRectWith(b, 'rgba(255,120,60,0.25)', 0, WALL_TOP - 2, w, 2);
}

function paintCrack(b, x, y) {
  b.strokeStyle = 'rgba(0,0,0,0.4)';
  b.lineWidth = 1;
  b.beginPath();
  b.moveTo(x + seededRange(10, 60), y + 4);
  b.lineTo(x + seededRange(10, 70), y + 28);
  b.stroke();
}

function paintBrick(b, x, y, width) {
  const s = seededRange(30, 50) | 0;
  fillRectWith(b, `rgb(${s + 16},${s + 5},${s})`, x + 1, y + 1, width - 2, 32);
  fillRectWith(b, 'rgba(255,255,255,0.05)', x + 1, y + 1, width - 2, 3);
  fillRectWith(b, 'rgba(0,0,0,0.25)', x + 1, y + 29, width - 2, 4);
  if (seededRandom() < 0.15) paintCrack(b, x, y);
}

function paintBricks(b, w) {
  for (let y = WALL_TOP, row = 0; y < FLOOR_Y; y += 34, row++) {
    for (let x = -(row % 2) * 44; x < w;) {
      const width = 88 + seededRange(-14, 14);
      paintBrick(b, x, y, width);
      x += width;
    }
  }
  const shadow = linearGradient(b, 0, WALL_TOP, 0, FLOOR_Y, [[0, 'rgba(0,0,0,0.55)'], [0.6, 'rgba(0,0,0,0.1)'], [1, 'rgba(90,25,10,0.25)']]);
  fillRectWith(b, shadow, 0, WALL_TOP, w, FLOOR_Y - WALL_TOP);
}

function paintArch(b, style, x, halfWidth) {
  b.fillStyle = style;
  b.beginPath();
  b.moveTo(x - halfWidth, FLOOR_Y);
  b.lineTo(x - halfWidth, GATE_TOP);
  b.arc(x, GATE_TOP, halfWidth, Math.PI, 0);
  b.lineTo(x + halfWidth, FLOOR_Y);
  b.fill();
}

export function paintLetters(b, color, size, x, y) {
  b.fillStyle = color;
  b.font = `${size}px Impact, sans-serif`;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillText('ARENA', x, y);
}

function paintGate(b, x) {
  const half = GATE_WIDTH / 2, crown = GATE_TOP - half;
  paintArch(b, '#26140e', x, half + 26);
  paintArch(b, linearGradient(b, 0, crown, 0, FLOOR_Y, [[0, '#050203'], [1, '#2a0c06']]), x, half);
  const fire = radialGradient(b, x, FLOOR_Y, 10, x, FLOOR_Y, 200, [[0, 'rgba(255,110,30,0.45)'], [1, 'rgba(255,60,0,0)']]);
  fillRectWith(b, fire, x - half, crown, GATE_WIDTH, FLOOR_Y - GATE_TOP + half);
  strokeCircle(b, '#b8860b', 6, x, crown - 2, 34);
  fillCircleWith(b, '#3a0a06', x, crown - 2, 31);
  paintLetters(b, '#e0b040', 17, x, crown);
}

function paintBanner(b, x) {
  const left = x - 46, top = WALL_TOP + 14, bottom = 470;
  const cloth = linearGradient(b, left, 0, left + 92, 0, [[0, '#4a0606'], [0.5, '#a3140f'], [1, '#4a0606']]);
  fillPolygon(b, cloth, [[left, top], [left + 92, top], [left + 92, bottom], [left + 46, bottom - 26], [left, bottom]]);
  b.strokeStyle = '#c9a227';
  b.lineWidth = 3;
  b.stroke();
  fillRectWith(b, '#1a0303', left - 6, top - 6, 104, 10);
  strokeCircle(b, '#e0b040', 3, x, 360, 26);
  paintLetters(b, '#e0b040', 14, x, 361);
  b.fillRect(x - 30, 410, 60, 3);
}

export const TORCHES = [];

function paintTorchBracket(b, x, y) {
  fillRectWith(b, '#111', x - 4, y, 8, 26);
  fillPolygon(b, '#111', [[x - 16, y - 4], [x + 16, y - 4], [x + 8, y + 8], [x - 8, y + 8]]);
  TORCHES.push([x, y - 4]);
}

function paintPillar(b, x) {
  const stone = linearGradient(b, x - 38, 0, x + 38, 0, [[0, '#1c0f0b'], [0.35, '#5a3d30'], [0.6, '#3e2a21'], [1, '#140a07']]);
  fillRectWith(b, stone, x - 34, WALL_TOP - 50, 68, FLOOR_Y - WALL_TOP + 50);
  fillRectWith(b, '#2a1812', x - 44, WALL_TOP - 56, 88, 22);
  b.fillRect(x - 44, FLOOR_Y - 26, 88, 26);
  fillRectWith(b, 'rgba(255,170,110,0.18)', x - 44, WALL_TOP - 56, 88, 3);
  b.fillRect(x - 44, FLOOR_Y - 26, 88, 3);
  b.strokeStyle = 'rgba(0,0,0,0.35)';
  b.lineWidth = 2;
  for (const y of [330, 470]) {
    b.beginPath();
    b.moveTo(x - 34, y);
    b.lineTo(x + 34, y);
    b.stroke();
  }
  paintTorchBracket(b, x, 372);
}

function pillarPositions(w, gateX) {
  const positions = [];
  for (let x = 110; x < w; x += 290) if (Math.abs(x - gateX) > GATE_WIDTH / 2 + 90) positions.push(x);
  return positions;
}

export function paintWall(b, w) {
  seedRandom(37);
  TORCHES.length = 0;
  paintEave(b, w);
  paintBricks(b, w);
  const gateX = w / 2;
  paintGate(b, gateX);
  const pillars = pillarPositions(w, gateX);
  const gaps = pillars.slice(1).map((x, i) => (pillars[i] + x) / 2);
  gaps.filter(x => Math.abs(x - gateX) >= GATE_WIDTH / 2 + 80).forEach(x => paintBanner(b, x));
  pillars.forEach(x => paintPillar(b, x));
  fillRectWith(b, '#3a2620', 0, FLOOR_Y - 10, w, 12);
  fillRectWith(b, 'rgba(255,160,100,0.15)', 0, FLOOR_Y - 10, w, 2);
}
