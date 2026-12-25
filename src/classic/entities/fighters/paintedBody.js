// The fighter's body: one picture per part (torso, upper arm, forearm, thigh, shin, foot), sculpted and lit by
// bodyPainter.js, cached per colour and outfit, and hung between two skeleton joints. The light comes from above and
// a little in front, whatever way a limb points. Pictures only change drawing; hit boxes come from the skeleton.

import { ctx } from '../../../shared/utils/context.js';
import { dir, add } from '../../../shared/utils/math.js';
import { cachedSprite } from '../../../shared/utils/cache.js';
import { PARTS, widthsAt } from './bodyShape.js';
import { FRAMES, PATTERNS, formOf, paintPart, rgb, mixed } from './bodyPainter.js';

const CLOTH_ORDER = ['feet', 'bottom', 'top'];
const SHORTS_SWELL = 1.1, TOP_SWELL = 1.07, FEET_SWELL = 1.09, TROUSER_SWELL = 1.14;
const LIGHT = [0.45, -0.89];         // where the light comes from, seen from a fighter facing right

// ---------- cloth ----------
const FOLDS = { torso: 'drape', upperArm: 'bunch', foreArm: 'bunch', thigh: 'drape', shin: 'bunch', foot: 'smooth' };
const SHEENS = { leather: 0.5, tracktop: 0.2, trackpants: 0.2, jersey: 0.14, boots: 0.3, dress: 0.55, hightops: 0.16, sneakers: 0.12 };
const SOLES = { sneakers: '#f2f2f2', hightops: '#f2f2f2', dress: '#1a1a1a' };

// boxing trunks: satin with a waistband, a hem and a stripe down the side
function shortsOf(name, colors) {
  const part = PARTS[name], [from, to] = part.shorts, trim = rgb(colors.trim);
  const isTrim = part.waistband ? (x, t) => t >= part.waistband[0] : (x, t) => t > to - 4 || Math.abs(x) < 2.5;
  return { from, to, swell: SHORTS_SWELL, color: rgb(colors.shorts), folds: 'drape', sheen: 0.34, print: (x, t) => (isTrim(x, t) ? trim : null) };
}

function shoeOf(piece) {
  const color = rgb(piece.paint), sole = SOLES[piece.key] ? rgb(SOLES[piece.key]) : mixed(color, [0, 0, 0], 0.55);
  const shoe = { from: -40, to: 60, swell: FEET_SWELL, color, folds: 'smooth', sheen: SHEENS[piece.key] || 0.06 };
  if (piece.key === 'socks') return shoe;
  if (piece.key === 'sandals') return { ...shoe, shows: (x, t) => x < -10.5 || (t > 4 && t < 8) || (t > 13 && t < 17) };
  const laces = (x, t) => (SOLES[piece.key] === '#f2f2f2' && t > 5 && t < 14 && x > -t * 0.45 + 3 && t % 3 < 1.1 ? [245, 245, 245] : null);
  return { ...shoe, print: (x, t) => (x < -9.6 ? sole : laces(x, t)) };
}

function garmentOf(piece, name) {
  if (name === 'foot') return shoeOf(piece);
  const part = PARTS[name], [start, end] = piece.covers[name];
  const from = Math.max(-40, start * part.length), to = Math.min(part.length + 40, end * part.length);
  return {
    from, to, color: rgb(piece.paint), folds: piece.slot === 'feet' ? 'smooth' : FOLDS[name], sheen: SHEENS[piece.key] || 0.04, print: PATTERNS[piece.pattern],
    swell: piece.slot === 'bottom' ? TROUSER_SWELL : piece.slot === 'top' ? TOP_SWELL : FEET_SWELL,
    // a top that reaches the shoulders ends at the neckline, not in a straight cut
    neck: Boolean(part.neckline) && to >= part.length * 0.85,
  };
}

function clothFor(pieces, name) {
  const covers = piece => piece.covers?.[name] || (name === 'foot' && piece.slot === 'feet');
  return CLOTH_ORDER.flatMap(slot => pieces.filter(piece => piece.slot === slot && covers(piece)));
}

// ---------- pictures ----------
function picturesOf(name, body, isRear) {
  const { skin, shorts, trim } = body.colors, cloth = clothFor(body.cloth, name);
  const cut = `${name}|${cloth.map(piece => piece.key).join()}`;
  const dressed = () => [...(PARTS[name].shorts ? [shortsOf(name, body.colors)] : []), ...cloth.map(piece => garmentOf(piece, name))];
  const base = cachedSprite(`body|${cut}|${cloth.map(piece => piece.paint).join()}|${skin}|${shorts}|${trim}|${isRear}`, () => {
    const garments = dressed();
    return paintPart(name, skin, garments, formOf(name, dressed, cut), isRear);
  });
  return { base, form: formOf(name, dressed, cut) };
}

// the torso is painted facing +x but hung hip to shoulder, which turns it round: mirror it back
function hang(name, body, isRear, from, to, rows) {
  const part = PARTS[name], frame = FRAMES[name], pictures = picturesOf(name, body, isRear);
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2 - (part.lying ? Math.PI / 2 : 0);
  const toFront = (Math.cos(angle) * LIGHT[0] + Math.sin(angle) * LIGHT[1]) * (part.flip ? -1 : 1);
  ctx.save();
  ctx.translate(from[0], from[1]);
  ctx.rotate(angle);
  if (part.flip) ctx.scale(-1, 1);
  if (rows) {
    ctx.beginPath();
    ctx.rect(frame.left, rows[0], frame.right - frame.left, rows[1] - rows[0]);
    ctx.clip();
  }
  const lay = picture => ctx.drawImage(picture, frame.left, frame.top, picture.lw, picture.lh);
  lay(pictures.base);
  ctx.globalAlpha *= Math.min(1, Math.abs(toFront)) * (isRear ? 0.8 : 1);
  lay(toFront > 0 ? pictures.form.front : pictures.form.back);
  ctx.restore();
}

// how far the front of a shirt sits from the spine, t up from the hip, for things drawn on it
export const shirtFront = t => widthsAt(PARTS.torso, t)[0] * TOP_SWELL;

// body: { colors, cloth } where cloth is the list from outfitPieces()
export function drawArm(body, { shoulder, elbow, hand }, isRear) {
  hang('foreArm', body, isRear, elbow, hand);
  hang('upperArm', body, isRear, shoulder, elbow);
}

// foot: the angle of the foot, like a shin's; without one it is square to the shin
export function drawLeg(body, { hip, knee, ankle, foot }, isRear) {
  const belowAnkle = foot === undefined ? [2 * ankle[0] - knee[0], 2 * ankle[1] - knee[1]] : add(ankle, dir(foot), 10);
  hang('foot', body, isRear, ankle, belowAnkle);
  hang('shin', body, isRear, knee, ankle);
  hang('thigh', body, isRear, hip, knee);
}

export function drawTorso(body, { hip, shoulder }) {
  hang('torso', body, false, hip, shoulder);
}

// the waist once more, over the top of the front thigh, so the leg comes out from under it;
// a leg lifted high goes in front of the body, so there it fades away
const WAIST = [10, 42], LEG_UP = 72, LEG_HIGH = 94;
export function drawWaist(body, { hip, shoulder }, thighAngle) {
  const share = Math.min(1, (LEG_HIGH - thighAngle) / (LEG_HIGH - LEG_UP));
  if (share <= 0) return;
  ctx.save();
  ctx.globalAlpha *= share;
  hang('torso', body, false, hip, shoulder, WAIST);
  ctx.restore();
}
