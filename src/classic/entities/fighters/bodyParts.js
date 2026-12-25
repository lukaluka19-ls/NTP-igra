// Gloves, heads and the capsule shapes of after-images.

import { D2R, TAU } from '../../../shared/constants/screen.js';
import { L } from '../../constants/poses.js';
import { ctx, RES } from '../../../shared/utils/context.js';
import { shade, makeLayer, cachedSprite } from '../../../shared/utils/cache.js';
import { outline } from '../../../shared/utils/canvas.js';

export const OUT = '#1e120b';
// outline width of gloves and clothes, as a share of the cartoon one (set per body style)
export let LINE = 1;
export function setLineScale(scale) { LINE = scale; }
export const THIGH = [15, 10, 15.5], SHIN = [10, 6.5, 10.5], UPPER_ARM = [10.5, 8, 11.5], FOREARM = [8.5, 6.5, 9.5];

// a muscle: two round ends (ra, rb) joined by sides that bulge to rm
export function traceCapsule(a, b, ra, rb, rm) {
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1, nx = -dy / length, ny = dx / length;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, bulge = 2 * rm - (ra + rb) / 2;
  const angle = Math.atan2(ny, nx);
  ctx.moveTo(a[0] + nx * ra, a[1] + ny * ra);
  ctx.quadraticCurveTo(mx + nx * bulge, my + ny * bulge, b[0] + nx * rb, b[1] + ny * rb);
  ctx.arc(b[0], b[1], rb, angle, angle + Math.PI, true);
  ctx.quadraticCurveTo(mx - nx * bulge, my - ny * bulge, a[0] - nx * ra, a[1] - ny * ra);
  ctx.arc(a[0], a[1], ra, angle + Math.PI, angle, true);
  ctx.closePath();
}

// ---------- boxing glove (painted once per colour, then copied) ----------
// drawn with +x along the forearm: the cuff over the wrist, the padded fist past it
const GLOVE_BOX = { left: -16, top: -17, width: 48, height: 34 };

// a soft spot of light (or shade) laid on leather
function sheen(context, x, y, rx, ry, angle, color, alpha) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.scale(1, ry / rx);
  const spot = context.createRadialGradient(0, 0, 0, 0, 0, rx);
  spot.addColorStop(0, `rgba(${color},${alpha})`);
  spot.addColorStop(1, `rgba(${color},0)`);
  context.fillStyle = spot;
  context.fillRect(-rx, -rx, rx * 2, rx * 2);
  context.restore();
}

// one padded piece of leather: round shading, then creases and shine inside its outline
function leather(context, trace, base, [x, y, radius], details) {
  context.save();
  context.beginPath();
  trace();
  context.clip();
  const round = context.createRadialGradient(x - radius * 0.25, y - radius * 0.4, radius * 0.1, x, y, radius);
  round.addColorStop(0, shade(base, 0.16));
  round.addColorStop(0.45, base);
  round.addColorStop(0.8, shade(base, -0.42));
  round.addColorStop(1, shade(base, -0.7));
  context.fillStyle = round;
  context.fillRect(-20, -20, 60, 40);
  details?.();
  context.restore();
}

function stitch(context, color, points) {
  context.beginPath();
  context.moveTo(...points[0]);
  context.quadraticCurveTo(...points[1], ...points[2]);
  context.lineWidth = 0.9;
  context.strokeStyle = color;
  context.stroke();
}

function paintGlove(context, color, tone) {
  const base = shade(color, tone), seam = shade(base, -0.6), SHADE = '10,4,4', SHINE = '255,250,240';
  context.translate(-GLOVE_BOX.left, -GLOVE_BOX.top);
  leather(context, () => context.roundRect(-14, -9.5, 19, 19, 3.5), base, [-5, -1, 16], () => {
    context.fillStyle = shade('#eeeae2', tone);
    context.fillRect(-10.5, -10, 5, 20);
    sheen(context, -5, 9, 14, 7, 0, SHADE, 0.6);
    sheen(context, -5, -9, 14, 3.5, 0, SHADE, 0.35);
    for (const x of [-10.8, -5.2]) stitch(context, seam, [[x, -10], [x + 1.4, 0], [x, 10]]);
  });
  // the padded fist: flat over the knuckles, narrower at the wrist
  leather(context, () => {
    context.moveTo(-1, -9);
    context.bezierCurveTo(4, -16, 18, -17, 25, -11);
    context.bezierCurveTo(30.5, -6, 30.5, 4, 26, 9);
    context.bezierCurveTo(19, 14, 5, 13, -1, 9);
    context.bezierCurveTo(-3, 4, -3, -4, -1, -9);
  }, base, [13, -2, 19], () => {
    sheen(context, 1, 0, 5, 12, 0, SHADE, 0.45);                       // creases where the wrist bends
    stitch(context, seam, [[3, -13], [5.5, -8], [4, -3]]);
    stitch(context, seam, [[19.5, -15], [25, -4], [20, 9]]);
    sheen(context, 12, -9, 9, 3.4, -0.08, SHINE, 0.5);
    sheen(context, 25, -6, 3.2, 5, 0.3, SHINE, 0.25);
    sheen(context, 14, 11, 15, 5, 0, SHADE, 0.4);
  });
  leather(context, () => context.ellipse(9.5, 7.5, 10.5, 5, -0.13, 0, TAU), base, [9, 6, 12], () => {
    sheen(context, 8, 5, 6, 1.8, -0.13, SHINE, 0.32);
    sheen(context, 18, 8, 5, 5, 0, SHADE, 0.35);
  });
}

