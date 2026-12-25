import test from 'node:test';
import assert from 'node:assert';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, SHOTS, lengthOf } from '../../src/tenkaichi/sim/moves.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ARENA_RADIUS, BIG_CHARGE_TICKS, BODY_HEIGHT, BODY_RADIUS, CHARGE_GAIN, ENERGY_COSTS, ENERGY_PER_DAMAGE_DEALT,
  ENERGY_PER_DAMAGE_TAKEN, FLY_SPEED, HEAL_HEALTH, HEAL_TICKS, MAX_ENERGY, MAX_GUARD, MAX_HEALTH, ROCK_COUNT, ROCK_HEALTH,
  SHOT_TAP_TICKS, START_CLEARANCE, START_GAP,
} from '../../src/tenkaichi/sim/tuning.js';

const SECOND = 60;
const MIN_GAP = 2 * BODY_RADIUS;
const SLACK = 0.001;
const RANGE = 16;    // metres between the two when they shoot

const press = changes => ({ ...IDLE_INPUT, ...changes });
const PRESS = press({ melee: true, meleeHeld: true });
const SHOOT = press({ shot: true, shotHeld: true });
const HOLD_SHOT = press({ shotHeld: true });
const CHARGE = press({ charge: true });
const HEAL = press({ heal: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });

// one tick; returns the events of it
function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function hold(match, ticks, first, second) {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...tick(match, first, second));
  return events;
}

function until(match, isDone, first, second, limit = 5 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...tick(match, first, second));
  }
  return events;
}

const listTypes = events => events.map(event => event.type);

// the two facing each other, `gap` metres apart along z, the first one full of energy
function duel({ gap = RANGE, height = 0, rocks = [], energy = MAX_ENERGY } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, arena: { rocks } });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = energy;
  return match;
}

const rockAt = (x, z, radius = 2, health = ROCK_HEALTH) => ({ pos: { x, y: 0, z }, radius, health });

const measureDistance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);

// from a rock's middle to the nearest point of a fighter's spine, less the two radiuses
function measureClearance(fighter, rock) {
  const low = fighter.pos.y + BODY_RADIUS;
  const y = Math.min(Math.max(rock.pos.y, low), low + BODY_HEIGHT - MIN_GAP);
  return measureDistance({ ...fighter.pos, y }, rock.pos) - rock.radius - BODY_RADIUS;
}

const listEvents = match => listTypes(match.events);
// the orb may land on the very tick it leaves, so wait for the word of it, not for the orb
const awaitShot = (match, second) => until(match, () => listEvents(match).includes('shot'), IDLE_INPUT, second);

function quickShot(match, second) {
  return [...tick(match, SHOOT, second), ...awaitShot(match, second)];
}

// holds the shot to full, lets go and waits for the orb to leave
function bigShot(match, second) {
  const [a] = match.fighters;
  const events = [...tick(match, SHOOT, second)];
  events.push(...hold(match, SHOT_TAP_TICKS + BIG_CHARGE_TICKS, HOLD_SHOT, second));
  assert.strictEqual(a.state, 'shotCharge');
  return [...events, ...awaitShot(match, second)];
}

const flyOut = (match, second) => until(match, () => match.shots.length === 0, IDLE_INPUT, second);

// ---------- energy ----------

test('a fighter starts with no energy and charges it by standing still', () => {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7 });
  const [a] = match.fighters;
  assert.strictEqual(a.energy, 0);
  tick(match, CHARGE);
  assert.strictEqual(a.state, 'charge');
  hold(match, 2 * SECOND, press({ charge: true, z: 1, y: 1, dash: true }));
  assert.ok(Math.abs(a.energy - 2 * SECOND * CHARGE_GAIN) < 1e-9, `energy ${a.energy}`);
  assert.deepStrictEqual(a.pos, { x: 0, y: 0, z: -START_GAP / 2 });
  hold(match, 10 * SECOND, CHARGE);
  assert.strictEqual(a.energy, MAX_ENERGY);
  tick(match);
  assert.strictEqual(a.state, 'idle');
});

