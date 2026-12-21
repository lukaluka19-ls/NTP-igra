// Puts the body parts together, plus shadows, glow and after-images.

import { GROUND, D2R, TAU } from '../../constants/game.js';
import { MAX_ARMOR } from '../../constants/fighter.js';
import { L } from '../../constants/poses.js';
import { lerpPoint, dir, add } from '../../utils/math.js';
import { ctx } from '../../utils/context.js';
import { shade, drawGlow } from '../../utils/cache.js';
import { circlePath, seg, outline, moveTo, lineTo, curveTo, polyline, star } from '../../utils/canvas.js';
import { G } from '../../state/gameState.js';
import {
  OUT,
  THIGH,
  SHIN,
  UPPER_ARM,
  FOREARM,
  traceCapsule,
  capsule,
  capsuleOutline,
  limb,
  metalFill,
  armorPiece,
  kneeCap,
  glove,
  foot,
  drawHead,
} from './bodyParts.js';

// ---------- body ----------
// at(up, out) = a point measured from the hip along the leaning spine
function bodyFrame(fighter) {
  const sk = fighter.sk, lean = sk.tA * D2R;
  const up = [Math.sin(lean), -Math.cos(lean)], out = [Math.cos(lean), Math.sin(lean)];
  const at = (a, b) => [sk.hip[0] + up[0] * a + out[0] * b, sk.hip[1] + up[1] * a + out[1] * b];
  return { sk, at, lean, colors: fighter.colors, armored: fighter.armor > 0 };
}

