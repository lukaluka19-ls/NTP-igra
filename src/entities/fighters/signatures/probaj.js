// Signature move: probaj.

import { GROUND } from '../../../constants/game.js';
import { PROBAJ } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { say } from '../../../engine/voiceHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { popText, dust } from '../../effects/particles.js';

// ---------- PROOOBAJJ: stance -> run-up -> kick -> celebrate ----------
const STANCE_FRAMES = 14, RUN_SPEED = 14, RUN_FRAMES = 27;    // under 400 px

function setKickStage(fighter, stage) { fighter.pj = stage; fighter.pjT = 0; }

function backOff(fighter, facing) {
  fighter.vx = fighter.pjT < 8 ? -facing * 1.6 : 0;
  if (fighter.pjT >= STANCE_FRAMES) setKickStage(fighter, 1);
}

function runUp(fighter, opponent) {
  fighter.faceOpp(opponent);
  fighter.vx = fighter.facing * RUN_SPEED;
  if (fighter.pjT % 3 === 0) G.effects.push(dust(fighter.x - fighter.facing * 20, GROUND));
  if (Math.abs(opponent.x - fighter.x) < 150 || fighter.pjT >= RUN_FRAMES) setKickStage(fighter, 2);
}

function powerKick(fighter, opponent) {
  fighter.vx *= 0.85;
  const active = fighter.pjT >= 2 && fighter.pjT <= 10;
  if (active && !fighter.sigHit && tryHit(fighter, opponent, PROBAJ, fighter.limbWorld('fToe'), 30)) {
    fighter.sigHit = true;
    sfx('kickball');
  }
  if (fighter.pjT >= 16) setKickStage(fighter, 3);
}

function celebrate(fighter) {
  if (!fighter.sigHit) return fighter.pjT >= 10;
  if (fighter.pjT === 4) {
    fighter.vy = -12;
    popText(fighter.x, GROUND - 360, 'SIUUUU!', 54, 'white');
    say('Siuuuuuu!', 0.6, 0.9);
  }
  return fighter.pjT >= 40;
}

function updateProbaj(fighter, opponent) {
  const facing = fighter.facing;
  if (fighter.t === 1) setKickStage(fighter, 0);
  fighter.pjT++;
  if (fighter.pj === 0) backOff(fighter, facing);
  else if (fighter.pj === 1) runUp(fighter, opponent);
  else if (fighter.pj === 2) powerKick(fighter, opponent);
  else return celebrate(fighter);
  return false;
}

function runUpPose(fighter) {
  const s = Math.sin(fighter.t * 0.9);
  return Object.assign({}, POSES.dashR, { fSh: 40 - s * 50, rSh: -20 + s * 50, fEl: 60, rEl: 60, tA: 20, fTh: 40 + s * 40, rTh: -30 - s * 40 });
}

function probajPose(fighter) {
  if (!fighter.pj) return POSES.cr7;
  if (fighter.pj === 1) return runUpPose(fighter);
  if (fighter.pj === 2) return POSES.bigKick;
  return fighter.sigHit ? POSES.siu : POSES.idle;
}

registerSignature('probaj', {
  fatality: 'moon',
  name: 'PROOOBAJJ KICK', shout: 'PROOOBAJJ!', voice: 'Prooooobaj!', fatal: 'PROOOBAJJ to the moon. The moon does not survive.', desc: 'Ronaldo stance, run-up and a heavy power kick. Punches do not stop the run. SIUUU!',
  ranged: false, reach: [200, 480], voiceRate: 0.6, voicePitch: 0.2,
  update: updateProbaj,
  braces: fighter => fighter.pj < 3,
  pose: probajPose,
  drawProp() {},
});