test('a hit knocks a charging fighter out of it', () => {
  const match = duel({ gap: 1.1, energy: 0 });
  const [a, b] = match.fighters;
  tick(match, PRESS, CHARGE);
  hold(match, MOVES.jab.startup, IDLE_INPUT, CHARGE);
  assert.strictEqual(b.state, 'stunned');
  const energy = b.energy;
  hold(match, 5, IDLE_INPUT, CHARGE);
  assert.strictEqual(b.energy, energy);
  assert.ok(a.energy > 0);
});

test('damage gives energy to whoever deals it and more to whoever takes it, blocked or not', () => {
  for (const second of [IDLE_INPUT, BLOCK]) {
    const match = duel({ gap: 1.1, energy: 0 });
    const [a, b] = match.fighters;
    hold(match, 2, IDLE_INPUT, second);
    tick(match, PRESS, second);
    hold(match, MOVES.jab.startup, IDLE_INPUT, second);
    const damage = MAX_HEALTH - b.health;
    assert.ok(damage > 0);
    assert.ok(Math.abs(a.energy - damage * ENERGY_PER_DAMAGE_DEALT) < 1e-9);
    assert.ok(Math.abs(b.energy - damage * ENERGY_PER_DAMAGE_TAKEN) < 1e-9);
  }
});

const chargeAnd = changes => press({ ...changes, charge: true });

test('a press of anything else drops the charge and does it at once', () => {
  for (const [input, state] of [[PRESS, 'attack'], [SHOOT, 'shotAim'], [HEAL, 'drink']]) {
    const match = duel({ energy: ENERGY_COSTS.smallShot });
    const [a] = match.fighters;
    a.health = 50;
    tick(match, CHARGE);
    tick(match, chargeAnd(input));
    assert.strictEqual(a.state, state);
  }
});

test('a dash tap drops the charge, and the dash goes on for as long as it is held', () => {
  const match = duel();
  const [a] = match.fighters;
  const dashing = chargeAnd({ z: 1, dash: true });
  tick(match, CHARGE);
  tick(match, { ...dashing, dashTap: true });
  assert.strictEqual(a.state, 'dash');
  hold(match, 5, dashing);
  assert.strictEqual(a.state, 'dash');
  tick(match, CHARGE);
  assert.strictEqual(a.state, 'charge');
});

test('a dash tap while charging gives chase to a body sent flying', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, CHARGE);
  Object.assign(b, { state: 'launched', isChaseable: true });
  b.pos.y = 3;
  tick(match, chargeAnd({ dash: true, dashTap: true }));
  assert.strictEqual(a.state, 'chase');
});

test('a press that cannot be done leaves the charge going', () => {
  const match = duel({ energy: 0 });
  const [a] = match.fighters;
  a.healUsed = true;
  tick(match, CHARGE);
  const { action } = a;
  for (const input of [SHOOT, HEAL]) tick(match, chargeAnd(input));
  assert.deepStrictEqual([a.state, a.action], ['charge', action]);
});

// ---------- shots ----------

test('a shot let go within 10 ticks is the small one, decided on release', () => {
  for (const held of [1, SHOT_TAP_TICKS]) {
    const match = duel();
    const [a] = match.fighters;
    tick(match, SHOOT);
    hold(match, held - 1, HOLD_SHOT);
    assert.deepStrictEqual([a.state, a.energy, match.shots.length], ['shotAim', MAX_ENERGY, 0]);
    tick(match);
    assert.deepStrictEqual([a.state, a.attack.name, a.energy], ['shoot', 'smallShot', MAX_ENERGY - ENERGY_COSTS.smallShot]);
    hold(match, SHOTS.smallShot.startup - 1);
    assert.strictEqual(match.shots.length, 0);
    assert.deepStrictEqual(listTypes(tick(match)), ['shot']);
    assert.strictEqual(match.shots.length, 1);
  }
});

test('the big shot needs a full charge, and letting go sooner gives the small one', () => {
  for (const [ticks, name] of [[BIG_CHARGE_TICKS - 1, 'smallShot'], [BIG_CHARGE_TICKS, 'bigShot'], [5 * SECOND, 'bigShot']]) {
    const match = duel();
    const [a] = match.fighters;
    tick(match, SHOOT);
    hold(match, SHOT_TAP_TICKS, HOLD_SHOT);
    assert.strictEqual(a.state, 'shotCharge');
    hold(match, ticks - 1, HOLD_SHOT);
    tick(match);
    assert.strictEqual(a.attack.name, name, `after ${ticks} ticks`);
    assert.strictEqual(a.energy, MAX_ENERGY - ENERGY_COSTS[name]);
  }
});

