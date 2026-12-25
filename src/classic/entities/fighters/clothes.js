// Clothes that are shapes rather than tinted skin: hats, the hood, the skirt and the belt.
// Drawn in body space (x forward, y down), like the rest of the fighter.

import { TAU } from '../../../shared/constants/screen.js';
import { ctx } from '../../../shared/utils/context.js';
import { shade } from '../../../shared/utils/cache.js';
import { outline, moveTo, lineTo, seg, circlePath } from '../../../shared/utils/canvas.js';
import { OUT, LINE } from './bodyParts.js';
import { shirtFront } from './paintedBody.js';

const HORN = '#f3e5c8', GOLD_EDGE = '#8d6e00', BELT = '#151515', SHIRT = '#f4f4f4', TIE = '#b71c1c';

const pieceIn = (cloth, slot) => cloth.find(piece => piece.slot === slot);

function fillAndOutline(color, width = 2.5) {
  ctx.fillStyle = color;
  ctx.fill();
  outline(OUT, width * LINE);
}

// the upper half of an ellipse, closed along its bottom
function dome(x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, Math.PI, TAU);
  ctx.closePath();
}

// ---------- hats: head space, centre of the face at 0,0; the head is 68 x 82 ----------
const HATS = {
  cap(color) {
    dome(-2, -22, 36, 26);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.ellipse(36, -22, 25, 6, 0.08, 0, TAU);
    fillAndOutline(shade(color, -0.3));
    ctx.strokeStyle = shade(color, -0.35);
    ctx.lineWidth = 1.5;
    seg([-2, -48], [-2, -23]);
    circlePath(-2, -48, 3.5);
    fillAndOutline(shade(color, -0.2), 1.5);
  },
  beanie(color) {
    dome(0, -20, 37, 32);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.roundRect(-38, -27, 76, 13, 5);
    fillAndOutline(shade(color, -0.2));
    ctx.strokeStyle = shade(color, -0.4);
    ctx.lineWidth = 1.5;
    for (let x = -30; x <= 30; x += 7.5) seg([x, -25], [x, -16]);
    circlePath(0, -54, 9);
    fillAndOutline(shade(color, 0.3), 2);
  },
  kippah(color) {
    ctx.beginPath();
    ctx.ellipse(-6, -34, 21, 9, -0.12, Math.PI, TAU);
    ctx.closePath();
    fillAndOutline(color, 2);
    ctx.strokeStyle = shade(color, 0.45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-6, -34, 15, 5, -0.12, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  },
  cowboy(color) {
    ctx.beginPath();
    moveTo([-27, -32]);
    ctx.bezierCurveTo(-30, -60, -20, -74, -8, -64);
    ctx.quadraticCurveTo(0, -58, 8, -64);
    ctx.bezierCurveTo(20, -74, 30, -60, 27, -32);
    ctx.closePath();
    fillAndOutline(color);
    ctx.beginPath();
    ctx.rect(-27, -40, 54, 8);
    fillAndOutline(shade(color, -0.45), 1.5);
    ctx.beginPath();
    moveTo([-64, -36]);
    ctx.quadraticCurveTo(-60, -26, -30, -27);
    ctx.lineTo(30, -27);
    ctx.quadraticCurveTo(60, -26, 64, -36);
    ctx.quadraticCurveTo(0, -20, -64, -36);
    ctx.closePath();
    fillAndOutline(shade(color, -0.15));
  },
  headband(color) {
    // wrapped round the forehead: curved, and a little narrower than the head
    ctx.beginPath();
    moveTo([-31, -27]);
    ctx.quadraticCurveTo(0, -36, 31, -27);
    ctx.lineTo(32, -17);
    ctx.quadraticCurveTo(0, -25, -32, -17);
    ctx.closePath();
    fillAndOutline(color, 1.5);
    ctx.strokeStyle = shade(color, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    moveTo([-26, -25]);
    ctx.quadraticCurveTo(0, -32, 26, -25);
    ctx.stroke();
    ctx.beginPath();
    moveTo([-32, -27]);
    ctx.quadraticCurveTo(-48, -24, -58, -6);
    ctx.lineTo(-52, -4);
    ctx.quadraticCurveTo(-44, -18, -32, -21);
    ctx.moveTo(-32, -25);
    ctx.quadraticCurveTo(-52, -20, -64, -12);
    ctx.lineTo(-60, -7);
    ctx.quadraticCurveTo(-48, -14, -32, -21);
    fillAndOutline(color, 1.5);
  },
  party(color) {
    ctx.beginPath();
    moveTo([-19, -36]);
    lineTo([6, -92]);
    lineTo([21, -33]);
    ctx.closePath();
    fillAndOutline(color);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = shade(color, 0.55);
    ctx.lineWidth = 5;
    for (const y of [-46, -60, -74]) seg([-30, y + 8], [30, y - 8]);
    ctx.restore();
    circlePath(6, -93, 7);
    fillAndOutline('#ffffff', 2);
  },
  crown(color) {
    ctx.beginPath();
    moveTo([-28, -32]);
    for (const [x, y] of [[-30, -66], [-16, -48], [0, -72], [16, -48], [30, -66], [28, -32]]) lineTo([x, y]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    outline(GOLD_EDGE, 2.5 * LINE);
    ctx.beginPath();
    ctx.rect(-28, -42, 56, 10);
    ctx.fillStyle = shade(color, -0.2);
    ctx.fill();
    outline(GOLD_EDGE, 1.5 * LINE);
    for (const [x, gem] of [[-15, '#d50000'], [0, '#2962ff'], [15, '#00c853']]) {
      circlePath(x, -37, 3.5);
      ctx.fillStyle = gem;
      ctx.fill();
    }
  },
  viking(color) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      moveTo([side * 30, -32]);
      ctx.quadraticCurveTo(side * 62, -40, side * 58, -76);
      ctx.quadraticCurveTo(side * 50, -50, side * 28, -46);
      ctx.closePath();
      fillAndOutline(HORN, 2);
    }
    dome(0, -22, 38, 32);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.rect(-39, -28, 78, 9);
    fillAndOutline(shade(color, -0.25), 2);
    ctx.fillStyle = shade(color, 0.45);
    for (let x = -30; x <= 30; x += 12) { circlePath(x, -23.5, 2); ctx.fill(); }
    ctx.beginPath();
    ctx.rect(-3, -53, 6, 30);
    fillAndOutline(shade(color, -0.25), 1.5);
  },
  beret(color) {
    ctx.beginPath();
    ctx.ellipse(-6, -36, 36, 11, -0.18, 0, TAU);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.ellipse(-2, -30, 30, 4, -0.18, 0, Math.PI);
    fillAndOutline(shade(color, -0.35), 1.5);
    circlePath(-4, -48, 3);
    fillAndOutline(color, 1.5);
  },
  tophat(color) {
    ctx.beginPath();
    ctx.ellipse(0, -34, 44, 8, 0, 0, TAU);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.roundRect(-24, -96, 48, 62, 4);
    fillAndOutline(color);
    ctx.fillStyle = shade(color, 0.25);
    ctx.fillRect(-20, -92, 7, 54);
    ctx.beginPath();
    ctx.rect(-24, -48, 48, 9);
    fillAndOutline(TIE, 1.5);
  },
  bucket(color) {
    ctx.beginPath();
    moveTo([-50, -22]);
    lineTo([-30, -36]);
    lineTo([30, -36]);
    lineTo([50, -22]);
    ctx.quadraticCurveTo(0, -30, -50, -22);
    fillAndOutline(shade(color, -0.15));
    ctx.beginPath();
    moveTo([-30, -34]);
    ctx.bezierCurveTo(-28, -66, 28, -66, 30, -34);
    ctx.closePath();
    fillAndOutline(color);
  },
  hardhat(color) {
    dome(0, -24, 40, 32);
    fillAndOutline(color);
    ctx.beginPath();
    ctx.ellipse(4, -24, 48, 6, 0, 0, TAU);
    fillAndOutline(shade(color, -0.15));
    ctx.beginPath();
    ctx.roundRect(-5, -56, 10, 32, 4);
    fillAndOutline(shade(color, 0.2), 1.5);
  },
  santa(color) {
    ctx.translate(0, 6);
    ctx.beginPath();
    moveTo([-34, -28]);
    ctx.quadraticCurveTo(-20, -86, 30, -84);
    ctx.quadraticCurveTo(58, -78, 60, -50);
    ctx.quadraticCurveTo(30, -70, 34, -28);
    ctx.closePath();
    fillAndOutline(color);
    circlePath(60, -46, 9);
    fillAndOutline('#ffffff', 2);
    ctx.beginPath();
    ctx.roundRect(-40, -38, 80, 15, 7);
    fillAndOutline('#ffffff', 2);
  },
  chef(color) {
    for (const [x, y, r] of [[-20, -62, 17], [20, -62, 17], [0, -76, 20], [-8, -54, 16], [10, -54, 16]]) {
      circlePath(x, y, r);
      fillAndOutline(color, 2);
    }
    ctx.beginPath();
    ctx.roundRect(-30, -50, 60, 22, 4);
    fillAndOutline(color, 2);
    ctx.strokeStyle = shade(color, -0.2);
    ctx.lineWidth = 1.5;
    for (const x of [-15, 0, 15]) seg([x, -48], [x, -31]);
  },
  wizard(color) {
    ctx.beginPath();
    moveTo([-34, -32]);
    ctx.quadraticCurveTo(-4, -70, 14, -118);
    ctx.quadraticCurveTo(18, -70, 34, -32);
    ctx.closePath();
    fillAndOutline(color);
    ctx.beginPath();
    ctx.ellipse(0, -32, 50, 9, 0, 0, TAU);
    fillAndOutline(shade(color, -0.2));
    ctx.fillStyle = '#ffeb3b';
    for (const [x, y] of [[-6, -54], [8, -78], [-14, -40]]) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2 : 5;
        ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      }
      ctx.fill();
    }
  },
  bandana(color) {
    dome(0, -16, 37, 28);
    fillAndOutline(color);
    ctx.fillStyle = shade(color, 0.6);
    for (const [x, y] of [[-20, -26], [-2, -34], [16, -26], [-10, -20], [8, -20], [24, -18]]) { circlePath(x, y, 2.2); ctx.fill(); }
    ctx.beginPath();
    moveTo([-34, -20]);
    lineTo([-56, -8]);
    lineTo([-50, 0]);
    lineTo([-34, -14]);
    lineTo([-48, 8]);
    lineTo([-40, 12]);
    lineTo([-31, -12]);
    fillAndOutline(color, 1.5);
  },
  mohawk(color) {
    ctx.beginPath();
    moveTo([-28, -28]);
    for (let i = 0; i <= 6; i++) {
      const angle = Math.PI * (1.1 + i * 0.13), tip = angle + 0.06;
      lineTo([Math.cos(angle) * 40, Math.sin(angle) * 46 - 2]);
      lineTo([Math.cos(tip) * 60, Math.sin(tip) * 66 - 4]);
    }
    lineTo([30, -26]);
    ctx.quadraticCurveTo(0, -40, -28, -28);
    fillAndOutline(color, 2);
  },
};

