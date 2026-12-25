import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as contextTimes from '../../src/tenkaichi/abilities/context.rules.js';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import * as overflowTimes from '../../src/tenkaichi/abilities/overflow.rules.js';
import { advanceFlight, createFlight, restartFlight } from '../../src/tenkaichi/scenes/flight.js';
import { createCast } from '../../src/tenkaichi/sim/casting.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, ARENA_RADIUS, BODY_HEIGHT, BODY_RADIUS, CHIP_SHARE, COMBO_DAMAGE, ENERGY_COSTS, MAX_ENERGY, MAX_HEALTH,
} from '../../src/tenkaichi/sim/tuning.js';
import { listCopies } from '../drawnCopies.js';

const SECOND = 60;
const SLACK = 1e-9;
const SUPER_DAMAGE = ABILITY_DAMAGE.super;
const { SHUT_AT, END_AT, MISSED_TICKS, HALF_SIDE } = contextTimes;
const { HEAPS, FIRST_AT, EVERY } = overflowTimes;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SUPER = press({ super: true });
const BLOCK = press({ block: true });
const DODGE = press({ x: 1, dash: true });
const AREA_SUPERS = Object.freeze(['context', 'overflow']);

const abilitiesOf = key => ({ signature: 'none', super: key });

// the two facing each other, `gap` metres apart along z, both full of energy
function duel(key, { gap = 12, height = 0, rocks = [] } = {}) {
  const match = createMatch({
    keys: ['djox', 'rajs'], seed: 7, arena: { rocks }, abilities: [abilitiesOf(key), abilitiesOf(key)],
  });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = b.energy = MAX_ENERGY;
  return match;
}

function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function until(match, isDone, first, second, limit = 8 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...tick(match, first, second));
  }
  return events;
}

function wait(match, ticks, first, second) {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...tick(match, first, second));
  return events;
}

const lost = fighter => MAX_HEALTH - fighter.health;
const count = (events, type) => events.filter(event => event.type === type).length;

const perform = (match, second = IDLE_INPUT) => [...tick(match, SUPER, second), ...wait(match, 5 * SECOND, IDLE_INPUT, second)];

function land(match, from, move) {
  const attacker = match.fighters[from], defender = match.fighters[1 - from];
  const blow = { damage: 2, stun: 20, push: 0, blockstun: 10, guardDamage: 5, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// casts the window and waits until it has shut on the other one
function catchThem(match, second = IDLE_INPUT) {
  tick(match, SUPER, second);
  until(match, () => match.fighters[0].ability.isCaught, IDLE_INPUT, second);
}

// whether the whole body is inside the walls of the window
function isWithin({ pos }, cube) {
  const side = HALF_SIDE - BODY_RADIUS + SLACK;
  return Math.abs(pos.x - cube.pos.x) <= side && Math.abs(pos.z - cube.pos.z) <= side
    && pos.y >= cube.pos.y - HALF_SIDE - SLACK && pos.y + BODY_HEIGHT <= cube.pos.y + HALF_SIDE + SLACK;
}

// ---------- what both share ----------

for (const key of AREA_SUPERS) {
  test(`${key} costs all the energy and does ${SUPER_DAMAGE} to one who stands there, on the ground or high up`, () => {
    for (const height of [0, 20]) {
      const match = duel(key, { height });
      const [a, b] = match.fighters;
      tick(match, SUPER);
      assert.deepStrictEqual([a.state, a.energy], ['super', MAX_ENERGY - ENERGY_COSTS.super]);
      wait(match, 5 * SECOND);
      assert.ok(Math.abs(lost(b) - SUPER_DAMAGE) < SLACK, `${lost(b)} at ${height} m`);
      assert.deepStrictEqual(match.things, []);
    }
  });

  test(`a guard takes ${key}: only the chip gets through`, () => {
    const match = duel(key);
    const [, b] = match.fighters;
    const events = perform(match, BLOCK);
    assert.strictEqual(count(events, 'blocked'), 6);
    assert.ok(Math.abs(lost(b) - SUPER_DAMAGE * CHIP_SHARE) < SLACK, `${lost(b)}`);
  });

  test(`${key} that meets one in the middle of a combo does no more than the combo has left`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    a.combo = { hits: 3, damage: COMBO_DAMAGE - 4 };
    b.juggle = { ...a.combo, drain: 0, by: [0] };
    enter(b, 'stunned');
    b.stun = 10 * SECOND;
    // the combo goes on only while they stay helpless
    for (let i = 0; i < 5 * SECOND; i++) {
      tick(match, i === 0 ? SUPER : IDLE_INPUT);
      if (b.state === 'idle') enter(b, 'stunned');
      b.stun = Math.max(b.stun, 2);
    }
    assert.ok(Math.abs(lost(b) - 4) < SLACK, `${lost(b)}`);
  });

  test(`a perfect block of ${key} does not stun the caster`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    tick(match, SUPER);
    let isParried = false;
    for (let i = 0; i < 4 * SECOND && !isParried; i++) {
      // tapped well apart, so that the tap counts
      const events = tick(match, IDLE_INPUT, press({ block: true, blockTap: match.tick % 26 === 0 }));
      isParried = count(events, 'perfect') > 0;
    }
    assert.ok(isParried, 'never parried');
    assert.notStrictEqual(a.state, 'stunned');
    assert.strictEqual(b.health > MAX_HEALTH - SUPER_DAMAGE, true);
  });

  test(`the result takes what ${key} has left behind with it`, () => {
    const match = duel(key);
    tick(match, SUPER);
    until(match, () => match.things.length > 0);
    match.timeLeft = 1;
    tick(match);
    assert.deepStrictEqual(match.things, []);
  });
}

