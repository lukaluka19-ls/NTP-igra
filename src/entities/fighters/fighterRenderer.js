// Puts the body parts together, plus shadows, glow and after-images.

import { GROUND, D2R, TAU } from '../../constants/game.js';
import { MAX_ARMOR } from '../../constants/fighter.js';
import { L } from '../../constants/poses.js';
import { ctx } from '../../utils/context.js';
import { shade, drawGlow } from '../../utils/cache.js';
import { circlePath, moveTo, lineTo, polyline, star } from '../../utils/canvas.js';
import { G } from '../../state/gameState.js';
import { THIGH, SHIN, UPPER_ARM, FOREARM, traceCapsule, glove, drawHead } from './bodyParts.js';
import { drawArm, drawLeg, drawTorso } from './modelBody.js';

// ---------- body ----------
// at(up, out) = a point measured from the hip along the leaning spine
function bodyFrame(fighter) {
  const sk = fighter.sk, lean = sk.tA * D2R;
  const up = [Math.sin(lean), -Math.cos(lean)], out = [Math.cos(lean), Math.sin(lean)];
  const at = (a, b) => [sk.hip[0] + up[0] * a + out[0] * b, sk.hip[1] + up[1] * a + out[1] * b];
  return { sk, at, lean, colors: fighter.colors, armored: fighter.armor > 0 };
}

function drawRearLeg(body) {
  const { sk } = body;
  drawLeg(body, { hip: sk.hip, knee: sk.rKnee, ankle: sk.rAnk }, true);
}

function drawFrontLeg(body) {
  const { sk } = body;
  drawLeg(body, { hip: sk.hip, knee: sk.fKnee, ankle: sk.fAnk }, false);
}

function drawRearArm(body) {
  const { sk, colors } = body;
  drawArm(body, { shoulder: sk.rSh, elbow: sk.rElb, hand: sk.rHand }, true);
  glove(sk.rHand, sk.rFA, colors.gloves, shade(colors.skin, -0.25));
}

function drawFrontArm(body) {
  const { sk, colors } = body;
  drawArm(body, { shoulder: sk.sh, elbow: sk.fElb, hand: sk.fHand }, false);
  glove(sk.fHand, sk.fFA, colors.gloves, colors.skin);
}

function drawArmorCrack(at) {
  ctx.strokeStyle = 'rgba(20,20,20,0.8)';
  ctx.lineWidth = 1.5;
  polyline([at(72, -6), at(62, 4), at(58, 16), at(48, 12)]);
}

function drawHeadUnlessLost({ sk, lean }, fighter) {
  if (!fighter.headless) drawHead(fighter.char, sk.head[0], sk.head[1], lean * 0.4 + fighter.headSnap);
}

function drawGlowingEyes(head) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const eyeX of [-11, 11]) {
    const x = head[0] + eyeX, y = head[1] - 5;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, 9);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.3, '#ff3b1f');
    gradient.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = gradient;
    circlePath(x, y, 9);
    ctx.fill();
  }
  ctx.restore();
}

function drawGroundShadow(f) {
  const floor = f.floorY || GROUND, height = floor - f.y;
  const radius = (70 * Math.max(0.5, 1 - height / 400) + f.lift * 2) * f.scale;
  ctx.globalAlpha = 0.55 * Math.max(0.3, 1 - height / 300);
  drawGlow(f.x, floor + 4, radius, radius * 0.18, 'rgba(0,0,0,1)', 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
}

// cheap stand-in for shadowBlur, which is far too slow to apply to every shape
function drawPowerGlow(f) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(f.x, f.y - 110 * f.scale, 120 * f.scale, 170 * f.scale, 'rgba(255,61,0,0.55)', 'rgba(255,61,0,0)');
  ctx.restore();
}

function placeBody(pose) {
  const squash = pose.squash || 1;
  ctx.translate(pose.x, pose.y - pose.lift);
  ctx.rotate(pose.rot);
  ctx.scale(pose.facing * pose.scale * (1 + (1 - squash) * 0.9), pose.scale * squash);
}

function drawBody(f) {
  const body = bodyFrame(f);
  drawRearLeg(body);
  drawRearArm(body);
  drawTorso(body, { hip: body.sk.hip, shoulder: body.sk.sh });
  if (body.armored && f.armor < MAX_ARMOR * 0.5) drawArmorCrack(body.at);
  drawFrontLeg(body);
  drawHeadUnlessLost(body, f);
  if (f.state === 'sig' && f.sig === 'tokens' && f.t < 46) drawGlowingEyes(body.sk.head);
  drawFrontArm(body);
}

function drawDizzyStars(f) {
  const head = f.toWorld(f.sk.head);
  for (let i = 0; i < 3; i++) {
    const angle = G.frame * 0.12 + i * 2.1;
    star(head[0] + Math.cos(angle) * 40, head[1] - 52 + Math.sin(angle) * 9, 8, '#ffeb3b');
  }
}

export function drawFighter(f) {
  if (f.gone || f.hidden) return;
  drawGroundShadow(f);
  if (f.buff > 0) drawPowerGlow(f);
  ctx.save();
  placeBody(f);
  drawBody(f);
  ctx.restore();
  if (f.is('stars')) drawDizzyStars(f);
}

// ---------- after-images: one flat silhouette each ----------
// every sub-path runs the same way round, so overlaps do not punch holes
function traceSilhouette(sk) {
  const lean = sk.tA * D2R, up = [Math.sin(lean), -Math.cos(lean)], out = [Math.cos(lean), Math.sin(lean)];
  const at = (a, b) => [sk.hip[0] + up[0] * a + out[0] * b, sk.hip[1] + up[1] * a + out[1] * b];
  traceCapsule(sk.hip, sk.rKnee, ...THIGH);
  traceCapsule(sk.rKnee, sk.rAnk, ...SHIN);
  traceCapsule(sk.hip, sk.fKnee, ...THIGH);
  traceCapsule(sk.fKnee, sk.fAnk, ...SHIN);
  traceCapsule(sk.rSh, sk.rElb, ...UPPER_ARM);
  traceCapsule(sk.rElb, sk.rHand, ...FOREARM);
  traceCapsule(sk.sh, sk.fElb, ...UPPER_ARM);
  traceCapsule(sk.fElb, sk.fHand, ...FOREARM);
  moveTo(at(0, 20));
  [at(60, 27), at(92, 2), at(60, -25), at(0, -20)].forEach(lineTo);
  ctx.closePath();
  for (const [p, radius] of [[sk.head, L.HRX], [sk.fHand, 14], [sk.rHand, 14]]) {
    ctx.moveTo(p[0] + radius, p[1]);
    ctx.arc(p[0], p[1], radius, 0, TAU, true);
  }
}

function drawGhost(ghost, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  placeBody(ghost);
  ctx.beginPath();
  traceSilhouette(ghost.sk);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function drawFighterTrail(f) {
  if (f.gone || f.hidden) return;
  const count = f.trail.length;
  f.trail.forEach((ghost, i) => drawGhost(ghost, f.colors.skin, 0.07 + 0.2 * (i / Math.max(1, count))));
}
