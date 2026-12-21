// Debris when a projectile lands.

import { GROUND } from '../../constants/game.js';
import { rnd, pickRandom } from '../../utils/math.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { TOKENS, puffDust, ring, sparks } from '../effects/particles.js';

// ---------- debris ----------
function plate(x, y, vx, vy, rot, vr, w, h, life, color) {
  G.effects.push({ type: 'plate', x, y, vx, vy, rot, vr, w, h, life, max: life, color });
}

function smashTable(p, y) {
  sfx('crash');
  G.shake = Math.max(G.shake, 18);
  puffDust(14, p.x, 80);
  for (let i = 0; i < 12; i++) plate(p.x + rnd(-60, 60), y - 20, rnd(-8, 8), rnd(-12, -4), rnd(0, 3), rnd(-0.4, 0.4), rnd(14, 40), rnd(5, 9), 80, i % 3 ? '#6d4524' : '#1f8a3a');
  for (let i = 0; i < 6; i++) G.effects.push({ type: 'ball', x: p.x + rnd(-30, 30), y: y - 30, vx: rnd(-9, 9), vy: rnd(-14, -6), life: 150, max: 150 });
}

function smashHeavy(p, y) {
  sfx(p.kind === 'barbell' ? 'thud' : 'crash');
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

function bounceBall(p) {
  sfx('kickball');
  G.effects.push({ type: 'ball', x: p.x, y: p.y, vx: -p.vx * 0.3, vy: -9, life: 120, max: 120 });
}

function burstMind(p) {
  sparks([p.x, p.y], '#d9a6ff', 24, 9);
  for (let i = 0; i < 3; i++) ring([p.x, p.y], 10, 6 + i * 4, 22, '#c77dff');
}

const IMPACTS = {
  table: smashTable, chair: smashHeavy, barbell: smashHeavy, book: scatterPages, swarm: burstSwarm,
  pumpkin: p => splatPumpkin(p.x, p.y, 14), football: bounceBall, psychic: burstMind,
};
export function projImpact(p) { IMPACTS[p.kind](p, Math.min(p.y, GROUND)); }
