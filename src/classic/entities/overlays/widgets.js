// Gold frames and buttons.

import { ctx } from '../../../shared/utils/context.js';
import { outline, roundedBox, verticalGradient } from '../../../shared/utils/canvas.js';
import { app } from '../../../shared/state/appState.js';
import { hitBox } from '../../../shared/engine/InputHandler.js';
import { mkText } from '../../../shared/utils/text.js';

export function goldFrame(x, y, w, h, radius = 4, width = 3) {
  const gold = verticalGradient(y, y + h, [[0, '#ffe58a'], [0.5, '#b8860b'], [1, '#5a3a05']]);
  roundedBox(x, y, w, h, radius);
  outline(gold, width);
}

export function drawButton(box, label, size = 26, primary = false) {
  const hovered = hitBox(box);
  if (hovered) app.hover = true;
  ctx.save();
  if (primary) {
    ctx.shadowColor = '#ff4a00';
    ctx.shadowBlur = hovered ? 40 : 26;
  }
  const fill = verticalGradient(box.y, box.y + box.h, [[0, hovered ? '#6a2a10' : '#3e1a0c'], [1, hovered ? '#2a0a02' : '#120502']]);
  roundedBox(box.x, box.y, box.w, box.h, 6, fill);
  ctx.restore();
  goldFrame(box.x, box.y, box.w, box.h, 6, primary ? 4 : 2.5);
  mkText(label, box.x + box.w / 2, box.y + box.h / 2 + 2, size, hovered ? 'red' : 'gold');
}
