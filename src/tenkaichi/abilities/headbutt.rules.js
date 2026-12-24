// Signature: KORNER HEADBUTT. A shout, a charge and a butt with the head that leaves the other one
// seeing stars for 2.5 s; the third blow on them ends it, as the 2D game's combos end. A punch
// stops it, and the charge can only turn so fast, so a dash aside escapes it. The shout, the butt,
// the recovery and the daze last as in the 2D game. A head that meets one who is seeing stars
// already sends them flying, so that one daze is never stretched into another.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { beginPhase, runPhase, runUp, suitsRunUp, takeStance } from './rushing.rules.js';

export const SHOUT_TICKS = 24, RUN_TICKS = 30, BUTT_TICKS = 14, RECOVER_TICKS = 18;
export const DAZE = 150, DAZE_HITS = 3;
const RUN_SPEED = perTick(20), RUN_DRAG = 0.8;
const RUN_TURN = perTick(0.8);    // radians
const BUTT_FROM = 0.6, BUTT_REACH = 0.9;    // metres between the bodies
const ACTIVE_FROM = 2, ACTIVE_TO = 9;       // ticks into the butt
const SUITS_FROM = 2, SUITS_TO = 9;         // metres: the computer's run-up

const BUTT = Object.freeze({
  damage: ABILITY_DAMAGE.signature, daze: DAZE, dazeHits: DAZE_HITS,
  stun: 40, push: perTick(4), blockstun: 24, guardDamage: 40,
});
const FLOORING_BUTT = Object.freeze({ ...BUTT, daze: 0, launch: perTick(26) });

function swing(cast) {
  if (!cast.inReach(BUTT_REACH) || !cast.strike(cast.foe.state === 'dazed' ? FLOORING_BUTT : BUTT)) return;
  cast.data.isMet = true;
  cast.report('butted');
}

function butt(cast, ticks) {
  cast.data.rush *= RUN_DRAG;
  const isOut = ticks >= ACTIVE_FROM && ticks <= ACTIVE_TO;
  if (isOut && !cast.data.isMet) swing(cast);
  if (ticks < BUTT_TICKS) return false;
  beginPhase(cast, 'recover');
  Object.assign(cast.data, { rush: 0, isComing: false });
  return false;
}

const PHASES = Object.freeze({
  stance: takeStance({ ticks: SHOUT_TICKS, speed: RUN_SPEED, turn: RUN_TURN }),
  run: runUp({ ticks: RUN_TICKS, from: BUTT_FROM, then: 'butt' }),
  butt,
  recover: (cast, ticks) => ticks >= RECOVER_TICKS,
});

export const headbutt = Object.freeze({
  rushes: true,
  suits: suitsRunUp(SUITS_FROM, SUITS_TO),
  update: cast => runPhase(cast, PHASES),
});
