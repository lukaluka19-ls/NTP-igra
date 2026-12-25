import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { createCueQueue } from '../../src/tenkaichi/scenes/cues.js';
import { createMatch } from '../../src/tenkaichi/sim/match.js';
import { MATCH_TICKS, MAX_HEALTH } from '../../src/tenkaichi/sim/tuning.js';
import { LINES, createAnnouncer } from '../../src/tenkaichi/view/hud/announcer.js';
import { createDomeCover } from '../../src/tenkaichi/view/arenas/domeCover.js';
import { QUAD_CAPACITY, SHAPES, createBillboards } from '../../src/tenkaichi/view/effects/billboards.js';
import { createChaseCamera } from '../../src/tenkaichi/view/camera/chaseCamera.js';
import { createEffects } from '../../src/tenkaichi/view/effects/effects.js';
import { createHitStop } from '../../src/tenkaichi/view/effects/hitStop.js';
import { IMPACT_CAPACITY, createImpacts } from '../../src/tenkaichi/view/effects/impacts.js';
import { measureTrail } from '../../src/tenkaichi/view/effects/trails.js';
import { createWake } from '../../src/tenkaichi/view/effects/wake.js';

const at = (x, y, z) => ({ x, y, z });
const typesOf = cues => cues.map(cue => cue.type);

// stands in for the billboards and keeps what was drawn
function createSheetOfQuads() {
  const drawn = [];
  return { drawn, add: kind => drawn.push(kind) - 1, aim() {} };
}

function draw(impacts, ticks) {
  const quads = createSheetOfQuads();
  impacts.draw(quads, ticks);
  return quads.drawn;
}

const listFooting = cues => typesOf(cues).filter(type => ['crashed', 'landed', 'tookOff'].includes(type));

// moves the first fighter from one footing to the next and returns what was told of it
function tellFooting(before, after) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1 });
  const [fighter] = match.fighters;
  const stand = ({ state, height, rise }) => {
    fighter.state = state;
    fighter.pos.y = height;
    fighter.vel.y = rise;
  };
  stand(before);
  const queue = createCueQueue(match);
  stand(after);
  queue.collect(match);
  return listFooting(queue.take());
}

test('a body leaving or meeting the ground is told by how it does so', () => {
  const grounded = state => ({ state, height: 0, rise: 0 });
  assert.deepStrictEqual(tellFooting({ state: 'launched', height: 0.4, rise: -0.3 }, grounded('down')), ['crashed']);
  assert.deepStrictEqual(tellFooting({ state: 'idle', height: 0.4, rise: -0.2 }, grounded('idle')), ['landed']);
  assert.deepStrictEqual(tellFooting({ state: 'idle', height: 0.01, rise: -0.001 }, grounded('idle')), []);
  assert.deepStrictEqual(tellFooting(grounded('idle'), { state: 'idle', height: 0.2, rise: 0.2 }), ['tookOff']);
  assert.deepStrictEqual(tellFooting(grounded('idle'), grounded('idle')), []);
});

test('what a blow throws up is gone once its time is over', () => {
  const impacts = createImpacts();
  impacts.react({ type: 'hit', pos: at(0, 1, 0) }, at(0, 1, 0));
  assert.ok(draw(impacts, 1).length > 0);
  assert.deepStrictEqual(draw(impacts, 600), []);
});

test('only a crash into the ground itself leaves a scorch mark', () => {
  const onGround = createImpacts(), onRock = createImpacts();
  onGround.react({ type: 'crashed', pos: at(0, 1, 0), ground: 0 }, at(0, 1, 0));
  onRock.react({ type: 'crashed', pos: at(0, 3, 0), ground: 2 }, at(0, 3, 0));
  assert.ok(draw(onGround, 1).includes(SHAPES.scorch));
  assert.deepStrictEqual(draw(onRock, 1), []);
});

test('the pools of impacts and of quads never grow past their size', () => {
  const impacts = createImpacts();
  for (let i = 0; i < 40; i++) impacts.react({ type: 'ko', pos: at(0, 1, 0) }, at(0, 1, 0));
  assert.ok(draw(impacts, 13).length <= IMPACT_CAPACITY);
  const quads = createBillboards();
  quads.begin();
  const places = Array.from({ length: QUAD_CAPACITY + 1 }, () => quads.add(SHAPES.puff, 0, 0, 0, 1, 1, [1, 1, 1], 1));
  quads.end();
  assert.strictEqual(places.at(-1), -1);
  assert.strictEqual(quads.object.geometry.instanceCount, QUAD_CAPACITY);
});

test('speed lines are left out with reduced motion', () => {
  const dasher = { state: 'dash', pos: at(0, 5, 0), vel: at(0, 0, 0.4) };
  const countLines = still => {
    let lines = 0;
    const wake = createWake({ spawnSpeedLine: () => lines++, spawnPuff() {} });
    wake.stir(dasher, 10, 1, still);
    return lines;
  };
  assert.deepStrictEqual([countLines(false), countLines(true)], [1, 0]);
});

test('a trail is left by a dash and a flung body, not by one standing', () => {
  const moving = (state, speed) => ({ state, pos: at(0, 0, 0), vel: at(0, 0, speed) });
  assert.strictEqual(measureTrail(moving('dash', 0.4)), 1);
  assert.ok(measureTrail(moving('launched', 0.6)) > 0);
  assert.strictEqual(measureTrail(moving('idle', 0)), 0);
});

const standing = apart => [{ team: 0, target: 1, pos: at(0, 0, 0) }, { team: 1, target: 0, pos: at(0, 0, apart) }];

