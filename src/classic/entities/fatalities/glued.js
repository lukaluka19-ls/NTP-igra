// Fatality: Mare squeezes his GLUE tube at the loser, who stands frozen while the glue rises over him
// head to toe, until he runs out of breath and the glue sets.

import { TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { ctx } from '../../../shared/utils/context.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText } from '../effects/particles.js';
import { splatGlue } from '../projectiles/impacts.js';
import { drawGlueTube } from '../props/staticProps.js';
import { drawGlueMass, drawGluePool, drawGlueStream } from '../props/glue.js';

const AIM = 25, POUR = 40, COVERED = 190, BREATH = 290, SET = 300;
const NOZZLE = 46, HEAD_ROOM = 70, WIDTH = 80, MARGIN = 30;

function nozzle(mare, facing) {
  const [x, y] = mare.limbWorld('fHand');
  return [x + facing * NOZZLE, y];
}

const surfaceOf = glue => GROUND - glue.level * (GROUND - glue.top);

// the glue grows round the whole body with room to spare; it never shrinks back
function wrap(glue, loser) {
  const box = loser.hurtbox(), head = loser.toWorld(loser.sk.head);
  const left = Math.min(box.x0, head[0] - HEAD_ROOM / 2), right = Math.max(box.x1, head[0] + HEAD_ROOM / 2);
  glue.x = (left + right) / 2;
  glue.half = Math.max(glue.half, WIDTH, (right - left) / 2 + MARGIN);
  glue.top = Math.min(glue.top, head[1] - HEAD_ROOM / 2 - 12);
}

function pour(glue, mare, facing, t) {
  glue.level = Math.min(1, (t - POUR) / (COVERED - POUR));
  glue.from = nozzle(mare, facing);
  if (t % 9 === 0) sfx('glug');
  if (t % 20 === 0) splatGlue(glue.x - facing * glue.half * 0.4, surfaceOf(glue), 4);
}

function gasp(glue, t) {
  if (t % 10 !== 0) return;
  glue.bubbles.push({ x: glue.x + Math.sin(t) * 14, y: glue.top + 34, born: t });
  sfx('tick');
}

function runOutOfBreath(fatality, loser) {
  fatality.hit = true;
  loser.ko = true;
  Object.assign(G, { shake: 18, flash: 0.4, flashColor: '#fffbe6', hitstop: 6 });
  sfx('crash');
  popText(loser.x, GROUND - 420, 'OUT OF BREATH', 46, 'gold', 100);
}

// the loser freezes where he stands the moment Mare aims
function startPouring(fatality, mare, loser, facing) {
  loser.stuck = true;
  loser.vx = 0;
  fatality.obj = { x: loser.x, half: WIDTH, level: 0, top: GROUND, from: nozzle(mare, facing), bubbles: [], set: 0, t: AIM, poured: 0 };
}

function gluedFatality(fatality, facing) {
  const { t, w: mare, l: loser } = fatality;
  if (t === 10) {
    voice(mare.char.key + '_fatality', 'Stick around!', 0.9, 0.6);
    popText(mare.x, GROUND - 380, 'STICK AROUND...', 46, 'gold', 80);
  }
  if (t === AIM) startPouring(fatality, mare, loser, facing);
  const glue = fatality.obj;
  if (!glue) return;
  wrap(glue, loser);
  if (t >= POUR && t < COVERED) pour(glue, mare, facing, t);
  if (t >= COVERED && t < BREATH) gasp(glue, t);
  if (t === BREATH) runOutOfBreath(fatality, loser);
  if (t > SET) glue.set = Math.min(1, (t - SET) / 40);
  glue.bubbles = glue.bubbles.filter(bubble => t - bubble.born < 40);
  Object.assign(glue, { t, hand: mare.limbWorld('fHand'), facing, poured: Math.max(0, t - POUR) });
}

function drawBubbles(glue) {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 2;
  for (const bubble of glue.bubbles) {
    const age = glue.t - bubble.born;
    ctx.beginPath();
    ctx.arc(bubble.x + Math.sin(age * 0.3) * 4, bubble.y - age * 2.2, 4 + age * 0.12, 0, TAU);
    ctx.stroke();
  }
}

function drawGlue(glue) {
  const height = glue.level * (GROUND - glue.top);
  drawGluePool(glue.x, glue.half * 1.5 * Math.min(1, glue.poured / 30), 20);
  drawGlueMass(glue.x, glue.half, height, { age: glue.poured, set: glue.set, dome: glue.level >= 1 });
  if (glue.t < COVERED) drawGlueTube(glue.hand[0], glue.hand[1], 0, 1, glue.facing);
  if (glue.t >= POUR && glue.t < COVERED) drawGlueStream(glue.from, [glue.x, surfaceOf(glue)]);
  ctx.save();
  drawBubbles(glue);
  ctx.restore();
}

function gluedPose(fatality) {
  const t = fatality.t;
  if (t < AIM) return POSES.point;
  if (t < COVERED) return posed('throwFwd', { tA: 18 + Math.sin(t * 0.5) * 3 });
  return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
}

registerFatality('glued', {
  update: gluedFatality,
  pose: gluedPose,
  draw: drawGlue,
  announceAt: BREATH + 30,
  length: BREATH + 190,
});