test('nothing is shot without the energy for it, and the big one is not charged without its own', () => {
  const match = duel({ energy: ENERGY_COSTS.smallShot - 1 });
  const [a] = match.fighters;
  hold(match, 2, SHOOT);
  hold(match, SECOND);
  assert.deepStrictEqual([a.state, a.energy, match.shots.length], ['idle', ENERGY_COSTS.smallShot - 1, 0]);

  a.energy = ENERGY_COSTS.bigShot - 1;
  tick(match, SHOOT);
  hold(match, SHOT_TAP_TICKS + BIG_CHARGE_TICKS, HOLD_SHOT);
  assert.strictEqual(a.state, 'shotAim');
  tick(match);
  assert.strictEqual(a.attack.name, 'smallShot');
});

test('a hit before the shot leaves stops it', () => {
  const match = duel({ gap: 1.1 });
  const [a] = match.fighters;
  tick(match, SHOOT, PRESS);
  hold(match, SECOND);
  assert.deepStrictEqual([match.shots.length, a.health], [0, MAX_HEALTH - MOVES.jab.damage]);
});

test('a small shot does under 4 damage and stuns', () => {
  const match = duel();
  const [a, b] = match.fighters;
  quickShot(match);
  const events = flyOut(match);
  assert.deepStrictEqual(listTypes(events), ['hit']);
  assert.strictEqual(MAX_HEALTH - b.health, SHOTS.smallShot.damage);
  assert.ok(SHOTS.smallShot.damage < 4);
  assert.deepStrictEqual([b.state, a.combo.hits], ['stunned', 1]);
  tick(match);
  assert.ok(b.pos.z > RANGE, 'pushed along the path of the shot');
});

test('a big shot is slower, dearer, does under 10 damage and launches', () => {
  const match = duel();
  const [, b] = match.fighters;
  bigShot(match);
  const events = flyOut(match);
  assert.deepStrictEqual(listTypes(events), ['hit', 'launched']);
  assert.strictEqual(MAX_HEALTH - b.health, SHOTS.bigShot.damage);
  assert.ok(SHOTS.bigShot.damage < 10 && SHOTS.bigShot.speed < SHOTS.smallShot.speed);
  assert.ok(ENERGY_COSTS.bigShot > ENERGY_COSTS.smallShot && SHOTS.bigShot.radius > SHOTS.smallShot.radius);
  assert.strictEqual(b.state, 'launched');
});

test('the orb leaves small and big from someone standing right against them', () => {
  for (const shoot of [quickShot, bigShot]) {
    const match = duel({ gap: MIN_GAP });
    const [, b] = match.fighters;
    const events = shoot(match);
    assert.ok(listTypes(events).includes('hit') && match.shots.length === 0);
    assert.ok(b.health < MAX_HEALTH);
  }
});

for (const [name, shoot] of [['small', quickShot], ['big', bigShot]]) {
  test(`a ${name} shot homes on a target that circles, rises or backs away`, () => {
    for (const moving of [press({ x: 1 }), press({ x: -1 }), press({ y: 1 }), press({ z: -1 })]) {
      const match = duel();
      const [, b] = match.fighters;
      shoot(match);
      flyOut(match, moving);
      assert.ok(b.health < MAX_HEALTH, `missed one asking for ${JSON.stringify([moving.x, moving.y, moving.z])}`);
    }
  });

  test(`dashing sideways beats a ${name} shot`, () => {
    for (const x of [1, -1]) {
      const match = duel();
      const [, b] = match.fighters;
      shoot(match);
      const events = flyOut(match, press({ x, dash: true }));
      assert.strictEqual(b.health, MAX_HEALTH);
      assert.deepStrictEqual(listTypes(events), ['fizzle']);
    }
  });
}

