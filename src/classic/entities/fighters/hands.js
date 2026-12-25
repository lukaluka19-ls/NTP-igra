// What a fighter has on his hands (the wardrobe's hands slot): gloves, bare fists, knuckles or a weapon.
// Drawing only: reach and hit boxes stay those of the fist, whatever is held.

import { D2R, TAU } from '../../../shared/constants/screen.js';
import { ctx, RES } from '../../../shared/utils/context.js';
import { shade, makeLayer, cachedSprite } from '../../../shared/utils/cache.js';
import { glove, OUT } from './bodyParts.js';

// drawn with +x along the forearm, the wrist at 0 and the fist just past it (like the boxing glove)
const FIST_BOX = { left: -12, top: -15, width: 40, height: 32 };
// a held weapon points away from the thumb, a little forward
const WEAPON_BOX = { left: -22, top: -104, width: 74, height: 132 };
const WEAPON_TILT = 0.35;
const STEEL = '#cfd8dc';

function fill(context, style, width = 0.6) {
  context.fillStyle = style;
  context.fill();
  context.lineWidth = width;
  context.strokeStyle = OUT;
  context.stroke();
}

function paintFist(context, skin) {
  const dark = shade(skin, -0.3);
  context.beginPath();
  context.ellipse(1, -0.5, 7, 7.5, 0, 0, TAU);
  fill(context, skin);
  context.beginPath();
  context.roundRect(4, -10, 18, 20, 7);
  const light = context.createRadialGradient(10, -7, 1, 12, 0, 16);
  light.addColorStop(0, shade(skin, 0.25));
  light.addColorStop(1, dark);
  fill(context, light);
  context.strokeStyle = dark;
  context.lineWidth = 1;
  for (const y of [-5, 0, 5]) {
    context.beginPath();
    context.moveTo(15, y);
    context.lineTo(21, y);
    context.stroke();
  }
  context.beginPath();
  context.ellipse(10, 8, 7, 3.6, -0.2, 0, TAU);
  fill(context, skin, 1);
}

// tape: around the wrist and across the knuckles
function paintTape(context, color) {
  const dark = shade(color, -0.25);
  context.beginPath();
  context.rect(-4, -8.5, 10, 17);
  fill(context, color, 1);
  context.beginPath();
  context.roundRect(13, -10.5, 7, 21, 3);
  fill(context, color, 1);
  context.strokeStyle = dark;
  context.lineWidth = 0.8;
  for (const x of [-1, 2.5]) {
    context.beginPath();
    context.moveTo(x, -8.5);
    context.lineTo(x + 1.5, 8.5);
    context.stroke();
  }
}

// MMA gloves: a thin pad over the knuckles and a wrist strap, the fingers bare
function paintMma(context, color) {
  context.beginPath();
  context.rect(-5, -9, 12, 18);
  fill(context, shade(color, -0.1));
  context.fillStyle = 'rgba(255,255,255,0.75)';
  context.fillRect(-1.5, -9, 2.5, 18);
  context.beginPath();
  context.roundRect(9, -11, 11, 22, 5);
  const pad = context.createLinearGradient(9, -11, 20, 11);
  pad.addColorStop(0, shade(color, 0.3));
  pad.addColorStop(1, shade(color, -0.3));
  fill(context, pad);
}

function paintKnuckles(context, color) {
  context.lineWidth = 2;
  for (const y of [-7.5, -2.5, 2.5, 7.5]) {
    context.beginPath();
    context.arc(17.5, y, 2.6, 0, TAU);
    context.strokeStyle = OUT;
    context.lineWidth = 3.2;
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
  }
  context.beginPath();
  context.roundRect(20.5, -11, 4.5, 22, 2);
  const metal = context.createLinearGradient(20.5, 0, 25, 0);
  metal.addColorStop(0, shade(color, 0.45));
  metal.addColorStop(1, shade(color, -0.35));
  fill(context, metal, 1);
}

// along the weapon's own axis: 0 at the fist, negative y away from the thumb
function weaponAxis(context) {
  context.translate(13, 0);
  context.rotate(WEAPON_TILT);
}

