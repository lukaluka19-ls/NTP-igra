// What happened since the last drawing, for the sounds and effects: the sim's events of every tick,
// and cues for what it keeps no event of (a state or blow begun, a drink that healed, charging that
// goes on, a body leaving or meeting the ground, the match getting its result). The sim may run several ticks for one drawing, so they
// wait here until taken.

import { chestOf } from '../sim/body.js';
import { STATES } from '../sim/states.js';
import { listTeams } from '../sim/teams.js';
import { MAX_HEALTH, perTick } from '../sim/tuning.js';

const CHARGING_EVERY = 20;      // ticks
const SINKING = perTick(2);     // falling slower than this, a body settles without a mark

const watch = ({ action, health, stateTicks, state, pos, vel, bounce }) =>
  ({ action, health, stateTicks, state, height: pos.y, rise: vel.y, bounce });

const isFlung = state => STATES[state].motion === 'thrown';

// one slammed down who has just come off the ground: it may have been standing on it, and never fallen
const hasBounced = ({ pos, bounce }, before) => before.bounce > 0 && bounce === 0 && pos.y === 0;

// 'crashed' for a flung body that comes down, on the ground or on a rock, 'landed' for one that flies
// down fast enough, 'tookOff' for one that leaves the ground under its own power, or null
function judgeFooting(fighter, before) {
  const { state, pos, vel } = fighter;
  if (hasBounced(fighter, before)) return 'crashed';
  const reachedGround = before.height > 0 && pos.y === 0;
  if (isFlung(state) || isFlung(before.state)) {
    const isStopped = before.rise < -SINKING && vel.y === 0;
    return reachedGround || isStopped ? 'crashed' : null;
  }
  if (reachedGround) return before.rise < -SINKING ? 'landed' : null;
  return before.height === 0 && pos.y > 0 && STATES[state].free ? 'tookOff' : null;
}

function listCues(fighter, index, before) {
  const { state, stateTicks, action, health } = fighter;
  const cue = type => ({ type, fighter: index, state, ability: fighter.ability?.key, pos: chestOf(fighter) });
  const cues = [];
  const footing = judgeFooting(fighter, before);
  if (footing) cues.push({ ...cue(footing), ground: fighter.pos.y, isSlam: hasBounced(fighter, before) });
  if (action !== before.action) cues.push(cue('began'));
  // health also comes back by itself in training, which gives the corba back with it
  if (health > before.health && fighter.healUsed) cues.push(cue('healed'));
  // the count stands still once the match has its result
  const isCounting = state === 'charge' && stateTicks !== before.stateTicks;
  if (isCounting && stateTicks > 0 && stateTicks % CHARGING_EVERY === 0) cues.push(cue('charging'));
  return cues;
}

// perfect: won by a side of which nobody was ever worn down
function tellResult(match) {
  const { winner, by } = match.result;
  const isPerfect = winner !== null && listTeams(match)[winner].every(({ health }) => health >= MAX_HEALTH);
  return { type: 'over', by, perfect: isPerfect };
}

export function createCueQueue(match) {
  let waiting = [];
  let seen = match.fighters.map(watch);
  let isOver = Boolean(match.result);

  // after every step
  function collect(stepped) {
    const { events, fighters, result } = stepped;
    waiting.push(...events, ...fighters.flatMap((fighter, i) => listCues(fighter, i, seen[i])));
    if (result && !isOver) waiting.push(tellResult(stepped));
    seen = fighters.map(watch);
    isOver = Boolean(result);
  }

  // another match takes the place of the one so far
  function startOver({ fighters }) {
    seen = fighters.map(watch);
    isOver = false;
    waiting.push({ type: 'newMatch' });
  }

  // the same match is to be drawn from scratch, without telling again what it has come to
  function refresh() { waiting = [{ type: 'newMatch' }]; }

  const take = () => waiting.splice(0);
  return { collect, startOver, refresh, take };
}
