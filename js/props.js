'use strict';
// ============================================================
//  DRAWING - PROPS
// ============================================================
function roundedBox(x, y, w, h, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (!fill) return;
  ctx.fillStyle = fill;
  ctx.fill();
}
function verticalGradient(y0, y1, stops) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
function beginProp(x, y, rot, scaleX, scaleY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
}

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
function drawBall(x, y, r = 9, rot = 0) {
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

// ---------- static props: painted once, then rotated and copied ----------
// box = area covered around the prop's origin; detail = extra resolution for props drawn enlarged
const PROPS = {
  chair:   { x: -44,  y: -72, w: 88,  h: 134, detail: 3,   paint: paintChair },
  table:   { x: -122, y: -60, w: 244, h: 160, detail: 1.2, paint: paintFoosTable },
  book:    { x: -32,  y: -24, w: 66,  h: 48,  detail: 1.2, paint: paintBook },
  barbell: { x: -108, y: -42, w: 216, h: 84,  detail: 1.2, paint: paintBarbell },
  barrel:  { x: -30,  y: -36, w: 60,  h: 72,  detail: 1.5, paint: paintBarrel },
};
function paintProp(context, prop) {
  const previous = ctx;
  ctx = context;
  ctx.translate(-prop.x, -prop.y);
  prop.paint();
  ctx = previous;
}
function drawProp(name, x, y, rot, scaleX, scaleY) {
  const prop = PROPS[name];
  const sprite = cachedSprite('prop|' + name, () => makeLayer(prop.w, prop.h, context => paintProp(context, prop), RES * prop.detail));
  beginProp(x, y, rot, scaleX, scaleY);
  ctx.drawImage(sprite, prop.x, prop.y, sprite.lw, sprite.lh);
  ctx.restore();
}
const drawChair = (x, y, rot, s, flip) => drawProp('chair', x, y, rot, s * flip, s);
const drawFoosTable = (x, y, rot, s, flip) => drawProp('table', x, y, rot, s * flip, s);
const drawBook = (x, y, rot, s) => drawProp('book', x, y, rot, s, s);
const drawBarbell = (x, y, rot, s) => drawProp('barbell', x, y, rot, s, s);
const drawBarrel = (x, y, rot, s) => drawProp('barrel', x, y, rot, s, s);

// ---------- token swarm ----------
function paintToken(context, x, y, text, color) {
  context.font = '900 13px Consolas, monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineWidth = 3;
  context.strokeStyle = '#1a0a05';
  context.strokeText(text, x, y);
  context.fillStyle = color;
  context.fillText(text, x, y);
}
function drawToken(text, color, x, y) {
  const sprite = cachedSprite(`tok|${text}|${color}`, () => textSprite(text, '900 13px Consolas, monospace', 13, 4, (context, cx, cy) => paintToken(context, cx, cy, text, color)));
  drawTextSprite(sprite, x, y, 'center');
}
function drawSwarm(x, y, count, spread) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(x, y, spread * 1.4, spread * 1.4, 'rgba(217,119,87,0.55)', 'rgba(120,30,10,0)');
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + G.frame * 0.15 * (i % 2 ? 1 : -1), radius = 8 + (i % 6) * spread / 6;
    drawToken(TOKENS[i % TOKENS.length], i % 4 ? '#e8875b' : '#ffffff', x + Math.cos(angle) * radius, y + Math.sin(angle * 1.3) * radius * 0.8);
  }
  ctx.restore();
}

// ---------- CORBA ----------
function drawSteam(t) {
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9, -8);
    for (let k = 1; k <= 4; k++) ctx.lineTo(i * 9 + Math.sin(t * 0.2 + k + i) * 4, -8 - k * 7);
    ctx.stroke();
  }
}
function drawBowl(x, y, s, t) {
  beginProp(x, y, 0, s, s);
  drawSteam(t);
  ctx.fillStyle = '#c0501f';
  ctx.beginPath();
  ctx.ellipse(0, -4, 22, 6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.quadraticCurveTo(-22, 16, 0, 16);
  ctx.quadraticCurveTo(22, 16, 24, -4);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(-4, 16, [[0, '#fafafa'], [1, '#b0bec5']]);
  ctx.fill();
  outline('#37474f', 2);
  ctx.strokeStyle = '#1565c0';
  ctx.beginPath();
  ctx.moveTo(-20, 3);
  ctx.quadraticCurveTo(0, 8, 20, 3);
  ctx.stroke();
  ctx.restore();
}

// ---------- what a fighter is holding / what is flying ----------
function handPositions(f) {
  const front = f.limbWorld('fHand'), rear = f.limbWorld('rHand');
  return { front, mid: [(front[0] + rear[0]) / 2, Math.min(front[1], rear[1])] };
}
function drawProps(f) {
  if (f.state === 'sig') signatureOf(f.char).drawProp(f, handPositions(f));
}
const PROJECTILE_DRAWERS = {
  chair: (p, flip) => drawChair(p.x, p.y, p.rot, 1.6, flip),
  table: (p, flip) => drawFoosTable(p.x, p.y, p.rot, 0.95, flip),
  book: p => drawBook(p.x, p.y, p.rot, 1),
  barbell: p => drawBarbell(p.x, p.y, p.rot, 0.95),
  swarm: p => drawSwarm(p.x, p.y, 34, 46),
};
function drawProjectiles() {
  for (const p of G.projectiles) PROJECTILE_DRAWERS[p.kind](p, Math.sign(p.vx) || 1);
}
function drawFighterFX(f) {
  if (f.state !== 'heal') return;
  const hands = handPositions(f), box = f.hurtbox();
  const x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.25 + 0.1 * Math.sin(f.t * 0.3);
  drawGlow(x, y, 170, 170, 'rgba(90,255,140,1)', 'rgba(0,200,80,0)');
  ctx.restore();
  drawBowl(hands.mid[0] + f.facing * 6, hands.mid[1] - 4, 0.9 * f.scale, f.t);
}
function drawFatalityProps() {
  const fatality = G.fat;
  if (!fatality || !fatality.obj) return;
  const object = fatality.obj;
  if (fatality.kind === 'chair') drawChair(object.x, object.y, object.rot, object.s, 1);
  if (fatality.kind !== 'foosball') return;
  drawGlow(object.x, object.y, object.r + 30, object.r + 30, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  drawBall(object.x, object.y, object.r, object.rot);
}
