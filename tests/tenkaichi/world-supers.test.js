import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import * as floodTimes from '../../src/tenkaichi/abilities/flood.rules.js';
import * as liftTimes from '../../src/tenkaichi/abilities/lift.rules.js';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import { ABILITY_RULES } from '../../src/tenkaichi/abilities/rules.js';
import { advanceFlight, createFlight, listAbilities, restartFlight } from '../../src/tenkaichi/scenes/flight.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, ARENA_RADIUS, BODY_RADIUS, COMBO_DAMAGE, ENERGY_COSTS, FLY_SPEED, MAX_ENERGY, MAX_HEALTH,
} from '../../src/tenkaichi/sim/tuning.js';
import { createAbilityViews } from '../../src/tenkaichi/view/effects/abilityViews.js';
import { createChaseCamera } from '../../src/tenkaichi/view/camera/chaseCamera.js';
import { findTilt } from '../../src/tenkaichi/view/fighter/clips.js';
import { listBadges } from '../../src/tenkaichi/view/hud/hudReadouts.js';
import { CHARACTERS } from '../../src/shared/config/characters.js';
import { listCopies } from '../drawnCopies.js';

const SECOND = 60;
const SLACK = 1e-9;
const SUPER_DAMAGE = ABILITY_DAMAGE.super;
const { POUR_AT, FLOOD_TICKS, RISE_TICKS, DEPTH, measureLevel } = floodTimes;
const { HEAVE_AT, DROP_AT, SETTLE_TICKS, SLIDE_LENGTH, DAZE, DAZE_HITS } = liftTimes;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SUPER = press({ super: true });
const BLOCK = press({ block: true });
const DODGE = press({ x: 1, dash: true });
const UP = press({ y: 1, dash: true });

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