function gloveSprite(color, tone) {
  return cachedSprite(`glove|${color}|${tone}`, () => makeLayer(GLOVE_BOX.width, GLOVE_BOX.height, context => paintGlove(context, color, tone), RES * 2.5));
}

// tone: how much darker (rear hand) the glove is drawn
export function glove(p, angle, color, tone = 0) {
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate((90 - angle) * D2R);
  const sprite = gloveSprite(color, tone);
  ctx.drawImage(sprite, GLOVE_BOX.left, GLOVE_BOX.top, sprite.lw, sprite.lh);
  ctx.restore();
}

// ---------- head (painted once per character, then copied) ----------
const HEAD_MARGIN = 4;
// the cut-out head, hair to chin, as a share of the hit box height, and how far it sits up so the neck shows
const CUT_FILL = 1.1, CUT_LIFT = 0.38;

// how far up the cut-out head sits, in head units; hats and face pieces go up with it
export const headLift = character => (character.cutOk ? L.HRY * CUT_LIFT : 0);

// where the eyes and mouth of the cut-out head are, in head units around its middle: face pieces are fitted to them
export function faceFrame(character) {
  if (!character.cutOk || !character.eyes) return null;
  const image = character.cut, w = image.naturalWidth, h = image.naturalHeight, unit = 2 * L.HRY * CUT_FILL / h;
  const mirror = character.looks === 'left';
  const at = (x, y) => [((mirror ? w - x : x) - w / 2) * unit, (y - h / 2) * unit];
  const [ax, ay, bx, by] = character.eyes;
  const eyes = [at(ax, ay), at(bx, by)].sort((p, q) => p[0] - q[0]), mouth = at(...character.mouth);
  const cx = (eyes[0][0] + eyes[1][0]) / 2, cy = (eyes[0][1] + eyes[1][1]) / 2;
  const dx = eyes[1][0] - eyes[0][0], dy = eyes[1][1] - eyes[0][1], spread = Math.hypot(dx, dy);
  const drop = ((mouth[0] - cx) * -dy + (mouth[1] - cy) * dx) / spread;
  return { x: cx, y: cy, angle: Math.atan2(dy, dx), spread, drop };
}

// standard head the hats are drawn for: hair top, eye line and half its width across the forehead
const HAT_TOP = -41, HAT_EYES = -4, HAT_HALF = 34;
// a hat presses the hair down, so it sits this much lower on a photo head
const HAT_SINK = 4;

// how to move and stretch a hat drawn for the standard head onto the cut-out head, in head units around its middle
export function crownFrame(character) {
  const face = faceFrame(character);
  if (!face || !character.crown) return null;
  const image = character.cut, w = image.naturalWidth, h = image.naturalHeight, unit = 2 * L.HRY * CUT_FILL / h;
  const [top, left, right] = character.crown;
  const middle = ((left + right) / 2 - w / 2) * unit, half = (right - left) / 2 * unit;
  const wide = half / HAT_HALF, tall = (face.y - (top - h / 2) * unit) / (HAT_EYES - HAT_TOP);
  // a hat is stretched only half as much in height as the head is, so it keeps its shape
  const high = (wide + tall) / 2;
  return { x: character.looks === 'left' ? -middle : middle, y: (top - h / 2) * unit + (HAT_SINK - HAT_TOP) * high, angle: face.angle, wide, high };
}

// where the head picture sits around the head centre, in head units
function headBox(character) {
  if (!character.cutOk) return { left: -L.HRX - HEAD_MARGIN, top: -L.HRY - HEAD_MARGIN, width: 2 * (L.HRX + HEAD_MARGIN), height: 2 * (L.HRY + HEAD_MARGIN) };
  const image = character.cut, height = 2 * L.HRY * CUT_FILL, width = height * image.naturalWidth / image.naturalHeight;
  return { left: -width / 2 - HEAD_MARGIN, top: -height / 2 - L.HRY * CUT_LIFT - HEAD_MARGIN, width: width + 2 * HEAD_MARGIN, height: height + 2 * HEAD_MARGIN };
}

