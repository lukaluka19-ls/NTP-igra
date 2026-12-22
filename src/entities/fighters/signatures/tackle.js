// Kare's super: a sliding tackle across the screen into a juggle of kicks. A miss leaves Kare wide open.

import { GROUND } from '../../../constants/game.js';
import { TACKLE, TACKLE_KICK, TACKLE_END } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { seize, carry, strikeHeld, letGo } from '../holding.js';
import { dust } from '../../effects/particles.js';

const SLIDE = 16, SLIDE_END = 56, SPEED = 20, RECOVERY = 40;
const KICK_EVERY = 14, KICKS = 4, JUGGLE_HEIGHT = 110;
// stages: 0 wind-up, 1 slide, 2 kicks, 3 wide open
const WINDUP = 0, SLIDING = 1, JUGGLING = 2, OPEN = 3;

function setStage(fighter, stage) { fighter.pj = stage; fighter.pjT = 0; }

function connect(fighter, opponent) {
  if (opponent.state !== 'blockstun' && opponent.state !== 'fall' && opponent.hp > 0) {
    seize(fighter, opponent);
    setStage(fighter, JUGGLING);
  } else setStage(fighter, OPEN);
}

function slide(fighter, opponent) {
  fighter.vx = fighter.facing * SPEED;
  if (fighter.t % 3 === 0) G.effects.push(dust(fighter.x - fighter.facing * 30, GROUND));
  const move = { ...TACKLE, dirX: fighter.facing };
  if (tryHit(fighter, opponent, move, fighter.limbWorld('fToe'), 34)) connect(fighter, opponent);
  else if (fighter.t >= SLIDE_END) setStage(fighter, OPEN);
}

function juggle(fighter) {
  fighter.vx = 0;
  const beat = fighter.pjT % KICK_EVERY;
  const height = JUGGLE_HEIGHT + 60 * Math.sin((beat / KICK_EVERY) * Math.PI);
  const tilt = -fighter.facing * (1.2 + 0.3 * Math.sin(fighter.pjT * 0.4));
  carry(fighter.grab, fighter.x + fighter.facing * 180, height, tilt);
  if (beat !== 0) return;
  sfx('kickball');
  if (fighter.pjT >= KICK_EVERY * KICKS) {
    letGo(fighter, TACKLE_END);
    setStage(fighter, OPEN);
  } else strikeHeld(fighter, TACKLE_KICK);
}

function update(fighter, opponent) {
  if (fighter.t === 1) setStage(fighter, WINDUP);
  if (fighter.t === SLIDE) {
    setStage(fighter, SLIDING);
    sfx('bigwhoosh');
  }
  fighter.pjT++;
  if (fighter.pj === SLIDING) slide(fighter, opponent);
  else if (fighter.pj === JUGGLING) {
    if (fighter.grab) juggle(fighter);
    else setStage(fighter, OPEN);
  } else if (fighter.pj === OPEN) {
    fighter.vx *= 0.8;
    return fighter.pjT >= RECOVERY;
  }
  return false;
}

const STAGE_POSES = [
  () => POSES.crouch,
  () => POSES.sweep,
  fighter => fighter.pjT % KICK_EVERY < KICK_EVERY / 2 ? POSES.kick : POSES.kickWind,
  () => POSES.crouch,
];

registerSignature('tackle', {
  name: 'SLIDING TACKLE', shout: 'TACKLE!', voice: 'Tackle!', desc: 'Slides across the screen into a juggle of kicks. Jump it or block low.',
  ranged: false, reach: [160, 600],
  update,
  braces: fighter => fighter.pj !== OPEN,
  pose: fighter => STAGE_POSES[fighter.pj || WINDUP](fighter),
  drawProp() {},
});
