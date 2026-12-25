// Kumara's tiger, painted: a shaded body, head and legs, each painted once (cachedSprite) and moved by a gait.
// Facing right, origin on the floor under its middle. Drawing only.

import { TAU } from '../../../shared/constants/screen.js';
import { ctx } from '../../../shared/utils/context.js';
import { cachedSprite, makeLayer, shade } from '../../../shared/utils/cache.js';

const ORANGE = '#e57d1e', DARK = '#b5500f', LIGHT = '#f6a447', CREAM = '#f8ecda', STRIPE = '#17100b';
const SHOULDER = [52, -96], HIP = [-72, -88], HEAD = [96, -104];
// leg segments: [length, top width, bottom width]
const FRONT = [[48, 30, 20], [50, 19, 17]], HIND = [[46, 42, 22], [48, 18, 16]];

// ---------- painting, once ----------
function taperedStripe(c, x, y, length, lean, width) {
  c.beginPath();
  c.moveTo(x - width / 2, y);
  c.quadraticCurveTo(x + lean * 0.4 - width * 0.2, y + length * 0.55, x + lean, y + length);
  c.quadraticCurveTo(x + lean * 0.4 + width * 0.3, y + length * 0.5, x + width / 2, y);
  c.closePath();
  c.fill();
}

function bodyPath(c) {
  c.beginPath();
  c.moveTo(-106, -70);
  c.bezierCurveTo(-114, -102, -82, -114, -46, -109);
  c.bezierCurveTo(-10, -104, 20, -116, 55, -118);
  c.bezierCurveTo(80, -120, 98, -114, 104, -98);
  c.lineTo(98, -76);
  c.bezierCurveTo(88, -60, 74, -55, 58, -57);
  c.bezierCurveTo(30, -49, -20, -47, -52, -55);
  c.bezierCurveTo(-78, -59, -100, -55, -106, -70);
  c.closePath();
}

