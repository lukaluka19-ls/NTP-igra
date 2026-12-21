'use strict';
// ============================================================
//  PROJECTILES
// ============================================================
const SWARM_HEIGHT = GROUND - 150;
const TWO_HANDED = { chair: 5, barbell: 40, table: 40 };   // how far above the hands it leaves

function spawnPoint(fighter, kind) {
  if (kind === 'swarm') return fighter.toWorld(fighter.sk.head);
  if (!(kind in TWO_HANDED)) return fighter.limbWorld('fHand');
  const front = fighter.limbWorld('fHand'), rear = fighter.limbWorld('rHand');
  return [(front[0] + rear[0]) / 2, Math.min(front[1], rear[1]) - TWO_HANDED[kind]];
}
function spawnProj(fighter, kind, opponent) {
  const data = PROJ[kind], facing = fighter.facing, position = spawnPoint(fighter, kind);
  const projectile = {
    kind, owner: fighter, x: position[0] + facing * 20, y: position[1], vx: data.vx * facing, vy: data.vy, g: data.g,
    rot: 0, vr: data.vr * facing, r: data.r, life: 300, a: Object.assign({}, data, { dirX: facing }),
  };
  if (kind === 'swarm') projectile.vy = (SWARM_HEIGHT - projectile.y) / Math.max(10, Math.abs(opponent.x - projectile.x) / data.vx);
  G.projectiles.push(projectile);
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
}
function explode(p) {
  projImpact(p);
  p.life = 0;
}
function updateProjectile(p) {
  moveProjectile(p);
  const target = G.fighters[1 - p.owner.idx];
  if (tryHit(p.owner, target, p.a, [p.x, p.y], p.r)) { explode(p); return; }
  if (p.g > 0 && p.y > GROUND - p.r * 0.4) explode(p);
  if (p.x < -200 || p.x > STAGE_W + 200) p.life = 0;
}
function updateProjectiles() {
  G.projectiles.forEach(updateProjectile);
  G.projectiles = G.projectiles.filter(p => p.life > 0);
}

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
const IMPACTS = { table: smashTable, chair: smashHeavy, barbell: smashHeavy, book: scatterPages, swarm: burstSwarm };
function projImpact(p) { IMPACTS[p.kind](p, Math.min(p.y, GROUND)); }
