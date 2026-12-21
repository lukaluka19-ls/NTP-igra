'use strict';
// ============================================================
//  HUD + TEXT  (Mortal Kombat style: green bars, gold frames, 3D letters)
// ============================================================
const FONT = 'Impact, Haettenschweiler, "Arial Black", sans-serif';
const TEXT_STYLES = {
  gold:  ['#fff7c2', '#ffd21f', '#e07a00', '#7a2400'],
  red:   ['#ffe08a', '#ff7a1a', '#e01b00', '#5a0000'],
  blood: ['#ff8080', '#e00000', '#9a0000', '#3a0000'],
  green: ['#e0ffe0', '#7dff9a', '#1fbf4a', '#0a5a1a'],
  white: ['#ffffff', '#f0f0f0', '#c8c8c8', '#808080'],
  gray:  ['#bbbbbb', '#888888', '#666666', '#333333'],
};
const TEXT_DEPTH_COLORS = { blood: '#2a0000', green: '#002a0a' };

function paintTitleText(b, text, x, y, size, style, font) {
  b.font = font;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.lineJoin = 'round';
  const depth = Math.max(2, size / 16) | 0;
  b.fillStyle = TEXT_DEPTH_COLORS[style] || '#2a0c00';
  for (let i = depth; i > 0; i--) b.fillText(text, x + i * 0.5, y + i);
  b.lineWidth = Math.max(3, size / 9);
  b.strokeStyle = '#000';
  b.strokeText(text, x, y);
  const gradient = b.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  TEXT_STYLES[style].forEach((color, i) => gradient.addColorStop([0, 0.35, 0.65, 1][i], color));
  b.fillStyle = gradient;
  b.fillText(text, x, y);
}
function mkText(text, x, y, size, style = 'gold', align = 'center') {
  const font = `${size}px ${FONT}`;
  const margin = Math.ceil(Math.max(3, size / 9) + Math.max(2, size / 16));
  const sprite = cachedSprite(`3d|${size}|${style}|${text}`, () => textSprite(text, font, size, margin, (b, cx, cy) => paintTitleText(b, text, cx, cy, size, style, font)));
  drawTextSprite(sprite, x, y, align);
}
function paintPlainText(b, text, x, y, color, font) {
  b.font = font;
  b.textAlign = 'center';
  b.textBaseline = 'middle';
  b.lineWidth = 3;
  b.strokeStyle = 'rgba(0,0,0,0.8)';
  b.strokeText(text, x, y);
  b.fillStyle = color;
  b.fillText(text, x, y);
}
const plainFont = (size, weight) => `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
function plainText(text, x, y, size, color = '#ddd', align = 'center', weight = 'bold') {
  const font = plainFont(size, weight);
  const sprite = cachedSprite(`2d|${font}|${color}|${text}`, () => textSprite(text, font, size, 4, (b, cx, cy) => paintPlainText(b, text, cx, cy, color, font)));
  drawTextSprite(sprite, x, y, align);
}
function wrapText(text, x, y, maxWidth, lineHeight, size, color) {
  measureCtx.font = plainFont(size, 'normal');
  const lines = [''];
  for (const word of text.split(' ')) {
    const current = lines[lines.length - 1];
    const candidate = current ? current + ' ' + word : word;
    if (measureCtx.measureText(candidate).width > maxWidth && current) lines.push(word);
    else lines[lines.length - 1] = candidate;
  }
  lines.filter(Boolean).forEach((line, i) => plainText(line, x, y + i * lineHeight, size, color, 'center', 'normal'));
}

function goldFrame(x, y, w, h, radius = 4, width = 3) {
  const gold = verticalGradient(y, y + h, [[0, '#ffe58a'], [0.5, '#b8860b'], [1, '#5a3a05']]);
  roundedBox(x, y, w, h, radius);
  outline(gold, width);
}
function drawButton(box, label, size = 26, primary = false) {
  const hovered = hitBox(box);
  if (hovered) G.hover = true;
  ctx.save();
  if (primary) {
    ctx.shadowColor = '#ff4a00';
    ctx.shadowBlur = hovered ? 40 : 26;
  }
  const fill = verticalGradient(box.y, box.y + box.h, [[0, hovered ? '#6a2a10' : '#3e1a0c'], [1, hovered ? '#2a0a02' : '#120502']]);
  roundedBox(box.x, box.y, box.w, box.h, 6, fill);
  ctx.restore();
  goldFrame(box.x, box.y, box.w, box.h, 6, primary ? 4 : 2.5);
  mkText(label, box.x + box.w / 2, box.y + box.h / 2 + 2, size, hovered ? 'red' : 'gold');
}

// ---------- health bars ----------
function healthFill(y, height, low) {
  const pulse = low ? (Math.sin(G.frame * 0.3) + 1) / 2 : 0;
  const top = low ? `rgb(255,${200 - pulse * 120},120)` : '#b6ff9e';
  return verticalGradient(y, y + height, [[0, top], [0.45, low ? '#e8a000' : '#2fd12f'], [1, low ? '#8a3a00' : '#0a6e0a']]);
}
// a bar that empties towards its own side of the screen
function fillBar(x, y, w, h, fraction, right, style) {
  const width = w * clamp(fraction, 0, 1);
  ctx.fillStyle = style;
  ctx.fillRect(right ? x + w - width : x, y, width, h);
}
function mkBar(x, y, w, h, f, right) {
  roundedBox(x - 5, y - 5, w + 10, h + 10, 4, '#080404');
  goldFrame(x - 5, y - 5, w + 10, h + 10, 4, 3);
  ctx.fillStyle = '#7a0000';
  ctx.fillRect(x, y, w, h);
  fillBar(x, y, w, h, f.dispHp / MAX_HP, right, '#ff5a3c');
  fillBar(x, y, w, h, f.hp / MAX_HP, right, healthFill(y, h, f.hp / MAX_HP < 0.25));
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y + 2, w, h * 0.28);
  mkText(f.char.name.toUpperCase(), right ? x + w - 12 : x + 12, y + h / 2 + 1, 24, 'white', right ? 'right' : 'left');
}
function drawCoin(x, y, radius, won) {
  ctx.save();
  fillDot(x, y, radius + 2.5, '#000');
  if (won) {
    const gradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 1, x, y, radius);
    gradient.addColorStop(0, '#fff6c0');
    gradient.addColorStop(0.5, '#f0b800');
    gradient.addColorStop(1, '#7a4a00');
    fillDot(x, y, radius, gradient);
    circlePath(x, y, radius * 0.72);
    outline('#5a3300', 1.5);
    ctx.fillStyle = '#5a3300';
    ctx.font = `${radius * 1.1}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', x, y + 1);
  } else {
    fillDot(x, y, radius, '#1b1414');
    outline('#6a5530', 2);
  }
  ctx.restore();
}

