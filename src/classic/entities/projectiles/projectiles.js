// Spawning and moving thrown things.

import { GROUND, STAGE_W } from '../../constants/stage.js';
import { PROJ, SWARM_HEIGHT, TWO_HANDED, LAUNCH_POINT, BALL } from '../../constants/moves.js';
import { rnd, pickRandom } from '../../../shared/utils/math.js';
import { G } from '../../state/gameState.js';
import { tryHit } from '../../engine/combat.js';
import { projImpact } from './impacts.js';
import { updateBall } from './liveBall.js';
import { TOKENS } from '../effects/particles.js';

function spawnPoint(fighter, kind) {
  if (kind in LAUNCH_POINT) return fighter.limbWorld(LAUNCH_POINT[kind]);
  if (!(kind in TWO_HANDED)) return fighter.limbWorld('fHand');
  const front = fighter.limbWorld('fHand'), rear = fighter.limbWorld('rHand');
  return [(front[0] + rear[0]) / 2, Math.min(front[1], rear[1]) - TWO_HANDED[kind]];
}

// it starts on the floor at the kicker's feet; a new ball replaces the old one
function spawnBall(fighter, kind, data) {
  G.projectiles = G.projectiles.filter(p => !(p.a.live && p.owner === fighter));
  G.projectiles.push({
    kind, owner: fighter, x: fighter.x + fighter.facing * 70, y: GROUND - data.r, vx: data.vx * fighter.facing, vy: data.vy, g: data.g,
    rot: 0, r: data.r, life: BALL.life, hits: 0, armed: true, sender: fighter, struck: null, a: Object.assign({}, data),
  });
}

export function spawnProj(fighter, kind, opponent) {
  const data = PROJ[kind], facing = fighter.facing, position = spawnPoint(fighter, kind);
  if (data.live) return spawnBall(fighter, kind, data);
  const projectile = {
    kind, owner: fighter, x: position[0] + facing * 20, y: position[1], vx: data.vx * facing, vy: data.vy, g: data.g,
    rot: 0, vr: data.vr * facing, r: data.r, life: 300, a: Object.assign({}, data, { dirX: facing }),
  };
  if (kind === 'swarm') projectile.vy = (SWARM_HEIGHT - projectile.y) / Math.max(10, Math.abs(opponent.x - projectile.x) / data.vx);
  G.projectiles.push(projectile);
}

function pushProjectile(fighter, kind, x, y, vx, vy) {
  const data = PROJ[kind];
  G.projectiles.push({
    kind, owner: fighter, x, y, vx, vy, g: data.g, rot: 0, vr: data.vr * fighter.facing,
    r: data.r, life: 300, a: Object.assign({}, data, { dirX: fighter.facing }),
  });
}

export function dropProj(fighter, kind, x, y) {
  pushProjectile(fighter, kind, x, y, 0, PROJ[kind].vy);
}

// straight at a point, arriving after that many frames
export function aimProj(fighter, kind, from, to, frames) {
  pushProjectile(fighter, kind, from[0], from[1], (to[0] - from[0]) / frames, (to[1] - from[1]) / frames);
}

function homeIn(p) {
  const gap = G.fighters[1 - p.owner.idx].x - p.x;
  p.x += Math.sign(gap) * Math.min(p.a.homing, Math.abs(gap));
}

function steerSwarm(p) {
  if (Math.abs(p.vy) > 0 && Math.abs(p.y - SWARM_HEIGHT) < 4) p.vy = 0;
  if (G.frame % 2 === 0) G.effects.push({ type: 'tok', x: p.x + rnd(-30, 30), y: p.y + rnd(-30, 30), vx: -p.vx * 0.2, vy: rnd(-1, 1), life: 22, max: 22, text: pickRandom(TOKENS), color: '#e8875b' });
}

function moveProjectile(p) {
  p.x += p.vx;
  p.y += p.vy;
  p.vy += p.g;
  p.rot += p.vr;
  p.life--;
  if (p.kind === 'swarm') steerSwarm(p);
  if (p.a.homing) homeIn(p);
}

function explode(p) {
  projImpact(p);
  p.life = 0;
}

function updateProjectile(p) {
  if (p.a.live) { updateBall(p); return; }
  moveProjectile(p);
  const target = G.fighters[1 - p.owner.idx];
  if (tryHit(p.owner, target, p.a, [p.x, p.y], p.r)) { explode(p); return; }
  if (p.g > 0 && p.y > GROUND - p.r * 0.4) explode(p);
  if (p.x < -200 || p.x > STAGE_W + 200) p.life = 0;
}

export function updateProjectiles() {
  G.projectiles.forEach(updateProjectile);
  G.projectiles = G.projectiles.filter(p => p.life > 0);
}