// ---------- the context window ----------

test('the window shuts after 44 ticks on one who is inside, who then takes five showers and a throw', () => {
  const match = duel('context');
  const [, b] = match.fighters;
  tick(match, SUPER);
  const before = until(match, () => match.fighters[0].stateTicks === SHUT_AT - 1);
  assert.strictEqual(count(before, 'windowShut'), 0);
  assert.strictEqual(count(tick(match), 'windowShut'), 1);
  const events = until(match, () => b.state === 'launched');
  assert.deepStrictEqual([count(events, 'tokensRained'), count(events, 'hit'), count(events, 'launched')], [6, 6, 1]);
  assert.deepStrictEqual(match.things, []);
});

test('walking, dashing or flying away before it shuts gets out of the window', () => {
  for (const escape of [press({ x: 1 }), DODGE, press({ y: 1 }), press({ z: -1 })]) {
    const match = duel('context');
    const [a, b] = match.fighters;
    tick(match, SUPER);
    const events = wait(match, MISSED_TICKS, IDLE_INPUT, escape);
    assert.deepStrictEqual([count(events, 'windowMissed'), count(events, 'tokensRained')], [1, 0], JSON.stringify(escape));
    assert.deepStrictEqual([b.health, match.things.length, a.state], [MAX_HEALTH, 0, 'idle']);
  }
});

test('once shut it holds them inside however they try to get out, and then lets them go', () => {
  for (const escape of [DODGE, press({ x: -1, dash: true }), press({ y: 1, dash: true }), press({ z: -1, dash: true })]) {
    const match = duel('context', { height: 10 });
    const [, b] = match.fighters;
    catchThem(match);
    const [cube] = match.things;
    while (match.things.length > 0) {
      tick(match, IDLE_INPUT, escape);
      if (match.things.length > 0) assert.ok(isWithin(b, cube), `${JSON.stringify(b.pos)} with ${JSON.stringify(escape)}`);
    }
    until(match, () => b.state === 'idle' || b.state === 'hover');
    wait(match, SECOND, IDLE_INPUT, escape);
    assert.ok(!isWithin(b, cube), JSON.stringify(escape));
  }
});

