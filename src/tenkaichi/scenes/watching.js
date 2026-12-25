// Whose fight is on screen: your own, and once you are out of a team match, that of a teammate still
// standing. Asking for the next or the last opponent then goes through those teammates.

import { isOut } from '../sim/teams.js';

const LINGER_TICKS = 100;    // on one who has just gone down, before the camera goes on to another

const listStanding = ({ fighters }, team) =>
  fighters.flatMap((fighter, i) => (fighter.team === team && !isOut(fighter) ? [i] : []));

// from one place in the list to another, round and round; from none of them to the first
function pickMate(mates, watched, step) {
  const at = mates.indexOf(watched);
  return at < 0 ? mates[0] : mates[(at + step + mates.length) % mates.length];
}

export function createWatch() {
  let watched = null, asked = 0;

  // nextTarget, prevTarget: fresh presses; asked on any tick, used at the next drawing
  function ask({ nextTarget, prevTarget }) { asked += Number(Boolean(nextTarget)) - Number(Boolean(prevTarget)); }

  // the index of the fighter to show; own: the player's
  function pick(match, own) {
    const step = asked;
    asked = 0;
    watched ??= own;
    const seen = match.fighters[watched], mates = listStanding(match, match.fighters[own].team);
    const isLingering = isOut(seen) && seen.stateTicks < LINGER_TICKS;
    if (!isOut(match.fighters[own])) watched = own;
    else if (!match.result && !isLingering && mates.length > 0) watched = pickMate(mates, watched, step);
    return watched;
  }

  function clear() {
    watched = null;
    asked = 0;
  }
  return { ask, pick, clear };
}
