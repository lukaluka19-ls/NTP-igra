// The four attack options: the aimed smash, the point-blank blast, the vanish and the throw.

import test from 'node:test';
import assert from 'node:assert';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { createDummy } from '../../src/tenkaichi/sim/dummy.js';
import { createFighter, enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, lengthOf } from '../../src/tenkaichi/sim/moves.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { spawnShot } from '../../src/tenkaichi/sim/shots.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  BODY_RADIUS, COMBO_DAMAGE, ENERGY_COSTS, GET_UP_TICKS, MAX_ENERGY, MAX_HEALTH, PERFECT_REPEAT, PERFECT_TICKS, SHOVE,
  SMASH_HOLD_TICKS, THROW, THROW_PRESS_WINDOW, VANISH,
} from '../../src/tenkaichi/sim/tuning.js';
import { createReplay, createSeededMatch, createTape, recordTape, stepFromTape } from '../../src/tenkaichi/scenes/replay.js';
import { createCueQueue } from '../../src/tenkaichi/scenes/cues.js';
import { pickCue } from '../../src/tenkaichi/view/fighter/clips.js';
import { createShoutBoard } from '../../src/tenkaichi/view/hud/hudReadouts.js';

const TOUCH = 1.1;    // metres between the two, within reach of a jab
const RANGE = 20;
const MIN_GAP = 2 * BODY_RADIUS;
const THROW_MISS = THROW.startup + THROW.active + THROW.recovery;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const PUNCH = press({ melee: true, meleeHeld: true });
const HOLD = press({ meleeHeld: true });
const SHOT = press({ shot: true, shotHeld: true });
const KICK = press({ kick: true });
const BOTH = press({ melee: true, meleeHeld: true, kick: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const TAP_LEFT = press({ block: true, blockTap: true, x: -1 });
const TAP_RIGHT = press({ block: true, blockTap: true, x: 1 });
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
function duel({ gap = TOUCH, height = 0, energy = MAX_ENERGY, abilities, isTraining, keys = ['djox', 'rajs'] } = {}) {
  const match = createMatch({ keys, seed: 7, abilities, isTraining });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = b.energy = energy;
  return match;
}

// AIMED SMASH

// charges a smash and lets it go with `aim` held; returns once it has landed
function smash(match, aim = {}, charging = {}) {
  tick(match, PUNCH);
  hold(match, SMASH_HOLD_TICKS + 6, { ...HOLD, ...charging });
  const [a] = match.fighters;
  assert.strictEqual(a.state, 'smashCharge');
  tick(match, press(aim));
  until(match, () => match.fighters[1].state === 'launched', press(aim));
}

test('a smash let go with no direction, or forwards or back, sends them straight away as before', () => {
  const plain = duel();
  smash(plain);
  const { vel } = plain.fighters[1];
  assert.ok(vel.z > 0.3 && Math.abs(vel.x) < 1e-9, JSON.stringify(vel));
  for (const z of [1, -1]) {
    const match = duel();
    smash(match, { z });
    assert.deepStrictEqual(match.fighters[1].vel, vel, `z ${z}`);
  }
});

test('up held as a smash is let go sends them upwards', () => {
  const match = duel();
  smash(match, { y: 1 });
  const { vel } = match.fighters[1];
  assert.ok(vel.y > 2 * Math.hypot(vel.x, vel.z) && vel.z > 0, JSON.stringify(vel));
});

test('down held as a smash is let go slams them into the ground, from where they bounce and lie', () => {
  const air = duel({ height: 12 });
  smash(air, { y: -1 });
  assert.ok(air.fighters[1].vel.y < -2 * Math.abs(air.fighters[1].vel.z), JSON.stringify(air.fighters[1].vel));

  const ground = duel();
  smash(ground, { y: -1 });
  const [, b] = ground.fighters;
  let highest = 0;
  until(ground, () => {
    highest = Math.max(highest, b.pos.y);
    return b.state === 'down';
  });
  assert.ok(highest > 0.5 && highest < 3, `bounced to ${highest} m`);
  assert.strictEqual(b.pos.y, 0);
});

test('a side held as a smash is let go sends them to that side of the attacker', () => {
  // at yaw 0 the attacker's right is towards negative x
  for (const [x, way] of [[1, -1], [-1, 1]]) {
    const match = duel();
    smash(match, { x });
    const { vel } = match.fighters[1];
    assert.ok(vel.x * way > 2 * Math.abs(vel.z) && vel.z > 0, `${x}: ${JSON.stringify(vel)}`);
  }
});

test('a stick barely pushed aside aims nothing, and a direction let go of before the smash does not count', () => {
  const nudged = duel();
  smash(nudged, { x: 0.3 });
  assert.ok(Math.abs(nudged.fighters[1].vel.x) < 1e-9);
  const released = duel();
  smash(released, {}, { y: 1 });
  assert.ok(released.fighters[1].vel.y < released.fighters[1].vel.z);
});

const AIMS = Object.freeze({ up: { y: 1 }, down: { y: -1 }, left: { x: -1 }, right: { x: 1 } });

for (const [way, aim] of Object.entries(AIMS)) {
  test(`a smash aimed ${way} can be chased, from the ground and from high up`, () => {
    for (const height of [0, 10]) {
      const match = duel({ height });
      smash(match, aim);
      const [a, b] = match.fighters;
      const before = b.health;
      hold(match, MOVES.smash.active + 2);
      tick(match, CHASE);
      assert.strictEqual(a.state, 'chase', `${height} m`);
      tick(match, PUNCH);
      until(match, () => b.health < before || a.state === 'idle' || a.state === 'hover');
      assert.ok(b.health < before, `${height} m: the chase missed`);
    }
  });
}

// POINT-BLANK BLAST

// a jab that has just landed
function landJab(match) {
  tick(match, PUNCH);
  until(match, () => match.fighters[0].attack?.hasHit);
}

test('the shot button after a blow of a combo has landed ends it with a blast, for energy', () => {
  const match = duel({ energy: 50 });
  const [a, b] = match.fighters;
  landJab(match);
  const energy = a.energy;
  tick(match, SHOT);
  assert.deepStrictEqual([a.state, a.attack.name], ['attack', 'blast']);
  assert.strictEqual(a.energy, energy - ENERGY_COSTS.blast);
  const before = b.health;
  const events = until(match, () => b.health < before, SHOT);
  assert.ok(listTypes(events).includes('blasted') && listTypes(events).includes('launched'));
  assert.deepStrictEqual([before - b.health, b.isChaseable, a.combo.hits], [MOVES.blast.damage, false, 2]);
  hold(match, lengthOf(MOVES.blast), SHOT);
  assert.strictEqual(match.shots.length, 0);
});

test('a blast catches a body that the last blow of the combo has sent flying', () => {
  const match = duel();
  const [a, b] = match.fighters;
  for (const name of ['jab', 'cross', 'hook', 'straight']) {
    tick(match, PUNCH);
    until(match, () => a.attack?.name === name && a.attack.hasHit);
  }
  assert.strictEqual(b.state, 'launched');
  const before = b.health;
  tick(match, SHOT);
  until(match, () => b.health < before || a.state !== 'attack');
  assert.ok(b.health < before);
});

test('without a blow landed, without energy or against a guard the shot button does nothing in a combo', () => {
  const whiff = duel({ gap: RANGE });
  tick(whiff, PUNCH);
  hold(whiff, THROW_PRESS_WINDOW);
  tick(whiff, SHOT);
  hold(whiff, lengthOf(MOVES.jab) - THROW_PRESS_WINDOW - 2);
  assert.deepStrictEqual([whiff.fighters[0].state, whiff.fighters[0].energy, whiff.shots.length], ['attack', MAX_ENERGY, 0]);

  const poor = duel({ energy: 0 });
  landJab(poor);
  poor.fighters[0].energy = ENERGY_COSTS.blast - 1;
  tick(poor, SHOT);
  assert.deepStrictEqual([poor.fighters[0].attack.name, poor.fighters[0].energy], ['jab', ENERGY_COSTS.blast - 1]);

  const guarded = duel();
  tick(guarded, PUNCH, BLOCK);
  until(guarded, () => guarded.fighters[0].attack?.hasHit, IDLE_INPUT, BLOCK);
  tick(guarded, SHOT, BLOCK);
  assert.strictEqual(guarded.fighters[0].attack.name, 'jab');
});

test('a blast is not had on one who is too far off for it', () => {
  const match = duel();
  const [a, b] = match.fighters;
  landJab(match);
  b.pos.z = a.pos.z + MIN_GAP + MOVES.blast.lunge + 1;
  tick(match, SHOT);
  assert.deepStrictEqual([a.attack.name, a.energy > ENERGY_COSTS.blast], ['jab', true]);
});

// a combo under way on a second fighter who cannot do anything about it
function holdHelpless(match, ticks = 120) {
  const [a, b] = match.fighters;
  enter(b, 'stunned');
  b.stun = ticks;
  a.combo = { hits: 1, damage: 2 };
  b.juggle = { ...a.combo, drain: 0, by: [0] };
}

test('the shot button in a blow that has not landed yet does nothing, though the combo has', () => {
  const match = duel();
  const [a] = match.fighters;
  landJab(match);
  tick(match, PUNCH);
  until(match, () => a.attack.name === 'cross');
  const { energy } = a;
  tick(match, SHOT);
  assert.deepStrictEqual([a.attack.name, a.energy], ['cross', energy]);
});

test('a combo has one blast, and the next combo has its own', () => {
  const match = duel();
  const [a, b] = match.fighters;
  landJab(match);
  tick(match, SHOT);
  until(match, () => a.attack?.name === 'blast' && a.attack.hasHit);
  enter(b, 'stunned');
  b.stun = 120;
  until(match, () => a.state === 'idle');
  b.pos = { ...a.pos, z: a.pos.z + TOUCH };
  landJab(match);
  const { energy } = a;
  tick(match, SHOT);
  assert.deepStrictEqual([a.attack.name, a.energy], ['jab', energy]);

  until(match, () => a.state === 'idle' && b.state === 'idle');
  b.pos = { ...a.pos, z: a.pos.z + TOUCH };
  landJab(match);
  tick(match, SHOT);
  assert.strictEqual(a.attack.name, 'blast');
});

test('a chase blow that has not landed cannot be turned into a blast, so it can still be replied to', () => {
  const match = duel({ height: 5 });
  const [a, b] = match.fighters;
  enter(b, 'tumble');
  a.combo = { hits: 1, damage: 2 };
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  startAttack(a, 'attack', 'chaseHit');
  tick(match, SHOT);
  assert.strictEqual(a.attack.name, 'chaseHit');
  hold(match, MOVES.chaseHit.startup - 3);
  const events = [...tick(match, IDLE_INPUT, TAP_BLOCK), ...hold(match, 3)];
  assert.ok(listTypes(events).includes('replied'));
});

test('a blast on the tick they get up or land does not depend on which fighter asks', () => {
  for (const attacker of [0, 1]) {
    for (const [state, ticks, expected] of [['getUp', GET_UP_TICKS - 1, 'jab'], ['tumble', 5, 'blast']]) {
      const match = duel();
      const me = match.fighters[attacker], foe = match.fighters[1 - attacker];
      startAttack(me, 'attack', 'jab');
      Object.assign(me.attack, { hasHit: true, tick: 8 });
      me.combo = { hits: 1, damage: 2 };
      enter(foe, state);
      foe.stateTicks = ticks;
      step(match, attacker === 0 ? [SHOT, IDLE_INPUT] : [IDLE_INPUT, SHOT]);
      assert.strictEqual(me.attack?.name, expected, `${state}, fighter ${attacker}`);
    }
  }
});

test('a blast does no more than the combo has room for', () => {
  const match = duel();
  const [a, b] = match.fighters;
  landJab(match);
  a.combo.damage = COMBO_DAMAGE - 1;
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  const before = b.health;
  tick(match, SHOT);
  until(match, () => b.health < before);
  assert.strictEqual(before - b.health, 1);
});

// VANISH

// a jab on its way at the second fighter's block, who answers it with `answer` just before it lands
function jabAndAnswer(answer, { energy = MAX_ENERGY, lead = 1 } = {}) {
  const match = duel({ energy });
  tick(match, PUNCH);
  hold(match, MOVES.jab.startup - lead - 1);
  const events = [...tick(match, IDLE_INPUT, answer), ...hold(match, lead + 2, IDLE_INPUT, BLOCK)];
  return { match, events, a: match.fighters[0], b: match.fighters[1] };
}

test('a block tapped with a side just before a blow lands puts them beside the attacker, who is open', () => {
  const { events, a, b } = jabAndAnswer(TAP_LEFT);
  assert.ok(listTypes(events).includes('vanished'));
  assert.deepStrictEqual([b.health, b.energy, a.state], [MAX_HEALTH, MAX_ENERGY - ENERGY_COSTS.vanish, 'stunned']);
  assert.ok(Math.abs(Math.abs(b.pos.x - a.pos.x) - VANISH.gap) < 0.05, `${b.pos.x - a.pos.x} m aside`);
  assert.ok(Math.abs(b.pos.z - a.pos.z) < 0.05);
  assert.ok(Math.abs(Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z) - b.yaw) < 1e-9, 'faces the attacker');
  assert.ok(a.stun > MOVES.jab.startup + 4);
});

test('with the controls swapped, the side of a vanish is swapped too', () => {
  const match = duel();
  match.fighters[1].reversed = 600;
  tick(match, PUNCH);
  hold(match, MOVES.jab.startup - 2);
  tick(match, IDLE_INPUT, TAP_LEFT);
  hold(match, 3, IDLE_INPUT, BLOCK);
  assert.ok(match.fighters[1].pos.x > 1, `${match.fighters[1].pos.x}`);
});

test('left and right come out on opposite sides', () => {
  // the second fighter faces -z, so their left is towards negative x
  assert.ok(jabAndAnswer(TAP_LEFT).b.pos.x < -1);
  assert.ok(jabAndAnswer(TAP_RIGHT).b.pos.x > 1);
});

test('the one who vanished can strike the attacker before they recover', () => {
  const { match, a, b } = jabAndAnswer(TAP_LEFT);
  tick(match, IDLE_INPUT, PUNCH);
  until(match, () => a.health < MAX_HEALTH || b.state === 'idle', IDLE_INPUT, IDLE_INPUT, 40);
  assert.ok(a.health < MAX_HEALTH);
});

test('a tap without a direction is still a perfect block, and so is one with a side short of energy', () => {
  for (const [answer, energy] of [[TAP_BLOCK, MAX_ENERGY], [TAP_LEFT, ENERGY_COSTS.vanish - 1]]) {
    const { events, b } = jabAndAnswer(answer, { energy });
    assert.ok(listTypes(events).includes('perfect') && !listTypes(events).includes('vanished'));
    assert.ok(Math.abs(b.pos.x) < 1e-9);
  }
});

test('a tap too early, or one that is mashed, does not vanish', () => {
  const early = duel();
  const [, b] = early.fighters;
  tick(early, IDLE_INPUT, TAP_LEFT);
  hold(early, PERFECT_TICKS, IDLE_INPUT, BLOCK);
  const events = [...tick(early, PUNCH, BLOCK), ...hold(early, MOVES.jab.startup + 2, IDLE_INPUT, BLOCK)];
  assert.deepStrictEqual([listTypes(events).includes('blocked'), b.energy], [true, MAX_ENERGY]);

  const mashed = duel();
  tick(mashed, IDLE_INPUT, TAP_LEFT);
  hold(mashed, PERFECT_REPEAT - 8, IDLE_INPUT, BLOCK);
  tick(mashed, PUNCH, BLOCK);
  hold(mashed, MOVES.jab.startup - 2, IDLE_INPUT, BLOCK);
  const again = [...tick(mashed, IDLE_INPUT, TAP_LEFT), ...hold(mashed, 3, IDLE_INPUT, BLOCK)];
  assert.ok(listTypes(again).includes('blocked') && !listTypes(again).includes('vanished'));
});

test('a chase blow is still replied to, with a side held or not', () => {
  const match = duel({ height: 5 });
  const [a, b] = match.fighters;
  enter(b, 'tumble');
  startAttack(a, 'attack', 'chaseHit');
  hold(match, MOVES.chaseHit.startup - 2);
  const events = [...tick(match, IDLE_INPUT, TAP_LEFT), ...hold(match, 3)];
  assert.ok(listTypes(events).includes('replied') && !listTypes(events).includes('vanished'));
  assert.strictEqual(b.energy, MAX_ENERGY - ENERGY_COSTS.reply);
});

test('a shot met with a side held is parried as before', () => {
  const match = duel({ gap: 8 });
  const [, b] = match.fighters;
  spawnShot(match, 0, 'smallShot');
  until(match, () => match.shots[0].pos.z > b.pos.z - 2.5);
  const events = [...tick(match, IDLE_INPUT, TAP_LEFT), ...hold(match, 6, IDLE_INPUT, BLOCK)];
  assert.ok(listTypes(events).includes('perfect') && !listTypes(events).includes('vanished'));
});

// THROW

// the first one throws the second; returns once they have hold
function grab(match, second) {
  tick(match, BOTH, second);
  return until(match, () => match.fighters[1].state === 'held', IDLE_INPUT, second, THROW.startup + 2);
}

test('melee and kick together, close up, grab them and then throw them', () => {
  const match = duel();
  const [a, b] = match.fighters;
  const events = grab(match);
  assert.ok(listTypes(events).includes('grabbed'));
  assert.deepStrictEqual([a.state, b.health], ['throw', MAX_HEALTH]);
  hold(match, THROW.holdTicks - 1);
  assert.strictEqual(b.state, 'held');
  tick(match);
  assert.deepStrictEqual([b.state, b.health, b.isChaseable], ['launched', MAX_HEALTH - THROW.damage, false]);
  until(match, () => a.state === 'idle', IDLE_INPUT, IDLE_INPUT, THROW.follow + 1);
});

test('pressed a few ticks apart, in either order, they throw with no blow of either', () => {
  for (let apart = 1; apart <= THROW_PRESS_WINDOW; apart++) {
    for (const [first, second] of [[PUNCH, KICK], [KICK, PUNCH], [PUNCH, BOTH]]) {
      for (const energy of [0, MAX_ENERGY]) {
        const match = duel({ energy });
        const [a, b] = match.fighters;
        const events = [...tick(match, first), ...hold(match, apart - 1)];
        events.push(...tick(match, second), ...hold(match, THROW.startup + THROW.holdTicks + 2));
        const what = `${apart} apart, ${energy} energy, ${JSON.stringify([first.melee, second.melee])}`;
        assert.ok(listTypes(events).includes('grabbed'), what);
        assert.strictEqual(listTypes(events).filter(type => type === 'hit').length, 1, what);
        assert.strictEqual(b.health, MAX_HEALTH - THROW.damage, what);
        assert.strictEqual(a.energy > energy - 1, true, what);
      }
    }
  }
});

test('pressed further apart, as when a string is rolled fast, they are the two blows', () => {
  for (const apart of [THROW_PRESS_WINDOW + 1, THROW_PRESS_WINDOW + 2]) {
    for (const [first, second, names] of [[PUNCH, KICK, ['jab', 'midKick']], [KICK, PUNCH, ['lowKick', 'cross']]]) {
      const match = duel();
      const [a] = match.fighters;
      tick(match, first);
      assert.strictEqual(a.attack.name, names[0]);
      hold(match, apart - 1);
      tick(match, second);
      until(match, () => a.combo.hits === 2);
      assert.strictEqual(a.attack.name, names[1]);
    }
  }
});

test('the shot button has no part in a throw', () => {
  const both = duel();
  tick(both, press({ melee: true, shot: true }));
  assert.strictEqual(both.fighters[0].attack.name, 'jab');
  const after = duel();
  tick(after, press({ shot: true }));
  tick(after, PUNCH);
  assert.notStrictEqual(after.fighters[0].state, 'throw');
});

test('inside a combo, with the first blow not yet landed, either order of the two is a throw', () => {
  for (let apart = 1; apart <= THROW_PRESS_WINDOW; apart++) {
    for (const [first, second] of [[PUNCH, KICK], [KICK, PUNCH]]) {
      const match = duel();
      holdHelpless(match);
      const events = [...tick(match, first), ...hold(match, apart - 1)];
      events.push(...tick(match, second), ...hold(match, THROW.startup + 2));
      const what = `${apart} apart, punch ${first.melee ? 'first' : 'second'}`;
      assert.ok(listTypes(events).includes('grabbed'), what);
    }
  }
});

test('punch first, a throw reaches no further than with both at once', () => {
  for (let apart = 0; apart <= THROW_PRESS_WINDOW; apart++) {
    for (const [reach, isGrabbed] of [[THROW.reach - 0.05, true], [THROW.reach + 0.1, false]]) {
      const match = duel({ gap: MIN_GAP + reach });
      const events = apart === 0 ? [...tick(match, BOTH)] : [...tick(match, PUNCH), ...hold(match, apart - 1), ...tick(match, KICK)];
      events.push(...hold(match, THROW.startup + 2));
      assert.strictEqual(listTypes(events).includes('grabbed'), isGrabbed, `${apart} apart at ${reach} m`);
    }
  }
});

test('a jab still closes in from as far as it lunges', () => {
  const match = duel({ gap: MIN_GAP + MOVES.jab.lunge - 0.01 });
  tick(match, PUNCH);
  hold(match, MOVES.jab.startup + MOVES.jab.active);
  assert.strictEqual(match.fighters[1].health, MAX_HEALTH - MOVES.jab.damage);
});

test('a combo that a broken throw ends is still the last one', () => {
  const match = duel();
  const [a] = match.fighters;
  holdHelpless(match);
  a.combo = { hits: 3, damage: 6 };
  match.fighters[1].juggle = { ...a.combo, drain: 0, by: [0] };
  grab(match);
  tick(match, IDLE_INPUT, BOTH);
  assert.deepStrictEqual([a.combo.hits, a.lastCombo], [0, { hits: 3, damage: 6 }]);
});

test('a throw beats a guard, held or freshly tapped', () => {
  for (const second of [BLOCK, TAP_BLOCK]) {
    const match = duel();
    tick(match, IDLE_INPUT, BLOCK);
    hold(match, PERFECT_REPEAT, IDLE_INPUT, BLOCK);
    grab(match, second);
    assert.strictEqual(match.fighters[1].state, 'held');
  }
});

test('a throw misses one flying, down or out of reach, and leaves the thrower open', () => {
  for (const [state, gap] of [['tumble', TOUCH], ['launched', TOUCH], ['down', TOUCH], ['idle', 2.5]]) {
    const match = duel({ gap });
    const [a, b] = match.fighters;
    enter(b, state);
    const events = [...tick(match, BOTH), ...hold(match, THROW_MISS - 1, PUNCH)];
    assert.ok(!listTypes(events).includes('grabbed'), state);
    assert.deepStrictEqual([a.state, b.health], ['throw', MAX_HEALTH], state);
    tick(match);
    assert.strictEqual(a.state, 'idle', state);
  }
});

test('a throw does not take one who spins, nor one already held', () => {
  const match = duel();
  const [a, b] = match.fighters;
  enter(b, 'signature');
  b.ability = { key: 'chair', slot: 'signature', spins: true, rush: 0 };
  tick(match, BOTH);
  hold(match, THROW.startup + THROW.active);
  assert.deepStrictEqual([a.state, b.state], ['throw', 'signature']);
});

test('the same pressed within the window breaks out of a throw, and both are knocked apart alike', () => {
  for (const late of [1, THROW.escapeTicks]) {
    const match = duel();
    const [a, b] = match.fighters;
    grab(match);
    hold(match, late - 1);
    const events = tick(match, IDLE_INPUT, BOTH);
    assert.ok(listTypes(events).includes('throwBroke'), `${late} ticks in`);
    assert.deepStrictEqual([a.state, b.state, a.stun, b.stun], ['stunned', 'stunned', THROW.breakStun, THROW.breakStun]);
    hold(match, THROW.breakStun);
    assert.deepStrictEqual([a.health, b.health, a.state, b.state], [MAX_HEALTH, MAX_HEALTH, 'idle', 'idle']);
    assert.ok(b.pos.z - a.pos.z > MIN_GAP + 0.5);
  }
});

test('too late, or with one button only, there is no breaking out', () => {
  for (const [late, answer] of [[THROW.escapeTicks + 1, BOTH], [2, PUNCH], [2, KICK]]) {
    const match = duel();
    const [, b] = match.fighters;
    grab(match);
    hold(match, late - 1);
    tick(match, IDLE_INPUT, answer);
    assert.strictEqual(b.state, 'held');
  }
});

test('two throws at once break each other, whichever fighter is first', () => {
  for (const delay of [0, 2]) {
    for (const flip of [false, true]) {
      const match = duel();
      const [a, b] = match.fighters;
      const both = (first, second) => (flip ? [second, first] : [first, second]);
      const events = [...tick(match, ...both(BOTH, delay ? IDLE_INPUT : BOTH))];
      if (delay) events.push(...hold(match, delay - 1), ...tick(match, ...both(IDLE_INPUT, BOTH)));
      events.push(...hold(match, THROW.startup + 3));
      assert.strictEqual(listTypes(events).filter(type => type === 'throwBroke').length, 1, `${delay} ${flip}`);
      assert.deepStrictEqual([a.health, b.health, a.state, b.state], [MAX_HEALTH, MAX_HEALTH, 'stunned', 'stunned']);
      assert.strictEqual(a.stun, b.stun);
    }
  }
});

test('a blow that lands as a throw would take hold beats it, whichever fighter throws', () => {
  for (const thrower of [0, 1]) {
    const match = duel();
    const inputs = (mine, theirs) => (thrower === 0 ? [mine, theirs] : [theirs, mine]);
    tick(match, ...inputs(BOTH, IDLE_INPUT));
    hold(match, THROW.startup - MOVES.jab.startup - 1);
    tick(match, ...inputs(IDLE_INPUT, PUNCH));
    hold(match, MOVES.jab.startup + 1);
    const [mine, theirs] = [match.fighters[thrower], match.fighters[1 - thrower]];
    assert.deepStrictEqual([mine.state, theirs.state, theirs.health], ['stunned', 'attack', MAX_HEALTH], `${thrower}`);
  }
});

test('a thrower who is hit lets go, and so does one whose match runs out', () => {
  const hit = duel();
  const [a, b] = hit.fighters;
  grab(hit);
  spawnShot(hit, 1, 'smallShot');
  Object.assign(hit.shots[0], { pos: { x: 0, y: 1.2, z: a.pos.z }, age: 1 });
  tick(hit);
  assert.deepStrictEqual([a.state, b.state === 'held'], ['stunned', false]);

  const late = duel();
  grab(late);
  late.timeLeft = 1;
  tick(late);
  assert.notStrictEqual(late.fighters[1].state, 'held');
});

test('a thrower is not left holding one whom something else has sent flying', () => {
  const match = duel();
  const [a, b] = match.fighters;
  grab(match);
  enter(b, 'launched');
  hold(match, THROW.holdTicks + THROW.follow);
  assert.deepStrictEqual([a.state, b.health], ['idle', MAX_HEALTH]);
});

test('a block held after the punch keeps the kick from making a throw', () => {
  const match = duel();
  tick(match, PUNCH);
  tick(match, press({ kick: true, block: true }));
  assert.strictEqual(match.fighters[0].state, 'attack');
});

test('with the guard held, melee and kick are the shove or the guard, as before', () => {
  const match = duel();
  tick(match, { ...BOTH, block: true });
  assert.strictEqual(match.fighters[0].state, 'shove');
  hold(match, SHOVE.startup + SHOVE.active + SHOVE.recovery);
  const poor = duel({ energy: 0 });
  tick(poor, { ...BOTH, block: true });
  assert.strictEqual(poor.fighters[0].state, 'block');
});

test('a throw counts towards the combo limit', () => {
  const match = duel();
  const [a, b] = match.fighters;
  enter(b, 'stunned');
  b.stun = 120;
  a.combo = { hits: 3, damage: COMBO_DAMAGE - 2 };
  b.juggle = { ...a.combo, drain: 0, by: [0] };
  grab(match);
  hold(match, THROW.holdTicks);
  assert.strictEqual(b.health, MAX_HEALTH - 2);
});

// THE COMPUTER AND THE DUMMY

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const startMatch = seed => {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) } });
  return match;
};

