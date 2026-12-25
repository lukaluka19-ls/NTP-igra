// Puts the body parts together, plus shadows, glow and after-images.

import { D2R, TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { FLIP_FRAMES, BOOSTS } from '../../constants/fighter.js';
import { L } from '../../constants/poses.js';
import { ctx } from '../../../shared/utils/context.js';
import { drawGlow } from '../../../shared/utils/cache.js';
import { circlePath, moveTo, lineTo, star } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { outfitPieces, outfitKey } from '../../state/outfitState.js';
import { THIGH, SHIN, UPPER_ARM, FOREARM, traceCapsule, drawHead, headLift, faceFrame, crownFrame, setLineScale } from './bodyParts.js';
import { drawArm, drawLeg, drawTorso, drawWaist } from './paintedBody.js';
import { drawHat, drawHood, drawSkirt, drawTopDetails, drawCape } from './clothes.js';
import { drawHand } from './hands.js';
import { drawPumpkin } from '../props/staticProps.js';
import { drawNote } from '../props/liveProps.js';
import { abilityOf } from './signatures/registry.js';

const SWIPE_STEPS = 6, SWIPE_WIDTH = 13;
const PUMPKIN_HAT_HEIGHT = 40;   // above the middle of the head, so the face still shows
// the photo head is drawn smaller than its hit box, so the body reads as a real man, not a bobblehead
const HEAD_SCALE = 0.74, HEAD_LINE = 1.2, CLOTH_LINE = 0.45;
const FACE_LIFT = 11;             // the cut-out head sits this much above its joint (headLift)
const CLOTH = new Map();

// fighter.outfit (classic/state/outfitState.js) as the list of pieces to draw
function clothOf(fighter) {
  const key = outfitKey(fighter.outfit);
  if (!CLOTH.has(key)) CLOTH.set(key, outfitPieces(fighter.outfit));
  return CLOTH.get(key);
}

// ---------- body ----------
// at(up, out) = a point measured from the hip along the leaning spine
function bodyFrame(fighter) {
  const sk = fighter.look, lean = sk.tA * D2R;
  const up = [Math.sin(lean), -Math.cos(lean)], out = [Math.cos(lean), Math.sin(lean)];
  const at = (a, b) => [sk.hip[0] + up[0] * a + out[0] * b, sk.hip[1] + up[1] * a + out[1] * b];
  return { sk, at, lean, colors: boostedColors(fighter), cloth: clothOf(fighter) };
}

// a power-up may change his skin (Neven's rage)
const activeBoost = fighter => (fighter.buff > 0 ? BOOSTS[fighter.boost] : null);
function boostedColors(fighter) {
  const skin = activeBoost(fighter)?.skin;
  return skin ? { ...fighter.colors, skin } : fighter.colors;
}

function drawRearLeg(body) {
  const { sk } = body;
  drawLeg(body, { hip: sk.hip, knee: sk.rKnee, ankle: sk.rAnk, foot: sk.rFoot }, true);
}

function drawFrontLeg(body) {
  const { sk } = body;
  drawLeg(body, { hip: sk.hip, knee: sk.fKnee, ankle: sk.fAnk, foot: sk.fFoot }, false);
}

const handsOf = cloth => cloth.find(piece => piece.slot === 'hands');

function drawRearArm(body) {
  const { sk, colors, cloth } = body;
  drawArm(body, { shoulder: sk.rSh, elbow: sk.rElb, hand: sk.rHand }, true);
  drawHand(sk.rHand, sk.rFA, handsOf(cloth), colors, -0.22, false);
}

function drawFrontArm(body) {
  const { sk, colors, cloth } = body;
  drawArm(body, { shoulder: sk.sh, elbow: sk.fElb, hand: sk.fHand }, false);
  drawHand(sk.fHand, sk.fFA, handsOf(cloth), colors, 0, true);
}

// a smaller head sits lower, so it still rests on the neck
function drawnHead(sk, lean = sk.tA * D2R) {
  const drop = (1 - HEAD_SCALE) * L.HRY;
  return [sk.head[0] - Math.sin(lean) * drop, sk.head[1] + Math.cos(lean) * drop];
}

function drawHeadUnlessLost({ sk, lean, cloth }, fighter) {
  if (fighter.headless) return;
  const [x, y] = drawnHead(sk, lean);
  const tilt = lean * 0.4 + fighter.headSnap;
  drawHead(fighter.char, x, y, tilt, HEAD_SCALE, HEAD_LINE, activeBoost(fighter)?.flush);
  const lift = headLift(fighter.char) * HEAD_SCALE;
  drawHat(cloth, x + Math.sin(tilt) * lift, y - Math.cos(tilt) * lift, tilt, HEAD_SCALE, faceFrame(fighter.char), crownFrame(fighter.char));
  if (fighter.heavyHead > 0 || (fighter.reversed > 0 && fighter.reverseMark === 'pumpkin')) drawPumpkin(x, y - PUMPKIN_HAT_HEIGHT * HEAD_SCALE - lift, tilt, HEAD_SCALE);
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
  const glow = BOOSTS[f.boost].glow;
  drawGlow(f.x, f.y - 110 * f.scale, 120 * f.scale, 170 * f.scale, glow, glow.replace(/[\d.]+\)$/, '0)'));
  ctx.restore();
}

