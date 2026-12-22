// Kumara's signature: whistles, and a tiger runs in from behind him, pounces on the opponent once and runs away.
// The tiger keeps going after the move ends (fighter.tiger, run by linger), so Kumara is free again at once.

import { GROUND, STAGE_W, TAU } from '../../../constants/game.js';
import { TIGER } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { ctx } from '../../../utils/context.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { popText, dust } from '../../effects/particles.js';

const CALL = 8, LAST_FRAME = 26;
const RUN = 19, FLEE = 24, POUNCE = 14, START_BEHIND = 160, HIT_RADIUS = 48;

const FUR = '#f08a24', FUR_DARK = '#c4600f', STRIPE = '#1b1410', BELLY = '#fff4e0';

function callTiger(fighter) {
  fighter.tiger = { x: fighter.x - fighter.facing * START_BEHIND, dir: fighter.facing, t: 0, pounce: 0, fleeing: false };
  sfx('bigwhoosh');
  popText(fighter.tiger.x, GROUND - 230, 'RAAAWR!', 40, 'red');
}

function update(fighter) {
  if (fighter.t === CALL) callTiger(fighter);
  return fighter.t >= LAST_FRAME;
}

// it pounces on the first touch, blocked or not, then turns round and runs
function runTiger(fighter, opponent) {
  const tiger = fighter.tiger;
  tiger.t++;
  if (tiger.pounce > 0) {
    if (--tiger.pounce === 0) Object.assign(tiger, { fleeing: true, dir: -tiger.dir });
    return;
  }
  tiger.x += tiger.dir * (tiger.fleeing ? FLEE : RUN);
  if (tiger.t % 4 === 0) G.effects.push(dust(tiger.x - tiger.dir * 60, GROUND));
  if (!tiger.fleeing) {
    const jaws = [tiger.x + tiger.dir * 85, GROUND - 95], tail = [tiger.x - tiger.dir * 30, GROUND - 80];
    if (tryHit(fighter, opponent, { ...TIGER, dirX: tiger.dir }, jaws, HIT_RADIUS, tail)) {
      tiger.pounce = POUNCE;
      G.shake = Math.max(G.shake, 8);
    }
  }
  if (tiger.x < -300 || tiger.x > STAGE_W + 300) fighter.tiger = null;
}

function linger(fighter, opponent) {
  if (G.phase !== 'fight' && G.phase !== 'finish') fighter.tiger = null;
  if (fighter.tiger) runTiger(fighter, opponent);
}

// ---------- drawing: origin on the floor under its middle, facing right ----------
function drawLeg(x, swing, color) {
  const foot = [x + swing * 26, -Math.max(0, Math.cos(swing * 2)) * 10];
  ctx.strokeStyle = color;
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(x, -62);
  ctx.lineTo(foot[0], foot[1] - 8);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(foot[0] + 5, foot[1] - 6, 12, 7, 0, 0, TAU);
  ctx.fill();
}

function drawStripes() {
  ctx.strokeStyle = STRIPE;
  ctx.lineWidth = 6;
  for (const x of [-52, -30, -8, 14, 36]) {
    ctx.beginPath();
    ctx.moveTo(x - 6, -112);
    ctx.quadraticCurveTo(x + 4, -96, x - 2, -84);
    ctx.stroke();
  }
}

function drawHead(open) {
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(70, -100, 27, 0, TAU);
  ctx.fill();
  for (const ear of [[56, -124], [80, -126]]) {
    ctx.beginPath();
    ctx.arc(ear[0], ear[1], 9, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = BELLY;
  ctx.beginPath();
  ctx.ellipse(86, -90, 15, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = STRIPE;
  ctx.beginPath();
  ctx.ellipse(99, -96, 5, 4, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(74, -114, 4, 9);
  ctx.beginPath();
  ctx.ellipse(80, -106, 4, 3, 0, 0, TAU);
  ctx.fillStyle = '#9ccc65';
  ctx.fill();
  if (!open) return;
  ctx.fillStyle = '#8e1b1b';
  ctx.beginPath();
  ctx.moveTo(78, -84);
  ctx.lineTo(104, -82);
  ctx.lineTo(90, -68);
  ctx.closePath();
  ctx.fill();
}

function drawTigerBody(stride, open) {
  ctx.lineCap = 'round';
  drawLeg(-44, Math.sin(stride + 2.2), FUR_DARK);
  drawLeg(40, Math.sin(stride), FUR_DARK);
  ctx.strokeStyle = FUR;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-68, -100);
  ctx.quadraticCurveTo(-110, -120 + Math.sin(stride) * 10, -112, -150);
  ctx.stroke();
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.ellipse(-6, -96, 70, 30, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = BELLY;
  ctx.beginPath();
  ctx.ellipse(0, -76, 52, 11, 0, 0, TAU);
  ctx.fill();
  drawStripes();
  drawLeg(-30, Math.sin(stride + 3), FUR);
  drawLeg(54, Math.sin(stride + 0.8), FUR);
  drawHead(open);
}

function drawTiger(fighter) {
  const tiger = fighter.tiger;
  if (!tiger) return;
  const leaping = tiger.pounce > 0, rise = leaping ? Math.sin((1 - tiger.pounce / POUNCE) * Math.PI) * 60 : 0;
  ctx.save();
  ctx.translate(tiger.x, GROUND - rise);
  ctx.scale(tiger.dir * 1.15, 1.15);
  if (leaping) ctx.rotate(-0.35);
  drawTigerBody(leaping ? 0.6 : tiger.t * 0.6, leaping);
  ctx.restore();
}

registerSignature('tiger', {
  fatality: 'party',
  name: 'TIGER', shout: 'GET HIM!', voice: 'Go, tiger!', fatal: 'Calls 30 friends from Thailand, and they jump on you.',
  desc: 'Whistles for his tiger: it runs in, pounces once and runs away.',
  ranged: true,
  update,
  linger,
  drawOver: drawTiger,
  pose: fighter => fighter.t < CALL + 10 ? POSES.point : POSES.flex,
  drawProp() {},
});
