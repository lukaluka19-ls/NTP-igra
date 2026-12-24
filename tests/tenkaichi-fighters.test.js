import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { IDLE_INPUT } from '../src/tenkaichi/sim/input.js';
import { createFighter, enter, startAttack } from '../src/tenkaichi/sim/fighter.js';
import { createMatch, step } from '../src/tenkaichi/sim/match.js';
import { MOVES } from '../src/tenkaichi/sim/moves.js';
import { STATES } from '../src/tenkaichi/sim/states.js';
import { advanceFlight, createFlight, pickFighters } from '../src/tenkaichi/scenes/flight.js';
import { createFighterView, listFighterFiles } from '../src/tenkaichi/view/fighterView.js';
import { createLean } from '../src/tenkaichi/view/lean.js';

const roster = [{ key: 'djox', head: 'djox.png' }, { key: 'rajs', head: 'rajs.png' }, { key: 'neven' }];
const keysOf = fighters => fighters.map(fighter => fighter.key);

test('the address picks your fighter, djox when it names none; the opponent is rajs', () => {
  assert.deepStrictEqual(keysOf(pickFighters('neven', roster)), ['neven', 'rajs']);
  assert.deepStrictEqual(keysOf(pickFighters('', roster)), ['djox', 'rajs']);
  assert.deepStrictEqual(keysOf(pickFighters('nobody', roster)), ['djox', 'rajs']);
});

test('the stand-in opponent stays where it is and faces you while you move round it', () => {
  const flight = createFlight(['djox', 'rajs']);
  const [player, opponent] = flight.match.fighters;
  const stood = { ...opponent.pos };
  for (let i = 0; i < 120; i++) advanceFlight(flight, { ...IDLE_INPUT, x: 1 });
  assert.deepStrictEqual(opponent.pos, stood);
  const towards = Math.atan2(player.pos.x - stood.x, player.pos.z - stood.z);
  assert.ok(Math.cos(opponent.yaw - towards) > 0.999, `faces ${opponent.yaw}, you are at ${towards}`);
});

test('a paused flight stands still and carries on when resumed', () => {
  const flight = createFlight(['djox', 'rajs']);
  flight.paused = true;
  const before = structuredClone(flight.match);
  advanceFlight(flight, { ...IDLE_INPUT, z: 1 });
  assert.deepStrictEqual(flight.match, before);
  flight.paused = false;
  advanceFlight(flight, { ...IDLE_INPUT, z: 1 });
  assert.strictEqual(flight.match.tick, 1);
});

test('both bodies and only the heads that exist are loaded', () => {
  assert.deepStrictEqual(listFighterFiles([roster[0], roster[2]]), {
    anims: 'anims.glb',
    Sports_Male_04: 'fighters/Sports_Male_04.glb',
    'head:djox': 'images/heads/djox.png',
    Male_Adult_08: 'fighters/Male_Adult_08.glb',
  });
});

const DEGREE = Math.PI / 180;

// a fighter of the sim in the air, moving as asked for long enough for the lean to settle
function settleLean({ input = {}, height = 5, seconds = 2 } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1 });
  const [player, opponent] = match.fighters;
  player.pos.y = height;
  opponent.pos.y = height;    // level, so that forward does not dive or climb towards them
  const easeLean = createLean();
  let lean;
  for (let i = 0; i < seconds * 60; i++) {
    step(match, [{ ...IDLE_INPUT, ...input }, IDLE_INPUT]);
    lean = easeLean(player, 1 / 60);
  }
  return { pitch: lean.pitch / DEGREE, roll: lean.roll / DEGREE };
}

test('a body hovering or on the ground stays upright, also while rising or diving', () => {
  const upright = { pitch: 0, roll: 0 };
  assert.deepStrictEqual(settleLean(), upright);
  assert.deepStrictEqual(settleLean({ input: { z: 1 }, height: 0 }), upright);
  assert.deepStrictEqual(settleLean({ input: { y: 1 }, seconds: 0.5 }), upright);
  assert.deepStrictEqual(settleLean({ input: { y: -1 }, seconds: 0.5 }), upright);
});

test('a flying body leans the way it goes, and further in a dash', () => {
  const near = (value, wanted) => Math.abs(value - wanted) < 0.5;
  assert.ok(near(settleLean({ input: { z: 1 }, seconds: 1 }).pitch, 20));
  assert.ok(near(settleLean({ input: { z: -1 } }).pitch, -20));
  assert.ok(near(settleLean({ input: { x: 1 } }).roll, 20));
  assert.ok(near(settleLean({ input: { x: -1 } }).roll, -20));
  const dash = settleLean({ input: { z: 1, dash: true }, seconds: 0.4 }).pitch;
  assert.ok(dash > 40 && dash <= 50, `dash leans ${dash}`);
});

test('a lean never passes 50 degrees, not even dashing both ways at once', () => {
  const { pitch, roll } = settleLean({ input: { x: 1, z: 1, dash: true }, seconds: 0.4 });
  assert.ok(pitch > 20 && roll > 20);
  assert.ok(Math.hypot(pitch, roll) <= 50);
});

