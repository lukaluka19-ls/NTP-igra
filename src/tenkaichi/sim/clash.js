// The clash: two charged shots that meet, one of each side, turn into a tug-of-war of CLASH_TICKS in
// match.clash, between being their indexes, the one of team 0 first. Presses of melee are counted, at most one in CLASH_PRESS_GAP, and whoever has more sends
// the other one the shot; a tie cancels both. Nothing can hit either of them meanwhile. It begins only
// when both can fight for it, else the shots pass each other. It ends by its own count, with the match,
// or as soon as one of them is no longer in it, so no one can be left standing in it.

import { enter, rest } from './fighter.js';
import { report, sourceBehind, strike } from './hits.js';
import { SHOTS } from './moves.js';
import { STATES } from './states.js';
import { CLASH_PRESS_GAP, CLASH_TICKS } from './tuning.js';

const CHARGED = 'bigShot';

function canContest({ state }) {
  const { helpless, untouchable, casts } = STATES[state];
  return !helpless && !untouchable && !casts && state !== 'drink';
}

const measureApart = (from, to) => Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
const findMiddle = (from, to) => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 });

const isMeeting = ([mine, theirs]) => measureApart(mine.pos, theirs.pos) <= 2 * SHOTS[CHARGED].radius;

// the charged shots of one side whose owners can fight for them
const listContested = ({ shots, fighters }, team) =>
  shots.filter(({ name, owner }) => name === CHARGED && fighters[owner].team === team && canContest(fighters[owner]));

// [mine, theirs] of two charged shots that touch, among all there are, or undefined
function findMeeting(match) {
  const theirs = listContested(match, 1);
  return listContested(match, 0).flatMap(mine => theirs.map(other => [mine, other])).find(isMeeting);
}

function lock(fighter) {
  enter(fighter, 'clash');
  Object.assign(fighter.vel, { x: 0, y: 0, z: 0 });
}

export function startClash(match) {
  if (match.clash) return;
  const meeting = findMeeting(match);
  if (!meeting) return;
  const [mine, theirs] = meeting;
  match.shots = match.shots.filter(shot => shot !== mine && shot !== theirs);
  const pos = findMiddle(mine.pos, theirs.pos);
  const countedAt = [-CLASH_PRESS_GAP, -CLASH_PRESS_GAP];
  const between = [mine.owner, theirs.owner];
  match.clash = { ticks: 0, pos, between, presses: [0, 0], countedAt };
  between.forEach(index => lock(match.fighters[index]));
  match.events.push({ type: 'clash', between: [...between], pos: { ...pos } });
}

export function endClash(match) {
  match.clash = null;
  match.fighters.filter(fighter => fighter.state === 'clash').forEach(rest);
}

function countPress(clash, { melee }, side) {
  if (!melee || clash.ticks - clash.countedAt[side] < CLASH_PRESS_GAP) return;
  clash.presses[side]++;
  clash.countedAt[side] = clash.ticks;
}

// the other one takes the shot as they are, locked: no guard and no parry
function landShot(match, attacker, defender) {
  const way = { x: defender.pos.x - attacker.pos.x, y: defender.pos.y - attacker.pos.y, z: defender.pos.z - attacker.pos.z };
  rest(attacker);
  report(match, 'clashWon', attacker);
  strike(match, { attacker, defender, move: SHOTS[CHARGED], power: 0, source: sourceBehind(defender, way) });
}

function settleClash(match) {
  const { presses: [first, second], pos, between } = match.clash;
  if (first === second) {
    endClash(match);
    match.events.push({ type: 'clashTied', pos: { ...pos } });
    return;
  }
  match.clash = null;
  const [one, other] = between.map(index => match.fighters[index]);
  if (first > second) landShot(match, one, other);
  else landShot(match, other, one);
}

export function advanceClash(match, inputs) {
  const { clash } = match;
  if (!clash) return;
  if (clash.between.some(index => match.fighters[index].state !== 'clash')) {
    endClash(match);
    return;
  }
  clash.ticks++;
  clash.between.forEach((index, side) => countPress(clash, inputs[index], side));
  if (clash.ticks >= CLASH_TICKS) settleClash(match);
}