// ---------- the row under each health bar ----------
function smallBar(x, y, w, h, fraction, right, style) {
  const left = right ? x - w : x;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(left, y, w, h);
  fillBar(left, y, w, h, fraction, right, style);
}
function drawArmorRow(f, x, side, right) {
  const steel = verticalGradient(76, 82, [[0, '#f2f5f8'], [1, '#6b757f']]);
  smallBar(x, 76, 200, 6, f.armor / MAX_ARMOR, right, steel);
  for (let i = 0; i < 2; i++) drawCoin(x + side * (222 + i * 30), 79, 11, G.wins[f.idx] > i);
}
function drawCorbaRow(f, x, side, align) {
  if (!f.healUsed) drawBowl(x + side * 14, 104, 0.5, G.frame);
  const label = f.healUsed ? 'CORBA USED' : (f.cpu ? 'CORBA' : 'E · CORBA +25%');
  plainText(label, x + side * 34, 104, 13, f.healUsed ? '#777' : '#7dff9a', align);
}
function drawSignatureRow(f, x, right, align) {
  const ready = f.sigCd === 0;
  smallBar(x, 122, 130, 5, 1 - f.sigCd / SIG_CD, right, ready ? '#ffcc00' : '#8a6a20');
  const label = (ready ? '★ ' : '') + signatureOf(f.char).name + (ready && !f.cpu ? '  ·  L R R L' : '');
  plainText(label, x, 139, 12, ready ? '#ffcc00' : '#888', align);
}
function infoRow(f, right) {
  const x = right ? W - 60 : 60, align = right ? 'right' : 'left', side = right ? -1 : 1;
  drawArmorRow(f, x, side, right);
  drawCorbaRow(f, x, side, align);
  drawSignatureRow(f, x, right, align);
  if (f.buff > 0) plainText('BEER POWER ' + Math.ceil(f.buff / 60) + 's', x, 156, 12, '#ff7043', align);
}
function drawTimer() {
  const finishing = G.phase === 'finish';
  roundedBox(592, 14, 96, 70, 6, '#0a0505');
  goldFrame(592, 14, 96, 70, 6, 3);
  const seconds = Math.ceil((finishing ? G.finishT : G.time) / 60);
  mkText(String(seconds), 640, 46, 50, G.time < 600 || finishing ? 'red' : 'gold');
  plainText('ROUND ' + G.round, 640, 74, 11, '#d4af37');
}
function drawComboCounter(combo, i) {
  if (!combo || combo.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, combo.t / 20);
  mkText(combo.n + ' HIT COMBO', i === 0 ? 70 : W - 70, 210, 40, 'gold', i === 0 ? 'left' : 'right');
  ctx.restore();
}
function drawHUD() {
  const [a, b] = G.fighters;
  mkBar(60, 26, 500, 34, a, false);
  mkBar(W - 560, 26, 500, 34, b, true);
  drawTimer();
  infoRow(a, false);
  infoRow(b, true);
  plainText('P: pause / help   ·   Esc: fighter select', 640, 100, 11, 'rgba(255,255,255,0.45)');
  G.combos.forEach(drawComboCounter);
}

