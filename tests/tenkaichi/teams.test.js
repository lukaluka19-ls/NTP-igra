// Two and three a side: who is locked on to whom, what reaches the others, and when one is out and a side has lost.

import test from 'node:test';
import assert from 'node:assert';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { takeFingerprint } from '../../src/tenkaichi/sim/fingerprint.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, SHOTS } from '../../src/tenkaichi/sim/moves.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import { isOut } from '../../src/tenkaichi/sim/teams.js';
import { COMBO_DAMAGE, MAX_ENERGY, MAX_HEALTH, SHOVE, THROW } from '../../src/tenkaichi/sim/tuning.js';

const TOUCH = 1.1;    // metres between two bodies, within reach of a jab
const FAR_OFF = 40;
const KEYS = ['djox', 'rajs', 'neven', 'gari', 'mirta', 'kofi'];

const press = changes => ({ ...IDLE_INPUT, ...changes });
const NEXT = press({ nextTarget: true }), LAST = press({ prevTarget: true });

const startTeams = (size, options = {}) => createMatch({ keys: KEYS.slice(0, size * 2), seed: 3, ...options });

// one tick; asked: { index: input }, the others ask for nothing. Returns the events of it
function tick(match, asked = {}) {
  step(match, match.fighters.map((_, i) => asked[i] ?? IDLE_INPUT));
  return match.events;
}

function hold(match, ticks, asked) {
  return Array.from({ length: ticks }, () => tick(match, asked)).flat();
}

function put(match, spots) {
  spots.forEach(([x, z], i) => Object.assign(match.fighters[i].pos, { x, y: 0, z }));
}

const putOut = fighter => {
  enter(fighter, 'ko');
  fighter.health = 0;
};

test('each side starts in a row, everyone locked on to the one across', () => {
  const { fighters } = startTeams(3);
  assert.deepStrictEqual(fighters.map(({ team }) => team), [0, 0, 0, 1, 1, 1]);
  assert.deepStrictEqual(fighters.map(({ target }) => target), [3, 4, 5, 0, 1, 2]);
  fighters.forEach(({ pos, target }) => {
    assert.strictEqual(pos.x, fighters[target].pos.x);
    assert.strictEqual(pos.z, -fighters[target].pos.z);
  });
});

test('nobody of a side of three starts in a rock', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const match = startTeams(3, { seed, arena: { rocks: scatterRocks(seed) } });
    const before = match.fighters.map(({ pos }) => ({ ...pos }));
    tick(match);
    assert.deepStrictEqual(match.fighters.map(({ pos }) => ({ ...pos })), before, `seed ${seed}`);
  }
});

// THE TARGET

test('the next one is asked for in turn, round and round, and the last one the other way', () => {
  const match = startTeams(3);
  const [me] = match.fighters;
  const follow = asked => {
    tick(match, { 0: asked });
    return me.target;
  };
  assert.deepStrictEqual([NEXT, NEXT, NEXT, LAST, LAST].map(follow), [4, 5, 3, 5, 4]);
});

test('one who is out is passed over', () => {
  const match = startTeams(3);
  putOut(match.fighters[4]);
  tick(match, { 0: NEXT });
  assert.strictEqual(match.fighters[0].target, 5);
});

test('with only one left of the other side a press changes nothing', () => {
  const match = startTeams(2);
  putOut(match.fighters[3]);
  tick(match, { 0: NEXT });
  assert.strictEqual(match.fighters[0].target, 2);
});

test('once the target is out, the nearest one still standing is locked on to', () => {
  const match = startTeams(3);
  put(match, [[0, 0], [30, 0], [-30, 0], [0, 5], [20, 5], [-8, 5]]);
  putOut(match.fighters[3]);
  tick(match);
  assert.strictEqual(match.fighters[0].target, 5);
});

test('a fighter turns to the new target', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0, -FAR_OFF], [0, 10], [10, 0]]);
  tick(match, { 0: NEXT });
  hold(match, 60);
  assert.ok(Math.abs(match.fighters[0].yaw - Math.PI / 2) < 0.01, `${match.fighters[0].yaw}`);
});

test('a move goes on against the one it was begun on, though another is locked on to', () => {
  const match = startTeams(2, { abilities: KEYS.slice(0, 4).map(() => ({ super: 'skewer' })) });
  const [me, , first] = match.fighters;
  me.energy = MAX_ENERGY;
  tick(match, { 0: press({ super: true }) });
  tick(match, { 0: NEXT });
  assert.strictEqual(me.target, 3);
  hold(match, 2);
  const [mark] = match.things;
  assert.ok(Math.hypot(mark.pos.x - first.pos.x, mark.pos.z - first.pos.z) < 0.1);
});

