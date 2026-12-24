// Signature: PROOOBAJJ. A stance, a run at the other one and a heavy power kick that sends them
// flying; punches do not stop it. Who scores celebrates. The stance, the kick and the celebration
// last as in the 2D game. The run can only turn so fast, so a dash out of its way escapes it.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';

export const STANCE_TICKS = 14, RUN_TICKS = 36, KICK_TICKS = 16;
const RUN_SPEED = perTick(22), RUN_DRAG = 0.85;
const RUN_TURN = perTick(0.7);    // radians
const KICK_FROM = 0.8, KICK_REACH = 1.2;    // metres between the bodies: where the leg goes out, and how far it gets
const ACTIVE_FROM = 2, ACTIVE_TO = 10;      // ticks into the kick
const CHEER_AT = 4, CHEER_TICKS = 40, MISS_TICKS = 10;
const SUITS_FROM = 3, SUITS_TO = 11;        // metres: the computer's run-up

const KICK = Object.freeze({
  damage: ABILITY_DAMAGE.signature, launch: perTick(36), chaseable: true,
  push: perTick(8), blockstun: 24, guardDamage: 40,
});

function begin(cast, phase) {
  Object.assign(cast.data, { phase, since: cast.tick });
}

function takeStance(cast, ticks) {
  if (ticks < STANCE_TICKS) return false;
  begin(cast, 'run');
  Object.assign(cast.data, { rush: RUN_SPEED, rushTurn: RUN_TURN });
  return false;
}

function runUp(cast, ticks) {
  if (ticks >= RUN_TICKS || cast.data.isPast || cast.inReach(KICK_FROM)) begin(cast, 'kick');
  return false;
}

// got through: not blocked, so that there is something to celebrate
function swing(cast) {
  if (!cast.inReach(KICK_REACH) || !cast.strike(KICK)) return;
  Object.assign(cast.data, { isKicked: true, isScored: cast.foe.state === 'launched' || cast.foe.state === 'ko' });
  cast.report('kicked');
}

function kick(cast, ticks) {
  cast.data.rush *= RUN_DRAG;
  const isOut = ticks >= ACTIVE_FROM && ticks <= ACTIVE_TO;
  if (isOut && !cast.data.isKicked) swing(cast);
  if (ticks < KICK_TICKS) return false;
  begin(cast, 'cheer');
  Object.assign(cast.data, { rush: 0, braces: false, isComing: false });
  return false;
}

function cheer(cast, ticks) {
  if (!cast.data.isScored) return ticks >= MISS_TICKS;
  if (ticks === CHEER_AT) cast.report('cheer');
  return ticks >= CHEER_TICKS;
}

const PHASES = Object.freeze({ stance: takeStance, run: runUp, kick, cheer });

export const probaj = Object.freeze({
  braces: true,
  rushes: true,
  suits: ({ foe, reach }) => {
    const { untouchable, flying } = STATES[foe.state];
    return reach >= SUITS_FROM && reach <= SUITS_TO && !untouchable && !flying;
  },
  update(cast) {
    cast.data.phase ??= 'stance';
    cast.data.since ??= 0;
    return PHASES[cast.data.phase](cast, cast.tick - cast.data.since);
  },
});
