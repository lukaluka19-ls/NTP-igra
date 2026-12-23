// Rajs's super: he lifts his end of the arena for 4 s. The opponent slides down to the low end,
// slams into the edge and stays pinned there until the floor drops back. The tilt is drawn by BattleScene.

import { GROUND } from '../../../constants/game.js';
import { TILT_FRAMES, TILT_SLIDE, TILT_SLAM } from '../../../constants/moves.js';
import { POSES } from '../../../constants/poses.js';
import { G } from '../../../state/gameState.js';
import { sfx } from '../../../engine/soundHandler.js';
import { tryHit } from '../../../engine/combat.js';
import { registerSignature } from './registry.js';
import { popText, puffDust } from '../../effects/particles.js';

const GRIP = 22, RISE = 18, DROP = GRIP + TILT_FRAMES, LAST_FRAME = DROP + 16;
const ANGLE = 0.13, SLIDE_PULL = 0.9, SLIDE_MAX = 17;
const EDGE = 860;   // he never slides further than this from Rajs, so both stay on screen

// 0 flat .. 1 fully lifted
function lifted(t) {
  if (t < GRIP) return 0;
  if (t < GRIP + RISE) return (t - GRIP) / RISE;
  if (t < DROP) return 1;
  return Math.max(0, 1 - (t - DROP) / 6);
}

function liftArena(fighter, opponent) {
  sfx('heavy');
  sfx('bigwhoosh');
  G.shake = 22;
  popText(fighter.x, GROUND - 420, 'ARENA LIFT!', 54, 'gold', 90);
  fighter.slide = { speed: 0, lastX: opponent.x, slammed: false };
  const box = opponent.hurtbox();
  tryHit(fighter, opponent, TILT_SLIDE, [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2], 400);
}

// pulled downhill until something stops him
function slide(fighter, opponent) {
  const state = fighter.slide;
  if (!state || state.slammed || opponent.state !== 'dazed') return;
  const stopped = (state.speed > 6 && Math.abs(opponent.x - state.lastX) < state.speed * 0.3) || Math.abs(opponent.x - fighter.x) >= EDGE;
  if (stopped) { slam(fighter, opponent); return; }
  state.lastX = opponent.x;
  state.speed = Math.min(SLIDE_MAX, state.speed + SLIDE_PULL);
  opponent.x += fighter.facing * state.speed;
  opponent.vx = fighter.facing * state.speed;
  if (G.frame % 3 === 0) puffDust(2, opponent.x, 20);
}

function slam(fighter, opponent) {
  fighter.slide.slammed = true;
  const box = opponent.hurtbox();
  tryHit(fighter, opponent, { ...TILT_SLAM, daze: Math.max(1, DROP - fighter.t) }, [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2], 400);
  sfx('crash');
  popText(opponent.x, GROUND - 330, 'WALL!', 50, 'red', 70);
}

function dropArena() {
  sfx('crash');
  sfx('thud');
  G.shake = 30;
  puffDust(40, G.cam, 600);
}

registerSignature('lift', {
  name: 'ARENA LIFT', shout: 'EVERYTHING SLIDES TO YOUR SIDE!', voice: 'Hup!',
  desc: 'Lifts his end of the arena for 4 s: you slide down and slam into the edge.',
  ranged: true,
  braces: () => true,
  update(fighter, opponent) {
    fighter.vx = 0;
    if (fighter.t === GRIP) liftArena(fighter, opponent);
    if (fighter.t > GRIP && fighter.t < DROP) slide(fighter, opponent);
    if (fighter.t === DROP) dropArena();
    return fighter.t >= LAST_FRAME;
  },
  pose: fighter => (fighter.t < GRIP ? POSES.heave : POSES.heaveUp),
  // radians the arena is turned by; his own end goes up
  tilt: fighter => ANGLE * lifted(fighter.t) * fighter.facing,
});
