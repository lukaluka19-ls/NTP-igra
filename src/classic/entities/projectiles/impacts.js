// Debris when a projectile lands.

import { GROUND } from '../../constants/stage.js';
import { rnd, pickRandom } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { TOKENS, puffDust, ring, sparks } from '../effects/particles.js';

// ---------- debris ----------
function plate(x, y, vx, vy, rot, vr, w, h, life, color) {
  G.effects.push({ type: 'plate', x, y, vx, vy, rot, vr, w, h, life, max: life, color });
}

function smashHeavy(p, y) {
  sfx('crash');
  G.shake = Math.max(G.shake, 14);
  puffDust(12, p.x, 50);
  for (let i = 0; i < 8; i++) plate(p.x, y - 10, rnd(-7, 7), rnd(-10, -3), 0, rnd(-0.4, 0.4), rnd(6, 18), rnd(5, 10), 60, '#2b2b2b');
}

function scatterPages(p) {
  for (let i = 0; i < 10; i++) plate(p.x, p.y, rnd(-6, 6), rnd(-8, -2), 0, rnd(-0.3, 0.3), 14, 18, 60, '#f4ecd8');
}

function burstSwarm(p) {
  for (let i = 0; i < 20; i++) G.effects.push({ type: 'tok', x: p.x, y: p.y, vx: rnd(-6, 6), vy: rnd(-6, 3), life: 30, max: 30, text: pickRandom(TOKENS), color: '#e8875b' });
}
export function splatPumpkin(x, y, count) {
  sfx('squish');
  sfx('thud');
  for (let i = 0; i < count; i++) plate(x + rnd(-20, 20), y - 10, rnd(-9, 9), rnd(-12, -3), rnd(0, 6), rnd(-0.4, 0.4), rnd(8, 22), rnd(6, 14), 90, i % 4 ? '#f08a1c' : '#f6e3b4');
}

export function splatGlue(x, y, count) {
  sfx('squish');
  for (let i = 0; i < count; i++) plate(x + rnd(-14, 14), y + rnd(-10, 10), rnd(-7, 7), rnd(-9, -1), 0, rnd(-0.2, 0.2), rnd(6, 16), rnd(5, 11), 70, i % 3 ? '#f4f1e4' : '#ffffff');
}

function crackEgg(p, y) {
  sfx('squish');
  for (let i = 0; i < 16; i++) plate(p.x + rnd(-10, 10), y - 10, rnd(-7, 7), rnd(-10, -2), 0, rnd(-0.3, 0.3), rnd(5, 14), rnd(4, 10), 70, i % 3 ? '#ffc107' : '#fffaf0');
}

function scatterTicket(p) {
  for (let i = 0; i < 6; i++) plate(p.x, p.y, rnd(-5, 5), rnd(-7, -2), 0, rnd(-0.4, 0.4), 12, 9, 50, i % 2 ? '#ffffff' : '#0078d4');
}

function bounceBall(p) {
  sfx('kickball');
  G.effects.push({ type: 'ball', x: p.x, y: p.y, vx: -p.vx * 0.3, vy: -9, life: 120, max: 120 });
}

function burstMind(p) {
  sparks([p.x, p.y], '#d9a6ff', 24, 9);
  for (let i = 0; i < 3; i++) ring([p.x, p.y], 10, 6 + i * 4, 22, '#c77dff');
}

function splashPoison(p) {
  sfx('squish');
  sparks([p.x, p.y], '#9cff3a', 20, 8);
  for (let i = 0; i < 16; i++) G.effects.push({ type: 'bubble', x: p.x, y: p.y, vx: rnd(-5, 5), vy: rnd(-5, 2), life: 30, max: 30, size: rnd(4, 10) });
}

function shredBill(p) {
  sfx('crash');
  for (let i = 0; i < 16; i++) plate(p.x, p.y, rnd(-8, 8), rnd(-9, -2), rnd(0, 6), rnd(-0.4, 0.4), rnd(10, 20), rnd(7, 12), 70, i % 3 ? '#b9a3cf' : '#a9c79a');
}

const IMPACTS = {
  chair: smashHeavy, book: scatterPages, swarm: burstSwarm,
  pumpkin: p => splatPumpkin(p.x, p.y, 14), football: bounceBall, psychic: burstMind,
  superglue: p => splatGlue(p.x, p.y, 34),
  ticket: scatterTicket, riff: p => sparks([p.x, p.y], '#ffd54f', 20, 8), egg: crackEgg,
  poison: splashPoison, bill: shredBill,
  history: scatterPages, pumpkinhat: p => splatPumpkin(p.x, p.y, 10), header: bounceBall,
};
export function projImpact(p) { IMPACTS[p.kind](p, Math.min(p.y, GROUND)); }
