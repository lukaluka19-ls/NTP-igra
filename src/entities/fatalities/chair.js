// Fatality: a giant chair falls from the sky.

import { GROUND } from '../../constants/game.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { breakArmor } from '../../engine/combat.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust } from '../effects/particles.js';
import { drawChair } from '../props/staticProps.js';

// ---------- chair ----------
function flattenUnderChair(chair, loser) {
  chair.y = GROUND + 8 - 52 * chair.s;
  chair.rot = 0;
  chair.bounce = 10;
  G.fat.hit = true;
  loser.squashT = 0.16;
  loser.ko = true;
  Object.assign(G, { shake: 34, flash: 0.6, flashColor: '#fff', hitstop: 8 });
  sfx('crash');
  sfx('squish');
  sfx('heavy');
  puffDust(30, loser.x, 150);
  bleed([loser.x, GROUND - 20], 30, 1);
  bleed([loser.x, GROUND - 20], 30, -1);
  if (loser.armor > 0) { loser.armor = 0; breakArmor(loser); }
}

function dropChair(chair, loser) {
  chair.vy += 1.5;
  chair.y += chair.vy;
  chair.rot *= 0.96;
  if (chair.y + 52 * chair.s >= GROUND + 8) flattenUnderChair(chair, loser);
}

function bounceChair(chair) {
  chair.bounce--;
  chair.y -= Math.sin(chair.bounce / 10 * Math.PI) * 3;
}

function chairFatality(fatality) {
  const { t, w: winner, l: loser } = fatality;
  if (t === 10) {
    voice(winner.char.key + '_special', 'Herman Miller!', 0.9, 0.5);
    popText(winner.x, GROUND - 380, 'TAKE A SEAT...', 46, 'gold', 80);
  }
  if (t === 40) {
    fatality.obj = { x: loser.x, y: -520, vy: 4, rot: 0.35, s: 4.2 };
    sfx('bigwhoosh');
  }
  const chair = fatality.obj;
  if (chair && !fatality.hit) dropChair(chair, loser);
  if (chair && fatality.hit && chair.bounce > 0) bounceChair(chair);
}

registerFatality('chair', {
  update: chairFatality,
  pose(fatality) {
    if (fatality.t < 70 || !fatality.hit) return POSES.point;
    return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
  },
  draw: chair => drawChair(chair.x, chair.y, chair.rot, chair.s, 1),
});
