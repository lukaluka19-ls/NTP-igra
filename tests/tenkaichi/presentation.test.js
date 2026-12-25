import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { CHARACTERS } from '../../src/shared/config/characters.js';
import { TAUNTS, WINS } from '../../src/shared/config/rivalries.js';
import { createSkipPress, hasReplaySkipPress } from '../../src/tenkaichi/input/readInput.js';
import { createCueQueue } from '../../src/tenkaichi/scenes/cues.js';
import {
  END_TICKS, INTRO_TICKS, advanceFlight, createFlight, hasEnded, openFlight, pilotFlight, readEntrance, watchEnding,
} from '../../src/tenkaichi/scenes/flight.js';
import {
  REPLAY_AFTER_TICKS, REPLAY_BEFORE_TICKS, REPLAY_SLOWNESS, createReplay, createSeededMatch, stepFromTape,
} from '../../src/tenkaichi/scenes/replay.js';
import { pickTalk, pickWinLine } from '../../src/tenkaichi/scenes/talk.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch } from '../../src/tenkaichi/sim/match.js';
import { MOVES } from '../../src/tenkaichi/sim/moves.js';
import { MAX_ENERGY } from '../../src/tenkaichi/sim/tuning.js';
import { LINES, createAnnouncer } from '../../src/tenkaichi/view/hud/announcer.js';
import { boxCard, createCutInBoard, isOverlapping } from '../../src/tenkaichi/view/hud/cutIn.js';
import { boxFighter } from '../../src/tenkaichi/view/hud/screenBoxes.js';
import { createStagedCamera } from '../../src/tenkaichi/view/camera/stagedCamera.js';

const PAIRS = [
  { keys: ['djox', 'rajs'], seed: 3 }, { keys: ['gari', 'zoki'], seed: 11 }, { keys: ['mirta', 'dragan'], seed: 29 },
  { keys: ['kumara', 'slavko'], seed: 5 }, { keys: ['kare', 'kosmajac'], seed: 17 },
];

const listAbilitiesOf = keys => keys.map(key => {
  const { signature, superAbility } = CHARACTERS.find(({ file }) => file.toLowerCase() === `${key}.png`);
  return { signature, super: superAbility };
});

const snapshot = ({ tick, fighters, shots, things, timeLeft, result, arena }) =>
  structuredClone({ tick, fighters, shots, things, timeLeft, result, arena });

// a flight fought to its end by two computers, the player's given a full bar now and then so that moves are used
function fightOut({ keys, seed }) {
  const flight = createFlight(keys, () => seed, { abilities: listAbilitiesOf(keys) });
  const player = createCpu(seed + 1);
  const used = new Set();
  while (!hasEnded(flight)) {
    advanceFlight(flight, player(flight.match, 0));
    flight.match.fighters.forEach(({ ability }) => { if (ability) used.add(`${ability.slot}:${ability.key}`); });
  }
  return { flight, used };
}

function replayWhole({ keys, abilities, tape }, ticks) {
  const match = createSeededMatch({ keys, abilities }, tape.seed);
  while (match.tick < ticks) stepFromTape(match, tape);
  return match;
}

test('a match made anew from its seed and fed its tape ends in the same state, abilities and all', () => {
  const slots = new Set();
  for (const pair of PAIRS) {
    const { flight, used } = fightOut(pair);
    used.forEach(move => slots.add(move.split(':')[0]));
    const replayed = replayWhole(flight, flight.match.tick);
    assert.deepStrictEqual(snapshot(replayed), snapshot(flight.match), pair.keys.join(' vs '));
    assert.ok(replayed.result, 'the tape did not reach the result');
  }
  assert.deepStrictEqual([...slots].sort(), ['signature', 'super']);
});

test('the tape stops at the result, however long the end screen stands', () => {
  const { flight } = fightOut(PAIRS[0]);
  const { length } = flight.tape.inputs;
  for (let i = 0; i < 100; i++) advanceFlight(flight, IDLE_INPUT);
  assert.strictEqual(flight.tape.inputs.length, length);
});

