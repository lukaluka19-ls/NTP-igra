// Training mode's read-out: dummy mode, the clicks being read, and the last combo.

import { W } from '../../../shared/constants/screen.js';
import { G } from '../../state/gameState.js';
import { DUMMY_MODES } from '../../engine/controllers/dummyController.js';
import { roundedBox } from '../../../shared/utils/canvas.js';
import { plainText } from '../../../shared/utils/text.js';

export function drawTrainingPanel() {
  const [player] = G.fighters, { hits, damage } = G.trainingStats;
  const clicks = player.history.clickString().split('').join(' ') || '-';
  roundedBox(W / 2 - 230, 164, 460, 74, 8, 'rgba(0,0,0,0.65)');
  plainText(`TRAINING  ·  DUMMY ${DUMMY_MODES[G.dummyMode].label}`, W / 2, 180, 18, '#ffcc00');
  plainText(`INPUT  ${clicks}      LAST COMBO  ${hits} ${hits === 1 ? 'hit' : 'hits'}, ${Math.round(damage)} damage`, W / 2, 204, 15, '#fff');
  plainText('T: dummy   ·   R: reset   ·   F2: hit boxes', W / 2, 224, 12, 'rgba(255,255,255,0.55)');
}
