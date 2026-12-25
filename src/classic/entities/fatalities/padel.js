// Fatality: Neven's padel serve, so hard it cuts the opponent in half (fighter.slice, drawn by fighterRenderer).

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { ctx } from '../../../shared/utils/context.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, sparks } from '../effects/particles.js';
import { drawRacket } from '../props/staticProps.js';

const BOUNCES = 30, SWING = 54, SPEED = 44, WAIST = 112, SLOPE = 0.2;
const SLIDE = 26, FALL_GRAVITY = 1.1, RESTING = 38;

function holdRacket(fatality) {
  fatality.obj = { winner: fatality.w, ball: { x: 0, y: 0, flying: false }, streak: [] };
  voice(fatality.w.char.key + '_special', 'Match point.', 0.9, 0.5);
  popText(fatality.w.x, GROUND - 380, 'MATCH POINT...', 46, 'gold', 80);
}

// bounced on the floor, then tossed up to meet the racket
function readyBall(fatality) {
  const { t, w: winner } = fatality, ball = fatality.obj.ball, hand = winner.limbWorld('rHand');
  ball.x = hand[0];
  if (t < BOUNCES) {
    ball.y = GROUND - 8 - Math.abs(Math.sin(t * 0.21)) * (GROUND - 8 - hand[1]);
    if (t % 15 === 0) sfx('tick');
  } else ball.y = hand[1] - Math.sin((t - BOUNCES) / (SWING - BOUNCES) * Math.PI) * 120;
}

function serve(fatality, facing) {
  const ball = fatality.obj.ball, loser = fatality.l;
  Object.assign(ball, { flying: true, x: fatality.w.x + facing * 90, y: loser.y - WAIST * loser.scale, vx: facing * SPEED });
  sfx('kickball');
  sfx('bigwhoosh');
  G.shake = 10;
}

function slice(fatality, facing) {
  const loser = fatality.l, y = loser.y - WAIST * loser.scale;
  fatality.hit = true;
  fatality.cutAt = fatality.t;
  loser.ko = true;
  const still = () => ({ dx: 0, dy: 0, rot: 0 });
  loser.slice = { x: loser.x, y, angle: Math.atan(facing * SLOPE), length: 44 * loser.scale, halves: [still(), still()], vy: 0, landed: false };
  Object.assign(G, { shake: 30, flash: 0.8, flashColor: '#fff', hitstop: 12, slowmo: 60 });
  sfx('blast');
  sfx('squish');
  sparks([loser.x, y], '#ffffff', 40, 14);
  bleed([loser.x, y], 30, facing);
  bleed([loser.x, y], 20, -facing);
  popText(loser.x, GROUND - 380, 'SLICED!', 72, 'blood', 110);
}

function flyBall(fatality, facing) {
  const { ball, streak } = fatality.obj;
  ball.x += ball.vx;
  streak.push([ball.x, ball.y]);
  if (streak.length > 8) streak.shift();
  if (!fatality.hit && (ball.x - fatality.l.x) * facing >= 0) slice(fatality, facing);
}

// the top half slides off along the cut, tips over and drops to the floor
function slideTopHalf(fatality, facing) {
  const cut = fatality.l.slice, top = cut.halves[1], since = fatality.t - fatality.cutAt;
  if (cut.landed) return;
  if (since < SLIDE) {
    top.dx += facing * 1.6;
    top.dy = top.dx * Math.tan(cut.angle);
    return;
  }
  cut.vy += FALL_GRAVITY;
  top.dy += cut.vy;
  top.dx += facing * 2;
  top.rot += (facing * 1.45 - top.rot) * 0.12;
  if (cut.y + top.dy < GROUND - RESTING) return;
  top.dy = GROUND - RESTING - cut.y;
  top.rot = facing * 1.45;
  cut.landed = true;
  sfx('thud');
  G.shake = 14;
  bleed([fatality.l.x + top.dx, GROUND - 30], 16, facing);
}

function padel(fatality, facing) {
  const t = fatality.t;
  if (t === 1) holdRacket(fatality);
  if (t < SWING) readyBall(fatality);
  if (t === SWING) serve(fatality, facing);
  if (fatality.obj.ball.flying) flyBall(fatality, facing);
  if (fatality.hit) slideTopHalf(fatality, facing);
}

function drawPadel({ winner, ball, streak }) {
  const elbow = winner.limbWorld('fElb'), hand = winner.limbWorld('fHand');
  drawRacket(hand[0], hand[1], Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]), winner.scale);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,180,0.7)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (streak.length > 1) {
    ctx.beginPath();
    ctx.moveTo(streak[0][0], streak[0][1]);
    streak.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  }
  ctx.fillStyle = '#d4e157';
  ctx.strokeStyle = '#33691e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 8, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

registerFatality('padel', {
  update: padel,
  pose(fatality) {
    if (fatality.t < SWING - 6) return POSES.serveWind;
    if (fatality.t < SWING + 40) return POSES.serve;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: drawPadel,
  announceAt: 160,
});
