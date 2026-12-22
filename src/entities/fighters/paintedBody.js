// The fighter's body, painted in code: one picture per part (torso, upper arm, forearm, thigh,
// shin, foot), shaded like a lit, realistic body, cached per colour and outfit, and hung between
// two skeleton joints. Pictures only change drawing; hit boxes come from the skeleton.
//
// A part is drawn along its bone: t runs from the first joint (0) to the second (length), and
// x points to the front of the limb (the belly, the shin, the biceps) when it hangs straight down.
// profile rows: [t, front half-width, back half-width]; rows past the joints round the ends off.

import { L } from '../../constants/poses.js';
import { ctx } from '../../utils/context.js';
import { makeLayer, cachedSprite, shade } from '../../utils/cache.js';

const SHARP = 2.5;                  // sprite pixels per game pixel
const REAR_SHADE = -0.24;           // the far arm and leg sit in shadow
const CLOTH_ORDER = ['feet', 'bottom', 'top'];
const SHORTS_SWELL = 1.12, TOP_SWELL = 1.07, TROUSER_SWELL = 1.17;

// ---------- shapes ----------
const PARTS = {
  torso: {
    length: L.TORSO, flip: true,
    // where a shirt ends at the top: up the back to the base of the neck, lower in front
    neckline: { back: 98, front: 87 },
    profile: [[-17, 13, 16], [-10, 20, 24], [0, 22, 25.5], [14, 20.5, 25], [28, 20, 25], [44, 24, 25.5], [58, 28.5, 26], [70, 29, 26.5], [80, 25.5, 26.5], [86, 17, 25], [90, 13, 20], [94, 10, 12], [104, 9, 9.5], [110, 5.5, 5.5]],
    shorts: [-20, 16], waistband: [9, 16],
    shadows: [
      // pecs, the line under them, ribs, abs, the hollow of the back
      { x: 9, t: 66, rx: 15, ry: 10, k: 0.22 }, { x: 4, t: 41, rx: 9, ry: 14, k: 0.12 },
      { x: -14, t: 52, rx: 6, ry: 18, k: -0.2 }, { x: 18, t: 30, rx: 5, ry: 12, k: -0.12 },
      // the abs: soft bumps, lit from above
      { x: 13, t: 46, rx: 5, ry: 3.5, k: 0.13 }, { x: 13, t: 38, rx: 5, ry: 3.5, k: 0.13 }, { x: 12.5, t: 30, rx: 5, ry: 3.5, k: 0.11 },
      // under the pecs, and the shoulder blade
      { x: 13, t: 57, rx: 12, ry: 3, k: -0.12 }, { x: -11, t: 52, rx: 5, ry: 10, k: -0.08 },
    ],
  },
  upperArm: {
    length: L.UA,
    profile: [[-12, 7, 7], [-6, 13, 13], [2, 14, 13.5], [12, 13, 12.5], [24, 12.5, 12], [34, 10, 10], [42, 8.5, 8.5], [50, 5.5, 5.5]],
    shadows: [{ x: 2, t: 2, rx: 11, ry: 9, k: 0.22 }, { x: 6, t: 22, rx: 6, ry: 10, k: 0.18 }, { x: -6, t: 24, rx: 5, ry: 12, k: -0.15 }, { x: 0, t: 15, rx: 10, ry: 2.5, k: -0.08 }],
  },
  foreArm: {
    length: L.FA,
    profile: [[-8, 5.5, 5.5], [-2, 9, 9], [8, 10.5, 10], [18, 9.5, 9], [30, 7.5, 7.5], [40, 6.5, 6.5], [46, 4.5, 4.5]],
    shadows: [{ x: 3, t: 9, rx: 6, ry: 9, k: 0.18 }, { x: -5, t: 22, rx: 4, ry: 12, k: -0.12 }],
  },
  thigh: {
    length: L.TH,
    profile: [[-14, 10, 11], [-6, 16.5, 17.5], [6, 17.5, 18], [20, 17, 16.5], [34, 15, 14.5], [46, 12.5, 12], [56, 10.5, 10.5], [64, 6, 6]],
    shorts: [-20, L.TH * 0.78],
    shadows: [{ x: 7, t: 28, rx: 8, ry: 16, k: 0.2 }, { x: -8, t: 30, rx: 6, ry: 18, k: -0.14 }, { x: 6, t: 54, rx: 5, ry: 5, k: 0.16 }, { x: 7, t: 48, rx: 4, ry: 2.5, k: -0.08 }],
  },
  shin: {
    length: L.SH,
    profile: [[-8, 6.5, 6.5], [-1, 10, 10], [10, 9, 13], [22, 8, 12.5], [34, 7, 8.5], [46, 6, 6], [56, 5.5, 6], [61, 3, 3]],
    shadows: [{ x: -6, t: 18, rx: 6, ry: 12, k: 0.16 }, { x: 4, t: 2, rx: 5, ry: 5, k: 0.2 }, { x: 6, t: 26, rx: 2.5, ry: 16, k: 0.12 }, { x: -9, t: 26, rx: 3.5, ry: 10, k: -0.08 }],
  },
};

