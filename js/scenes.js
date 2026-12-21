'use strict';
// ============================================================
//  TITLE  (static: only "NTP FIGHTING CHAMPIONSHIP" + the PLAY button)
// ============================================================
const TB = { play: { x: W / 2 - 130, y: 590, w: 260, h: 70 } };
// drawn once into a cached image (redrawn only on resize), so it costs nothing per frame
const TITLE = { img: null, res: 0 };

function paintTitleImage() {
  return makeLayer(W, H, context => {
    const previous = ctx;
    ctx = context;
    ctx.drawImage(LAYERS.title, 0, 0, W, H);
    ctx.save();
    ctx.shadowColor = '#ff3a00';
    ctx.shadowBlur = 45;
    mkText('NTP', W / 2, 262, 200, 'gold');
    ctx.restore();
    mkText('FIGHTING CHAMPIONSHIP', W / 2, 395, 70, 'red');
    ctx = previous;
  });
}
function toTitle() {
  G.scene = 'title';
  G.fighters = [];
  if (G.audioOn) Music.start('title');
}
function toggleVoice() {
  settings.voice = !settings.voice;
  saveSettings();
}
function titleStep() {
  G.frame++;
  if (helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.Enter || pressed.Space || clicked(TB.play)) { sfx('gong'); toSelect(); return; }
  // no buttons besides PLAY: P = help, M = music on/off, V = voice on/off
  if (pressed.KeyP) openHelp();
  if (pressed.KeyM) toggleMusic();
  if (pressed.KeyV) toggleVoice();
}
function renderTitle() {
  if (!TITLE.img || TITLE.res !== RES) {
    TITLE.img = paintTitleImage();
    TITLE.res = RES;
  }
  ctx.drawImage(TITLE.img, 0, 0, W, H);
  drawButton(TB.play, 'PLAY', 52, true);
}

// ============================================================
//  SELECT YOUR FIGHTER  (Mortal Kombat 3 style grid)
// ============================================================
const SEL = { cur: 0, p1: -1, cpu: -1, cpuCur: 0, phase: 'p1', t: 0, left: null, right: null, cache: {} };
const TW = 112, TH = 132, TG = 14, PER_ROW = 4;
const SB = { back: { x: 24, y: 20, w: 130, h: 46 } };

