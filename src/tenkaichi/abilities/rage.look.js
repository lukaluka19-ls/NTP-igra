// SPRINT RAGE: the caster shakes as it builds, then stands big, red in the body and glowing.

import { BLOW_UP_AT, LAST_TICK } from './rage.rules.js';

const SHAKE = 0.09, SHAKE_PACE = 2.3;    // radians, radians a tick

const isBuilding = ({ stateTicks }) => stateTicks < BLOW_UP_AT;

export const rageLook = Object.freeze({
  sounds: Object.freeze({ powerUp: 'heavy' }),
  cheer: Object.freeze({ words: 'SPRINT DEADLINE RAGE!', voice: 'Sprint deadline rage!', rate: 0.95, pitch: 0.4 }),
  glow: Object.freeze([1, 0.12, 0]),
  tint: Object.freeze([0.3, 0.015, 0]),    // light the body gives off meanwhile
  flash: '#ff3d00',
  label: 'Sprint rage',
  pose: fighter => (isBuilding(fighter)
    ? { clip: 'charge', from: 0, to: BLOW_UP_AT }
    : { clip: 'flex', from: BLOW_UP_AT, to: LAST_TICK }),
  turn: (fighter, still) => ({ yaw: isBuilding(fighter) && !still ? Math.sin(fighter.stateTicks * SHAKE_PACE) * SHAKE : 0, pitch: 0 }),
});
