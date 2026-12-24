import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { IDLE_INPUT } from '../src/tenkaichi/sim/input.js';
import { advanceFlight, createFlight, pickFighters } from '../src/tenkaichi/scenes/flight.js';
import { createFighterView, listFighterFiles } from '../src/tenkaichi/view/fighterView.js';

const roster = [{ key: 'djox', head: 'djox.png' }, { key: 'rajs', head: 'rajs.png' }, { key: 'neven' }];
const keysOf = fighters => fighters.map(fighter => fighter.key);

test('the address picks your fighter, djox when it names none; the opponent is rajs', () => {
  assert.deepStrictEqual(keysOf(pickFighters('neven', roster)), ['neven', 'rajs']);
  assert.deepStrictEqual(keysOf(pickFighters('', roster)), ['djox', 'rajs']);
  assert.deepStrictEqual(keysOf(pickFighters('nobody', roster)), ['djox', 'rajs']);
});

test('the opponent drifts round and changes height while you stand still', () => {
  const flight = createFlight(['djox', 'rajs']);
  const [player, opponent] = flight.match.fighters;
  const heights = [], sides = [];
  for (let i = 0; i < 1200; i++) {
    advanceFlight(flight, IDLE_INPUT);
    heights.push(opponent.pos.y);
    sides.push(opponent.pos.x);
  }
  assert.ok(Math.max(...heights) > 4 && heights.includes(0));
  assert.ok(Math.max(...sides) - Math.min(...sides) > 8);
  assert.deepStrictEqual(player.pos, { x: 0, y: 0, z: -8 });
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

// a body of one bone, and clips that each hold it at their own height; fly rises from 4 to 8 in a second
function createStandIn() {
  const bone = new THREE.Bone();
  bone.name = 'Bip01_Head';
  const scene = new THREE.Group();
  scene.add(bone);
  const clip = (name, from, to = from) =>
    new THREE.AnimationClip(name, 1, [new THREE.VectorKeyframeTrack('Bip01_Head.position', [0, 1], [0, from, 0, 0, to, 0])]);
  const animations = [clip('idle', 1), clip('run', 2), clip('hover', 3), clip('fly', 4, 8)];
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

test('a dash plays the flying clip faster than flight does', () => {
  const measureRise = state => {
    const fighter = watchFighter(state);
    const afterFade = fighter.show(18);
    return fighter.show(6) - afterFade;
  };
  assert.ok(Math.abs(measureRise('fly') - 0.4) < 0.01);
  assert.ok(measureRise('dash') > 0.6);
});
