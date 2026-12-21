// Fatality: Kosmajac grows giant and steps on the opponent.

import { GROUND } from '../../constants/game.js';
import { POSES } from '../../constants/poses.js';
import { G } from '../../state/gameState.js';
import { sfx } from '../../engine/soundHandler.js';
import { voice } from '../../engine/voiceHandler.js';
import { breakArmor } from '../../engine/combat.js';
import { posed } from '../fighters/fighterAnimation.js';
import { registerFatality } from './registry.js';
import { popText, bleed, puffDust, ring } from '../effects/particles.js';

const GROW = 25, GROWN = 95, LIFT = 135, STOMP = 165, CRUSH = STOMP + 7;
const BIG = 2.1, FOOT_REACH = 150;   // how far in front of him the stomping foot lands, at full size

function grow(giant, t) {
  const progress = Math.min(1, (t - GROW) / (GROWN - GROW));
  giant.scale = 1 + (BIG - 1) * (1 - Math.pow(1 - progress, 2));
  if (t % 14 === 0) { sfx('thud'); G.shake = Math.max(G.shake, 6 + progress * 10); }
}

function stepCloser(giant, loser, facing, t) {
  const target = loser.x - facing * FOOT_REACH;
  if (Math.abs(target - giant.x) < 4) return;
  giant.x += Math.sign(target - giant.x) * Math.min(5, Math.abs(target - giant.x));
  if (t % 16 === 0) { sfx('thud'); G.shake = Math.max(G.shake, 10); }
}

function crush(loser, facing) {
  const point = [loser.x, GROUND - 10];
  loser.squashT = 0.08;
  loser.ko = true;
  Object.assign(G, { shake: 44, flash: 0.7, flashColor: '#fff', hitstop: 10 });
  sfx('crash');
  sfx('squish');
  sfx('heavy');
  puffDust(36, loser.x, 220);
  bleed(point, 35, facing);
  bleed(point, 35, -facing);
  for (let i = 0; i < 3; i++) ring(point, 30, 10 + i * 6, 26, '#fff2b0');
  if (loser.armor > 0) { loser.armor = 0; breakArmor(loser); }
}

function stompFatality(fatality, facing) {
  const { t, w: giant, l: loser } = fatality;
  if (t === 10) {
    voice(giant.char.key + '_fatality', 'You look very small from up here.', 0.8, 0.3);
    popText(giant.x, GROUND - 380, 'MIND OVER MATTER...', 44, 'gold', 80);
  }
  if (t >= GROWN) giant.scale = BIG;
  if (t >= GROW && t < GROWN) grow(giant, t);
  if (t >= GROWN && t < LIFT) stepCloser(giant, loser, facing, t);
  if (t === CRUSH) crush(loser, facing);
}

function stompPose({ t }) {
  if (t < GROW) return POSES.mind;
  if (t < GROWN) return posed('flex', { tA: Math.sin(t * 0.4) * 4 });
  if (t < LIFT) return posed('idle', { fTh: 22 + Math.sin(t * 0.25) * 18, rTh: -18 - Math.sin(t * 0.25) * 18 });
  if (t < STOMP) return POSES.stompUp;
  return POSES.stompDown;
}

registerFatality('stomp', {
  update: stompFatality,
  pose: stompPose,
  holdsPose: true,
  announceAt: CRUSH + 45,
  length: CRUSH + 200,
});