// how often each thing happened over whole matches of two computers
function countAcrossMatches() {
  const seen = { grabbed: 0, throwBroke: 0, blasted: 0, vanished: 0, up: 0, down: 0, left: 0, right: 0, plain: 0 };
  for (const seed of SEEDS) {
    const match = startMatch(seed);
    const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
    while (!match.result) {
      step(match, [cpus[0](match, 0), cpus[1](match, 1)]);
      match.events.filter(event => event.type in seen).forEach(event => seen[event.type]++);
      match.fighters.filter(({ state, stateTicks }) => state === 'smash' && stateTicks === 0)
        .forEach(({ attack }) => seen[attack.way ?? 'plain']++);
    }
  }
  return seen;
}

test('the computer throws, breaks throws, blasts, vanishes and aims its smash now and then', () => {
  const seen = countAcrossMatches();
  for (const [what, count] of Object.entries(seen)) assert.ok(count >= 3, `${what}: ${JSON.stringify(seen)}`);
  assert.ok(seen.throwBroke < seen.grabbed, 'breaks every throw');
});

test('the computer throws a guard that just stands there', () => {
  let thrown = 0;
  for (const seed of SEEDS) {
    const match = startMatch(seed);
    const cpu = createCpu(seed);
    for (let i = 0; i < 900; i++) {
      step(match, [cpu(match, 0), BLOCK]);
      thrown += match.events.filter(event => event.type === 'grabbed').length;
    }
  }
  assert.ok(thrown >= SEEDS.length / 2, `${thrown} throws`);
});

