// Super: ARENA LIFT. The caster heaves up their end of the arena, and the other one, on their feet or in
// the air, slides away from them downhill, hits the end of the slide and is left seeing stars for up to
// 1 s, within the rules of a daze. Nothing dodges or blocks it: one who is down or spinning is caught as
// soon as they can be, while the arena is up. The times and the damage are those of the 2D game, except
// that the daze is much shorter, since there is no getting away, and the arena is let down soon after
// the slam, so that the caster can follow up.

import { STATES } from '../sim/states.js';
import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';

export const HEAVE_AT = 22, TILT_TICKS = 240, DROP_AT = HEAVE_AT + TILT_TICKS;
export const SETTLE_TICKS = 30;        // the arena stays up this long after the slam
export const MISSED_TICKS = DROP_AT + 16;
export const SLIDE_LENGTH = 12;        // metres, or as far as the wall
export const DAZE = 60, DAZE_HITS = 3;

const PULL = 0.008, TOP_SPEED = perTick(18);    // metres a tick, the first each tick
const GRAB = Object.freeze({ damage: 4 });
const SLAM = Object.freeze({
  damage: ABILITY_DAMAGE.super - GRAB.damage, daze: DAZE, dazeHits: DAZE_HITS, dazeKey: 'lift',
  stun: 40, push: perTick(3), releases: true,
});

const SUITS_FROM = 6;    // metres between the bodies: the computer heaves only from this far off

const canBeCaught = ({ state, ability }) => !STATES[state].untouchable && !ability?.spins;

// downhill is away from the caster, level; straight ahead of them when the other one is on their spot
function findDownhill({ me, foe }) {
  const x = foe.pos.x - me.pos.x, z = foe.pos.z - me.pos.z;
  const flat = Math.hypot(x, z);
  return flat > 0 ? { x: x / flat, z: z / flat } : { x: Math.sin(me.yaw), z: Math.cos(me.yaw) };
}

function startSlide(cast) {
  cast.data.slide = { way: findDownhill(cast), speed: 0, gone: 0 };
  cast.report('seized', cast.foe.pos);
  cast.strike(GRAB);
}

// two arenas heaved at once: neither gets the other, and both are let down soon
function giveUp(cast) {
  Object.assign(cast.data, { isTilted: false, slamTick: cast.tick });
}

const SEIZURES = Object.freeze({ held: startSlide, clashed: giveUp, missed: () => {} });

function catchThem(cast) {
  cast.seize({ catchesFlying: true, then: outcome => SEIZURES[outcome](cast) });
}

// lands on them as they are held, so that they get no tick of their own, and lets them go
function slam(cast) {
  cast.data.slamTick = cast.tick;
  cast.report('slammed', cast.foe.pos);
  cast.strike(SLAM);
}

// faster and faster, until the slide is at its length or the wall gives it an end
function slide(cast) {
  const { data: { slide: run }, foe } = cast;
  run.speed = Math.min(TOP_SPEED, run.speed + PULL);
  const stride = Math.min(run.speed, SLIDE_LENGTH - run.gone);
  const to = { x: foe.pos.x + run.way.x * stride, y: foe.pos.y, z: foe.pos.z + run.way.z * stride };
  cast.carry(to);
  run.gone += stride;
  const isAtWall = Math.hypot(foe.pos.x - to.x, foe.pos.z - to.z) > 1e-6;
  if (isAtWall || run.gone >= SLIDE_LENGTH) slam(cast);
}

// a slide under way is seen out; after it, or if there was none, the arena is soon let down
function isOver(cast) {
  if (cast.isHolding()) return false;
  const { tick, data: { slamTick } } = cast;
  return tick >= (slamTick ? slamTick + SETTLE_TICKS : MISSED_TICKS);
}

export const lift = Object.freeze({
  braces: true,
  unsaved: true,    // for the computer: nothing gets away from it, so it spends the bar as it comes
  suits: ({ foe, reach }) => reach >= SUITS_FROM && canBeCaught(foe),
  update(cast) {
    if (cast.tick === HEAVE_AT) {
      cast.data.isTilted = true;
      cast.report('heaved');
    }
    // caught late, they still slide to the end of it
    if (cast.tick >= DROP_AT && !cast.isHolding()) cast.data.isTilted = false;
    if (cast.isHolding()) slide(cast);
    else if (cast.data.slide) cast.data.slamTick ??= cast.tick;    // a blow has knocked them off the slide
    else if (cast.data.isTilted && canBeCaught(cast.foe)) catchThem(cast);
    return isOver(cast);
  },
});