test('a shot turns no faster than it can, gives up once gone by, and does not live for ever', () => {
  const match = duel();
  const [, b] = match.fighters;
  quickShot(match);
  const [shot] = match.shots;
  const { speed, turn, life } = SHOTS.smallShot;
  let ticks = 0;
  while (match.shots.length) {
    const before = { ...shot.vel };
    // jumps about, so that the shot always has to turn as hard as it can
    b.pos = { x: ticks < 10 ? 20 : -20, y: 0, z: RANGE };
    tick(match);
    const cos = (before.x * shot.vel.x + before.y * shot.vel.y + before.z * shot.vel.z) / speed ** 2;
    assert.ok(Math.acos(Math.min(1, cos)) <= turn + 1e-6);
    assert.ok(Math.abs(Math.hypot(shot.vel.x, shot.vel.y, shot.vel.z) - speed) < 1e-9);
    assert.ok(++ticks <= life);
  }

  const gone = duel();
  quickShot(gone);
  gone.fighters[1].pos = { x: 0, y: 0, z: -10 };
  const course = { ...gone.shots[0].vel };
  hold(gone, 30);
  assert.deepStrictEqual([gone.shots[0].isHoming, gone.shots[0].vel], [false, course]);
});

test('a shot stops at the arena wall and at the ground', () => {
  for (const lost of [{ x: 0, y: 0, z: ARENA_RADIUS + 1 }, { x: 0, y: -1, z: 10 }]) {
    const match = duel();
    quickShot(match);
    Object.assign(match.shots[0], { isHoming: false, pos: lost });
    assert.deepStrictEqual(listTypes(tick(match)), ['fizzle']);
    assert.strictEqual(match.shots.length, 0);
  }
});

test('a shot goes through a fighter who cannot be hit by it', () => {
  for (const state of ['down', 'tumble']) {
    const match = duel();
    const [, b] = match.fighters;
    quickShot(match);
    Object.assign(b, { state, stateTicks: -SECOND });
    b.pos.y = state === 'down' ? 0 : 1;
    const events = flyOut(match);
    assert.strictEqual(b.health, MAX_HEALTH, state);
    assert.deepStrictEqual(listTypes(events), ['fizzle']);
  }
});

test('an ordinary block takes chip damage from a shot', () => {
  for (const [name, shoot] of [['smallShot', quickShot], ['bigShot', bigShot]]) {
    const match = duel();
    const [, b] = match.fighters;
    shoot(match, BLOCK);
    const events = flyOut(match, BLOCK);
    assert.deepStrictEqual(listTypes(events), ['blocked']);
    const taken = MAX_HEALTH - b.health;
    assert.ok(taken > 0 && taken < SHOTS[name].damage / 2, `took ${taken}`);
    assert.strictEqual(b.guard, MAX_GUARD - SHOTS[name].guardDamage);
  }
});

// lets the shot come near the target, then has them tap block
function parryShot(match) {
  const [, b] = match.fighters;
  until(match, () => measureDistance(match.shots[0].pos, { x: b.pos.x, y: b.pos.y + 1.2, z: b.pos.z }) < 3);
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK)];
  events.push(...until(match, () => events.length > 0 || match.events.length > 0, IDLE_INPUT, BLOCK));
  return events;
}

for (const [name, shoot] of [['small', quickShot], ['big', bigShot]]) {
  test(`a perfect block sends a ${name} shot back to its owner`, () => {
    const match = duel();
    const [a, b] = match.fighters;
    shoot(match);
    until(match, () => a.state === 'idle');
    assert.deepStrictEqual(listTypes(parryShot(match)), ['perfect']);
    assert.deepStrictEqual([b.health, b.guard, a.state], [MAX_HEALTH, MAX_GUARD, 'idle']);
    assert.strictEqual(match.shots[0].owner, 1);
    assert.ok(match.shots[0].vel.z < 0);
    flyOut(match);
    assert.ok(a.health < MAX_HEALTH);
    assert.strictEqual(b.health, MAX_HEALTH);
    assert.strictEqual(b.combo.hits, 1);
  });
}

test('the end of the match takes the shots out of the air', () => {
  const match = duel();
  quickShot(match);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual([match.shots, Boolean(match.result)], [[], true]);
});

// ---------- healing ----------

