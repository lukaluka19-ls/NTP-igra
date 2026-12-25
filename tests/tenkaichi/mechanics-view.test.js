// How the shove, the reply, overtime and the clash are told and shown.

import test from 'node:test';
import assert from 'node:assert';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import { createFighter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { CLASH_TICKS, OVERTIME, OVERTIME_HOLD_TICKS, SHOVE } from '../../src/tenkaichi/sim/tuning.js';
import { isOverlapping } from '../../src/tenkaichi/view/hud/cutIn.js';
import {
  REPLAY_MARK_BOX, createShoutBoard, describeClash, listBadges, readClash,
} from '../../src/tenkaichi/view/hud/hudReadouts.js';
import { drawClash, drawShoveRing, drawSteam } from '../../src/tenkaichi/view/effects/maneuvers.js';

const NAMES = ['Djox', 'Rajs'];

test('overtime is named on the HUD with its time left, and the run up to it is counted down', () => {
  const fighter = createFighter('djox', 0, 0);
  fighter.brimTicks = 1;
  assert.deepStrictEqual(listBadges(fighter), [`Overtime in ${Math.ceil((OVERTIME_HOLD_TICKS - 1) / 60)} s`]);
  Object.assign(fighter, { brimTicks: 0, boost: { key: 'overtime', ticks: OVERTIME.ticks } });
  assert.deepStrictEqual(listBadges(fighter), [`Overtime ${OVERTIME.ticks / 60} s`]);
  assert.strictEqual(findLook('overtime').label, 'Overtime');
});

test('each of the three calls out its name', () => {
  for (const [type, words] of [['shoved', 'PERSONAL SPACE!'], ['replied', 'REPLY ALL!'], ['overtime', 'OVERTIME!']]) {
    const [, call] = createShoutBoard().show([{ type, fighter: 1 }], [], 1);
    assert.strictEqual(call, words, type);
  }
});

test('the clash meter leans to the one with more presses and runs out with the clash', () => {
  assert.strictEqual(readClash(null), null);
  const even = readClash({ between: [0, 1], ticks: 0, presses: [3, 3] });
  assert.deepStrictEqual([even.lean, even.left, even.leader], [0, 1, null]);
  const ahead = readClash({ between: [0, 1], ticks: CLASH_TICKS / 2, presses: [4, 1] });
  assert.ok(ahead.lean > 0 && ahead.lean <= 1);
  assert.deepStrictEqual([ahead.left, ahead.leader], [0.5, 0]);
  assert.strictEqual(readClash({ between: [0, 1], ticks: 0, presses: [0, 40] }).lean, -1);
});

test('a screen reader is told how a clash begins and ends', () => {
  assert.strictEqual(describeClash({ type: 'clash', between: [0, 1] }, NAMES), 'Clash! Press punch again and again.');
  assert.strictEqual(describeClash({ type: 'clashWon', fighter: 0 }, NAMES), 'You win the clash.');
  assert.strictEqual(describeClash({ type: 'clashWon', fighter: 1 }, NAMES), 'Rajs wins the clash.');
  assert.strictEqual(describeClash({ type: 'clashTied' }, NAMES), 'The clash is a tie.');
  assert.strictEqual(describeClash({ type: 'hit', fighter: 0 }, NAMES), null);
});

test('in a replay a clash asks for no press, to the eye or to a screen reader', () => {
  const clash = { between: [0, 1], ticks: 10, presses: [1, 0] };
  assert.match(readClash(clash).title, /press/i);
  assert.doesNotMatch(readClash(clash, true).title, /press/i);
  assert.strictEqual(describeClash({ type: 'clash', between: [0, 1] }, NAMES, true), 'Clash!');
});

test('in a replay the clash meter stands clear of the mark and the hint of the replay', () => {
  const { box } = readClash({ between: [0, 1], ticks: 0, presses: [0, 0] }, true);
  assert.ok(!isOverlapping(box, REPLAY_MARK_BOX));
});

// what a drawing function puts into a pool
function record(draw) {
  const drawn = [];
  const pool = { add: (...args) => drawn.push(args.map(value => (Array.isArray(value) ? [...value] : value))) - 1, aim() {} };
  draw(pool);
  return drawn;
}

function shoving(tick) {
  const fighter = createFighter('djox', 0, 0);
  startAttack(fighter, 'shove', 'shove');
  fighter.attack.tick = tick;
  return fighter;
}

test('the ring of the shove grows as it goes out, but stands at full size with reduced motion', () => {
  const ring = (tick, still) => record(quads => drawShoveRing(quads, shoving(tick), still));
  assert.deepStrictEqual(ring(SHOVE.startup - 1, false), []);
  assert.notDeepStrictEqual(ring(SHOVE.startup, false), ring(SHOVE.startup + 4, false));
  assert.deepStrictEqual(ring(SHOVE.startup, true)[0][4], ring(SHOVE.startup + 4, true)[0][4]);
});

test('steam rises and the clash pushes back and forth, but both hold still with reduced motion', () => {
  const fighter = createFighter('djox', 0, 0);
  const steam = (time, still) => record(quads => drawSteam(quads, fighter, time, still));
  assert.notDeepStrictEqual(steam(0, false), steam(20, false));
  assert.deepStrictEqual(steam(0, true), steam(20, true));

  const fighters = [createFighter('djox', -8, 0), createFighter('rajs', 8, Math.PI)];
  const orbs = (presses, time, still) => record(glows =>
    drawClash(glows, { between: [0, 1], ticks: 10, pos: { x: 0, y: 1.2, z: 0 }, presses }, fighters, time, still));
  assert.notDeepStrictEqual(orbs([4, 0], 0, false), orbs([0, 4], 0, false));
  assert.deepStrictEqual(orbs([4, 0], 0, true), orbs([0, 4], 33, true));
});
