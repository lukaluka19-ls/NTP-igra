import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import MODEL_BY_FIGHTER from '../../tools/models/roster.json' with { type: 'json' };
import { createFighter, enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { MOVES, SHOTS } from '../../src/tenkaichi/sim/moves.js';
import { STATES } from '../../src/tenkaichi/sim/states.js';
import { GET_UP_TICKS } from '../../src/tenkaichi/sim/tuning.js';
import { ABILITY_CUES, findTurn, pickCue } from '../../src/tenkaichi/view/fighter/clips.js';
import { createFighterView } from '../../src/tenkaichi/view/fighter/fighterView.js';

const ATTACKS = { ...MOVES, ...SHOTS };
const ATTACK_STATES = ['attack', 'smash', 'shoot'];
const stateOf = name => {
  if (SHOTS[name]) return 'shoot';
  return name === 'smash' ? 'smash' : 'attack';
};

async function loadAnimations() {
  const data = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'public', 'tenkaichi', 'anims.glb'));
  const bytes = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  return new Promise((resolve, reject) => new GLTFLoader().parse(bytes, '', resolve, reject));
}

const anims = await loadAnimations();
const findClip = name => THREE.AnimationClip.findByName(anims.animations, name);

// where a bone is when the clip stands at that time; +z is where the body faces, y is up
function locate(clipName, time, boneName) {
  const mixer = new THREE.AnimationMixer(anims.scene);
  const action = mixer.clipAction(findClip(clipName)).play();
  action.time = time;
  mixer.update(0);
  anims.scene.updateMatrixWorld(true);
  const spot = anims.scene.getObjectByName(boneName).getWorldPosition(new THREE.Vector3());
  mixer.stopAllAction();
  mixer.uncacheRoot(anims.scene);
  return spot;
}

function attacking(name, tick) {
  const fighter = createFighter('neven', 0, 0);
  startAttack(fighter, stateOf(name), name);
  fighter.attack.tick = tick;
  return fighter;
}

function listCueFighters() {
  const plain = Object.keys(STATES).filter(state => !ATTACK_STATES.includes(state)).map(state => {
    const fighter = createFighter('neven', 0, 0);
    enter(fighter, state);
    if (STATES[state].casts) fighter.ability = { key: 'chair', slot: state };
    return fighter;
  });
  return [...plain, ...Object.keys(ATTACKS).map(name => attacking(name, 0))];
}

// a fighter running on the ground at this velocity, in metres a second, while facing +z
const moving = (x, z) => ({ state: 'run', yaw: 0, vel: { x: x / 60, y: 0, z: z / 60 } });
const PARTS = ['intro', 'victory', 'defeat'];
const WAYS = [moving(0, 9), moving(0, -9), moving(9, 0), moving(-9, 0)];
const listPartFighters = () => PARTS.map(part => ({ ...createFighter('neven', 0, 0), part }));
// where a blow sends one who faces +z, whose right is -x, and the reaction to it
const KNOCKS = [
  [{ x: 0, y: -1, z: 0 }, 'hitDown'], [{ x: 0, y: 1, z: 0 }, 'hitUp'], [{ x: 0, y: 0, z: 1 }, 'hitBack'],
  [{ x: -1, y: 0, z: 0 }, 'hitRight'], [{ x: 1, y: 0, z: 0 }, 'hitLeft'],
];
// the two reactions to a hit from the front take turns
const listStunned = () => [
  ...[1, 2].map(action => ({ state: 'stunned', action })),
  ...KNOCKS.map(([struckWay]) => ({ state: 'stunned', action: 1, yaw: 0, struckWay })),
];

test('every state, attack, part and way of moving has a clip, and every clip is played or ready for an ability', () => {
  const played = new Set(Object.values(ABILITY_CUES).map(cue => cue.clip));
  for (const fighter of [...listCueFighters(), ...listStunned(), ...listPartFighters(), ...WAYS]) {
    const what = fighter.part ?? fighter.attack?.name ?? fighter.state;
    const cue = pickCue(fighter);
    assert.ok(cue && findClip(cue.clip), `${what} has no clip`);
    played.add(cue.clip);
  }
  assert.deepStrictEqual([...played].sort(), anims.animations.map(clip => clip.name).sort());
});

// the limb each blow is thrown with, and the hand a shot leaves from
const LIMBS = {
  jab: 'Bip01_L_Hand', cross: 'Bip01_R_Hand', hook: 'Bip01_L_Hand',
  straight: 'Bip01_R_Hand', haymaker: 'Bip01_R_Hand', roundhouse: 'Bip01_R_Foot',
  lowKick: 'Bip01_R_Foot', midKick: 'Bip01_L_Foot', highKick: 'Bip01_R_Foot',
  risingKick: 'Bip01_R_Foot', spinKick: 'Bip01_R_Foot', axeKick: 'Bip01_R_Foot',
  smash: 'Bip01_R_Hand', chaseHit: 'Bip01_R_Hand', blast: 'Bip01_R_Hand', smallShot: 'Bip01_R_Hand', bigShot: 'Bip01_R_Hand',
};