// fur lit from above, a cream belly, rounded shoulder and hip, stripes from the spine down
function paintBody(c) {
  const fur = c.createLinearGradient(0, -120, 0, -48);
  fur.addColorStop(0, DARK);
  fur.addColorStop(0.35, ORANGE);
  fur.addColorStop(0.7, LIGHT);
  fur.addColorStop(1, CREAM);
  bodyPath(c);
  c.fillStyle = fur;
  c.fill();
  c.save();
  c.clip();
  const belly = c.createLinearGradient(0, -74, 0, -56);
  belly.addColorStop(0, 'rgba(248,236,218,0)');
  belly.addColorStop(1, CREAM);
  c.fillStyle = belly;
  c.fillRect(-120, -74, 240, 30);
  for (const [x, y, r] of [[52, -98, 42], [-76, -90, 40]]) {
    const muscle = c.createRadialGradient(x - 8, y - 10, 2, x, y, r);
    muscle.addColorStop(0, 'rgba(255,205,130,0.45)');
    muscle.addColorStop(1, 'rgba(255,205,130,0)');
    c.fillStyle = muscle;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.fillStyle = STRIPE;
  const lengths = [30, 44, 26, 40, 34, 46, 28, 42, 36, 30, 40, 24];
  lengths.forEach((length, i) => {
    const x = -96 + i * 15;
    taperedStripe(c, x, -124, length, (i % 2 ? -6 : 7), 7 - (i % 3));
    if (i % 3 === 1) taperedStripe(c, x + 6, -124 + length * 0.55, length * 0.4, 5, 3);
  });
  for (const [x, y, length] of [[-96, -84, 22], [-86, -72, 18], [-62, -76, 20]]) taperedStripe(c, x, y, length, 10, 5);
  c.restore();
  bodyPath(c);
  c.strokeStyle = 'rgba(70,30,5,0.55)';
  c.lineWidth = 1.5;
  c.stroke();
}

function paintEar(c) {
  c.fillStyle = '#2a1a10';
  c.beginPath();
  c.moveTo(-24, -20);
  c.quadraticCurveTo(-28, -48, -6, -42);
  c.quadraticCurveTo(4, -36, -2, -22);
  c.closePath();
  c.fill();
  c.fillStyle = '#fff4e4';
  c.beginPath();
  c.ellipse(-12, -35, 4, 6, -0.2, 0, TAU);
  c.fill();
}

function paintRuff(c) {
  c.fillStyle = CREAM;
  c.beginPath();
  c.moveTo(-26, -10);
  for (const [x, y] of [[-40, -2], [-33, 4], [-44, 12], [-32, 16], [-38, 26], [-22, 25], [-16, 36], [-4, 30], [8, 38], [14, 26]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
}

function paintSkull(c) {
  const fur = c.createRadialGradient(-6, -20, 4, 0, -4, 38);
  fur.addColorStop(0, LIGHT);
  fur.addColorStop(1, '#cc6414');
  c.fillStyle = fur;
  c.beginPath();
  c.ellipse(0, -6, 34, 29, 0, 0, TAU);
  c.fill();
}

function paintOpenJaw(c) {
  c.fillStyle = '#7a1414';
  c.beginPath();
  c.moveTo(26, 4);
  c.lineTo(54, 8);
  c.lineTo(34, 32);
  c.closePath();
  c.fill();
  c.fillStyle = '#ffffff';
  for (const [x, y] of [[46, 8], [32, 8]]) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 4, y);
    c.lineTo(x + 1, y + 11);
    c.closePath();
    c.fill();
  }
  c.fillStyle = CREAM;
  c.beginPath();
  c.ellipse(28, 28, 16, 7, 0.5, 0, TAU);
  c.fill();
}

function paintMuzzle(c, open) {
  if (open) paintOpenJaw(c);
  c.fillStyle = CREAM;
  c.beginPath();
  c.ellipse(20, 8, 24, 14, 0, 0, TAU);
  c.fill();
  const bridge = c.createLinearGradient(0, -18, 0, 4);
  bridge.addColorStop(0, ORANGE);
  bridge.addColorStop(1, '#f2b06a');
  c.fillStyle = bridge;
  c.beginPath();
  c.moveTo(10, -18);
  c.quadraticCurveTo(44, -20, 52, -8);
  c.lineTo(46, 0);
  c.quadraticCurveTo(26, 2, 12, -4);
  c.closePath();
  c.fill();
  c.fillStyle = '#4a2420';
  c.beginPath();
  c.moveTo(44, -10);
  c.lineTo(55, -8);
  c.lineTo(50, 0);
  c.closePath();
  c.fill();
  c.strokeStyle = '#3a1d14';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(50, 1);
  c.quadraticCurveTo(46, 10, 34, 10);
  c.stroke();
  c.fillStyle = '#3a1d14';
  for (const [x, y] of [[32, 2], [37, 4], [33, 7], [39, 8]]) c.fillRect(x, y, 1.6, 1.6);
}

function paintEye(c) {
  c.fillStyle = '#fff4e4';
  c.beginPath();
  c.ellipse(13, -25, 9, 4, -0.1, 0, TAU);
  c.fill();
  c.fillStyle = '#f2c230';
  c.beginPath();
  c.ellipse(16, -16, 7, 4.5, -0.2, 0, TAU);
  c.fill();
  c.fillStyle = '#111';
  c.beginPath();
  c.ellipse(18, -16, 2.2, 3.5, 0, 0, TAU);
  c.fill();
  c.strokeStyle = '#111';
  c.lineWidth = 1.8;
  c.beginPath();
  c.ellipse(16, -16, 7, 4.5, -0.2, 0, TAU);
  c.stroke();
}

function paintHeadStripes(c) {
  c.fillStyle = STRIPE;
  for (const [x, y, length, lean] of [[-6, -34, 12, 3], [2, -35, 14, -2], [-14, -28, 12, 4]]) taperedStripe(c, x, y, length, lean, 4);
  c.save();
  c.rotate(-Math.PI / 2);
  for (const [x, y, length] of [[-2, -26, 18], [-10, -28, 20], [4, -18, 12]]) taperedStripe(c, x, y, length, 2, 4);
  c.restore();
}

function paintHead(c, open) {
  paintEar(c);
  paintRuff(c);
  paintSkull(c);
  paintHeadStripes(c);
  paintMuzzle(c, open);
  paintEye(c);
}

// one leg segment, hanging down from its joint: round fur, stripes from the back edge, a paw on the lower one
function paintLimb(c, [length, top, bottom], color, paw) {
  c.beginPath();
  c.arc(0, 0, top / 2, Math.PI, 0);
  c.bezierCurveTo(top / 2, length * 0.5, bottom / 2, length * 0.7, bottom / 2, length);
  c.lineTo(-bottom / 2, length);
  c.bezierCurveTo(-bottom / 2, length * 0.7, -top / 2, length * 0.5, -top / 2, 0);
  c.closePath();
  const fur = c.createLinearGradient(-top / 2, 0, top / 2, 0);
  fur.addColorStop(0, shade(color, -0.3));
  fur.addColorStop(0.55, shade(color, 0.12));
  fur.addColorStop(1, shade(color, -0.15));
  c.fillStyle = fur;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = STRIPE;
  c.save();
  c.rotate(-Math.PI / 2);
  for (const y of [0.3, 0.55, 0.8]) taperedStripe(c, -length * y, -top / 2 - 2, top * 0.55, 2, 5);
  c.restore();
  c.restore();
  if (!paw) return;
  c.fillStyle = shade('#f2c08a', color === ORANGE ? 0 : -0.25);
  c.beginPath();
  c.ellipse(5, length + 2, 13, 8, 0, 0, TAU);
  c.fill();
  c.strokeStyle = 'rgba(60,30,10,0.6)';
  c.lineWidth = 1.2;
  for (const x of [8, 13]) {
    c.beginPath();
    c.moveTo(x, length - 2);
    c.lineTo(x + 1, length + 8);
    c.stroke();
  }
}

// a sprite with its origin (ox, oy) where it hangs from
function sprite(key, left, top, width, height, paint) {
  return cachedSprite('tiger|' + key, () => Object.assign(makeLayer(width, height, c => {
    c.translate(-left, -top);
    paint(c);
  }), { ox: -left, oy: -top }));
}

const bodySprite = () => sprite('body', -120, -126, 232, 82, paintBody);
const headSprite = open => sprite('head' + open, -48, -52, 108, 96, c => paintHead(c, open));
const limbSprite = (name, segment, far, paw) => sprite(name + far, -26, -24, 56, segment[0] + 40,
  c => paintLimb(c, segment, far ? shade(ORANGE, -0.25) : ORANGE, paw));

// ---------- drawing, every frame ----------
function place(image, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(image, -image.ox, -image.oy, image.lw, image.lh);
  ctx.restore();
}

function drawLeg([x, y], segments, [upper, lower], far, name) {
  place(limbSprite(name + 'Upper', segments[0], far, false), x, y, upper);
  const knee = [x - Math.sin(upper) * segments[0][0], y + Math.cos(upper) * segments[0][0]];
  place(limbSprite(name + 'Lower', segments[1], far, true), knee[0], knee[1], lower);
}

// angles of the upper and lower segment, in radians from straight down (positive swings back)
function frontAngles(stride, phase, leaping) {
  if (leaping) return [-1.25, -1.45];
  const swing = Math.sin(stride + phase), upper = -swing * 0.55;
  return [upper, upper + Math.max(0, Math.cos(stride + phase)) * 1.1];
}

function hindAngles(stride, phase, leaping) {
  if (leaping) return [0.95, 1.3];
  const swing = Math.sin(stride + phase), upper = 0.15 + swing * 0.5;
  return [upper, upper - 0.45 + Math.max(0, Math.cos(stride + phase)) * 0.6];
}

function drawTail(stride) {
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    points.push([-104 - t * 72, -88 + t * 34 - t * t * 70 + Math.sin(stride * 0.8 + t * 3) * 9 * t]);
  }
  ctx.lineCap = 'round';
  for (let i = 1; i < points.length; i++) {
    const t = i / 12;
    ctx.strokeStyle = t > 0.85 || (t > 0.35 && i % 2 === 0) ? STRIPE : ORANGE;
    ctx.lineWidth = 12 - t * 5;
    ctx.beginPath();
    ctx.moveTo(...points[i - 1]);
    ctx.lineTo(...points[i]);
    ctx.stroke();
  }
}

export function drawTiger(x, y, dir, scale, stride, leaping) {
  const bob = leaping ? 0 : -Math.abs(Math.sin(stride)) * 4;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir * scale, scale);
  if (leaping) ctx.rotate(-0.3);
  drawLeg(SHOULDER, FRONT, frontAngles(stride, 1.4, leaping), true, 'front');
  drawLeg(HIP, HIND, hindAngles(stride, Math.PI + 1.4, leaping), true, 'hind');
  drawTail(stride);
  place(bodySprite(), 0, 0, 0);
  drawLeg(HIP, HIND, hindAngles(stride, Math.PI, leaping), false, 'hind');
  drawLeg(SHOULDER, FRONT, frontAngles(stride, 0, leaping), false, 'front');
  place(headSprite(leaping), HEAD[0], HEAD[1] + (leaping ? 0 : Math.sin(stride) * 2), leaping ? -0.15 : 0.08);
  ctx.restore();
}
