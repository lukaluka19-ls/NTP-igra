import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createCueQueue } from '../../src/tenkaichi/scenes/cues.js';
import { END_TICKS, advanceFlight, createFlight, hasEnded, pilotFlight, restartFlight } from '../../src/tenkaichi/scenes/flight.js';
import { DOUBLE_TAP_TICKS, PAD_BUTTONS } from '../../src/tenkaichi/input/bindings.js';
import { createInputReader } from '../../src/tenkaichi/input/readInput.js';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, SHOTS } from '../../src/tenkaichi/sim/moves.js';
import { STATES } from '../../src/tenkaichi/sim/states.js';
import { createEffects } from '../../src/tenkaichi/view/effects/effects.js';
import { createRockCover } from '../../src/tenkaichi/view/arenas/rockCover.js';
import { createDomeCover } from '../../src/tenkaichi/view/arenas/domeCover.js';
import { GLOW_CAPACITY, createGlows } from '../../src/tenkaichi/view/effects/glows.js';
import { isHiding } from '../../src/tenkaichi/view/arenas/rockViews.js';
import { BURSTS, SPARK_CAPACITY, createSparks, pickBurst } from '../../src/tenkaichi/view/effects/sparks.js';

const KEYS = ['djox', 'rajs'];
const press = changes => ({ ...IDLE_INPUT, ...changes });
const typesOf = cues => cues.map(cue => cue.type);

// two fighters in reach of each other, with a queue collecting what happens to them
function startClose() {
  const match = createMatch({ keys: KEYS, seed: 1 });
  const [a, b] = match.fighters;
  Object.assign(a.pos, { z: 0 });
  Object.assign(b.pos, { z: 1.2 });
  const queue = createCueQueue(match);
  const tick = (first = IDLE_INPUT, second = IDLE_INPUT) => {
    step(match, [first, second]);
    queue.collect(match);
  };
  return { match, queue, tick };
}

test('two sim steps before one drawing keep both hits', () => {
  const { match, queue, tick } = startClose();
  const [a, b] = match.fighters;
  // the second fighter's jab is one tick behind the first's, so the hits are a tick apart
  startAttack(a, 'attack', 'jab');
  a.attack.tick = MOVES.jab.startup - 1;
  startAttack(b, 'attack', 'jab');
  b.attack.tick = MOVES.jab.startup - 2;
  b.pos.z = 1.2;
  tick();
  const first = match.events.filter(event => event.type === 'hit').map(event => event.fighter);
  // hit by it, the second fighter lost their own blow; give them one that lands on the next tick
  startAttack(b, 'attack', 'jab');
  b.attack.tick = MOVES.jab.startup - 1;
  tick();
  const hits = queue.take().filter(cue => cue.type === 'hit').map(cue => cue.fighter);
  assert.deepStrictEqual(first, [1]);
  assert.deepStrictEqual(hits, [1, 0]);
  assert.deepStrictEqual(queue.take(), []);
});

test('a state begun is told once, also when it is over before the drawing', () => {
  const { queue, tick } = startClose();
  tick(press({ melee: true }));
  for (let i = 0; i < 40; i++) tick();
  const begun = queue.take().filter(cue => cue.type === 'began' && cue.fighter === 0).map(cue => cue.state);
  assert.deepStrictEqual(begun, ['attack', 'idle']);
});

test('a drink that goes down is told as healed, and charging is told while it goes on', () => {
  const { match, queue, tick } = startClose();
  match.fighters[0].health = 50;
  tick(press({ heal: true }));
  for (let i = 0; i < 70; i++) tick();
  assert.strictEqual(typesOf(queue.take()).filter(type => type === 'healed').length, 1);
  for (let i = 0; i < 61; i++) tick(press({ charge: true }));
  assert.strictEqual(typesOf(queue.take()).filter(type => type === 'charging').length, 3);
});

test('charging goes quiet once the match has its result', () => {
  const { match, queue, tick } = startClose();
  const charge = press({ charge: true });
  for (let i = 0; i < 20; i++) tick(charge);
  // the result falls on the very tick a charging cue is due, and the winner stays in that state
  match.fighters[1].health = 0;
  for (let i = 0; i < 100; i++) tick(charge);
  assert.strictEqual(typesOf(queue.take()).filter(type => type === 'charging').length, 1);
});

test('a shot tells which one it is', () => {
  const { match, queue, tick } = startClose();
  match.fighters[0].energy = 50;
  tick(press({ shot: true }));
  for (let i = 0; i < SHOTS.smallShot.startup + 2; i++) tick();
  assert.strictEqual(queue.take().find(cue => cue.type === 'shot').name, 'smallShot');
});

const run = (flight, ticks) => {
  for (let i = 0; i < ticks; i++) advanceFlight(flight, IDLE_INPUT);
};

