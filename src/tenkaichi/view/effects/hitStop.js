// The stop on impact, as seen and no more: for a few ticks after a blow lands, the bodies hold their
// pose, the one hit shudders and lights up. The sim runs on as before, so the fight plays the same.

import { pickFoeIndex } from '../../sim/teams.js';

const STOPS = Object.freeze({
  hit: 4, blocked: 3, perfect: 8, replied: 8, vanished: 6, throwBroke: 6, launched: 8, guardBroken: 9, ko: 16,
});
const REACTING = 5;              // ticks the one hit is moved into its reaction before it holds
const SHUDDER = 0.07;            // metres, at the first tick
const LIT_TICKS = 4;
const NEAR = 3.5;                // metres apart, under which the blow came from the body of one who is on them
const LIGHT = Object.freeze([0.55, 0.45, 0.35]);

const createSide = () => ({ left: 0, total: 0, isFresh: false, isHit: false, pose: { ticks: 0, shudder: 0, light: null } });

const measureApart = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z);

export function createHitStop() {
  const sides = [];    // one for each fighter
  const sideOf = i => (sides[i] ??= createSide());

  function stop(side, ticks, isHit) {
    // a blow that trades leaves both of them hit
    side.isHit = isHit || (side.isHit && side.left > 0);
    side.left = side.total = Math.max(side.left, ticks);
    side.isFresh = true;
  }

  function clear() { sides.forEach(side => { side.left = 0; }); }

  // cue: of the fight; fighters: the sim's, as they stand now
  function note({ type, fighter }, fighters) {
    if (type === 'newMatch') clear();
    const ticks = STOPS[type];
    if (!ticks) return;
    stop(sideOf(fighter), ticks, true);
    const struck = fighters[fighter];
    fighters.forEach((other, i) => {
      const isStriker = other.team !== struck.team && pickFoeIndex(other) === fighter;
      if (isStriker && measureApart(other, struck) < NEAR) stop(sideOf(i), ticks, false);
    });
  }

  // What fighter i is drawn doing this time: ticks its animation moves on (0 holds it), metres it is
  // shaken aside and the light it gives off, or null. ticks: sim ticks since the last drawing;
  // still: reduced motion is asked for. The answer is used before the next call for the same fighter.
  function take(i, ticks, still) {
    const side = sideOf(i), { pose } = side;
    if (side.left <= 0) {
      return Object.assign(pose, { ticks, shudder: 0, light: null });
    }
    if (side.isFresh) pose.ticks = side.isHit ? REACTING : ticks;
    else {
      pose.ticks = 0;
      side.left -= ticks;
    }
    side.isFresh = false;
    const share = Math.max(0, side.left) / side.total;
    const isShaken = side.isHit && !still;
    pose.shudder = isShaken ? SHUDDER * share * (side.left % 4 < 2 ? 1 : -1) : 0;
    pose.light = isShaken && side.total - side.left < LIT_TICKS ? LIGHT : null;
    return pose;
  }
  return { note, take, clear };
}