test('one drink a match gives back a quarter of full health after 60 ticks', () => {
  const match = duel();
  const [a] = match.fighters;
  a.health = 50;
  tick(match, HEAL);
  assert.strictEqual(a.state, 'drink');
  hold(match, HEAL_TICKS - 1, press({ z: 1, melee: true, block: true }));
  assert.deepStrictEqual([a.state, a.health, a.pos.z], ['drink', 50, 0]);
  tick(match);
  assert.deepStrictEqual([a.state, a.health], ['idle', 50 + HEAL_HEALTH]);
  assert.strictEqual(HEAL_HEALTH, Math.round(MAX_HEALTH / 4));
  tick(match, HEAL);
  assert.strictEqual(a.state, 'idle');
});

test('a drink never takes health past full', () => {
  const match = duel();
  const [a] = match.fighters;
  a.health = MAX_HEALTH - 1;
  tick(match, HEAL);
  hold(match, HEAL_TICKS);
  assert.strictEqual(a.health, MAX_HEALTH);
});

test('at full health the drink is not begun, and is kept for later', () => {
  const match = duel();
  const [a] = match.fighters;
  tick(match, HEAL);
  assert.deepStrictEqual([a.state, a.healUsed], ['idle', false]);
  a.health = 50;
  tick(match, HEAL);
  assert.strictEqual(a.state, 'drink');
});

test('a hit interrupts the drink and wastes it', () => {
  const match = duel({ gap: 1.1 });
  const [a, b] = match.fighters;
  b.health = 50;
  tick(match, PRESS, HEAL);
  hold(match, MOVES.jab.startup, IDLE_INPUT, IDLE_INPUT);
  assert.strictEqual(b.state, 'stunned');
  hold(match, 2 * HEAL_TICKS);
  assert.strictEqual(b.health, 50 - MOVES.jab.damage);
  until(match, () => a.state === 'idle' && b.state === 'idle');
  tick(match, IDLE_INPUT, HEAL);
  assert.strictEqual(b.state, 'idle');
});

// ---------- rocks ----------

test('a match keeps its own copy of the rocks', () => {
  const rocks = [rockAt(10, 0)];
  const match = duel({ rocks });
  assert.deepStrictEqual(match.arena.rocks, rocks);
  match.arena.rocks[0].health = 0;
  match.arena.rocks[0].pos.x = 0;
  assert.deepStrictEqual(rocks, [rockAt(10, 0)]);
  assert.strictEqual(match.arena.radius, ARENA_RADIUS);
});

test('rocks are scattered inside the arena, apart, never on a start point and the same for a seed', () => {
  const starts = [-START_GAP / 2, START_GAP / 2].map(z => ({ x: 0, y: 0, z }));
  for (let seed = 1; seed <= 300; seed++) {
    const rocks = scatterRocks(seed);
    assert.strictEqual(rocks.length, ROCK_COUNT, `seed ${seed}`);
    for (const [i, { pos, radius, health }] of rocks.entries()) {
      assert.ok(Math.hypot(pos.x, pos.z) + radius + MIN_GAP < ARENA_RADIUS && pos.y === 0 && health > 0);
      for (const start of starts) assert.ok(measureDistance(pos, start) >= radius + START_CLEARANCE);
      for (const other of rocks.slice(i + 1)) assert.ok(measureDistance(pos, other.pos) >= radius + other.radius + MIN_GAP);
    }
  }
  assert.deepStrictEqual(scatterRocks(9), scatterRocks(9));
  assert.notDeepStrictEqual(scatterRocks(9), scatterRocks(10));
  assert.deepStrictEqual(scatterRocks(1, 3), []);
});

// flies or runs for a while and checks every tick that the first fighter is clear of the rock and moves evenly
function travel(match, input, ticks) {
  const [a] = match.fighters;
  const [rock] = match.arena.rocks;
  let longest = 0;
  for (let i = 0; i < ticks; i++) {
    const before = { ...a.pos };
    tick(match, input);
    assert.ok(measureClearance(a, rock) >= -SLACK, `in the rock on tick ${i}: ${measureClearance(a, rock)}`);
    longest = Math.max(longest, measureDistance(before, a.pos));
  }
  return longest;
}

