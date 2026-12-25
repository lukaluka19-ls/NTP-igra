import test from 'node:test';
import assert from 'node:assert';
import { CHARACTERS } from '../../src/shared/config/characters.js';
import { createCpu, headFor, look } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import { MAX_HEALTH } from '../../src/tenkaichi/sim/tuning.js';

const SECOND = 60;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const MANY_SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);    // enough for a share of wins to mean something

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

// moves as asked and presses punch once in reach, at uneven gaps of 5 to 8 ticks, fast enough to chain
function createMasher(seed, move = () => ({})) {
  const random = createRandom(seed * 31 + 5);
  let nextPress = 0;
  return match => {
    const sight = look(match, 0);
    const melee = sight.reach < 2 && match.tick >= nextPress;
    if (melee) nextPress = match.tick + 5 + Math.floor(random() * 4);
    return { ...IDLE_INPUT, ...move(sight), melee };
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

const FINISHERS = ['straight', 'haymaker', 'roundhouse', 'risingKick', 'spinKick', 'axeKick'];

test('the computer mixes kicks into its strings, and ends them in every way there is', () => {
  const landed = [];
  for (const seed of MANY_SEEDS.slice(0, 40)) {
    const match = startMatch(seed), cpus = [computer(seed * 2), opponentComputer(seed * 2 + 1)];
    let before = [false, false];
    while (!match.result) {
      step(match, cpus.map(cpu => cpu(match)));
      const now = match.fighters.map(({ attack }) => Boolean(attack?.string && attack.hasHit));
      match.fighters.forEach(({ attack }, i) => { if (now[i] && !before[i]) landed.push(attack); });
      before = now;
    }
  }
  const names = new Set(landed.map(({ name }) => name));
  assert.deepStrictEqual(FINISHERS.filter(name => !names.has(name)), []);
  const kicks = landed.filter(({ string }) => string.endsWith('K')).length / landed.length;
  assert.ok(kicks >= 0.25 && kicks <= 0.67, `${Math.round(kicks * 100)}% kicks`);
});

const MASHERS = Object.freeze({
  'waits for it': () => ({}),
  'strafes': () => ({ x: 1 }),
  'walks in': () => ({ z: 1 }),
});

for (const [how, move] of Object.entries(MASHERS)) {
  test(`one who ${how} and mashes punch wins some fights and loses some`, () => {
    const matches = MANY_SEEDS.map(seed => play(seed, createMasher(seed, move), opponentComputer(seed)));
    const share = matches.filter(match => match.result.winner === 0).length / matches.length;
    assert.ok(share >= 0.25 && share <= 0.65, `wins ${Math.round(share * 100)}%`);
  });
}

// a match of two computers of the same fighter, and how often supers were cast in it
function countSupers(seed, abilities) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, abilities: [abilities, abilities], arena: { rocks: scatterRocks(seed) } });
  const cpus = [computer(seed * 2), opponentComputer(seed * 2 + 1)];
  let casts = 0;
  while (!match.result) {
    step(match, [cpus[0](match), cpus[1](match)]);
    casts += match.fighters.filter(({ state, stateTicks }) => state === 'super' && stateTicks === 0).length;
  }
  return casts;
}

test('the computer gets every fighter\'s super off, at least twice in five matches', () => {
  for (const { signature, superAbility } of CHARACTERS) {
    const casts = MANY_SEEDS.reduce((sum, seed) => sum + countSupers(seed, { signature, super: superAbility }), 0);
    const share = casts / (2 * MANY_SEEDS.length);    // for each fighter in each match
    assert.ok(share >= 0.4, `${superAbility}: ${share.toFixed(2)} a match`);
  }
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
    const masher = createMasher(seed, headFor), cpu = opponentComputer(seed);
    while (!match.result) {
      step(match, [masher(match), cpu(match)]);
      match.events.filter(event => event.fighter === 1).forEach(event => answered.add(event.type));
    }
  }
  assert.ok(answered.has('blocked') && answered.has('perfect') && answered.has('hit'), [...answered].join());
});