// the foot hangs from the ankle along the shin; x points to the toes
const FOOT_OUTLINE = [[-8, -6], [3, -7], [9, -2], [17, 3], [25, 6], [27, 10], [24, 12], [4, 12], [-8, 11.5], [-11, 7], [-10, 0]];

// ---------- paths ----------
function outlinePoints(part, swell = 1, from = -Infinity, to = Infinity) {
  const rows = part.profile.filter(([t]) => t >= from - 12 && t <= to + 12);
  return [...rows.map(([t, front]) => [front * swell, t]), ...rows.slice().reverse().map(([t, , back]) => [-back * swell, t])];
}

// a smooth closed curve through the middles of the corners
function traceSmooth(context, points) {
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const n = points.length;
  const start = middle(points[n - 1], points[0]);
  context.beginPath();
  context.moveTo(start[0], start[1]);
  points.forEach((point, i) => {
    const next = middle(point, points[(i + 1) % n]);
    context.quadraticCurveTo(point[0], point[1], next[0], next[1]);
  });
  context.closePath();
}

const extentOf = points => ({
  left: Math.min(...points.map(p => p[0])), right: Math.max(...points.map(p => p[0])),
  top: Math.min(...points.map(p => p[1])), bottom: Math.max(...points.map(p => p[1])),
});

// ---------- light ----------
// across the limb: dark at the back, bright just in front of the middle, a softer front edge
function roundLight(context, left, right, color, strength = 1) {
  const gradient = context.createLinearGradient(left, 0, right, 0);
  gradient.addColorStop(0, shade(color, -0.42 * strength));
  gradient.addColorStop(0.3, shade(color, -0.14 * strength));
  gradient.addColorStop(0.62, shade(color, 0.14 * strength));
  gradient.addColorStop(0.82, color);
  gradient.addColorStop(1, shade(color, -0.2 * strength));
  return gradient;
}

function softSpot(context, { x, t, rx, ry, k }) {
  context.save();
  context.translate(x, t);
  context.scale(1, ry / rx);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, rx);
  const tone = k > 0 ? '255,240,225' : '60,25,10';
  gradient.addColorStop(0, `rgba(${tone},${Math.abs(k)})`);
  gradient.addColorStop(1, `rgba(${tone},0)`);
  context.fillStyle = gradient;
  context.fillRect(-rx, -rx, rx * 2, rx * 2);
  context.restore();
}

function drawCreases(context, creases, color) {
  context.strokeStyle = color;
  context.lineWidth = 1.3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const line of creases) {
    context.beginPath();
    line.forEach(([x, t], i) => (i ? context.lineTo(x, t) : context.moveTo(x, t)));
    context.stroke();
  }
}

function paintSkin(context, part, points, skin) {
  const box = extentOf(points);
  traceSmooth(context, points);
  context.save();
  context.clip();
  context.fillStyle = roundLight(context, box.left, box.right, skin);
  context.fillRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
  for (const spot of part.shadows) softSpot(context, spot);
  context.restore();
}

