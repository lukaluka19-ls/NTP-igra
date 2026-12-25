// Who fights whom. match.fighters is all of team 0 and then all of team 1, as many on each. A fighter's
// target is the index of the one they are locked on to; a move or a throw under way stays with the one it
// began with. One with no health left is out: they lie there until the end, and nobody aims at them.

export const isOut = ({ health }) => health <= 0;

export const areFoes = (one, other) => one.team !== other.team;

// everyone on the other side, those who are out included
export const listFoes = ({ fighters }, fighter) => fighters.filter(other => areFoes(fighter, other));

export const pickFoeIndex = ({ ability, attack, target }) => ability?.foe ?? attack?.victim ?? target;

// the one that what this fighter does is done to
export const foeOf = (match, fighter) => match.fighters[pickFoeIndex(fighter)];

// [fighter, foe] for everyone
export const pairUp = match => match.fighters.map(fighter => [fighter, foeOf(match, fighter)]);

export const listTeams = ({ fighters }) => [0, 1].map(team => fighters.filter(fighter => fighter.team === team));

const measureApart = (from, to) => Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);

function pickNearest(fighter, foes) {
  const gaps = foes.map(foe => measureApart(fighter.pos, foe.pos));
  return foes[gaps.indexOf(Math.min(...gaps))];
}

// the one so many places on in the order of the fighters, round and round
function pickNext(target, foes, step) {
  const at = foes.indexOf(target);
  return foes[(at + step + foes.length) % foes.length];
}

function retarget(match, fighter, { nextTarget, prevTarget }) {
  const standing = listFoes(match, fighter).filter(foe => !isOut(foe));
  if (isOut(fighter) || standing.length === 0) return;
  const target = match.fighters[fighter.target];
  const step = Number(Boolean(nextTarget)) - Number(Boolean(prevTarget));
  const next = isOut(target) ? pickNearest(fighter, standing) : pickNext(target, standing, step);
  if (next === target) return;
  fighter.target = match.fighters.indexOf(next);
  fighter.passing = false;
}

// who stands for the side that won: the one on it with the most health left. null without a winner
export function pickChampion({ fighters, result }) {
  if (!result || result.winner === null) return null;
  const winners = fighters.filter(({ team }) => team === result.winner);
  const most = Math.max(...winners.map(({ health }) => health));
  return fighters.indexOf(winners.find(({ health }) => health === most));
}

// to the next or the last one still standing when asked, and to the nearest once the target is out
export function retargetAll(match, inputs) {
  match.fighters.forEach((fighter, i) => retarget(match, fighter, inputs[i]));
}