function until(match, isDone, first, second, limit = 10 * SECOND) {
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
const isNear = (value, wanted) => Math.abs(value - wanted) < SLACK;

function land(match, from, move) {
  const attacker = match.fighters[from], defender = match.fighters[1 - from];
  const blow = { damage: 1, stun: 20, push: 0, blockstun: 10, guardDamage: 5, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// casts the flood and waits until the barrel is poured
function pour(match, second) {
  tick(match, SUPER, second);
  until(match, () => match.things.length > 0, IDLE_INPUT, second);
}

// casts the lift and waits until it has the other one
function catchThem(match, second) {
  tick(match, SUPER, second);
  until(match, () => match.fighters[1].state === 'held', IDLE_INPUT, second);
}

// ---------- the flood ----------

test('the flood rises to 14 m, stands there, and has drained away after 6 s', () => {
  assert.strictEqual(measureLevel(0), 0);
  assert.strictEqual(measureLevel(RISE_TICKS), DEPTH);
  assert.strictEqual(measureLevel(FLOOD_TICKS / 2), DEPTH);
  assert.ok(measureLevel(FLOOD_TICKS) > 0 && measureLevel(FLOOD_TICKS) < 1);
  assert.strictEqual(measureLevel(FLOOD_TICKS + 1), 0);
  assert.deepStrictEqual([DEPTH, FLOOD_TICKS], [14, 6 * SECOND]);
});

test('the flood costs all the energy and drains 20 from one who never leaves it', () => {
  const match = duel('flood');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  assert.deepStrictEqual([a.state, a.energy], ['super', MAX_ENERGY - ENERGY_COSTS.super]);
  const events = wait(match, POUR_AT + FLOOD_TICKS + SECOND);
  assert.ok(isNear(lost(b), SUPER_DAMAGE), `${lost(b)}`);
  assert.deepStrictEqual([count(events, 'poured'), match.things.length, a.health], [1, 0, MAX_HEALTH]);
  assert.strictEqual(b.wading, null);
});

test('above the surface one is dry, and a climb gets one there', () => {
  const high = duel('flood', { height: DEPTH });
  wait(high, 1);
  pour(high);
  wait(high, FLOOD_TICKS);
  assert.strictEqual(high.fighters[1].health, MAX_HEALTH);

  const climbing = duel('flood');
  const [, b] = climbing.fighters;
  pour(climbing, UP);
  until(climbing, () => b.pos.y >= DEPTH, IDLE_INPUT, UP);
  const soaked = lost(b);
  wait(climbing, FLOOD_TICKS);
  assert.ok(soaked < SUPER_DAMAGE / 3, `${soaked}`);
  assert.strictEqual(lost(b), soaked);
});

test('neither a guard nor a dash aside keeps the beer off', () => {
  for (const input of [BLOCK, DODGE]) {
    const match = duel('flood');
    pour(match, input);
    wait(match, FLOOD_TICKS, IDLE_INPUT, input);
    assert.ok(isNear(lost(match.fighters[1]), SUPER_DAMAGE), JSON.stringify(input));
  }
});

test('the flood never takes the last point', () => {
  const match = duel('flood');
  const [, b] = match.fighters;
  b.health = 3;
  pour(match);
  wait(match, FLOOD_TICKS);
  assert.deepStrictEqual([b.health, match.result], [1, null]);
});

// metres a tick at full speed, flying sideways
function measurePace(match, index, input = press({ x: 1 })) {
  const inputs = [IDLE_INPUT, IDLE_INPUT];
  inputs[index] = input;
  wait(match, SECOND / 2, ...inputs);
  const { vel } = match.fighters[index];
  return Math.hypot(vel.x, vel.z);
}

test('in the beer the other one is slower and the caster quicker, above it and in a dash neither', () => {
  const paces = [1, 0].map(index => {
    const match = duel('flood', { gap: 30 });
    pour(match);
    until(match, () => match.fighters[0].state !== 'super' && match.things[0].age >= RISE_TICKS);
    return measurePace(match, index);
  });
  assert.ok(Math.abs(paces[0] - FLY_SPEED * 0.55) < 0.01, `slowed to ${paces[0]}`);
  assert.ok(Math.abs(paces[1] - FLY_SPEED * 1.35) < 0.01, `sped to ${paces[1]}`);

  const dry = duel('flood', { gap: 30, height: DEPTH + 1 });
  pour(dry);
  assert.ok(Math.abs(measurePace(dry, 1) - FLY_SPEED) < 0.01);

  const dashing = duel('flood', { gap: 30 }), plain = duel('flood', { gap: 30 });
  pour(dashing);
  wait(dashing, RISE_TICKS);
  plain.fighters[1].pos = { ...dashing.fighters[1].pos };
  assert.ok(Math.abs(measurePace(dashing, 1, DODGE) - measurePace(plain, 1, DODGE)) < 0.01);
});

test('the HUD says who is in the beer and for how long', () => {
  const match = duel('flood');
  const [a, b] = match.fighters;
  pour(match);
  wait(match, 2 * SECOND);
  assert.deepStrictEqual(listBadges(a), ['Wading fast 4 s']);
  assert.deepStrictEqual(listBadges(b), ['In the beer 4 s']);
  wait(match, FLOOD_TICKS);
  assert.deepStrictEqual([listBadges(a), listBadges(b)], [[], []]);
});

test('a hit before the barrel is poured spills it, one after it leaves the flood be', () => {
  const spilt = duel('flood');
  tick(spilt, SUPER);
  land(spilt, 1, {});
  wait(spilt, 2 * SECOND);
  assert.deepStrictEqual([spilt.things.length, spilt.fighters[1].health], [0, MAX_HEALTH]);

  const poured = duel('flood');
  pour(poured);
  land(poured, 1, { launch: 0.4 });
  wait(poured, FLOOD_TICKS);
  assert.ok(isNear(lost(poured.fighters[1]), SUPER_DAMAGE));
});

test('a second barrel takes the place of the first', () => {
  const match = duel('flood');
  const [a] = match.fighters;
  pour(match);
  until(match, () => a.state !== 'super');
  a.energy = MAX_ENERGY;
  tick(match, SUPER);
  until(match, () => a.ability === null);
  assert.strictEqual(match.things.length, 1);
  assert.ok(match.things[0].age < SECOND);
});

test('in a combo the beer takes no more than the combo has left', () => {
  const match = duel('flood');
  const [a, b] = match.fighters;
  pour(match);
  const before = lost(b);    // drained on the tick of the pour, before the combo
  a.combo = { hits: 3, damage: COMBO_DAMAGE - 4 };
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  enter(b, 'stunned');
  b.stun = 20 * SECOND;
  wait(match, FLOOD_TICKS);
  assert.ok(isNear(lost(b) - before, 4), `${lost(b)}`);
});

// ---------- the arena lift ----------

test('the lift costs all the energy, slides them 12 m away and takes 20, on the ground or in the air', () => {
  for (const height of [0, 20]) {
    const match = duel('lift', { height });
    const [a, b] = match.fighters;
    tick(match, SUPER);
    assert.deepStrictEqual([a.state, a.energy], ['super', MAX_ENERGY - ENERGY_COSTS.super]);
    const events = until(match, () => b.state === 'dazed');
    assert.ok(Math.abs(b.pos.z - (12 + SLIDE_LENGTH)) < 0.1, `slid to ${b.pos.z}`);
    assert.ok(Math.abs(b.pos.y - height) < SLACK, `${b.pos.y}`);
    assert.strictEqual(lost(b), SUPER_DAMAGE);
    assert.deepStrictEqual([count(events, 'heaved'), count(events, 'seized'), count(events, 'slammed')], [1, 1, 1]);
    assert.ok(b.stun === DAZE && b.dazeHits === DAZE_HITS);
  }
});

test('nothing dodges or blocks the lift', () => {
  const tries = [DODGE, UP, BLOCK, press({ y: -1, dash: true }), press({ z: -1, dash: true })];
  for (const input of tries) {
    const match = duel('lift');
    const [, b] = match.fighters;
    tick(match, SUPER, input);
    until(match, () => b.state === 'dazed', IDLE_INPUT, input);
    assert.strictEqual(lost(b), SUPER_DAMAGE, JSON.stringify(input));
  }
});

test('a block tapped at the last moment does not parry the slam', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  catchThem(match);
  for (let i = 0; b.state === 'held'; i++) tick(match, IDLE_INPUT, press({ block: true, blockTap: i % 26 === 0 }));
  assert.deepStrictEqual([lost(b), a.state], [SUPER_DAMAGE, 'super']);

  // tapped on every tick that could be the last
  for (let lead = 0; lead < 8; lead++) {
    const late = duel('lift');
    catchThem(late);
    until(late, () => late.fighters[1].state !== 'held', IDLE_INPUT, press({ blockTap: late.tick % 30 === lead }));
    assert.strictEqual(lost(late.fighters[1]), SUPER_DAMAGE, `${lead}`);
  }
});

test('one who is flying from a blow is caught, one who is down as soon as they are up', () => {
  const flying = duel('lift');
  tick(flying, SUPER);
  until(flying, () => flying.fighters[0].stateTicks === HEAVE_AT - 1);
  enter(flying.fighters[1], 'launched');
  tick(flying);
  assert.strictEqual(flying.fighters[1].state, 'held');

  const down = duel('lift');
  const [, b] = down.fighters;
  tick(down, SUPER);
  until(down, () => down.fighters[0].stateTicks === HEAVE_AT - 1);
  enter(b, 'down');
  wait(down, 30);
  assert.strictEqual(b.health, MAX_HEALTH);
  until(down, () => b.state === 'dazed');
  assert.strictEqual(lost(b), SUPER_DAMAGE);
});

test('one who was dazed a moment ago is only staggered by the slam', () => {
  const match = duel('lift');
  const [, b] = match.fighters;
  b.dazeWait = 100 * SECOND;
  catchThem(match);
  until(match, () => b.state !== 'held');
  assert.deepStrictEqual([b.state, lost(b)], ['stunned', SUPER_DAMAGE]);
});

test('a lift that meets one in the middle of a combo does no more than the combo has left', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  a.combo = { hits: 3, damage: COMBO_DAMAGE - 6 };
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  enter(b, 'stunned');
  b.stun = 10 * SECOND;
  tick(match, SUPER);
  until(match, () => b.state === 'dazed');
  assert.ok(isNear(lost(b), 6), `${lost(b)}`);
});

test('the one slammed gets no tick of their own in between, to start a move under the blow', () => {
  const match = createMatch({
    keys: ['rajs', 'djox'], seed: 7, abilities: [abilitiesOf('lift'), { signature: 'barbell', super: 'none' }],
  });
  const [a, b] = match.fighters;
  a.energy = b.energy = MAX_ENERGY;
  catchThem(match);
  until(match, () => b.state !== 'held', IDLE_INPUT, press({ signature: true }));
  assert.deepStrictEqual([b.state, lost(b)], ['dazed', SUPER_DAMAGE]);
});

test('the caster lets the arena down and can follow up, and the third hit ends the daze', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  catchThem(match);
  until(match, () => a.state !== 'super');
  assert.strictEqual(b.state, 'dazed');
  for (let hit = 1; hit <= DAZE_HITS; hit++) {
    assert.strictEqual(b.state, 'dazed', `before hit ${hit}`);
    land(match, 0, {});
  }
  assert.strictEqual(b.state, 'launched');
});