// soft shading so the photo sits in the scene lighting
function shadeHead(context, left, top, width, height) {
  const gradient = context.createLinearGradient(left, top, left + width, top + height);
  gradient.addColorStop(0, 'rgba(255,190,120,0.08)');
  gradient.addColorStop(1, 'rgba(30,5,0,0.28)');
  context.fillStyle = gradient;
  context.fillRect(left, top, width, height);
}

// the cut-out head: no circle, only a thin dark edge like the body's
function paintCutHead(context, character, line) {
  const box = headBox(character), image = character.cut;
  const left = box.left + HEAD_MARGIN, top = box.top + HEAD_MARGIN, width = box.width - 2 * HEAD_MARGIN, height = box.height - 2 * HEAD_MARGIN;
  const head = makeLayer(width, height, layer => {
    layer.save();
    // the head looks the way the fighter faces (the whole fighter is mirrored when facing left)
    if (character.looks === 'left') { layer.translate(width, 0); layer.scale(-1, 1); }
    layer.drawImage(image, 0, 0, width, height);
    layer.restore();
    layer.globalCompositeOperation = 'source-atop';
    shadeHead(layer, 0, 0, width, height);
  }, RES * 1.5);
  context.translate(-box.left, -box.top);
  if (line) {
    context.save();
    context.filter = 'brightness(0)';
    context.globalAlpha = 0.22;
    for (let k = 0; k < 8; k++) {
      const angle = k * TAU / 8;
      context.drawImage(head, left + Math.cos(angle) * line * 0.35, top + Math.sin(angle) * line * 0.35, width, height);
    }
    context.restore();
  }
  context.drawImage(head, left, top, width, height);
}

function paintHead(context, character, line) {
  const rx = L.HRX, ry = L.HRY, image = character.img;
  context.translate(rx + HEAD_MARGIN, ry + HEAD_MARGIN);
  context.beginPath();
  context.ellipse(0, 0, rx, ry, 0, 0, TAU);
  context.save();
  context.clip();
  const iw = image.naturalWidth, ih = image.naturalHeight, face = character.face;
  const scale = face ? (2 * ry * 1.02) / face.h : Math.max(2 * rx / iw, 2 * ry / ih);
  const fx = face ? face.x : iw / 2, fy = face ? face.y : ih / 2;
  context.drawImage(image, -fx * scale, -fy * scale, iw * scale, ih * scale);
  shadeHead(context, -rx, -ry, rx * 2, ry * 2);
  context.restore();
  if (!line) return;
  context.lineWidth = line;
  context.strokeStyle = OUT;
  context.stroke();
}

function headSprite(character, line) {
  const box = headBox(character), paint = character.cutOk ? paintCutHead : paintHead;
  return cachedSprite(`head|${character.key}|${line}|${character.cutOk}`, () => makeLayer(box.width, box.height, context => paint(context, character, line), RES * 1.5));
}

function drawBlankHead(character) {
  ctx.beginPath();
  ctx.ellipse(0, 0, L.HRX, L.HRY, 0, 0, TAU);
  ctx.fillStyle = character.skin;
  ctx.fill();
  outline(OUT, 3);
  ctx.fillStyle = '#222';
  ctx.fillRect(6, -10, 14, 4);
  ctx.fillRect(-14, -10, 12, 4);
  ctx.beginPath();
  ctx.arc(14, -2, 3, 0, TAU);
  ctx.arc(-8, -2, 3, 0, TAU);
  ctx.fill();
}

// the same head with a colour laid over the face only (a flushed face)
function flushedSprite(character, line, flush) {
  return cachedSprite(`head|${character.key}|${line}|${character.cutOk}|${flush}`, () => {
    const plain = headSprite(character, line);
    return makeLayer(plain.lw, plain.lh, context => {
      context.drawImage(plain, 0, 0, plain.lw, plain.lh);
      context.globalCompositeOperation = 'source-atop';
      context.fillStyle = flush;
      context.fillRect(0, 0, plain.lw, plain.lh);
    }, RES * 1.5);
  });
}

// scale and line: drawing only (the hit box keeps the full head)
export function drawHead(character, x, y, tilt, scale = 1, line = 3, flush = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  if (character.ok) {
    const sprite = flush ? flushedSprite(character, line, flush) : headSprite(character, line), box = headBox(character);
    ctx.drawImage(sprite, box.left, box.top, sprite.lw, sprite.lh);
  } else drawBlankHead(character);
  ctx.restore();
}