function tileRect(i) {
  const row = Math.floor(i / PER_ROW), inRow = Math.min(PER_ROW, CHARS.length - row * PER_ROW), column = i % PER_ROW;
  const rowWidth = inRow * TW + (inRow - 1) * TG;
  return { x: W / 2 - rowWidth / 2 + column * (TW + TG), y: 140 + row * (TH + TG), w: TW, h: TH };
}
function buildPreview(character, side) {
  const left = side === 'L';
  const f = new Fighter(character, left ? 0 : 1, false);
  Object.assign(f, { scale: 1.45, y: 640, floorY: 640, x: left ? 205 : W - 205, facing: left ? 1 : -1 });
  return f;
}
function previewOf(character, side) {
  const key = character.key + side;
  if (!SEL.cache[key]) SEL.cache[key] = buildPreview(character, side);
  return SEL.cache[key];
}
function toSelect() {
  G.scene = 'select';
  G.fighters = [];
  G.projectiles = [];
  Object.assign(SEL, { phase: 'p1', p1: -1, cpu: -1, t: 0 });
  if (!playable(CHARS[SEL.cur])) SEL.cur = Math.max(0, CHARS.findIndex(playable));
  if (G.audioOn) Music.start('title');
  if (window.speechSynthesis) speechSynthesis.cancel();
  voice('choose', 'Choose your fighter');
}
function lockP1() {
  const character = CHARS[SEL.cur];
  if (!playable(character)) { sfx('nope'); return; }
  SEL.p1 = SEL.cur;
  SEL.phase = 'cpu';
  SEL.t = 0;
  sfx('lock');
  voice(character.key, character.name, 0.85, 0.3);
}
function goBack() {
  if (SEL.phase === 'p1') { toTitle(); return; }
  Object.assign(SEL, { phase: 'p1', p1: -1, cpu: -1 });
  sfx('tick');
}
function moveCursor(step) {
  SEL.cur = clamp(SEL.cur + step, 0, CHARS.length - 1);
  sfx('tick');
}
function moveWithKeys() {
  if (isPressed(KEYMAP.left)) moveCursor(-1);
  if (isPressed(KEYMAP.right)) moveCursor(1);
  if (isPressed(KEYMAP.up) && SEL.cur - PER_ROW >= 0) moveCursor(-PER_ROW);
  if (isPressed(KEYMAP.down) && SEL.cur + PER_ROW < CHARS.length) moveCursor(PER_ROW);
}
function hoverTile(i) {
  if (!hitBox(tileRect(i)) || SEL.cur === i) return;
  SEL.cur = i;
  sfx('tick');
}
function clickTile(i) {
  if (!clicked(tileRect(i))) return;
  SEL.cur = i;
  lockP1();
}
function choosePlayer() {
  moveWithKeys();
  if (mouse.moved) CHARS.forEach((c, i) => hoverTile(i));
  mouse.moved = false;
  CHARS.forEach((c, i) => clickTile(i));
  if (pressed.Enter || pressed.Space || pressed.KeyJ) lockP1();
}
function chooseOpponent() {
  const options = CHARS.map((c, i) => i).filter(i => playable(CHARS[i]));
  if (SEL.t % 5 === 0) {
    SEL.cpuCur = pickRandom(options);
    sfx('tick');
  }
  if (SEL.t < 55) return;
  const others = options.filter(i => i !== SEL.p1);
  SEL.cpu = SEL.cpuCur = pickRandom(others.length ? others : options);
  SEL.phase = 'done';
  SEL.t = 0;
  sfx('lock');
  setTimeout(() => voice(CHARS[SEL.cpu].key, CHARS[SEL.cpu].name, 0.85, 0.3), 500);
}
function posePreview(f, locked) {
  if (!f) return;
  const wanted = locked ? 'win' : 'idle';
  if (f.state !== wanted) f.setState(wanted);
  f.updatePose();
  f.computeSkeleton();
}
function updatePreviews() {
  const choosing = SEL.phase === 'p1';
  SEL.left = previewOf(CHARS[choosing ? SEL.cur : SEL.p1], 'L');
  SEL.right = choosing ? null : previewOf(CHARS[SEL.cpuCur], 'R');
  posePreview(SEL.left, !choosing);
  posePreview(SEL.right, SEL.phase === 'done');
}
function selectStep() {
  G.frame++;
  SEL.t++;
  if (helpOpen) { if (pressed.Escape || pressed.KeyP) closeHelp(); return; }
  if (pressed.KeyP) openHelp();
  if (pressed.Escape || clicked(SB.back)) { goBack(); return; }
  if (SEL.phase === 'p1') choosePlayer();
  else if (SEL.phase === 'cpu') chooseOpponent();
  else if (SEL.t >= 70) { toVS(); return; }
  updatePreviews();
  updateEmbers(0.4);
}

