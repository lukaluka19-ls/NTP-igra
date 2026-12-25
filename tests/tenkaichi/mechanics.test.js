// The four answers: PERSONAL SPACE (the shove), REPLY ALL (answering a chase), overtime and the clash of
// two charged shots.

import test from 'node:test';
import assert from 'node:assert';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, SHOTS, lengthOf } from '../../src/tenkaichi/sim/moves.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  CLASH_PRESS_GAP, CLASH_TICKS, COMBO_DAMAGE, ENERGY_COSTS, FLY_SPEED, MAX_CHASES, MAX_ENERGY, MAX_GUARD, MAX_HEALTH,
  OVERTIME, OVERTIME_HOLD_TICKS, PERFECT_REPEAT, PERFECT_STUN, PERFECT_TICKS, REPLY_STUN, SHOVE,
} from '../../src/tenkaichi/sim/tuning.js';

const TOUCH = 1.1;    // metres between the two, within reach of a jab
const RANGE = 20;
const SHOVE_LENGTH = SHOVE.startup + SHOVE.active + SHOVE.recovery;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const PUNCH = press({ melee: true, meleeHeld: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const SHOVE_PRESS = press({ block: true, melee: true, meleeHeld: true });
const CHARGE = press({ charge: true });
const CHASE = press({ dash: true, dashTap: true });

// one tick; returns the events of it
function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function hold(match, ticks, first, second) {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...tick(match, first, second));
  return events;
}

function until(match, isDone, first, second, limit = 600) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...tick(match, first, second));
  }
  return events;
}

const listTypes = events => events.map(event => event.type);

// the two facing each other, `gap` metres apart along z
function duel({ gap = TOUCH, height = 0, energy = MAX_ENERGY, abilities, isTraining } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, abilities, isTraining });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = b.energy = energy;
  return match;
}

// PERSONAL SPACE

test('melee pressed while block is held shoves, for its price', () => {
  const match = duel({ gap: RANGE });
  const [a] = match.fighters;
  tick(match, BLOCK);
  tick(match, SHOVE_PRESS);
  assert.deepStrictEqual([a.state, a.energy], ['shove', MAX_ENERGY - ENERGY_COSTS.shove]);
});

test('block and melee pressed together shove at once', () => {
  const match = duel({ gap: RANGE });
  tick(match, SHOVE_PRESS);
  assert.strictEqual(match.fighters[0].state, 'shove');
});

test('short of energy, block and melee only hold the guard, as before', () => {
  const match = duel({ gap: RANGE, energy: ENERGY_COSTS.shove - 1 });
  const [a] = match.fighters;
  tick(match, BLOCK);
  tick(match, SHOVE_PRESS);
  assert.deepStrictEqual([a.state, a.energy], ['block', ENERGY_COSTS.shove - 1]);
});

test('the shove knocks a close opponent away and does no damage', () => {
  const match = duel();
  const [a, b] = match.fighters;
  const events = [...tick(match, SHOVE_PRESS), ...hold(match, SHOVE.startup + 20)];
  assert.ok(listTypes(events).includes('shoved'));
  assert.deepStrictEqual([b.state, b.health, b.guard, b.isChaseable], ['launched', MAX_HEALTH, MAX_GUARD, false]);
  assert.ok(b.pos.z - a.pos.z > 4, `${b.pos.z - a.pos.z} m`);
  assert.strictEqual(a.combo.hits, 0);
});

test('a shove that meets nobody still costs, and has its recovery', () => {
  const match = duel({ gap: RANGE });
  const [a] = match.fighters;
  tick(match, SHOVE_PRESS);
  hold(match, SHOVE_LENGTH - 1, PUNCH);
  assert.deepStrictEqual([a.state, a.energy], ['shove', MAX_ENERGY - ENERGY_COSTS.shove]);
  tick(match);
  assert.strictEqual(a.state, 'idle');
});

