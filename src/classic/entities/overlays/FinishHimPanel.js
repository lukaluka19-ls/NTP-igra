// The type-the-name panel.

import { W } from '../../../shared/constants/screen.js';
import { ctx } from '../../../shared/utils/context.js';
import { roundedBox } from '../../../shared/utils/canvas.js';
import { G } from '../../state/gameState.js';
import { matchProgress } from '../fatalities/registry.js';
import { mkText, plainText } from '../../../shared/utils/text.js';
import { goldFrame } from './widgets.js';

// ---------- FINISH HIM panel ----------
function drawLetterBox(letter, x, typed) {
  ctx.fillStyle = typed ? 'rgba(160,0,0,0.85)' : 'rgba(40,20,20,0.9)';
  ctx.fillRect(x + 4, 572, 50, 58);
  ctx.strokeStyle = typed ? '#ffcc00' : '#5a4630';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, 572, 50, 58);
  mkText(letter, x + 29, 602, 40, typed ? 'gold' : 'gray');
}

function drawNameBoxes(loser) {
  const name = loser.char.key.toUpperCase(), progress = matchProgress(G.typed, loser.char.key);
  const left = W / 2 - (name.length * 58) / 2;
  [...name].forEach((letter, i) => drawLetterBox(letter, left + i * 58, i < progress));
}

export function drawFinishUI() {
  if (G.phase !== 'finish' || G.phaseT < 30) return;
  const finisher = G.fighters[G.finisher], loser = G.fighters[1 - G.finisher];
  roundedBox(W / 2 - 330, 520, 660, 150, 8, 'rgba(0,0,0,0.72)');
  goldFrame(W / 2 - 330, 520, 660, 150, 8, 3);
  const waiting = finisher.cpu ? 'CPU IS TYPING YOUR NAME...' : 'OPPONENT IS TYPING YOUR NAME...';
  mkText(finisher.local ? 'TYPE HIS NAME FOR A FATALITY' : waiting, W / 2, 548, 28, 'red');
  drawNameBoxes(loser);
  const hint = finisher.local ? 'or just hit him for a normal finish  ·  ' + Math.ceil(G.finishT / 60) + 's' : 'Too late...';
  plainText(hint, W / 2, 650, 14, '#ccc');
}
