// Super: takes hold of them, bench presses them three times and flings them off. Nothing guards against
// it, but the reach is short, and one who is down or flying cannot be taken. It works in the air too.
// The times and the damage are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { glide, placeBy, suitsGrab, take } from './grabbing.rules.js';

export const GRAB_AT = 12, MISSED_TICKS = 46;
export const PRESS_TICKS = 24, PRESSES = 3;
export const DROP_AT = GRAB_AT + PRESSES * PRESS_TICKS + 6;
export const LAST_TICK = DROP_AT + 20;
const REACH = 1.2;                 // metres between the bodies
const LIFTING = 8;                 // ticks to get them up there
const OVER = 0.3;                  // metres ahead of the caster that they are held
const LOW = 0.9, LIFT = 0.5;       // metres their feet are above the caster's, and how much further up a press goes
const SET_DOWN = Object.freeze({ ahead: 1.2, up: 0.4 });    // where they are flung from

const PRESS = Object.freeze({ damage: 4 });
const DROP = Object.freeze({ damage: ABILITY_DAMAGE.super - PRESSES * PRESS.damage, launch: perTick(24) });

// up and down once; the blow lands at the top
function press(cast) {
  const frame = cast.tick - GRAB_AT;
  const phase = (frame % PRESS_TICKS) / PRESS_TICKS;
  const up = LOW + LIFT * Math.sin(phase * Math.PI);
  glide(cast, placeBy(cast, cast.me.pos, { ahead: OVER, up }), LIFTING - frame);
  if (frame >= PRESSES * PRESS_TICKS || frame % PRESS_TICKS !== PRESS_TICKS / 2) return;
  cast.report('pressed', cast.foe.pos);
  cast.strike(PRESS);
}

function drop(cast) {
  cast.carry(placeBy(cast, cast.me.pos, SET_DOWN));
  cast.strike(DROP);
}

export const bench = Object.freeze({
  braces: true,
  suits: suitsGrab(0, REACH),
  update(cast) {
    if (cast.tick === GRAB_AT && cast.inReach(REACH)) take(cast);
    if (cast.isHolding()) {
      if (cast.tick >= DROP_AT) drop(cast);
      else press(cast);
    }
    return cast.tick >= (cast.data.isCaught ? LAST_TICK : MISSED_TICKS);
  },
});
