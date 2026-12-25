// Fatality: Kare juggles the ball, does a bicycle kick and smashes the opponent's head.

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { registerFatality, popHead } from './registry.js';
import { popText } from '../effects/particles.js';
import { drawBall } from '../props/staticProps.js';

const TOSS = 35, JUMP = 70, KICK = JUMP + 18, FLIGHT = 10, FLIP = 36, BALL_R = 21;

function toss(fatality, kicker, facing) {
  fatality.obj = { x: kicker.x + facing * 30, y: GROUND - 140, vx: facing * 0.4, vy: -16, rot: 0, gravity: 0.45 };
  sfx('kickball');
}

function moveBall(ball) {
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vy += ball.gravity;
  ball.rot += ball.vx * 0.08 + 0.1;
  if (ball.y < GROUND - BALL_R) return;
  ball.y = GROUND - BALL_R;
  ball.vy *= -0.5;
  ball.vx *= 0.8;
}

function kick(fatality, kicker, loser) {
  const ball = fatality.obj, toe = kicker.limbWorld('fToe'), head = loser.toWorld(loser.sk.head);
  Object.assign(ball, { x: toe[0], y: toe[1], vx: (head[0] - toe[0]) / FLIGHT, vy: (head[1] - toe[1]) / FLIGHT, gravity: 0 });
  Object.assign(G, { shake: 20, flash: 0.5, flashColor: '#fff' });
  sfx('kickball');
  sfx('bigwhoosh');
}

function smash(fatality, loser, facing) {
  const ball = fatality.obj;
  fatality.hit = true;
  popHead(loser, facing);
  Object.assign(ball, { vx: facing * 4, vy: -10, gravity: 0.5 });
  popText(loser.x, GROUND - 340, 'GOLAZO!', 60, 'white', 90);
}

function collapse(loser, facing) {
  loser.setState('fall');
  Object.assign(loser, { vy: -6, vx: facing * 4, juggles: 9 });
}

function bicycleFatality(fatality, facing) {
  const { t, w: kicker, l: loser } = fatality;
  if (t === 10) {
    voice(kicker.char.key + '_fatality', 'Chilena!', 0.9, 0.6);
    popText(kicker.x, GROUND - 380, 'CHILENA...', 48, 'gold', 70);
  }
  if (t === TOSS) toss(fatality, kicker, facing);
  if (t === JUMP) { kicker.vy = -24; sfx('jump'); }   // high enough to flip upside down
  if (t === KICK) kick(fatality, kicker, loser);
  if (t === KICK + FLIGHT) smash(fatality, loser, facing);
  if (t === KICK + FLIGHT + 30) collapse(loser, facing);
  if (fatality.obj) moveBall(fatality.obj);
}

function bicyclePose({ t }) {
  if (t < JUMP) return POSES.cr7;
  if (t < JUMP + FLIP) return POSES.bicycle;
  return t < KICK + 60 ? POSES.land : POSES.siu;
}

// a backwards flip while in the air
function bicycleRotation({ t, w: kicker }) {
  if (t < JUMP || t >= JUMP + FLIP) return 0;
  return -kicker.facing * Math.PI * 0.95 * Math.sin((t - JUMP) / FLIP * Math.PI);
}

registerFatality('bicycle', {
  update: bicycleFatality,
  pose: bicyclePose,
  rotation: bicycleRotation,
  draw: ball => drawBall(ball.x, ball.y, BALL_R, ball.rot),
  announceAt: KICK + FLIGHT + 55,
  length: KICK + FLIGHT + 200,
});
