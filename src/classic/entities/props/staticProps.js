// Props that never change shape: painted once, then copied.

import { TAU } from '../../../shared/constants/screen.js';
import { ctx, RES, setContext } from '../../../shared/utils/context.js';
import { makeLayer, cachedSprite } from '../../../shared/utils/cache.js';
import { circlePath, seg, outline, roundedBox, verticalGradient, beginProp } from '../../../shared/utils/canvas.js';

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

// ---------- table footballer on its rod, origin at floor level ----------
function paintFoosMan() {
  ctx.fillStyle = '#d5dade';
  ctx.fillRect(-5, -70, 10, 70);
  roundedBox(-22, -128, 44, 62, 8, '#d32f2f');
  outline('#000', 3);
  roundedBox(-15, -68, 30, 26, 5, '#222');
  outline('#000', 3);
  circlePath(0, -145, 18);
  ctx.fillStyle = '#f2c9a0';
  ctx.fill();
  outline('#000', 3);
  ctx.fillStyle = '#111';
  ctx.fillRect(4, -149, 5, 5);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-22, -104, 44, 8);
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

// ---------- Mare's glue: the tube (nozzle towards +x, gripped at 0) and a drop (point towards -x) ----------
const GLUE = '#f4f1e4', GLUE_EDGE = '#a59f86';
// turned: the label printed the other way round, for a tube held with its nozzle to the left
function paintGlueTube(turned = false) {
  ctx.beginPath();
  ctx.moveTo(-46, -12);
  ctx.lineTo(-40, -15);
  ctx.lineTo(18, -15);
  ctx.quadraticCurveTo(30, -14, 34, -6);
  ctx.lineTo(34, 6);
  ctx.quadraticCurveTo(30, 14, 18, 15);
  ctx.lineTo(-40, 15);
  ctx.lineTo(-46, 12);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(-15, 15, [[0, '#ffffff'], [0.45, '#dfe3e6'], [1, '#8f979c']]);
  ctx.fill();
  outline('#2b2b2b', 2);
  ctx.fillStyle = '#9aa1a6';
  ctx.fillRect(-46, -12, 6, 24);
  roundedBox(-32, -11, 44, 22, 3, '#ff8f00');
  outline('#7a3d00', 1.5);
  ctx.fillStyle = '#c62828';
  ctx.font = '900 15px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(-10, 1);
  if (turned) ctx.rotate(Math.PI);
  ctx.fillText('GLUE', 0, 0);
  ctx.restore();
  roundedBox(34, -4.5, 12, 9, 2, '#eceff1');
  outline('#2b2b2b', 1.5);
}

