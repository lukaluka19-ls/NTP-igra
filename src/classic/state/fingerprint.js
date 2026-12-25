// A summary of the match, for checking that two online games still agree.

import { G } from './gameState.js';

const round = value => Math.round(value * 100) / 100;

export function fingerprint() {
  const fighters = G.fighters.map(f => [f.state, round(f.x), round(f.y), round(f.hp), round(f.meter), round(f.guardMeter), f.traps.map(trap => round(trap.x)), f.facing]);
  return JSON.stringify([G.phase, G.round, G.wins, G.time, fighters]);
}