test('a slide ends at the wall', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  a.pos.z = ARENA_RADIUS - 8;
  b.pos.z = ARENA_RADIUS - 3;
  tick(match, SUPER);
  const events = until(match, () => b.state === 'dazed');
  assert.strictEqual(count(events, 'slammed'), 1);
  assert.ok(b.pos.z <= ARENA_RADIUS + SLACK, `${b.pos.z}`);
  assert.strictEqual(lost(b), SUPER_DAMAGE);
});

test('one carried into a rock is put out of it when let go', () => {
  const rock = { pos: { x: 0, y: 0, z: 12 + SLIDE_LENGTH }, radius: 3, health: 100 };
  const match = duel('lift', { rocks: [rock] });
  const [, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => b.state === 'dazed');
  const gap = Math.hypot(b.pos.x - rock.pos.x, b.pos.y + BODY_RADIUS, b.pos.z - rock.pos.z);
  assert.ok(gap >= rock.radius + BODY_RADIUS - 0.05, `${gap}`);
});

test('the one held is always let go: the caster thrown, a knockout or the time running out', () => {
  const thrown = duel('lift', { height: 10 });
  catchThem(thrown);
  wait(thrown, 10);
  land(thrown, 1, { launch: 0.4 });
  tick(thrown);
  assert.deepStrictEqual([thrown.fighters[1].state, thrown.fighters[0].state], ['tumble', 'launched']);

  const beaten = duel('lift');
  beaten.fighters[1].health = 2;
  tick(beaten, SUPER);
  wait(beaten, HEAVE_AT + 5);
  assert.deepStrictEqual([beaten.fighters[1].state, beaten.result?.by], ['ko', 'ko']);

  const late = duel('lift');
  catchThem(late);
  late.timeLeft = 1;
  tick(late);
  assert.ok(late.result && late.fighters[1].state !== 'held', late.fighters[1].state);
});