test('the fist or the foot is out while the blow can land, and not before', () => {
  for (const [name, { startup, active = 1 }] of Object.entries(ATTACKS)) {
    const { clip, at } = pickCue(attacking(name, 0));
    const { duration } = findClip(clip);
    const reachAt = time => locate(clip, time, LIMBS[name]).z;
    const furthest = Math.max(...Array.from({ length: Math.ceil(duration * 60) }, (_, i) => reachAt(i / 60)));
    const reachOn = tick => reachAt(at(attacking(name, tick), duration));
    assert.ok(reachOn(0) < furthest * 0.6, `${name} starts already out`);
    for (let tick = startup; tick < startup + active; tick++) {
      assert.ok(reachOn(tick) > furthest * 0.8, `${name} tick ${tick}: ${reachOn(tick)} of ${furthest}`);
    }
  }
});

// of the ankle, a hand's breadth under where the foot meets them
test('each kick goes where its name says: to the shin, the belly, the head, up, or down from above', () => {
  const heightOn = (name, tick) => {
    const { clip, at } = pickCue(attacking(name, 0));
    return locate(clip, at(attacking(name, tick), findClip(clip).duration), LIMBS[name]).y;
  };
  const seen = name => {
    const { startup, active } = MOVES[name];
    return { first: heightOn(name, startup), last: heightOn(name, startup + active - 1) };
  };
  const heights = Object.fromEntries(['lowKick', 'midKick', 'highKick', 'risingKick', 'axeKick'].map(name => [name, seen(name)]));
  const told = JSON.stringify(heights);
  assert.ok(heights.lowKick.first < 0.6, told);
  assert.ok(heights.midKick.first > 0.8 && heights.midKick.first < 1.25, told);
  assert.ok(heights.highKick.first > 1.3, told);
  assert.ok(heights.risingKick.last > heights.risingKick.first && heights.risingKick.last > 1.4, told);
  assert.ok(heights.axeKick.first > 1.35 && heights.axeKick.last < heights.axeKick.first - 0.5, told);
});

test('the spinning kick goes once round before it lands, and not with reduced motion', () => {
  const turnOn = (tick, still) => findTurn(attacking('spinKick', tick), still).yaw;
  const { startup } = MOVES.spinKick;
  assert.ok(near(turnOn(0), 0) && near(Math.abs(turnOn(startup)), 2 * Math.PI) && near(turnOn(startup + 3), turnOn(startup)));
  assert.strictEqual(turnOn(startup / 2, true), 0);
  assert.strictEqual(findTurn(attacking('jab', 3)).yaw, 0);
});

test('a launched, a fallen and a knocked out body are on their backs', () => {
  for (const [clip, time] of [['launched', 0], ['down', findClip('down').duration], ['ko', findClip('ko').duration]]) {
    const head = locate(clip, time, 'Bip01_Head'), feet = locate(clip, time, 'Bip01_R_Foot');
    assert.ok(feet.z - head.z > 0.8, `${clip}: head ${head.toArray()}, feet ${feet.toArray()}`);
  }
});

test('a body lying down is near the ground, and getting up ends on its feet', () => {
  assert.ok(locate('down', findClip('down').duration, 'Bip01_Head').y < 0.4);
  const fighter = createFighter('neven', 0, 0);
  enter(fighter, 'getUp');
  const { clip, at } = pickCue(fighter);
  const headAt = ticks => locate(clip, at({ ...fighter, stateTicks: ticks }, findClip(clip).duration), 'Bip01_Head').y;
  assert.ok(headAt(0) < 0.4 && headAt(GET_UP_TICKS) > 1.3, `${headAt(0)} to ${headAt(GET_UP_TICKS)}`);
});

// clips that carry the bone up as they play, each from a height of its own, so that the height
// tells which one shows and how far it has got
function createStandIn() {
  const bone = new THREE.Bone();
  bone.name = 'Bip01_Head';
  const scene = new THREE.Group();
  scene.add(bone);
  const animations = anims.animations.map(({ name }, i) => new THREE.AnimationClip(name, 1, [
    new THREE.VectorKeyframeTrack('Bip01_Head.position', [0, 1], [0, 100 * i, 0, 0, 100 * i + 10, 0]),
  ]));
  const heightOf = name => 100 * animations.findIndex(clip => clip.name === name);
  return { files: { anims: { animations }, [MODEL_BY_FIGHTER.neven]: { scene } }, heightOf };
}

function watch(fighter) {
  const { files, heightOf } = createStandIn();
  const view = createFighterView(files, { key: 'neven' });
  const bone = view.object.getObjectByName('Bip01_Head');
  const show = ticks => {
    view.show(fighter, ticks);
    return bone.position.y;
  };
  // how far into the named clip the body is, from 0 to 10
  const into = (name, ticks) => show(ticks) - heightOf(name);
  return { into };
}

const near = (value, wanted) => Math.abs(value - wanted) < 0.3;

test('a jab thrown again starts its clip again', () => {
  const fighter = attacking('jab', 0);
  const body = watch(fighter);
  body.into('jab', 12);
  fighter.attack.tick = 20;
  assert.ok(body.into('jab', 6) > 5);
  startAttack(fighter, 'attack', 'jab');
  assert.ok(near(body.into('jab', 6), 0), 'the second jab does not begin at the start');
});