function runDummy(mode, ticks, first) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1, isTraining: true });
  match.fighters[0].pos.z = 0;
  match.fighters[1].pos.z = 1.1;
  const dummy = createDummy(createCpu(1));
  const events = [];
  for (let i = 0; i < ticks; i++) {
    step(match, [first(match), dummy(match, 1, mode)]);
    events.push(...match.events);
  }
  return events;
}

test('an attacking dummy also throws, so that breaking out can be practised', () => {
  const types = listTypes(runDummy('attack', 900, () => IDLE_INPUT));
  assert.ok(types.includes('grabbed') && types.includes('hit'));
});

// THE REPLAY

// presses at random, the new attacks often among them
function createButtonMasher(seed) {
  const random = createRandom(seed);
  let held = { x: 0, y: 0, z: 0 };
  return () => {
    if (random() < 0.1) held = { x: Math.floor(random() * 3) - 1, y: Math.floor(random() * 3) - 1, z: random() < 0.6 ? 1 : 0 };
    const both = random() < 0.03, tap = random() < 0.05;
    const melee = both || random() < 0.08, shot = both || random() < 0.04;
    return press({ ...held, melee, meleeHeld: melee || random() < 0.7, shot, block: tap || random() < 0.08, blockTap: tap,
      dash: random() < 0.04, dashTap: random() < 0.04 });
  };
}

