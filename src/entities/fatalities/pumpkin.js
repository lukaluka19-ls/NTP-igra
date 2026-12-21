// Fatality: Ludaja grows a giant pumpkin over his head and drops it on the opponent.

import { GROUND } from '../../constants/game.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { breakArmor } from '../../engine/combat.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust } from '../effects/particles.js';
import { splatPumpkin } from '../projectiles/impacts.js';
import { drawPumpkin } from '../props/staticProps.js';

const LIFT = 20, GROWN = 85, THROW = 105, FLIGHT = 36, BIG = 5, RADIUS = 32;

function holdOverHead(pumpkin, thrower, t) {
  const front = thrower.limbWorld('fHand'), rear = thrower.limbWorld('rHand');
  pumpkin.s = 1 + (BIG - 1) * Math.min(1, (t - LIFT) / (GROWN - LIFT));
  pumpkin.x = (front[0] + rear[0]) / 2;
  pumpkin.y = Math.min(front[1], rear[1]) - RADIUS * pumpkin.s;
  if (t < GROWN && t % 12 === 0) { sfx('glug'); G.shake = Math.max(G.shake, 4); }
}

function fly(pumpkin, loser, t, facing) {
  const progress = Math.min(1, (t - THROW) / FLIGHT), from = pumpkin.from;
  pumpkin.x = from.x + (loser.x - from.x) * progress;
  pumpkin.y = from.y + (GROUND - RADIUS * pumpkin.s - from.y) * progress - Math.sin(progress * Math.PI) * 200;
  pumpkin.rot += facing * 0.08;
}

function crush(fatality, pumpkin, loser) {
  fatality.hit = true;
  pumpkin.rot = 0;
  pumpkin.y = GROUND - RADIUS * pumpkin.s * 0.82;
  loser.squashT = 0.14;
  loser.ko = true;
  Object.assign(G, { shake: 36, flash: 0.6, flashColor: '#ffb04a', hitstop: 8 });
  sfx('crash');
  splatPumpkin(loser.x, GROUND - 40, 45);
  puffDust(26, loser.x, 170);
  bleed([loser.x, GROUND - 20], 24, 1);
  bleed([loser.x, GROUND - 20], 24, -1);
  if (loser.armor > 0) { loser.armor = 0; breakArmor(loser); }
  popText(loser.x, GROUND - 330, 'PUMPKIN PIE', 46, 'gold', 90);
}

function pumpkinFatality(fatality, facing) {
  const { t, w: thrower, l: loser } = fatality;
  if (t === 10) {
    voice(thrower.char.key + '_fatality', 'Pumpkin season!', 0.9, 0.6);
    popText(thrower.x, GROUND - 380, 'PUMPKIN SEASON...', 46, 'gold', 80);
  }
  if (t === LIFT) fatality.obj = { x: thrower.x, y: GROUND - 300, rot: 0, s: 1 };
  const pumpkin = fatality.obj;
  if (!pumpkin || fatality.hit) return;
  if (t < THROW) holdOverHead(pumpkin, thrower, t);
  if (t === THROW) { pumpkin.from = { x: pumpkin.x, y: pumpkin.y }; sfx('bigwhoosh'); }
  if (t > THROW) fly(pumpkin, loser, t, facing);
  if (t >= THROW + FLIGHT) crush(fatality, pumpkin, loser);
}

function pumpkinPose(fatality) {
  if (fatality.t < LIFT) return POSES.point;
  if (fatality.t < THROW) return POSES.liftUp;
  if (!fatality.hit) return POSES.throwOver;
  return posed('win', { bob: -Math.abs(Math.sin(G.frame * 0.12)) * 8 });
}

registerFatality('pumpkin', {
  update: pumpkinFatality,
  pose: pumpkinPose,
  draw: pumpkin => drawPumpkin(pumpkin.x, pumpkin.y, pumpkin.rot, pumpkin.s),
  announceAt: THROW + FLIGHT + 40,
  length: THROW + FLIGHT + 200,
});
