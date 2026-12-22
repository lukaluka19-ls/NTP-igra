// Training mode rules: no timer, no knockouts, everything refills, and the last combo is counted.

import { MAX_HP, MAX_ARMOR, METER_MAX } from '../constants/fighter.js';
import { pressed } from '../engine/InputHandler.js';
import { DUMMY_MODES } from '../engine/controllers/dummyController.js';
import { G } from './gameState.js';

const ROUND_FRAMES = 60 * 60, REFILL_AFTER = 90;   // frames without being hit
const freshStats = () => ({ hits: 0, damage: 0, hp: MAX_HP, lastHit: -REFILL_AFTER });

export function resetTraining() {
  G.trainingStats = freshStats();
}

// counts what the dummy loses until it has had time to recover
function countCombo(dummy) {
  const stats = G.trainingStats, lost = stats.hp - dummy.hp;
  if (lost > 0.5) {                                 // burns drain less than this per frame
    if (G.frame - stats.lastHit > REFILL_AFTER) Object.assign(stats, { hits: 0, damage: 0 });
    stats.hits++;
    stats.lastHit = G.frame;
  }
  if (lost > 0) stats.damage += lost;
  stats.hp = dummy.hp;
}

function refill(fighter) {
  if (G.frame - fighter.lastHit <= REFILL_AFTER) return;
  Object.assign(fighter, { hp: MAX_HP, dispHp: MAX_HP, armor: MAX_ARMOR, burn: 0, heavyHead: 0, reversed: 0, healUsed: false });
}

function resetPositions() {
  G.fighters.forEach(f => f.reset());
  Object.assign(G, { projectiles: [], effects: [], hitstop: 0 });
  resetTraining();
}

export function updateTraining() {
  if (pressed.KeyT) G.dummyMode = (G.dummyMode + 1) % DUMMY_MODES.length;
  if (pressed.KeyR) resetPositions();
  const [player, dummy] = G.fighters;
  countCombo(dummy);
  G.fighters.forEach(refill);
  G.trainingStats.hp = dummy.hp;
  player.meter = dummy.meter = METER_MAX;
  G.time = ROUND_FRAMES;
}