test('a match with the new attacks is brought out the same by its replay', () => {
  const pair = { keys: ['djox', 'rajs'], abilities: [] };
  const match = createSeededMatch(pair, 5), tape = createTape(5);
  const players = [createButtonMasher(1), createButtonMasher(2)];
  for (let i = 0; i < 3000 && !match.result; i++) {
    const inputs = players.map(player => player());
    recordTape(tape, match, inputs);
    step(match, inputs);
  }
  const again = createSeededMatch(pair, 5);
  while (again.tick < tape.inputs.length) stepFromTape(again, tape);
  assert.deepStrictEqual(again.fighters, match.fighters);
  assert.ok(createReplay(pair, tape, 0).match.tick > 0);
});

// WHAT IS SEEN

test('a grounded body slammed down is seen to crash into the ground, and only once', () => {
  const match = duel();
  const cues = createCueQueue(match);
  const seen = [];
  const watch = (first, second) => {
    tick(match, first, second);
    cues.collect(match);
    seen.push(...cues.take().map(cue => ({ ...cue, at: match.tick })));
  };
  watch(PUNCH);
  for (let i = 0; i < SMASH_HOLD_TICKS + 6; i++) watch(HOLD);
  for (let i = 0; i < 120; i++) watch(press({ y: -1 }));
  const crash = seen.find(cue => cue.type === 'crashed'), launch = seen.find(cue => cue.type === 'launched');
  assert.ok(crash && crash.fighter === 1 && crash.ground === 0, listTypes(seen).join());
  assert.strictEqual(crash.at - launch.at, 1, 'at once, not after the bounce');
});

test('the throw, the break and the vanish are called out by whoever did it', () => {
  const calls = [{ signature: {}, super: {} }, { signature: {}, super: {} }];
  for (const [type, words] of [['grabbed', 'THROW!'], ['throwBroke', 'BREAK!'], ['vanished', 'VANISH!']]) {
    assert.deepStrictEqual(createShoutBoard().show([{ type, fighter: 1 }], calls, 1), [null, words]);
  }
});

test('a smash is drawn by the way it is aimed, and a throw by how far it has got', () => {
  const clipOf = (state, attack) => {
    const fighter = createFighter('djox', 0, 0);
    startAttack(fighter, state, state === 'attack' ? 'blast' : state);
    Object.assign(fighter.attack, attack);
    return pickCue(fighter).clip;
  };
  const smashes = [undefined, 'up', 'left', 'right'].map(way => clipOf('smash', { way }));
  assert.deepStrictEqual(smashes, ['smash', 'kick', 'hook', 'hook']);
  assert.notStrictEqual(clipOf('throw', { isHolding: true, grabbedAt: 6, tick: 20 }), clipOf('throw', { tick: 3 }));
});
