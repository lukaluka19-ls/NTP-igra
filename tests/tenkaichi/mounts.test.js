import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as centaurTimes from '../../src/tenkaichi/abilities/centaur.rules.js';
import * as elephantTimes from '../../src/tenkaichi/abilities/elephant.rules.js';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, ARENA_RADIUS, COMBO_DAMAGE, ENERGY_COSTS, MAX_ENERGY, MAX_HEALTH,
} from '../../src/tenkaichi/sim/tuning.js';
import { createChaseCamera } from '../../src/tenkaichi/view/camera/chaseCamera.js';
import { findMount, findTurn } from '../../src/tenkaichi/view/fighter/clips.js';

const SECOND = 60;
const SLACK = 1e-9;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SUPER = press({ super: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const DODGE = press({ x: 1, dash: true });

const TIMES = Object.freeze({ centaur: centaurTimes, elephant: elephantTimes });
const MOUNTS = Object.freeze(Object.keys(TIMES));
const abilitiesOf = key => ({ signature: 'none', super: key });

// the two facing each other, `gap` metres apart along z, both full of energy
function duel(key, { gap = 9, height = 0, abilities = abilitiesOf(key) } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, arena: { rocks: [] }, abilities: [abilities, abilities] });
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

// calls advance, which returns the events of a tick, until isDone
function repeat(isDone, advance, limit = 8 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...advance());
  }
  return events;
}

const until = (match, isDone, first, second) => repeat(isDone, () => tick(match, first, second));
const lost = fighter => MAX_HEALTH - fighter.health;
const count = (events, type) => events.filter(event => event.type === type).length;

// casts the super and plays it out; second: what the other one does meanwhile
function perform(match, second) {
  const [a] = match.fighters;
  const events = [...tick(match, SUPER, second)];
  events.push(...until(match, () => a.state !== 'super', IDLE_INPUT, second));
  return events;
}

function land(match, from, move) {
  const attacker = match.fighters[from], defender = match.fighters[1 - from];
  const blow = { damage: 1, stun: 20, push: 0, blockstun: 10, guardDamage: 5, isAbility: true, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// ---------- what they share ----------

for (const key of MOUNTS) {
  test(`${key} does 20 once, to one on the ground or high in the air`, () => {
    for (const height of [0, 20]) {
      const match = duel(key, { height });
      const [a, b] = match.fighters;
      a.energy = ENERGY_COSTS.super;
      const events = perform(match);
      assert.strictEqual(count(events, 'hit'), 1, `at ${height} m`);
      assert.strictEqual(lost(b), ABILITY_DAMAGE.super);
      assert.strictEqual(a.energy, 0);
      assert.strictEqual(a.ability, null);
    }
  });

  test(`a dash aside or a flight up escapes the ${key}`, () => {
    for (const input of [DODGE, press({ x: 1, y: 1, dash: true })]) {
      const match = duel(key, { gap: 12 });
      const [a, b] = match.fighters;
      tick(match, SUPER);
      until(match, () => a.ability.phase === 'run');
      until(match, () => a.state !== 'super', IDLE_INPUT, input);
      assert.strictEqual(lost(b), 0, `${input.y}`);
    }
  });

  test(`a jab does not stop the ${key}, a blow that launches does`, () => {
    const match = duel(key);
    const [a] = match.fighters;
    tick(match, SUPER);
    until(match, () => a.ability.phase === 'run');
    land(match, 1, { isAbility: false });
    assert.strictEqual(a.state, 'super');
    land(match, 1, { launch: 0.3, isAbility: false });
    assert.deepStrictEqual([a.state, a.ability], ['launched', null]);
  });

  test(`the ${key} can be hit and dazed again once it has pulled up`, () => {
    const match = duel(key);
    const [a] = match.fighters;
    tick(match, SUPER);
    until(match, () => a.ability.phase === 'halt');
    land(match, 1, {});
    assert.strictEqual(a.state, 'stunned');
  });

  test(`a perfect block of the ${key} stuns its rider`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    tick(match, SUPER, BLOCK);
    let isStunned = false;
    for (let lead = 0; lead < 4 * SECOND && !isStunned; lead++) {
      const probe = structuredClone(match);
      const events = [];
      for (let i = 0; i < 8; i++) events.push(...tick(probe, IDLE_INPUT, i === 0 ? TAP_BLOCK : BLOCK));
      if (count(events, 'perfect') > 0) {
        assert.deepStrictEqual([probe.fighters[0].state, probe.fighters[1].health], ['stunned', MAX_HEALTH]);
        isStunned = true;
      }
      tick(match, IDLE_INPUT, BLOCK);
    }
    assert.ok(isStunned && a.state !== 'idle' && b.state !== 'idle');
  });

  test(`the ${key} stays in the arena, and a knockout by it wins`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    a.pos.z = ARENA_RADIUS - 9;
    b.pos.z = ARENA_RADIUS;
    b.health = 5;
    tick(match, SUPER);
    repeat(() => match.result !== null, () => tick(match));
    for (let i = 0; i < 3 * SECOND; i++) {
      tick(match);
      for (const { pos } of match.fighters) assert.ok(Math.hypot(pos.x, pos.z) <= ARENA_RADIUS + SLACK);
    }
    assert.deepStrictEqual([match.result, b.state], [{ winner: 0, by: 'ko' }, 'ko']);
  });

  test(`two ${key}s that meet trade, and both are left to fight on`, () => {
    const match = duel(key, { gap: 10 });
    const [a, b] = match.fighters;
    tick(match, SUPER, SUPER);
    until(match, () => a.state !== 'super' && b.state !== 'super');
    assert.deepStrictEqual([lost(a), lost(b)], [ABILITY_DAMAGE.super, ABILITY_DAMAGE.super]);
    until(match, () => a.state === 'idle' && b.state === 'idle');
  });
}

