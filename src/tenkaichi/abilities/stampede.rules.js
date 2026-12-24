// What the supers on an animal's back share: a wait while the animal appears, a run at the other one
// that turns only so fast, so that a dash out of its way escapes it, one blow from whatever part of the
// animal meets them, and pulling up. It runs on over those it gets, and blows that neither launch nor
// daze do not stop it.

import { beginPhase, runPhase, suitsRunUp, takeStance } from './rushing.rules.js';

const PULL_UP_DRAG = 0.85;    // of the speed that is left after each tick

const findWay = ({ me, data }) => data.way ?? { x: Math.sin(me.yaw), y: 0, z: Math.cos(me.yaw) };

// whether any of the animal is on them: balls from its rump to its front, no further apart than one is thick
function meets(cast, { rear, front, height, radius }) {
  const { pos } = cast.me;
  const way = findWay(cast);
  const gaps = Math.ceil((rear + front) / radius);
  const along = Array.from({ length: gaps + 1 }, (_, i) => (rear + front) * i / gaps - rear);
  return along.some(ahead => cast.touches(
    { x: pos.x + way.x * ahead, y: pos.y + height + way.y * ahead, z: pos.z + way.z * ahead }, radius));
}

function pullUp(cast) {
  beginPhase(cast, 'halt');
  Object.assign(cast.data, { braces: false, isComing: false });
}

// the blow has landed by now: a guard stops one that does not run through them, else it is straight on
function followThrough(cast) {
  const isStopped = !cast.data.passes && cast.foe.state === 'block';
  if (isStopped) pullUp(cast);
  else Object.assign(cast.data, { passes: true, isPast: true });
}

const gallop = ({ run, strideEvery, passes, body, blow, flooring = blow }) => (cast, ticks) => {
  cast.data.passes ||= passes;
  if (ticks % strideEvery === 0) cast.report('stomped');
  if (cast.data.isMet) followThrough(cast);
  else if (meets(cast, body)) cast.data.isMet = cast.strike(cast.foe.state === 'dazed' ? flooring : blow);
  if (ticks >= run) pullUp(cast);
  return false;
};

const slowDown = rest => (cast, ticks) => {
  cast.data.rush *= PULL_UP_DRAG;
  return ticks >= rest;
};

// appearAt, stance, run, rest: ticks. body: how far the animal reaches behind and ahead of its rider, and
// how high and thick it is. flooring: the blow on one who is seeing stars already, in place of blow
export function createStampede(stampede) {
  const { appearAt, stance, rest, speed, turn, suitsFrom, suitsTo } = stampede;
  const phases = Object.freeze({
    stance: takeStance({ ticks: stance, speed, turn }),
    run: gallop(stampede),
    halt: slowDown(rest),
  });
  return Object.freeze({
    braces: true,
    rushes: true,
    suits: suitsRunUp(suitsFrom, suitsTo),
    update(cast) {
      if (cast.tick === appearAt) cast.report('arrived');
      if (cast.tick === stance) cast.report('galloped');
      return runPhase(cast, phases);
    },
  });
}