// a drop with its point towards -x; colors from top to bottom
function paintDrop([light, middle, dark], edge) {
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.quadraticCurveTo(-8, -15, 6, -13);
  ctx.arc(6, 0, 13, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(-8, 15, -26, 0);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(-14, 14, [[0, light], [0.5, middle], [1, dark]]);
  ctx.fill();
  outline(edge, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(8, -5, 5, 3, -0.3, 0, TAU);
  ctx.fill();
}

// ---------- Vladimir's 5000 dinar bill ----------
function drawBillPortrait() {
  ctx.fillStyle = '#e9e0f0';
  ctx.beginPath();
  ctx.ellipse(27, 0, 17, 21, 0, 0, TAU);
  ctx.fill();
  outline('#5b3d7a', 1.2);
  ctx.fillStyle = '#6d4f8c';
  circlePath(27, -5, 7.5);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(27, 14, 12, 8, 0, Math.PI, TAU);
  ctx.fill();
}

function paintBill() {
  ctx.fillStyle = verticalGradient(-28, 28, [[0, '#cdb8e0'], [0.5, '#dfe6cf'], [1, '#a98fc6']]);
  ctx.fillRect(-56, -28, 112, 56);
  ctx.strokeStyle = '#4a2d68';
  ctx.lineWidth = 2;
  ctx.strokeRect(-56, -28, 112, 56);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-52, -24, 104, 48);
  drawBillPortrait();
  ctx.fillStyle = '#3f2160';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 23px Arial';
  ctx.fillText('5000', -22, -4);
  ctx.font = '900 9px Arial';
  ctx.fillText('DINARA', -22, 14);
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

// ---------- Neven's work item, a card flying flat (origin in its middle) ----------
function paintTicket() {
  roundedBox(-30, -20, 60, 40, 3, '#ffffff');
  outline('#4a5560', 2);
  ctx.fillStyle = '#cc293d';
  ctx.fillRect(-30, -20, 5, 40);
  ctx.fillStyle = '#0078d4';
  ctx.fillRect(-25, -20, 55, 11);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 8px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUG 4521', -21, -14);
  ctx.fillStyle = '#9aa5b1';
  for (const [y, w] of [[-3, 46], [3, 38], [9, 30]]) ctx.fillRect(-21, y, w, 3);
  roundedBox(12, 12, 15, 6, 3, '#e0a100');
}

// ---------- Kofi's guitar: body at the origin, neck towards +x ----------
function paintGuitar() {
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(10, -5, 80, 10);
  outline('#1b0f05', 2);
  roundedBox(86, -9, 22, 18, 4, '#3e2410');
  outline('#1b0f05', 2);
  ctx.fillStyle = '#c9c9c9';
  for (const x of [91, 97, 103]) { ctx.fillRect(x, -12, 3, 3); ctx.fillRect(x, 9, 3, 3); }
  ctx.beginPath();
  ctx.ellipse(-22, 0, 22, 26, 0, 0, TAU);
  ctx.ellipse(8, 0, 17, 20, 0, 0, TAU);
  ctx.fillStyle = '#d98a2b';
  ctx.fill();
  outline('#4a2a0c', 3);
  circlePath(-4, 0, 8);
  ctx.fillStyle = '#2a1606';
  ctx.fill();
  ctx.fillStyle = '#3e2410';
  ctx.fillRect(-34, -7, 6, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.7;
  for (const y of [-3, -1, 1, 3]) { ctx.beginPath(); ctx.moveTo(-31, y); ctx.lineTo(92, y); ctx.stroke(); }
}

// ---------- Rajs's egg (his face is put on it where it is drawn) ----------
function paintEgg() {
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.bezierCurveTo(16, -28, 22, -2, 22, 8);
  ctx.bezierCurveTo(22, 22, 12, 29, 0, 29);
  ctx.bezierCurveTo(-12, 29, -22, 22, -22, 8);
  ctx.bezierCurveTo(-22, -2, -16, -28, 0, -28);
  ctx.fillStyle = verticalGradient(-28, 29, [[0, '#fffaf0'], [0.6, '#f3e6cf'], [1, '#d9c3a0']]);
  ctx.fill();
  outline('#8a7550', 2);
}

// ---------- Neven's padel racket: grip at the origin, face towards +x ----------
function paintRacket() {
  roundedBox(0, -4, 34, 8, 3, '#202020');
  ctx.fillStyle = '#e53935';
  ctx.fillRect(4, -4, 4, 8);
  ctx.beginPath();
  ctx.ellipse(62, 0, 32, 28, 0, 0, TAU);
  ctx.fillStyle = '#1565c0';
  ctx.fill();
  outline('#0d1b2a', 3);
  ctx.beginPath();
  ctx.ellipse(62, 0, 25, 21, 0, 0, TAU);
  ctx.fillStyle = '#e3f2fd';
  ctx.fill();
  ctx.fillStyle = '#0d47a1';
  for (let x = 44; x <= 80; x += 7) for (let y = -14; y <= 14; y += 7) if ((x - 62) ** 2 / 600 + y * y / 420 < 1) { circlePath(x, y, 1.8); ctx.fill(); }
}

// ---------- Mirta's giant walking stick: the rubber tip at the origin, the crook at the top, curling to +x ----------
const CANE_LENGTH = 340;
function paintCane() {
  ctx.lineCap = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, -CANE_LENGTH + 34);
    ctx.arc(30, -CANE_LENGTH + 34, 30, Math.PI, Math.PI * 2);
    ctx.lineTo(60, -CANE_LENGTH + 62);
  };
  trace();
  ctx.strokeStyle = '#3e2410';
  ctx.lineWidth = 19;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#8d5a2b';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-3, -20);
  ctx.lineTo(-3, -CANE_LENGTH + 40);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40,20,5,0.5)';
  ctx.lineWidth = 2;
  for (let y = -60; y > -CANE_LENGTH + 50; y -= 70) { ctx.beginPath(); ctx.moveTo(-5, y); ctx.lineTo(5, y - 8); ctx.stroke(); }
  roundedBox(-11, -24, 22, 24, 6, '#1b1b1b');
  roundedBox(-11, -CANE_LENGTH * 0.62, 22, 10, 3, '#c9a227');
}

