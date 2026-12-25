// Buttons, panels and frames of the menus, and the gold frame of the fight's readings.

import { ctx } from '../../../shared/utils/context.js';
import { outline, roundedBox, verticalGradient } from '../../../shared/utils/canvas.js';
import { app } from '../../../shared/state/appState.js';
import { hitBox } from '../../../shared/engine/InputHandler.js';
import { inkText } from '../../../shared/utils/text.js';
import { HOT, INK, PAPER, TAPE } from '../../../shared/constants/palette.js';
import { slab } from '../../../shared/utils/slab.js';

export function goldFrame(x, y, w, h, radius = 4, width = 3) {
  const gold = verticalGradient(y, y + h, [[0, '#ffe58a'], [0.5, '#b8860b'], [1, '#5a3a05']]);
  roundedBox(x, y, w, h, radius);
  outline(gold, width);
}

export function inkFrame(x, y, w, h, width = 4) {
  roundedBox(x, y, w, h, 2);
  outline(INK, width);
}

// a sheet of paper with a second print in another colour showing beside it
export function paintPanel(x, y, w, h) {
  ctx.fillStyle = HOT;
  ctx.fillRect(x + 8, y + 8, w, h);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x, y, w, h);
  inkFrame(x, y, w, h);
}

export function drawButton(box, label, size = 26, primary = false) {
  const hovered = hitBox(box);
  if (hovered) app.hover = true;
  const fill = hovered ? HOT : primary ? TAPE : PAPER;
  slab(box.x, box.y, box.w, box.h, fill, { lean: 0.15, shadow: primary ? 8 : 5, edge: primary ? 4 : 3 });
  inkText(label, box.x + box.w / 2, box.y + box.h / 2 + 2, size);
}