test('one locked in by a rock is never put into it', () => {
  const rock = { pos: { x: 3, y: 0, z: 12 }, radius: 2, health: 100 };
  const match = duel('context', { rocks: [rock] });
  const [, b] = match.fighters;
  catchThem(match);
  for (let i = 0; i < END_AT - SHUT_AT - 1; i++) {
    tick(match, IDLE_INPUT, press({ x: -1, dash: true }));
    const gap = Math.hypot(b.pos.x - rock.pos.x, b.pos.z - rock.pos.z);
    assert.ok(gap >= rock.radius + BODY_RADIUS - 0.05, `${gap} at tick ${i}`);
  }
});

test('one who is down as it shuts is not caught', () => {
  const match = duel('context');
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => match.fighters[0].stateTicks === SHUT_AT - 1);
  enter(b, 'down');
  const events = wait(match, SECOND);
  assert.deepStrictEqual([count(events, 'windowMissed'), b.health], [1, MAX_HEALTH]);
});

test('a punch does not stop the caster, but what throws them opens the window', () => {
  const match = duel('context');
  const [a, b] = match.fighters;
  catchThem(match);
  land(match, 1, {});
  tick(match);
  assert.deepStrictEqual([a.state, match.things.length], ['super', 1]);
  land(match, 1, { launch: 0.4 });
  tick(match);
  assert.deepStrictEqual(match.things, []);
  const health = b.health;
  wait(match, 2 * SECOND, IDLE_INPUT, DODGE);
  assert.strictEqual(b.health, health);
  assert.ok(b.pos.x !== 0, 'free to move');
});

// ---------- the stack overflow ----------

test('six heaps of books come down, 18 ticks apart, each over where the other one is then', () => {
  const match = duel('overflow');
  const [a, b] = match.fighters;
  const drops = [];
  tick(match, SUPER);
  while (a.state === 'super') {
    for (const event of tick(match, IDLE_INPUT, press({ x: 1 }))) {
      // it was read before the bodies moved on that tick
      if (event.type === 'dropped') drops.push({ at: a.stateTicks, x: event.pos.x, off: Math.abs(event.pos.x - b.pos.x) });
    }
  }
  assert.deepStrictEqual(drops.map(drop => drop.at), Array.from({ length: HEAPS }, (_, i) => FIRST_AT + i * EVERY));
  assert.ok(drops.every(drop => drop.off < 0.2), JSON.stringify(drops));
  assert.strictEqual(new Set(drops.map(drop => drop.x)).size, HEAPS);
});

test('one who keeps moving is missed by every heap', () => {
  for (const escape of [press({ x: 1 }), DODGE]) {
    const match = duel('overflow');
    const [, b] = match.fighters;
    tick(match, SUPER, escape);
    const events = wait(match, 5 * SECOND, IDLE_INPUT, escape);
    assert.deepStrictEqual([b.health, count(events, 'thumped'), match.things.length], [MAX_HEALTH, HEAPS, 0]);
  }
});

test('a hit stops the caster calling down more books, not those already falling', () => {
  const match = duel('overflow');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => match.things.length > 0);
  land(match, 1, {});
  assert.strictEqual(a.state, 'stunned');
  const events = wait(match, 5 * SECOND);
  assert.deepStrictEqual([count(events, 'dropped'), count(events, 'hit')], [0, 1]);
  assert.ok(Math.abs(lost(b) - SUPER_DAMAGE / HEAPS) < SLACK, `${lost(b)}`);
});

// ---------- a new match ----------

const HEADS = Object.freeze([new THREE.Vector3(100, 2, 0), new THREE.Vector3(200, 2, 0)]);

function listShown(object) {
  const shown = [];
  object.traverse(node => { if (node.isMesh && node.visible) shown.push(...listCopies(node)); });
  return shown;
}

function show(view, match) {
  const casters = match.fighters.filter(fighter => fighter.ability);
  view.show({ match, casters, heads: HEADS, glows: { add() {} }, camera: new THREE.PerspectiveCamera(), time: match.tick });
  return listShown(view.object);
}