test('one caught just before the arena comes down still slides to the end and is slammed', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => a.stateTicks === HEAVE_AT - 1);
  while (a.stateTicks < DROP_AT - 10) {
    enter(b, 'down');
    tick(match);
  }
  enter(b, 'idle');
  until(match, () => b.state === 'dazed');
  assert.strictEqual(lost(b), SUPER_DAMAGE);
  until(match, () => a.state !== 'super');
});

test('one knocked off the slide by another blow leaves the caster free soon after', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  catchThem(match);
  land(match, 0, { launch: 0.4 });
  assert.strictEqual(b.state, 'launched');
  wait(match, SETTLE_TICKS + 2);
  assert.deepStrictEqual([a.state, a.ability], ['idle', null]);
});

test('a jab does not stop the heave, a blow that launches does', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  land(match, 1, {});
  assert.strictEqual(a.state, 'super');
  land(match, 1, { launch: 0.4 });
  assert.strictEqual(a.state, 'launched');
  wait(match, 2 * SECOND);
  assert.strictEqual(b.health, MAX_HEALTH);
});

// ---------- the view ----------

const createLens = () => new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500);
const measureRoll = camera => new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y;

test('the view tips while the arena is up and comes level again', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  assert.strictEqual(findTilt(a), 0);
  until(match, () => a.stateTicks === HEAVE_AT);
  assert.ok(findTilt(a) > 0.1);
  assert.strictEqual(findTilt(b), 0);
  until(match, () => a.state !== 'super');
  assert.strictEqual(findTilt(a), 0);
});