test('the result stands until another match is asked for, and counts as ended after a moment', () => {
  const flight = createFlight(KEYS);
  const first = flight.match;
  first.fighters[1].health = 0;
  run(flight, END_TICKS - 1);
  assert.strictEqual(hasEnded(flight), false);
  run(flight, 1);
  assert.strictEqual(hasEnded(flight), true);
  run(flight, 10 * END_TICKS);
  assert.strictEqual(flight.match, first);
  assert.strictEqual(first.result.winner, 0);
});

test('another match has a new seed and new rocks, and nothing of the last one', () => {
  let seed = 0;
  const flight = createFlight(KEYS, () => ++seed);
  const first = flight.match;
  assert.ok(first.arena.rocks.length > 0);
  Object.assign(first.fighters[0], { health: 20, energy: 80, guard: 10, healUsed: true });
  first.fighters[1].health = 0;
  first.arena.rocks[0].health = 0;
  run(flight, END_TICKS);
  flight.paused = true;
  flight.cues.take();
  restartFlight(flight);
  assert.deepStrictEqual([flight.match.seed, flight.match.tick, flight.match.result, flight.match.shots], [2, 0, null, []]);
  assert.strictEqual(flight.match.timeLeft, createMatch({ keys: KEYS, seed: 2 }).timeLeft);
  assert.deepStrictEqual(flight.match.fighters, createMatch({ keys: KEYS, seed: 2 }).fighters);
  assert.ok(flight.match.arena.rocks.every(rock => rock.health > 0));
  assert.notDeepStrictEqual(flight.match.arena.rocks, first.arena.rocks);
  assert.deepStrictEqual([flight.paused, flight.overTicks, hasEnded(flight)], [false, 0, false]);
  assert.deepStrictEqual(typesOf(flight.cues.take()), ['newMatch']);
  assert.strictEqual(flight.tick, END_TICKS);
  run(flight, 1);
  assert.deepStrictEqual([flight.match.tick, flight.overTicks], [1, 0]);
});

test('how the match ended is told once, with whether the winner was never hurt', () => {
  const tellsOf = prepare => {
    const flight = createFlight(KEYS);
    prepare(flight.match);
    run(flight, 3);
    return flight.cues.take().filter(cue => cue.type === 'over');
  };
  assert.deepStrictEqual(tellsOf(match => { match.fighters[1].health = 0; }), [{ type: 'over', by: 'ko', perfect: true }]);
  const worn = tellsOf(match => Object.assign(match, { timeLeft: 1 }).fighters.forEach((fighter, i) => { fighter.health -= i + 1; }));
  assert.deepStrictEqual(worn, [{ type: 'over', by: 'time', perfect: false }]);
});

test('without a way to pick seeds every match is the same, as for the benchmark', () => {
  const [a, b] = [createFlight(KEYS), createFlight(KEYS)];
  assert.deepStrictEqual(a.match, b.match);
});

function startPiloting() {
  const flight = createFlight(KEYS, undefined, { isTraining: true });
  const readInput = createInputReader();
  const pad = { index: 0, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  const pilot = ({ held = {}, pressed = {}, isStalled = false } = {}) =>
    pilotFlight(flight, () => readInput(held, pressed, pad), isStalled);
  return { pad, pilot, player: flight.match.fighters[0] };
}

test('a pad button pressed while the flight stood still is not taken for new when it moves on', () => {
  const { pad, pilot, player } = startPiloting();
  pilot();
  pad.buttons[PAD_BUTTONS.melee].pressed = true;
  pilot({ isStalled: true });
  pilot();
  assert.strictEqual(player.state, 'idle');
});

test('two taps with a standstill between them are no double tap', () => {
  const { pilot, player } = startPiloting();
  const tap = { held: { KeyW: true }, pressed: { KeyW: true } };
  pilot(tap);
  for (let i = 0; i < DOUBLE_TAP_TICKS; i++) pilot({ isStalled: true });
  pilot(tap);
  assert.strictEqual(player.state, 'run');
});

test('a rock hides a fighter only when it is between them and the eye', () => {
  const rock = { pos: { x: 0, y: 0, z: 0 }, radius: 3 };
  const at = z => ({ pos: { x: 0, y: 0, z } });
  const eye = { x: 0, y: 2.5, z: -10 };
  assert.strictEqual(isHiding(eye, at(5), rock), true);
  assert.strictEqual(isHiding(eye, at(-5), rock), false);
  assert.strictEqual(isHiding({ x: 12, y: 2.5, z: 5 }, at(5), rock), false);
  assert.strictEqual(isHiding({ x: 0, y: 30, z: -2 }, at(4), rock), false);
  assert.strictEqual(isHiding({ x: 0, y: 1, z: 0 }, at(8), rock), true);
});

test('the glow pool takes no more than it holds and starts over for each drawing', () => {
  const glows = createGlows();
  glows.begin();
  for (let i = 0; i < GLOW_CAPACITY + 20; i++) glows.add(i, 0, 0, [1, 1, 1], 1, 1);
  glows.end();
  assert.strictEqual(glows.object.geometry.drawRange.count, GLOW_CAPACITY);
  glows.begin();
  glows.end();
  assert.strictEqual(glows.object.geometry.drawRange.count, 0);
  glows.dispose();
});

test('sparks burn out, and many bursts at once reuse the same ones', () => {
  const sparks = createSparks();
  let drawn = 0;
  const glows = { add: () => drawn++ };
  const draw = ticks => {
    drawn = 0;
    sparks.draw(glows, ticks);
    return drawn;
  };
  for (let i = 0; i < 20; i++) sparks.burstAt({ x: 0, y: 1, z: 0 }, BURSTS.ko);
  assert.strictEqual(draw(1), SPARK_CAPACITY);
  assert.strictEqual(draw(60), 0);
  sparks.burstAt({ x: 0, y: 1, z: 0 }, BURSTS.hit);
  sparks.clear();
  assert.strictEqual(draw(1), 0);
});

test('a big shot that dies out bursts bigger than a small one, and what has no burst makes none', () => {
  assert.strictEqual(pickBurst({ type: 'fizzle', name: 'bigShot' }), BURSTS.bigFizzle);
  assert.strictEqual(pickBurst({ type: 'fizzle', name: 'smallShot' }), BURSTS.fizzle);
  assert.strictEqual(pickBurst({ type: 'began' }), undefined);
});

const pictures = () => ({ color: new THREE.Texture(), normal: new THREE.Texture() });

function createStage(cover = createRockCover(pictures())) {
  const effects = createEffects(cover);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500);
  camera.position.set(0, 4, -20);
  const show = (match, cues = []) => effects.show({ match, cues, ticks: 1, time: match.tick, camera });
  const points = effects.object.children.find(child => child.isPoints);
  const countGlows = () => points.geometry.drawRange.count;
  return { effects, show, countGlows };
}

