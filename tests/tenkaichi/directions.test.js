// Where a hit sends whoever it meets: the way it came.

import test from 'node:test';
import assert from 'node:assert';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES } from '../../src/tenkaichi/sim/moves.js';
import { STATES } from '../../src/tenkaichi/sim/states.js';
import { CEILING, STEEPEST_LAUNCH } from '../../src/tenkaichi/sim/tuning.js';

const HIGH = 12;
const TINY = 1e-9;
const press = changes => ({ ...IDLE_INPUT, ...changes });
const PUNCH = press({ melee: true, meleeHeld: true });
const CHASE = press({ dash: true, dashTap: true });

// the attacker at `from`, seen from a target standing at `height`
function duel({ from, height = HIGH, rocks, abilities }) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, arena: { rocks }, abilities });
  const [a, b] = match.fighters;
  b.pos = { x: 0, y: height, z: 0 };
  a.pos = { x: from.x, y: height + from.y, z: from.z };
  a.yaw = a.heading = Math.atan2(-from.x, -from.z);
  b.yaw = b.heading = Math.atan2(from.x, from.z);
  return match;
}

function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function until(match, isDone, first, limit = 600) {
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    tick(match, first);
  }
}

// begins the blow and stops on the tick it lands
function land(match, name, way) {
  const [a] = match.fighters;
  startAttack(a, name === 'smash' ? 'smash' : 'attack', name, { power: 1 });
  if (way) a.attack.way = way;
  until(match, () => a.attack?.hasHit);
  return match.fighters[1].vel;
}

// strikes with nothing moving first, so that the line between the two is exact
function hit(match, move, source = match.fighters[0], way) {
  const [attacker, defender] = match.fighters;
  strike(match, { attacker, defender, move, power: 1, source, way });
  return defender.vel;
}

const isParallel = (vel, way) => {
  const speed = Math.hypot(vel.x, vel.y, vel.z), length = Math.hypot(way.x, way.y, way.z);
  return ['x', 'y', 'z'].every(axis => Math.abs(vel[axis] / speed - way[axis] / length) < TINY);
};

test('a punch pushes them down from above, up from below and level from beside', () => {
  assert.ok(land(duel({ from: { x: 0, y: 1.1, z: 1.1 } }), 'jab').y < 0);
  assert.ok(land(duel({ from: { x: 0, y: -1.1, z: 1.1 } }), 'jab').y > 0);
  assert.strictEqual(land(duel({ from: { x: 1.1, y: 0, z: 0 } }), 'jab').y, 0);
});

test('a heavy blow follows the line between the two, however steep', () => {
  for (const from of [{ x: 3, y: 0, z: 4 }, { x: 1, y: 2, z: 1 }, { x: -1, y: -3, z: 0.5 }]) {
    const vel = hit(duel({ from }), MOVES.smash);
    assert.ok(isParallel(vel, { x: -from.x, y: -from.y, z: -from.z }), JSON.stringify(vel));
  }
});

test('from straight above it goes straight down, and from straight below straight up', () => {
  const down = land(duel({ from: { x: 0, y: 1.9, z: 0 } }), 'smash');
  assert.ok(down.x === 0 && down.z === 0 && down.y < 0, JSON.stringify(down));
  const up = land(duel({ from: { x: 0, y: -1.9, z: 0 } }), 'smash');
  assert.ok(up.x === 0 && up.z === 0 && up.y > 0, JSON.stringify(up));
});

test('two on the very same spot still part, the way the attacker faces', () => {
  const vel = hit(duel({ from: { x: 0, y: 0, z: 0 } }), MOVES.smash);
  assert.ok(Object.values(vel).every(Number.isFinite) && Math.hypot(vel.x, vel.z) > 0, JSON.stringify(vel));
});

test('one hit from above on the ground bounces once and lies there', () => {
  const match = duel({ from: { x: 0, y: 1.9, z: 0.3 }, height: 0 });
  const [, b] = match.fighters;
  land(match, 'smash');
  let highest = 0;
  until(match, () => {
    highest = Math.max(highest, b.pos.y);
    return b.state === 'down';
  });
  assert.ok(highest > 0.5 && highest < 3, `bounced to ${highest} m`);
  assert.strictEqual(b.pos.y, 0);
});

test('one hit from beside on the ground is lifted off it', () => {
  assert.ok(land(duel({ from: { x: 0, y: 0, z: 1.1 }, height: 0 }), 'smash').y > 0);
});