// one tick of the page, as the scene runs it
const pilot = (flight, isSkipAsked = false) => pilotFlight(flight, () => IDLE_INPUT, false, { isSkipAsked });

test('the replay shows the last seconds at half speed, ends by itself and leaves the result as it was', () => {
  const { flight } = fightOut(PAIRS[0]);
  const { match, overTicks } = flight;
  const before = snapshot(match);
  watchEnding(flight);
  const from = flight.replay.match.tick;
  assert.strictEqual(from, Math.max(0, flight.tape.inputs.length - REPLAY_BEFORE_TICKS));
  assert.strictEqual(flight.replay.match.result, null);
  let pageTicks = 0;
  let replayed;
  while (flight.replay) {
    replayed = flight.replay.match;
    pilot(flight);
    pageTicks++;
  }
  assert.strictEqual(pageTicks, (flight.tape.inputs.length + REPLAY_AFTER_TICKS - from) * REPLAY_SLOWNESS);
  assert.deepStrictEqual(replayed.result, match.result);
  assert.strictEqual(flight.match, match);
  assert.deepStrictEqual([snapshot(match), flight.overTicks], [before, overTicks]);
});

test('a press ends the replay, and coming back tells nothing again that has been told', () => {
  const { flight } = fightOut(PAIRS[1]);
  flight.cues.take();
  watchEnding(flight);
  assert.deepStrictEqual(flight.replay.cues.take().map(cue => cue.type), ['newMatch']);
  pilot(flight, true);
  assert.strictEqual(flight.replay, null);
  assert.deepStrictEqual(flight.cues.take().map(cue => cue.type), ['newMatch']);
  pilot(flight);
  assert.ok(!flight.cues.take().some(cue => cue.type === 'over'));
  assert.ok(flight.overTicks >= END_TICKS);
});

test('the result is told once in a replay', () => {
  const { flight } = fightOut(PAIRS[2]);
  const replay = createReplay(flight, flight.tape, 0);
  const cues = createCueQueue(replay.match);
  const told = [];
  while (replay.match.tick < replay.end) {
    stepFromTape(replay.match, replay.tape);
    cues.collect(replay.match);
    told.push(...cues.take().filter(cue => cue.type === 'over'));
  }
  assert.strictEqual(told.length, 1);
});

test('any press but that of the music skips the replay, those that pause included', () => {
  for (const code of ['Escape', 'KeyP', 'Enter', 'Space', 'Mouse0']) assert.strictEqual(hasReplaySkipPress({ [code]: true }), true, code);
  for (const code of ['KeyM', 'Tab', 'AltLeft']) assert.strictEqual(hasReplaySkipPress({ [code]: true }), false, code);
});

test('a button of a gamepad skips the replay, one that pauses too', () => {
  const pad = (...down) => ({ index: 0, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })) });
  const isSkipPress = createSkipPress([]);
  assert.deepStrictEqual([pad(), pad(9), pad(9), pad()].map(isSkipPress), [false, true, false, false]);
});

test('who opens the talk steps up first: the opponent in a plain one, the first named in a rivalry', () => {
  const steps = keys => {
    const flight = openFlight(keys, () => 1, { isTraining: false, isBench: false });
    return [0, INTRO_TICKS / 2].map(ticks => {
      for (let i = 0; i < ticks; i++) advanceFlight(flight, IDLE_INPUT);
      const { index, line } = readEntrance(flight);
      return [index, line.side];
    });
  };
  assert.deepStrictEqual(steps(['djox', 'rajs']), [[1, 1], [0, 0]]);
  assert.deepStrictEqual(steps(['zebi', 'djox']), [[0, 0], [1, 1]]);
  assert.deepStrictEqual(steps(['djox', 'zebi']), [[1, 1], [0, 0]]);
});