// a rock in the way, dead centre or a little to one side
for (const off of [0, 0.3, -0.3, 1.5, -1.5]) {
  for (const height of [0, 6]) {
    test(`a rock ${off} m off the line, ${height} m up, is slid round and never stuck on`, () => {
      const match = duel({ gap: 20, height, rocks: [rockAt(off, 10, height ? height + 1 : 2.5)] });
      const [a, b] = match.fighters;
      const longest = travel(match, press({ z: 1 }), 5 * SECOND);
      assert.ok(measureDistance(a.pos, b.pos) - MIN_GAP < 0.3, `stuck at ${JSON.stringify(a.pos)}`);
      assert.ok(longest < FLY_SPEED * 2, `jumped ${longest} m in a tick`);
    });
  }
}

test('backing and circling into a rock slide along it', () => {
  const backing = duel({ gap: 20, rocks: [rockAt(0, -6, 2.5)] });
  travel(backing, press({ z: -1 }), 5 * SECOND);
  assert.ok(backing.fighters[0].pos.z < -12, `stuck at z ${backing.fighters[0].pos.z}`);

  const circling = duel({ gap: 8, rocks: [rockAt(-8, 8, 2.5)] });
  const [a, b] = circling.fighters;
  let turned = 0, angle = Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  for (let i = 0; i < 8 * SECOND; i++) {
    travel(circling, press({ x: 1 }), 1);
    const next = Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
    turned += Math.atan2(Math.sin(next - angle), Math.cos(next - angle));
    angle = next;
  }
  assert.ok(Math.abs(turned) > 2 * Math.PI, `went round only ${turned} radians`);
});

test('flying down onto a rock stands on top of it without trembling', () => {
  const match = duel({ rocks: [rockAt(0.4, 0, 3)] });
  const [a] = match.fighters;
  a.pos = { x: 0, y: 8, z: 0 };
  travel(match, press({ y: -1 }), 2 * SECOND);
  const stood = { ...a.pos };
  assert.ok(stood.y > 2.5, `height ${stood.y}`);
  travel(match, press({ y: -1 }), SECOND);
  assert.ok(measureDistance(a.pos, stood) < SLACK, `moved ${measureDistance(a.pos, stood)}`);
});

test('running into someone who stands against a rock still does not push them', () => {
  const match = duel({ gap: 12, rocks: [rockAt(0, 14.5, 2)] });
  const [a, b] = match.fighters;
  const stood = { ...b.pos };
  for (let i = 0; i < 3 * SECOND; i++) tick(match, press({ z: 1 }));
  assert.ok(measureDistance(a.pos, b.pos) - MIN_GAP < SLACK);
  assert.deepStrictEqual(b.pos, stood);
});

// melee held to a full smash against a target 1.1 m ahead
function smash(match) {
  const [a] = match.fighters;
  tick(match, PRESS);
  until(match, () => a.state === 'smash', press({ meleeHeld: true }));
  return until(match, () => a.attack.hasHit);
}

test('a launched fighter breaks the rock in the way and flies on', () => {
  const match = duel({ gap: 1.1, rocks: [rockAt(0, 7)] });
  const [, b] = match.fighters;
  smash(match);
  const events = until(match, () => b.state !== 'launched');
  assert.deepStrictEqual(events.filter(event => event.type === 'rockBroken'), [{ type: 'rockBroken', rock: 0, pos: { x: 0, y: 0, z: 7 } }]);
  assert.ok(match.arena.rocks[0].health <= 0);
  assert.ok(b.pos.z > 10, `stopped at z ${b.pos.z}`);
});

test('a rock too tough to break stops the launched body, which is hit once', () => {
  const match = duel({ gap: 1.1, rocks: [rockAt(0, 7, 2, 3 * ROCK_HEALTH)] });
  const [, b] = match.fighters;
  smash(match);
  until(match, () => b.state === 'idle' || b.state === 'hover');
  assert.strictEqual(match.arena.rocks[0].health, 2 * ROCK_HEALTH);
  assert.ok(b.pos.z < 7 && measureClearance(b, match.arena.rocks[0]) >= -SLACK);
});