// face pieces are drawn for eyes at (-12, -4) and (12, -4) and the mouth at (0, 17); faceFrame moves them onto the real face
const EYE_SPREAD = 24, EYE_Y = -4, MOUTH_DROP = 21;
const FACES = {
  sunglasses(color) {
    for (const x of [-12, 12]) {
      ctx.beginPath();
      ctx.roundRect(x - 10, -10, 20, 12, 5);
      fillAndOutline(color, 1.5);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - 6, -8, 5, 2);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    seg([-2, -6], [2, -6]);
    seg([-22, -6], [-33, -9]);
  },
  glasses(color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    for (const x of [-12, 12]) {
      circlePath(x, -4, 8.5);
      ctx.stroke();
    }
    seg([-3.5, -5], [3.5, -5]);
    seg([-20.5, -5], [-33, -8]);
  },
  mustache(color) {
    ctx.beginPath();
    moveTo([0, 10]);
    ctx.quadraticCurveTo(-10, 6, -20, 16);
    ctx.quadraticCurveTo(-10, 12, 0, 15);
    ctx.quadraticCurveTo(10, 12, 20, 16);
    ctx.quadraticCurveTo(10, 6, 0, 10);
    fillAndOutline(color, 1);
  },
  eyepatch(color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    seg([-34, -18], [30, 2]);
    ctx.beginPath();
    ctx.ellipse(12, -4, 10, 8, 0.2, 0, TAU);
    fillAndOutline(color, 1.5);
  },
  clown(color) {
    circlePath(0, 6, 8);
    fillAndOutline(color, 1.5);
    circlePath(-2.5, 3.5, 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fill();
  },
  mouthguard(color) {
    ctx.beginPath();
    ctx.roundRect(-11, 13.5, 22, 7, 3);
    fillAndOutline(color, 1.2);
  },
};

function drawPieceOnHead(piece, drawers, x, y, tilt, scale, face, fit) {
  if (!piece || !drawers[piece.key]) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  if (face) fit(face);
  drawers[piece.key](piece.paint);
  ctx.restore();
}

function fitToCrown({ x, y, angle, wide, high }) {
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(wide, high);
}

function fitToFace({ x, y, angle, spread, drop }) {
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(spread / EYE_SPREAD, drop / MOUTH_DROP);
  ctx.translate(0, -EYE_Y);
}

// what is worn on the face, then on top of the head
// face and crown: the fighter's eyes and mouth and the top of his head (faceFrame and crownFrame in bodyParts.js),
// or null for the standard head
export function drawHat(cloth, x, y, tilt, scale = 1, face = null, crown = null) {
  drawPieceOnHead(pieceIn(cloth, 'face'), FACES, x, y, tilt, scale, face, fitToFace);
  drawPieceOnHead(pieceIn(cloth, 'head'), HATS, x, y, tilt, scale, crown, fitToCrown);
}

// ---------- behind the head: the hood of a hoodie ----------
// the hood is down, bunched behind the neck, so it fits every head
export function drawHood({ at, lean, cloth }) {
  const top = pieceIn(cloth, 'top');
  if (top?.extra !== 'hood') return;
  const [x, y] = at(90, -15), [ix, iy] = at(97, -12);
  ctx.beginPath();
  ctx.ellipse(x, y, 14, 21, lean + 0.25, 0, TAU);
  fillAndOutline(shade(top.paint, -0.12));
  ctx.beginPath();
  ctx.ellipse(ix, iy, 8, 11, lean + 0.25, 0, TAU);
  ctx.fillStyle = shade(top.paint, -0.45);
  ctx.fill();
}

// ---------- over the body ----------
function drawStrings({ at, cloth }) {
  const top = pieceIn(cloth, 'top');
  if (top?.extra !== 'hood') return;
  ctx.strokeStyle = shade(top.paint, 0.5);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  seg(at(86, 10), at(64, 13));
  seg(at(86, 16), at(66, 19));
}

function drawBelt({ at, cloth }) {
  const top = pieceIn(cloth, 'top');
  if (top?.extra !== 'belt') return;
  ctx.lineCap = 'round';
  ctx.strokeStyle = BELT;
  ctx.lineWidth = 8;
  seg(at(14, -24), at(14, 25));
  ctx.lineWidth = 5;
  seg(at(14, 24), at(-6, 30));
  seg(at(14, 24), at(-4, 20));
}

// a point on the front of the shirt, t up from the hip, pulled in by inset
const onFront = (at, t, inset = 0) => at(t, shirtFront(t) - inset);

function drawSuit({ at }, top) {
  ctx.beginPath();
  moveTo(onFront(at, 88, 2));
  lineTo(onFront(at, 84, -1));
  lineTo(onFront(at, 50, -1));
  lineTo(onFront(at, 58, 9));
  lineTo(onFront(at, 86, 10));
  ctx.closePath();
  ctx.fillStyle = SHIRT;
  ctx.fill();
  ctx.beginPath();
  moveTo(onFront(at, 84, 1));
  lineTo(onFront(at, 80, -1.5));
  lineTo(onFront(at, 46, -1.5));
  lineTo(onFront(at, 42, 1.5));
  lineTo(onFront(at, 50, 4));
  lineTo(onFront(at, 80, 4));
  ctx.closePath();
  fillAndOutline(TIE, 1);
  ctx.strokeStyle = shade(top.paint, -0.5);
  ctx.lineWidth = 1.5;
  seg(onFront(at, 86, 11), onFront(at, 50, 0));
  ctx.fillStyle = shade(top.paint, -0.6);
  for (const t of [36, 26]) { circlePath(...onFront(at, t, 2), 1.8); ctx.fill(); }
}

function drawCollar({ at }, top) {
  ctx.beginPath();
  moveTo(at(92, -10));
  lineTo(at(86, shirtFront(86) + 1));
  lineTo(at(76, shirtFront(76) - 4));
  lineTo(at(84, 0));
  ctx.closePath();
  fillAndOutline(shade(top.paint, -0.15), 1.2);
  ctx.fillStyle = shade(top.paint, -0.5);
  for (const t of [74, 66]) { circlePath(...onFront(at, t, 3), 1.4); ctx.fill(); }
}

function drawZip({ at }, top) {
  ctx.strokeStyle = top.key === 'leather' ? '#c0c0c0' : '#f5f5f5';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let t = 6; t <= 88; t += 4) lineTo(onFront(at, t, 2.5));
  ctx.stroke();
  if (top.key !== 'leather') return;
  ctx.beginPath();
  moveTo(onFront(at, 88, 1));
  lineTo(onFront(at, 70, -2));
  lineTo(onFront(at, 74, 9));
  ctx.closePath();
  fillAndOutline(shade(top.paint, 0.15), 1);
}