test('in a plain talk each says a line of their own: the opponent opens and you answer', () => {
  const [opens, answers] = pickTalk(['djox', 'rajs'], 4);
  assert.ok(TAUNTS.rajs.opens.includes(opens.text) && TAUNTS.djox.answers.includes(answers.text));
  assert.deepStrictEqual(pickTalk(['djox', 'rajs'], 4), [opens, answers]);
});

test('the winner has a line of their own, a draw has none, and every fighter has one to say', () => {
  assert.ok(WINS.rajs.includes(pickWinLine(['djox', 'rajs'], 1, 2).text));
  assert.strictEqual(pickWinLine(['djox', 'rajs'], 1, 2).side, 1);
  assert.strictEqual(pickWinLine(['djox', 'rajs'], null, 2), null);
  assert.deepStrictEqual(Object.keys(WINS).sort(), Object.keys(TAUNTS).sort());
});

// the second fighter is struck by the first while doing this
function catchOut(prepare, move = MOVES.jab) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1 });
  const [attacker, defender] = match.fighters;
  prepare(defender);
  strike(match, { attacker, defender, move, power: 0, source: attacker });
  return match.events.find(event => event.type === 'hit').isCounter;
}

test('a blow counters one it catches in the middle of an attack of their own, not one who is at rest or staggered', () => {
  const caught = ['attack', 'smash', 'smashCharge', 'chase', 'shotAim', 'shotCharge', 'shoot', 'signature', 'super'];
  const free = ['idle', 'run', 'charge', 'drink', 'stunned'];
  const counters = state => catchOut(fighter => enter(fighter, state));
  assert.deepStrictEqual(caught.filter(state => !counters(state)), []);
  assert.deepStrictEqual(free.filter(counters), []);
  assert.strictEqual(catchOut(fighter => startAttack(fighter, 'attack', 'jab'), { ...MOVES.jab, graze: true }), false);
});

const calm = () => ({ tick: 1, timeLeft: 9999, result: null, fighters: [0, 1].map(() => ({ health: 150, combo: { hits: 0 } })) });

test('the announcer calls a counter after the first hit, and not again straight away', () => {
  const fight = calm(), announcer = createAnnouncer();
  announcer.follow(fight, [], 1);
  const counter = (ticks = 1) => announcer.follow(fight, [{ type: 'hit', fighter: 1, isCounter: true }], ticks).spoken;
  assert.strictEqual(counter(), LINES.firstHit);
  assert.strictEqual(counter(), LINES.counter);
  assert.strictEqual(counter(60), null);
  assert.strictEqual(counter(180), LINES.counter);
});

const CALLS = [{ super: { shout: 'ONE!' } }, { super: { shout: 'TWO!' } }];
const BEGUN = fighter => ({ type: 'began', state: 'super', fighter });
const EVERYWHERE = Object.freeze({ left: 0, top: 0, right: 1280, bottom: 720 });

function createCards() {
  const board = createCutInBoard();
  return (cues, { ticks = 1, taken = [], still = false } = {}) => board.show(cues, { ticks, calls: CALLS, taken, still });
}

test('a super brings up a card with its call for a moment, and dims the arena for less', () => {
  const show = createCards();
  const { cards: [card] } = show([BEGUN(1)]);
  assert.deepStrictEqual([card.fighter, card.words], [1, 'TWO!']);
  assert.ok(show([], { ticks: 10 }).dim > 0);
  const late = show([], { ticks: 50 });
  assert.deepStrictEqual([late.cards.length, late.dim], [1, 0]);
  assert.strictEqual(show([], { ticks: 40 }).cards.length, 0);
});

test('a card keeps clear of what is taken and of the other card, and moves out of the way', () => {
  const show = createCards();
  const settle = taken => show([], { ticks: 10, taken }).cards;
  show([BEGUN(0), BEGUN(1)]);
  const [own, rival] = settle([]);
  assert.ok(!isOverlapping(boxCard(own), boxCard(rival)));
  const [moved] = settle([boxCard(own)]);
  assert.ok(!isOverlapping(boxCard(moved), boxCard(own)));
  assert.deepStrictEqual(settle([EVERYWHERE]), []);
});

