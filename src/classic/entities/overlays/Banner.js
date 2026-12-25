// Big announcements.

import { SEL } from '../../state/selectionState.js';
import { W, H } from '../../../shared/constants/screen.js';
import { rnd, seedRandom, seededRange } from '../../../shared/utils/math.js';
import { ctx } from '../../../shared/utils/context.js';
import { fillDot } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { TITLE_FONT, mkText, plainText } from '../../../shared/utils/text.js';

// ---------- big announcements ----------
function drawBloodDrips(banner, size) {
  ctx.font = `${size}px ${TITLE_FONT}`;
  const width = ctx.measureText(banner.text).width;
  seedRandom(99);
  for (let i = 0; i < 14; i++) {
    const x = -width / 2 + seededRange(0.05, 0.95) * width;
    const length = Math.min(banner.t * seededRange(0.4, 1.4), seededRange(30, 110)), thickness = seededRange(4, 9);
    ctx.fillStyle = '#8a0000';
    ctx.fillRect(x - thickness / 2, size * 0.25, thickness, length);
    fillDot(x, size * 0.25 + length, thickness * 0.75, '#8a0000');
  }
}

function drawMatchOver() {
  if (G.newUnlock) mkText('NEW FIGHTER UNLOCKED: ' + G.newUnlock.toUpperCase(), 0, 150, 34, 'red');
  if (G.phaseT <= 30) return;
  const waiting = G.fighters.some(f => f.local && f.askedRematch);
  const escape = SEL.online ? 'ESC: leave' : 'ESC: choose fighter';
  plainText(waiting ? 'Waiting for your opponent...     ESC: leave' : 'CLICK or ENTER: rematch     ' + escape, 0, 200, 20, '#fff');
}

export function drawBanner() {
  const banner = G.banner;
  if (!banner || (!banner.stay && banner.t > 110)) return;
  const zoom = banner.t < 10 ? 2.2 - 1.2 * (banner.t / 10) : 1;
  ctx.save();
  ctx.translate(W / 2, H / 2 - 70);
  ctx.scale(zoom, zoom);
  if (banner.style === 'red' || banner.style === 'blood') ctx.translate(rnd(-1.5, 1.5), rnd(-1.5, 1.5));
  const size = banner.big ? 124 : 92;
  if (banner.style === 'blood') drawBloodDrips(banner, size);
  mkText(banner.text, 0, 0, size, banner.style || 'gold');
  if (banner.sub) mkText(banner.sub, 0, 96, 46, banner.sub === 'FATALITY' ? 'blood' : 'red');
  if (G.phase === 'over') drawMatchOver();
  ctx.restore();
}