test('a guard is pushed the way the blow came too', () => {
  const match = duel({ from: { x: 0, y: 1, z: 1 } });
  enter(match.fighters[1], 'block');
  assert.ok(hit(match, MOVES.smash).y < 0);
});

test('one who is held is thrown no steeper than before', () => {
  const match = duel({ from: { x: 0, y: -3, z: 0.5 } });
  enter(match.fighters[1], 'held');
  const vel = hit(match, MOVES.smash);
  assert.ok(Math.atan2(vel.y, Math.hypot(vel.x, vel.z)) <= STEEPEST_LAUNCH + TINY);
});

test('an aimed smash goes where it is aimed, even from straight above', () => {
  const { x, z } = land(duel({ from: { x: 0, y: 1.9, z: 0 } }), 'smash', 'left');
  assert.ok(Math.hypot(x, z) > 0.2, `${x} ${z}`);
});

const isFree = ({ state }) => Boolean(STATES[state].free);

test('launched into the ceiling, or down beside a rock, and chased twice, nobody gets stuck', () => {
  const rock = { pos: { x: 1.5, y: 0, z: 1.5 }, radius: 2.5, health: 100 };
  const cases = [
    { from: { x: 0, y: -1.9, z: 0.2 }, height: CEILING - 3 },
    { from: { x: 0, y: 1.9, z: 0.2 }, height: 3, rocks: [rock] },
  ];
  for (const setup of cases) {
    const match = duel(setup);
    const [a, b] = match.fighters;
    land(match, 'smash');
    for (let i = 0; i < 2; i++) {
      tick(match, CHASE);
      for (let k = 0; k < 40; k++) tick(match, k % 8 === 0 ? PUNCH : IDLE_INPUT);
    }
    until(match, () => isFree(a) && isFree(b));
    assert.ok([a, b].every(({ pos }) => Object.values(pos).every(Number.isFinite)));
  }
});

test('what falls on someone pushes them down', () => {
  for (const [key, from] of [['pumpkinhead', { x: 0, y: 0, z: 8 }], ['overflow', { x: 0, y: 0, z: 8 }]]) {
    const match = duel({ from, abilities: [{ super: key }] });
    const [a, b] = match.fighters;
    a.energy = 100;
    tick(match, press({ super: true }));
    until(match, () => b.state === 'stunned');
    assert.ok(b.struckWay.y < -0.9, `${key}: ${JSON.stringify(b.struckWay)}`);
  }
});

// how far a jab moves whoever it lands on, along its way and across it
function measurePush(match, attacker, victim, yaw) {
  victim.yaw = victim.heading = yaw;
  const from = { ...victim.pos }, way = { x: from.x - attacker.pos.x, z: from.z - attacker.pos.z };
  const length = Math.hypot(way.x, way.z);
  strike(match, { attacker, defender: victim, move: MOVES.jab, power: 0, source: attacker });
  for (let i = 0; i < 12; i++) step(match, match.fighters.map(() => IDLE_INPUT));
  const x = victim.pos.x - from.x, z = victim.pos.z - from.z;
  return { along: (x * way.x + z * way.z) / length, across: (x * way.z - z * way.x) / length };
}

test('a light push goes as far the way of the blow whichever way they face', () => {
  const pushes = [Math.PI, 0, Math.PI / 2, -Math.PI / 2].map(yaw => {
    const match = duel({ from: { x: 0, y: 0, z: -1.1 }, height: 0 }), [attacker, victim] = match.fighters;
    return measurePush(match, attacker, victim, yaw);
  });
  assert.ok(pushes[0].along > 0.2, `${pushes[0].along} m`);
  pushes.forEach(({ along, across }, i) => {
    assert.ok(Math.abs(along - pushes[0].along) < TINY, `${i}: ${along} m along`);
    assert.ok(Math.abs(across) < TINY, `${i}: ${across} m across`);
  });
});

test('one struck by another than their target goes the way of that blow, not round the target', () => {
  const match = createMatch({ keys: ['djox', 'gari', 'rajs', 'kofi'], seed: 7 });
  const [target, attacker, victim, bystander] = match.fighters;
  Object.assign(target.pos, { x: 0, y: 0, z: -2.5 });
  Object.assign(attacker.pos, { x: -1.1, y: 0, z: 0 });
  Object.assign(victim.pos, { x: 0, y: 0, z: 0 });
  Object.assign(bystander.pos, { x: 0, y: 0, z: 30 });
  assert.strictEqual(victim.target, 0);
  const { along, across } = measurePush(match, attacker, victim, Math.PI);
  assert.ok(along > 0.2 && Math.abs(across) < TINY, `${along} m along, ${across} m across`);
});
