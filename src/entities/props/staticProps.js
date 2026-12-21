// Props that never change shape: painted once, then copied.

import { TAU } from '../../constants/game.js';
import { ctx, RES, setContext } from '../../utils/context.js';
import { makeLayer, cachedSprite } from '../../utils/cache.js';
import { circlePath, seg, outline, roundedBox, verticalGradient, beginProp } from '../../utils/canvas.js';

// ---------- chair ----------
const CHAIR_WHEELS = [[-34, 44], [34, 44], [-16, 48], [16, 48], [0, 46]];

function drawChairBase() {
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 6;
  for (const wheel of CHAIR_WHEELS) seg([0, 36], wheel);
  ctx.fillStyle = '#111';
  for (const [x, y] of CHAIR_WHEELS) { circlePath(x, y + 4, 5); ctx.fill(); }
  ctx.fillStyle = '#9e9e9e';
  ctx.fillRect(-4, 8, 8, 30);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-4, 8, 8, 30);
}

function drawChairSeat() {
  roundedBox(-30, 0, 60, 12, 6, '#2b2b2b');
  outline('#000', 2);
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(26 * side, 4);
    ctx.lineTo(26 * side, -16);
    ctx.lineTo(8 * side, -16);
    ctx.stroke();
  }
}

function drawChairMesh() {
  ctx.save();
  roundedBox(-24, -66, 48, 60, 14, '#1e1e1e');
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,120,120,0.55)';
  ctx.lineWidth = 1;
  for (let i = -80; i < 80; i += 6) {
    seg([i, -70], [i + 60, 0]);
    seg([i + 60, -70], [i, 0]);
  }
  ctx.restore();
}

function paintChair() {
  ctx.lineCap = 'round';
  drawChairBase();
  drawChairSeat();
  drawChairMesh();
  roundedBox(-24, -66, 48, 60, 14);
  outline('#000', 3);
  ctx.fillStyle = '#555';
  ctx.fillRect(-20, -26, 40, 5);
}

// ---------- foosball table ----------
function drawTableLegs() {
  ctx.fillStyle = '#24160b';
  for (const x of [-96, -70, 70, 96]) {
    ctx.fillRect(x - 6, 18, 12, 74);
    ctx.fillRect(x - 10, 88, 20, 8);
  }
  ctx.fillRect(-96, 66, 192, 7);
}