test('a lift that catches nobody lets the arena down after 4 s', () => {
  const match = duel('lift');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  while (a.state === 'super') {
    if (a.stateTicks >= HEAVE_AT - 1 && a.stateTicks < DROP_AT) enter(b, 'down');
    tick(match);
    if (a.state === 'super') assert.strictEqual(findTilt(a) > 0, a.stateTicks >= HEAVE_AT && a.stateTicks < DROP_AT);
  }
  assert.strictEqual(b.health, MAX_HEALTH);
});

test('the camera rolls to the tilt asked for and back, and stays level with reduced motion', () => {
  const [me, them] = duel('lift').fighters;
  for (const still of [false, true]) {
    const camera = createLens(), chase = createChaseCamera(camera);
    chase.follow(me, them, 1, still);
    for (let i = 0; i < SECOND; i++) chase.follow(me, them, 1, still, 0.13);
    assert.ok(Math.abs(measureRoll(camera) - (still ? 0 : Math.sin(0.13))) < 0.005, `${still} ${measureRoll(camera)}`);
    for (let i = 0; i < SECOND; i++) chase.follow(me, them, 1, still);
    assert.ok(Math.abs(measureRoll(camera)) < 0.005);
  }
});

const HEADS = Object.freeze([new THREE.Vector3(100, 2, 0), new THREE.Vector3(200, 2, 0)]);
const NO_GLOWS = Object.freeze({ add() {} });

function listShown(object) {
  const shown = [];
  object.traverseVisible(node => { if (node.isMesh) shown.push(...listCopies(node)); });
  return shown;
}

function show(view, match, camera = createLens()) {
  const casters = match.fighters.filter(fighter => fighter.ability);
  view.show({ match, casters, heads: HEADS, glows: NO_GLOWS, camera, time: match.tick });
  return listShown(view.object);
}

test('the beer is drawn at its height, tints what is seen from under it, and goes with a rematch and on leaving', () => {
  const abilities = [abilitiesOf('flood'), abilitiesOf('flood')];
  const flight = createFlight(['djox', 'rajs'], () => 1, { abilities });
  flight.match.fighters[0].energy = MAX_ENERGY;
  const view = findLook('flood').create({});
  const scene = new THREE.Group();
  scene.add(view.object);
  advanceFlight(flight, SUPER, IDLE_INPUT);
  for (let i = 0; i < POUR_AT + RISE_TICKS; i++) advanceFlight(flight, IDLE_INPUT, IDLE_INPUT);

  const above = createLens(), under = createLens();
  above.position.set(0, DEPTH + 3, 0);
  under.position.set(0, 3, 0);
  const dry = show(view, flight.match, above);
  assert.ok(dry.some(mesh => Math.abs(mesh.position.y - DEPTH) < SLACK), 'no surface');
  assert.strictEqual(show(view, flight.match, under).length, dry.length + 1);

  restartFlight(flight);
  assert.deepStrictEqual(flight.match.things, []);
  assert.deepStrictEqual(show(view, flight.match, under), []);
  view.dispose();
  assert.strictEqual(scene.children.length, 0);
});

