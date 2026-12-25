// Embers, fog and rising fire.

import { W, H } from '../../../shared/constants/screen.js';
import { rnd } from '../../../shared/utils/math.js';
import { ctx } from '../../../shared/utils/context.js';
import { G } from '../../state/gameState.js';
import { LAYERS } from './layers.js';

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

export function updateEmbers(rate = 0.35) {
  if (Math.random() < rate) EMBERS.push({ x: rnd(0, W), y: H + 5, vx: rnd(-0.5, 0.5), vy: rnd(-2.2, -0.7), life: rnd(140, 300) | 0, s: rnd(1, 2.8), ph: rnd(0, 6) });
  EMBERS.forEach(moveEmber);
  removeDead(EMBERS, e => e.life <= 0 || e.y < -10);
}

export function drawEmbers() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of EMBERS) {
    ctx.globalAlpha = Math.min(1, e.life / 60) * 0.9;
    ctx.drawImage(LAYERS.flame, e.x - e.s * 3, e.y - e.s * 3, e.s * 6, e.s * 6);
  }
  ctx.restore();
}

export function drawFog() {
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

export function updateFire(count) {
  for (let i = 0; i < count; i++) FIRE.push({ x: rnd(-40, W + 40), y: H + 30, vx: rnd(-0.6, 0.6), vy: rnd(-5, -2), life: rnd(30, 70) | 0, max: 70, s: rnd(30, 80) });
  FIRE.forEach(moveFire);
  removeDead(FIRE, f => f.life <= 0);
}

export function drawFire() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of FIRE) {
    ctx.globalAlpha = Math.min(1, f.life / 40) * 0.5;
    ctx.drawImage(LAYERS.flame, f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
  }
  ctx.restore();
}
