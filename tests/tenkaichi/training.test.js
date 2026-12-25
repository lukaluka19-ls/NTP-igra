import test from 'node:test';
import assert from 'node:assert';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { createDummy } from '../../src/tenkaichi/sim/dummy.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MATCH_TICKS, MAX_ENERGY, MAX_HEALTH, REFILL_AFTER } from '../../src/tenkaichi/sim/tuning.js';
import { advanceFlight, createFlight, measureLowestShare, restartFlight, switchTraining } from '../../src/tenkaichi/scenes/flight.js';
import { createTrainingBoard } from '../../src/tenkaichi/view/hud/hudReadouts.js';

const KEYS = ['djox', 'rajs'];
const PUNCH = { ...IDLE_INPUT, melee: true };

// two training fighters in reach of each other
function startPractice() {
  const match = createMatch({ keys: KEYS, seed: 1, isTraining: true });
  match.fighters[0].pos.z = 0;
  match.fighters[1].pos.z = 1.1;
  return match;
}

function run(match, ticks, first = IDLE_INPUT, second = () => IDLE_INPUT) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    step(match, [first, second(match)]);
    events.push(...match.events);
  }
  return events;
}

test('training has no clock and no knockout', () => {
  const match = startPractice();
  match.fighters[1].health = 1;
  const events = run(match, 20, PUNCH);
  assert.ok(events.some(event => event.type === 'hit'));
  assert.deepStrictEqual([match.result, match.fighters[1].health, match.timeLeft], [null, 1, MATCH_TICKS]);
  assert.ok(events.every(event => event.type !== 'ko'));
});

test('health and the corba come back once a fighter is left alone, and energy at once', () => {
  const match = startPractice();
  const [player, dummy] = match.fighters;
  run(match, 1, PUNCH);
  run(match, 10);
  assert.ok(dummy.health < MAX_HEALTH);
  player.energy = 0;
  dummy.healUsed = true;
  run(match, REFILL_AFTER - 20);
  assert.ok(dummy.health < MAX_HEALTH, 'too soon');
  assert.strictEqual(player.energy, MAX_ENERGY);
  run(match, 20);
  assert.deepStrictEqual([dummy.health, dummy.healUsed], [MAX_HEALTH, false]);
});

const askDummy = mode => {
  const dummy = createDummy(createCpu(1));
  return match => dummy(match, 1, mode);
};

test('a standing dummy asks for nothing', () => {
  assert.strictEqual(askDummy('stand')(startPractice()), IDLE_INPUT);
});

test('a blocking dummy guards against a punch and lowers the guard afterwards', () => {
  const match = startPractice();
  const events = run(match, 1, PUNCH, askDummy('block'));
  events.push(...run(match, 40, IDLE_INPUT, askDummy('block')));
  assert.deepStrictEqual(events.map(event => event.type), ['blocked']);
  assert.strictEqual(match.fighters[1].state, 'idle');
});

test('a blocking dummy guards against a shove', () => {
  const match = startPractice();
  match.fighters[0].energy = MAX_ENERGY;
  const events = run(match, 1, { ...IDLE_INPUT, block: true, melee: true }, askDummy('block'));
  events.push(...run(match, 40, IDLE_INPUT, askDummy('block')));
  assert.deepStrictEqual(events.map(event => event.type), ['blocked', 'shoved']);
});

test('an attacking dummy comes up and punches over and over', () => {
  const match = startPractice();
  match.fighters[1].pos.z = 8;
  const events = run(match, 300, IDLE_INPUT, askDummy('attack'));
  assert.ok(events.filter(event => event.type === 'hit').length >= 3);
});