test('the guard cannot be left for a shove while it is taking a blow', () => {
  const match = duel();
  const [, b] = match.fighters;
  tick(match, IDLE_INPUT, BLOCK);
  until(match, () => b.stun > 0, PUNCH, BLOCK);
  tick(match, IDLE_INPUT, SHOVE_PRESS);
  assert.strictEqual(b.state, 'block');
});

test('a guard holds against a shove, which only pushes it back', () => {
  const match = duel();
  const [, b] = match.fighters;
  hold(match, SHOVE.startup + 1, SHOVE_PRESS, BLOCK);
  assert.deepStrictEqual([b.state, b.health, b.guard], ['block', MAX_HEALTH, MAX_GUARD]);
  hold(match, 10, IDLE_INPUT, BLOCK);
  assert.ok(b.pos.z > TOUCH + 0.5, `${b.pos.z} m`);
});

test('a block tapped just in time parries a shove', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, SHOVE_PRESS);
  hold(match, SHOVE.startup - 2);
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK), ...hold(match, 3, IDLE_INPUT, BLOCK)];
  assert.ok(listTypes(events).includes('perfect'));
  assert.deepStrictEqual([a.state, b.state], ['stunned', 'block']);
  assert.ok(a.stun > PERFECT_STUN - 5);
});

test('a shove does not reach a body that is flying or down, nor stop one who spins or is braced', () => {
  for (const state of ['tumble', 'down']) {
    const match = duel({ height: state === 'tumble' ? 3 : 0 });
    enter(match.fighters[1], state);
    hold(match, SHOVE.startup + 2, SHOVE_PRESS);
    assert.strictEqual(match.fighters[1].state, state);
  }
  for (const flag of ['spins', 'braces']) {
    const match = duel({ abilities: [{}, { signature: 'barbell' }] });
    const [, b] = match.fighters;
    tick(match, IDLE_INPUT, press({ signature: true }));
    Object.assign(b.ability, { spins: false, braces: false, [flag]: true });
    hold(match, SHOVE.startup + 2, SHOVE_PRESS);
    assert.strictEqual(b.state, 'signature', flag);
  }
});

test('two shoves at once both land', () => {
  const match = duel();
  hold(match, SHOVE.startup + 2, SHOVE_PRESS, SHOVE_PRESS);
  assert.deepStrictEqual(match.fighters.map(fighter => fighter.state), ['launched', 'launched']);
});

// REPLY ALL

// the second one flying, and the first one's chase blow about to land on them
function chaseDown({ energy = MAX_ENERGY, state = 'launched' } = {}) {
  const match = duel({ height: 4, energy });
  const [a, b] = match.fighters;
  enter(b, state);
  b.isChaseable = true;
  startAttack(a, 'attack', 'chaseHit');
  return match;
}

test('a block tapped just before a chase blow gets behind the chaser, unhurt, and leaves them stunned', () => {
  const match = chaseDown();
  const [a, b] = match.fighters;
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK), ...hold(match, MOVES.chaseHit.startup)];
  assert.ok(listTypes(events).includes('replied'));
  assert.deepStrictEqual([b.health, b.energy], [MAX_HEALTH, MAX_ENERGY - ENERGY_COSTS.reply]);
  assert.deepStrictEqual([a.state, a.health], ['stunned', MAX_HEALTH]);
  assert.ok(a.stun > REPLY_STUN - MOVES.chaseHit.startup);
  assert.ok(b.pos.z < a.pos.z, 'behind the chaser, who faces +z');
  assert.strictEqual(STATES_FREE.includes(b.state), true, b.state);
});

const STATES_FREE = ['idle', 'hover', 'fly'];

test('one who has replied can strike the stunned chaser at once', () => {
  const match = chaseDown();
  const [a] = match.fighters;
  tick(match, IDLE_INPUT, TAP_BLOCK);
  until(match, () => a.state === 'stunned');
  const events = hold(match, MOVES.jab.startup + 2, IDLE_INPUT, PUNCH);
  assert.ok(listTypes(events).includes('hit'));
});

test('a tumbling body can reply too', () => {
  const match = chaseDown({ state: 'tumble' });
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK), ...hold(match, MOVES.chaseHit.startup)];
  assert.ok(listTypes(events).includes('replied'));
});

