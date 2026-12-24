// The HISTORY book: held up behind the shoulder, then spinning through the air.

import * as THREE from 'three';
import { aheadOf } from '../sim/body.js';
import { THROW_AT } from './book.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const COVER = '#7b1f1f', PAGES = '#f4ecd8', GOLD = '#d4a017';
const WIDTH = 0.5, THICK = 0.16, DEPTH = 0.66;    // metres
const SPIN = 0.4, TILT = 0.35;                    // radians a tick, and held steady
const HELD = Object.freeze({ ahead: 0.25, height: 1.85 });    // metres from the feet
const POOL = 12;                                  // of both fighters' in the air and in hand, from wall to wall

const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

// lying flat, the spine at -x
export function buildBook() {
  return [
    createPart(box(WIDTH - 0.04, THICK - 0.05, DEPTH - 0.05), PAGES),
    ...[-1, 1].flatMap(side => [
      createPart(box(WIDTH, 0.03, DEPTH), COVER, [0, side * THICK / 2, 0]),
      createPart(box(WIDTH * 0.6, 0.008, 0.12), GOLD, [0, side * (THICK / 2 + 0.018), -DEPTH * 0.18]),
      createPart(box(WIDTH * 0.45, 0.008, 0.05), GOLD, [0, side * (THICK / 2 + 0.018), 0.05]),
    ]),
    createPart(box(0.05, THICK + 0.03, DEPTH), COVER, [-WIDTH / 2, 0, 0]),
  ];
}

function create() {
  const books = createPropPool(buildBook(), POOL);

  function hold({ pos, yaw, stateTicks }) {
    if (stateTicks >= THROW_AT) return;
    const ahead = aheadOf(yaw);
    books.place(pos.x + ahead.x * HELD.ahead, pos.y + HELD.height, pos.z + ahead.z * HELD.ahead, -TILT, yaw);
  }

  const fly = ({ pos, age }) => books.place(pos.x, pos.y, pos.z, TILT, age * SPIN);

  function show({ match, casters }) {
    books.begin();
    casters.forEach(hold);
    match.shots.filter(shot => shot.name === 'book').forEach(fly);
    books.end();
  }
  return { object: books.object, show, dispose: books.dispose };
}

export const bookLook = Object.freeze({
  shapes: Object.freeze(['book']),
  pose: () => ({ clip: 'throwForward', from: 0, to: THROW_AT * 2 }),
  create,
});
