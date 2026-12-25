// Particle factories and motion.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { rnd, pickRandom } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';

const MAX_EFFECTS = 800, MAX_DECALS = 90;
export const TOKENS = ['token', 'tok', 'claude', '</>', '{ }', 'AI', '✱', '0x1F', 'prompt', '∑', '<|>', 'ctx'];

export function popText(x, y, text, size = 44, style = 'gold', life = 60) {
  G.effects.push({ type: 'text', x, y, text, size, style, life, max: life });
}

export function ring(point, r, vr, life, color) {
  G.effects.push({ type: 'ring', x: point[0], y: point[1], r, vr, life, max: life, color });
}

export function sparks(point, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = rnd(0, TAU), velocity = rnd(speed * 0.3, speed);
    G.effects.push({ type: 'spark', x: point[0], y: point[1], vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: rnd(12, 24) | 0, max: 24, color, size: rnd(2, 4.5) });
  }
}

export function bleed(point, count, dirX) {
  for (let i = 0; i < count; i++) {
    G.effects.push({ type: 'blood', x: point[0], y: point[1], vx: dirX * rnd(1, 7) + rnd(-2, 2), vy: rnd(-8, -1), fy: rnd(-4, 16), life: 120, max: 120, size: rnd(2.5, 5) });
  }
}

export function showerConfetti(x) {
  const colors = ['#ff1744', '#ffea00', '#00e676', '#2979ff', '#ffffff', '#ff9100'];
  for (let i = 0; i < 120; i++) {
    G.effects.push({ type: 'confetti', x: x + rnd(-200, 200), y: GROUND - rnd(200, 500), vx: rnd(-6, 6), vy: rnd(-9, -2), rot: rnd(0, 6), vr: rnd(-0.3, 0.3), life: 220, max: 220, color: colors[i % colors.length] });
  }
}

export function sweat(point, dirX) {
  for (let i = 0; i < 7; i++) {
    G.effects.push({ type: 'sweat', x: point[0], y: point[1], vx: dirX * rnd(1, 5), vy: rnd(-5, -1), life: 26, max: 26, size: rnd(1.5, 3) });
  }
}

export function dust(x, y) {
  return { type: 'dust', x, y, vx: rnd(-2, 2), vy: rnd(-2.5, -0.5), life: 30, max: 30, size: rnd(6, 14) };
}

export function puffDust(count, x, spread) {
  for (let i = 0; i < count; i++) G.effects.push(dust(x + rnd(-spread, spread), GROUND));
}

export function aura(fighter) {
  const box = fighter.hurtbox();
  return { type: 'flame', x: rnd(box.x0, box.x1), y: rnd(box.y0 + 40, box.y1), vx: rnd(-0.5, 0.5), vy: rnd(-3, -1.5), life: 26, max: 26, size: rnd(6, 12) };
}

export function healBit(fighter) {
  const box = fighter.hurtbox();
  return { type: 'plus', x: rnd(box.x0, box.x1), y: rnd(box.y0 + 30, box.y1), vx: rnd(-0.4, 0.4), vy: rnd(-2.5, -1.2), life: 36, max: 36, size: rnd(5, 9) };
}

export function tokenBit(fighter) {
  const box = fighter.hurtbox();
  return { type: 'tok', x: rnd(box.x0, box.x1), y: rnd(box.y0, box.y1), vx: rnd(-1, 1), vy: rnd(-2.2, -0.6), life: 34, max: 34, text: pickRandom(TOKENS), color: Math.random() < 0.75 ? '#e8875b' : '#ffffff' };
}

export function poisonBit(fighter) {
  const box = fighter.hurtbox();
  return { type: 'bubble', x: rnd(box.x0, box.x1), y: rnd(box.y0, box.y1), vx: rnd(-0.6, 0.6), vy: rnd(-2.2, -0.8), life: 34, max: 34, size: rnd(3, 8) };
}

// ---------- motion per particle type ----------
function drift(e) { e.x += e.vx; e.y += e.vy; }
function fall(e, gravity) { drift(e); e.vy += gravity; }

function bounceOnFloor(e, floor, restitution, friction) {
  if (e.y > floor) { e.y = floor; e.vy *= restitution; e.vx *= friction; }
}

function landBlood(e) {
  if (e.y < GROUND + e.fy || e.vy <= 0) return;
  e.life = 0;
  if (G.decals.length < MAX_DECALS) G.decals.push({ x: e.x, dy: e.fy, r: rnd(3, 9), a: 0.85 });
}

const EFFECT_MOTION = {
  spark: e => { fall(e, 0.35); e.vx *= 0.94; },
  dust: e => { drift(e); e.size += 0.4; },
  ring: e => { e.r += e.vr; e.vr *= 0.9; },
  text: e => { e.y -= 0.4; },
  plate: e => { fall(e, 0.5); e.rot += e.vr; bounceOnFloor(e, GROUND, -0.3, 0.7); },
  blood: e => { fall(e, 0.45); e.vx *= 0.98; landBlood(e); },
  sweat: e => fall(e, 0.3),
  ball: e => { fall(e, 0.5); e.rot = (e.rot || 0) + e.vx * 0.1; bounceOnFloor(e, GROUND - 9, -0.6, 0.85); },
  confetti: e => { drift(e); e.vy = Math.min(e.vy + 0.1, 2.4); e.vx *= 0.99; e.rot += e.vr; },
  tok: drift,
  bubble: drift,
  flame: drift,
  plus: drift,
};

function moveEffect(effect) {
  effect.life--;
  EFFECT_MOTION[effect.type](effect);
}

function fadeDecals() {
  for (const decal of G.decals) decal.a -= 0.0012;
  G.decals = G.decals.filter(decal => decal.a > 0);
}

export function updateEffects() {
  G.effects.forEach(moveEffect);
  G.effects = G.effects.filter(effect => effect.life > 0);
  if (G.effects.length > MAX_EFFECTS) G.effects.splice(0, G.effects.length - MAX_EFFECTS);
  fadeDecals();
}
