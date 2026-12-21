// Body parts pre-rendered from a 3D model, tinted per fighter and hung on the skeleton.

import { BODY_PARTS, BODY_PIXELS, BODY_COLUMNS } from '../../constants/bodySprites.js';
import { ctx } from '../../utils/context.js';
import { makeLayer, cachedSprite, shade } from '../../utils/cache.js';

const STEEL = '#e3e9ef';
const REAR_SHADE = -0.28;

const atlas = new Image();
let atlasReady = false;
atlas.onload = () => { atlasReady = true; };
atlas.src = 'images/bodies/male.png';

function copyColumn(context, part, column) {
  const width = part.width * BODY_PIXELS, height = part.height * BODY_PIXELS;
  context.drawImage(atlas, column * width, part.y, width, height, 0, 0, part.width, part.height);
}

function tintColumn(part, column, color) {
  return makeLayer(part.width, part.height, context => {
    copyColumn(context, part, column);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = color;
    context.fillRect(0, 0, part.width, part.height);
    context.globalCompositeOperation = 'destination-in';
    copyColumn(context, part, column);
  }, BODY_PIXELS);
}

// layers: [column, color] pairs; a null color copies the column as it is
function stackLayers(part, layers) {
  return makeLayer(part.width, part.height, context => {
    for (const [column, color] of layers) {
      if (color) context.drawImage(tintColumn(part, column, color), 0, 0, part.width, part.height);
      else copyColumn(context, part, column);
    }
  }, BODY_PIXELS);
}

const toneFor = (hex, isRear) => (isRear ? shade(hex, REAR_SHADE) : hex);

function outlineSprite(name) {
  return cachedSprite(`bodyOutline|${name}`, () => stackLayers(BODY_PARTS[name], [[BODY_COLUMNS.outline, null]]));
}

function fillSprite(name, colors, isRear) {
  const { skin, shorts, trim } = colors;
  return cachedSprite(`body|${name}|${skin}|${shorts}|${trim}|${isRear}`, () => stackLayers(BODY_PARTS[name], [
    [BODY_COLUMNS.skin, toneFor(skin, isRear)],
    [BODY_COLUMNS.shorts, toneFor(shorts, isRear)],
    [BODY_COLUMNS.trim, toneFor(trim, isRear)],
  ]));
}

function armorSprite(name, colors, isRear) {
  return cachedSprite(`armor|${name}|${colors.trim}|${isRear}`, () => stackLayers(BODY_PARTS[name], [
    [BODY_COLUMNS.armorOutline, null],
    [BODY_COLUMNS.steel, toneFor(STEEL, isRear)],
    [BODY_COLUMNS.band, toneFor(colors.trim, isRear)],
  ]));
}

function hang(name, sprite, from, to) {
  const part = BODY_PARTS[name];
  ctx.save();
  ctx.translate(from[0], from[1]);
  ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2);
  ctx.drawImage(sprite, -part.pivotX, -part.pivotY, part.width, part.height);
  ctx.restore();
}

export function drawArm({ colors, armored }, { shoulder, elbow, hand }, isRear) {
  if (!atlasReady) return;
  hang('upperArm', outlineSprite('upperArm'), shoulder, elbow);
  hang('foreArm', outlineSprite('foreArm'), elbow, hand);
  hang('foreArm', fillSprite('foreArm', colors, isRear), elbow, hand);
  hang('upperArm', fillSprite('upperArm', colors, isRear), shoulder, elbow);
  if (!armored) return;
  hang('foreArm', armorSprite('foreArm', colors, isRear), elbow, hand);
  if (!isRear) hang('upperArm', armorSprite('upperArm', colors, isRear), shoulder, elbow);
}

export function drawLeg({ colors, armored }, { hip, knee, ankle }, isRear) {
  if (!atlasReady) return;
  const belowAnkle = [2 * ankle[0] - knee[0], 2 * ankle[1] - knee[1]];
  hang('thigh', outlineSprite('thigh'), hip, knee);
  hang('shin', outlineSprite('shin'), knee, ankle);
  hang('foot', outlineSprite('foot'), ankle, belowAnkle);
  hang('foot', fillSprite('foot', colors, isRear), ankle, belowAnkle);
  hang('shin', fillSprite('shin', colors, isRear), knee, ankle);
  hang('thigh', fillSprite('thigh', colors, isRear), hip, knee);
  if (armored) hang('shin', armorSprite('shin', colors, isRear), knee, ankle);
}

export function drawTorso({ colors, armored }, { hip, shoulder }) {
  if (!atlasReady) return;
  hang('torso', outlineSprite('torso'), hip, shoulder);
  hang('torso', fillSprite('torso', colors, false), hip, shoulder);
  if (armored) hang('torso', armorSprite('torso', colors, false), hip, shoulder);
}