function assertChaseLands(match, events) {
  assert.ok(!listTypes(events).includes('replied'));
  assert.ok(listTypes(events).includes('hit'));
  assert.ok(match.fighters[1].health < MAX_HEALTH);
}

test('without the energy, or with the block only held, the chase blow lands', () => {
  const poor = chaseDown({ energy: ENERGY_COSTS.reply - 1 });
  assertChaseLands(poor, [...tick(poor, IDLE_INPUT, TAP_BLOCK), ...hold(poor, MOVES.chaseHit.startup)]);
  const held = chaseDown();
  assertChaseLands(held, hold(held, MOVES.chaseHit.startup + 1, IDLE_INPUT, BLOCK));
});

test('a tap too long before the blow does not count, and mashing never does', () => {
  const early = duel({ height: 4 });
  enter(early.fighters[1], 'launched');
  tick(early, IDLE_INPUT, TAP_BLOCK);
  hold(early, PERFECT_TICKS);
  startAttack(early.fighters[0], 'attack', 'chaseHit');
  assertChaseLands(early, hold(early, MOVES.chaseHit.startup + 1));

  const mashed = chaseDown();
  tick(mashed, IDLE_INPUT, TAP_BLOCK);
  mashed.fighters[1].isCleanTap = true;
  assert.ok(PERFECT_REPEAT > 2);
  assertChaseLands(mashed, [...tick(mashed, IDLE_INPUT, TAP_BLOCK), ...hold(mashed, MOVES.chaseHit.startup)]);
});

test('a smash, a chase and the answer to it, as they are played', () => {
  const match = duel();
  const [a, b] = match.fighters;
  hold(match, 70, press({ meleeHeld: true, melee: false }));
  tick(match, PUNCH);
  until(match, () => b.state === 'launched', press({ meleeHeld: true }));
  until(match, () => a.state === 'chase', CHASE);
  tick(match, PUNCH);
  until(match, () => a.attack?.name === 'chaseHit');
  const energy = b.energy;
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK), ...hold(match, 10)];
  assert.ok(listTypes(events).includes('replied'), listTypes(events).join());
  assert.strictEqual(b.energy, energy - ENERGY_COSTS.reply);
});

// OVERTIME

const overtime = match => until(match, () => match.fighters[0].boost?.key === 'overtime', CHARGE);

test('charge held on with a full bar spends it all on overtime', () => {
  const match = duel({ gap: RANGE });
  const [a] = match.fighters;
  hold(match, OVERTIME_HOLD_TICKS, CHARGE);
  assert.deepStrictEqual([a.boost, a.energy], [null, MAX_ENERGY]);
  const events = overtime(match);
  assert.ok(listTypes(events).includes('overtime'));
  assert.deepStrictEqual([a.energy, a.boost.damage], [0, 1]);
});

test('letting go of charge starts the count again', () => {
  const match = duel({ gap: RANGE });
  const [a] = match.fighters;
  hold(match, OVERTIME_HOLD_TICKS - 1, CHARGE);
  tick(match);
  hold(match, OVERTIME_HOLD_TICKS - 1, CHARGE);
  assert.strictEqual(a.boost, null);
});

test('the time to build the bar does not count', () => {
  const match = duel({ gap: RANGE, energy: MAX_ENERGY - 10 });
  const [a] = match.fighters;
  hold(match, OVERTIME_HOLD_TICKS + 1, CHARGE);
  assert.deepStrictEqual([a.boost, a.energy], [null, MAX_ENERGY]);
});

const flownIn = (match, ticks) => {
  hold(match, ticks, press({ x: 1 }));
  const [a] = match.fighters;
  return Math.hypot(a.vel.x, a.vel.z);
};

test('in overtime a fighter flies faster', () => {
  const match = duel({ gap: RANGE, height: 5 });
  overtime(match);
  assert.ok(Math.abs(flownIn(match, 40) - FLY_SPEED * OVERTIME.speed) < 1e-6);
});

