// Super: STACK OVERFLOW. Six heaps of history books fall out of the sky, one after another, each over
// the spot where the other one is at that moment: whoever keeps moving gets out from under them. A
// guard up towards the caster takes them. A hit stops the caster from calling more down, not those
// already falling. The times and the damage are those of the 2D game.

import { ABILITY_DAMAGE, perTick } from '../sim/tuning.js';
import { suitsThrow } from './throwing.rules.js';

export const FIRST_AT = 12, EVERY = 18, HEAPS = 6;
export const LAST_HEAP_AT = FIRST_AT + EVERY * (HEAPS - 1), LAST_TICK = LAST_HEAP_AT + 20;
export const DROP_HEIGHT = 9;       // metres above their feet, where a heap appears
export const HEAP_RADIUS = 1.4;     // metres round its middle that its books cover
const FIRST_SPEED = perTick(14), GRAVITY = 0.005;    // metres a tick, the second each tick
const MENACE_WITHIN = 2.2;          // metres across: the computer gets out from under one this near

const BOOKS = Object.freeze({
  damage: ABILITY_DAMAGE.super / HEAPS, stun: 20, push: perTick(1), way: 'down', blockstun: 10, guardDamage: 10,
});

// from: where the caster stood, which is where its blow comes from
function drop(cast) {
  const { me, foe } = cast;
  const pos = { x: foe.pos.x, y: foe.pos.y + DROP_HEIGHT, z: foe.pos.z };
  cast.leave({ pos, speed: FIRST_SPEED, floor: foe.pos.y, from: { pos: { ...me.pos }, yaw: me.yaw } });
  cast.report('dropped', pos);
}

const isDue = tick => tick >= FIRST_AT && tick <= LAST_HEAP_AT && (tick - FIRST_AT) % EVERY === 0;

export const overflow = Object.freeze({
  suits: suitsThrow,
  // for the computer: they come at it, and whether one is over it
  charges: true,
  menaces: (heap, { pos }) => heap.pos.y > pos.y && Math.hypot(pos.x - heap.pos.x, pos.z - heap.pos.z) < MENACE_WITHIN,
  update(cast) {
    if (isDue(cast.tick)) drop(cast);
    return cast.tick >= LAST_TICK;
  },
  // false once it has come down on them or on the ground
  linger(cast, heap) {
    heap.pos.y -= heap.speed;
    heap.speed += GRAVITY;
    const isOnThem = cast.eachFoe(each => each.touches(heap.pos, HEAP_RADIUS) && each.strike({ ...BOOKS, from: heap.from }));
    if (!isOnThem && heap.pos.y > 0) return true;
    cast.report('thumped', heap.pos);
    return false;
  },
});