function shortsLeg(hip, knee, color) {
  const middle = lerpPoint(hip, knee, 0.5);
  ctx.lineCap = 'round';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 39;
  seg(hip, middle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 34;
  seg(hip, middle);
  return middle;
}

function drawRearLeg(body) {
  const { sk, colors, armored } = body;
  limb(sk.hip, sk.rKnee, sk.rAnk, THIGH, SHIN, colors.skin, -0.25);
  foot(sk.rAnk, sk.rShin, colors.skin, -0.25);
  if (armored) {
    armorPiece(lerpPoint(sk.rKnee, sk.rAnk, 0.15), lerpPoint(sk.rKnee, sk.rAnk, 0.82), 11, 8.5, true);
    kneeCap(sk.rKnee, 11, true);
  }
  shortsLeg(sk.hip, sk.rKnee, shade(colors.shorts, -0.3));
}

function drawRearArm(body) {
  const { sk, colors, armored } = body;
  limb(sk.rSh, sk.rElb, sk.rHand, UPPER_ARM, FOREARM, colors.skin, -0.25);
  if (armored) armorPiece(lerpPoint(sk.rElb, sk.rHand, 0.25), lerpPoint(sk.rElb, sk.rHand, 0.78), 10, 8.5, true);
  glove(sk.rHand, sk.rFA, colors.gloves, shade(colors.skin, -0.25));
}

function drawAbs(at) {
  ctx.strokeStyle = 'rgba(80,40,20,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  moveTo(at(72, -4));
  curveTo(at(56, 6), at(58, 24));
  ctx.stroke();
  for (const up of [44, 32, 20]) polyline([at(up, 6), at(up, 16)]);
  polyline([at(50, 11), at(14, 11)]);
}

function drawTorso({ at, colors }) {
  ctx.beginPath();
  moveTo(at(0, -20));
  lineTo(at(60, -25));
  curveTo(at(94, -20), at(92, 2));
  curveTo(at(90, 28), at(60, 27));
  curveTo(at(36, 16), at(0, 20));
  ctx.closePath();
  const back = at(50, -25), front = at(50, 28);
  const gradient = ctx.createLinearGradient(back[0], back[1], front[0], front[1]);
  gradient.addColorStop(0, shade(colors.skin, -0.35));
  gradient.addColorStop(0.6, colors.skin);
  gradient.addColorStop(1, shade(colors.skin, 0.22));
  ctx.fillStyle = gradient;
  ctx.fill();
  outline(OUT, 3);
  drawAbs(at);
}

function traceChestPlate(at) {
  ctx.beginPath();
  moveTo(at(32, -23));
  lineTo(at(62, -27));
  curveTo(at(94, -22), at(91, 4));
  curveTo(at(92, 31), at(60, 30));
  curveTo(at(40, 25), at(30, 21));
  ctx.closePath();
}

function detailChestPlate({ at, colors }) {
  ctx.strokeStyle = 'rgba(40,45,50,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  moveTo(at(70, -12));
  curveTo(at(58, 10), at(66, 28));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  seg(at(88, 12), at(36, 14));
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 4;
  seg(at(34, -22), at(32, 20));
  ctx.fillStyle = '#e6e9ec';
  for (const [up, out] of [[82, -16], [82, 22], [42, -18], [42, 18]]) {
    const rivet = at(up, out);
    circlePath(rivet[0], rivet[1], 2);
    ctx.fill();
  }
}

function drawChestArmor(body, damaged) {
  const { at } = body;
  traceChestPlate(at);
  const left = at(60, -27), right = at(60, 30);
  ctx.fillStyle = metalFill(left[0], left[1], right[0], right[1], false);
  ctx.fill();
  outline(OUT, 3);
  detailChestPlate(body);
  if (!damaged) return;
  ctx.strokeStyle = 'rgba(20,20,20,0.8)';
  ctx.lineWidth = 1.5;
  polyline([at(80, -10), at(70, -2), at(66, 8), at(56, 4)]);
}

function drawShorts({ sk, at, colors }) {
  circlePath(sk.hip[0], sk.hip[1] + 2, 24);
  ctx.fillStyle = colors.shorts;
  ctx.fill();
  outline(OUT, 3);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 13;
  seg(at(16, -24), at(16, 23));
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 9;
  seg(at(16, -23), at(16, 22));
}

function drawFrontLeg(body) {
  const { sk, colors, armored } = body;
  limb(sk.hip, sk.fKnee, sk.fAnk, THIGH, SHIN, colors.skin, 0);
  foot(sk.fAnk, sk.fShin, colors.skin, 0);
  if (armored) {
    armorPiece(lerpPoint(sk.fKnee, sk.fAnk, 0.15), lerpPoint(sk.fKnee, sk.fAnk, 0.82), 11, 8.5, false, colors.trim);
    kneeCap(sk.fKnee, 12, false);
  }
  const middle = shortsLeg(sk.hip, sk.fKnee, colors.shorts);
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 4;
  seg([middle[0] - 2, middle[1] - 4], [middle[0] + 2, middle[1] + 4]);
}

function drawNeckAndHead({ sk, lean, colors }, fighter) {
  const neckTop = [sk.sh[0] + Math.sin(lean) * 22 + Math.cos(lean) * 3, sk.sh[1] - Math.cos(lean) * 22 + Math.sin(lean) * 3];
  capsuleOutline(sk.sh, neckTop, 11, 9, 10);
  capsule(sk.sh, neckTop, 11, 9, 10, colors.skin, -0.05);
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

function ovalFill(x, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawShoulderPlate(sk, trim) {
  ctx.save();
  const center = add(sk.sh, dir(sk.fUA), 7);
  ctx.translate(center[0], center[1]);
  ctx.rotate((90 - sk.fUA) * D2R);
  ovalFill(0, 17, 18, OUT);
  ovalFill(0, 15, 16, metalFill(-12, -14, 12, 14, false));
  ovalFill(11, 8, 14, metalFill(4, -12, 18, 12, false));
  outline(OUT, 2);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 13, 0, -1.2, 1.2);
  ctx.stroke();
  ctx.restore();
}

function drawFrontArm(body) {
  const { sk, colors, armored } = body;
  limb(sk.sh, sk.fElb, sk.fHand, UPPER_ARM, FOREARM, colors.skin, 0);
  if (armored) {
    armorPiece(lerpPoint(sk.fElb, sk.fHand, 0.25), lerpPoint(sk.fElb, sk.fHand, 0.78), 10, 8.5, false, colors.trim);
    drawShoulderPlate(sk, colors.trim);
  }
  glove(sk.fHand, sk.fFA, colors.gloves, colors.skin);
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
  drawTorso(body);
  if (body.armored) drawChestArmor(body, f.armor < MAX_ARMOR * 0.5);
  drawShorts(body);
  drawFrontLeg(body);
  drawNeckAndHead(body, f);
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
  if (f.state === 'dizzy') drawDizzyStars(f);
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
