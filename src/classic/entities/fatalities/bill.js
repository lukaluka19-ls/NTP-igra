// Fatality: Vladimir's giant 5000 dinar bill falls from the sky and flattens the loser.

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust } from '../effects/particles.js';
import { drawBill } from '../props/staticProps.js';

const DROP = 45, SCALE = 4, HALF_HEIGHT = 28 * SCALE;
// how flat it ends up lying on the loser, as a share of its height
const FLAT = 0.3;

function flatten(bill, loser) {
  Object.assign(bill, { flat: FLAT, y: GROUND + 8 - HALF_HEIGHT * FLAT, rot: 0 });
  Object.assign(loser, { squashT: 0.16, ko: true });
  G.fat.hit = true;
  Object.assign(G, { shake: 34, flash: 0.6, flashColor: '#fff', hitstop: 8 });
  for (const sound of ['crash', 'squish', 'heavy']) sfx(sound);
  puffDust(30, loser.x, 200);
  for (const side of [-1, 1]) bleed([loser.x, GROUND - 20], 30, side);
}

function dropBill(bill, loser) {
  bill.vy += 1.5;
  bill.y += bill.vy;
  bill.rot *= 0.96;
  if (bill.y + HALF_HEIGHT >= GROUND) flatten(bill, loser);
}

function billFatality(fatality) {
  const { t, w: winner, l: loser } = fatality;
  if (t === 10) {
    voice(winner.char.key + '_fatality', 'You forgot your timesheet!', 0.9, 0.5);
    popText(winner.x, GROUND - 380, 'NO TIMESHEET?', 46, 'gold', 80);
  }
  if (t === DROP) {
    fatality.obj = { x: loser.x, y: -520, vy: 4, rot: 0.3, flat: 1 };
    sfx('bigwhoosh');
  }
  if (fatality.obj && !fatality.hit) dropBill(fatality.obj, loser);
}

registerFatality('bill', {
  update: billFatality,
  pose(fatality) {
    if (!fatality.hit) return POSES.point;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: bill => drawBill(bill.x, bill.y, bill.rot, SCALE, SCALE * bill.flat),
});
