// The flight the 3D scene shows: who is in it, the match and whether it is paused.
// The opponent is a stand-in that drifts on a script, so the lock-on can be tried.

import { IDLE_INPUT } from '../sim/input.js';
import { createMatch, step } from '../sim/match.js';

const DEFAULT_PLAYER = 'djox', OPPONENT = 'rajs';
const SEED = 1;

const CIRCLING = 0.25;                 // share of the flying speed
const CLIMBING = 0.3;                  // share of the rising speed
const PHASE_TICKS = 180;
const HEIGHT_PHASES = [1, 0, -1, 0];   // up, stay, down, stay

// asked: the fighter key from the address, which may be empty or unknown
export function pickFighters(asked, roster) {
  const find = key => roster.find(character => character.key === key);
  return [find(asked) ?? find(DEFAULT_PLAYER), find(OPPONENT)];
}

function driftOpponent(tick) {
  const phase = Math.floor(tick / PHASE_TICKS) % HEIGHT_PHASES.length;
  return { ...IDLE_INPUT, x: CIRCLING, y: HEIGHT_PHASES[phase] * CLIMBING };
}

export function createFlight([playerKey, opponentKey]) {
  return { match: createMatch({ keys: [playerKey, opponentKey], seed: SEED }), paused: false };
}

export function advanceFlight(flight, playerInput) {
  if (flight.paused) return;
  step(flight.match, [playerInput, driftOpponent(flight.match.tick)]);
}
