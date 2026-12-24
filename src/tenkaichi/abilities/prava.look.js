// PRAVA VISINA: the caster gathers himself, then stands at half his size in a gold glow.

import { LAST_TICK, SHRINK_AT } from './prava.rules.js';

export const pravaLook = Object.freeze({
  sounds: Object.freeze({ powerUp: 'bigwhoosh' }),
  cheer: Object.freeze({ words: 'HALF THE SIZE, +50% DAMAGE', voice: 'Prava visina!', rate: 0.95, pitch: 1.4 }),
  glow: Object.freeze([1, 0.83, 0.31]),
  flash: '#ffd54f',
  label: 'Prava visina',
  pose: ({ stateTicks }) => (stateTicks < SHRINK_AT
    ? { clip: 'charge', from: 0, to: SHRINK_AT }
    : { clip: 'flex', from: SHRINK_AT, to: LAST_TICK }),
});
