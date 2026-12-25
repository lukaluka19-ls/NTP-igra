// Fatality: Luka turns into Claude and takes over the screen.

import { W, H, TAU } from '../../../shared/constants/screen.js';
import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { ctx } from '../../../shared/utils/context.js';
import { lerpPoint } from '../../../shared/utils/math.js';
import { popText, tokenBit } from '../effects/particles.js';
import { mkText } from '../../../shared/utils/text.js';
import { registerFatality } from './registry.js';

const TRANSFORM = 60, SWALLOW = 140, GREETING = SWALLOW + 20, FAREWELL = SWALLOW + 120;
const RAYS = 14, FULL_RADIUS = 900;

function transform(fatality) {
  const human = fatality.w;
  fatality.obj = { x: human.x, y: GROUND - 130 };
  human.hidden = true;
  G.flash = 0.8;
  G.flashColor = '#fff';
  sfx('swarm');
  sfx('bigwhoosh');
}

function claudeFatality(fatality) {
  const { t, w: human, l: loser } = fatality;
  if (t === 10) popText(human.x, GROUND - 380, 'AMATERASU... FULL POWER', 40, 'red', 50);
  if (t < TRANSFORM && t % 3 === 0) G.effects.push(tokenBit(human));
  if (t === TRANSFORM) transform(fatality);
  if (t === SWALLOW) {
    loser.hidden = true;
    G.shake = 16;
    sfx('heavy');
  }
  if (t === GREETING) voice(human.char.key + '_fatality', 'Hello. I am Claude. I will take it from here.', 0.9, 1);
}

function drawSunburst(x, y, radius, turn) {
  ctx.beginPath();
  for (let i = 0; i < RAYS; i++) {
    const angle = turn + i * TAU / RAYS, reach = radius * (i % 2 ? 0.72 : 1);
    ctx.moveTo(x + Math.cos(angle) * radius * 0.08, y + Math.sin(angle) * radius * 0.08);
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.strokeStyle = '#faf9f5';
  ctx.lineWidth = radius * 0.12;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawTakeover({ t, obj }) {
  if (!obj) return;
  const progress = Math.min(1, (t - TRANSFORM) / (SWALLOW - TRANSFORM)), eased = progress * progress;
  const [x, y] = lerpPoint([obj.x - G.cam + W / 2, obj.y], [W / 2, H / 2], progress);
  ctx.save();
  ctx.fillStyle = '#d97757';
  ctx.beginPath();
  ctx.arc(x, y, eased * FULL_RADIUS, 0, TAU);
  ctx.fill();
  drawSunburst(x, y, 50 + eased * 210, G.frame * 0.006);
  ctx.restore();
  if (t >= GREETING) mkText("HELLO, I'M CLAUDE.", W / 2, 70, 60, 'white');
  if (t >= FAREWELL) mkText("I'LL TAKE IT FROM HERE.", W / 2, 660, 46, 'white');
}

registerFatality('claude', {
  update: claudeFatality,
  pose: () => POSES.cast,
  drawScreen: drawTakeover,
  announceAt: SWALLOW + 190,
  length: SWALLOW + 340,
});