// ---------- the centaur ----------

test('the centaur sends them flying, and a guard stops it in front of them for a little', () => {
  const match = duel('centaur');
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => lost(b) > 0);
  assert.strictEqual(b.state, 'launched');

  const guarded = duel('centaur');
  const [rider, blocker] = guarded.fighters;
  tick(guarded, SUPER, BLOCK);
  until(guarded, () => rider.ability?.phase === 'halt', IDLE_INPUT, BLOCK);
  until(guarded, () => rider.state !== 'super', IDLE_INPUT, BLOCK);
  const taken = lost(blocker);
  assert.ok(taken > 0 && taken < ABILITY_DAMAGE.super / 2, `${taken}`);
  assert.ok(rider.pos.z < blocker.pos.z, 'it did not run through them');
});

// ---------- the elephant ----------

test('the elephant runs through them and leaves them seeing stars for 3 s behind it', () => {
  const match = duel('elephant');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => lost(b) > 0);
  assert.strictEqual(b.state, 'dazed');
  const dazedAt = match.tick;
  until(match, () => a.state !== 'super');
  assert.ok(a.pos.z > b.pos.z + 3, `rider at ${a.pos.z}, them at ${b.pos.z}`);
  until(match, () => b.state !== 'dazed');
  assert.strictEqual(match.tick - dazedAt, elephantTimes.DAZE);
});

test('the elephant goes through a guard as well, for a little', () => {
  const match = duel('elephant');
  const [a, b] = match.fighters;
  perform(match, BLOCK);
  assert.ok(lost(b) > 0 && lost(b) < ABILITY_DAMAGE.super / 2, `${lost(b)}`);
  assert.ok(a.pos.z > b.pos.z + 3, `${a.pos.z} ${b.pos.z}`);
});

test('the third blow on one it has dazed throws them, and an elephant on a dazed one does at once', () => {
  const match = duel('elephant');
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => b.state === 'dazed');
  for (let i = 1; i < elephantTimes.DAZE_HITS; i++) {
    land(match, 0, { isAbility: false });
    assert.strictEqual(b.state, 'dazed');
  }
  land(match, 0, { isAbility: false });
  assert.strictEqual(b.state, 'launched');

  const dazed = duel('elephant');
  const [, victim] = dazed.fighters;
  enter(victim, 'dazed');
  victim.stun = 4 * SECOND;
  tick(dazed, SUPER);
  until(dazed, () => lost(victim) > 0);
  assert.strictEqual(victim.state, 'launched');
});

// ---------- combos ----------

// random presses of blows, signatures and supers with the energy for all of it, against one who now
// and then holds a guard up until it breaks. Returns the worst combo
function findWorstCombo(abilities, seeds) {
  let worst = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const random = createRandom(seed);
    const match = duel(abilities.super, { gap: 3, height: seed % 2 ? 0 : 20, abilities });
    const [a, b] = match.fighters;
    let isHeld = false, isGuarding = false;
    for (let i = 0; i < 8 * SECOND; i++) {
      const wasHeld = isHeld;
      if (random() < 0.15) isHeld = !isHeld;
      if (random() < 0.01) isGuarding = !isGuarding;
      a.energy = MAX_ENERGY;
      tick(match, press({
        z: 1, melee: isHeld && !wasHeld, meleeHeld: isHeld, dashTap: random() < 0.15,
        signature: random() < 0.04, super: random() < 0.08,
      }), isGuarding ? BLOCK : IDLE_INPUT);
      worst = Math.max(worst, a.combo.damage);
      b.health = MAX_HEALTH;
    }
  }
  return worst;
}

test('no run of blows, signatures and these supers makes a combo of more than 25', () => {
  for (const signature of ['headbutt', 'psychic', 'barbell', 'tiger']) {
    for (const full of MOUNTS) {
      const worst = findWorstCombo({ signature, super: full }, 40);
      assert.ok(worst <= COMBO_DAMAGE + SLACK, `${signature} ${full} ${worst}`);
    }
  }
});