test('a rematch in the middle of a lift leaves no tilt, and leaving takes its view down', () => {
  const abilities = [abilitiesOf('lift'), abilitiesOf('lift')];
  const flight = createFlight(['djox', 'rajs'], () => 1, { abilities });
  flight.match.fighters[0].energy = MAX_ENERGY;
  const view = findLook('lift').create({});
  const scene = new THREE.Group();
  scene.add(view.object);
  advanceFlight(flight, SUPER, IDLE_INPUT);
  for (let i = 0; i < HEAVE_AT + 10; i++) advanceFlight(flight, IDLE_INPUT, IDLE_INPUT);
  assert.ok(findTilt(flight.match.fighters[0]) > 0);
  restartFlight(flight);
  assert.deepStrictEqual(flight.match.fighters.map(findTilt), [0, 0]);
  assert.ok(flight.match.fighters.every(fighter => fighter.state === 'idle'));
  view.dispose();
  assert.strictEqual(scene.children.length, 0);
});

// ---------- the computer ----------

// whether the computer, as the second fighter, climbs above the beer the first one pours
function climbsOut(seed) {
  const match = duel('flood');
  const [, b] = match.fighters;
  b.energy = 0;
  const cpu = createCpu(seed);
  step(match, [SUPER, cpu(match, 1)]);
  for (let i = 0; i < 5 * SECOND; i++) {
    step(match, [IDLE_INPUT, cpu(match, 1)]);
    if (b.pos.y >= DEPTH) return true;
  }
  return false;
}

test('the computer climbs out of a flood some of the time', () => {
  const climbs = Array.from({ length: 40 }, (_, seed) => climbsOut(seed + 1)).filter(Boolean).length;
  assert.ok(climbs >= 8, `climbed out ${climbs} times of 40`);
});

test('every move a fighter has, has rules of its own', () => {
  for (const { signature, superAbility } of CHARACTERS) {
    assert.ok(Object.hasOwn(ABILITY_RULES, signature), signature);
    assert.ok(Object.hasOwn(ABILITY_RULES, superAbility), superAbility);
  }
});

const keyOf = ({ head }) => head.replace('.png', '');

// a match of two computers, with what their supers draw shown as it goes; true once the first has cast its own
function castsSuper(seed, pair, views) {
  const match = createMatch({
    keys: pair.map(keyOf), seed, arena: { rocks: scatterRocks(seed) }, abilities: listAbilities(pair),
  });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  const camera = createLens();
  let isCast = false;
  while (!match.result) {
    step(match, match.fighters.map((fighter, i) => cpus[i](match, i)));
    isCast ||= match.fighters[0].ability?.slot === 'super';
    if (isCast) views.show({ match, fighters: match.fighters, heads: HEADS, glows: NO_GLOWS, camera, time: match.tick });
  }
  return isCast;
}

test('a computer casts the super of every fighter in the roster in a match, without error', () => {
  CHARACTERS.forEach((character, i) => {
    const pair = [character, CHARACTERS[(i + 5) % CHARACTERS.length]];
    const views = createAbilityViews(listAbilities(pair).flatMap(moves => [moves.signature, moves.super]));
    let seed = 1;
    while (!castsSuper(seed, pair, views)) assert.ok(++seed <= 12, `${character.superAbility} was never cast`);
    views.dispose();
  });
});
