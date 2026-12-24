// BENCH PRESS: both hands out for them, then pumping them up and down overhead, where they lie across.

import { DROP_AT, GRAB_AT, PRESS_TICKS } from './bench.rules.js';

const HEFTED = 0.21, BENT = 0.1;    // shares of the throwOver clip: the arms up, and on their way

// the share of the clip goes up and down with the press
const pressing = ticks => BENT + (HEFTED - BENT) * Math.sin((ticks % PRESS_TICKS) / PRESS_TICKS * Math.PI);

function pose({ ability, stateTicks }) {
  if (!ability.isCaught) return { clip: 'grab', from: 0, to: GRAB_AT };
  if (stateTicks >= DROP_AT) return { clip: 'throwOver', from: DROP_AT - 20, to: DROP_AT + 20 };
  return { clip: 'throwOver', share: pressing(stateTicks - GRAB_AT) };
}

// on their back, across the arms
const carried = (caster, victim) => ({ yaw: caster.yaw + Math.PI / 2 - victim.yaw, pitch: -Math.PI / 2 });

export const benchLook = Object.freeze({
  sounds: Object.freeze({ seized: 'lock', pressed: 'thud' }),
  pose,
  carried,
});