// WHO IS MET

test('a blow meets another of theirs who stands in its way, and nobody of its own side', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0.4, TOUCH], [0, FAR_OFF], [-0.4, TOUCH]]);
  startAttack(match.fighters[0], 'attack', 'jab', { string: 'P' });
  hold(match, MOVES.jab.startup + MOVES.jab.active);
  assert.ok(match.fighters[3].health < MAX_HEALTH);
  assert.strictEqual(match.fighters[1].health, MAX_HEALTH);
});

test('a shot passes one of its own side and hits the first of theirs', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0, 6], [0, 20], [0, 12]]);
  startAttack(match.fighters[0], 'shoot', 'smallShot');
  hold(match, SHOTS.smallShot.startup + 60);
  assert.deepStrictEqual(match.fighters.map(({ health }) => health < MAX_HEALTH), [false, false, false, true]);
});

test('a shot sent back goes for the one it came from', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [15, 0], [0, 12], [15, 12]]);
  startAttack(match.fighters[0], 'shoot', 'smallShot');
  let [shot] = match.shots;
  while (!shot || Math.abs(shot.pos.z - 12) > 2) {
    tick(match);
    [shot] = match.shots;
  }
  hold(match, 1, { 2: press({ block: true, blockTap: true }) });
  while (match.shots[0]?.owner === 0) tick(match, { 2: press({ block: true }) });
  assert.deepStrictEqual([match.shots[0].owner, match.shots[0].target], [2, 0]);
});

test('the ring of a shove knocks away everyone of theirs around', () => {
  const match = startTeams(3);
  put(match, [[0, 0], [0, -TOUCH], [FAR_OFF, 0], [TOUCH, 0], [-TOUCH, 0], [0, FAR_OFF]]);
  match.fighters[0].energy = MAX_ENERGY;
  tick(match, { 0: press({ block: true, melee: true }) });
  const thrown = hold(match, SHOVE.startup + SHOVE.active).filter(({ type }) => type === 'launched').map(({ fighter }) => fighter);
  assert.deepStrictEqual(thrown, [3, 4]);
});

test('bodies of one side do not stand in each other', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0.2, 0], [0, 20], [10, 20]]);
  tick(match);
  const [a, b] = match.fighters;
  assert.ok(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > 0.99);
});

// HOLDS

test('of two who reach for the same one, one gets them', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0, 2 * TOUCH], [0, TOUCH], [FAR_OFF, 0]]);
  match.fighters[1].target = 2;
  match.fighters[1].yaw = Math.PI;
  [0, 1].forEach(i => startAttack(match.fighters[i], 'throw', 'throw'));
  const events = hold(match, THROW.startup + THROW.holdTicks - 1);
  assert.deepStrictEqual(events.filter(({ type }) => type === 'grabbed').map(({ fighter }) => fighter), [0]);
  assert.strictEqual(match.fighters[2].heldBy, 0);
});

test('a blow of one of theirs on the thrower frees the one held', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [FAR_OFF, 0], [0, TOUCH], [0, -TOUCH]]);
  match.fighters[3].target = 0;
  match.fighters[3].yaw = 0;
  startAttack(match.fighters[0], 'throw', 'throw');
  hold(match, THROW.startup + 1);
  assert.strictEqual(match.fighters[2].state, 'held');
  startAttack(match.fighters[3], 'attack', 'jab', { string: 'P' });
  hold(match, MOVES.jab.startup + 1);
  assert.notStrictEqual(match.fighters[2].state, 'held');
  assert.strictEqual(match.fighters[2].health, MAX_HEALTH);
});

// TWO ON ONE

// both stand by one of theirs and strike them in turn, so that the next blow always comes in time
function gangUp(match, ticks) {
  const [one, other, victim] = match.fighters;
  put(match, [[0, 0], [0, 2 * TOUCH], [0, TOUCH], [FAR_OFF, 0]]);
  Object.assign(other, { target: 2, yaw: Math.PI });
  const events = [];
  for (let i = 0; i < ticks && !STATES_CLEAR.includes(victim.state); i++) {
    if (i % 12 === 0) startAttack(i % 24 === 0 ? one : other, 'attack', 'jab', { string: 'P' });
    events.push(...tick(match));
  }
  return events;
}
const STATES_CLEAR = ['launched', 'tumble'];