function paintBat(context, color) {
  context.save();
  weaponAxis(context);
  context.beginPath();
  context.moveTo(-2.5, 12);
  context.lineTo(-2.5, -18);
  context.quadraticCurveTo(-6.5, -60, -6.5, -84);
  context.arc(0, -84, 6.5, Math.PI, 0);
  context.quadraticCurveTo(6.5, -60, 2.5, -18);
  context.lineTo(2.5, 12);
  context.closePath();
  const wood = context.createLinearGradient(-6.5, 0, 6.5, 0);
  wood.addColorStop(0, shade(color, -0.25));
  wood.addColorStop(0.35, shade(color, 0.35));
  wood.addColorStop(1, shade(color, -0.4));
  fill(context, wood);
  context.beginPath();
  context.ellipse(0, 14, 4.5, 2.5, 0, 0, TAU);       // the knob
  fill(context, shade(color, -0.2), 1);
  context.restore();
}

function paintSword(context, color) {
  context.save();
  weaponAxis(context);
  context.beginPath();
  context.moveTo(-3.5, -14);
  context.lineTo(-3.5, -86);
  context.lineTo(0, -98);
  context.lineTo(3.5, -86);
  context.lineTo(3.5, -14);
  context.closePath();
  const blade = context.createLinearGradient(-3.5, 0, 3.5, 0);
  blade.addColorStop(0, shade(STEEL, 0.3));
  blade.addColorStop(0.5, STEEL);
  blade.addColorStop(1, shade(STEEL, -0.35));
  fill(context, blade, 1);
  context.strokeStyle = 'rgba(120,140,150,0.8)';
  context.lineWidth = 0.8;
  context.beginPath();
  context.moveTo(0, -16);
  context.lineTo(0, -90);
  context.stroke();
  context.beginPath();
  context.roundRect(-13, -16, 26, 5, 2);           // the cross guard
  fill(context, shade(color, 0.15), 1);
  context.beginPath();
  context.rect(-2.5, -11, 5, 22);                   // the grip
  fill(context, shade(color, -0.25), 1);
  context.beginPath();
  context.arc(0, 13, 3.8, 0, TAU);                  // the pommel
  fill(context, shade(color, 0.15), 1);
  context.restore();
}

// each look: the box it needs and how to paint it (skin already toned for the rear hand)
const LOOKS = {
  fist: { box: FIST_BOX, paint: (context, skin) => paintFist(context, skin) },
  bare: { box: FIST_BOX, paint: (context, skin, color) => { paintFist(context, skin); paintTape(context, color); } },
  mma: { box: FIST_BOX, paint: (context, skin, color) => { paintFist(context, skin); paintMma(context, color); } },
  knuckles: { box: FIST_BOX, paint: (context, skin, color) => { paintFist(context, skin); paintKnuckles(context, color); } },
  bat: { box: WEAPON_BOX, paint: (context, skin, color) => { paintBat(context, color); paintFist(context, skin); } },
  sword: { box: WEAPON_BOX, paint: (context, skin, color) => { paintSword(context, color); paintFist(context, skin); } },
};
// a weapon is held in the front hand only
const WEAPONS = new Set(['bat', 'sword']);

function handSprite(look, skin, color, tone) {
  const { box, paint } = LOOKS[look];
  return cachedSprite(`hand|${look}|${skin}|${color}|${tone}`, () => makeLayer(box.width, box.height, context => {
    context.translate(-box.left, -box.top);
    paint(context, shade(skin, tone), shade(color, tone));
  }, RES * 2.5));
}

// piece: the hands item from the outfit, or undefined for the fighter's own boxing gloves
export function drawHand(p, angle, piece, colors, tone, front) {
  if (!piece || !LOOKS[piece.key]) {
    glove(p, angle, piece?.key === 'boxing' ? piece.paint : colors.gloves, tone);
    return;
  }
  const look = WEAPONS.has(piece.key) && !front ? 'fist' : piece.key;
  const sprite = handSprite(look, colors.skin, piece.paint, tone), box = LOOKS[look].box;
  ctx.save();
  ctx.translate(p[0], p[1]);
  ctx.rotate((90 - angle) * D2R);
  ctx.drawImage(sprite, box.left, box.top, sprite.lw, sprite.lh);
  ctx.restore();
}
