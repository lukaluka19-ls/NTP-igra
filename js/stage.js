'use strict';
// ============================================================
//  STAGE ART  (cached layers at screen resolution + live fire/fog)
// ============================================================
const LAYERS = {};
const MOUNT_W = W + (STAGE_W - W) * 0.3, WALL_W = W + (STAGE_W - W) * 0.65;
const FLOOR_BLEED = 40;                    // extra floor around the screen so shaking shows no gaps
const EMBLEM_W = 720, EMBLEM_H = 140;
const TORCHES = [];

function linearGradient(b, x0, y0, x1, y1, stops) {
  const gradient = b.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
function radialGradient(b, x0, y0, r0, x1, y1, r1, stops) {
  const gradient = b.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}
function fillRectWith(b, style, x, y, w, h) {
  b.fillStyle = style;
  b.fillRect(x, y, w, h);
}
function fillCircleWith(b, style, x, y, radius) {
  b.fillStyle = style;
  b.beginPath();
  b.arc(x, y, radius, 0, TAU);
  b.fill();
}
function strokeCircle(b, style, width, x, y, radius) {
  b.strokeStyle = style;
  b.lineWidth = width;
  b.beginPath();
  b.arc(x, y, radius, 0, TAU);
  b.stroke();
}
function fillPolygon(b, style, points) {
  b.fillStyle = style;
  b.beginPath();
  points.forEach(([x, y], i) => i ? b.lineTo(x, y) : b.moveTo(x, y));
  b.closePath();
  b.fill();
}

// ---------- sky ----------
function paintStars(b, w, h) {
  for (let i = 0; i < 160; i++) {
    const color = `rgba(255,235,215,${seededRange(0.15, 0.8)})`, size = seededRange(0.8, 2);
    fillRectWith(b, color, seededRange(0, w), seededRange(0, h * 0.38), size, size);
  }
}
function paintMoon(b, w, h) {
  const x = w * 0.72, y = 140;
  fillRectWith(b, radialGradient(b, x, y, 40, x, y, 300, [[0, 'rgba(255,140,70,0.35)'], [1, 'rgba(255,80,30,0)']]), 0, 0, w, h);
  fillCircleWith(b, radialGradient(b, x - 18, y - 18, 5, x, y, 66, [[0, '#fff6e0'], [0.7, '#f2c08a'], [1, '#d9824a']]), x, y, 64);
  for (let i = 0; i < 9; i++) fillCircleWith(b, 'rgba(150,70,30,0.18)', x + seededRange(-40, 40), y + seededRange(-40, 40), seededRange(4, 12));
}
function paintCloud(b, w) {
  const x = seededRange(-100, w + 100), y = seededRange(110, 300), rx = seededRange(160, 340), ry = seededRange(9, 20);
  for (const [color, offset] of [['rgba(255,90,40,0.12)', 5], ['rgba(18,6,10,0.75)', 0]]) {
    b.fillStyle = color;
    b.beginPath();
    b.ellipse(x, y + offset, rx, ry, 0, 0, TAU);
    b.fill();
  }
}
function paintSky(b, w, h) {
  SEED = 11;
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, '#07030a'], [0.3, '#1d0a17'], [0.55, '#4a1410'], [0.72, '#7a2a10'], [1, '#1a0a06']]), 0, 0, w, h);
  paintStars(b, w, h);
  paintMoon(b, w, h);
  for (let i = 0; i < 10; i++) paintCloud(b, w);
}