test('two on one do no more than one combo may, and then throw them clear', () => {
  const match = startTeams(2);
  const events = gangUp(match, 600);
  const [, , victim] = match.fighters;
  assert.ok(STATES_CLEAR.includes(victim.state), victim.state);
  assert.strictEqual(victim.isChaseable, false);
  assert.ok(MAX_HEALTH - victim.health <= COMBO_DAMAGE + 1e-6, `${MAX_HEALTH - victim.health}`);
  assert.ok(events.filter(({ type }) => type === 'hit').length > 4);
});

// OUT

test('one who is out lies there, meets nothing, and the match goes on', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [FAR_OFF, 0], [0, TOUCH], [FAR_OFF, 10]]);
  putOut(match.fighters[2]);
  tick(match);
  assert.strictEqual(match.result, null);
  startAttack(match.fighters[0], 'attack', 'jab', { string: 'P' });
  assert.deepStrictEqual(hold(match, 60).filter(({ type }) => type === 'hit' || type === 'ko'), []);
  assert.strictEqual(match.fighters[2].state, 'ko');
});

test('two blows on one tick put one out once', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [0, 2 * TOUCH], [0, TOUCH], [FAR_OFF, 0]]);
  Object.assign(match.fighters[1], { target: 2, yaw: Math.PI });
  match.fighters[2].health = 1;
  [0, 1].forEach(i => startAttack(match.fighters[i], 'attack', 'jab', { string: 'P' }));
  const events = hold(match, MOVES.jab.startup + MOVES.jab.active);
  assert.strictEqual(events.filter(({ type }) => type === 'ko').length, 1);
});

test('a side has lost when all of it is out', () => {
  const match = startTeams(2);
  putOut(match.fighters[2]);
  tick(match);
  assert.strictEqual(match.result, null);
  putOut(match.fighters[3]);
  tick(match);
  assert.deepStrictEqual(match.result, { winner: 0, by: 'ko' });
});

test('on time the side with more health left in all wins', () => {
  const match = startTeams(2);
  [100, 20, 70, 60].forEach((health, i) => { match.fighters[i].health = health; });
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual(match.result, { winner: 1, by: 'time' });
});

test('a count that runs out puts one out though another of theirs is out already', () => {
  const match = startTeams(3);
  putOut(match.fighters[1]);
  match.fighters[0].doom = 1;
  tick(match);
  assert.ok(isOut(match.fighters[0]));
  assert.strictEqual(match.result, null);
});

// THE CLASH AMONG MORE

test('two are locked in a clash while the others fight on', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [10, 0], [0, 20], [10, 20]]);
  [0, 2].forEach(i => startAttack(match.fighters[i], 'shoot', 'bigShot'));
  while (!match.clash) tick(match);
  assert.deepStrictEqual(match.clash.between, [0, 2]);
  assert.deepStrictEqual(match.fighters.map(({ state }) => state === 'clash'), [true, false, true, false]);
  tick(match, { 1: press({ z: 1 }) });
  assert.ok(match.fighters[1].vel.z > 0);
});

// MOVES THAT MEET MORE THAN ONE

const abilityFor = (slot, key) => KEYS.slice(0, 4).map((_, i) => (i === 0 ? { [slot]: key } : {}));

test('the barbell sweeps everyone of theirs around', () => {
  const match = startTeams(2, { abilities: abilityFor('signature', 'barbell') });
  put(match, [[0, 0], [FAR_OFF, 0], [0, TOUCH], [0, -TOUCH]]);
  match.fighters[0].energy = MAX_ENERGY;
  tick(match, { 0: press({ signature: true }) });
  hold(match, 60);
  assert.ok(match.fighters[2].health < MAX_HEALTH && match.fighters[3].health < MAX_HEALTH);
});

test('the flood slows and drains their side and speeds its own', () => {
  const match = startTeams(2, { abilities: abilityFor('super', 'flood') });
  match.fighters[0].energy = MAX_ENERGY;
  tick(match, { 0: press({ super: true }) });
  hold(match, 160);
  assert.deepStrictEqual(match.fighters.map(({ health }) => health < MAX_HEALTH), [false, false, true, true]);
  assert.deepStrictEqual(match.fighters.map(({ wading }) => wading.pace < 1), [false, false, true, true]);
});