function drawTableBox() {
  roundedBox(-118, -22, 236, 48, 6, verticalGradient(-22, 26, [[0, '#94613a'], [0.5, '#5e3a1c'], [1, '#2e1a0b']]));
  outline('#120802', 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (const y of [-8, 4, 14]) seg([-112, y], [112, y]);
}

function drawPitch() {
  ctx.beginPath();
  ctx.moveTo(-112, -22);
  ctx.lineTo(112, -22);
  ctx.lineTo(96, -50);
  ctx.lineTo(-96, -50);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(-50, -22, [[0, '#1d7a35'], [1, '#33b556']]);
  ctx.fill();
  outline('#0b3d18', 2.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  seg([0, -22], [0, -50]);
  ctx.beginPath();
  ctx.ellipse(0, -36, 14, 6, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.fillRect(-112, -42, 8, 14);
  ctx.fillRect(104, -42, 8, 14);
}

function drawPlayerFigure(x, y, shirt) {
  ctx.fillStyle = shirt;
  ctx.fillRect(x - 3.5, y - 2, 7, 11);
  ctx.fillStyle = '#f2c9a0';
  circlePath(x, y - 5, 3.5);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.fillRect(x - 3, y + 9, 6, 4);
}

function drawRod(i) {
  const x = -84 + i * 24;
  ctx.strokeStyle = '#d5dade';
  ctx.lineWidth = 3;
  seg([x + 9, -56], [x - 6, 22]);
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 7;
  seg([x - 5, 14], [x - 7, 28]);
  for (const k of [0.3, 0.55]) drawPlayerFigure(x + 9 - 15 * k, -56 + 78 * k * 0.5, i % 2 ? '#d32f2f' : '#1565c0');
}

function paintFoosTable() {
  ctx.lineJoin = 'round';
  drawTableLegs();
  drawTableBox();
  drawPitch();
  for (let i = 0; i < 8; i++) drawRod(i);
  ctx.fillStyle = '#fff';
  circlePath(10, -36, 3.5);
  ctx.fill();
}

// ---------- book, barbell, ball, barrel ----------
function paintBook() {
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(-24, -18, 54, 36);
  roundedBox(-28, -20, 54, 40, 3, '#7b1e1e');
  outline('#3b0a0a', 2);
  ctx.fillStyle = '#4d1010';
  ctx.fillRect(-28, -20, 7, 40);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-18, -15, 40, 30);
  ctx.fillStyle = '#ffd54f';
  ctx.font = '900 10px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HISTORY', 2, 0);
}

function drawWeightPlates(side) {
  for (const [offset, h, w] of [[58, 76, 12], [72, 66, 11], [85, 52, 10]]) {
    roundedBox(side * offset - w / 2, -h / 2, w, h, 3, '#151515');
    outline('#444', 2);
  }
}

function paintBarbell() {
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  seg([-100, 0], [100, 0]);
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 5;
  seg([-100, 0], [100, 0]);
  drawWeightPlates(-1);
  drawWeightPlates(1);
  ctx.font = '900 15px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#000';
  ctx.strokeText('200 KG', 0, -14);
  ctx.fillStyle = '#ffcc00';
  ctx.fillText('200 KG', 0, -14);
}

function drawBallSeams(x, y, r, rot) {
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 6; i++) {
    const angle = rot + i;
    circlePath(x + Math.cos(angle) * r * 0.55, y + Math.sin(angle) * r * 0.55, r * 0.12);
    ctx.fill();
  }
}

export function drawBall(x, y, r = 9, rot = 0) {
  const gradient = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.7, '#e6e6e6');
  gradient.addColorStop(1, '#9e9e9e');
  ctx.fillStyle = gradient;
  circlePath(x, y, r);
  ctx.fill();
  outline('#555', Math.max(1.5, r * 0.05));
  if (r > 20) drawBallSeams(x, y, r, rot);
}

function paintBarrel() {
  const gradient = ctx.createLinearGradient(-26, 0, 26, 0);
  gradient.addColorStop(0, '#5d3a1a');
  gradient.addColorStop(0.5, '#a0662e');
  gradient.addColorStop(1, '#5d3a1a');
  ctx.beginPath();
  ctx.moveTo(-20, -32);
  ctx.quadraticCurveTo(-30, 0, -20, 32);
  ctx.lineTo(20, 32);
  ctx.quadraticCurveTo(30, 0, 20, -32);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  outline('#2a1608', 2.5);
  ctx.strokeStyle = '#3b3b3b';
  ctx.lineWidth = 4;
  seg([-24, -18], [24, -18]);
  seg([-24, 18], [24, 18]);
}

// ---------- pumpkin ----------
function paintPumpkin() {
  ctx.fillStyle = '#4e6b1f';
  ctx.beginPath();
  ctx.moveTo(-4, -26);
  ctx.quadraticCurveTo(-2, -40, 8, -42);
  ctx.lineTo(9, -37);
  ctx.quadraticCurveTo(3, -35, 4, -26);
  ctx.closePath();
  ctx.fill();
  outline('#24330c', 2);
  for (const [x, w, color] of [[-17, 17, '#d9620f'], [17, 17, '#d9620f'], [-8, 15, '#f08a1c'], [8, 15, '#f08a1c'], [0, 13, '#ff9d2e']]) {
    ctx.beginPath();
    ctx.ellipse(x, 2, w, 28, 0, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    outline('#8a3a05', 1.6);
  }
  ctx.fillStyle = '#2a1204';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 6, -6);
    ctx.lineTo(side * 18, -6);
    ctx.lineTo(side * 12, -15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-18, 7);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-18 + i * 6, i % 2 ? 11 : 6);
  ctx.lineTo(18, 7);
  ctx.quadraticCurveTo(0, 24, -18, 7);
  ctx.fill();
}