// ---------- drawing the select screen ----------
function pedestal(x, glow) {
  ctx.save();
  ctx.translate(x, 642);
  ctx.scale(1, 0.25);
  drawGlow(0, 0, 170, 170, glow, 'rgba(0,0,0,0)');
  circlePath(0, 8, 120);
  ctx.fillStyle = '#2a1812';
  ctx.fill();
  outline('#b8860b', 8);
  ctx.restore();
}
function drawPreview(f, side) {
  const character = f.char, x = f.x;
  pedestal(x, side === 'L' ? 'rgba(255,200,40,0.45)' : 'rgba(255,40,20,0.45)');
  if (!playable(character)) ctx.filter = 'grayscale(1) brightness(0.3)';
  drawFighter(f);
  ctx.filter = 'none';
  if (!character.enabled) mkText('COMING SOON', x, 420, 40, 'gray');
  else if (isLocked(character)) mkText('LOCKED', x, 420, 44, 'gray');
  mkText(character.name.toUpperCase(), x, 688, 46, side === 'L' ? 'gold' : 'red');
}
function drawUnknownOpponent() {
  pedestal(W - 205, 'rgba(255,40,20,0.3)');
  mkText('?', W - 205, 440, 260, 'gray');
  mkText('CPU', W - 205, 688, 46, 'gray');
}
function drawTile(character, i) {
  const r = tileRect(i), available = playable(character);
  ctx.fillStyle = '#0a0505';
  ctx.fillRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12);
  drawFaceRect(character, r.x, r.y, r.w, r.h, !available);
  ctx.fillStyle = verticalGradient(r.y, r.y + r.h, [[0.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.75)']]);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  const unavailable = character.enabled ? '🔒 LOCKED' : 'SOON';
  plainText(available ? character.name.toUpperCase() : unavailable, r.x + r.w / 2, r.y + r.h - 12, 13, available ? '#fff' : '#999');
  goldFrame(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 2, 3);
}
function drawCursor(i, color, label) {
  const r = tileRect(i), blink = (G.frame >> 3) % 2;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = blink ? color : '#fff';
  ctx.lineWidth = 5;
  ctx.strokeRect(r.x - 7, r.y - 7, r.w + 14, r.h + 14);
  ctx.restore();
  ctx.fillStyle = color;
  ctx.fillRect(r.x - 7, r.y - 26, 44, 20);
  plainText(label, r.x + 15, r.y - 16, 13, '#000');
}
function drawCharacterDetails(character, y) {
  const signature = signatureOf(character);
  plainText('★ ' + signature.name + '   ( L R R L )', W / 2, y + 60, 17, '#ffcc00');
  wrapText(signature.desc, W / 2, y + 86, 460, 19, 14, '#ddd');
  plainText('FATALITY: during FINISH HIM type the opponent\'s name', W / 2, y + 132, 13, '#ff6b5a', 'center', 'normal');
  plainText(signature.fatal, W / 2, y + 152, 13, '#ffab91', 'center', 'normal');
}
function drawInfoPanel(character) {
  const x = W / 2 - 250, y = 444;
  roundedBox(x, y, 500, 178, 6, 'rgba(0,0,0,0.65)');
  goldFrame(x, y, 500, 178, 6, 2.5);
  mkText(character.name.toUpperCase(), W / 2, y + 26, 34, 'gold');
  if (!character.enabled) {
    mkText('COMING SOON', W / 2, y + 80, 36, 'gray');
    plainText('Back after the 2-fighter test.', W / 2, y + 120, 15, '#aaa', 'center', 'normal');
  } else if (isLocked(character)) plainText('Win ' + (character.locked - totalWins) + ' more fights to unlock', W / 2, y + 80, 18, '#ff8a80');
  else drawCharacterDetails(character, y);
}
function renderSelect() {
  const choosing = SEL.phase === 'p1';
  ctx.drawImage(LAYERS.stone, 0, 0, W, H);
  mkText('CHOOSE YOUR FIGHTER', W / 2, 70, 66, 'gold');
  const status = choosing ? 'PLAYER 1' : SEL.phase === 'cpu' ? 'CPU IS CHOOSING...' : 'GET READY!';
  mkText(status, W / 2, 116, 24, choosing ? 'green' : 'red');
  if (SEL.left) drawPreview(SEL.left, 'L');
  if (SEL.right) drawPreview(SEL.right, 'R');
  else drawUnknownOpponent();
  plainText('PLAYER 1', 205, 160, 18, '#7dff9a');
  plainText('CPU', W - 205, 160, 18, '#ff6b5a');
  CHARS.forEach(drawTile);
  drawCursor(choosing ? SEL.cur : SEL.p1, '#3dff5a', 'P1');
  if (!choosing) drawCursor(SEL.cpuCur, '#ff2a2a', 'CPU');
  drawInfoPanel(CHARS[choosing ? SEL.cur : SEL.p1]);
  drawButton(SB.back, 'BACK', 24);
  plainText('Mouse: click a fighter   ·   Keys: A D W S / arrows + ENTER   ·   ESC: back', W / 2, 640, 13, 'rgba(255,220,180,0.75)', 'center', 'normal');
  drawEmbers();
}

// ============================================================
//  VS SCREEN
// ============================================================
const VS = { t: 0 };
function toVS() {
  G.scene = 'vs';
  VS.t = 0;
  sfx('gong');
  voice('vs', '');
}
function vsStep() {
  G.frame++;
  VS.t++;
  updateFire(7);
  updateEmbers(0.6);
  if (VS.t === 24) sfx('blast');
  const skipped = VS.t > 40 && (pressed.Enter || pressed.Space || pressed.Mouse0);
  if (VS.t > 170 || skipped) startMatch();
}
function fillHalf(x0, x1, from, to, points) {
  const gradient = ctx.createLinearGradient(x0, 0, x1, 0);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fill();
}
function drawVersusBackground() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  fillHalf(0, W / 2, '#2a0303', '#7a1208', [[0, 0], [W / 2 + 90, 0], [W / 2 - 90, H], [0, H]]);
  fillHalf(W / 2, W, '#08143a', '#020410', [[W / 2 + 90, 0], [W, 0], [W, H], [W / 2 - 90, H]]);
}
function drawLightning() {
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.shadowColor = '#9ad8ff';
  ctx.shadowBlur = 25;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 + 90, 0);
  for (let y = 0; y <= H; y += 40) ctx.lineTo(W / 2 + 90 - 180 * (y / H) + rnd(-12, 12), y);
  ctx.stroke();
  ctx.restore();
}
function drawPortrait(character, x) {
  const radius = 185, y = 320;
  ctx.save();
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 30;
  fillDot(x, y, radius + 10, '#000');
  ctx.restore();
  drawFaceCircle(character, x, y, radius);
  const gold = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  gold.addColorStop(0, '#ffe58a');
  gold.addColorStop(0.5, '#8a5a08');
  gold.addColorStop(1, '#ffd24a');
  circlePath(x, y, radius + 4);
  outline(gold, 12);
}
function drawVersusBadge(t) {
  if (t <= 20) return;
  const zoom = t < 30 ? 2.5 - 1.5 * ((t - 20) / 10) : 1 + Math.sin(t * 0.2) * 0.03;
  ctx.save();
  ctx.translate(W / 2 + rnd(-2, 2), 330 + rnd(-2, 2));
  ctx.scale(zoom, zoom);
  ctx.shadowColor = '#ff3a00';
  ctx.shadowBlur = 50;
  mkText('VS', 0, 0, 190, 'red');
  ctx.restore();
}
function renderVS() {
  const t = VS.t, player = CHARS[SEL.p1], opponent = CHARS[SEL.cpu];
  const slide = Math.pow(1 - Math.min(1, t / 22), 3);
  const leftX = 330 - slide * 600, rightX = W - 330 + slide * 600;
  drawVersusBackground();
  drawFire();
  drawLightning();
  drawPortrait(player, leftX);
  drawPortrait(opponent, rightX);
  mkText(player.name.toUpperCase(), leftX, 580, 64, 'gold');
  mkText(opponent.name.toUpperCase(), rightX, 580, 64, 'red');
  plainText('★ ' + signatureOf(player).name, leftX, 630, 16, '#ffcc00');
  plainText('★ ' + signatureOf(opponent).name, rightX, 630, 16, '#ff8a65');
  drawVersusBadge(t);
  drawEmbers();
  if (t > 40) plainText('click to skip', W / 2, 700, 12, 'rgba(255,255,255,0.4)', 'center', 'normal');
}