test('a trap springs for whoever of theirs steps on it', () => {
  const match = startTeams(2, { abilities: abilityFor('signature', 'foosball') });
  match.fighters[0].energy = MAX_ENERGY;
  tick(match, { 0: press({ signature: true }) });
  hold(match, 20);
  match.fighters.forEach((fighter, i) => { fighter.pos.x = i * 12 + 15; });
  hold(match, 40);
  const [trap] = match.things;
  assert.strictEqual(trap.sprung, 0);
  Object.assign(match.fighters[1].pos, trap.pos);
  tick(match);
  assert.strictEqual(trap.sprung, 0);
  match.fighters[1].pos.x = 30;
  Object.assign(match.fighters[3].pos, trap.pos);
  tick(match);
  assert.strictEqual(trap.sprung, 1);
});

// THE COMPUTER

function playComputers(size, seed, watch = () => {}) {
  const match = startTeams(size, { seed, arena: { rocks: scatterRocks(seed) } });
  const cpus = match.fighters.map((_, i) => createCpu(seed * 10 + i));
  while (!match.result) {
    step(match, cpus.map((cpu, i) => cpu(match, i)));
    watch(match);
  }
  return match;
}

test('computers fight it out two and three a side, within the time and the same each time', () => {
  for (const size of [2, 3]) {
    const [first, again] = [1, 2].map(() => takeFingerprint(playComputers(size, 5)));
    assert.strictEqual(first, again);
  }
  const matches = [1, 2, 3, 4, 5, 6].map(seed => playComputers(2 + seed % 2, seed));
  assert.ok(matches.filter(({ result }) => result.by === 'ko').length >= 5);
});

test('three computers do not all go for the same one for long', () => {
  let together = 0, ticks = 0;
  playComputers(3, 9, ({ fighters }) => {
    const [, , , ...theirs] = fighters;
    if (theirs.some(isOut) || fighters.slice(0, 3).some(isOut)) return;
    ticks++;
    if (new Set(theirs.map(({ target }) => target)).size === 1) together++;
  });
  assert.ok(together < ticks * 0.2, `${together} of ${ticks} ticks`);
});

test('a computer turns to one who comes at it from the side', () => {
  const match = startTeams(2);
  put(match, [[0, 0], [FAR_OFF, 0], [0, 30], [2, 0]]);
  const cpu = createCpu(4);
  match.fighters[3].target = 0;
  match.fighters[3].yaw = -Math.PI / 2;
  enter(match.fighters[3], 'smashCharge');
  tick(match, { 0: cpu(match, 0), 3: press({ meleeHeld: true }) });
  tick(match, { 0: cpu(match, 0), 3: press({ meleeHeld: true }) });
  assert.strictEqual(match.fighters[0].target, 3);
});

// `first` takes hold of `second` on the very tick that one takes hold of `third`
function chainGrabs([first, second, third]) {
  const grab = { signature: 'none', super: 'bench' };
  const match = startTeams(2, { arena: { rocks: [] }, abilities: Array(4).fill(grab) });
  const [taker, taken, last] = [first, second, third].map(i => match.fighters[i]);
  put(match, Array.from({ length: 4 }, () => [0, FAR_OFF]));
  Object.assign(taken.pos, { x: 0, z: 0 });
  Object.assign(taker.pos, { x: 1.2, z: 1.1 });
  Object.assign(last.pos, { x: -1.2, z: 1.1 });
  Object.assign(taker, { target: second, energy: MAX_ENERGY });
  Object.assign(taken, { target: third, energy: MAX_ENERGY });
  [[taker, taken], [taken, last]].forEach(([from, to]) => {
    from.yaw = from.heading = Math.atan2(to.pos.x - from.pos.x, to.pos.z - from.pos.z);
  });
  tick(match, { [first]: press({ super: true }), [second]: press({ super: true }) });
  for (let i = 0; i < 40 && taken.state !== 'held'; i++) tick(match);
  return [taker, taken, last].map(({ state }) => state === 'held');
}

test('one taken hold of on the tick they take hold of somebody takes nobody, whoever comes first', () => {
  for (const chain of [[0, 2, 1], [1, 2, 0], [2, 0, 3], [3, 0, 2]]) {
    assert.deepStrictEqual(chainGrabs(chain), [false, true, false], `${chain}`);
  }
});

test('a combo remembers who struck last, also when that one was in it before', () => {
  const match = startTeams(2);
  const [first, second, victim] = match.fighters;
  put(match, [[-TOUCH, 0], [TOUCH, 0], [0, 0], [0, FAR_OFF]]);
  for (const attacker of [first, second, first]) strike(match, { attacker, defender: victim, move: MOVES.jab, power: 0, source: attacker });
  assert.deepStrictEqual(victim.juggle.by, [1, 0]);
});