test('a small shot dies on a rock and a big one breaks it', () => {
  for (const [shoot, standing] of [[quickShot, true], [bigShot, false]]) {
    const match = duel({ rocks: [rockAt(0, 8, 2.5)] });
    const [, b] = match.fighters;
    const events = [...shoot(match), ...flyOut(match)];
    assert.strictEqual(listTypes(events).includes('rockBroken'), !standing);
    assert.strictEqual(listTypes(events).at(-1), 'fizzle');
    assert.deepStrictEqual([match.arena.rocks[0].health > 0, b.health], [standing, MAX_HEALTH]);
  }
});

test('a broken rock is no longer in the way', () => {
  const match = duel({ rocks: [rockAt(0, 8, 2.5, 0)] });
  quickShot(match);
  assert.deepStrictEqual(listTypes(flyOut(match)), ['hit']);
});

test('the last blow can break a rock while the loser falls, and a body on a rock comes to lie there', () => {
  const match = duel({ gap: 1.1, rocks: [rockAt(0, 7)] });
  const [, b] = match.fighters;
  b.health = 1;
  tick(match, PRESS);
  hold(match, MOVES.jab.startup);
  const events = hold(match, 5 * SECOND);
  assert.ok(listTypes(events).includes('rockBroken'));
  assert.strictEqual(b.state, 'ko');

  const timedOut = duel({ rocks: [rockAt(0, RANGE, 3)] });
  const [, fallen] = timedOut.fighters;
  Object.assign(fallen, { state: 'tumble', pos: { x: 0, y: 6, z: RANGE } });
  timedOut.timeLeft = 1;
  tick(timedOut);
  hold(timedOut, 5 * SECOND);
  assert.strictEqual(fallen.state, 'down');
  assert.ok(fallen.pos.y > 2, `height ${fallen.pos.y}`);
});

// ---------- determinism ----------

function pickInput(random) {
  const axis = () => Math.floor(random() * 3) - 1;
  const chance = share => random() < share;
  return press({
    x: axis(), z: chance(0.7) ? 1 : axis(), y: chance(0.7) ? 0 : axis(), dash: chance(0.3), dashTap: chance(0.2),
    melee: chance(0.2), meleeHeld: chance(0.4), shot: chance(0.2), shotHeld: chance(0.6), charge: chance(0.15),
    heal: chance(0.02), block: chance(0.15), blockTap: chance(0.1),
  });
}

function playAtRandom(seed, check = () => {}) {
  const random = createRandom(seed);
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { radius: 25, rocks: scatterRocks(seed, 25) } });
  let inputs;
  for (let i = 0; i < 90 * SECOND && !match.result; i++) {
    if (i % 8 === 0) inputs = [pickInput(random), pickInput(random)];
    step(match, inputs);
    check(match);
  }
  return match;
}

test('the same seed and inputs give an identical fight, clear of each other and of the rocks', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const first = playAtRandom(seed, match => {
      match.events.forEach(event => seen.add(event.type));
      const [a, b] = match.fighters;
      const rise = Math.max(0, Math.abs(b.pos.y - a.pos.y) - (BODY_HEIGHT - MIN_GAP));
      assert.ok(Math.hypot(b.pos.x - a.pos.x, rise, b.pos.z - a.pos.z) >= MIN_GAP - 0.05, `overlap, seed ${seed}`);
      for (const fighter of match.fighters) {
        assert.ok(Object.values(fighter.pos).every(Number.isFinite) && fighter.energy >= 0 && fighter.energy <= MAX_ENERGY);
        if (fighter.state === 'held') continue;    // rocks do not stop one held; they are put out on release
        for (const rock of match.arena.rocks.filter(found => found.health > 0)) {
          assert.ok(measureClearance(fighter, rock) >= -0.05, `in a rock, seed ${seed}, tick ${match.tick}`);
        }
      }
    });
    assert.deepStrictEqual(playAtRandom(seed), first);
  }
  const wanted = ['shot', 'fizzle', 'hit', 'blocked', 'launched', 'rockBroken'];
  assert.ok(wanted.every(type => seen.has(type)), `only saw ${[...seen]}`);
});

test('a blow from a shot leaves its owner free to move', () => {
  const match = duel();
  const [a] = match.fighters;
  quickShot(match);
  hold(match, lengthOf(SHOTS.smallShot) - SHOTS.smallShot.startup + 1);
  const z = a.pos.z;
  hold(match, 20, press({ z: -1 }));
  assert.ok(a.pos.z < z - 1);
});
