import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as cornerTimes from '../../src/tenkaichi/abilities/corner.rules.js';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import * as penaltyTimes from '../../src/tenkaichi/abilities/penalty.rules.js';
import * as pillsTimes from '../../src/tenkaichi/abilities/pills.rules.js';
import * as pravaTimes from '../../src/tenkaichi/abilities/prava.rules.js';
import * as pumpkinheadTimes from '../../src/tenkaichi/abilities/pumpkinhead.rules.js';
import * as rageTimes from '../../src/tenkaichi/abilities/rage.rules.js';
import * as glueTimes from '../../src/tenkaichi/abilities/superglue.rules.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES } from '../../src/tenkaichi/sim/moves.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, CHIP_SHARE, COMBO_DAMAGE, ENERGY_COSTS, MAX_ENERGY, MAX_HEALTH,
} from '../../src/tenkaichi/sim/tuning.js';
import { pickCue } from '../../src/tenkaichi/view/fighter/clips.js';
import { createFighterView } from '../../src/tenkaichi/view/fighter/fighterView.js';
import { createFlashBoard, listBadges } from '../../src/tenkaichi/view/hud/hudReadouts.js';
import MODEL_BY_FIGHTER from '../../tools/models/roster.json' with { type: 'json' };
import { listCopies } from '../drawnCopies.js';

const SECOND = 60;
const SLACK = 1e-9;
const SUPER_DAMAGE = ABILITY_DAMAGE.super;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SUPER = press({ super: true });
const BLOCK = press({ block: true });
const PRESS = press({ melee: true, meleeHeld: true });
const DODGE = press({ x: 1, dash: true });

const SHOTS_BY_KEY = Object.freeze({ penalty: 'penalty', corner: 'header', superglue: 'glue', timesheet: 'bill' });
const SHOT_SUPERS = Object.keys(SHOTS_BY_KEY);
const NEW_SUPERS = Object.freeze([...SHOT_SUPERS, 'pumpkinhead', 'rage', 'prava', 'pills']);

const abilitiesOf = key => ({ signature: 'none', super: key });

