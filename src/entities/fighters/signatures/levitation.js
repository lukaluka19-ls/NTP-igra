// Kosmajac's super: a long wind-up, then the opponent is lifted and smashed into both sides.
// Blocking at the end of the wind-up stops it.

import { GROUND } from '../../../constants/game.js';
import { SLAM_BLOCKED, SLAM_WALL, SLAM_DROP } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { seize, carry, strikeHeld, letGo } from '../holding.js';
import { ring } from '../../effects/particles.js';

const TAKE = 40, MISSED = TAKE + 30;
// how far to each side, short enough to stay on one screen
const SIDE = 430, LIFTED = 220;
// frame by which each leg of the flight ends, where to, and what happens on arrival
const PATH = [
  { until: 62, side: 0, height: LIFTED },
  { until: 82, side: -1, height: 90, hit: SLAM_WALL },
  { until: 110, side: 1, height: 90, hit: SLAM_WALL },
  { until: 130, side: 0, height: LIFTED, drop: SLAM_DROP },
];
const LAST_FRAME = PATH.at(-1).until + 14;

function focus(fighter) {
  if (fighter.t % 8 !== 0) return;
  ring(fighter.toWorld(fighter.sk.head), 22, 4, 18, '#c77dff');
  sfx('tick');
}

function reach(fighter, opponent) {
  if (opponent.invuln()) return;
  G.flash = 0.3;
  G.flashColor = '#b46bff';
  if (!opponent.isBlocking(SLAM_BLOCKED.type)) seize(fighter, opponent);
  else tryHit(fighter, opponent, { ...SLAM_BLOCKED, dirX: fighter.facing }, opponent.limbWorld('sh'), 60);
}

function fly(fighter) {
  const index = PATH.findIndex(leg => fighter.t <= leg.until);
  if (index < 0) return;
  const leg = PATH[index], victim = fighter.grab;
  const left = leg.until - fighter.t + 1;
  const x = fighter.x + fighter.facing * leg.side * SIDE;
  const height = GROUND - victim.y;
  const tilt = -fighter.facing * (Math.PI / 2 + 0.3 * Math.sin(fighter.t * 0.3));
  carry(victim, victim.x + (x - victim.x) / left, height + (leg.height - height) / left, tilt);
  if (fighter.t !== leg.until) return;
  if (leg.drop) letGo(fighter, leg.drop);
  else if (leg.hit) {
    sfx('crash');
    strikeHeld(fighter, leg.hit);
  }
}

function update(fighter, opponent) {
  fighter.vx = 0;
  if (fighter.t < TAKE) focus(fighter);
  if (fighter.t === TAKE) reach(fighter, opponent);
  if (fighter.grab) fly(fighter);
  else if (fighter.t >= MISSED) return true;
  return fighter.t >= LAST_FRAME;
}

registerSignature('levitation', {
  name: 'LEVITATION SLAM', shout: 'LEVITATE!', voice: 'Levitate.', desc: 'Winds up, lifts you and smashes you into both sides. Block as the wind-up ends.',
  ranged: true, shoutStyle: 'red',
  update,
  braces: () => true,
  pose: fighter => fighter.t < TAKE ? POSES.mind : POSES.cast,
  drawProp() {},
});