test('a rematch starts with no window, no books and nothing drawn, and leaving takes the view down', () => {
  for (const key of AREA_SUPERS) {
    const abilities = [abilitiesOf(key), abilitiesOf(key)];
    const flight = createFlight(['djox', 'rajs'], () => 1, { abilities });
    flight.match.fighters[0].energy = MAX_ENERGY;
    const view = findLook(key).create({});
    const scene = new THREE.Group();
    scene.add(view.object);
    advanceFlight(flight, SUPER, IDLE_INPUT);
    for (let i = 0; i < SHUT_AT + 4; i++) advanceFlight(flight, IDLE_INPUT, IDLE_INPUT);
    assert.ok(show(view, flight.match).length > 0, `${key} is drawn`);
    restartFlight(flight);
    assert.deepStrictEqual(flight.match.things, []);
    assert.deepStrictEqual(show(view, flight.match), [], key);
    view.dispose();
    assert.strictEqual(scene.children.length, 0, key);
  }
});

test('the window closes in from outside, then thickens and rains once it has somebody', () => {
  const match = duel('context');
  const view = findLook('context').create({});
  const widest = () => Math.max(...show(view, match).map(mesh => mesh.scale.x));
  tick(match, SUPER);
  tick(match);
  const open = widest();
  until(match, () => match.fighters[0].stateTicks === SHUT_AT - 1);
  assert.ok(open > HALF_SIDE * 2 && widest() < HALF_SIDE * 1.1, `${open} then ${widest()}`);
  const closing = show(view, match).length;
  tick(match);
  assert.ok(show(view, match).length > closing, 'the rain is drawn');
  view.dispose();
});

// ---------- the computer ----------

function fight(key, seed) {
  const match = createMatch({
    keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) }, abilities: [abilitiesOf(key), abilitiesOf(key)],
  });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  let isUsed = false;
  while (!match.result) {
    step(match, match.fighters.map((fighter, i) => cpus[i](match, i)));
    isUsed ||= match.fighters.some(fighter => fighter.ability?.key === key);
  }
  return { match, isUsed };
}

test('two computers use each of them in a match, and the same seeds give the same fight', () => {
  for (const key of AREA_SUPERS) {
    let seed = 1;
    while (!fight(key, seed).isUsed) assert.ok(++seed <= 12, `${key} was never used`);
    assert.deepStrictEqual(fight(key, seed).match, fight(key, seed).match, key);
  }
});

// metres apart for the test below: from further off the computer walks out of the window on its way in
const ANSWER_GAPS = Object.freeze({ context: 5, overflow: 12 });

// a super cast by the first fighter, and whether it hurt the computer, as the second
function isHit(key, seed) {
  const match = duel(key, { gap: ANSWER_GAPS[key] });
  const [, b] = match.fighters;
  b.energy = 0;
  const cpu = createCpu(seed);
  step(match, [SUPER, cpu(match, 1)]);
  for (let i = 0; i < 5 * SECOND; i++) {
    step(match, [IDLE_INPUT, cpu(match, 1)]);
    if (match.events.some(event => event.type === 'hit' && event.fighter === 1)) return true;
  }
  return false;
}

for (const key of AREA_SUPERS) {
  test(`the computer blocks ${key} or gets out from under it some of the time, and is not sure to`, () => {
    const hits = Array.from({ length: 80 }, (_, seed) => isHit(key, seed + 1)).filter(Boolean).length;
    assert.ok(hits >= 10 && hits <= 70, `hit ${hits} of 80`);
  });
}

test('the window never holds them outside the arena', () => {
  const match = duel('context');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  b.pos = { x: 0, y: 0, z: ARENA_RADIUS - 5 };
  createCast(match, a, a.ability).lockIn({ low: { x: 30, y: 0, z: 50 }, high: { x: 35, y: 3, z: ARENA_RADIUS } });
  const out = Math.hypot(b.pos.x, b.pos.z);
  assert.ok(out <= ARENA_RADIUS + 1e-9, `${out}`);
});
