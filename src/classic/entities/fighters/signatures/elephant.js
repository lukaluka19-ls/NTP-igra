// Kumara's super: calls his elephant, rides it across the screen and runs right over the opponent,
// who is left behind it seeing stars for 3 s (TRAMPLED_FRAMES). Jump over it or block it.

import { TAU } from '../../../../shared/constants/screen.js';
import { GROUND } from '../../../constants/stage.js';
import { TRAMPLE } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../../shared/utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../../shared/engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { dust, puffDust, popText } from '../../effects/particles.js';

const MOUNTED = 14, CHARGE = 30, HALT = 100, LAST_FRAME = 118;
const SPEED = 13, HIT_RADIUS = 70;
// where he sits: the top of the elephant's back, above the floor
const SEAT = 228;

const SKIN = '#8f8a91', SKIN_DARK = '#6f6a72', EAR = '#c79a9e', TUSK = '#fbf6e6';
const CLOTH = '#b71c1c', GOLD = '#ffc107';

function mount(fighter, opponent) {
  fighter.faceOpp(opponent);
  if (fighter.t !== MOUNTED) return;
  sfx('blast');
  puffDust(14, fighter.x, 160);
  popText(fighter.x, GROUND - 430, 'PAAAWOOO!', 46, 'gold');
}

function charge(fighter, opponent) {
  fighter.vx = fighter.facing * SPEED;
  if (fighter.t % 4 === 0) G.effects.push(dust(fighter.x - fighter.facing * 120, GROUND));
  if (fighter.t % 12 === 0) { sfx('thud'); G.shake = Math.max(G.shake, 7); }
  if (fighter.sigHit) return;
  const trunk = [fighter.x + fighter.facing * 165, fighter.y - 90], rump = [fighter.x - fighter.facing * 110, fighter.y - 110];
  if (tryHit(fighter, opponent, { ...TRAMPLE, dirX: fighter.facing }, trunk, HIT_RADIUS, rump)) fighter.sigHit = true;
}

// it runs straight over him and on out the other side
const charging = fighter => fighter.t >= CHARGE && fighter.t < HALT;

function update(fighter, opponent) {
  if (fighter.t <= MOUNTED) mount(fighter, opponent);
  if (charging(fighter)) charge(fighter, opponent);
  else fighter.vx *= 0.7;
  return fighter.t >= LAST_FRAME;
}

// ---------- drawing, in his body's space: origin on the floor, facing right ----------
function drawLeg(x, swing, color) {
  const lift = Math.max(0, swing) * 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - 19 + swing * 10, -110, 38, 110 - lift, 12);
  ctx.fill();
  ctx.fillStyle = TUSK;
  for (const toe of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.arc(x + swing * 10 + toe, -lift - 4, 4, 0, TAU);
    ctx.fill();
  }
}

function drawTrunk(stride, raised) {
  ctx.strokeStyle = SKIN;
  ctx.lineCap = 'round';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(150, -165);
  if (raised) ctx.bezierCurveTo(200, -170, 220, -240, 195, -265);
  else ctx.bezierCurveTo(185, -130 + Math.sin(stride) * 8, 180, -60, 200, -40);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.strokeStyle = TUSK;
  ctx.beginPath();
  ctx.moveTo(140, -138);
  ctx.quadraticCurveTo(175, -120, 192, -140);
  ctx.stroke();
}

function drawHead(stride, raised) {
  drawTrunk(stride, raised);
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(118, -180, 52, 0, TAU);
  ctx.fill();
  ctx.fillStyle = EAR;
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(86, -170 + Math.sin(stride * 0.5) * 3, 40, 58, 0.15, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(138, -192, 5, 0, TAU);
  ctx.fill();
}

// a red Thai cloth with gold trim over its back, where he sits
function drawSaddle() {
  ctx.fillStyle = CLOTH;
  ctx.beginPath();
  ctx.moveTo(-60, -SEAT + 6);
  ctx.lineTo(50, -SEAT + 6);
  ctx.lineTo(42, -150);
  ctx.lineTo(-52, -150);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(-52, -156, 94, 8);
  for (let x = -46; x <= 36; x += 14) {
    ctx.beginPath();
    ctx.arc(x, -144, 4, 0, TAU);
    ctx.fill();
  }
}

function drawElephant(stride, raised) {
  drawLeg(-70, Math.sin(stride + Math.PI), SKIN_DARK);
  drawLeg(60, Math.sin(stride), SKIN_DARK);
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-125, -160);
  ctx.quadraticCurveTo(-145, -130 + Math.sin(stride) * 6, -140, -95);
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(-5, -158, 128, 72, 0, 0, TAU);
  ctx.fill();
  drawSaddle();
  drawLeg(-50, Math.sin(stride + 1.6), SKIN);
  drawLeg(80, Math.sin(stride + 4.7), SKIN);
  drawHead(stride, raised);
}

// before he is up, nothing: he whistles; afterwards the elephant is under him
function ride(fighter) {
  if (fighter.t < MOUNTED) return 0;
  const moving = charging(fighter);
  const rise = Math.min(1, (fighter.t - MOUNTED + 1) / 6);
  ctx.save();
  ctx.globalAlpha = rise;
  drawElephant(moving ? fighter.t * 0.32 : 0, !moving);
  ctx.restore();
  return (SEAT + fighter.sk.hip[1] - 10) * rise;
}

registerSignature('elephant', {
  desc: 'Rides his elephant across the screen: tramples you and leaves you seeing stars for 3 seconds.',
  ranged: false, reach: [120, 650],
  update,
  braces: fighter => fighter.t < HALT,
  passes: charging,
  ride,
  pose: fighter => fighter.t < MOUNTED ? POSES.point : POSES.ride,
  drawProp() {},
});
