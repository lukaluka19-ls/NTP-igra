// Kumara's signature: whistles, and a tiger runs in from behind him, pounces on the opponent once and runs away.
// The tiger keeps going after the move ends (fighter.tiger, run by linger), so Kumara is free again at once.

import { GROUND, STAGE_W } from '../../../constants/game.js';
import { TIGER } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { popText, dust } from '../../effects/particles.js';
import { drawTiger } from '../../props/tigerBody.js';

const CALL = 8, LAST_FRAME = 26;
const RUN = 19, FLEE = 24, POUNCE = 14, START_BEHIND = 160, HIT_RADIUS = 48;


function callTiger(fighter) {
  fighter.tiger = { x: fighter.x - fighter.facing * START_BEHIND, dir: fighter.facing, t: 0, pounce: 0, fleeing: false };
  sfx('bigwhoosh');
  popText(fighter.tiger.x, GROUND - 230, 'RAAAWR!', 40, 'red');
}

function update(fighter) {
  if (fighter.t === CALL) callTiger(fighter);
  return fighter.t >= LAST_FRAME;
}

// it pounces on the first touch, blocked or not, then turns round and runs
function runTiger(fighter, opponent) {
  const tiger = fighter.tiger;
  tiger.t++;
  if (tiger.pounce > 0) {
    if (--tiger.pounce === 0) Object.assign(tiger, { fleeing: true, dir: -tiger.dir });
    return;
  }
  tiger.x += tiger.dir * (tiger.fleeing ? FLEE : RUN);
  if (tiger.t % 4 === 0) G.effects.push(dust(tiger.x - tiger.dir * 60, GROUND));
  if (!tiger.fleeing) {
    const jaws = [tiger.x + tiger.dir * 85, GROUND - 95], tail = [tiger.x - tiger.dir * 30, GROUND - 80];
    if (tryHit(fighter, opponent, { ...TIGER, dirX: tiger.dir }, jaws, HIT_RADIUS, tail)) {
      tiger.pounce = POUNCE;
      G.shake = Math.max(G.shake, 8);
    }
  }
  if (tiger.x < -300 || tiger.x > STAGE_W + 300) fighter.tiger = null;
}

function linger(fighter, opponent) {
  if (G.phase !== 'fight' && G.phase !== 'finish') fighter.tiger = null;
  if (fighter.tiger) runTiger(fighter, opponent);
}

function drawRunningTiger(fighter) {
  const tiger = fighter.tiger;
  if (!tiger) return;
  const leaping = tiger.pounce > 0, rise = leaping ? Math.sin((1 - tiger.pounce / POUNCE) * Math.PI) * 60 : 0;
  drawTiger(tiger.x, GROUND - rise, tiger.dir, 1.1, tiger.t * 0.42, leaping);
}

registerSignature('tiger', {
  fatality: 'party',
  name: 'TIGER', shout: 'GET HIM!', voice: 'Go, tiger!', fatal: 'Calls 30 friends from Thailand, and they jump on you.',
  desc: 'Whistles for his tiger: it runs in, pounces once and runs away.',
  ranged: true,
  update,
  linger,
  drawOver: drawRunningTiger,
  pose: fighter => fighter.t < CALL + 10 ? POSES.point : POSES.flex,
  drawProp() {},
});
