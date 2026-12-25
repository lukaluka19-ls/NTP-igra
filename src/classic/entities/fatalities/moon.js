// Fatality: Gari kicks the opponent into the moon, which does not survive.

import { W } from '../../../shared/constants/screen.js';
import { GROUND, MOON } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { makeLayer, cachedSprite, drawGlow } from '../../../shared/utils/cache.js';
import { radialGradient, fillCircleWith } from '../../../shared/utils/canvas.js';
import { ctx } from '../../../shared/utils/context.js';
import { rnd } from '../../../shared/utils/math.js';
import { currentArena } from '../stage/layers.js';
import { drawFighter } from '../fighters/fighterRenderer.js';
import { popText, ring, sparks } from '../effects/particles.js';
import { registerFatality, launchLoser } from './registry.js';

const KICK = 60, IMPACT = 130, CELEBRATE = 175;
const CRATERS = [[-24, -18, 11], [20, -30, 7], [26, 14, 12], [-8, 28, 8], [-34, 12, 5]];
// the jagged line the moon breaks along, top to bottom
const CRACK = [[0, -1], [0.22, -0.45], [-0.16, -0.06], [0.2, 0.4], [0, 1]];

// the hole in the ceiling of an arena with a roof, around the moon
const HOLE = [[-128, -30], [-104, -92], [-40, -118], [22, -108], [88, -124], [126, -58], [116, 10], [134, 62], [70, 88], [28, 116], [-46, 98], [-92, 112], [-118, 44]];
const OPENING = 30;                                  // frames it takes to break open

const moonX = () => G.cam - W / 2 + MOON.x;          // the sky does not scroll, the stage does

function paintMoonSprite(b) {
  const r = MOON.r;
  const surface = radialGradient(b, r - 18, r - 18, 5, r, r, r + 2, [[0, '#fff6e0'], [0.7, '#f2c08a'], [1, '#d9824a']]);
  fillCircleWith(b, surface, r, r, r);
  for (const [x, y, size] of CRATERS) fillCircleWith(b, 'rgba(150,70,30,0.35)', r + x, r + y, size);
}
const moonSprite = () => cachedSprite('moon', () => makeLayer(MOON.r * 2, MOON.r * 2, paintMoonSprite));

// side is -1 for the left half and 1 for the right one
function drawMoonHalf(side, drift) {
  const r = MOON.r, sprite = moonSprite();
  ctx.save();
  ctx.translate(moonX() + side * drift, MOON.y + drift * 0.4);
  ctx.rotate(side * drift * 0.008);
  ctx.beginPath();
  for (const [x, y] of CRACK) ctx.lineTo(x * r, y * r);
  ctx.lineTo(side * r * 1.2, r);
  ctx.lineTo(side * r * 1.2, -r);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(sprite, -r, -r, sprite.lw, sprite.lh);
  ctx.restore();
}

function traceHole(size) {
  ctx.beginPath();
  for (const [x, y] of HOLE) ctx.lineTo(moonX() + x * size, MOON.y + y * size);
  ctx.closePath();
}

function drawMoonThroughRoof(moon) {
  ctx.save();
  traceHole(moon.open);
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#8d8478';
  ctx.stroke();
  ctx.fillStyle = '#0b0f1d';
  ctx.fill();
  ctx.clip();
  drawOpenMoon(moon);
  ctx.restore();
  const { t, l: loser } = G.fat;                     // he flies out through the hole, not behind it
  if (t > KICK && !loser.hidden) drawFighter(loser);
}

const drawMoon = moon => (currentArena().roof ? drawMoonThroughRoof : drawOpenMoon)(moon);

function drawOpenMoon({ drift }) {
  drawGlow(moonX(), MOON.y, 170, 170, 'rgba(255,200,140,0.5)', 'rgba(255,120,60,0)');
  drawMoonHalf(-1, drift);
  drawMoonHalf(1, drift);
}

function kick(fatality) {
  const loser = fatality.l;
  fatality.from = { x: loser.x, y: loser.y };
  launchLoser(loser, 0, 0);
  G.flash = 0.6;
  G.flashColor = '#fff';
  G.shake = 24;
  sfx('kickball');
  sfx('bigwhoosh');
}

function flyToMoon(fatality) {
  const { t, l: loser, from } = fatality;
  const progress = (t - KICK) / (IMPACT - KICK);
  loser.x = from.x + (moonX() - from.x) * progress;
  loser.y = from.y + (MOON.y + 40 - from.y) * progress - Math.sin(progress * Math.PI) * 110;
  loser.vx = 0;
  loser.vy = 0;
  loser.scale = 1 - progress * 0.7;
}

function scatterMoonRocks() {
  for (let i = 0; i < 45; i++) {
    G.effects.push({ type: 'plate', x: moonX() + rnd(-40, 40), y: MOON.y + rnd(-40, 40), vx: rnd(-11, 11), vy: rnd(-9, 4), rot: rnd(0, 6), vr: rnd(-0.3, 0.3), w: rnd(8, 30), h: rnd(8, 22), life: 180, max: 180, color: i % 3 ? '#f2c08a' : '#d9824a' });
  }
}

function breakRoof() {
  G.shake = 16;
  sfx('crash');
  for (let i = 0; i < 26; i++) {
    G.effects.push({ type: 'plate', x: moonX() + rnd(-110, 110), y: MOON.y + rnd(-90, 90), vx: rnd(-4, 4), vy: rnd(-3, 3), rot: rnd(0, 6), vr: rnd(-0.2, 0.2), w: rnd(10, 34), h: rnd(8, 20), life: 120, max: 120, color: i % 2 ? '#8d8478' : '#5f574e' });
  }
}

function breakMoon(loser) {
  const center = [moonX(), MOON.y];
  loser.hidden = true;
  G.moonBroken = true;
  Object.assign(G, { shake: 34, flash: 0.9, flashColor: '#fff', hitstop: 8 });
  sfx('blast');
  sfx('crash');
  sparks(center, '#ffcc00', 70, 18);
  for (let i = 0; i < 3; i++) ring(center, 30, 9 + i * 5, 30, '#fff2b0');
  scatterMoonRocks();
}

function celebrate(kicker) {
  kicker.vy = -12;
  popText(kicker.x, GROUND - 360, 'SIUUUUU!', 64, 'white', 90);
  voice(kicker.char.key + '_siu', 'Siuuuuuuu!', 0.6, 0.9);
}

function moonFatality(fatality) {
  const { t, w: kicker, l: loser } = fatality;
  const moon = fatality.obj = fatality.obj || { drift: 0, open: 0 };
  moon.open = Math.min(1, t / OPENING);
  if (t === 1 && currentArena().roof) breakRoof();
  if (t === 10) {
    popText(kicker.x, GROUND - 380, 'TO THE MOON!', 50, 'gold');
    voice(kicker.char.key + '_fatality', 'Prooooobaj! To the moon!', 0.7, 0.3);
  }
  if (t === KICK) kick(fatality);
  if (t > KICK && t < IMPACT) flyToMoon(fatality);
  if (t === IMPACT) breakMoon(loser);
  if (t > IMPACT) moon.drift = Math.min(55, (t - IMPACT) * 1.2);
  if (t === CELEBRATE) celebrate(kicker);
}

function moonPose({ t }) {
  if (t < KICK) return POSES.cr7;
  if (t < KICK + 35) return POSES.bigKick;
  return t < CELEBRATE ? POSES.point : POSES.siu;
}

registerFatality('moon', {
  update: moonFatality,
  pose: moonPose,
  draw: drawMoon,
  announceAt: CELEBRATE + 55,
  length: CELEBRATE + 195,
});