test('charging, gathering a shot, shots and hits glow, and standing does not', () => {
  const { show, countGlows } = createStage();
  const match = createMatch({ keys: KEYS, seed: 1 });
  show(match);
  assert.strictEqual(countGlows(), 0);
  for (const state of ['charge', 'drink', 'shotAim', 'shotCharge', 'smashCharge', 'stunned', 'dazed']) {
    enter(match.fighters[0], state);
    show(match);
    assert.ok(countGlows() > 0, state);
  }
  enter(match.fighters[0], 'idle');
  match.shots = [{ owner: 0, name: 'bigShot', pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0.3 }, age: 20 }];
  show(match);
  assert.ok(countGlows() > 1, 'an orb and its trail');
  match.shots = [];
  show(match, [{ type: 'hit', fighter: 1, pos: { x: 0, y: 1, z: 8 } }]);
  assert.ok(countGlows() > 0);
});

test('once the fight is over, no one left standing glows or holds a shield', () => {
  const { effects, show, countGlows } = createStage();
  const match = createMatch({ keys: KEYS, seed: 1 });
  match.result = { winner: 0, by: 'time' };
  for (const state of ['charge', 'drink', 'shotAim', 'shotCharge', 'smashCharge', 'chase', 'stunned', 'dazed', 'block']) {
    enter(match.fighters[0], state);
    match.fighters[0].vel.z = 0.5;
    show(match);
    const shields = effects.object.children.filter(child => child.isMesh && child.visible);
    assert.deepStrictEqual([countGlows(), shields.length], [0, 0], state);
  }
  effects.dispose();
});

test('every state can be shown, a blocking fighter holds a shield, and rocks break into pieces', () => {
  const { effects, show } = createStage();
  const match = createMatch({ keys: KEYS, seed: 1, arena: { rocks: [{ pos: { x: 5, y: 0, z: 0 }, radius: 3, health: 100 }] } });
  const shields = () => effects.object.children.filter(child => child.isMesh && child.visible);
  for (const state of Object.keys(STATES)) {
    enter(match.fighters[0], state);
    show(match);
    assert.strictEqual(shields().length, state === 'block' ? 1 : 0, state);
  }
  const [solid, , pieces] = effects.object.children[0].children;
  const sizeOf = (mesh, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return new THREE.Vector3().setFromMatrixScale(matrix).x;
  };
  assert.deepStrictEqual([solid.count, sizeOf(solid, 0), pieces.visible], [1, 3, false]);
  match.arena.rocks[0].health = 0;
  show(match, [{ type: 'rockBroken', rock: 0, pos: { x: 5, y: 0, z: 0 } }]);
  assert.deepStrictEqual([sizeOf(solid, 0), pieces.visible], [0, true]);
  show(match, [{ type: 'newMatch' }]);
  assert.strictEqual(pieces.visible, false);
  effects.dispose();
});

test('broken cover bursts in the colours of its arena, where it has its own', () => {
  const cover = createDomeCover();
  const { effects, show, countGlows } = createStage(cover);
  const match = createMatch({ keys: KEYS, seed: 1, arena: { rocks: [{ pos: { x: 5, y: 0, z: 0 }, radius: 3, health: 0 }] } });
  show(match, [{ type: 'rockBroken', rock: 0, pos: { x: 5, y: 0, z: 0 } }]);
  assert.strictEqual(countGlows(), cover.burst.count + 1);    // the spray and its flash
  effects.dispose();
});