function strokeEdge(context, points, color) {
  traceSmooth(context, points);
  context.lineWidth = 1.1;
  context.strokeStyle = color;
  context.stroke();
}

// the sides only: the round end over the next joint is hidden in the limb it overlaps, so no seam shows
function strokeSides(context, part, points, color) {
  const box = extentOf(points);
  context.save();
  clipRows(context, part.flip ? -40 : -2, part.flip ? 200 : part.length, box);
  strokeEdge(context, points, color);
  context.restore();
}

// ---------- cloth ----------
function clipRows(context, from, to, box) {
  context.beginPath();
  context.rect(box.left - 4, from, box.right - box.left + 8, to - from);
  context.clip();
}

// a shirt's top edge follows the shoulders: high at the back, curving down to the neckline in front
function clipNeckline(context, from, box, { back, front }) {
  const left = box.left - 4, right = box.right + 4;
  context.beginPath();
  context.moveTo(left, from);
  context.lineTo(right, from);
  context.lineTo(right, front);
  context.bezierCurveTo(right * 0.4, front, right * 0.15, back, left * 0.3, back);
  context.lineTo(left, back);
  context.closePath();
  context.clip();
}

// a top that reaches the shoulders ends at the neckline, not in a straight cut
const reachesNeck = (part, to) => part.neckline && to >= part.length * 0.85;

function folds(context, box, from, to, color) {
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.globalAlpha = 0.28;
  const step = Math.max(16, (to - from) / 3);
  for (let t = from + step * 0.6; t < to - 3; t += step) {
    context.beginPath();
    context.moveTo(box.left * 0.6, t);
    context.quadraticCurveTo(0, t + 3, box.right * 0.5, t - 1);
    context.stroke();
  }
  context.globalAlpha = 1;
}

// prints on cloth, inside its outline
const PATTERNS = {
  stripes(context, box, from, to) {             // two white lines down the outer side
    context.fillStyle = '#f5f5f5';
    context.fillRect(-3.5, from, 2, to - from);
    context.fillRect(1, from, 2, to - from);
  },
  hoops(context, box, from, to, color) {        // bands across, like a football shirt
    context.fillStyle = shade(color, 0.75);
    for (let t = from + 5; t < to; t += 15) context.fillRect(box.left, t, box.right - box.left, 6);
  },
  tartan(context, box, from, to, color) {
    context.globalAlpha = 0.45;
    context.fillStyle = shade(color, -0.5);
    for (let t = from; t < to; t += 9) context.fillRect(box.left, t, box.right - box.left, 3);
    for (let x = box.left; x < box.right; x += 9) context.fillRect(x, from, 3, to - from);
    context.fillStyle = '#ffeb3b';
    for (let t = from + 5; t < to; t += 18) context.fillRect(box.left, t, box.right - box.left, 0.8);
    context.globalAlpha = 1;
  },
  dots(context, box, from, to, color) {         // a loud beach print
    context.fillStyle = shade(color, 0.7);
    let row = 0;
    for (let t = from + 4; t < to; t += 8, row++)
      for (let x = box.left + (row % 2) * 4; x < box.right; x += 8) {
        context.beginPath();
        context.arc(x, t, 1.8, 0, Math.PI * 2);
        context.fill();
      }
  },
};

// a stretch of cloth over the part, between rows from and to
function paintCloth(context, part, color, [from, end], swell, { sheen = 0.1, foldLines = true, pattern } = {}) {
  const neck = reachesNeck(part, end), to = neck ? part.neckline.back : end;
  const points = outlinePoints(part, swell, from, to);
  const box = extentOf(points);
  context.save();
  if (neck) clipNeckline(context, from, box, part.neckline);
  else clipRows(context, from, to, box);
  traceSmooth(context, points);
  context.fillStyle = roundLight(context, box.left, box.right, color, 0.9);
  context.fill();
  context.save();
  context.clip();
  PATTERNS[pattern]?.(context, box, from, to, color);
  if (sheen) softSpot(context, { x: box.right * 0.35, t: (from + to) / 2, rx: (box.right - box.left) * 0.3, ry: (to - from) * 0.6, k: sheen });
  if (foldLines) folds(context, box, from, to, shade(color, -0.4));
  context.restore();
  strokeEdge(context, points, shade(color, -0.55));
  context.restore();
}