test('overtime gives one more chase', () => {
  const match = duel({ gap: 6, height: 5 });
  const [a, b] = match.fighters;
  overtime(match);
  const chaseAgain = () => {
    enter(b, 'launched');
    b.isChaseable = true;
    enter(a, 'hover');
    tick(match, CHASE);
    return a.state;
  };
  a.chases = MAX_CHASES;
  assert.strictEqual(chaseAgain(), 'chase');
  a.chases = MAX_CHASES + OVERTIME.chases;
  assert.notStrictEqual(chaseAgain(), 'chase');
});

test('overtime adds no damage, so a combo stops where it did', () => {
  const match = duel();
  const [a, b] = match.fighters;
  overtime(match);
  until(match, () => b.health < MAX_HEALTH, PUNCH);
  assert.strictEqual(MAX_HEALTH - b.health, MOVES.jab.damage);
  a.combo.damage = COMBO_DAMAGE - 1;
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  const before = b.health;
  hold(match, lengthOf(MOVES.jab), PUNCH);
  assert.strictEqual(before - b.health, 1);
});

test('no signature or super while overtime lasts, and both again after it', () => {
  const match = duel({ gap: RANGE, abilities: [{ signature: 'book', super: 'bench' }, {}] });
  const [a] = match.fighters;
  overtime(match);
  a.energy = MAX_ENERGY;
  tick(match, press({ signature: true }));
  tick(match, press({ super: true }));
  assert.deepStrictEqual([a.ability, a.energy], [null, MAX_ENERGY]);
  hold(match, OVERTIME.ticks);
  assert.strictEqual(a.boost, null);
  tick(match, press({ signature: true }));
  assert.strictEqual(a.state, 'signature');
});

test('one power-up at a time: none starts overtime, and overtime is not begun anew', () => {
  const match = duel({ gap: RANGE, abilities: [{ signature: 'beer' }, {}] });
  const [a] = match.fighters;
  tick(match, press({ signature: true }));
  until(match, () => a.state === 'idle');
  a.energy = MAX_ENERGY;
  hold(match, OVERTIME_HOLD_TICKS + 5, CHARGE);
  assert.deepStrictEqual([a.boost.key, a.energy], ['beer', MAX_ENERGY]);

  const again = duel({ gap: RANGE });
  overtime(again);
  again.fighters[0].energy = MAX_ENERGY;
  const left = again.fighters[0].boost.ticks;
  hold(again, OVERTIME_HOLD_TICKS + 5, CHARGE);
  assert.strictEqual(again.fighters[0].boost.ticks, left - OVERTIME_HOLD_TICKS - 5);
});

// THE CLASH

function launchOrb(match, owner, name = 'bigShot') {
  const fighter = match.fighters[owner];
  startAttack(fighter, 'shoot', name);
}

// both fire a charged shot at each other, and the orbs meet
function meetOrbs(options) {
  const match = duel({ gap: RANGE, ...options });
  launchOrb(match, 0);
  launchOrb(match, 1);
  const events = until(match, () => match.clash, IDLE_INPUT, IDLE_INPUT);
  return { match, events };
}

// presses on every `gap`th tick, so many times
const presses = (gap, count) => i => (i % gap === 0 && i / gap < count ? PUNCH : IDLE_INPUT);

function contest(match, first, second) {
  const events = [];
  for (let i = 0; match.clash; i++) {
    assert.ok(i <= CLASH_TICKS, 'the clash never ended');
    events.push(...tick(match, first(i), second(i)));
  }
  return events;
}

const nothing = () => IDLE_INPUT;

test('two charged shots that meet lock both fighters in a clash', () => {
  const { match, events } = meetOrbs();
  assert.ok(listTypes(events).includes('clash'));
  assert.deepStrictEqual(match.shots, []);
  assert.deepStrictEqual(match.fighters.map(fighter => fighter.state), ['clash', 'clash']);
});

