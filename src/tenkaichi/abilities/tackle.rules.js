// Super: a sliding tackle that takes them up into a juggle of kicks. A guard stops the slide and a dash
// out of its way escapes it, and a miss leaves the tackler wide open. The times and the damage are those
// of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { glide, placeBy, take } from './grabbing.rules.js';
import { beginPhase, runPhase, runUp, suitsRunUp, takeStance } from './rushing.rules.js';

export const STANCE_TICKS = 16, SLIDE_TICKS = 40;
export const KICK_EVERY = 14, KICKS = 4, OPEN_TICKS = 40;
const SPEED = perTick(20), TURN = perTick(0.7);    // turn in radians
const SLIDE_FROM = 0.5, CATCH_REACH = 0.9;         // metres between the bodies
const SUITS_FROM = 2, SUITS_TO = 10;               // metres: the computer's run-up
const RISING = 5;                                  // ticks to get them up there
const AHEAD = 1.2, LOW = 0.5, BOUNCE = 0.5;        // metres: where they are kept up, and how high a kick sends them

const SLIDE = Object.freeze({ damage: 5 });
const BLOCKED = Object.freeze({ ...SLIDE, stun: 24, push: perTick(8), blockstun: 24, guardDamage: 30 });
const KICK = Object.freeze({ damage: 3 });
const LAST_KICK = Object.freeze({ damage: ABILITY_DAMAGE.super - SLIDE.damage - (KICKS - 1) * KICK.damage, launch: perTick(30) });

function open(cast) {
  beginPhase(cast, 'open');
  Object.assign(cast.data, { rush: 0, braces: false, isComing: false });
}

function startJuggle(cast) {
  cast.strike(SLIDE);
  beginPhase(cast, 'juggle');
  Object.assign(cast.data, { rush: 0, isComing: false });
}

function grab(cast) {
  if (cast.inReach(CATCH_REACH)) take(cast, BLOCKED, isHeld => (isHeld ? startJuggle(cast) : open(cast)));
  else open(cast);
  return false;
}

function juggle(cast, ticks) {
  if (!cast.isHolding()) {
    open(cast);
    return false;
  }
  const beat = (ticks % KICK_EVERY) / KICK_EVERY;
  const up = LOW + BOUNCE * Math.sin(beat * Math.PI);
  glide(cast, placeBy(cast, cast.me.pos, { ahead: AHEAD, up }), RISING - ticks);
  if (ticks === 0 || ticks % KICK_EVERY !== 0) return false;
  cast.report('juggled', cast.foe.pos);
  if (ticks < KICKS * KICK_EVERY) cast.strike(KICK);
  else {
    cast.strike(LAST_KICK);
    open(cast);
  }
  return false;
}

const PHASES = Object.freeze({
  stance: takeStance({ ticks: STANCE_TICKS, speed: SPEED, turn: TURN }),
  run: runUp({ ticks: SLIDE_TICKS, from: SLIDE_FROM, then: 'grab' }),
  grab,
  juggle,
  open: (cast, ticks) => ticks >= OPEN_TICKS,
});

export const tackle = Object.freeze({
  braces: true,
  rushes: true,
  suits: suitsRunUp(SUITS_FROM, SUITS_TO),
  update: cast => runPhase(cast, PHASES),
});