// boxing trunks: satin with a waistband and a stripe down the side
function paintShorts(context, part, colors) {
  const [from, to] = part.shorts;
  paintCloth(context, part, colors.shorts, [from, to], SHORTS_SWELL, { sheen: 0.3 });
  const box = extentOf(outlinePoints(part, SHORTS_SWELL, from, to));
  context.save();
  traceSmooth(context, outlinePoints(part, SHORTS_SWELL, from, to));
  context.clip();
  context.fillStyle = colors.trim;
  if (part.waistband) context.fillRect(box.left, part.waistband[0], box.right - box.left, part.waistband[1] - part.waistband[0]);
  else {
    context.fillRect(box.left, to - 4, box.right - box.left, 4);        // the hem
    context.fillRect(-2.5, from, 5, to - from);                          // the side stripe
  }
  context.restore();
}

const rowsOf = (part, [from, to]) => [Math.max(-40, from * part.length), Math.min(part.length + 40, to * part.length)];

function paintWardrobe(context, part, name, cloth) {
  for (const piece of cloth) {
    const swell = piece.slot === 'bottom' ? TROUSER_SWELL : piece.slot === 'top' ? TOP_SWELL : 1.08;
    paintCloth(context, part, piece.paint, rowsOf(part, piece.covers[name]), swell, { sheen: piece.slot === 'feet' ? 0.25 : 0.08, pattern: piece.pattern });
  }
}

// ---------- the foot ----------
function paintFoot(context, skin, shoe) {
  traceSmooth(context, FOOT_OUTLINE);
  context.save();
  context.clip();
  const gradient = context.createLinearGradient(0, -7, 0, 12);
  gradient.addColorStop(0, shade(skin, 0.1));
  gradient.addColorStop(1, shade(skin, -0.35));
  context.fillStyle = gradient;
  context.fillRect(-12, -8, 40, 21);
  context.globalAlpha = 0.4;
  drawCreases(context, [[[19, 7], [19, 11]], [[22, 7.5], [22.5, 11]], [[5, 2], [11, 4]]], shade(skin, -0.45));
  context.restore();
  strokeEdge(context, FOOT_OUTLINE, shade(skin, -0.55));
  if (!shoe) return;
  if (shoe.key === 'sandals') { paintSandal(context, shoe.paint); return; }
  const shoeOutline = FOOT_OUTLINE.map(([x, y]) => [x * 1.06, y < 0 ? y - 1 : y + 0.5]);
  traceSmooth(context, shoeOutline);
  const leather = context.createLinearGradient(0, -8, 0, 12);
  leather.addColorStop(0, shade(shoe.paint, 0.15));
  leather.addColorStop(1, shade(shoe.paint, -0.35));
  context.fillStyle = leather;
  context.fill();
  strokeEdge(context, shoeOutline, shade(shoe.paint, -0.6));
  if (shoe.key === 'socks') return;
  context.fillStyle = SOLES[shoe.key] || shade(shoe.paint, -0.55);
  context.fillRect(-11, 10, 39, 3);
  if (shoe.key === 'dress') softSpot(context, { x: 16, t: 1, rx: 6, ry: 3, k: 0.55 });
  if (shoe.key === 'hightops' || shoe.key === 'sneakers') drawCreases(context, [[[4, -3], [12, 2]], [[2, 0], [10, 5]]], '#f5f5f5');
}

const SOLES = { sneakers: '#f2f2f2', hightops: '#f2f2f2', dress: '#1a1a1a' };

// a sole under the bare foot and two straps over it
function paintSandal(context, color) {
  context.fillStyle = shade(color, -0.3);
  context.fillRect(-11, 11, 39, 2.5);
  context.fillStyle = color;
  context.save();
  traceSmooth(context, FOOT_OUTLINE);
  context.clip();
  context.fillRect(4, -8, 4, 22);
  context.fillRect(13, -8, 4, 22);
  context.restore();
}