test('a big shot that missed and still flies does not stop a later pair from clashing', () => {
  for (const owner of [0, 1]) {
    const match = duel({ gap: RANGE });
    const still = { x: 0, y: 0, z: 0 };
    match.shots.push({ owner, name: 'bigShot', pos: { x: 15, y: 1.2, z: 0 }, vel: still, age: 0, isHoming: false });
    launchOrb(match, 0);
    launchOrb(match, 1);
    until(match, () => match.clash);
    assert.deepStrictEqual(match.shots.map(shot => shot.pos.x), [15], `a stray of ${owner}`);
  }
});

test('small shots pass each other as before', () => {
  const match = duel({ gap: RANGE });
  launchOrb(match, 0, 'smallShot');
  launchOrb(match, 1, 'smallShot');
  hold(match, 60);
  assert.strictEqual(match.clash, null);
});

test('the one who presses melee more wins, and the other takes the shot', () => {
  const { match } = meetOrbs();
  const [a, b] = match.fighters;
  const events = contest(match, presses(CLASH_PRESS_GAP, 5), presses(CLASH_PRESS_GAP, 3));
  assert.strictEqual(events.find(event => event.type === 'clashWon').fighter, 0);
  assert.deepStrictEqual([a.health, b.health, b.state], [MAX_HEALTH, MAX_HEALTH - SHOTS.bigShot.damage, 'launched']);
  assert.ok(['idle', 'hover'].includes(a.state), a.state);
});

test('the clash lasts its two seconds', () => {
  const { match } = meetOrbs();
  hold(match, CLASH_TICKS - 1);
  assert.ok(match.clash);
  tick(match);
  assert.strictEqual(match.clash, null);
});

test('presses count at most about six a second, so mashing faster gains nothing', () => {
  const { match } = meetOrbs();
  const most = Math.ceil(CLASH_TICKS / CLASH_PRESS_GAP);
  const events = contest(match, () => PUNCH, presses(CLASH_PRESS_GAP, most));
  assert.ok(listTypes(events).includes('clashTied'));
});

test('a tie cancels both shots', () => {
  const { match } = meetOrbs();
  const events = contest(match, presses(20, 4), presses(30, 4));
  assert.ok(listTypes(events).includes('clashTied'));
  assert.deepStrictEqual(match.fighters.map(fighter => fighter.health), [MAX_HEALTH, MAX_HEALTH]);
  assert.deepStrictEqual(match.fighters.map(fighter => fighter.state), ['idle', 'idle']);
  assert.deepStrictEqual(match.shots, []);
});

test('nothing hits a fighter in a clash', () => {
  const { match } = meetOrbs();
  const [a] = match.fighters;
  match.shots.push({ owner: 1, target: 0, name: 'smallShot', pos: { x: 0, y: 1.2, z: 1.5 }, vel: { x: 0, y: 0, z: -0.5 }, age: 0, isHoming: true });
  hold(match, 5);
  assert.deepStrictEqual([a.state, a.health], ['clash', MAX_HEALTH]);
});

test('a clash ends for both when one of them is taken out of it', () => {
  const { match } = meetOrbs();
  const [a, b] = match.fighters;
  a.doom = 2;
  a.boost = { key: 'pills', ticks: 100, damage: 1.5, speed: 1, size: 1 };
  hold(match, 4);
  assert.strictEqual(match.clash, null);
  assert.deepStrictEqual([a.state, b.state === 'clash'], ['ko', false]);
});

test('a clash does not outlast the match', () => {
  const { match } = meetOrbs();
  match.timeLeft = 3;
  hold(match, 5);
  assert.ok(match.result);
  assert.strictEqual(match.clash, null);
  assert.ok(match.fighters.every(fighter => fighter.state !== 'clash'));
});

test('no clash with one who cannot fight for it: the shots go on as before', () => {
  for (const state of ['stunned', 'down', 'drink', 'launched']) {
    const match = duel({ gap: RANGE });
    launchOrb(match, 0);
    launchOrb(match, 1);
    until(match, () => match.shots.length === 2);
    enter(match.fighters[1], state);
    match.fighters[1].stun = 500;
    hold(match, 35);    // by when the two would have met
    assert.strictEqual(match.clash, null, state);
  }
});