function placeBody(pose, jitter = 0) {
  const squash = pose.squash || 1;
  ctx.translate(pose.x + jitter, pose.y - pose.lift);
  ctx.rotate(pose.rot);
  ctx.scale(pose.facing * pose.scale * (1 + (1 - squash) * 0.9) * (1 - (pose.turn || 0) * 0.6), pose.scale * squash);
}

// a move may draw another body; it returns where the head goes
const drawOtherShape = f => (f.state === 'sig' ? abilityOf(f).shape?.(f) : undefined);

// a move may also put him on something: ride draws it and says how high to lift him
function drawRider(f, ride) {
  ctx.save();
  ctx.translate(0, -ride(f));
  drawHumanBody(f);
  ctx.restore();
}

function drawBody(f) {
  const ride = f.state === 'sig' ? abilityOf(f).ride : undefined;
  if (ride) { drawRider(f, ride); return; }
  const head = drawOtherShape(f);
  if (head) drawHeadUnlessLost({ sk: { ...f.look, head }, lean: 0, cloth: clothOf(f) }, f);
  else drawHumanBody(f);
}

// degrees forward from hanging straight down
const thighAngle = ({ hip, fKnee }) => Math.atan2(fKnee[0] - hip[0], fKnee[1] - hip[1]) / D2R;

function drawHumanBody(f) {
  const body = bodyFrame(f);
  setLineScale(CLOTH_LINE);
  drawCape(body);
  drawRearLeg(body);
  drawRearArm(body);
  const spine = { hip: body.sk.hip, shoulder: body.sk.chest || body.sk.sh };
  drawTorso(body, spine);
  drawFrontLeg(body);
  drawWaist(body, spine, thighAngle(body.sk));
  drawTopDetails(body);
  drawSkirt(body);
  if (!f.headless) drawHood(body);
  drawHeadUnlessLost(body, f);
  if (f.state === 'sig' && f.sig === 'tokens' && f.t < 46) drawGlowingEyes(body.sk.head);
  drawFrontArm(body);
}

// out of tune (Kofi's riff): notes circle the head instead of stars
const NOTE_COLORS = ['#ffd54f', '#81d4fa', '#ff8a65'];
function drawCirclingNotes(f) {
  const head = f.toWorld(f.sk.head);
  for (let i = 0; i < 3; i++) {
    const angle = G.frame * 0.1 + i * 2.1;
    drawNote(head[0] + Math.cos(angle) * 44, head[1] - 50 + Math.sin(angle) * 10, 0.9, NOTE_COLORS[i]);
  }
}

function drawDizzyStars(f) {
  const head = f.toWorld(f.look.head);
  for (let i = 0; i < 3; i++) {
    const angle = G.frame * 0.12 + i * 2.1;
    star(head[0] + Math.cos(angle) * 40, head[1] - 52 + Math.sin(angle) * 9, 8, '#ffeb3b');
  }
}

const justHit = f => G.hitstop > 0 && f.is('stunned') && G.frame - f.lastHit <= 4;

// the path between the recorded points, bent around the shoulder or hip like the limb swings
function swipeCurve(f) {
  const pivot = f.toWorld(f.attack?.limb.endsWith('Toe') ? f.look.hip : f.look.sh);
  const polar = ([x, y]) => [Math.atan2(y - pivot[1], x - pivot[0]), Math.hypot(x - pivot[0], y - pivot[1])];
  const curve = [];
  for (let i = 1; i < f.swipe.length; i++) {
    const [fromAngle, fromRadius] = polar(f.swipe[i - 1]), [toAngle, toRadius] = polar(f.swipe[i]);
    const turn = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));     // the short way round
    for (let step = 0; step <= SWIPE_STEPS; step++) {
      const part = step / SWIPE_STEPS, angle = fromAngle + turn * part, radius = fromRadius + (toRadius - fromRadius) * part;
      curve.push([angle, radius]);
    }
  }
  return { pivot, curve };
}