function drawVest({ at }, top) {
  ctx.fillStyle = '#d7ccc8';
  for (const t of [62, 50, 38, 26]) { circlePath(...onFront(at, t, 3), 1.8); ctx.fill(); }
  ctx.strokeStyle = shade(top.paint, -0.5);
  ctx.lineWidth = 1.2;
  seg(onFront(at, 30, 14), onFront(at, 30, 4));
}

const TOP_DETAILS = { belt: drawBelt, hood: drawStrings, suit: drawSuit, collar: drawCollar, zip: drawZip, vest: drawVest };

export function drawTopDetails(body) {
  const top = pieceIn(body.cloth, 'top');
  TOP_DETAILS[top?.extra]?.(body, top);
}

// ---------- behind everything: a cape from the shoulders ----------
export function drawCape({ at, sk, cloth }) {
  const top = pieceIn(cloth, 'top');
  if (top?.extra !== 'cape') return;
  const lowest = Math.max(sk.fKnee[1], sk.rKnee[1]);
  const sway = Math.sin(sk.tA * 0.05) * 6;
  ctx.beginPath();
  moveTo(at(88, 10));
  lineTo(at(86, -18));
  ctx.quadraticCurveTo(at(30, -44)[0], at(30, -44)[1], sk.hip[0] - 46 + sway, lowest + 6);
  lineTo([sk.hip[0] - 6 + sway, lowest + 12]);
  ctx.quadraticCurveTo(at(40, -12)[0], at(40, -12)[1], at(84, 8)[0], at(84, 8)[1]);
  ctx.closePath();
  fillAndOutline(top.paint);
  ctx.strokeStyle = shade(top.paint, -0.35);
  ctx.lineWidth = 1.5;
  seg(at(80, -12), [sk.hip[0] - 30 + sway, lowest + 6]);
}

