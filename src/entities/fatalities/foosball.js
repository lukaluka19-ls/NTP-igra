// Fatality: a giant foosball shot.

import { GROUND } from '../../constants/game.js';
import { POSES } from '../../constants/poses.js';
import { rnd } from '../../utils/math.js';
import { drawGlow } from '../../utils/cache.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { registerFatality, launchLoser } from './registry.js';
import { popText, sparks, bleed } from '../effects/particles.js';
import { drawBall } from '../props/staticProps.js';

// ---------- foosball ----------
function growBall(fatality, facing) {
  const winner = fatality.w;
  const ball = fatality.obj = fatality.obj || { x: 0, y: 0, r: 10, vx: 0, rot: 0 };
  ball.r = 10 + (fatality.t - 10) * 2;
  ball.x = winner.x + facing * (60 + ball.r);
  ball.y = GROUND - ball.r;
  ball.rot += 0.1;
}

function showerConfetti(x) {
  const colors = ['#ff1744', '#ffea00', '#00e676', '#2979ff', '#ffffff', '#ff9100'];
  for (let i = 0; i < 120; i++) {
    G.effects.push({ type: 'confetti', x: x + rnd(-200, 200), y: GROUND - rnd(200, 500), vx: rnd(-6, 6), vy: rnd(-9, -2), rot: rnd(0, 6), vr: rnd(-0.3, 0.3), life: 220, max: 220, color: colors[i % colors.length] });
  }
}

function scoreGoal(fatality, ball, facing) {
  const loser = fatality.l;
  fatality.hit = true;
  ball.vx *= 0.5;
  launchLoser(loser, -44, facing * 6);
  Object.assign(G, { shake: 30, flash: 0.7, hitstop: 10 });
  sfx('blast');
  sfx('goal');
  bleed([loser.x, GROUND - 120], 25, facing);
  sparks([loser.x, GROUND - 120], '#ffffff', 40, 15);
  popText(loser.x, GROUND - 320, 'GOOOAL!!!', 80, 'gold', 110);
  showerConfetti(loser.x);
}

function rollBall(fatality, ball, facing) {
  ball.x += ball.vx;
  ball.rot += ball.vx * 0.02;
  if (!fatality.hit && Math.abs(ball.x - fatality.l.x) < ball.r + 25) scoreGoal(fatality, ball, facing);
}

function foosballFatality(fatality, facing) {
  const t = fatality.t;
  if (t >= 10 && t < 36) growBall(fatality, facing);
  if (t === 12) voice(fatality.w.char.key + '_special', 'Foosball!', 0.9, 0.5);
  if (t === 38) {
    fatality.obj.vx = facing * 30;
    sfx('kickball');
    sfx('bigwhoosh');
  }
  if (fatality.obj && t > 38) rollBall(fatality, fatality.obj, facing);
}

registerFatality('foosball', {
  update: foosballFatality,
  pose: fatality => fatality.t < 34 ? POSES.foos : fatality.t < 50 ? POSES.bigKick : POSES.siu,
  draw(ball) {
    drawGlow(ball.x, ball.y, ball.r + 30, ball.r + 30, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    drawBall(ball.x, ball.y, ball.r, ball.rot);
  },
});