// one crescent, thin at the tail and wide at the fist or foot
function drawSwipe(f) {
  if (f.swipe.length < 2) return;
  const { pivot, curve } = swipeCurve(f);
  const edge = side => curve.map(([angle, radius], i) => {
    const reach = radius + side * SWIPE_WIDTH * (i / (curve.length - 1));
    return [pivot[0] + Math.cos(angle) * reach, pivot[1] + Math.sin(angle) * reach];
  });
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = f.attack?.heavy ? '#ffb300' : '#ffffff';
  ctx.beginPath();
  [...edge(1), ...edge(-1).reverse()].forEach(lineTo);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// how far round a somersault is: rolling on the floor, or in a double jump
function tumbleAngle(f) {
  if (f.state === 'roll' || f.state === 'dodge') return f.tumble;
  if (f.state === 'jump' && f.flip > 0) return f.facing * TAU * (1 - f.flip / FLIP_FRAMES);
  return 0;
}

// turns the body about its middle
function tumble(f) {
  const angle = tumbleAngle(f);
  if (!angle) return;
  ctx.translate(f.x, f.y - 55);
  ctx.rotate(angle);
  ctx.translate(-f.x, 55 - f.y);
}

function drawFigure(f, hurt) {
  ctx.save();
  tumble(f);
  placeBody(f, hurt ? (G.hitstop % 2 ? 5 : -5) : 0);    // the victim shakes while the hit freezes
  drawBody(f);
  if (hurt) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    traceSilhouette(f.look);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
  ctx.restore();
}

// ---------- cut in half (fatalities): fighter.slice, in stage space ----------
// { x, y, angle, length, halves: [{ dx, dy, rot, px, py }, { ... }] }: the cut runs through (x, y) at angle;
// halves[0] is the side its normal points to (below a level cut, right of an upright one). Each half is turned
// by rot about its pivot (px, py; the cut's point if not given), then moved by (dx, dy).
const CUT_REACH = 600;
function clipSide(cut, side) {
  const d = [Math.cos(cut.angle), Math.sin(cut.angle)], n = [-d[1] * side, d[0] * side];
  const a = [cut.x - d[0] * CUT_REACH, cut.y - d[1] * CUT_REACH], b = [cut.x + d[0] * CUT_REACH, cut.y + d[1] * CUT_REACH];
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0] + n[0] * CUT_REACH, b[1] + n[1] * CUT_REACH);
  ctx.lineTo(a[0] + n[0] * CUT_REACH, a[1] + n[1] * CUT_REACH);
  ctx.closePath();
  ctx.clip();
}

function drawCutFace(cut) {
  ctx.save();
  ctx.translate(cut.x, cut.y);
  ctx.rotate(cut.angle);
  ctx.fillStyle = '#b71c1c';
  ctx.beginPath();
  ctx.ellipse(0, 0, cut.length, 6, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHalf(f, cut, index) {
  const half = cut.halves[index], px = half.px ?? cut.x, py = half.py ?? cut.y;
  ctx.save();
  ctx.translate(px + half.dx, py + half.dy);
  ctx.rotate(half.rot);
  ctx.translate(-px, -py);
  ctx.save();
  clipSide(cut, index === 0 ? 1 : -1);
  drawFigure(f, false);
  ctx.restore();
  drawCutFace(cut);
  ctx.restore();
}

function drawSliced(f, cut) {
  drawHalf(f, cut, 0);
  drawHalf(f, cut, 1);
}

export function drawFighter(f) {
  if (f.gone || f.hidden) return;
  drawGroundShadow(f);
  if (f.buff > 0) drawPowerGlow(f);
  if (f.slice) drawSliced(f, f.slice);
  else drawFigure(f, justHit(f));
  drawSwipe(f);
  if (f.is('stars')) drawDizzyStars(f);
  if (f.reversed > 0 && f.reverseMark === 'notes') drawCirclingNotes(f);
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
  const [headX, headY] = drawnHead(sk);
  moveTo(at(0, 20));
  [at(60, 27), at(92, 2), at(60, -25), at(0, -20)].forEach(lineTo);
  ctx.closePath();
  for (const [p, radius] of [[[headX, headY - FACE_LIFT], L.HRX * HEAD_SCALE], [sk.fHand, 14], [sk.rHand, 14]]) {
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
  if (f.gone || f.hidden || (f.state === 'sig' && (abilityOf(f).shape || abilityOf(f).ride))) return;
  const count = f.trail.length;
  f.trail.forEach((ghost, i) => drawGhost(ghost, f.colors.skin, 0.07 + 0.2 * (i / Math.max(1, count))));
}