test('the winner of a clash in training leaves the other one standing', () => {
  const { match } = meetOrbs({ isTraining: true });
  const [, b] = match.fighters;
  Object.assign(b, { health: 1, hurtTick: match.tick + CLASH_TICKS });    // too soon after a hit to be refilled
  contest(match, presses(CLASH_PRESS_GAP, 5), nothing);
  assert.deepStrictEqual([b.health, b.state], [1, 'launched']);
});

// THE COMPUTER

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

// runs the computer as the second one against what the first is told to do, and returns what happened
function face(match, seed, first, ticks) {
  const cpu = createCpu(seed);
  const events = [], asked = [];
  for (let i = 0; i < ticks; i++) {
    const answer = cpu(match, 1);
    asked.push(answer);
    events.push(...tick(match, typeof first === 'function' ? first(i) : first, answer));
  }
  return { events, asked };
}

const countSeeds = isSo => SEEDS.filter(isSo).length;

// some of the time, and not every time
function assertSometimes(count, what) {
  assert.ok(count >= 3 && count <= SEEDS.length - 3, `${what}: ${count} of ${SEEDS.length}`);
}

test('chased, the computer replies sometimes', () => {
  assertSometimes(countSeeds(seed => {
    const match = duel({ height: 4 });
    const [a, b] = match.fighters;
    enter(b, 'launched');
    b.isChaseable = true;
    face(match, seed, IDLE_INPUT, 3);
    startAttack(a, 'attack', 'chaseHit');
    return listTypes(face(match, seed, IDLE_INPUT, MOVES.chaseHit.startup + 4).events).includes('replied');
  }), 'replies');
});

test('the computer does not always press its chase blow at once, which answers a reply', () => {
  const startedAt = seed => {
    const match = duel({ gap: 6, height: 5, energy: 0 });
    const [a, b] = match.fighters;
    enter(a, 'launched');
    Object.assign(a, { isChaseable: true });
    const cpu = createCpu(seed);
    for (let i = 0; i < 45; i++) {
      tick(match, IDLE_INPUT, cpu(match, 1));
      if (b.attack?.name === 'chaseHit') return i;
    }
    return null;
  };
  const times = SEEDS.map(startedAt).filter(at => at !== null);
  const soonest = Math.min(...times);
  assertSometimes(times.filter(at => at > soonest + 4).length, 'held back');
});

test('with a blow coming from close by, the computer shoves sometimes', () => {
  assertSometimes(countSeeds(seed => {
    const match = duel();
    enter(match.fighters[0], 'smashCharge');
    const { events } = face(match, seed, press({ meleeHeld: true }), 40);
    return events.some(event => event.type === 'shoved' && event.fighter === 1);
  }), 'shoves');
});

test('with a full bar and room, the computer goes into overtime sometimes', () => {
  assertSometimes(countSeeds(seed => {
    const match = duel({ gap: 40, energy: 0 });
    match.fighters[1].energy = MAX_ENERGY;
    return listTypes(face(match, seed, IDLE_INPUT, 600).events).includes('overtime');
  }), 'overtime');
});

test('the computer answers a shot being charged with one of its own sometimes, and the two clash', () => {
  assertSometimes(countSeeds(seed => {
    const match = duel({ gap: 30 });
    match.fighters[1].energy = ENERGY_COSTS.bigShot;
    const charge = i => press({ shot: i === 0, shotHeld: i < 60 });
    return listTypes(face(match, seed, charge, 200).events).includes('clash');
  }), 'clashes');
});

test('the computer does not answer a charged shot with a bar it is saving', () => {
  const clashes = energy => countSeeds(seed => {
    const match = duel({ gap: 30 });
    match.fighters[1].energy = energy;
    const charge = i => press({ shot: i === 0, shotHeld: i < 60 });
    return listTypes(face(match, seed, charge, 200).events).includes('clash');
  });
  const saving = clashes(MAX_ENERGY), spending = clashes(MAX_ENERGY - 1);
  assert.ok(saving <= spending / 2, `${saving} with a full bar against ${spending}`);
});