// ---------- Kofi's upright piano, origin under the middle ----------
function paintPiano() {
  roundedBox(-95, -210, 190, 150, 6, '#141414');
  outline('#000', 4);
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(-80, -196, 160, 70);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(-20, -188, 40, 6);
  roundedBox(-105, -64, 210, 24, 4, '#1c1c1c');
  outline('#000', 3);
  ctx.fillStyle = '#f7f3ea';
  ctx.fillRect(-100, -62, 200, 18);
  ctx.fillStyle = '#111';
  for (let x = -100; x < 100; x += 10) ctx.fillRect(x, -62, 1, 18);
  for (let x = -94; x < 96; x += 10) if ((x + 94) % 70 !== 20 && (x + 94) % 70 !== 60) ctx.fillRect(x, -62, 6, 10);
  ctx.fillStyle = '#141414';
  ctx.fillRect(-90, -40, 18, 40);
  ctx.fillRect(72, -40, 18, 40);
  ctx.fillRect(-72, -40, 144, 12);
  outline('#000', 2);
}

// ---------- Rajs's foosball table, side on, origin under the middle ----------
const FOOS_RODS = [-96, -58, -20, 20, 58, 96];
function paintFoosTable() {
  ctx.fillStyle = '#3e2410';
  for (const x of [-118, 104]) ctx.fillRect(x, -110, 14, 110);
  ctx.fillRect(-118, -30, 236, 10);
  roundedBox(-135, -180, 270, 76, 6, '#6d4320');
  outline('#1b0f05', 3);
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(-125, -186, 250, 8);
  FOOS_RODS.forEach((x, i) => {
    ctx.fillStyle = i % 2 ? '#1565c0' : '#d32f2f';
    circlePath(x, -196, 8);
    ctx.fill();
    ctx.fillRect(x - 7, -190, 14, 10);
  });
  ctx.fillStyle = '#cfd8dc';
  ctx.fillRect(-168, -146, 336, 5);
  ctx.fillStyle = '#212121';
  for (const x of [-170, 146]) roundedBox(x, -152, 24, 17, 6, '#212121');
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FOOSBALL', 0, -128);
}