// ---------- mountains ----------
function paintRange(b, w, h, base, height, color, step) {
  b.beginPath();
  b.moveTo(0, h);
  for (let x = 0, up = true; x <= w + step; x += step * seededRange(0.6, 1.4), up = !up) {
    b.lineTo(x, base - (up ? seededRange(height * 0.5, height) : seededRange(0, height * 0.3)));
  }
  b.lineTo(w, h);
  b.closePath();
  b.fillStyle = color;
  b.fill();
}
function paintPagodaFloor(b, x, y, i) {
  const roof = 130 - i * 22;
  b.beginPath();
  b.moveTo(x - roof / 2 - 14, y + 4);
  b.quadraticCurveTo(x - roof / 2, y - 2, x - roof / 2 + 6, y - 14);
  b.lineTo(x + roof / 2 - 6, y - 14);
  b.quadraticCurveTo(x + roof / 2, y - 2, x + roof / 2 + 14, y + 4);
  b.closePath();
  b.fill();
  b.fillRect(x - roof / 2 + 16, y - 40, roof - 32, 28);
  b.fillStyle = 'rgba(255,150,60,0.5)';
  for (let k = 0; k < 3; k++) b.fillRect(x - 18 + k * 14, y - 32, 5, 9);
  b.fillStyle = '#12080f';
}
function paintPagoda(b, x) {
  let y = 336;
  b.fillStyle = '#12080f';
  b.fillRect(x - 40, y, 80, 80);
  for (let i = 0; i < 5; i++, y -= 38) paintPagodaFloor(b, x, y, i);
  b.fillRect(x - 2, y - 30, 4, 34);
}
function paintMountains(b, w, h) {
  SEED = 23;
  paintRange(b, w, h, 380, 170, '#2a1222', 70);
  paintRange(b, w, h, 420, 120, '#1a0c16', 55);
  paintPagoda(b, w * 0.42);
  paintRange(b, w, h, 470, 70, '#100710', 45);
  fillRectWith(b, linearGradient(b, 0, 340, 0, 480, [[0, 'rgba(140,40,25,0)'], [1, 'rgba(140,40,25,0.4)']]), 0, 340, w, 140);
}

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
function paintLetters(b, color, size, x, y) {
  b.fillStyle = color;
  b.font = `${size}px Impact, sans-serif`;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.fillText('NTP', x, y);
}
function paintGate(b, x) {
  const half = GATE_WIDTH / 2, crown = GATE_TOP - half;
  paintArch(b, '#26140e', x, half + 26);
  paintArch(b, linearGradient(b, 0, crown, 0, FLOOR_Y, [[0, '#050203'], [1, '#2a0c06']]), x, half);
  const fire = radialGradient(b, x, FLOOR_Y, 10, x, FLOOR_Y, 200, [[0, 'rgba(255,110,30,0.45)'], [1, 'rgba(255,60,0,0)']]);
  fillRectWith(b, fire, x - half, crown, GATE_WIDTH, FLOOR_Y - GATE_TOP + half);
  strokeCircle(b, '#b8860b', 6, x, crown - 2, 34);
  fillCircleWith(b, '#3a0a06', x, crown - 2, 31);
  paintLetters(b, '#e0b040', 30, x, crown);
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
  paintLetters(b, '#e0b040', 22, x, 361);
  b.fillRect(x - 30, 410, 60, 3);
}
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
function paintWall(b, w) {
  SEED = 37;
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

// ---------- menu backgrounds ----------
function paintStoneRow(b, w, y, row) {
  for (let x = -(row % 2) * 50; x < w;) {
    const width = 100 + seededRange(-16, 16), s = seededRange(20, 38) | 0;
    fillRectWith(b, `rgb(${s + 14},${s + 4},${s})`, x + 2, y + 2, width - 4, 36);
    fillRectWith(b, 'rgba(255,255,255,0.04)', x + 2, y + 2, width - 4, 3);
    x += width;
  }
}
function paintStone(b, w, h) {
  SEED = 51;
  fillRectWith(b, '#120807', 0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 40, row++) paintStoneRow(b, w, y, row);
  fillRectWith(b, radialGradient(b, w / 2, h / 2, 100, w / 2, h / 2, 800, [[0, 'rgba(120,20,10,0.25)'], [1, 'rgba(0,0,0,0.85)']]), 0, 0, w, h);
  fillRectWith(b, linearGradient(b, 0, h - 200, 0, h, [[0, 'rgba(255,60,10,0)'], [1, 'rgba(255,60,10,0.3)']]), 0, h - 200, w, 200);
}
function paintSunRays(b, x, y) {
  b.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) {
    const a0 = i / 28 * TAU, a1 = a0 + 0.07;
    fillPolygon(b, 'rgba(255,90,30,0.045)', [[x, y], [x + Math.cos(a0) * 1200, y + Math.sin(a0) * 1200], [x + Math.cos(a1) * 1200, y + Math.sin(a1) * 1200]]);
  }
  b.globalCompositeOperation = 'source-over';
}
function paintEmblemRing(b, x, y) {
  const gold = linearGradient(b, x - 240, y - 240, x + 240, y + 240, [[0, '#ffe58a'], [0.5, '#8a5a08'], [1, '#ffd24a']]);
  strokeCircle(b, gold, 16, x, y, 236);
  strokeCircle(b, gold, 3, x, y, 214);
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU;
    b.beginPath();
    b.moveTo(x + Math.cos(a) * 218, y + Math.sin(a) * 218);
    b.lineTo(x + Math.cos(a) * 228, y + Math.sin(a) * 228);
    b.stroke();
  }
  fillCircleWith(b, radialGradient(b, x, y, 20, x, y, 212, [[0, 'rgba(90,10,5,0.6)'], [1, 'rgba(20,0,0,0.85)']]), x, y, 212);
}
function paintTitle(b, w, h) {
  fillRectWith(b, radialGradient(b, w / 2, 300, 0, w / 2, 300, 820, [[0, '#6a1010'], [0.4, '#260507'], [1, '#040102']]), 0, 0, w, h);
  paintSunRays(b, w / 2, 300);
  paintEmblemRing(b, w / 2, 300);
  fillRectWith(b, linearGradient(b, 0, h - 260, 0, h, [[0, 'rgba(255,70,10,0)'], [1, 'rgba(255,90,20,0.55)']]), 0, h - 260, w, 260);
}