// ---------- big announcements ----------
function drawBloodDrips(banner, size) {
  ctx.font = `${size}px ${FONT}`;
  const width = ctx.measureText(banner.text).width;
  SEED = 99;
  for (let i = 0; i < 14; i++) {
    const x = -width / 2 + seededRange(0.05, 0.95) * width;
    const length = Math.min(banner.t * seededRange(0.4, 1.4), seededRange(30, 110)), thickness = seededRange(4, 9);
    ctx.fillStyle = '#8a0000';
    ctx.fillRect(x - thickness / 2, size * 0.25, thickness, length);
    fillDot(x, size * 0.25 + length, thickness * 0.75, '#8a0000');
  }
}
function drawMatchOver() {
  if (G.newUnlock) mkText('NEW FIGHTER UNLOCKED: ' + G.newUnlock.toUpperCase(), 0, 150, 34, 'red');
  if (G.phaseT > 30) plainText('CLICK or ENTER: rematch     ESC: choose fighter', 0, 200, 20, '#fff');
}
function drawBanner() {
  const banner = G.banner;
  if (!banner || (!banner.stay && banner.t > 110)) return;
  const zoom = banner.t < 10 ? 2.2 - 1.2 * (banner.t / 10) : 1;
  ctx.save();
  ctx.translate(W / 2, H / 2 - 70);
  ctx.scale(zoom, zoom);
  if (banner.style === 'red' || banner.style === 'blood') ctx.translate(rnd(-1.5, 1.5), rnd(-1.5, 1.5));
  const size = banner.big ? 124 : 92;
  if (banner.style === 'blood') drawBloodDrips(banner, size);
  mkText(banner.text, 0, 0, size, banner.style || 'gold');
  if (banner.sub) mkText(banner.sub, 0, 96, 46, banner.sub === 'FATALITY' ? 'blood' : 'red');
  if (G.phase === 'over') drawMatchOver();
  ctx.restore();
}

// ---------- FINISH HIM panel ----------
function drawLetterBox(letter, x, typed) {
  ctx.fillStyle = typed ? 'rgba(160,0,0,0.85)' : 'rgba(40,20,20,0.9)';
  ctx.fillRect(x + 4, 572, 50, 58);
  ctx.strokeStyle = typed ? '#ffcc00' : '#5a4630';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, 572, 50, 58);
  mkText(letter, x + 29, 602, 40, typed ? 'gold' : 'gray');
}
function drawNameBoxes(loser) {
  const name = loser.char.key.toUpperCase(), progress = matchProgress(G.typed, loser.char.key);
  const left = W / 2 - (name.length * 58) / 2;
  [...name].forEach((letter, i) => drawLetterBox(letter, left + i * 58, i < progress));
}
function drawFinishUI() {
  if (G.phase !== 'finish' || G.phaseT < 30) return;
  const finisher = G.fighters[G.finisher], loser = G.fighters[1 - G.finisher];
  roundedBox(W / 2 - 330, 520, 660, 150, 8, 'rgba(0,0,0,0.72)');
  goldFrame(W / 2 - 330, 520, 660, 150, 8, 3);
  mkText(finisher.cpu ? 'CPU IS TYPING YOUR NAME...' : 'TYPE HIS NAME FOR A FATALITY', W / 2, 548, 28, 'red');
  drawNameBoxes(loser);
  const hint = finisher.cpu ? 'Too late...' : 'or just hit him for a normal finish  ·  ' + Math.ceil(G.finishT / 60) + 's';
  plainText(hint, W / 2, 650, 14, '#ccc');
}