// ---------- static props: painted once, then rotated and copied ----------
// box = area covered around the prop's origin; detail = extra resolution for props drawn enlarged
const PROPS = {
  chair:   { x: -44,  y: -72, w: 88,  h: 134, detail: 3,   paint: paintChair },
  foosman: { x: -28,  y: -168, w: 56,  h: 170, detail: 1.5, paint: paintFoosMan },
  book:    { x: -32,  y: -24, w: 66,  h: 48,  detail: 1.2, paint: paintBook },
  barbell: { x: -108, y: -42, w: 216, h: 84,  detail: 1.2, paint: paintBarbell },
  barrel:  { x: -30,  y: -36, w: 60,  h: 72,  detail: 1.5, paint: paintBarrel },
  pumpkin: { x: -38,  y: -46, w: 76,  h: 80,  detail: 4,   paint: paintPumpkin },
  glueTube: { x: -50, y: -20, w: 100, h: 40,  detail: 2,   paint: () => paintGlueTube() },
  glueTubeTurned: { x: -50, y: -20, w: 100, h: 40, detail: 2, paint: () => paintGlueTube(true) },
  glueDrop: { x: -30, y: -18, w: 52,  h: 36,  detail: 4,   paint: () => paintDrop(['#ffffff', GLUE, '#d8d2b8'], GLUE_EDGE) },
  poisonDrop: { x: -30, y: -18, w: 52, h: 36, detail: 2,   paint: () => paintDrop(['#d8ff8a', '#7ddb2c', '#3c8a12'], '#23560a') },
  bill:    { x: -58,  y: -30, w: 116, h: 60,  detail: 4,   paint: paintBill },
  tank:    { x: -150, y: -130, w: 360, h: 134, detail: 2.6, paint: paintTank },
  ticket:  { x: -32,  y: -22, w: 64,  h: 44,  detail: 2,   paint: paintTicket },
  guitar:  { x: -46,  y: -28, w: 158, h: 56,  detail: 2,   paint: paintGuitar },
  egg:     { x: -24,  y: -30, w: 48,  h: 62,  detail: 2,   paint: paintEgg },
  racket:  { x: -2,   y: -32, w: 98,  h: 64,  detail: 2,   paint: paintRacket },
  cane:    { x: -14,  y: -348, w: 92,  h: 350, detail: 1.5, paint: paintCane },
  piano:   { x: -108, y: -214, w: 216, h: 216, detail: 1.5, paint: paintPiano },
  foosTable: { x: -172, y: -206, w: 344, h: 208, detail: 1.5, paint: paintFoosTable },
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
export const drawFoosMan = (x, y, rot, s, flip) => drawProp('foosman', x, y, rot, s * flip, s);
export const drawBook = (x, y, rot, s) => drawProp('book', x, y, rot, s, s);
export const drawBarbell = (x, y, rot, s) => drawProp('barbell', x, y, rot, s, s);
export const drawBarrel = (x, y, rot, s) => drawProp('barrel', x, y, rot, s, s);
export const drawPumpkin = (x, y, rot, s) => drawProp('pumpkin', x, y, rot, s, s);
// flip: -1 points the nozzle to the left
export const drawGlueTube = (x, y, rot, s, flip) => drawProp('glueTube', x, y, rot, s * flip, s);
// at any angle, with the label the right way up
export const drawGlueTubeAt = (x, y, rot, s) => drawProp(Math.cos(rot) < 0 ? 'glueTubeTurned' : 'glueTube', x, y, rot, s, s);
export const drawGlueDrop = (x, y, rot, s) => drawProp('glueDrop', x, y, rot, s, s);
export const drawPoisonDrop = (x, y, rot, s) => drawProp('poisonDrop', x, y, rot, s, s);
export const drawBill = (x, y, rot, scaleX, scaleY) => drawProp('bill', x, y, rot, scaleX, scaleY);
export const GLUE_COLORS = { body: GLUE, edge: GLUE_EDGE };
export const drawTank = (x, y, s, flip) => drawProp('tank', x, y, 0, s * flip, s);
export const drawTicket = (x, y, rot, s) => drawProp('ticket', x, y, rot, s, s);
export const drawGuitar = (x, y, rot, s) => drawProp('guitar', x, y, rot, s, s);
export const drawEgg = (x, y, rot, s) => drawProp('egg', x, y, rot, s, s);
export const drawRacket = (x, y, rot, s) => drawProp('racket', x, y, rot, s, s);
export const drawCane = (x, y, rot, s, flip) => drawProp('cane', x, y, rot, s * flip, s);
export const drawPiano = (x, y, rot, s) => drawProp('piano', x, y, rot, s, s);
export const drawFoosTable = (x, y, rot, s, flip) => drawProp('foosTable', x, y, rot, s * flip, s);