// ---------- sprites ----------
const MARGIN = 4;

function partFrame(name) {
  if (name === 'foot') return { left: -14, right: 31, top: -10, bottom: 16 };
  const box = extentOf(outlinePoints(PARTS[name], TROUSER_SWELL));
  return { left: Math.floor(box.left) - MARGIN, right: Math.ceil(box.right) + MARGIN, top: Math.floor(box.top) - MARGIN, bottom: Math.ceil(box.bottom) + MARGIN };
}

const FRAMES = Object.fromEntries([...Object.keys(PARTS), 'foot'].map(name => [name, partFrame(name)]));

function paintPart(name, colors, cloth, isRear) {
  const frame = FRAMES[name], part = PARTS[name];
  const width = frame.right - frame.left, height = frame.bottom - frame.top;
  const tone = color => (isRear ? shade(color, REAR_SHADE) : color);
  const toned = { skin: tone(colors.skin), shorts: tone(colors.shorts), trim: tone(colors.trim) };
  const tonedCloth = cloth.map(piece => ({ ...piece, paint: tone(piece.paint) }));
  return makeLayer(width, height, context => {
    context.translate(-frame.left, -frame.top);
    if (name === 'foot') { paintFoot(context, toned.skin, tonedCloth.find(piece => piece.slot === 'feet')); return; }
    const points = outlinePoints(part);
    paintSkin(context, part, points, toned.skin);
    strokeSides(context, part, points, shade(toned.skin, -0.5));
    if (part.shorts) paintShorts(context, part, toned);
    paintWardrobe(context, part, name, tonedCloth);
  }, SHARP);
}

function clothFor(pieces, name) {
  const covers = piece => piece.covers?.[name] || (name === 'foot' && piece.slot === 'feet');
  return CLOTH_ORDER.flatMap(slot => pieces.filter(piece => piece.slot === slot && covers(piece)));
}

function partSprite(name, body, isRear) {
  const { skin, shorts, trim } = body.colors;
  const cloth = clothFor(body.cloth, name);
  const key = cloth.map(piece => piece.key + piece.paint).join(',');
  return cachedSprite(`painted|${name}|${skin}|${shorts}|${trim}|${isRear}|${key}`, () => paintPart(name, body.colors, cloth, isRear));
}

// the torso is painted facing +x but hung hip to shoulder, which turns it round: mirror it back
function hang(name, sprite, from, to) {
  const frame = FRAMES[name];
  ctx.save();
  ctx.translate(from[0], from[1]);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2);
  if (PARTS[name]?.flip) ctx.scale(-1, 1);
  ctx.drawImage(sprite, frame.left, frame.top, sprite.lw, sprite.lh);
  ctx.restore();
}

// how far the front of a shirt sits from the spine, t up from the hip, for things drawn on it
export function shirtFront(t) {
  const rows = PARTS.torso.profile;
  const next = rows.findIndex(([row]) => row >= t);
  if (next <= 0) return rows[Math.max(0, next)][1] * TOP_SWELL;
  const [t0, f0] = rows[next - 1], [t1, f1] = rows[next];
  return (f0 + (f1 - f0) * (t - t0) / (t1 - t0)) * TOP_SWELL;
}

// body: { colors, cloth } where cloth is the list from outfitPieces()
export function drawArm(body, { shoulder, elbow, hand }, isRear) {
  hang('foreArm', partSprite('foreArm', body, isRear), elbow, hand);
  hang('upperArm', partSprite('upperArm', body, isRear), shoulder, elbow);
}

export function drawLeg(body, { hip, knee, ankle }, isRear) {
  const belowAnkle = [2 * ankle[0] - knee[0], 2 * ankle[1] - knee[1]];
  hang('foot', partSprite('foot', body, isRear), ankle, belowAnkle);
  hang('shin', partSprite('shin', body, isRear), knee, ankle);
  hang('thigh', partSprite('thigh', body, isRear), hip, knee);
}

export function drawTorso(body, { hip, shoulder }) {
  hang('torso', partSprite('torso', body, false), hip, shoulder);
}