// ---------- tank (origin = bottom middle of the tracks, barrel to the right) ----------
function drawTankTracks() {
  roundedBox(-132, -40, 264, 40, 20, '#2b2b2b');
  outline('#111', 3);
  for (let x = -108; x <= 108; x += 36) {
    ctx.fillStyle = '#5a5a5a';
    circlePath(x, -20, 14);
    ctx.fill();
    outline('#1b1b1b', 2);
    ctx.fillStyle = '#8a8a8a';
    circlePath(x, -20, 5);
    ctx.fill();
  }
}

function drawTankHull() {
  ctx.beginPath();
  ctx.moveTo(-138, -38);
  ctx.lineTo(-120, -82);
  ctx.lineTo(122, -82);
  ctx.lineTo(146, -38);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(-82, -38, [[0, '#6f7f3a'], [1, '#3f4a1d']]);
  ctx.fill();
  outline('#1f2610', 3);
  roundedBox(-62, -126, 112, 46, 18, '#5d6b2e');
  outline('#1f2610', 3);
  ctx.fillStyle = '#3a4419';
  ctx.fillRect(48, -110, 150, 14);
  ctx.strokeStyle = '#1f2610';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(48, -110, 150, 14);
  ctx.fillRect(190, -114, 14, 22);
  ctx.strokeRect(190, -114, 14, 22);
  ctx.fillStyle = '#e8e2c0';
  ctx.font = '900 18px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', 0, -60);
}

function paintTank() {
  ctx.lineJoin = 'round';
  drawTankTracks();
  drawTankHull();
}

// ---------- static props: painted once, then rotated and copied ----------
// box = area covered around the prop's origin; detail = extra resolution for props drawn enlarged
const PROPS = {
  chair:   { x: -44,  y: -72, w: 88,  h: 134, detail: 3,   paint: paintChair },
  table:   { x: -122, y: -60, w: 244, h: 160, detail: 1.2, paint: paintFoosTable },
  book:    { x: -32,  y: -24, w: 66,  h: 48,  detail: 1.2, paint: paintBook },
  barbell: { x: -108, y: -42, w: 216, h: 84,  detail: 1.2, paint: paintBarbell },
  barrel:  { x: -30,  y: -36, w: 60,  h: 72,  detail: 1.5, paint: paintBarrel },
  pumpkin: { x: -38,  y: -46, w: 76,  h: 80,  detail: 4,   paint: paintPumpkin },
  tank:    { x: -150, y: -130, w: 360, h: 134, detail: 2.6, paint: paintTank },
};

function paintProp(context, prop) {
  const previous = ctx;
  setContext(context);
  ctx.translate(-prop.x, -prop.y);
  prop.paint();
  setContext(previous);
}

function drawProp(name, x, y, rot, scaleX, scaleY) {
  const prop = PROPS[name];
  const sprite = cachedSprite('prop|' + name, () => makeLayer(prop.w, prop.h, context => paintProp(context, prop), RES * prop.detail));
  beginProp(x, y, rot, scaleX, scaleY);
  ctx.drawImage(sprite, prop.x, prop.y, sprite.lw, sprite.lh);
  ctx.restore();
}
export const drawChair = (x, y, rot, s, flip) => drawProp('chair', x, y, rot, s * flip, s);
export const drawFoosTable = (x, y, rot, s, flip) => drawProp('table', x, y, rot, s * flip, s);
export const drawBook = (x, y, rot, s) => drawProp('book', x, y, rot, s, s);
export const drawBarbell = (x, y, rot, s) => drawProp('barbell', x, y, rot, s, s);
export const drawBarrel = (x, y, rot, s) => drawProp('barrel', x, y, rot, s, s);
export const drawPumpkin = (x, y, rot, s) => drawProp('pumpkin', x, y, rot, s, s);
export const drawTank = (x, y, s, flip) => drawProp('tank', x, y, 0, s * flip, s);
