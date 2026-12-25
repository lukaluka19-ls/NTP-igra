// Health, guard, meter, timer and combo counters.

import { SEL } from '../../state/selectionState.js';
import { W } from '../../../shared/constants/screen.js';
import { MAX_HP, METER_MAX, GUARD_MAX, SIGNATURE_COST, SUPER_COST, BURST_COST, BOOSTS } from '../../constants/fighter.js';
import { clamp } from '../../../shared/utils/math.js';
import { ctx } from '../../../shared/utils/context.js';
import { circlePath, outline, roundedBox, verticalGradient, fillDot } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { signatureOf, superOf } from '../fighters/signatures/registry.js';
import { drawBowl } from '../props/liveProps.js';
import { TITLE_FONT, mkText, plainText } from '../../../shared/utils/text.js';
import { goldFrame } from './widgets.js';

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
    ctx.font = `${radius * 1.1}px ${TITLE_FONT}`;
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

function drawWinCoins(f, x, side) {
  for (let i = 0; i < 2; i++) drawCoin(x + side * (222 + i * 30), 79, 11, G.wins[f.idx] > i);
}

// blue, turning red when one or two more blocks would break it
function drawGuardRow(f, x, right) {
  const fraction = f.guardMeter / GUARD_MAX;
  smallBar(x, 75, 200, 8, fraction, right, fraction < 0.35 ? '#ff3b30' : '#4fc3f7');
}

function drawCorbaRow(f, x, side, align) {
  if (!f.healUsed) drawBowl(x + side * 14, 104, 0.5, G.frame);
  const label = f.healUsed ? 'CORBA USED' : (f.local ? 'E · CORBA +25%' : 'CORBA');
  plainText(label, x + side * 34, 104, 13, f.healUsed ? '#777' : '#7dff9a', align);
}

// what a meter this full buys, and how to ask for it
function meterLabel(f) {
  const name = signatureOf(f.char).name, keys = text => f.local ? '  ·  ' + text : '';
  if (f.meter >= SUPER_COST) return ['★★ ' + superOf(f.char).name + keys('R L L R'), '#ff7043'];
  if (f.meter >= SIGNATURE_COST) return ['★ ' + name + keys('L R R L'), '#ffcc00'];
  return [name, '#888'];
}

function drawMeterRow(f, x, side, right, align) {
  const [label, color] = meterLabel(f);
  smallBar(x, 121, 200, 8, f.meter / METER_MAX, right, color === '#888' ? '#8a6a20' : color);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + side * 200 * SIGNATURE_COST / METER_MAX - 1, 119, 2, 12);
  plainText(label, x, 141, 12, color, align);
  if (f.meter >= BURST_COST) plainText(f.local ? 'Q · BREAK' : 'BREAK', x + side * 210, 125, 11, '#7fd8ff', align);
}

function infoRow(f, right) {
  const x = right ? W - 60 : 60, align = right ? 'right' : 'left', side = right ? -1 : 1;
  drawWinCoins(f, x, side);
  drawGuardRow(f, x, right);
  drawCorbaRow(f, x, side, align);
  drawMeterRow(f, x, side, right, align);
  const boost = BOOSTS[f.boost];
  if (f.buff > 0) plainText(boost.label + ' ' + Math.ceil(f.buff / 60) + 's', x, 158, 12, boost.color, align);
  if (f.doom > 0) plainText('WIN IN ' + Math.ceil(f.doom / 60) + 's OR DIE', x, 174, 13, '#ff1744', align);
}

function drawTimer() {
  const finishing = G.phase === 'finish';
  roundedBox(592, 14, 96, 70, 6, '#0a0505');
  goldFrame(592, 14, 96, 70, 6, 3);
  const seconds = Math.ceil((finishing ? G.finishT : G.time) / 60);
  mkText(G.training ? '∞' : String(seconds), 640, 46, 50, G.time < 600 || finishing ? 'red' : 'gold');
  plainText(G.training ? 'TRAINING' : 'ROUND ' + G.round, 640, 74, 11, '#d4af37');
}

function drawComboCounter(combo, i) {
  if (!combo || combo.t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, combo.t / 20);
  mkText(combo.n + ' HIT COMBO', i === 0 ? 70 : W - 70, 210, 40, 'gold', i === 0 ? 'left' : 'right');
  ctx.restore();
}

export function drawHUD() {
  const [a, b] = G.fighters;
  mkBar(60, 26, 500, 34, a, false);
  mkBar(W - 560, 26, 500, 34, b, true);
  drawTimer();
  infoRow(a, false);
  infoRow(b, true);
  plainText(SEL.online ? 'P: help   ·   Esc: leave' : 'P: pause / help   ·   Esc: fighter select', 640, 100, 11, 'rgba(255,255,255,0.45)');
  G.combos.forEach(drawComboCounter);
}