// ticks each fighter's animation moves on over so many drawings of one tick each
const animate = (hitStop, drawings, still = false) => Array.from({ length: drawings },
  () => [hitStop.take(0, 1, still).ticks, hitStop.take(1, 1, still).ticks]);

test('a blow from near holds both poses, the one hit moved into their reaction first', () => {
  const hitStop = createHitStop();
  hitStop.note({ type: 'hit', fighter: 1 }, standing(1));
  const [first, second, ...rest] = animate(hitStop, 8);
  assert.ok(first[1] > 1, 'the one hit is moved on first');
  assert.deepStrictEqual(second, [0, 0]);
  assert.deepStrictEqual(rest.at(-1), [1, 1]);
});

test('a blow from far leaves the one who threw it moving', () => {
  const hitStop = createHitStop();
  hitStop.note({ type: 'hit', fighter: 1 }, standing(12));
  assert.deepStrictEqual(animate(hitStop, 3).map(([thrower]) => thrower), [1, 1, 1]);
});

test('with reduced motion the one hit neither shudders nor flashes', () => {
  const moved = createHitStop(), calm = createHitStop();
  for (const hitStop of [moved, calm]) hitStop.note({ type: 'launched', fighter: 0 }, standing(1));
  const shaken = moved.take(0, 1, false);
  assert.ok(shaken.shudder !== 0 && shaken.light !== null);
  assert.deepStrictEqual({ ...calm.take(0, 1, true), ticks: 0 }, { ticks: 0, shudder: 0, light: null });
});

test('a heavy blow punches the camera in for a moment, and not with reduced motion', () => {
  const zoomAfter = (still, ticks) => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1500);
    const chase = createChaseCamera(camera);
    chase.react({ type: 'launched' });
    chase.follow({ pos: at(0, 0, 0), yaw: 0 }, { pos: at(0, 0, 8), yaw: 0 }, ticks, still);
    return camera.zoom;
  };
  assert.ok(zoomAfter(false, 1) > 1);
  assert.strictEqual(zoomAfter(false, 120), 1);
  assert.strictEqual(zoomAfter(true, 1), 1);
});

test('the effects take the end of a match, which happens nowhere', () => {
  const effects = createEffects(createDomeCover());
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1 });
  const camera = new THREE.PerspectiveCamera();
  const heads = [new THREE.Vector3(), new THREE.Vector3()];
  effects.show({ match, cues: [{ type: 'over', by: 'ko' }], ticks: 1, time: 1, camera, heads, still: false });
});

const createFight = changes => ({
  tick: 1, result: null, timeLeft: MATCH_TICKS, isTraining: false,
  fighters: [0, 1].map(team => ({ team, health: MAX_HEALTH, combo: { hits: 0 } })), ...changes,
});

// an announcer that has already opened the fight
function startAnnouncing(changes) {
  const fight = createFight(changes), announcer = createAnnouncer();
  announcer.follow(fight, [], 1);
  const say = (cues = [], ticks = 1) => announcer.follow(fight, cues, ticks);
  return { fight, say };
}

const hit = Object.freeze({ type: 'hit', fighter: 1 });

test('the announcer opens the fight once it runs, and calls the first hit only', () => {
  const announcer = createAnnouncer(), fight = createFight({ tick: 0 });
  assert.strictEqual(announcer.follow(fight, [], 0).shown, null);
  fight.tick = 1;
  assert.strictEqual(announcer.follow(fight, [], 1).shown.line, LINES.fight);
  assert.strictEqual(announcer.follow(fight, [hit], 1).spoken, LINES.firstHit);
  assert.strictEqual(announcer.follow(fight, [hit], 1).spoken, null);
});

test('a long combo is praised once it is over', () => {
  const { fight, say } = startAnnouncing();
  fight.fighters[1].combo.hits = 10;
  assert.strictEqual(say().spoken, null);
  fight.fighters[1].combo.hits = 0;
  assert.strictEqual(say().spoken, LINES.brutal);
});

test('low health and the last half minute are each announced once', () => {
  const { fight, say } = startAnnouncing();
  fight.fighters[0].health = MAX_HEALTH / 5;
  assert.strictEqual(say().spoken, LINES.danger);
  assert.strictEqual(say().spoken, null);
  fight.timeLeft = 29 * 60;
  assert.strictEqual(say().spoken, LINES.closing);
  assert.strictEqual(say().spoken, null);
});

test('in training only the blocking is remarked on', () => {
  const { fight, say } = startAnnouncing({ isTraining: true });
  fight.fighters[0].health = 1;
  assert.strictEqual(say([hit]).spoken, null);
  assert.strictEqual(say([{ type: 'guardBroken', fighter: 0 }]).spoken, LINES.guardBroken);
});

test('the announcer does not cut short the call of a move, and says nothing once it is over', () => {
  const { fight, say } = startAnnouncing();
  const called = say([{ type: 'began', state: 'super' }, hit]);
  assert.deepStrictEqual([called.shown.line, called.spoken], [LINES.firstHit, null]);
  fight.result = { winner: 0, by: 'ko' };
  assert.deepStrictEqual(say([{ type: 'guardBroken', fighter: 0 }], 200), { shown: null, spoken: null });
});

test('a restart right after the call of a move still opens the fight aloud', () => {
  const announcer = createAnnouncer(), fight = createFight();
  announcer.follow(fight, [{ type: 'began', state: 'super' }], 1);
  assert.strictEqual(announcer.follow(createFight(), [], 1).spoken, LINES.fight);
});
