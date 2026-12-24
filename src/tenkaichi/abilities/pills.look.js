// Four red pills: held up before his mouth, one fewer with each he swallows, then the red glow of
// what they do.

import * as THREE from 'three';
import { aheadOf, rightOf } from '../sim/body.js';
import { KICK_IN, LAST_TICK, SWALLOWS_AT } from './pills.rules.js';
import { createPart, createPropPool } from './shapes.look.js';

const RED = '#e53935';
// metres from the head; out to the side, so that the one who holds them sees them past his own head
const HELD = Object.freeze({ ahead: 0.32, right: 0.32, below: 0.12, apart: 0.13 });
const SCALE = 1.9;
const POOL = 8;    // four for each fighter

const buildPill = () => [
  createPart(new THREE.CapsuleGeometry(0.028, 0.05, 4, 10).scale(SCALE, SCALE, SCALE), RED, [0, 0, 0], [0, 0, Math.PI / 2 - 0.5]),
];

function create() {
  const pills = createPropPool(buildPill(), POOL, { emissive: RED, emissiveIntensity: 0.5 });

  function hold(head, { yaw, stateTicks }) {
    const ahead = aheadOf(yaw), right = rightOf(yaw);
    const left = SWALLOWS_AT.filter(frame => frame > stateTicks).length;
    for (let i = 0; i < left; i++) {
      const aside = HELD.right + (i - (SWALLOWS_AT.length - 1) / 2) * HELD.apart;
      pills.place(head.x + ahead.x * HELD.ahead + right.x * aside, head.y - HELD.below,
        head.z + ahead.z * HELD.ahead + right.z * aside, 0, yaw);
    }
  }

  function show({ match, casters, heads }) {
    pills.begin();
    casters.forEach(caster => hold(heads[match.fighters.indexOf(caster)], caster));
    pills.end();
  }
  return { object: pills.object, show, dispose: pills.dispose };
}

export const pillsLook = Object.freeze({
  sounds: Object.freeze({ swallowed: 'tick', powerUp: 'bigwhoosh' }),
  cheer: Object.freeze({ words: 'WIN IN 15 s OR DIE!', voice: 'Win or die!', rate: 0.9, pitch: 0.6 }),
  glow: Object.freeze([1, 0.09, 0.27]),
  label: '4 red pills',
  pose: ({ stateTicks }) => (stateTicks < KICK_IN
    ? { clip: 'drink', from: 0, to: KICK_IN }
    : { clip: 'flex', from: KICK_IN, to: LAST_TICK }),
  create,
});