// ---------- floor, fog, emblem ----------
function paintFloorLine(b, style, y, width) {
  b.strokeStyle = style;
  b.beginPath();
  b.moveTo(0, y);
  b.lineTo(width, y);
  b.stroke();
}
function paintFloorBase(b, w, h) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, H - FLOOR_Y, [[0, '#3e2b22'], [0.4, '#2c1d16'], [1, '#120b08']]), 0, 0, w, h);
  b.lineWidth = 2;
  for (let y = 0, step = 7; y < H - FLOOR_Y;) {
    y += step;
    step *= 1.3;
    paintFloorLine(b, 'rgba(0,0,0,0.5)', y, w);
    paintFloorLine(b, 'rgba(255,170,120,0.05)', y + 2, w);
  }
}
function paintFloorShadow(b, w, h) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0)']]), 0, 0, w, h);
}
function paintFog(b, w, h) {
  fillRectWith(b, linearGradient(b, 0, 0, 0, h, [[0, 'rgba(60,20,15,0)'], [1, 'rgba(60,20,15,1)']]), 0, 0, w, h);
}
function paintVignette(b, w, h) {
  fillRectWith(b, radialGradient(b, w / 2, h / 2, 300, w / 2, h / 2, 820, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.55)']]), 0, 0, w, h);
}
function paintFloorEmblem(b, w, h) {
  b.translate(w / 2, h / 2);
  b.scale(1, 0.17);
  strokeCircle(b, 'rgba(150,25,15,0.45)', 20, 0, 0, 340);
  strokeCircle(b, 'rgba(150,25,15,0.45)', 6, 0, 0, 300);
  paintLetters(b, 'rgba(150,25,15,0.35)', 170, 0, 0);
}
function paintFlame(b) {
  fillRectWith(b, radialGradient(b, 32, 32, 0, 32, 32, 32, [[0, 'rgba(255,240,180,1)'], [0.25, 'rgba(255,170,50,0.9)'], [0.6, 'rgba(220,50,10,0.45)'], [1, 'rgba(120,0,0,0)']]), 0, 0, 64, 64);
}
function buildLayers() {
  SPRITES.clear();
  LAYERS.sky = makeLayer(W, H, paintSky);
  LAYERS.mount = makeLayer(MOUNT_W, H, paintMountains);
  LAYERS.wall = makeLayer(WALL_W, H, paintWall);
  LAYERS.stone = makeLayer(W, H, paintStone);
  LAYERS.title = makeLayer(W, H, paintTitle);
  LAYERS.floor = makeLayer(W + FLOOR_BLEED * 2, H - FLOOR_Y + FLOOR_BLEED, paintFloorBase);
  LAYERS.floorShadow = makeLayer(W + FLOOR_BLEED * 2, FLOOR_BLEED, paintFloorShadow);
  LAYERS.fog = makeLayer(W, 130, paintFog);
  LAYERS.vignette = makeLayer(W, H, paintVignette);
  LAYERS.emblem = makeLayer(EMBLEM_W, EMBLEM_H, paintFloorEmblem);
  LAYERS.flame = makeLayer(64, 64, paintFlame);
}

// ---------- live parts ----------
function drawFlameTongue(x, y, s, t, seed, i, color) {
  const flicker = 1 + Math.sin(t * 0.33 + i * 2.1 + seed) * 0.15 + Math.sin(t * 0.71 + seed * 3) * 0.08;
  const height = (38 - i * 10) * s * flicker, width = (13 - i * 3.5) * s, sway = Math.sin(t * 0.21 + seed + i) * 4 * s;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + sway, y - height);
  ctx.quadraticCurveTo(x + width * 1.2, y - height * 0.35, x, y + 2 * s);
  ctx.quadraticCurveTo(x - width * 1.2, y - height * 0.35, x + sway, y - height);
  ctx.fill();
}
function drawFlameAt(x, y, s, t, seed) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.28 + Math.sin(t * 0.37 + seed) * 0.05;
  drawGlow(x, y, 150 * s, 150 * s, 'rgba(255,130,40,1)', 'rgba(255,60,0,0)');
  ctx.globalAlpha = 1;
  ['rgba(255,70,15,0.85)', 'rgba(255,165,40,0.85)', 'rgba(255,245,190,0.95)']
    .forEach((color, i) => drawFlameTongue(x, y, s, t, seed, i, color));
  ctx.restore();
}
const wallOffset = () => -(G.cam - W / 2) * 0.65;
const isNearScreen = (x, margin) => x > -margin && x < W + margin;
function drawTorches(offset) {
  TORCHES.forEach(([torchX, y], i) => {
    const x = torchX + offset;
    if (isNearScreen(x, 150)) drawFlameAt(x, y, 1, G.frame, i * 1.7);
  });
}
function drawPerspectiveLines() {
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  for (let worldX = 0; worldX <= STAGE_W; worldX += 120) {
    ctx.moveTo(W / 2 + (worldX - G.cam) * 0.62, FLOOR_Y);
    ctx.lineTo(W / 2 + (worldX - G.cam) * 1.6, H);
  }
  ctx.stroke();
}
function drawTorchLight(offset) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [torchX] of TORCHES) {
    const x = torchX + offset;
    if (isNearScreen(x, 300)) drawGlow(x, FLOOR_Y + 40, 190, 190, 'rgba(255,130,50,0.16)', 'rgba(255,80,20,0)');
  }
  ctx.restore();
}
function drawFloor() {
  ctx.drawImage(LAYERS.floor, -FLOOR_BLEED, FLOOR_Y, LAYERS.floor.lw, LAYERS.floor.lh);
  drawPerspectiveLines();
  drawTorchLight(wallOffset());
  ctx.drawImage(LAYERS.floorShadow, -FLOOR_BLEED, FLOOR_Y, LAYERS.floorShadow.lw, LAYERS.floorShadow.lh);
}
function drawStage() {
  ctx.fillStyle = '#000';
  ctx.fillRect(-40, -40, W + 80, H + 80);
  ctx.drawImage(LAYERS.sky, 0, 0, W, H);
  ctx.drawImage(LAYERS.mount, -(G.cam - W / 2) * 0.3, 0, LAYERS.mount.lw, H);
  const offset = wallOffset();
  ctx.drawImage(LAYERS.wall, offset, 0, LAYERS.wall.lw, H);
  drawFloor();
  drawTorches(offset);
}
// floor emblem + blood stains (world space)
function drawFloorWorld() {
  ctx.drawImage(LAYERS.emblem, STAGE_W / 2 - EMBLEM_W / 2, 668 - EMBLEM_H / 2, LAYERS.emblem.lw, LAYERS.emblem.lh);
  for (const decal of G.decals) {
    ctx.fillStyle = `rgba(110,0,0,${decal.a * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(decal.x, GROUND + 4 + decal.dy, decal.r, decal.r * 0.3, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------- embers + fog in front of everything (screen space) ----------
const EMBERS = [];
function removeDead(list, isDead) {
  for (let i = list.length - 1; i >= 0; i--) if (isDead(list[i])) list.splice(i, 1);
}
function moveEmber(e) {
  e.life--;
  e.x += e.vx + Math.sin((e.life + e.ph * 30) * 0.05) * 0.4;
  e.y += e.vy;
}
function updateEmbers(rate = 0.35) {
  if (Math.random() < rate) EMBERS.push({ x: rnd(0, W), y: H + 5, vx: rnd(-0.5, 0.5), vy: rnd(-2.2, -0.7), life: rnd(140, 300) | 0, s: rnd(1, 2.8), ph: rnd(0, 6) });
  EMBERS.forEach(moveEmber);
  removeDead(EMBERS, e => e.life <= 0 || e.y < -10);
}
function drawEmbers() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of EMBERS) {
    ctx.globalAlpha = Math.min(1, e.life / 60) * 0.9;
    ctx.drawImage(LAYERS.flame, e.x - e.s * 3, e.y - e.s * 3, e.s * 6, e.s * 6);
  }
  ctx.restore();
}
function drawFog() {
  ctx.globalAlpha = 0.18 + Math.sin(G.frame * 0.01) * 0.05;
  ctx.drawImage(LAYERS.fog, 0, H - 130, W, 130);
  ctx.globalAlpha = 1;
  ctx.drawImage(LAYERS.vignette, 0, 0, W, H);
}

// ---------- rising fire (VS screen) ----------
const FIRE = [];
function moveFire(f) {
  f.life--;
  f.x += f.vx;
  f.y += f.vy;
  f.s *= 0.985;
}
function updateFire(count) {
  for (let i = 0; i < count; i++) FIRE.push({ x: rnd(-40, W + 40), y: H + 30, vx: rnd(-0.6, 0.6), vy: rnd(-5, -2), life: rnd(30, 70) | 0, max: 70, s: rnd(30, 80) });
  FIRE.forEach(moveFire);
  removeDead(FIRE, f => f.life <= 0);
}
function drawFire() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of FIRE) {
    ctx.globalAlpha = Math.min(1, f.life / 40) * 0.5;
    ctx.drawImage(LAYERS.flame, f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
  }
  ctx.restore();
}