const along = (a, b, share) => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];

// the hem over one knee: it follows the knee, but cloth only spreads so far and always hangs down a little
const HEM_BACK = -48, HEM_FRONT = 66, HEM_DROP = 54, HEM_FLARE = 20, SEAT = 34, BULGE = 26;
function hemOver(hip, knee) {
  const [x, y] = along(hip, knee, 1.04);
  return [hip[0] + Math.min(HEM_FRONT, Math.max(HEM_BACK, x - hip[0])), Math.max(y, hip[1] + HEM_DROP)];
}

// a point beside the middle of the thigh, on its outer side (side -1 behind, 1 in front)
function bulge(hip, knee, side) {
  const length = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]) || 1;
  const across = [(knee[1] - hip[1]) / length * side, -(knee[0] - hip[0]) / length * side];
  const middle = along(hip, knee, 0.55);
  return [middle[0] + across[0] * BULGE, middle[1] + across[1] * BULGE];
}

// the hem from back to front in soft scallops (folds); a kilt hangs straighter
function traceHem(back, front, folds, sag) {
  for (let i = 1; i <= folds; i++) {
    const from = along(back, front, (i - 1) / folds), to = along(back, front, i / folds);
    ctx.quadraticCurveTo((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + sag, to[0], to[1]);
  }
}

// a skirt from the waist to the knees: wide enough over the hips to hide the trunks, the sides curved,
// spread by the knees but hanging under gravity, with folds down to the hem
export function drawSkirt({ sk, at, cloth }) {
  const skirt = pieceIn(cloth, 'bottom');
  if (skirt?.extra !== 'skirt') return;
  const kilt = skirt.pattern === 'tartan';
  const knees = [sk.rKnee, sk.fKnee].sort((a, b) => a[0] - b[0]);
  const back = hemOver(sk.hip, knees[0]), front = hemOver(sk.hip, knees[1]);
  back[0] = Math.min(back[0] - HEM_FLARE, sk.hip[0] - SEAT);
  front[0] += HEM_FLARE;
  const waistBack = at(20, -29), waistFront = at(20, 28), waistMiddle = at(22, 0);
  // each side bulges out over its thigh, so a raised knee lifts the cloth instead of poking out; the back always covers the seat
  const hipBack = bulge(sk.hip, knees[0], -1), hipFront = bulge(sk.hip, knees[1], 1);
  hipBack[0] = Math.min(hipBack[0], at(2, -33)[0], sk.hip[0] - SEAT - 10);
  hipFront[0] = Math.max(hipFront[0], at(2, 32)[0]);
  const trace = () => {
    ctx.beginPath();
    moveTo(waistBack);
    ctx.quadraticCurveTo(hipBack[0], hipBack[1], back[0], back[1]);
    traceHem(back, front, kilt ? 3 : 5, kilt ? 3 : 7);
    ctx.quadraticCurveTo(hipFront[0], hipFront[1], waistFront[0], waistFront[1]);
    ctx.quadraticCurveTo(waistMiddle[0], waistMiddle[1], waistBack[0], waistBack[1]);
    ctx.closePath();
  };
  trace();
  fillAndOutline(skirt.paint);
  if (kilt) drawTartan(skirt.paint, waistBack, back, front, waistFront);
  trace();
  drawFolds(skirt.paint, waistBack, waistFront, back, front, kilt ? 6 : 4);
  ctx.lineWidth = 5;
  ctx.strokeStyle = shade(skirt.paint, -0.25);
  ctx.beginPath();
  moveTo(waistBack);
  ctx.quadraticCurveTo(waistMiddle[0], waistMiddle[1], waistFront[0], waistFront[1]);
  ctx.stroke();
}

// pleats from the waistband down to the hem, fanning out like the cloth
function drawFolds(color, waistBack, waistFront, back, front, count) {
  ctx.save();
  ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 1; i < count; i++) {
    const share = i / count, top = along(waistBack, waistFront, share), bottom = along(back, front, share);
    ctx.strokeStyle = shade(color, -0.28);
    ctx.lineWidth = 1.6;
    seg(along(top, bottom, 0.15), [bottom[0], bottom[1] + 4]);
    ctx.strokeStyle = shade(color, 0.18);
    ctx.lineWidth = 1.2;
    seg(along(top, bottom, 0.3), [bottom[0] + 3, bottom[1] + 4]);
  }
  ctx.restore();
}

// a check of dark bands and thin yellow lines, inside the kilt
function drawTartan(color, waistBack, back, front, waistFront) {
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = shade(color, -0.55);
  ctx.lineWidth = 3;
  for (let share = 0.1; share < 1; share += 0.18) {
    seg(along(waistBack, back, share), along(waistFront, front, share));
    seg(along(waistBack, waistFront, share), along(back, front, share));
  }
  ctx.strokeStyle = '#ffeb3b';
  ctx.lineWidth = 0.8;
  for (let share = 0.19; share < 1; share += 0.36) seg(along(waistBack, back, share), along(waistFront, front, share));
  ctx.restore();
}
