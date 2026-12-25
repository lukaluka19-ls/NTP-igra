// Animated props and whatever a fighter is holding.

import { TAU } from '../../../shared/constants/screen.js';
import { ctx } from '../../../shared/utils/context.js';
import { cachedSprite, textSprite, drawTextSprite, drawGlow } from '../../../shared/utils/cache.js';
import { outline, verticalGradient, beginProp } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { abilityOf, signatureOf, superOf } from '../fighters/signatures/registry.js';
import { TOKENS } from '../effects/particles.js';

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

export function drawToken(text, color, x, y) {
  const sprite = cachedSprite(`tok|${text}|${color}`, () => textSprite(text, '900 13px Consolas, monospace', 13, 4, (context, cx, cy) => paintToken(context, cx, cy, text, color)));
  drawTextSprite(sprite, x, y, 'center');
}

export function drawSwarm(x, y, count, spread) {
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

// ---------- psychic wave ----------
export function drawPsychicWave(x, y, t, dir) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(x, y, 85, 85, 'rgba(190,90,255,0.65)', 'rgba(80,0,160,0)');
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const r = 18 + ((t * 2 + i * 16) % 48);
    ctx.strokeStyle = `rgba(225,170,255,${1 - r / 70})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x - dir * r * 0.6, y, r, -0.9, 0.9);
    if (dir < 0) ctx.arc(x - dir * r * 0.6, y, r, Math.PI - 0.9, Math.PI + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Kofi's guitar riff: notes riding sound waves ----------
export function drawNote(x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 4.5, -0.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(4, -20, 2.5, 20);
  ctx.beginPath();
  ctx.moveTo(6.5, -20);
  ctx.quadraticCurveTo(14, -14, 11, -6);
  ctx.quadraticCurveTo(11, -12, 6.5, -14);
  ctx.fill();
  ctx.restore();
}

const NOTE_COLORS = ['#ffd54f', '#ff8a65', '#81d4fa', '#ce93d8'];
export function drawRiff(x, y, t, dir) {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const r = 14 + ((t * 2 + i * 14) % 42);
    ctx.strokeStyle = `rgba(255,224,130,${1 - r / 60})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x - dir * r * 0.7, y, r, dir > 0 ? -0.8 : Math.PI - 0.8, dir > 0 ? 0.8 : Math.PI + 0.8);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    const along = ((t * 0.05) + i / 4) % 1;
    drawNote(x - dir * along * 70, y + Math.sin(t * 0.3 + i * 1.7) * 26, 1.1 - along * 0.4, NOTE_COLORS[i]);
  }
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

export function drawBowl(x, y, s, t) {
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
  return { front, rear, mid: [(front[0] + rear[0]) / 2, Math.min(front[1], rear[1])] };
}

export function drawProps(f) {
  if (f.state === 'sig') abilityOf(f).drawProp?.(f, handPositions(f));
}

export function drawLingering(f) {
  signatureOf(f.char).drawLingering?.(f);
  superOf(f.char).drawLingering?.(f);
}

// what a move leaves on top of the fighters, as the super glue does
export function drawLingeringOver(f) {
  signatureOf(f.char).drawOver?.(f);
  superOf(f.char).drawOver?.(f);
}

export function drawFighterFX(f) {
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