test('the body bends the way a blow sends it, whichever way it faces', () => {
  for (const turn of [0, 1.2, -2.5]) {
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const pickFor = ({ x, y, z }, action = 1) => pickCue({
      state: 'stunned', action, yaw: turn, struckWay: { x: x * cos + z * sin, y, z: z * cos - x * sin },
    }).clip;
    for (const [way, clip] of KNOCKS) assert.strictEqual(pickFor(way), clip, `turned ${turn}`);
    assert.deepStrictEqual([1, 2].map(action => pickFor({ x: 0, y: 0, z: -1 }, action)).sort(), ['hitGut', 'hitHead']);
  }
});

test('hits in a row take turns between two reactions, and each starts from its beginning', () => {
  const fighter = createFighter('neven', 0, 0);
  enter(fighter, 'stunned');
  const body = watch(fighter);
  const first = pickCue(fighter).clip;
  body.into(first, 45);
  enter(fighter, 'stunned');
  assert.notStrictEqual(pickCue(fighter).clip, first);
  assert.ok(near(body.into(pickCue(fighter).clip, 6), 1));
  // the same reaction over again, as after two stuns that were not shown apart
  enter(fighter, 'stunned');
  enter(fighter, 'stunned');
  body.into(pickCue(fighter).clip, 30);
  enter(fighter, 'stunned');
  enter(fighter, 'stunned');
  assert.ok(near(body.into(pickCue(fighter).clip, 6), 1), 'the second stun does not replay');
});

test('a knocked out body holds the last pose', () => {
  const fighter = createFighter('neven', 0, 0);
  enter(fighter, 'ko');
  const body = watch(fighter);
  for (let i = 0; i < 40; i++) body.into('ko', 6);
  assert.ok(near(body.into('ko', 600), 10));
});

test('a body runs forwards at the pace of the ground, and steps sideways and backwards facing ahead', () => {
  assert.strictEqual(pickCue(moving(0, 9)).clip, 'run');
  assert.ok(Math.abs(pickCue(moving(0, 9)).rate - 1.5) < 1e-9);
  assert.strictEqual(pickCue(moving(6, 6)).clip, 'run');
  // facing +z, the left is towards +x
  assert.strictEqual(pickCue(moving(9, 0)).clip, 'strafeLeft');
  assert.strictEqual(pickCue(moving(-9, 0)).clip, 'strafeRight');
  assert.strictEqual(pickCue(moving(-6, -6)).clip, 'backpedal');
});

// seconds between the frames the clips are keyed on
const FRAME = 1 / 30;
const GROUND = 0.085;    // metres: an ankle lower than this is planted

// how fast, over the ground of the body, each planted stretch of a foot travels
function measurePlanted(clip, foot) {
  const frames = Math.round(findClip(clip).duration / FRAME);
  const spots = Array.from({ length: frames }, (_, i) => locate(clip, i * FRAME, foot));
  return spots.slice(1).map((spot, i) => [spots[i], spot])
    .filter(pair => pair.every(({ y }) => y < GROUND))
    .map(([from, to]) => ({ x: (to.x - from.x) / FRAME, z: (to.z - from.z) / FRAME }));
}

test('a planted foot stays on its spot while the body steps sideways or backwards over it', () => {
  for (const [x, z] of [[9, 0], [-9, 0], [0, -9]]) {
    const { clip, rate } = pickCue(moving(x, z));
    for (const foot of ['Bip01_L_Foot', 'Bip01_R_Foot']) {
      const speeds = measurePlanted(clip, foot);
      assert.ok(speeds.length >= 2, `${clip}: ${foot} is hardly ever down`);
      for (const speed of speeds) {
        // the body covers this ground, so the foot has to go the other way as fast
        const slide = Math.hypot(speed.x * rate + x, speed.z * rate + z);
        assert.ok(slide < 0.9, `${clip}: ${foot} slides ${slide} m/s`);
      }
    }
  }
});

test('the winner ends with a fist in the air, the beaten one bent over, and the entrance knocks fists', () => {
  const end = clip => findClip(clip).duration;
  const headAt = (clip, time) => locate(clip, time, 'Bip01_Head').y;
  assert.ok(locate('victory', end('victory'), 'Bip01_R_Hand').y > headAt('victory', end('victory')) + 0.25);
  assert.ok(headAt('defeat', end('defeat')) < headAt('idle', 0) - 0.25);
  const hands = time => locate('intro', time, 'Bip01_L_Hand').distanceTo(locate('intro', time, 'Bip01_R_Hand'));
  assert.ok(hands(0.45) < 0.35 && hands(0.2) > 0.7, `${hands(0.2)} then ${hands(0.45)}`);
});

test('a blow thrown in flight does not lean with the lunge', () => {
  const fighter = attacking('jab', 0);
  fighter.pos.y = 5;
  fighter.vel.z = 0.5;
  const view = createFighterView(createStandIn().files, { key: 'neven' });
  view.show(fighter, 30);
  assert.strictEqual(view.object.children[0].rotation.x, 0);
});
