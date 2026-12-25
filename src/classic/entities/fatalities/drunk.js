// Fatality: Dragan drinks one too many and passes out.

import { GROUND } from '../../constants/stage.js';
import { POSES } from '../../constants/poses.js';
import { sfx } from '../../../shared/engine/soundHandler.js';
import { voice } from '../../../shared/engine/voiceHandler.js';
import { G } from '../../state/gameState.js';
import { popText, puffDust } from '../effects/particles.js';
import { posed } from '../fighters/fighterAnimation.js';
import { drawBarrel } from '../props/staticProps.js';
import { registerFatality } from './registry.js';

const GULP_END = 80, TOPPLE = 150;

function holdBarrel(barrel, drinker) {
  const front = drinker.toWorld(drinker.sk.fHand), rear = drinker.toWorld(drinker.sk.rHand);
  barrel.x = (front[0] + rear[0]) / 2;
  barrel.y = (front[1] + rear[1]) / 2 - 22;
  barrel.rot = drinker.facing * 0.9;
}

function rollAway(barrel, facing) {
  barrel.fall += 1.2;
  barrel.y = Math.min(GROUND - 30, barrel.y + barrel.fall);
  if (barrel.x < -2000) return;
  barrel.x -= facing * 3;
  barrel.rot -= facing * 0.1;
}

function drunkFatality(fatality, facing) {
  const { t, w: drinker } = fatality;
  const barrel = fatality.obj = fatality.obj || { x: drinker.x, y: GROUND - 150, rot: 0, fall: 0 };
  if (t < GULP_END) holdBarrel(barrel, drinker);
  else rollAway(barrel, facing);
  if (t < GULP_END && t % 14 === 0) sfx('glug');
  if (t === 20) voice(drinker.char.key + '_fatality', 'One more. I am totally fine.', 0.6, 0.3);
  if (t === GULP_END) {
    sfx('burp');
    popText(drinker.x, GROUND - 380, '*HIC*', 56, 'gold');
  }
  if (t === TOPPLE + 18) {
    sfx('thud');
    G.shake = 14;
    puffDust(24, drinker.x, 110);
  }
  if (t > TOPPLE + 30 && t % 45 === 0) popText(drinker.x - drinker.facing * 120, GROUND - 130, 'Zzz', 34, 'white');
}

function drunkPose(fatality) {
  if (fatality.t < GULP_END) return POSES.drink;
  if (fatality.t >= TOPPLE) return POSES.down;
  return posed('idle', { tA: Math.sin(fatality.t * 0.15) * 28, fKn: -40, rKn: -30 });
}

function drunkRotation(fatality) {
  if (fatality.t < GULP_END) return 0;
  if (fatality.t < TOPPLE) return Math.sin(fatality.t * 0.11) * 0.3;
  return -fatality.w.facing * Math.PI / 2;
}

registerFatality('drunk', {
  update: drunkFatality,
  pose: drunkPose,
  rotation: drunkRotation,
  holdsPose: true,
  announceAt: 200,
  length: 340,
  draw: barrel => drawBarrel(barrel.x, barrel.y, barrel.rot, 1),
});
