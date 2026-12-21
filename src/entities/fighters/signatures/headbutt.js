// Signature move: Zoki's headbutt ("Ne bih ja iz korneraaa!").

import { GROUND } from '../../../constants/game.js';
import { HEADBUTT } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { dust } from '../../effects/particles.js';
import { posed } from '../fighterAnimation.js';

// stages: 0 shout, 1 charge, 2 headbutt, 3 recover
const SHOUT = 0, CHARGE = 1, BUTT = 2, RECOVER = 3;

const CHARGE_FRAMES = 26;      // at 11 px a frame, under 300 px

function setStage(fighter, stage) { fighter.pj = stage; fighter.pjT = 0; }

function charge(fighter, opponent) {
  fighter.faceOpp(opponent);
  fighter.vx = fighter.facing * 11;
  if (fighter.pjT % 3 === 0) G.effects.push(dust(fighter.x - fighter.facing * 20, GROUND));
  if (Math.abs(opponent.x - fighter.x) < 120 || fighter.pjT >= CHARGE_FRAMES) setStage(fighter, BUTT);
}

function butt(fighter, opponent) {
  fighter.vx *= 0.8;
  const active = fighter.pjT >= 2 && fighter.pjT <= 9;
  if (active && !fighter.sigHit && tryHit(fighter, opponent, HEADBUTT, fighter.toWorld(fighter.sk.head), 36)) {
    fighter.sigHit = true;
    sfx('thud');
    G.shake = Math.max(G.shake, 16);
  }
  if (fighter.pjT >= 14) setStage(fighter, RECOVER);
}

function updateHeadbutt(fighter, opponent) {
  if (fighter.t === 1) setStage(fighter, SHOUT);
  fighter.pjT++;
  if (fighter.pj === SHOUT) { fighter.vx = 0; if (fighter.pjT >= 24) setStage(fighter, CHARGE); }
  else if (fighter.pj === CHARGE) charge(fighter, opponent);
  else if (fighter.pj === BUTT) butt(fighter, opponent);
  else { fighter.vx *= 0.8; return fighter.pjT >= 18; }
  return false;
}

function chargePose(fighter) {
  const s = Math.sin(fighter.t * 0.9);
  return posed('headbutt', { tA: 45, fTh: 40 + s * 40, rTh: -30 - s * 40, fKn: -50, rKn: -50 });
}

const STAGE_POSES = [() => POSES.flex, chargePose, () => POSES.headbutt, () => POSES.idle];

registerSignature('headbutt', {
  fatality: 'tank',
  name: 'KORNER HEADBUTT', shout: 'NE BIH JA IZ KORNERAAA!', voice: 'Ne bih ja iz korneraaa!', fatal: 'Climbs into a tank and fires.',
  desc: 'Yells, charges and headbutts. No damage, but stuns you for 2.5 seconds.',
  ranged: false, reach: [160, 400],
  update: updateHeadbutt,
  pose: fighter => STAGE_POSES[fighter.pj || 0](fighter),
  drawProp() {},
});
