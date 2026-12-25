// Zebi's super: turns into a horse, all but the head, and charges. Jump over it or block it.

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { CHARGE } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { dust, ring } from '../../effects/particles.js';

const CHANGED = 14, GALLOP = 28, HALT = 76, LAST_FRAME = 96;
const SPEED = 17, HIT_RADIUS = 55;

const COAT = '#6d4224', COAT_DARK = '#4a2b16', HAIR = '#1f120a';
// where the horse's parts are: origin on the floor, facing right
const BODY = [-10, -105], HEAD = [88, -215];
// how far behind the middle each leg is, and which pair of the gallop it belongs to
const LEGS = [
  { back: 62, phase: 0, color: COAT_DARK }, { back: -48, phase: 2.2, color: COAT_DARK },
  { back: 44, phase: 0.8, color: COAT }, { back: -66, phase: 3, color: COAT },
];

function transform(fighter) {
  if (fighter.t % 9 !== 0) return;
  ring([fighter.x, fighter.y - 80], 30, 8, 18, '#ffcc00');
  sfx('tick');
}

function gallop(fighter, opponent) {
  fighter.vx = fighter.facing * SPEED;
  if (fighter.t % 3 === 0) G.effects.push(dust(fighter.x - fighter.facing * 90, GROUND));
  if (fighter.t % 9 === 0) sfx('step');
  if (fighter.sigHit) return;
  const chest = [fighter.x + fighter.facing * 40, fighter.y - 100];
  const rump = [fighter.x - fighter.facing * 80, fighter.y - 80];
  if (tryHit(fighter, opponent, { ...CHARGE, dirX: fighter.facing }, chest, HIT_RADIUS, rump)) fighter.sigHit = true;
}

function update(fighter, opponent) {
  if (fighter.t < GALLOP) {
    fighter.faceOpp(opponent);
    transform(fighter);
  } else if (fighter.t === GALLOP) {
    sfx('bigwhoosh');
    G.shake = Math.max(G.shake, 10);
  }
  if (fighter.t >= GALLOP && fighter.t < HALT) gallop(fighter, opponent);
  else fighter.vx *= 0.7;
  return fighter.t >= LAST_FRAME;
}

function drawHorseLeg([x, y], leg, stride) {
  const swing = Math.sin(stride + leg.phase);
  const top = [x - leg.back, y + 14];
  const hoof = [top[0] + swing * 30, -Math.max(0, Math.cos(stride + leg.phase)) * 22 * Math.abs(swing)];
  ctx.strokeStyle = leg.color;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.lineTo((top[0] + hoof[0]) / 2 - 8, (top[1] + hoof[1]) / 2);
  ctx.lineTo(hoof[0], hoof[1] - 6);
  ctx.stroke();
  ctx.fillStyle = HAIR;
  ctx.fillRect(hoof[0] - 10, hoof[1] - 10, 20, 10);
}

function drawTail([x, y], stride) {
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 10);
  ctx.quadraticCurveTo(x - 130, y - 25 + Math.sin(stride) * 14, x - 122, y + 55);
  ctx.stroke();
}

function drawBarrel([x, y]) {
  ctx.fillStyle = COAT;
  ctx.beginPath();
  ctx.ellipse(x, y, 82, 40, 0, 0, TAU);
  ctx.fill();
}

// thick at the chest, up to under the chin, with the mane down the back of it
function drawNeck([x, y]) {
  ctx.fillStyle = COAT;
  ctx.beginPath();
  ctx.moveTo(x + 30, y - 34);
  ctx.lineTo(HEAD[0] - 28, HEAD[1] + 8);
  ctx.lineTo(HEAD[0] + 12, HEAD[1] + 24);
  ctx.lineTo(x + 80, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = HAIR;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(x + 30, y - 34);
  ctx.quadraticCurveTo(x + 45, HEAD[1] + 30, HEAD[0] - 28, HEAD[1] - 4);
  ctx.stroke();
}

// drawn instead of the body; returns where the head goes, or nothing before the change
function drawHorse(fighter) {
  if (fighter.t < CHANGED) return undefined;
  const stride = fighter.t >= GALLOP && fighter.t < HALT ? fighter.t * 0.55 : 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawTail(BODY, stride);
  for (const leg of LEGS.slice(0, 2)) drawHorseLeg(BODY, leg, stride);
  drawNeck(BODY);
  drawBarrel(BODY);
  for (const leg of LEGS.slice(2)) drawHorseLeg(BODY, leg, stride);
  ctx.restore();
  return HEAD;
}

registerSignature('centaur', {
  desc: 'Turns into a horse, all but the head, and charges across the screen. Jump over or block.',
  ranged: false, reach: [120, 600],
  update,
  braces: fighter => fighter.t < HALT,
  shape: drawHorse,
  pose: () => POSES.flex,
  drawProp() {},
});
