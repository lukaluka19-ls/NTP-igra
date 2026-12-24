// Training: no clock and no knockout. Energy stays full, and a fighter left alone for a while gets
// health and the corba back.

import { MAX_ENERGY, MAX_HEALTH, REFILL_AFTER } from './tuning.js';

const HURTS = Object.freeze(['hit', 'blocked']);

function noteHurt({ events, fighters, tick }) {
  events.filter(event => HURTS.includes(event.type)).forEach(event => { fighters[event.fighter].hurtTick = tick; });
}

function refill(fighter, tick) {
  fighter.energy = MAX_ENERGY;
  if (tick - fighter.hurtTick < REFILL_AFTER) return;
  Object.assign(fighter, { health: MAX_HEALTH, healUsed: false });
}

export function practise(match) {
  noteHurt(match);
  match.fighters.forEach(fighter => refill(fighter, match.tick));
}
