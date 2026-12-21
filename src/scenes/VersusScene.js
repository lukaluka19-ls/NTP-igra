// VS screen before a match.

import { W, H } from '../constants/game.js';
import { rnd } from '../utils/math.js';
import { ctx } from '../utils/context.js';
import { circlePath, outline, fillDot } from '../utils/canvas.js';
import { G } from '../state/gameState.js';
import { pressed } from '../engine/InputHandler.js';
import { sfx } from '../engine/soundHandler.js';
import { voice } from '../engine/voiceHandler.js';
import { CHARS } from '../entities/fighters/roster.js';
import { drawFaceCircle } from '../entities/fighters/portraits.js';
import { signatureOf } from '../entities/fighters/signatures/registry.js';
import { updateEmbers, drawEmbers, updateFire, drawFire } from '../entities/stage/ambience.js';
import { mkText, plainText } from '../entities/overlays/text.js';
import { registerScene, changeScene } from './registry.js';
import { SEL } from '../state/selectionState.js';

const VS = { t: 0 };

function enterVersus() {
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
  if (VS.t > 170 || skipped) changeScene('fight');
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

registerScene('vs', { enter: enterVersus, update: vsStep, render: renderVS });