// the two facing each other, `gap` metres apart along z, both full of energy
function duel(key, { gap = 12, height = 0, abilities = abilitiesOf(key), isTraining = false } = {}) {
  const match = createMatch({
    keys: ['djox', 'rajs'], seed: 7, isTraining, arena: { rocks: [] }, abilities: [abilities, abilities],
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
const listTypes = events => events.map(event => event.type);
const count = (events, type) => listTypes(events).filter(each => each === type).length;

// casts the super and waits until what it sent has arrived or gone by
function perform(match, { first = IDLE_INPUT, second = IDLE_INPUT, ticks = 3 * SECOND } = {}) {
  return [...tick(match, { ...first, super: true }, second), ...wait(match, ticks, first, second)];
}

function land(match, from, move) {
  const attacker = match.fighters[from], defender = match.fighters[1 - from];
  const blow = { damage: 2, stun: 20, push: 0, blockstun: 10, guardDamage: 5, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// ---------- what the shots share ----------

for (const key of SHOT_SUPERS) {
  test(`${key} costs all the energy and does ${SUPER_DAMAGE} once to one who stands there`, () => {
    for (const height of [0, 20]) {
      const match = duel(key, { height });
      const [a, b] = match.fighters;
      tick(match, SUPER);
      assert.deepStrictEqual([a.state, a.energy], ['super', MAX_ENERGY - ENERGY_COSTS.super]);
      const events = wait(match, 3 * SECOND);
      assert.strictEqual(count(events, 'hit'), 1, `at ${height} m`);
      assert.ok(Math.abs(lost(b) - SUPER_DAMAGE) < SLACK, `${lost(b)} at ${height} m`);
    }
  });

  test(`a guard takes ${key}: only the chip gets through`, () => {
    const match = duel(key);
    const [, b] = match.fighters;
    const events = perform(match, { second: BLOCK });
    assert.strictEqual(count(events, 'blocked'), 1);
    assert.ok(Math.abs(lost(b) - SUPER_DAMAGE * CHIP_SHARE) < SLACK, `${lost(b)}`);
    assert.strictEqual(b.dazeHits, 0);
  });

  test(`a dash out of its way escapes ${key}`, () => {
    const match = duel(key);
    const [, b] = match.fighters;
    tick(match, SUPER);
    until(match, () => match.shots.length > 0);
    until(match, () => match.shots[0].pos.z > 4);
    wait(match, 3 * SECOND, IDLE_INPUT, DODGE);
    assert.strictEqual(b.health, MAX_HEALTH);
  });

  test(`${key} that meets one in the middle of a combo does no more than the combo has left`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    a.combo = { hits: 3, damage: COMBO_DAMAGE - 4 };
    b.juggle = { ...a.combo, drain: 0, by: [0] };
    enter(b, 'stunned');
    b.stun = 10 * SECOND;
    perform(match);
    assert.ok(Math.abs(lost(b) - 4) < SLACK, `${lost(b)}`);
  });
}

// ---------- the penalty ----------

// the sideways spot furthest from the line between them that the ball passes, with `stick` held
function followPenalty(match, stick) {
  let widest = 0;
  tick(match, { ...stick, super: true });
  for (let i = 0; i < 3 * SECOND; i++) {
    tick(match, stick);
    const x = match.shots[0]?.pos.x ?? 0;
    if (Math.abs(x) > Math.abs(widest)) widest = x;
  }
  return widest;
}

test('the side held as the ball is struck curves it that way, and it still arrives', () => {
  // at yaw 0 a fighter's right is -x
  for (const [stick, side] of [[press({ x: 1 }), -1], [press({ x: -1 }), 1], [IDLE_INPUT, 0]]) {
    const match = duel('penalty', { gap: 14 });
    const widest = followPenalty(match, stick);
    if (side === 0) assert.ok(Math.abs(widest) < SLACK, `${widest}`);
    else assert.ok(widest * side > 1.5, `${widest} with ${stick.x}`);
    assert.strictEqual(lost(match.fighters[1]), SUPER_DAMAGE, `${stick.x}`);
  }
});

test('a side let go of before the ball is struck does not curve it', () => {
  const match = duel('penalty');
  tick(match, press({ x: 1, super: true }));
  wait(match, penaltyTimes.KICK_AT - 3, press({ x: 1 }));
  until(match, () => match.shots.length > 0);
  wait(match, 10);
  assert.ok(Math.abs(match.shots[0].pos.x) < SLACK);
});

test('with swapped controls the penalty curves the other way', () => {
  const match = duel('penalty');
  match.fighters[0].reversed = 10 * SECOND;
  assert.ok(followPenalty(match, press({ x: 1 })) > 1.5);
});

test('a punch does not stop the run-up to a penalty', () => {
  const match = duel('penalty', { gap: 1.2 });
  const [a] = match.fighters;
  tick(match, SUPER, PRESS);
  until(match, () => a.health < MAX_HEALTH);
  assert.strictEqual(a.state, 'super');
});

// ---------- the corner ----------

test('the caster braces for the header, and no longer once it is away', () => {
  const match = duel('corner');
  const [a] = match.fighters;
  tick(match, SUPER);
  until(match, () => a.stateTicks === cornerTimes.HEAD_AT - 5);
  land(match, 1, {});
  assert.strictEqual(a.state, 'super');
  until(match, () => match.shots.length > 0);
  land(match, 1, {});
  assert.strictEqual(a.state, 'stunned');
});

test('the leap to the ball is only drawn: the caster stays on the ground', () => {
  const match = duel('corner');
  const [a] = match.fighters;
  tick(match, SUPER);
  until(match, () => a.stateTicks === cornerTimes.HEAD_AT);
  assert.strictEqual(a.pos.y, 0);
  assert.ok(findLook('corner').mount(a).lift > 0.5);
});

// ---------- the glue ----------

function glue(match) {
  tick(match, SUPER);
  until(match, () => match.fighters[1].state === 'dazed');
}

test('glue holds them where they are for 2 s, whatever they ask for, and says so on the HUD', () => {
  const match = duel('superglue');
  const [, b] = match.fighters;
  glue(match);
  assert.deepStrictEqual([b.stun, b.dazeHits, b.dazeKey], [glueTimes.GLUED_TICKS, glueTimes.GLUE_HITS, 'superglue']);
  assert.deepStrictEqual(listBadges(b), ['Glued 2 s']);
  assert.strictEqual(pickCue(b).clip, 'idle');
  wait(match, SECOND / 2);
  const at = { ...b.pos };
  wait(match, SECOND, IDLE_INPUT, press({ x: 1, y: 1, dash: true }));
  assert.deepStrictEqual(b.pos, at);
  wait(match, SECOND);
  assert.deepStrictEqual([b.state, listBadges(b)], ['idle', []]);
});

test('the third blow on one who is glued throws them', () => {
  const match = duel('superglue');
  const [, b] = match.fighters;
  glue(match);
  land(match, 0, {});
  land(match, 0, {});
  assert.strictEqual(b.state, 'dazed');
  land(match, 0, {});
  assert.strictEqual(b.state, 'launched');
});

test('glue only staggers one who was dazed a moment ago', () => {
  const match = duel('superglue');
  const [, b] = match.fighters;
  b.dazeWait = 10 * SECOND;
  tick(match, SUPER);
  until(match, () => b.health < MAX_HEALTH);
  assert.strictEqual(b.state, 'stunned');
});

// ---------- the bill ----------

test('the bill flings whoever it meets, and can be flown over', () => {
  const met = duel('timesheet');
  tick(met, SUPER);
  until(met, () => met.fighters[1].health < MAX_HEALTH);
  assert.strictEqual(met.fighters[1].state, 'launched');
  const risen = duel('timesheet');
  tick(risen, SUPER);
  until(risen, () => risen.shots.length > 0);
  until(risen, () => risen.shots[0].pos.z > 5);
  wait(risen, 3 * SECOND, IDLE_INPUT, press({ y: 1, dash: true }));
  assert.strictEqual(risen.fighters[1].health, MAX_HEALTH);
});

// ---------- the pumpkin from above ----------

const PUMPKINHEAD = 'pumpkinhead';

test('a pumpkin drops on them and swaps their controls for 6 s', () => {
  for (const height of [0, 20]) {
    const match = duel(PUMPKINHEAD, { height });
    const [, b] = match.fighters;
    tick(match, SUPER);
    until(match, () => match.things.length > 0);
    // it has already fallen for the tick it appeared on
    const above = match.things[0].pos.y - height;
    assert.ok(above > pumpkinheadTimes.DROP_HEIGHT - 0.2 && above < pumpkinheadTimes.DROP_HEIGHT, `${above}`);
    const events = until(match, () => match.things.length === 0);
    assert.strictEqual(count(events, 'hit'), 1);
    assert.strictEqual(lost(b), SUPER_DAMAGE);
    assert.deepStrictEqual([b.reversed, b.reversedKey], [pumpkinheadTimes.REVERSED_TICKS, 'pumpkinhead']);
    assert.ok(listBadges(b).includes('Controls swapped 6 s'));
    wait(match, pumpkinheadTimes.REVERSED_TICKS);
    assert.strictEqual(b.reversed, 0);
  }
});

test('a pumpkin lands on the ground beside one who dashes out from under it', () => {
  const match = duel(PUMPKINHEAD);
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => match.things.length > 0);
  const events = wait(match, 2 * SECOND, IDLE_INPUT, DODGE);
  assert.deepStrictEqual([b.health, b.reversed, match.things.length], [MAX_HEALTH, 0, 0]);
  assert.strictEqual(count(events, 'splatted'), 1);
});

test('flying away from a pumpkin without a dash does not get out from under it', () => {
  const match = duel(PUMPKINHEAD);
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => match.things.length > 0);
  wait(match, 2 * SECOND, IDLE_INPUT, press({ x: 1 }));
  assert.strictEqual(lost(b), SUPER_DAMAGE);
});

test('a guard up towards the caster takes the pumpkin, and nothing is swapped', () => {
  const match = duel(PUMPKINHEAD);
  const [, b] = match.fighters;
  const events = perform(match, { second: BLOCK });
  assert.strictEqual(count(events, 'blocked'), 1);
  assert.deepStrictEqual([b.reversed, match.things.length], [0, 0]);
  assert.ok(lost(b) < SUPER_DAMAGE / 2);
});

test('the result takes a falling pumpkin and the swapped controls with it', () => {
  const match = duel(PUMPKINHEAD);
  tick(match, SUPER);
  until(match, () => match.things.length > 0);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual(match.things, []);
  assert.deepStrictEqual([match.fighters[1].reversed, match.fighters[1].reversedKey], [0, null]);
});

// ---------- rage and PRAVA VISINA ----------

const TIMES = Object.freeze({
  rage: { at: rageTimes.BLOW_UP_AT, size: 1.3, damage: 1.25, armor: 0.6, ticks: 360 },
  prava: { at: pravaTimes.SHRINK_AT, size: 0.5, damage: 1.5, armor: 1, ticks: 480 },
});

// the power-up taken and the move over
function powerUp(key, options) {
  const match = duel(key, options);
  const [a] = match.fighters;
  tick(match, SUPER);
  until(match, () => a.state !== 'super');
  return match;
}

for (const [key, { at, size, damage, armor, ticks }] of Object.entries(TIMES)) {
  test(`${key} takes hold ${at} ticks in, lasts its time and calls out`, () => {
    const match = duel(key);
    const [a] = match.fighters;
    tick(match, SUPER);
    until(match, () => a.stateTicks === at - 1);
    assert.strictEqual(a.boost, null);
    const events = tick(match);
    assert.deepStrictEqual([count(events, 'powerUp'), count(events, 'cheer')], [1, 1]);
    assert.deepStrictEqual([a.boost.size, a.boost.damage, a.boost.armor ?? 1, a.boost.ticks], [size, damage, armor, ticks]);
    wait(match, ticks);
    assert.strictEqual(a.boost, null);
  });

  test(`${key} makes a punch ${damage} times as hard, and a blow on its user ${armor} times`, () => {
    const match = powerUp(key, { gap: 1.2 });
    const [a, b] = match.fighters;
    tick(match, PRESS);
    until(match, () => b.health < MAX_HEALTH);
    assert.ok(Math.abs(lost(b) - MOVES.jab.damage * damage) < SLACK, `${lost(b)}`);
    until(match, () => b.state === 'idle');
    tick(match, IDLE_INPUT, PRESS);
    until(match, () => a.health < MAX_HEALTH);
    assert.ok(Math.abs(lost(a) - MOVES.jab.damage * armor) < SLACK, `${lost(a)}`);
  });

  test(`${key} changes the size only as drawn: the body that can be hit and its reach stay`, () => {
    const match = powerUp(key);
    const [a, b] = match.fighters;
    // just out of a jab's reach, and too far for it to lunge in
    b.pos = { x: 0, y: 0, z: 1 + MOVES.jab.lunge + 0.05 };
    tick(match, PRESS);
    wait(match, SECOND);
    assert.strictEqual(b.health, MAX_HEALTH);
    b.pos = { x: 0, y: 0, z: a.pos.z + 1 + MOVES.jab.reach - 0.01 };
    tick(match, IDLE_INPUT, PRESS);
    until(match, () => a.health < MAX_HEALTH);
  });

  test(`a combo under ${key} stops at ${COMBO_DAMAGE * damage}`, () => {
    const match = powerUp(key);
    const [a, b] = match.fighters;
    a.combo = { hits: 3, damage: COMBO_DAMAGE * damage - 2 };
    b.juggle = { ...a.combo, drain: 0, by: [0] };
    enter(b, 'stunned');
    b.stun = SECOND;
    land(match, 0, { damage: 10 });
    assert.ok(Math.abs(lost(b) - 2) < SLACK, `${lost(b)}`);
  });
}

// ---------- the pills as the super ----------

test('the pills as a super are the signature, at the price of all the energy', () => {
  const match = duel('pills', { abilities: { signature: 'pills', super: 'pills' } });
  const [a] = match.fighters;
  tick(match, SUPER);
  assert.deepStrictEqual([a.state, a.ability.key, a.energy], ['super', 'pills', 0]);
  until(match, () => a.stateTicks === pillsTimes.KICK_IN);
  // the count runs from the tick they take hold on
  assert.deepStrictEqual([a.boost.damage, a.boost.ticks, a.doom], [1.5, 1800, pillsTimes.DOOM_TICKS - 1]);
});

// ---------- the computer ----------

test('two computers use each of them in a match, and the same seeds give the same fight', () => {
  const fight = (key, seed) => {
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
  };
  for (const key of NEW_SUPERS) {
    let seed = 1;
    while (!fight(key, seed).isUsed) assert.ok(++seed <= 12, `${key} was never used`);
    assert.deepStrictEqual(fight(key, seed).match, fight(key, seed).match, key);
  }
});

// a super cast by the first fighter, and what the computer, as the second, makes of it
function answer(key, seed, gap) {
  const match = duel(key, { gap });
  const [, b] = match.fighters;
  b.energy = 0;
  const cpu = createCpu(seed);
  const events = [...tick(match, SUPER, cpu(match, 1))];
  for (let i = 0; i < 4 * SECOND; i++) {
    step(match, [IDLE_INPUT, cpu(match, 1)]);
    events.push(...match.events);
  }
  return listTypes(events.filter(event => event.fighter === 1));    // what was done to the computer
}

test('the computer blocks a pumpkin or gets out from under it some of the time, and is not sure to', () => {
  const answers = Array.from({ length: 80 }, (_, seed) => answer(PUMPKINHEAD, seed + 1, 12));
  const hit = answers.filter(types => types.includes('hit')).length;
  assert.ok(hit >= 10 && hit <= 70, `hit ${hit} of 80`);
});

test('the computer curves its penalties, to either side and sometimes not at all', () => {
  const sides = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const match = duel('penalty');
    const cpu = createCpu(seed);
    step(match, [SUPER, IDLE_INPUT]);
    match.fighters[0].state = 'idle';
    match.fighters[0].ability = null;
    match.fighters[0].energy = MAX_ENERGY;
    for (let i = 0; i < 20 * SECOND && !match.fighters[0].ability; i++) step(match, [cpu(match, 0), IDLE_INPUT]);
    for (let i = 0; i < SECOND && !match.shots.length; i++) step(match, [cpu(match, 0), IDLE_INPUT]);
    if (match.shots.length) sides.add(Math.sign(Math.round(match.shots[0].vel.x * 100)));
  }
  assert.deepStrictEqual([...sides].sort(), [-1, 0, 1]);
});

// ---------- how they are shown ----------

const HEADS = Object.freeze([new THREE.Vector3(100, 2, 0), new THREE.Vector3(200, 2, 0)]);

function listShown(object) {
  const shown = [];
  object.traverse(node => { if (node.isMesh && node.visible) shown.push(...listCopies(node).map(copy => copy.position)); });
  return shown;
}

function show(view, match) {
  const casters = match.fighters.filter(fighter => fighter.ability);
  view.show({ match, casters, heads: HEADS, glows: { add() {} }, camera: new THREE.PerspectiveCamera(), time: match.tick });
  return listShown(view.object);
}

test('each shot has its own shape, in the hands and in the air, and none once it is gone', () => {
  for (const [key, name] of Object.entries(SHOTS_BY_KEY)) {
    const match = duel(key);
    const view = findLook(key).create({});
    tick(match, SUPER);
    wait(match, 4);
    assert.ok(show(view, match).length > 0, `${key} before it leaves`);
    until(match, () => match.shots.length > 0);
    const [shot] = match.shots;
    assert.ok(findLook(key).shapes.includes(name) && shot.name === name);
    assert.ok(show(view, match).some(at => at.distanceTo(shot.pos) < 1e-3), `${key} in the air`);
    match.shots = [];
    for (const fighter of match.fighters) enter(fighter, 'idle');
    assert.deepStrictEqual(show(view, match), [], `${key} afterwards`);
    view.dispose();
  }
});

test('glue is set round the legs of one it holds, with a pool on the ground only', () => {
  for (const [height, parts] of [[0, 2], [15, 1]]) {
    const match = duel('superglue', { height });
    const view = findLook('superglue').create({});
    glue(match);
    wait(match, 20);
    const { pos } = match.fighters[1];
    const set = show(view, match).filter(at => Math.hypot(at.x - pos.x, at.z - pos.z) < 1e-3);
    assert.strictEqual(set.length, parts, `at ${height} m`);
    view.dispose();
  }
});

test('the pumpkin that falls has a ring under it, and then sits on the head it met', () => {
  const match = duel(PUMPKINHEAD);
  const view = findLook(PUMPKINHEAD).create({});
  tick(match, SUPER);
  until(match, () => match.things.length > 0);
  const [thing] = match.things;
  const falling = show(view, match).filter(at => Math.abs(at.x - thing.pos.x) < 1e-3 && Math.abs(at.z - thing.pos.z) < 1e-3);
  assert.deepStrictEqual(falling.map(at => at.y > 1), [true, false]);
  until(match, () => match.things.length === 0);
  until(match, () => !match.fighters[0].ability);
  const worn = show(view, match);
  assert.strictEqual(worn.length, 1);
  assert.ok(Math.abs(worn[0].x - HEADS[1].x) < 1e-3);
  view.dispose();
});

test('the guitar\'s notes and the pumpkin each mark only the controls they swapped themselves', () => {
  const match = duel('none');
  const [, b] = match.fighters;
  for (const [key, other] of [['guitar', 'pumpkinhead'], ['pumpkinhead', 'guitar']]) {
    const own = findLook(key).create({}), foreign = findLook(other).create({});
    Object.assign(b, { reversed: SECOND, reversedKey: key });
    assert.deepStrictEqual([show(own, match).length, show(foreign, match).length], [1, 0], key);
    own.dispose();
    foreign.dispose();
  }
});

// ---------- the flash ----------

const POWER_UP = Object.freeze({ type: 'powerUp', ability: 'rage' });
const findFlash = ability => findLook(ability).flash;

test('a power-up with a flash lights the screen for a moment, fading', () => {
  const board = createFlashBoard(findFlash);
  const first = board.show([POWER_UP], 1, false);
  assert.strictEqual(first.colour, findLook('rage').flash);
  const later = board.show([], 6, false);
  assert.ok(later.opacity < first.opacity && later.opacity > 0);
  assert.strictEqual(board.show([], 60, false), null);
  assert.strictEqual(board.show([{ type: 'powerUp', ability: 'beer' }], 1, false), null);
});

test('no more than three flashes begin in any second, however many are asked for', () => {
  const board = createFlashBoard(findFlash);
  const begun = [];
  let before = 0;
  for (let i = 0; i < 4 * SECOND; i++) {
    const opacity = board.show([POWER_UP], 1, false)?.opacity ?? 0;
    if (opacity > before) begun.push(i);
    before = opacity;
  }
  assert.ok(begun.length >= 8);
  begun.forEach((at, i) => assert.ok(i < 3 || at - begun[i - 3] >= SECOND, `four within a second: ${begun.join()}`));
});

test('the caster shakes as the rage builds, but not when motion is reduced', () => {
  const { files } = createStandIn();
  const view = createFighterView(files, { key: 'neven' });
  const fighter = {
    pos: { x: 0, y: 0, z: 0 }, yaw: 1, state: 'super', stateTicks: 3, action: 1, vel: { x: 0, y: 0, z: 0 },
    boost: null, ability: { key: 'rage' },
  };
  const drawnYaw = still => {
    view.show(fighter, 1, null, null, null, still);
    return view.object.children[0].rotation.y;
  };
  assert.notStrictEqual(drawnYaw(false), fighter.yaw);
  assert.strictEqual(drawnYaw(true), fighter.yaw);
  view.dispose();
});

test('with reduced motion there is no flash', () => {
  const board = createFlashBoard(findFlash);
  assert.strictEqual(board.show([POWER_UP], 1, true), null);
});

// ---------- the body as drawn ----------

// one bone and one mesh under it, its material shared by every view of the model
function createStandIn() {
  const bone = new THREE.Bone();
  bone.name = 'Bip01_Head';
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const scene = new THREE.Group();
  scene.add(bone, body);
  const animations = ['idle', 'hover', 'charge'].map(name =>
    new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('Bip01_Head.position', [0], [0, 1, 0])]));
  return { files: { anims: { animations }, [MODEL_BY_FIGHTER.neven]: { scene } }, material: body.material };
}

const listMaterials = view => view.object.children[0].getObjectsByProperty('isMesh', true).map(mesh => mesh.material);

test('rage reddens only the body it is on, and leaves it as it was afterwards', () => {
  const { files, material } = createStandIn();
  const enraged = createFighterView(files, { key: 'neven' }), other = createFighterView(files, { key: 'neven' });
  const fighter = { pos: { x: 0, y: 0, z: 0 }, yaw: 0, state: 'idle', boost: { key: 'rage', size: 1.3 } };
  enraged.show(fighter, 120);
  other.show({ ...fighter, boost: null }, 120);
  const [own] = listMaterials(enraged);
  assert.ok(own !== material && own.emissive.r > 0.1);
  assert.deepStrictEqual(listMaterials(other), [material]);
  assert.strictEqual(material.emissive.r, 0);
  assert.ok(Math.abs(enraged.object.children[0].scale.x - 1.3) < 0.01);
  enraged.show({ ...fighter, boost: null }, 120);
  assert.deepStrictEqual(listMaterials(enraged), [material]);
});