test('with reduced motion a card does not slide and nothing dims', () => {
  const show = createCards();
  const first = show([BEGUN(0)], { still: true });
  const later = show([], { ticks: 20, still: true });
  assert.deepStrictEqual(first.cards, later.cards);
  assert.deepStrictEqual([first.dim, later.dim], [0, 0]);
  const sliding = createCards();
  assert.notStrictEqual(sliding([BEGUN(0)]).cards[0].x, sliding([], { ticks: 20 }).cards[0].x);
});

const SCREEN = { width: 1280, height: 720 };
const createCamera = () => new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 500);
const at = (x, y, z) => ({ pos: { x, y, z }, yaw: 0 });
const isSeen = (camera, { pos }) => {
  const box = boxFighter({ pos }, new THREE.Vector3(pos.x, pos.y + 1.7, pos.z), camera, SCREEN);
  return Boolean(box) && box.left > 0 && box.right < SCREEN.width && box.top > 0 && box.bottom < SCREEN.height;
};

test('the replay camera holds both in the picture, near or far, on the ground or in the air', () => {
  const places = [[at(0, 0, 0), at(0, 0, 1)], [at(-12, 0, 3), at(14, 0, -5)], [at(0, 0, 0), at(1, 18, 2)]];
  for (const fighters of places) {
    const camera = createCamera(), staged = createStagedCamera(camera);
    staged.takeShot({ fighters, rocks: [], still: false, isReplay: true, ticks: 0 });
    assert.ok(fighters.every(fighter => isSeen(camera, fighter)), JSON.stringify(fighters));
  }
});

test('the replay camera keeps a body flung away in the picture on every tick', () => {
  const camera = createCamera(), staged = createStagedCamera(camera);
  for (let tick = 0; tick < 60; tick++) {
    const fighters = [at(0, 0, 0), at(tick * 0.6, tick * 0.2, 2 - tick * 0.3)];
    staged.takeShot({ fighters, rocks: [], still: false, isReplay: true, ticks: 1 });
    assert.ok(fighters.every(fighter => isSeen(camera, fighter)), `tick ${tick}`);
  }
});

test('with reduced motion the replay shot holds, and cuts only when one is about to leave it', () => {
  const camera = createCamera(), staged = createStagedCamera(camera);
  const shoot = fighters => {
    staged.takeShot({ fighters, rocks: [], still: true, isReplay: true, ticks: 1 });
    return camera.position.clone();
  };
  const first = shoot([at(0, 0, 0), at(0, 0, 3)]);
  assert.strictEqual(shoot([at(0, 0, 0.2), at(0, 0, 3.1)]).distanceTo(first), 0);
  const fighters = [at(0, 0, 0), at(0, 0, 25)];
  assert.ok(shoot(fighters).distanceTo(first) > 1);
  assert.ok(fighters.every(fighter => isSeen(camera, fighter)));
});

test('a fighter behind the camera takes no room on the picture', () => {
  const camera = createCamera();
  camera.updateMatrixWorld();
  assert.strictEqual(boxFighter(at(0, 0, 10), new THREE.Vector3(0, 1.7, 10), camera, SCREEN), null);
});

test('a full bar is all it takes to watch a super and have its card come up', () => {
  const flight = createFlight(['djox', 'rajs'], () => 1, { abilities: listAbilitiesOf(['djox', 'rajs']) });
  flight.match.fighters[0].energy = MAX_ENERGY;
  advanceFlight(flight, { ...IDLE_INPUT, super: true });
  const cards = createCards()(flight.cues.take(), { ticks: 1 }).cards;
  assert.deepStrictEqual(cards.map(card => card.fighter), [0]);
});