// ---------- the computer ----------

function playComputers(seed, abilities) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) }, abilities });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  let arrived = 0;
  for (let i = 0; !match.result; i++) {
    assert.ok(i < 400 * SECOND, 'the fight never ended');
    step(match, match.fighters.map((fighter, i) => {
      if (match.tick % (4 * SECOND) === 0) fighter.energy = MAX_ENERGY;
      return cpus[i](match, i);
    }));
    arrived += count(match.events, 'arrived');
  }
  return { match, arrived };
}

test('the computer rides both, and the same seeds give the same fight', () => {
  for (const key of MOUNTS) {
    const pair = [abilitiesOf(key), abilitiesOf(key)];
    let arrived = 0;
    for (let seed = 1; seed <= 6; seed++) arrived += playComputers(seed, pair).arrived;
    assert.ok(arrived > 0, `${key} was never used`);
    assert.deepStrictEqual(playComputers(2, pair).match, playComputers(2, pair).match, key);
  }
});

// how the computer comes out of the super, cast at it from this far off
function countAnswers(key, gap) {
  const counts = { hit: 0, blocked: 0, escaped: 0 };
  for (let seed = 1; seed <= 100; seed++) {
    const match = duel(key, { gap });
    const [a, b] = match.fighters;
    b.energy = 0;
    const cpu = createCpu(seed);
    step(match, [SUPER, cpu(match, 1)]);
    const events = repeat(() => a.state !== 'super', () => {
      step(match, [IDLE_INPUT, cpu(match, 1)]);
      return match.events;
    });
    const met = events.find(event => event.fighter === 1 && ['hit', 'blocked', 'perfect'].includes(event.type));
    if (!met) counts.escaped++;
    else if (met.type === 'hit') counts.hit++;
    else counts.blocked++;
    assert.ok(lost(b) <= ABILITY_DAMAGE.super, `${lost(b)}`);
  }
  return counts;
}

test('the computer blocks either of them or gets out of the way some of the time, but not always', () => {
  for (const key of MOUNTS) {
    const counts = countAnswers(key, 10);
    assert.ok(counts.hit >= 15 && counts.blocked >= 15 && counts.escaped >= 5, `${key} ${JSON.stringify(counts)}`);
  }
});

// ---------- how they are drawn ----------

test('the rider is raised, and turned the way of the animal, only while there is one', () => {
  for (const key of MOUNTS) {
    const match = duel(key);
    const [a, b] = match.fighters;
    const isOnFoot = () => findMount(a).lift === 0 && !findMount(a).isLegless;
    tick(match, SUPER);
    assert.ok(isOnFoot(), `${key} before it appears`);
    until(match, () => a.ability.phase === 'run' && lost(b) > 0);
    until(match, () => a.pos.z > b.pos.z + 2 || a.ability.phase === 'halt');
    assert.ok(findMount(a).lift > 0.3, key);
    assert.strictEqual(findMount(a).isLegless, key === 'centaur');
    // the way of the run, whatever the rider has turned to face since
    const turned = a.yaw + findTurn(a).yaw;
    assert.ok(Math.abs(Math.atan2(a.ability.way.x, a.ability.way.z) - Math.atan2(Math.sin(turned), Math.cos(turned))) < SLACK);
    until(match, () => a.state !== 'super');
    assert.ok(isOnFoot(), `${key} after the move`);
  }
});

test('the animal is drawn under its rider and no longer than the move', () => {
  const glows = { add() {} };
  const isDrawn = object => {
    let found = false;
    object.traverse(node => { found ||= node.isMesh && node.visible; });
    return found;
  };
  for (const key of MOUNTS) {
    const match = duel(key);
    const [a] = match.fighters;
    const view = findLook(key).create({});
    const show = () => view.show({ match, casters: a.ability ? [a] : [], glows });
    tick(match, SUPER);
    show();
    assert.ok(!isDrawn(view.object), `${key} too early`);
    until(match, () => a.stateTicks === TIMES[key].STANCE_TICKS);
    show();
    assert.ok(isDrawn(view.object), key);
    until(match, () => a.state !== 'super');
    show();
    assert.ok(!isDrawn(view.object), `${key} too late`);
    view.dispose();
  }
});

test('the camera keeps a rider\'s head in the picture, from close up', () => {
  const RIDER_HEAD = 3.4;    // metres above the feet, sitting on an elephant
  const me = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, state: 'super', lift: 1.55 };
  const them = { pos: { x: 0, y: 0, z: 2 }, yaw: Math.PI, state: 'idle' };
  for (const [first, second] of [[me, them], [them, me]]) {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500);
    createChaseCamera(camera).follow(first, second, 1, true);
    const head = new THREE.Vector3(me.pos.x, RIDER_HEAD, me.pos.z).project(camera);
    assert.ok(Math.abs(head.x) < 1 && Math.abs(head.y) < 1, `${head.x} ${head.y}`);
  }
});