test('a blocking dummy guards against a trap and against the rod', () => {
  for (const [slot, key] of [['signature', 'foosball'], ['super', 'skewer']]) {
    const match = createMatch({ keys: KEYS, seed: 1, isTraining: true, abilities: [{ [slot]: key }, {}] });
    const [player] = match.fighters;
    player.pos.z = -8;
    match.fighters[1].pos.z = 0;
    player.energy = MAX_ENERGY;
    const events = run(match, 1, { ...IDLE_INPUT, [slot]: true }, askDummy('block'));
    events.push(...run(match, 150, IDLE_INPUT, askDummy('block')));
    const met = events.map(event => event.type).filter(type => ['hit', 'blocked', 'seized'].includes(type));
    assert.deepStrictEqual(met, ['blocked'], key);
  }
});

test('a dummy that fights back is the computer', () => {
  const match = startPractice();
  match.fighters[1].pos.z = 8;
  const events = run(match, 600, IDLE_INPUT, askDummy('fight'));
  assert.ok(events.some(event => event.type === 'launched'));
});

test('outside training the opponent of the flight fights, in training it does what the dummy is set to', () => {
  const flight = createFlight(KEYS, () => 1);
  const moveOn = () => {
    for (let i = 0; i < 90; i++) advanceFlight(flight, IDLE_INPUT);
    return flight.match.fighters[1].pos.z;
  };
  const start = flight.match.fighters[1].pos.z;
  assert.notStrictEqual(moveOn(), start);
  switchTraining(flight, true);
  assert.strictEqual(flight.paused, true);
  flight.paused = false;
  assert.strictEqual(moveOn(), start);
  restartFlight(flight);
  assert.strictEqual(flight.match.isTraining, true);
});

test('only a match that can end is taped for its replay', () => {
  const flight = createFlight(KEYS, () => 1);
  const taped = () => {
    for (let i = 0; i < 30; i++) advanceFlight(flight, IDLE_INPUT);
    return flight.tape.inputs.length;
  };
  assert.strictEqual(taped(), 30);
  switchTraining(flight, true);
  flight.paused = false;
  assert.strictEqual(taped(), 0);
});

test('the music is told how low the worse off is, and nothing once it is over', () => {
  const match = createMatch({ keys: KEYS, seed: 1 });
  match.fighters[1].health = MAX_HEALTH / 4;
  assert.strictEqual(measureLowestShare(match), 0.25);
  match.result = { winner: 0, by: 'time' };
  assert.strictEqual(measureLowestShare(match), 1);
});

test('the training read-out keeps the last combo and the best', () => {
  const board = createTrainingBoard();
  const show = (hits, damage) => board.show('block', { combo: { hits, damage } }).slice(1, 3);
  show(3, 6);
  assert.deepStrictEqual(show(0, 0), ['Last combo: 3 hits, 6 damage', 'Best combo: 6 damage']);
  assert.deepStrictEqual(show(1, 2), ['Last combo: 1 hit, 2 damage', 'Best combo: 6 damage']);
  board.clear();
  assert.deepStrictEqual(show(0, 0), ['Last combo: 0 hits, 0 damage', 'Best combo: 0 damage']);
});

test('the training read-out rounds damage to one decimal', () => {
  const [, last, best] = createTrainingBoard().show('stand', { combo: { hits: 2, damage: 20 / 3 } });
  assert.deepStrictEqual([last, best], ['Last combo: 2 hits, 6.7 damage', 'Best combo: 6.7 damage']);
});

test('the training read-out catches a sweep of the barbell, which no combo outlives', () => {
  const match = createMatch({ keys: KEYS, seed: 1, isTraining: true, abilities: [{ signature: 'barbell' }, {}] });
  const [player, dummy] = match.fighters;
  player.pos.z = 0;
  dummy.pos.z = 1.5;
  player.energy = MAX_ENERGY;
  const board = createTrainingBoard();
  let lines = [];
  for (let i = 0; i < 200; i++) {
    step(match, [{ ...IDLE_INPUT, signature: i === 0 }, IDLE_INPUT]);
    lines = board.show('stand', player);
  }
  assert.deepStrictEqual(lines.slice(1, 3), ['Last combo: 1 hit, 1.4 damage', 'Best combo: 1.4 damage']);
});
