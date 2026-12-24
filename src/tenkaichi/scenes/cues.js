// What happened since the last drawing, for the sounds and effects: the sim's events of every tick,
// and cues for what it keeps no event of (a state or blow begun, a drink that healed, charging that
// goes on, the match getting its result). The sim may run several ticks for one drawing, so they
// wait here until taken.

import { chestOf } from '../sim/body.js';
import { MAX_HEALTH } from '../sim/tuning.js';

const CHARGING_EVERY = 20;      // ticks

const watch = ({ action, health, stateTicks }) => ({ action, health, stateTicks });

function listCues(fighter, index, before) {
  const { state, stateTicks, action, health } = fighter;
  const cue = type => ({ type, fighter: index, state, ability: fighter.ability?.key, pos: chestOf(fighter) });
  const cues = [];
  if (action !== before.action) cues.push(cue('began'));
  // health also comes back by itself in training, which gives the corba back with it
  if (health > before.health && fighter.healUsed) cues.push(cue('healed'));
  // the count stands still once the match has its result
  const isCounting = state === 'charge' && stateTicks !== before.stateTicks;
  if (isCounting && stateTicks > 0 && stateTicks % CHARGING_EVERY === 0) cues.push(cue('charging'));
  return cues;
}

// perfect: won by one who was never worn down
function tellResult({ result: { winner, by }, fighters }) {
  const isPerfect = winner !== null && fighters[winner].health >= MAX_HEALTH;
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

  const take = () => waiting.splice(0);
  return { collect, startOver, take };
}