test('the lean eases in and out instead of jumping', () => {
  const easeLean = createLean();
  const flying = { pos: { y: 5 }, yaw: 0, vel: { x: 0, y: 0, z: 9 / 60 } };
  const first = easeLean(flying, 1 / 60).pitch;
  assert.ok(first > 0 && first < 5 * DEGREE);
  assert.strictEqual(easeLean(flying, 0).pitch, first);
});

test('a leaning body pivots at the hips and its blob shadow stays under the fighter', () => {
  const view = createFighterView(createStandIn(), { key: 'neven' });
  const fighter = { pos: { x: 0, y: 5, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: 9 / 60 }, state: 'fly' };
  view.show(fighter, 120);
  view.object.updateMatrixWorld(true);
  const [pivot, shadow] = view.object.children;
  const feet = pivot.children[0].getWorldPosition(new THREE.Vector3());
  assert.ok(feet.z < -0.3 && feet.y > 5, `feet at ${feet.toArray()}`);
  assert.deepStrictEqual([shadow.position.x, shadow.position.z], [0, 0]);
});

// a body of one bone, and clips that each hold it at their own height; fly rises from 4 to 8 in a second
function createStandIn() {
  const bone = new THREE.Bone();
  bone.name = 'Bip01_Head';
  const scene = new THREE.Group();
  scene.add(bone);
  const clip = (name, from, to = from) =>
    new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('Bip01_Head.position', [0, 1], [0, from, 0, 0, to, 0])]);
  const animations = [clip('idle', 1), clip('run', 2), clip('hover', 3), clip('fly', 4, 8), clip('punch', 0, 10)];
  return { anims: { animations }, Male_Adult_08: { scene } };
}

function watchFighter(state) {
  const view = createFighterView(createStandIn(), { key: 'neven' });
  const bone = view.object.getObjectByName('Bip01_Head');
  const show = ticks => {
    view.show({ pos: { x: 0, y: 0, z: 0 }, yaw: 0, state }, ticks);
    return bone.position.y;
  };
  return { show, change: next => { state = next; } };
}

test('a new state fades its clip in over 0.15 seconds', () => {
  const fighter = watchFighter('idle');
  assert.strictEqual(fighter.show(6), 1);
  fighter.change('run');
  const midway = fighter.show(4);
  assert.ok(midway > 1.2 && midway < 1.8, `midway at ${midway}`);
  assert.strictEqual(fighter.show(12), 2);
});

test('a dash plays the flying clip at the pace of flight', () => {
  const measureRise = state => {
    const fighter = watchFighter(state);
    const afterFade = fighter.show(18);
    return fighter.show(6) - afterFade;
  };
  assert.ok(Math.abs(measureRise('fly') - 0.4) < 0.01);
  assert.ok(Math.abs(measureRise('dash') - 0.4) < 0.01);
});

// the blow each attack state is in
const BLOWS = { attack: 'jab', smash: 'smash', shoot: 'smallShot' };

function fighterIn(state) {
  const fighter = createFighter('neven', 0, 0);
  if (BLOWS[state]) startAttack(fighter, state, BLOWS[state]);
  else enter(fighter, state);
  return fighter;
}

test('every state of the sim shows on a body, on the ground and in the air', () => {
  const view = createFighterView(createStandIn(), { key: 'neven' });
  for (const state of Object.keys(STATES)) {
    for (const height of [0, 3]) {
      const fighter = fighterIn(state);
      fighter.pos.y = height;
      view.show(fighter, 30);
      view.object.updateMatrixWorld(true);
      const spot = view.object.getObjectByName('Bip01_Head').getWorldPosition(new THREE.Vector3());
      assert.ok(spot.toArray().every(Number.isFinite), `${state}: ${spot.toArray()}`);
    }
  }
});

// the stand-in punch clip goes from 0 to 10, so the bone's height tells how far into it a body is
function showBlow(name, tick) {
  const view = createFighterView(createStandIn(), { key: 'neven' });
  const fighter = createFighter('neven', 0, 0);
  startAttack(fighter, 'attack', name);
  fighter.attack.tick = tick;
  view.show(fighter, 6);
  return view.object.getObjectByName('Bip01_Head').position.y;
}

test('the punch arm is out while the blow can land, and a second jab starts it again', () => {
  for (const name of ['jab', 'kick']) {
    const { startup } = MOVES[name];
    assert.ok(showBlow(name, 0) < 2, `${name} begins at ${showBlow(name, 0)}`);
    assert.ok(Math.abs(showBlow(name, startup) - 4.5) < 0.01, `${name} lands at ${showBlow(name, startup)}`);
  }
  assert.strictEqual(showBlow('jab', 0), showBlow('cross', 0));
});

test('a knocked down body lies on its back near the ground', () => {
  const view = createFighterView(createStandIn(), { key: 'neven' });
  view.show(fighterIn('down'), 60);
  view.object.updateMatrixWorld(true);
  const [pivot] = view.object.children;
  const feet = pivot.children[0].getWorldPosition(new THREE.Vector3());
  assert.ok(feet.y < 0.3 && feet.z > 0.9, `feet end at ${feet.toArray()}`);
});