test('in a clash the computer presses at a pace of its own, never past what counts', () => {
  const counted = SEEDS.map(seed => {
    const { match } = meetOrbs();
    const cpu = createCpu(seed);
    let pressed = 0;
    while (match.clash) {
      const answer = cpu(match, 1);
      if (answer.melee) pressed++;
      tick(match, IDLE_INPUT, answer);
    }
    return pressed;
  });
  const most = Math.ceil(CLASH_TICKS / CLASH_PRESS_GAP);
  assert.ok(counted.every(count => count >= 4 && count < most), counted.join());
  assert.ok(new Set(counted).size > 2, counted.join());
});

// the same seeds against one who does the telling thing and against one who only does its like
function compare(build, first, ticks, isSo) {
  return countSeeds(seed => {
    const match = build();
    return isSo(match, face(match, seed, first, ticks));
  });
}

test('the computer goes after one who is building overtime', () => {
  const hurtWhileCharging = energy => compare(() => {
    const match = duel({ gap: 8, energy: 0 });
    match.fighters[0].energy = energy;
    return match;
  }, CHARGE, OVERTIME_HOLD_TICKS + 5, match => match.fighters[0].health < MAX_HEALTH);
  const whenBuilding = hurtWhileCharging(MAX_ENERGY), whenNot = hurtWhileCharging(0);
  assert.ok(whenBuilding >= whenNot + 5, `${whenBuilding} against ${whenNot}`);
});

test('the computer punishes a shove that met nobody', () => {
  const hurtAfter = first => compare(() => duel({ gap: 4, energy: 0 }), first, SHOVE_LENGTH,
    match => match.fighters[0].health < MAX_HEALTH);
  const whiffer = () => {
    const match = duel({ gap: 4, energy: 0 });
    match.fighters[0].energy = ENERGY_COSTS.shove;
    return match;
  };
  const afterShove = compare(whiffer, i => (i === 0 ? SHOVE_PRESS : IDLE_INPUT), SHOVE_LENGTH,
    match => match.fighters[0].health < MAX_HEALTH);
  const afterNothing = hurtAfter(IDLE_INPUT);
  assert.ok(afterShove >= afterNothing + 5, `${afterShove} against ${afterNothing}`);
});

// two computers to the end, with everything that happened
function playComputers(seed) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) } });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  const events = [];
  while (!match.result) {
    step(match, [cpus[0](match, 0), cpus[1](match, 1)]);
    events.push(...match.events);
  }
  return events;
}

test('between themselves two computers shove, reply and go into overtime', () => {
  const seen = new Set(SEEDS.flatMap(seed => listTypes(playComputers(seed))));
  for (const type of ['shoved', 'replied', 'overtime']) assert.ok(seen.has(type), type);
});

// both fire a charged shot from the start, press for a while each, and then the computers finish it
test('a match with a clash in it replays exactly from what was asked', () => {
  const start = () => createMatch({ keys: ['djox', 'rajs'], seed: 3, arena: { rocks: [] } });
  const match = start();
  match.fighters.forEach(fighter => { fighter.energy = MAX_ENERGY; });
  const cpus = [createCpu(6), createCpu(7)];
  const volley = i => press({ shot: i === 0, shotHeld: i < 50 });
  const asked = [], events = [];
  while (!match.result) {
    const i = match.tick;
    let inputs = [cpus[0](match, 0), cpus[1](match, 1)];
    if (i < 80) inputs = [volley(i), volley(i)];
    else if (match.clash) inputs[0] = presses(CLASH_PRESS_GAP, 8)(i);
    asked.push(inputs);
    step(match, inputs);
    events.push(...match.events);
  }
  assert.ok(listTypes(events).includes('clash'));
  const again = start();
  again.fighters.forEach(fighter => { fighter.energy = MAX_ENERGY; });
  asked.forEach(inputs => step(again, inputs));
  assert.deepStrictEqual(again, match);
});
