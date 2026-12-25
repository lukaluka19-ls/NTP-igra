// A winner with a flag (flag in shared/config/characters.js) gets a big one dropped from the top of the screen when he wins
// the match, over the health bars and under the WINS banner. Screen space, drawing only.

import { W } from '../../../shared/constants/screen.js';
import { G } from '../../state/gameState.js';
import { ctx } from '../../../shared/utils/context.js';

// stripes top to bottom, as parts of the height
const FLAGS = {
  thai: [['#a51931', 1], ['#f4f5f8', 1], ['#2d2a4a', 2], ['#f4f5f8', 1], ['#a51931', 1]],
};
const WIDTH = 390, HEIGHT = 260, HANG = 8, DROP = 30, SLICES = 36;

const matchWinner = () => G.fighters[G.wins[0] >= 2 ? 0 : 1];

// falls in from above the screen and bounces once on its rope
function dropHeight(t) {
  if (t < DROP) return -HEIGHT - 20 + (HANG + HEIGHT + 20) * (t / DROP) ** 2;
  return HANG + Math.sin((t - DROP) * 0.3) * 18 * Math.exp(-(t - DROP) * 0.08);
}

function drawStripes(stripes, x, top, t) {
  const parts = stripes.reduce((sum, [, part]) => sum + part, 0), sliceWidth = WIDTH / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const wave = Math.sin(t * 0.15 - i * 0.35) * 7 * (i / SLICES), sliceX = x + i * sliceWidth;
    let y = top + wave;
    for (const [color, part] of stripes) {
      const h = HEIGHT * part / parts;
      ctx.fillStyle = color;
      ctx.fillRect(sliceX, y, sliceWidth + 1, h + 0.5);
      y += h;
    }
  }
}

export function drawWinFlag() {
  if (G.phase !== 'over' || G.wins[0] === G.wins[1]) return;
  const stripes = FLAGS[matchWinner().char.flag];
  if (!stripes) return;
  const t = G.phaseT, x = (W - WIDTH) / 2, top = dropHeight(t);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x + 8, top + 8, WIDTH, HEIGHT);
  drawStripes(stripes, x, top, t);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x - 16, top - 10, WIDTH + 32, 12);
  for (const end of [x - 16, x + WIDTH + 16]) {
    ctx.beginPath();
    ctx.arc(end, top - 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}
