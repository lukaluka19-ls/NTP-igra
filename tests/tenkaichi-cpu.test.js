import test from 'node:test';
import assert from 'node:assert';
import { createCpu, headFor, look } from '../src/tenkaichi/sim/cpu.js';
import { enter } from '../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../src/tenkaichi/sim/match.js';
import { scatterRocks } from '../src/tenkaichi/sim/rocks.js';
import { MAX_HEALTH } from '../src/tenkaichi/sim/tuning.js';

const SECOND = 60;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

const startMatch = (seed, rocks = scatterRocks(seed)) => createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks } });
const standStill = () => IDLE_INPUT;
const computer = seed => {
  const cpu = createCpu(seed);
  return match => cpu(match, 0);
};
const opponentComputer = seed => {
  const cpu = createCpu(seed);
  return match => cpu(match, 1);
};

// runs a match to its result
function play(seed, first, second) {
  const match = startMatch(seed);
  while (!match.result) step(match, [first(match), second(match)]);
  return match;
}
const playComputers = seed => play(seed, computer(seed * 2), opponentComputer(seed * 2 + 1));
const measureSeconds = match => match.tick / SECOND;
const findMedian = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// runs in and presses punch in an even rhythm, fast enough to chain the string
function createMasher() {
  return match => {
    const sight = look(match, 0);
    return { ...IDLE_INPUT, ...headFor(sight), melee: sight.reach < 2 && match.tick % 9 === 0 };
  };
}

test('the computer knocks out an opponent who only stands there in under 90 s', () => {
  for (const seed of SEEDS) {
    const match = play(seed, computer(seed), standStill);
    assert.deepStrictEqual(match.result, { winner: 0, by: 'ko' }, `seed ${seed}`);
    assert.ok(measureSeconds(match) < 90, `seed ${seed}: ${measureSeconds(match)} s`);
  }
});

test('two computers mostly end by knockout, in one to two and a half minutes', () => {
  const matches = SEEDS.map(playComputers);
  const knockouts = matches.filter(match => match.result.by === 'ko').length;
  const median = findMedian(matches.map(measureSeconds));
  assert.ok(knockouts >= 0.7 * SEEDS.length, `${knockouts} knockouts`);
  assert.ok(median >= 60 && median <= 150, `median ${median} s`);
});

test('the computer can be beaten, and can win against one who fights', () => {
  const winners = SEEDS.map(seed => play(seed, createMasher(), opponentComputer(seed)).result.winner);
  assert.ok(winners.includes(0), 'never beaten');
  assert.ok(winners.includes(1), 'never wins');
});

test('the same seeds give the same fight', () => {
  assert.deepStrictEqual(playComputers(3), playComputers(3));
});

// runs the computer against a still opponent until isDone, and returns how long it took
function runUntil(match, isDone, limit = 20 * SECOND) {
  const cpu = createCpu(match.seed);
  for (let ticks = 0; ticks < limit; ticks++) {
    if (isDone()) return ticks;
    step(match, [cpu(match, 0), IDLE_INPUT]);
  }
  assert.fail(`still waiting after ${limit} ticks`);
}

test('a rock in the way does not keep it from the opponent, on the ground or high above', () => {
  for (const height of [0, 25]) {
    for (const seed of SEEDS) {
      const match = startMatch(seed, [{ pos: { x: 0, y: 0, z: 0 }, radius: 3.5, health: 100 }]);
      match.fighters[1].pos.y = height;
      runUntil(match, () => match.fighters[1].health < MAX_HEALTH, 10 * SECOND);
    }
  }
});

test('low on health and far off, it drinks its corba', () => {
  const match = startMatch(1, []);
  const [cpu] = match.fighters;
  cpu.health = 30;
  cpu.pos.z = -30;
  match.fighters[1].pos.z = 30;
  runUntil(match, () => cpu.health > 30, 3 * SECOND);
});

test('it goes after a body it has sent flying', () => {
  let chased = 0;
  for (const seed of SEEDS) {
    const match = startMatch(seed, []);
    const [cpu, foe] = match.fighters;
    cpu.pos.z = -1;
    Object.assign(foe.pos, { z: 6, y: 3 });
    enter(foe, 'launched');
    Object.assign(foe, { isChaseable: true });
    Object.assign(foe.vel, { z: 0.6 });
    const think = createCpu(seed);
    for (let i = 0; i < 30; i++) step(match, [think(match, 0), IDLE_INPUT]);
    if (cpu.chases > 0) chased++;
  }
  assert.ok(chased >= SEEDS.length / 2, `chased ${chased} times`);
});

test('it blocks some of what is thrown at it, and parries some', () => {
  const answered = new Set();
  for (const seed of SEEDS) {
    const match = startMatch(seed);
    const masher = createMasher(), cpu = opponentComputer(seed);
    while (!match.result) {
      step(match, [masher(match), cpu(match)]);
      match.events.filter(event => event.fighter === 1).forEach(event => answered.add(event.type));
    }
  }
  assert.ok(answered.has('blocked') && answered.has('perfect') && answered.has('hit'), [...answered].join());
});
