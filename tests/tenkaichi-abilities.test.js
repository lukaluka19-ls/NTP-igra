import test from 'node:test';
import assert from 'node:assert';
import { ABILITY_LOOKS, findLook } from '../src/tenkaichi/abilities/looks.js';
import * as bookTimes from '../src/tenkaichi/abilities/book.rules.js';
import * as eggTimes from '../src/tenkaichi/abilities/egg.rules.js';
import { LAST_TICK as SPIN_TICKS, SWEEPS, SWEEP_EVERY } from '../src/tenkaichi/abilities/barbell.rules.js';
import { DAZE as HEADBUTT_DAZE, DAZE_HITS as HEADBUTT_HITS } from '../src/tenkaichi/abilities/headbutt.rules.js';
import { DOOM_TICKS, KICK_IN } from '../src/tenkaichi/abilities/pills.rules.js';
import { CALL_AT, LAST_TICK as WHISTLE_TICKS } from '../src/tenkaichi/abilities/tiger.rules.js';
import { ARM_TICKS, MAX_TRAPS, SPRING_TICKS } from '../src/tenkaichi/abilities/foosball.rules.js';
import { KICK_AT } from '../src/tenkaichi/abilities/football.rules.js';
import { THROWS_AT } from '../src/tenkaichi/abilities/tickets.rules.js';
import { REVERSED_TICKS } from '../src/tenkaichi/abilities/guitar.rules.js';
import { DAZE_HITS } from '../src/tenkaichi/abilities/psychic.rules.js';
import { HEAVY_TICKS } from '../src/tenkaichi/abilities/pumpkin.rules.js';
import { ABILITY_RULES, ABILITY_SHOTS } from '../src/tenkaichi/abilities/rules.js';
import { createCast } from '../src/tenkaichi/sim/casting.js';
import { enter, startAttack } from '../src/tenkaichi/sim/fighter.js';
import { strike } from '../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../src/tenkaichi/sim/match.js';
import { MOVES, SHOTS } from '../src/tenkaichi/sim/moves.js';
import { createRandom } from '../src/tenkaichi/sim/random.js';
import { scatterRocks } from '../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, DAZE_AGAIN_TICKS, ENERGY_COSTS, ENERGY_PER_DAMAGE_TAKEN, MAX_CHASES, MAX_ENERGY, MAX_HEALTH,
} from '../src/tenkaichi/sim/tuning.js';
import { createCpu } from '../src/tenkaichi/sim/cpu.js';
import { BOOSTS } from '../src/classic/constants/fighter.js';
import { listBadges } from '../src/tenkaichi/view/hud/hudReadouts.js';
import { createInputReader } from '../src/tenkaichi/input/readInput.js';
import { CHARACTERS } from '../src/shared/config/characters.js';
import { findTurn } from '../src/tenkaichi/view/fighter/clips.js';
import * as THREE from 'three';
import { listCopies } from './drawnCopies.js';
import { createAbilityViews } from '../src/tenkaichi/view/effects/abilityViews.js';

const SECOND = 60;
const COMBO_CEILING = 25;
const SLACK = 1e-9;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SIGNATURE = press({ signature: true });
const SUPER = press({ super: true });
const BOTH = press({ signature: true, super: true });
const PRESS = press({ melee: true, meleeHeld: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const DODGE = press({ x: 1, dash: true });

const CHAIR = { signature: 'chair', super: 'none' };
const BEER = { signature: 'beer', super: 'none' };
const PROBAJ = { signature: 'probaj', super: 'none' };
const FOOSBALL = { signature: 'foosball', super: 'none' };
const TOKENS = { signature: 'tokens', super: 'none' };
const TROVANJE = { signature: 'trovanje', super: 'none' };
const PUMPKIN = { signature: 'pumpkin', super: 'none' };
const GUITAR = { signature: 'guitar', super: 'none' };
const PSYCHIC = { signature: 'psychic', super: 'none' };
const LASTING = [TOKENS, TROVANJE, PUMPKIN, GUITAR, PSYCHIC];
const BOOK = { signature: 'book', super: 'none' };
const EGG = { signature: 'egg', super: 'none' };
const TICKETS = { signature: 'tickets', super: 'none' };
const FOOTBALL = { signature: 'football', super: 'none' };

// the two facing each other, `gap` metres apart along z, both full of energy
function duel({ abilities = CHAIR, gap = 14, height = 0, rocks = [], energy = MAX_ENERGY } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, arena: { rocks }, abilities: [abilities, abilities] });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = b.energy = energy;
  return match;
}

function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function hold(match, ticks, first, second) {
  const events = [];
  for (let i = 0; i < ticks; i++) events.push(...tick(match, first, second));
  return events;
}

function until(match, isDone, first, second, limit = 8 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...tick(match, first, second));
  }
  return events;
}

const listTypes = events => events.map(event => event.type);
const has = (match, type) => listTypes(match.events).includes(type);
const lost = fighter => MAX_HEALTH - fighter.health;

function throwChair(match, second) {
  tick(match, SIGNATURE, second);
  until(match, () => match.shots.length > 0, IDLE_INPUT, second);
  return match.shots[0];
}

// a blow of a move with these numbers, from the first fighter to the second
function land(match, move) {
  const [attacker, defender] = match.fighters;
  const blow = { damage: 2, stun: 20, push: 0, blockstun: 10, guardDamage: 5, isAbility: true, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// ---------- the chair ----------

test('a signature costs half the energy, and without it nothing happens', () => {
  const poor = duel({ energy: ENERGY_COSTS.signature - 1 });
  tick(poor, SIGNATURE);
  assert.strictEqual(poor.fighters[0].state, 'idle');
  const match = duel();
  tick(match, SIGNATURE);
  assert.strictEqual(match.fighters[0].state, 'signature');
  assert.strictEqual(match.fighters[0].energy, MAX_ENERGY - ENERGY_COSTS.signature);
});

test('the chair does 10, sends them flying and gives its thrower no energy', () => {
  const match = duel({ energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  const shot = throwChair(match);
  assert.strictEqual(shot.name, 'chair');
  until(match, () => b.health < MAX_HEALTH);
  assert.strictEqual(lost(b), ABILITY_DAMAGE.signature);
  assert.strictEqual(b.state, 'launched');
  assert.strictEqual(a.energy, 60 - ENERGY_COSTS.signature);
  assert.strictEqual(b.energy, ABILITY_DAMAGE.signature * ENERGY_PER_DAMAGE_TAKEN);
  until(match, () => a.state === 'idle');
});

test('a chair that is dashed away from misses', () => {
  const match = duel();
  const [, b] = match.fighters;
  throwChair(match);
  until(match, () => match.shots[0].pos.z > 7);
  until(match, () => match.shots.length === 0, IDLE_INPUT, DODGE);
  assert.strictEqual(b.health, MAX_HEALTH);
});

test('a perfect block sends the chair back, and it hurts the one who threw it', () => {
  const match = duel();
  const [a, b] = match.fighters;
  const shot = throwChair(match);
  until(match, () => shot.pos.z > 14 - 2.5);
  tick(match, IDLE_INPUT, TAP_BLOCK);
  until(match, () => has(match, 'perfect') || b.health < MAX_HEALTH, IDLE_INPUT, BLOCK);
  assert.strictEqual(shot.owner, 1);
  until(match, () => a.health < MAX_HEALTH);
  assert.deepStrictEqual([lost(a), lost(b)], [ABILITY_DAMAGE.signature, 0]);
});

test('a blocked chair takes only a little', () => {
  const match = duel();
  const [, b] = match.fighters;
  throwChair(match, BLOCK);
  until(match, () => match.shots.length === 0, IDLE_INPUT, BLOCK);
  assert.ok(lost(b) > 0 && lost(b) < ABILITY_DAMAGE.signature / 2, `${lost(b)}`);
});

test('a blow before the throw stops it, and the energy is gone', () => {
  const match = duel({ gap: 1.2, energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  tick(match, SIGNATURE, PRESS);
  until(match, () => a.state === 'stunned');
  assert.strictEqual(a.ability, null);
  hold(match, 2 * SECOND);
  assert.deepStrictEqual([match.shots.length, b.health], [0, MAX_HEALTH]);
  assert.ok(a.energy < 60 - ENERGY_COSTS.signature + 5);
});

test('a chair breaks the rock it hits', () => {
  const match = duel({ rocks: [{ pos: { x: 0, y: 0, z: 7 }, radius: 3.5, health: 100 }] });
  const [, b] = match.fighters;
  tick(match, SIGNATURE);
  const events = hold(match, 90);
  assert.ok(listTypes(events).includes('rockBroken'));
  assert.strictEqual(b.health, MAX_HEALTH);
});

test('the egg breaks a rock as the pumpkin does', () => {
  for (const abilities of [{ signature: 'egg', super: 'none' }, { signature: 'pumpkin', super: 'none' }]) {
    const match = duel({ abilities, rocks: [{ pos: { x: 0, y: 0, z: 7 }, radius: 3.5, health: 100 }] });
    tick(match, SIGNATURE);
    assert.ok(listTypes(hold(match, 90)).includes('rockBroken'), abilities.signature);
  }
});

// ---------- the beer ----------

function drinkBeer(match) {
  tick(match, SIGNATURE);
  return until(match, () => match.fighters[0].boost !== null);
}

const finishDrink = match => until(match, () => match.fighters[0].state === 'idle');

test('the beer gives the power-up of the 2D game, which wears off', () => {
  const match = duel({ abilities: BEER });
  const [a] = match.fighters;
  const events = drinkBeer(match);
  assert.ok(listTypes(events).includes('powerUp'));
  const { frames, damage, speed, size } = BOOSTS.beer;
  assert.deepStrictEqual(a.boost, { ticks: frames, damage, speed, size, key: 'beer' });
  hold(match, frames - 1);
  assert.strictEqual(a.boost.ticks, 1);
  tick(match);
  assert.strictEqual(a.boost, null);
});

test('with beer a punch does half again as much, but a signature or a super does not', () => {
  const match = duel({ abilities: BEER, gap: 14 });
  const [a, b] = match.fighters;
  drinkBeer(match);
  finishDrink(match);
  a.energy = MAX_ENERGY;
  tick(match, SUPER);
  until(match, () => b.health < MAX_HEALTH);
  assert.strictEqual(lost(b), ABILITY_DAMAGE.super);
  const close = duel({ abilities: BEER, gap: 14 });
  const [c, d] = close.fighters;
  drinkBeer(close);
  finishDrink(close);
  d.pos.z = c.pos.z + 1.2;
  tick(close, PRESS);
  until(close, () => d.health < MAX_HEALTH);
  assert.strictEqual(lost(d), MOVES.jab.damage * BOOSTS.beer.damage);
});

test('with beer a fighter walks quicker, and reaches no further', () => {
  const walk = boost => {
    const match = duel({ abilities: BEER, gap: 30 });
    const [a] = match.fighters;
    if (boost) a.boost = { ...ABILITY_RULES.beer.boost, key: 'beer' };
    hold(match, 30, press({ z: 1 }));
    return a.pos.z;
  };
  assert.ok(Math.abs(walk(true) / walk(false) - BOOSTS.beer.speed) < 0.01);
  const match = duel({ abilities: BEER, gap: 1 + MOVES.jab.lunge + 0.2 });
  const [a, b] = match.fighters;
  a.boost = { ...ABILITY_RULES.beer.boost, key: 'beer' };
  tick(match, PRESS);
  hold(match, 20);
  assert.strictEqual(b.health, MAX_HEALTH);
});

test('a blow while drinking spills it', () => {
  const match = duel({ abilities: BEER, gap: 1.2 });
  const [a] = match.fighters;
  tick(match, SIGNATURE, PRESS);
  until(match, () => a.state === 'stunned');
  hold(match, 2 * SECOND);
  assert.strictEqual(a.boost, null);
});

// ---------- probaj ----------

const startProbaj = (match, second) => tick(match, SIGNATURE, second);
const finishCast = (match, second) => until(match, () => match.fighters[0].state !== 'signature', IDLE_INPUT, second);

test('probaj runs up and kicks for 10, sends them flying, and celebrates it', () => {
  const match = duel({ abilities: PROBAJ, gap: 9, energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  startProbaj(match);
  const events = until(match, () => b.health < MAX_HEALTH);
  assert.deepStrictEqual([lost(b), b.state, b.isChaseable], [ABILITY_DAMAGE.signature, 'launched', true]);
  assert.ok(a.pos.z > 7, `${a.pos.z}`);
  events.push(...finishCast(match));
  assert.deepStrictEqual(listTypes(events).filter(type => type === 'kicked' || type === 'cheer'), ['kicked', 'cheer']);
  assert.strictEqual(a.energy, 60 - ENERGY_COSTS.signature);
});

test('punches do not stop the run, but a blow that throws does', () => {
  const match = duel({ abilities: PROBAJ });
  const [, b] = match.fighters;
  tick(match, IDLE_INPUT, SIGNATURE);
  land(match, {});
  assert.deepStrictEqual([b.state, lost(b)], ['signature', 2]);
  land(match, { launch: 0.2 });
  assert.strictEqual(b.state, 'launched');
});

test('the run can only turn so fast: a dash aside from far off escapes it, walking aside does not', () => {
  const dodged = duel({ abilities: PROBAJ, gap: 12 });
  startProbaj(dodged);
  const events = finishCast(dodged, DODGE);
  assert.strictEqual(dodged.fighters[1].health, MAX_HEALTH);
  assert.ok(!listTypes(events).includes('cheer'));
  const walked = duel({ abilities: PROBAJ, gap: 9 });
  startProbaj(walked);
  finishCast(walked, press({ x: 1 }));
  assert.strictEqual(lost(walked.fighters[1]), ABILITY_DAMAGE.signature);
});

test('a blocked kick takes only a little and is not celebrated', () => {
  const match = duel({ abilities: PROBAJ, gap: 6 });
  const [, b] = match.fighters;
  startProbaj(match, BLOCK);
  const events = finishCast(match, BLOCK);
  assert.ok(lost(b) > 0 && lost(b) < ABILITY_DAMAGE.signature / 2, `${lost(b)}`);
  assert.ok(!listTypes(events).includes('cheer'));
});

test('a perfect block of the kick stuns the one who ran up', () => {
  const match = duel({ abilities: PROBAJ, gap: 6 });
  const [a, b] = match.fighters;
  startProbaj(match, BLOCK);
  until(match, () => a.ability.phase === 'kick', IDLE_INPUT, BLOCK);
  tick(match, IDLE_INPUT, TAP_BLOCK);
  until(match, () => a.state !== 'signature', IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([a.state, b.health], ['stunned', MAX_HEALTH]);
});

// ---------- the foosball trap ----------

// casts it and waits for the trap to be planted
function plantTrap(match, second) {
  const before = match.things.at(-1);
  const [a] = match.fighters;
  a.energy = MAX_ENERGY;
  tick(match, SIGNATURE, second);
  until(match, () => match.things.at(-1) !== before, IDLE_INPUT, second);
  until(match, () => a.state === 'idle' || a.state === 'hover', IDLE_INPUT, second);
  return match.things.at(-1);
}

const moveAway = fighter => Object.assign(fighter.pos, { x: 20, y: 0 });

test('the trap is left where the other one is, height and all, and pops them up for 10 once armed', () => {
  const match = duel({ abilities: FOOSBALL, height: 6 });
  const [a, b] = match.fighters;
  b.energy = 0;
  const trap = plantTrap(match);
  assert.deepStrictEqual(trap.pos, { x: 0, y: 6, z: 14 });
  const events = [];
  while (trap.age < ARM_TICKS - 1) events.push(...tick(match));
  assert.strictEqual(b.health, MAX_HEALTH);
  events.push(...tick(match));
  assert.ok(listTypes(events).includes('trapSprung'));
  assert.deepStrictEqual([lost(b), b.state], [ABILITY_DAMAGE.signature, 'launched']);
  assert.ok(b.vel.y > 0 && a.state !== 'stunned');
  hold(match, SPRING_TICKS + 1);
  assert.deepStrictEqual([match.things, lost(b)], [[], ABILITY_DAMAGE.signature]);
});

test('one who has moved off or flies above is safe, and the trap waits for whoever comes by', () => {
  for (const [x, y] of [[4, 0], [0, 4]]) {
    const match = duel({ abilities: FOOSBALL });
    const [, b] = match.fighters;
    plantTrap(match);
    Object.assign(b.pos, { x, y });
    hold(match, 5 * SECOND);
    assert.deepStrictEqual([b.health, match.things.length], [MAX_HEALTH, 1], `${x} ${y}`);
    Object.assign(b.pos, { x: 0, y: 0 });
    hold(match, 2);
    assert.strictEqual(lost(b), ABILITY_DAMAGE.signature);
  }
});

test('one who is down or flying does not set it off', () => {
  for (const state of ['down', 'launched']) {
    const match = duel({ abilities: FOOSBALL });
    const [, b] = match.fighters;
    const trap = plantTrap(match);
    until(match, () => trap.age >= ARM_TICKS - 1, IDLE_INPUT, press({ x: 1, dash: true }));
    Object.assign(b.pos, trap.pos);
    enter(b, state);
    hold(match, 10);
    assert.deepStrictEqual([b.health, trap.sprung], [MAX_HEALTH, 0], state);
  }
});

test('a guard takes the trap for only a little, and a perfect block spoils it without stunning its owner', () => {
  const guarded = duel({ abilities: FOOSBALL });
  plantTrap(guarded, BLOCK);
  hold(guarded, ARM_TICKS, IDLE_INPUT, BLOCK);
  const [, b] = guarded.fighters;
  assert.ok(lost(b) > 0 && lost(b) < ABILITY_DAMAGE.signature / 2, `${lost(b)}`);

  const parried = duel({ abilities: FOOSBALL });
  const [a, c] = parried.fighters;
  const trap = plantTrap(parried, BLOCK);
  until(parried, () => trap.age >= ARM_TICKS - 2, IDLE_INPUT, BLOCK);
  tick(parried, IDLE_INPUT, TAP_BLOCK);
  hold(parried, 2, IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([c.health, trap.sprung > 0, a.state === 'stunned'], [MAX_HEALTH, true, false]);
});

test('three traps wait at most, and a fourth takes the oldest one away', () => {
  const match = duel({ abilities: FOOSBALL, gap: 8 });
  const [, b] = match.fighters;
  const spots = [-12, -4, 4, 12].map(x => {
    Object.assign(b.pos, { x, y: 10 });
    plantTrap(match);
    moveAway(b);
    return match.things.at(-1).pos.x;
  });
  assert.strictEqual(match.things.length, MAX_TRAPS);
  assert.deepStrictEqual(match.things.map(trap => trap.pos.x), spots.slice(1));
});

// ---------- shots with lasting effects ----------

const EFFECTS_OVER = 6 * SECOND;    // longer than any of them lasts

// casts it and waits for it to reach the other one
function meet(abilities, second, options) {
  const match = duel({ abilities, ...options });
  const [, b] = match.fighters;
  tick(match, SIGNATURE, second);
  until(match, () => b.health < MAX_HEALTH, IDLE_INPUT, second);
  return match;
}

test('each of the lasting shots takes 10 in all, once its effect has ended', () => {
  for (const abilities of LASTING) {
    const match = meet(abilities);
    hold(match, EFFECTS_OVER);
    const [a, b] = match.fighters;
    assert.ok(Math.abs(lost(b) - ABILITY_DAMAGE.signature) < SLACK, `${abilities.signature} ${lost(b)}`);
    assert.deepStrictEqual([b.burn, b.heavyHead, b.reversed], [null, 0, 0], abilities.signature);
    assert.strictEqual(a.health, MAX_HEALTH);
  }
});

test('tokens and poison do part of it at once and drain the rest away', () => {
  for (const [abilities, ticks] of [[TOKENS, 130], [TROVANJE, 150]]) {
    const match = meet(abilities);
    const [, b] = match.fighters;
    const atOnce = lost(b);
    assert.ok(atOnce < ABILITY_DAMAGE.signature / 2, `${abilities.signature} ${atOnce}`);
    hold(match, ticks - 1);
    assert.deepStrictEqual([b.burn.left, b.burn.key], [1, abilities.signature]);
    tick(match);
    assert.strictEqual(b.burn, null);
  }
});

test('a heavy head keeps one from flying up or down, by the stick or at the other one, for 3 s', () => {
  const match = meet(PUMPKIN, IDLE_INPUT, { height: 10 });
  const [a, b] = match.fighters;
  assert.strictEqual(b.heavyHead, HEAVY_TICKS);
  until(match, () => b.state === 'hover');
  const height = b.pos.y;
  hold(match, 30, IDLE_INPUT, press({ y: 1 }));
  hold(match, 30, IDLE_INPUT, press({ y: -1, dash: true }));
  a.pos.y = 30;
  hold(match, 30, IDLE_INPUT, press({ z: 1 }));
  assert.strictEqual(b.pos.y, height);
  hold(match, HEAVY_TICKS);
  hold(match, 30, IDLE_INPUT, press({ y: 1 }));
  assert.ok(b.pos.y > height + 1, `${b.pos.y}`);
});

test('a heavy head keeps one from giving chase', () => {
  for (const [heavyHead, state] of [[0, 'chase'], [60, 'idle']]) {
    const match = duel({ gap: 6 });
    const [a, b] = match.fighters;
    enter(b, 'launched');
    b.isChaseable = true;
    a.heavyHead = heavyHead;
    tick(match, press({ dashTap: true }));
    assert.strictEqual(a.state, state);
  }
});

test('the riff swaps left and right, forward and back, for 240 ticks', () => {
  const match = meet(GUITAR);
  const [, b] = match.fighters;
  assert.strictEqual(b.reversed, REVERSED_TICKS);
  until(match, () => b.state === 'idle');
  const forwards = press({ z: 1 }), right = press({ x: 1 });
  const before = { ...b.pos };
  hold(match, 20, IDLE_INPUT, forwards);
  assert.ok(b.pos.z > before.z + 1, 'forward should lead away');
  const aside = b.pos.x;
  hold(match, 20, IDLE_INPUT, right);
  // the second fighter faces -z, so their right is +x once swapped
  assert.ok(b.pos.x < aside - 1, `${aside} -> ${b.pos.x}`);
  until(match, () => b.reversed === 0);
  hold(match, 20);
  const after = b.pos.z;
  hold(match, 20, IDLE_INPUT, forwards);
  assert.ok(b.pos.z < after - 1, 'forward should lead back');
});

test('the wave dazes through hits and the third throws them, and not again straight away', () => {
  const match = meet(PSYCHIC);
  const [, b] = match.fighters;
  assert.deepStrictEqual([b.state, b.dazeHits], ['dazed', DAZE_HITS]);
  for (let hit = 1; hit < DAZE_HITS; hit++) land(match, {});
  assert.strictEqual(b.state, 'dazed');
  land(match, {});
  assert.strictEqual(b.state, 'launched');

  const again = meet(PSYCHIC);
  const [a, c] = again.fighters;
  until(again, () => c.state === 'idle' && a.state === 'idle');
  Object.assign(a, { energy: MAX_ENERGY });
  const health = c.health;
  tick(again, SIGNATURE);
  until(again, () => c.health < health);
  assert.strictEqual(c.state, 'stunned');
});

test('a move that only staggers leaves no chase in the combo it begins', () => {
  const match = duel();
  const [a] = match.fighters;
  land(match, {});
  assert.strictEqual(a.chases, MAX_CHASES);
  const thrown = duel();
  land(thrown, { launch: 0.2 });
  assert.strictEqual(thrown.fighters[0].chases, 0);
});

test('whatever a hit has left goes with the result', () => {
  const match = duel({ gap: 30 });
  const [, b] = match.fighters;
  land(match, { burn: { ticks: 90, damage: 6 }, heavyHead: 60, reverse: 60 });
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual([b.burn, b.heavyHead, b.reversed], [null, 0, 0]);
});

test('the HUD says in words what is on a fighter, with the seconds left', () => {
  const [a] = duel().fighters;
  assert.deepStrictEqual(listBadges(a), []);
  a.boost = { ...ABILITY_RULES.beer.boost, key: 'beer' };
  a.burn = { left: 90, rate: 0.05, key: 'trovanje' };
  Object.assign(a, { heavyHead: 180, reversed: 1 });
  assert.deepStrictEqual(listBadges(a), ['Beer power 6 s', 'Poisoned 2 s', 'Heavy head 3 s', 'Controls swapped 1 s']);
});

test('with its controls swapped, the computer gets the hang of it and comes on again', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const match = duel({ gap: 20 });
    const [a, b] = match.fighters;
    const cpu = createCpu(seed);
    b.reversed = 10 * SECOND;
    b.energy = 0;
    let nearest = Infinity;
    for (let i = 0; i < 8 * SECOND; i++) {
      step(match, [IDLE_INPUT, cpu(match, 1)]);
      nearest = Math.min(nearest, Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z));
    }
    assert.ok(nearest < 2.5, `seed ${seed}: no nearer than ${nearest}`);
  }
});

// ---------- the book, the egg and the tickets ----------

test('the book and the egg each leave the hand at their moment, stun for 10 and leave nothing', () => {
  for (const [abilities, { THROW_AT }, name] of [[BOOK, bookTimes, 'book'], [EGG, eggTimes, 'egg']]) {
    const match = duel({ abilities });
    const [a, b] = match.fighters;
    tick(match, SIGNATURE);
    hold(match, THROW_AT - 1);
    assert.strictEqual(match.shots.length, 0, name);
    tick(match);
    assert.strictEqual(match.shots[0].name, name);
    until(match, () => b.health < MAX_HEALTH);
    assert.deepStrictEqual([lost(b), b.state, b.stun], [ABILITY_DAMAGE.signature, 'stunned', ABILITY_SHOTS[name].stun], name);
    assert.deepStrictEqual([b.burn, b.heavyHead, b.reversed], [null, 0, 0], name);
    until(match, () => a.state === 'idle');
  }
});

test('the book is there well before the egg, which hits a guard harder', () => {
  const arrive = abilities => {
    const match = duel({ abilities });
    tick(match, SIGNATURE, BLOCK);
    until(match, () => has(match, 'blocked'), IDLE_INPUT, BLOCK);
    return { ticks: match.tick, guard: match.fighters[1].guard };
  };
  const book = arrive(BOOK), egg = arrive(EGG);
  assert.ok(book.ticks + 8 <= egg.ticks, `${book.ticks} ${egg.ticks}`);
  assert.ok(egg.guard < book.guard, `${egg.guard} ${book.guard}`);
});

function throwTickets(match, second) {
  tick(match, SIGNATURE, second);
  return hold(match, 2 * SECOND, IDLE_INPUT, second);
}

test('three tickets leave one after another, fanned, and all of them do 10 in all, near or far', () => {
  for (const gap of [3, 6, 14, 30]) {
    const match = duel({ abilities: TICKETS, gap });
    const [, b] = match.fighters;
    const events = throwTickets(match);
    assert.strictEqual(listTypes(events).filter(type => type === 'shot').length, THROWS_AT.length, `gap ${gap}`);
    assert.strictEqual(listTypes(events).filter(type => type === 'hit').length, THROWS_AT.length, `gap ${gap}`);
    assert.ok(Math.abs(lost(b) - ABILITY_DAMAGE.signature) < SLACK, `gap ${gap}: ${lost(b)}`);
  }
});

test('the tickets leave at different climbs and home back in', () => {
  const match = duel({ abilities: TICKETS, gap: 30 });
  tick(match, SIGNATURE);
  hold(match, THROWS_AT.at(-1));
  const heights = match.shots.map(shot => shot.pos.y);
  assert.strictEqual(heights.length, THROWS_AT.length);
  assert.ok(heights[0] > heights[1] + 0.5 && heights[1] > heights[2], `${heights}`);
});

test('one hit while throwing keeps the tickets still in hand', () => {
  const match = duel({ abilities: TICKETS });
  const [a, b] = match.fighters;
  tick(match, SIGNATURE);
  until(match, () => match.shots.length > 0);
  enter(a, 'stunned');
  a.stun = 30;
  hold(match, 2 * SECOND);
  assert.ok(Math.abs(lost(b) - ABILITY_DAMAGE.signature / THROWS_AT.length) < SLACK, `${lost(b)}`);
});

// ---------- the football ----------

function kickFootball(match, second) {
  tick(match, SIGNATURE, second);
  until(match, () => match.shots.length > 0, IDLE_INPUT, second);
  return match.shots[0];
}

// a ball alone with these, far from both fighters' blows
function looseBall({ pos, vel, rocks, gap = 14 }) {
  const match = duel({ abilities: FOOTBALL, rocks, gap });
  const ball = kickFootball(match);
  Object.assign(ball, { pos: { ...pos }, vel: { ...vel }, isLive: false });
  return { match, ball };
}

test('the ball is kicked at them, does 10 and comes back off harmless', () => {
  const match = duel({ abilities: FOOTBALL });
  const [a, b] = match.fighters;
  b.energy = 0;
  tick(match, SIGNATURE);
  hold(match, KICK_AT - 1);
  assert.strictEqual(match.shots.length, 0);
  const events = hold(match, 1);
  const [ball] = match.shots;
  assert.ok(listTypes(events).includes('punted'));
  until(match, () => b.health < MAX_HEALTH);
  assert.deepStrictEqual([lost(b), b.state, ball.isLive, ball.hits], [ABILITY_DAMAGE.signature, 'stunned', false, 1]);
  assert.ok(ball.vel.z < 0, 'it comes back off them');
  until(match, () => b.state === 'idle');
  Object.assign(ball, { pos: { ...b.pos, y: 1 }, vel: { x: 0, y: 0, z: 0 } });
  hold(match, 3);
  assert.deepStrictEqual([lost(b), a.health], [ABILITY_DAMAGE.signature, MAX_HEALTH]);
});

test('the ball lives 5 s, hopping all the while and never leaving the arena', () => {
  const { match, ball } = looseBall({ pos: { x: 0, y: 3, z: 50 }, vel: { x: 0.2, y: 0.1, z: 0.5 } });
  let bounces = 0;
  while (match.shots.includes(ball)) {
    const events = tick(match);
    bounces += listTypes(events).filter(type => type === 'bounced').length;
    const { x, y, z } = ball.pos, { radius } = ABILITY_SHOTS.football;
    assert.ok(Math.hypot(x, z) <= match.arena.radius - radius + SLACK, `outside at ${x} ${z}`);
    assert.ok(y >= radius - SLACK && y <= match.arena.ceiling, `height ${y}`);
  }
  assert.strictEqual(ball.age, ABILITY_SHOTS.football.life);
  assert.ok(bounces >= 6, `${bounces}`);
});

test('a ball that has left the fight comes off the ground back towards it', () => {
  const { match, ball } = looseBall({ pos: { x: 30, y: 2, z: 7 }, vel: { x: 0.3, y: 0, z: 0 } });
  until(match, () => ball.vel.x < 0);
  assert.ok(ball.pos.y < 1, `turned in the air at ${ball.pos.y}`);
});

test('the ball bounces off the wall, the ceiling and a rock instead of dying there', () => {
  const still = { x: 0, y: 0, z: 0 };
  const wall = looseBall({ pos: { x: 59.5, y: 5, z: 0 }, vel: { ...still, x: 0.5 } });
  tick(wall.match);
  assert.ok(wall.ball.vel.x < 0, `wall ${wall.ball.vel.x}`);
  const ceiling = looseBall({ pos: { x: 20, y: 39.5, z: 0 }, vel: { ...still, y: 0.5 } });
  tick(ceiling.match);
  assert.ok(ceiling.ball.vel.y < 0, `ceiling ${ceiling.ball.vel.y}`);
  const rocks = [{ pos: { x: 20, y: 0, z: 7 }, radius: 3, health: 100 }];
  const rock = looseBall({ pos: { x: 16.5, y: 0.5, z: 7 }, vel: { ...still, x: 0.4 }, rocks });
  tick(rock.match);
  assert.ok(rock.ball.vel.x < 0, `rock ${rock.ball.vel.x}`);
  assert.strictEqual(rock.match.arena.rocks[0].health, 100);
});

test('any punch or kick of either of them sends the ball at the other one', () => {
  for (const [index, name] of [[1, 'jab'], [1, 'roundhouse'], [1, 'smash'], [0, 'jab']]) {
    const match = duel({ abilities: FOOTBALL });
    const ball = kickFootball(match);
    until(match, () => match.fighters[0].state === 'idle');
    const kicker = match.fighters[index];
    startAttack(kicker, name === 'smash' ? 'smash' : 'attack', name);
    kicker.attack.tick = MOVES[name].startup - 1;
    const ahead = kicker.pos.z + (index === 0 ? 1.2 : -1.2);
    Object.assign(ball, { owner: 1 - index, pos: { x: 0, y: 1, z: ahead }, vel: { x: 0, y: 0, z: 0 }, isLive: false });
    const events = tick(match);
    assert.ok(listTypes(events).includes('punted'), `${index} ${name}`);
    assert.deepStrictEqual([ball.owner, ball.isLive], [index, true], `${index} ${name}`);
    assert.ok(ball.vel.z * (index === 0 ? 1 : -1) > 0, `${index} ${name} ${ball.vel.z}`);
  }
});

test('one blow sends the ball only once', () => {
  const match = duel({ abilities: FOOTBALL });
  const ball = kickFootball(match);
  const [, b] = match.fighters;
  startAttack(b, 'attack', 'roundhouse');
  b.attack.tick = MOVES.roundhouse.startup - 1;
  const spot = { x: 0, y: 1, z: b.pos.z - 1.2 };
  let punts = 0;
  for (let i = 0; i < MOVES.roundhouse.active; i++) {
    Object.assign(ball, { pos: { ...spot }, vel: { x: 0, y: 0, z: 0 } });
    punts += listTypes(tick(match)).filter(type => type === 'punted').length;
  }
  assert.strictEqual(punts, 1);
});

test('kicked back, it hurts the one who sent it, and its second hit does nothing and ends it', () => {
  const match = duel({ abilities: FOOTBALL });
  const [a, b] = match.fighters;
  const ball = kickFootball(match);
  until(match, () => a.state === 'idle');
  Object.assign(ball, { owner: 1, pos: { x: 0, y: 1, z: 1 }, vel: { x: 0, y: 0, z: -0.3 }, isLive: true });
  until(match, () => a.health < MAX_HEALTH);
  assert.deepStrictEqual([lost(a), ball.hits], [ABILITY_DAMAGE.signature, 1]);
  until(match, () => b.state === 'idle');
  Object.assign(ball, { owner: 0, pos: { x: 0, y: 1, z: 13 }, vel: { x: 0, y: 0, z: 0.3 }, isLive: true });
  const events = until(match, () => match.shots.length === 0);
  assert.ok(listTypes(events).includes('hit') && listTypes(events).includes('fizzle'));
  assert.deepStrictEqual([b.health, b.state], [MAX_HEALTH, 'stunned']);
});

test('a perfect block sends the ball back without spending a hit', () => {
  const match = duel({ abilities: FOOTBALL });
  const [a, b] = match.fighters;
  const ball = kickFootball(match, BLOCK);
  until(match, () => ball.pos.z > b.pos.z - 2, IDLE_INPUT, BLOCK);
  tick(match, IDLE_INPUT, TAP_BLOCK);
  until(match, () => has(match, 'perfect') || b.health < MAX_HEALTH, IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([b.health, ball.owner, ball.hits, ball.isLive], [MAX_HEALTH, 1, 0, true]);
  until(match, () => a.health < MAX_HEALTH);
  assert.strictEqual(lost(a), ABILITY_DAMAGE.signature);
});

test('the next ball takes the place of the one in play, but not of the other fighter\'s', () => {
  const match = duel({ abilities: FOOTBALL, gap: 30 });
  const [a] = match.fighters;
  tick(match, SIGNATURE, SIGNATURE);
  until(match, () => match.shots.length === 2);
  const [first, others] = match.shots;
  until(match, () => a.state === 'idle');
  a.energy = MAX_ENERGY;
  tick(match, SIGNATURE);
  until(match, () => match.shots.some(shot => shot.age === 1));
  assert.strictEqual(match.shots.length, 2);
  assert.ok(!match.shots.includes(first) && match.shots.includes(others));
});

test('the ball goes with the result', () => {
  const match = duel({ abilities: FOOTBALL });
  kickFootball(match);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual(match.shots, []);
});

test('the computer blocks, dodges or kicks back the ball some of the time, and uses all four', () => {
  const counts = countAnswers(FOOTBALL, 12, 0);
  assert.ok(counts.hit >= 20 && counts.hit <= 85, JSON.stringify(counts));
  let punts = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const match = duel({ abilities: FOOTBALL, gap: 12 });
    const cpu = createCpu(seed);
    match.fighters[1].energy = 0;
    step(match, [SIGNATURE, cpu(match, 1)]);
    for (let i = 0; i < 2 * SECOND; i++) {
      step(match, [IDLE_INPUT, cpu(match, 1)]);
      punts += match.events.filter(event => event.type === 'punted' && event.fighter === 1).length;
    }
  }
  assert.ok(punts >= 10, `kicked back ${punts} times`);
});

test('the computer uses the book, the egg, the tickets and the ball, and fights replay', () => {
  const play = (seed, pair) => fight(seed, pair, ENERGY_COSTS.super - 1);
  for (const pair of [[BOOK, EGG], [TICKETS, FOOTBALL]]) {
    const unused = new Set(pair.map(abilities => abilities.signature));
    for (let seed = 1; unused.size > 0; seed++) {
      assert.ok(seed <= 40, `never used: ${[...unused].join()}`);
      const first = play(seed, pair);
      first.used.forEach(key => unused.delete(key));
      assert.deepStrictEqual(play(seed, pair).match, first.match, `seed ${seed}`);
    }
  }
});

// ---------- the stand-in and the buttons ----------

test('a move without rules of its own throws one shot, with the damage of its slot', () => {
  for (const [input, slot] of [[SIGNATURE, 'signature'], [SUPER, 'super']]) {
    const match = duel({ abilities: { signature: 'none', super: 'none' } });
    const [a, b] = match.fighters;
    tick(match, input);
    assert.strictEqual(a.energy, MAX_ENERGY - ENERGY_COSTS[slot]);
    until(match, () => b.health < MAX_HEALTH);
    assert.strictEqual(lost(b), ABILITY_DAMAGE[slot]);
  }
});

test('asked for both, it is the super when there is energy for it, else the signature', () => {
  const full = duel();
  tick(full, BOTH);
  assert.strictEqual(full.fighters[0].state, 'super');
  const half = duel({ energy: MAX_ENERGY - 1 });
  tick(half, BOTH);
  assert.strictEqual(half.fighters[0].state, 'signature');
  const alone = duel({ energy: MAX_ENERGY - 1 });
  tick(alone, SUPER);
  assert.strictEqual(alone.fighters[0].state, 'idle');
});

test('a signature can be started out of charging', () => {
  const match = duel();
  tick(match, press({ charge: true }));
  tick(match, press({ charge: true, signature: true }));
  assert.strictEqual(match.fighters[0].state, 'signature');
});

test('U and O ask for them, and on a gamepad RT does, with LT for the super', () => {
  const read = createInputReader();
  const pad = (...down) => ({ index: 0, axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })) });
  const asked = ({ signature, super: full }) => [signature, full];
  assert.deepStrictEqual(asked(read({ KeyU: true }, { KeyU: true }, null)), [true, false]);
  assert.deepStrictEqual(asked(read({ KeyO: true }, { KeyO: true }, null)), [false, true]);
  read({}, {}, pad());
  assert.deepStrictEqual(asked(read({}, {}, pad(7))), [true, false]);
  read({}, {}, pad(6));
  assert.deepStrictEqual(asked(read({}, {}, pad(6, 7))), [true, true]);
});

// ---------- what a move may ask for while it lasts ----------

function casting(flags) {
  const match = duel({ gap: 1.2 });
  const [, b] = match.fighters;
  tick(match, IDLE_INPUT, SIGNATURE);
  Object.assign(b.ability, flags);
  return match;
}

test('braced, a move goes on through a punch but not through a launch', () => {
  const match = casting({ braces: true });
  const [, b] = match.fighters;
  land(match, {});
  assert.deepStrictEqual([b.state, lost(b)], ['signature', 2]);
  land(match, { launch: 0.2 });
  assert.strictEqual(b.state, 'launched');
});

test('spinning, nothing stops it and half the damage gets through', () => {
  const match = casting({ spins: true });
  const [, b] = match.fighters;
  land(match, { damage: 8, launch: 0.2, burn: { ticks: 10, damage: 5 } });
  assert.deepStrictEqual([b.state, lost(b), b.burn], ['signature', 4, null]);
});

test('a move that passes is not held apart from the other body', () => {
  const match = casting({ passes: true });
  const [a, b] = match.fighters;
  b.pos.z = a.pos.z + 0.2;
  tick(match);
  assert.ok(Math.abs(b.pos.z - a.pos.z) < 0.5);
});

test('a move that rushes is carried at the other one', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, SIGNATURE);
  a.ability.rush = 0.3;
  hold(match, 10);
  assert.ok(Math.abs(a.pos.z - 3) < 0.01, `${a.pos.z}`);
  assert.strictEqual(b.pos.z, 14);
});

// ---------- daze and draining ----------

const DAZE = { daze: 180, dazeHits: 3 };

test('a daze lasts through hits, and the third ends it by throwing them', () => {
  const match = duel({ gap: 1.2 });
  const [, b] = match.fighters;
  land(match, DAZE);
  assert.strictEqual(b.state, 'dazed');
  land(match, {});
  land(match, {});
  assert.strictEqual(b.state, 'dazed');
  land(match, {});
  assert.deepStrictEqual([b.state, b.isChaseable], ['launched', false]);
});

test('a move dazes them again only after they have had control for 3 s', () => {
  const match = duel({ gap: 30 });
  const [, b] = match.fighters;
  land(match, DAZE);
  until(match, () => b.state === 'idle');
  hold(match, DAZE_AGAIN_TICKS - 2);
  land(match, DAZE);
  assert.strictEqual(b.state, 'stunned');
  until(match, () => b.state === 'idle');
  hold(match, 2);
  land(match, DAZE);
  assert.strictEqual(b.state, 'dazed');
});

test('draining takes its damage over time, but never the last point', () => {
  const match = duel({ gap: 30 });
  const [, b] = match.fighters;
  const burn = { ticks: 90, damage: 6 };
  land(match, { damage: 4, burn });
  hold(match, 2 * SECOND);
  assert.ok(Math.abs(lost(b) - 10) < SLACK, `${lost(b)}`);
  assert.strictEqual(b.burn, null);
  b.health = 5;
  land(match, { damage: 1, burn });
  hold(match, 2 * SECOND);
  assert.deepStrictEqual([b.health, match.result], [1, null]);
});

test('a blocked hit leaves nothing behind: no draining, daze, heavy head or swapped controls', () => {
  const match = duel({ gap: 1.2 });
  const [, b] = match.fighters;
  hold(match, 2, IDLE_INPUT, BLOCK);
  land(match, { ...DAZE, burn: { ticks: 90, damage: 6 }, heavyHead: 60, reverse: 60 });
  assert.deepStrictEqual([b.state, b.burn, b.heavyHead, b.reversed], ['block', null, 0, 0]);
});

// ---------- holding and leaving things behind ----------

function holdOther(match) {
  const [a] = match.fighters;
  tick(match, SIGNATURE);
  const cast = createCast(match, a, a.ability);
  assert.strictEqual(cast.seize(), true);
  return cast;
}

test('one held goes where they are carried, through rocks and the other body, but not out of the arena', () => {
  const rock = { pos: { x: 0, y: 0, z: 7 }, radius: 3, health: 100 };
  const match = duel({ rocks: [rock] });
  const [a, b] = match.fighters;
  const cast = holdOther(match);
  cast.carry({ x: 0, y: 1, z: 7 });
  tick(match, IDLE_INPUT, press({ z: 1, melee: true }));
  assert.deepStrictEqual([b.state, b.pos], ['held', { x: 0, y: 1, z: 7 }]);
  cast.carry(a.pos);
  tick(match);
  assert.deepStrictEqual(b.pos, a.pos);
  cast.carry({ x: 500, y: -3, z: 0 });
  assert.deepStrictEqual(b.pos, { x: match.arena.radius, y: 0, z: 0 });
});

test('a blow of the move hurts one held and keeps hold, until one that throws them', () => {
  const match = duel();
  const [, b] = match.fighters;
  const cast = holdOther(match);
  cast.strike({ damage: 3, stun: 10, push: 0 });
  assert.deepStrictEqual([b.state, lost(b)], ['held', 3]);
  cast.strike({ damage: 3, launch: 0.3 });
  assert.strictEqual(b.state, 'launched');
});

test('the hold ends when the holder is hit, when the move is over, on a knockout and when time is up', () => {
  const interrupted = duel();
  holdOther(interrupted);
  enter(interrupted.fighters[0], 'stunned');
  interrupted.fighters[0].stun = 20;
  tick(interrupted);
  assert.strictEqual(interrupted.fighters[1].state, 'idle');

  const finished = duel();
  holdOther(finished);
  until(finished, () => finished.fighters[0].state === 'idle');
  assert.notStrictEqual(finished.fighters[1].state, 'held');

  const lethal = duel();
  holdOther(lethal);
  lethal.fighters[0].health = 0;
  tick(lethal);
  assert.strictEqual(lethal.fighters[1].state, 'idle');

  const late = duel({ height: 5 });
  holdOther(late);
  late.timeLeft = 1;
  tick(late);
  assert.strictEqual(late.fighters[1].state, 'tumble');
});

test('what a move leaves behind outlives it, and goes with the result and with a new match', () => {
  const match = duel();
  const [a] = match.fighters;
  tick(match, SIGNATURE);
  createCast(match, a, a.ability).leave({ pos: { x: 1, y: 2, z: 3 } });
  until(match, () => a.state === 'idle');
  hold(match, SECOND);
  assert.strictEqual(match.things.length, 1);
  const { key, owner, age } = match.things[0];
  assert.deepStrictEqual([key, owner], ['chair', 0]);
  assert.ok(age > SECOND);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual(match.things, []);
  assert.deepStrictEqual(duel().things, []);
});

// ---------- whole fights ----------

const SHOTS_AND_MOVES = [...Object.keys(SHOTS), ...Object.keys(ABILITY_SHOTS)];

test('no two shots share a name, so that each is found by it', () => {
  assert.strictEqual(new Set(SHOTS_AND_MOVES).size, SHOTS_AND_MOVES.length);
});

test('every move with rules has a look', () => {
  assert.deepStrictEqual(Object.keys(ABILITY_LOOKS).sort(), Object.keys(ABILITY_RULES).sort());
  assert.notStrictEqual(findLook('none'), undefined);
});

function fight(seed, abilities, energy = MAX_ENERGY) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) }, abilities });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  const used = new Set();
  while (!match.result) {
    step(match, match.fighters.map((fighter, i) => {
      // energy to spare, so that they are used often
      if (match.tick % (4 * SECOND) === 0) fighter.energy = energy;
      return cpus[i](match, i);
    }));
    match.fighters.filter(fighter => fighter.ability).forEach(fighter => used.add(fighter.ability.key));
  }
  return { match, used };
}

test('the computer uses them, and the same seeds give the same fight', () => {
  const used = new Set();
  for (let seed = 1; seed <= 20; seed++) {
    const first = fight(seed, [CHAIR, BEER]);
    first.used.forEach(key => used.add(key));
    assert.deepStrictEqual(fight(seed, [CHAIR, BEER]).match, first.match, `seed ${seed}`);
  }
  assert.ok(used.has('chair') && used.has('beer'), [...used].join());
});

test('the computer uses probaj and the trap, and the same seeds give the same fight', () => {
  const used = new Set();
  // too little for a super, which it would take first
  const play = seed => fight(seed, [PROBAJ, FOOSBALL], ENERGY_COSTS.super - 1);
  for (let seed = 1; seed <= 20; seed++) {
    const first = play(seed);
    first.used.forEach(key => used.add(key));
    assert.deepStrictEqual(play(seed).match, first.match, `seed ${seed}`);
  }
  assert.ok(used.has('probaj') && used.has('foosball'), [...used].join());
});

// how the computer comes out of one move of the other one's: the first thing that reaches it, or 'clear'
function answer(seed, abilities, gap, energy) {
  const match = duel({ abilities, gap });
  match.fighters[1].energy = energy;
  const cpu = createCpu(seed);
  step(match, [SIGNATURE, cpu(match, 1)]);
  for (let i = 0; i < 3 * SECOND; i++) {
    step(match, [IDLE_INPUT, cpu(match, 1)]);
    const met = match.events.find(event => event.fighter === 1 && ['hit', 'blocked', 'perfect'].includes(event.type));
    if (met) return met.type;
  }
  return 'clear';
}

function countAnswers(abilities, gap, energy = MAX_ENERGY) {
  const counts = { hit: 0, blocked: 0, perfect: 0, clear: 0 };
  for (let seed = 1; seed <= 100; seed++) counts[answer(seed, abilities, gap, energy)]++;
  return counts;
}

test('the computer uses the lasting shots, and the same seeds give the same fight', () => {
  const play = (seed, pair) => fight(seed, pair, ENERGY_COSTS.super - 1);
  for (const pair of [[TOKENS, TROVANJE], [PUMPKIN, GUITAR], [PSYCHIC, TOKENS]]) {
    const unused = new Set(pair.map(abilities => abilities.signature));
    for (let seed = 1; unused.size > 0; seed++) {
      assert.ok(seed <= 40, `never used: ${[...unused].join()}`);
      const first = play(seed, pair);
      first.used.forEach(key => unused.delete(key));
      assert.deepStrictEqual(play(seed, pair).match, first.match, `seed ${seed}`);
    }
  }
});

test('the computer blocks each of the lasting shots or gets out of its way some of the time, and is not sure to', () => {
  for (const abilities of LASTING) {
    // without energy of its own, so that it is not busy with a move of its own
    const counts = countAnswers(abilities, 12, 0);
    const stopped = counts.blocked + counts.perfect + counts.clear;
    assert.ok(stopped >= 15 && counts.hit >= 20, `${abilities.signature} ${JSON.stringify(counts)}`);
  }
});

test('the computer blocks probaj or gets out of its way some of the time, and is not sure to', () => {
  const counts = countAnswers(PROBAJ, 9);
  assert.ok(counts.blocked >= 20 && counts.clear >= 15 && counts.hit >= 10, JSON.stringify(counts));
  assert.ok(counts.perfect <= 15, JSON.stringify(counts));
});

test('the computer mostly gets away from a trap laid under it, but not always', () => {
  const counts = countAnswers(FOOSBALL, 4);
  assert.ok(counts.clear >= 30 && counts.hit >= 20, JSON.stringify(counts));
});

// random presses of everything that starts a blow, with the energy for it always there
function findWorstCombo(abilities, seeds = 300) {
  let worst = 0, afterAbility = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const random = createRandom(seed);
    const match = duel({ abilities, gap: 4, height: 20 });
    const [a, b] = match.fighters;
    let isHeld = false, isOpened = false;
    for (let i = 0; i < 8 * SECOND; i++) {
      const wasHeld = isHeld;
      if (random() < 0.15) isHeld = !isHeld;
      a.energy = MAX_ENERGY;
      tick(match, press({
        z: 1, melee: isHeld && !wasHeld, meleeHeld: isHeld, dashTap: random() < 0.15, signature: random() < 0.02,
      }));
      if (a.combo.hits === 0) isOpened = false;
      // a first hit that no blow of the body dealt is the move's
      else if (a.combo.hits === 1 && match.events.some(event => event.type === 'hit') && a.attack === null) isOpened = true;
      if (isOpened) afterAbility = Math.max(afterAbility, a.combo.hits);
      worst = Math.max(worst, a.combo.damage);
      b.health = MAX_HEALTH;
    }
  }
  return { worst, afterAbility };
}

test('a combo stays within 25 damage, also one that a move begins', () => {
  const chair = findWorstCombo(CHAIR);
  assert.ok(chair.worst >= ABILITY_DAMAGE.signature && chair.worst <= COMBO_CEILING, `chair ${chair.worst}`);
  assert.ok(chair.afterAbility >= 2, 'nothing followed a chair');
  const beer = findWorstCombo(BEER);
  assert.ok(beer.worst <= COMBO_CEILING * BOOSTS.beer.damage, `beer ${beer.worst}`);
  for (const abilities of [PROBAJ, FOOSBALL]) {
    const { worst, afterAbility } = findWorstCombo(abilities);
    assert.ok(worst >= ABILITY_DAMAGE.signature && worst <= COMBO_CEILING, `${abilities.signature} ${worst}`);
    assert.ok(afterAbility >= 2, `nothing followed ${abilities.signature}`);
  }
});

// random presses from the moment one of the shots has met the other one at close quarters, as when its
// thrower has reached them while it flew
function findWorstFollowUp(shot, seeds = 300) {
  let worst = 0, followed = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const random = createRandom(seed);
    const match = duel({ gap: 1.2, height: 20 });
    const [a, b] = match.fighters;
    land(match, shot);
    let isHeld = false, last = a.combo.damage;
    // less than before means that they had control again and a new combo began
    while (a.combo.hits > 0 && a.combo.damage >= last) {
      last = a.combo.damage;
      const wasHeld = isHeld;
      if (random() < 0.15) isHeld = !isHeld;
      tick(match, press({ z: 1, melee: isHeld && !wasHeld, meleeHeld: isHeld, dashTap: random() < 0.15 }));
      if (a.combo.damage >= last) {
        worst = Math.max(worst, a.combo.damage);
        followed = Math.max(followed, a.combo.hits);
      }
      b.health = MAX_HEALTH;
    }
  }
  return { worst, followed };
}

test('a combo that a lasting shot begins stays within 25 damage, its draining included', () => {
  for (const name of ['swarm', 'poison', 'pumpkin', 'riff', 'psychic']) {
    const shot = ABILITY_SHOTS[name];
    const { worst, followed } = findWorstFollowUp(shot);
    assert.ok(followed >= 3, `${name}: only ${followed} hits`);
    assert.ok(worst + (shot.burn?.damage ?? 0) <= COMBO_CEILING + SLACK, `${name} ${worst}`);
  }
});

test('a combo that the book, the egg, the tickets or the ball begins stays within 25 damage', () => {
  for (const abilities of [BOOK, EGG, TICKETS, FOOTBALL]) {
    const { worst, afterAbility } = findWorstCombo(abilities);
    assert.ok(worst >= ABILITY_DAMAGE.signature - SLACK && worst <= COMBO_CEILING + SLACK, `${abilities.signature} ${worst}`);
    assert.ok(afterAbility >= 2, `nothing followed ${abilities.signature}`);
  }
  for (const name of ['book', 'egg', 'ticket', 'football']) {
    const { worst } = findWorstFollowUp(ABILITY_SHOTS[name]);
    assert.ok(worst <= COMBO_CEILING + SLACK, `${name} ${worst}`);
  }
});

test('a braced, spinning or passing move can still be told from a plain one once it ends', () => {
  const match = casting({ braces: true, spins: true, passes: true });
  const [, b] = match.fighters;
  until(match, () => b.state !== 'signature');
  assert.strictEqual(b.ability, null);
  startAttack(b, 'attack', 'jab');
  assert.strictEqual(b.ability, null);
});

// ---------- the headbutt ----------

const HEADBUTT = { signature: 'headbutt', super: 'none' };
const TIGER = { signature: 'tiger', super: 'none' };
const BARBELL = { signature: 'barbell', super: 'none' };
const SNIFF = { signature: 'sniff', super: 'none' };
const PILLS = { signature: 'pills', super: 'pills' };

test('the headbutt runs up and does 10, and they see stars for 2.5 s', () => {
  const match = duel({ abilities: HEADBUTT, gap: 7, energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  tick(match, SIGNATURE);
  const events = until(match, () => b.health < MAX_HEALTH);
  assert.ok(listTypes(events).includes('butted') && a.pos.z > 5, `${a.pos.z}`);
  assert.deepStrictEqual([lost(b), b.state, b.stun, b.dazeHits], [ABILITY_DAMAGE.signature, 'dazed', HEADBUTT_DAZE, HEADBUTT_HITS]);
  assert.strictEqual(a.energy, 60 - ENERGY_COSTS.signature);
  until(match, () => a.state === 'idle');
  hold(match, HEADBUTT_DAZE - SECOND);
  assert.strictEqual(b.state, 'dazed');
  until(match, () => b.state === 'idle');
});

test('a head into one who sees stars already sends them flying instead of dazing them again', () => {
  const match = duel({ abilities: HEADBUTT, gap: 3 });
  const [a, b] = match.fighters;
  land(match, { daze: HEADBUTT_DAZE, dazeHits: HEADBUTT_HITS });
  until(match, () => b.pos.z - a.pos.z > 0 && b.stun < HEADBUTT_DAZE);
  tick(match, SIGNATURE);
  until(match, () => b.state !== 'dazed');
  assert.strictEqual(b.state, 'launched');
});

test('a punch stops the charge, a dash aside escapes it and a guard takes little of it', () => {
  const punched = duel({ abilities: HEADBUTT, gap: 8 });
  tick(punched, SIGNATURE);
  land(punched, {});
  const [a, b] = punched.fighters;
  strike(punched, { attacker: b, defender: a, move: { damage: 2, stun: 20, push: 0 }, power: 0, source: b });
  assert.strictEqual(a.state, 'stunned');

  const dodged = duel({ abilities: HEADBUTT, gap: 9 });
  tick(dodged, SIGNATURE);
  until(dodged, () => dodged.fighters[0].ability?.phase === 'run');
  until(dodged, () => dodged.fighters[0].state !== 'signature', IDLE_INPUT, DODGE);
  assert.strictEqual(dodged.fighters[1].health, MAX_HEALTH);

  const blocked = duel({ abilities: HEADBUTT, gap: 6 });
  tick(blocked, SIGNATURE, BLOCK);
  until(blocked, () => blocked.fighters[0].state !== 'signature', IDLE_INPUT, BLOCK);
  const taken = lost(blocked.fighters[1]);
  assert.ok(taken > 0 && taken < ABILITY_DAMAGE.signature / 2, `${taken}`);
  assert.notStrictEqual(blocked.fighters[1].state, 'dazed');
});

// ---------- the tiger ----------

function callTiger(match, second) {
  tick(match, SIGNATURE, second);
  until(match, () => match.things.length > 0, IDLE_INPUT, second);
  return match.things[0];
}

test('the tiger comes from behind, pounces once for 10, runs off, and its caller is free early', () => {
  const match = duel({ abilities: TIGER, gap: 20, energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  const tiger = callTiger(match);
  assert.strictEqual(match.tick - 1, CALL_AT);
  assert.ok(tiger.pos.z < a.pos.z, `${tiger.pos.z}`);
  until(match, () => a.state === 'idle', IDLE_INPUT, IDLE_INPUT, WHISTLE_TICKS);
  assert.deepStrictEqual([match.things.length, b.health], [1, MAX_HEALTH]);
  until(match, () => b.health < MAX_HEALTH);
  assert.deepStrictEqual([lost(b), tiger.phase], [ABILITY_DAMAGE.signature, 'pounce']);
  until(match, () => tiger.phase === 'flee');
  const near = tiger.pos.z;
  until(match, () => match.things.length === 0);
  assert.ok(tiger.pos.z < near, 'it runs back the way it came');
  assert.deepStrictEqual([lost(b), a.health], [ABILITY_DAMAGE.signature, MAX_HEALTH]);
});

test('the tiger leaps at one who flies high above', () => {
  const match = duel({ abilities: TIGER, gap: 14 });
  const [, b] = match.fighters;
  b.pos.y = 25;
  callTiger(match);
  until(match, () => b.health < MAX_HEALTH);
  assert.strictEqual(lost(b), ABILITY_DAMAGE.signature);
});

test('a dash out of its way escapes the tiger, and it goes over a rock in between', () => {
  const dodged = duel({ abilities: TIGER, gap: 24 });
  const [, b] = dodged.fighters;
  const tiger = callTiger(dodged);
  until(dodged, () => tiger.phase === 'leap');
  until(dodged, () => dodged.things.length === 0, IDLE_INPUT, DODGE);
  assert.strictEqual(b.health, MAX_HEALTH);

  const rock = { pos: { x: 0, y: 0, z: 7 }, radius: 3, health: 100 };
  const over = duel({ abilities: TIGER, gap: 20, rocks: [rock] });
  const climber = callTiger(over);
  let highest = 0;
  while (climber.phase === 'run') {
    tick(over);
    if (climber.phase === 'run') highest = Math.max(highest, climber.pos.y);
  }
  assert.ok(highest > 2.5, `${highest}`);
});

test('a guard takes little of the pounce, and a perfect block does not stun its caller', () => {
  const guarded = duel({ abilities: TIGER, gap: 14 });
  callTiger(guarded, BLOCK);
  hold(guarded, 3 * SECOND, IDLE_INPUT, BLOCK);
  const taken = lost(guarded.fighters[1]);
  assert.ok(taken > 0 && taken < ABILITY_DAMAGE.signature / 2, `${taken}`);

  const parried = duel({ abilities: TIGER, gap: 20 });
  const [a, b] = parried.fighters;
  const tiger = callTiger(parried, BLOCK);
  until(parried, () => tiger.phase === 'leap' && b.pos.z - tiger.pos.z < 2, IDLE_INPUT, BLOCK);
  tick(parried, IDLE_INPUT, TAP_BLOCK);
  until(parried, () => tiger.phase !== 'leap', IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([b.health, a.state === 'stunned'], [MAX_HEALTH, false]);
});

test('there is one tiger to a fighter, and it goes with the result', () => {
  const match = duel({ abilities: TIGER, gap: 40 });
  const [a] = match.fighters;
  const first = callTiger(match);
  until(match, () => a.state === 'idle');
  a.energy = MAX_ENERGY;
  tick(match, SIGNATURE);
  until(match, () => match.things.some(thing => thing.age === 0 || thing !== first));
  assert.deepStrictEqual([match.things.length, match.things[0] === first], [1, false]);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual(match.things, []);
});

// ---------- the barbell ----------

test('seven sweeps of the barbell do 10 in all, without staggering', () => {
  const match = duel({ abilities: BARBELL, gap: 1.5, energy: 60 });
  const [a, b] = match.fighters;
  b.energy = 0;
  const states = new Set();
  tick(match, SIGNATURE);
  const events = [];
  while (a.state === 'signature') {
    events.push(...tick(match));
    states.add(b.state);
  }
  assert.strictEqual(listTypes(events).filter(type => type === 'hit').length, SWEEPS);
  assert.ok(Math.abs(lost(b) - ABILITY_DAMAGE.signature) < SLACK, `${lost(b)}`);
  assert.deepStrictEqual([...states], ['idle']);
  assert.strictEqual(a.energy, 60 - ENERGY_COSTS.signature);
});

test('only the sweeps that reach them count', () => {
  const match = duel({ abilities: BARBELL, gap: 1.5 });
  const [, b] = match.fighters;
  tick(match, SIGNATURE);
  hold(match, 3 * SWEEP_EVERY);
  b.pos.z = 20;
  hold(match, SPIN_TICKS);
  assert.ok(Math.abs(lost(b) - 3 * ABILITY_DAMAGE.signature / SWEEPS) < SLACK, `${lost(b)}`);
});

test('the spin is steered at them, without a dash', () => {
  const match = duel({ abilities: BARBELL, gap: 20 });
  const [a] = match.fighters;
  tick(match, SIGNATURE);
  hold(match, 60, press({ z: 1, dash: true }));
  assert.ok(a.pos.z > 3 && a.pos.z < 9, `${a.pos.z}`);
});

test('nothing stops one who spins, who takes half and shakes off a burn as he starts', () => {
  const match = duel({ abilities: BARBELL, gap: 1.2 });
  const [a, b] = match.fighters;
  a.burn = { left: 90, rate: 0.1, key: 'tokens' };
  tick(match, SIGNATURE);
  assert.strictEqual(a.burn, null);
  const before = a.health;
  for (const move of [{ damage: 8, stun: 20 }, { damage: 8, launch: 0.3 }, { damage: 8, daze: 180 }]) {
    strike(match, { attacker: b, defender: a, move: { push: 1, guardDamage: 0, ...move }, power: 0, source: b });
  }
  assert.deepStrictEqual([a.state, before - a.health, a.vel.z], ['signature', 12, 0]);
});

test('a perfect block of a sweep does not stop the spin', () => {
  const match = duel({ abilities: BARBELL, gap: 1.5 });
  const [a, b] = match.fighters;
  tick(match, SIGNATURE, BLOCK);
  hold(match, SWEEP_EVERY - 3, IDLE_INPUT, BLOCK);
  tick(match, IDLE_INPUT, TAP_BLOCK);
  const events = hold(match, 4, IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([listTypes(events).includes('perfect'), a.state, b.health], [true, 'signature', MAX_HEALTH]);
});

test('the drawn body spins, and is back the way it faced when the move ends', () => {
  const [a] = duel({ abilities: BARBELL }).fighters;
  const turnAt = stateTicks => findTurn({ ...a, state: 'signature', stateTicks, ability: { key: 'barbell' } }).yaw;
  assert.ok(Math.abs(turnAt(SPIN_TICKS) % (Math.PI * 2)) < SLACK);
  assert.ok(turnAt(5) > 1);
  assert.strictEqual(findTurn(a).yaw, 0);
});

// ---------- the glue and the pills ----------

function powerUp(match, input = SIGNATURE) {
  tick(match, input);
  const events = until(match, () => match.fighters[0].boost !== null);
  until(match, () => match.fighters[0].state === 'idle');
  return events;
}

test('a sniff of glue gives the power-up of the 2D game for 2 s', () => {
  const match = duel({ abilities: SNIFF });
  const [a] = match.fighters;
  tick(match, SIGNATURE);
  const events = until(match, () => a.boost !== null);
  assert.strictEqual(listTypes(events).filter(type => type === 'sniffed').length, 3);
  const { frames, damage, speed, size } = BOOSTS.glue;
  assert.deepStrictEqual(a.boost, { ticks: frames, damage, speed, size, key: 'sniff' });
  hold(match, frames);
  assert.strictEqual(a.boost, null);
});

test('the pills give the power-up of the 2D game, from either button', () => {
  for (const [input, slot] of [[SIGNATURE, 'signature'], [SUPER, 'super']]) {
    const match = duel({ abilities: PILLS });
    const [a] = match.fighters;
    const events = powerUp(match, input);
    assert.deepStrictEqual(listTypes(events).filter(type => type === 'swallowed').length, 4);
    assert.ok(listTypes(events).includes('cheer'));
    const { damage, speed, size } = BOOSTS.pills;
    assert.deepStrictEqual([a.boost.damage, a.boost.speed, a.boost.size, a.boost.key], [damage, speed, size, 'pills']);
    assert.strictEqual(a.energy, MAX_ENERGY - ENERGY_COSTS[slot]);
  }
});

test('unless the fight is won within 15 s he drops dead, by nobody\'s blow', () => {
  const match = duel({ abilities: PILLS, gap: 30 });
  const [a, b] = match.fighters;
  tick(match, SIGNATURE);
  hold(match, KICK_IN);
  assert.strictEqual(a.doom, DOOM_TICKS - 1);    // counted from the tick they take hold
  assert.deepStrictEqual(listBadges(a), ['4 red pills 30 s', 'Win in 15 s or die']);
  const events = hold(match, DOOM_TICKS - 2);
  assert.deepStrictEqual([match.result, a.doom], [null, 1]);
  assert.strictEqual(listTypes(events).filter(type => type === 'doomTick').length, 5);
  const last = tick(match);
  assert.ok(listTypes(last).includes('overdose') && !listTypes(last).includes('hit'));
  assert.deepStrictEqual([a.state, a.health, a.boost, match.result], ['ko', 0, null, { winner: 1, by: 'ko' }]);
  assert.deepStrictEqual([b.health, b.combo.hits, a.doom], [MAX_HEALTH, 0, 0]);
});

test('winning on the last tick still wins, and a second dose buys no more time', () => {
  const match = duel({ abilities: PILLS, gap: 1.2 });
  const [a, b] = match.fighters;
  powerUp(match);
  a.boost = null;
  a.energy = MAX_ENERGY;
  const left = a.doom;
  powerUp(match);
  assert.ok(a.doom < left, `${a.doom}`);
  a.doom = MOVES.jab.startup + 1;
  b.health = 1;
  b.pos.z = a.pos.z + 1.2;
  tick(match, PRESS);
  until(match, () => match.result !== null);
  assert.deepStrictEqual([match.result, a.health > 0], [{ winner: 0, by: 'ko' }, true]);
});

test('in training the pills never kill', () => {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 1, isTraining: true, abilities: [PILLS, PILLS] });
  const [a] = match.fighters;
  a.energy = MAX_ENERGY;
  powerUp(match);
  assert.deepStrictEqual([a.doom, listBadges(a).length], [0, 1], 'no countdown begins');
  const events = hold(match, DOOM_TICKS + SECOND);
  assert.ok(!listTypes(events).includes('doomTick'));
  assert.deepStrictEqual([a.health, a.state, match.result], [MAX_HEALTH, 'idle', null]);
});

test('the computer takes the pills only against one who is nearly beaten', () => {
  for (const [health, isExpected] of [[MAX_HEALTH, false], [40, true]]) {
    let taken = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const match = duel({ abilities: PILLS, gap: 30 });
      const [a, b] = match.fighters;
      b.health = health;
      const cpu = createCpu(seed);
      for (let i = 0; i < 5 * SECOND && !a.ability; i++) step(match, [cpu(match, 0), IDLE_INPUT]);
      if (a.ability?.key === 'pills') taken++;
    }
    assert.strictEqual(taken > 0, isExpected, `health ${health}: ${taken}`);
  }
});

// ---------- the computer and these five ----------

test('the computer takes its spin to the opponent', () => {
  const match = duel({ abilities: BARBELL, gap: 8 });
  const [a, b] = match.fighters;
  const cpu = createCpu(3);
  enter(a, 'signature');
  Object.assign(a, { ability: { key: 'barbell', slot: 'signature', spins: true, control: 0.7 } });
  for (let i = 0; i < SPIN_TICKS; i++) step(match, [cpu(match, 0), IDLE_INPUT]);
  assert.ok(b.pos.z - a.pos.z < 2.5, `${b.pos.z - a.pos.z}`);
});

test('the computer blocks or gets away from a spin some of the time', () => {
  const counts = countAnswers(BARBELL, 1.5, 0);
  assert.ok(counts.blocked + counts.perfect + counts.clear >= 20 && counts.hit >= 20, JSON.stringify(counts));
});

test('the computer blocks the headbutt or gets out of its way some of the time, and is not sure to', () => {
  const counts = countAnswers(HEADBUTT, 7, 0);
  assert.ok(counts.blocked + counts.perfect >= 15 && counts.clear >= 10 && counts.hit >= 10, JSON.stringify(counts));
});

test('the computer blocks the tiger or gets out of its way some of the time, and is not sure to', () => {
  const counts = countAnswers(TIGER, 24, 0);
  assert.ok(counts.blocked + counts.perfect >= 20 && counts.clear >= 20 && counts.hit >= 15, JSON.stringify(counts));
});

test('every fighter\'s signature gets used in a match between two computers', () => {
  const abilitiesOf = ({ signature, superAbility }) => ({ signature, super: superAbility });
  CHARACTERS.forEach((character, index) => {
    const other = CHARACTERS[(index + 1) % CHARACTERS.length];
    let isUsed = false;
    for (let seed = 1; !isUsed; seed++) {
      assert.ok(seed <= 12, `${character.signature} was never used`);
      const match = createMatch({
        keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) }, abilities: [abilitiesOf(character), abilitiesOf(other)],
      });
      const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
      while (!match.result) {
        step(match, match.fighters.map((fighter, i) => cpus[i](match, i)));
        isUsed ||= match.fighters[0].ability?.key === character.signature;
      }
    }
  });
});

test('a combo that the headbutt, the tiger or the barbell is part of stays within 25 damage', () => {
  for (const abilities of [HEADBUTT, TIGER, BARBELL]) {
    const { worst, afterAbility } = findWorstCombo(abilities);
    assert.ok(worst >= ABILITY_DAMAGE.signature - SLACK && worst <= COMBO_CEILING + SLACK, `${abilities.signature} ${worst}`);
    if (abilities !== BARBELL) assert.ok(afterAbility >= 2, `nothing followed ${abilities.signature}`);
  }
});

// ---------- ties and leftovers ----------

test('a blow that leaves only a rounding error of health knocks out', () => {
  const match = duel();
  const [, b] = match.fighters;
  b.health = 2 + 1e-14;
  land(match, { damage: 2 });
  assert.deepStrictEqual([b.health, b.state], [0, 'ko']);
});

test('two who strike with the same move on the same tick trade', () => {
  // one who spins takes half
  const whole = ABILITY_DAMAGE.signature;
  for (const [abilities, gap, health] of [[HEADBUTT, 9, whole], [PROBAJ, 9, whole], [BARBELL, 1.5, whole / 2]]) {
    const match = duel({ abilities, gap });
    const [a, b] = match.fighters;
    a.health = b.health = health;
    tick(match, SIGNATURE, SIGNATURE);
    until(match, () => match.result !== null);
    assert.deepStrictEqual([a.health, b.health, match.result], [0, 0, { winner: null, by: 'ko' }], abilities.signature);
  }
});

test('a move that catches one just as they get control back begins a new combo, whoever it is', () => {
  for (const index of [0, 1]) {
    const match = duel({ abilities: HEADBUTT, gap: 1.5 });
    const caster = match.fighters[index], foe = match.fighters[1 - index];
    const inputs = [IDLE_INPUT, IDLE_INPUT];
    inputs[index] = SIGNATURE;
    step(match, inputs);
    for (let i = 0; foe.health === MAX_HEALTH; i++) {
      assert.ok(i < 2 * SECOND, 'the head never met them');
      enter(foe, 'stunned');
      foe.stun = 1;
      caster.combo = { hits: 3, damage: 24 };
      foe.juggle = { ...caster.combo, drain: 0, by: [index] };
      tick(match);
    }
    assert.deepStrictEqual([lost(foe), caster.combo], [10, { hits: 1, damage: 10 }]);
  }
});

test('the result takes a power-up and its badge with it', () => {
  const match = duel({ abilities: BEER });
  const [a] = match.fighters;
  drinkBeer(match);
  match.timeLeft = 1;
  tick(match);
  assert.deepStrictEqual([a.boost, listBadges(a)], [null, []]);
});

test('the tiger never leaves the arena, whichever way it runs, leaps or flees', () => {
  const EDGE = 59.5;
  const spots = [
    [{ x: 0, z: -EDGE }, { x: 0, z: -40 }], [{ x: 0, z: 40 }, { x: 0, z: EDGE }],
    [{ x: EDGE, z: 0 }, { x: EDGE - 1, z: 20 }], [{ x: -40, z: 0 }, { x: -EDGE, z: 0 }],
  ];
  for (const [from, to] of spots) {
    const match = duel({ abilities: TIGER });
    const [a, b] = match.fighters;
    Object.assign(a.pos, from);
    Object.assign(b.pos, to);
    a.yaw = Math.atan2(to.x - from.x, to.z - from.z);
    let isSeen = false;
    tick(match, SIGNATURE);
    for (let i = 0; i < 8 * SECOND; i++) {
      tick(match);
      for (const { pos, phase } of match.things) {
        isSeen = true;
        const out = Math.hypot(pos.x, pos.z);
        assert.ok(out <= match.arena.radius + SLACK, `${phase} at ${out} from ${JSON.stringify([from, to])}`);
      }
    }
    assert.ok(isSeen && match.things.length === 0, 'it came and went');
  }
});

// ---------- the props ----------

// the looks of the shots, each with the shot's name
const SHOT_LOOKS = Object.freeze({
  chair: 'chair', book: 'book', egg: 'egg', pumpkin: 'pumpkin', tokens: 'swarm', trovanje: 'poison', guitar: 'riff',
  psychic: 'psychic', tickets: 'ticket',
});

function listShown(object) {
  const shown = [];
  object.traverse(node => { if (node.isMesh && node.visible) shown.push(...listCopies(node).map(copy => copy.position)); });
  return shown;
}

test('two of the same move in training, from wall to wall, never run out of props', () => {
  const heads = [new THREE.Vector3(100, 0, 0), new THREE.Vector3(200, 0, 0)];
  const camera = new THREE.PerspectiveCamera(), glows = { add() {} };
  for (const [key, name] of Object.entries(SHOT_LOOKS)) {
    const abilities = { signature: key, super: 'none' };
    const match = createMatch({ keys: ['djox', 'rajs'], seed: 1, isTraining: true, abilities: [abilities, abilities] });
    const [a, b] = match.fighters;
    const view = findLook(key).create({});
    for (let i = 0; i < 10 * SECOND; i++) {
      a.pos = { x: 0, y: 0, z: -59 };
      b.pos = { x: 0, y: 0, z: 59 };
      step(match, [SIGNATURE, SIGNATURE]);
      // the worst case: both wearing one too
      a.heavyHead = b.heavyHead = key === 'pumpkin' ? 2 : 0;
      view.show({ match, casters: match.fighters.filter(fighter => fighter.ability), heads, glows, camera, time: match.tick });
      const shown = listShown(view.object);
      const wanted = match.shots.filter(shot => shot.name === name).map(shot => shot.pos);
      const undrawn = wanted.filter(pos => !shown.some(at => at.distanceTo(pos) < 1e-3));
      assert.strictEqual(undrawn.length, 0, `${key}: ${undrawn.length} of ${wanted.length} flying at tick ${i}`);
      if (key === 'pumpkin') {
        const worn = heads.filter(head => shown.some(at => Math.hypot(at.x - head.x, at.z - head.z) < 1e-3));
        assert.strictEqual(worn.length, 2, `a head has no pumpkin at tick ${i}`);
      }
    }
    view.dispose();
  }
});

test('the psychic crown is shown for a daze of the wave, and for no other', () => {
  const heads = [new THREE.Vector3(100, 0, 0), new THREE.Vector3(200, 0, 0)];
  const view = findLook('psychic').create({});
  const isCrowned = match => {
    view.show({ match, casters: [], heads, glows: { add() {} }, camera: null, time: 0 });
    return listShown(view.object).some(at => Math.abs(at.x - heads[1].x) < 1);
  };
  const butted = duel({ abilities: HEADBUTT, gap: 1.5 });
  land(butted, { daze: HEADBUTT_DAZE, dazeHits: HEADBUTT_HITS });
  assert.deepStrictEqual([butted.fighters[1].state, isCrowned(butted)], ['dazed', false]);
  const waved = duel({ abilities: PSYCHIC });
  land(waved, ABILITY_SHOTS.psychic);
  assert.deepStrictEqual([waved.fighters[1].state, isCrowned(waved)], ['dazed', true]);
  view.dispose();
});

// ---------- routes that once did more than a combo may ----------

// presses the buttons as [what, for how many ticks] says, and returns the most one combo did
function playRoute(signature, height, route) {
  const match = createMatch({
    keys: ['djox', 'rajs'], seed: 1, abilities: [{ signature, super: 'none' }, { signature: 'none', super: 'none' }],
  });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: 6 };
  a.energy = MAX_ENERGY;
  let worst = 0;
  for (const [what, ticks] of route) {
    for (let left = Math.max(ticks, 1) - 1; left >= 0; left--) {
      const isStartingSmash = !a.attack && a.state !== 'smashCharge';
      tick(match, press({
        z: 1,
        signature: what === 'signature',
        charge: what === 'charge',
        dash: what === 'tap', dashTap: what === 'tap',
        melee: a.state === 'chase' || (what === 'string' && left % 6 === 0) || (what === 'tap' && left === 0)
          || (what === 'smash' && left > 1 && isStartingSmash),
        meleeHeld: what === 'smash' && left > 1,
      }));
      worst = Math.max(worst, a.combo.damage);
      b.health = MAX_HEALTH;
    }
  }
  return worst;
}

const TWO_WAVES = [
  ['signature', 2], ['wait', 1], ['tap', 3], ['string', 35], ['go', 54], ['signature', 2], ['wait', 6], ['charge', 69],
  ['go', 11], ['smash', 33], ['string', 50],
];
// no charge is held a second longer than the bar takes to fill, which would be overtime
const TWO_TIGERS = [
  ['smash', 53], ['smash', 43], ['wait', 11], ['string', 26], ['wait', 8], ['signature', 6], ['tap', 3], ['signature', 4],
  ['charge', 59], ['go', 31], ['signature', 2], ['tap', 6], ['signature', 2], ['tap', 3], ['go', 23], ['signature', 2],
  ['smash', 54], ['go', 10],
];

test('two psychic waves, or two tigers, in one combo stay within 25 damage', () => {
  assert.strictEqual(playRoute('psychic', 0, TWO_WAVES), COMBO_CEILING);
  assert.strictEqual(playRoute('tiger', 20, TWO_TIGERS), COMBO_CEILING);
});

// the colours an armed trap is drawn in while nobody comes near it
function listTrapColours(still) {
  const match = duel({ abilities: FOOSBALL });
  const views = createAbilityViews(['foosball']);
  const colours = new Set();
  const trap = plantTrap(match);
  moveAway(match.fighters[1]);
  while (trap.age < ARM_TICKS + 40) {
    tick(match);
    if (trap.age < ARM_TICKS) continue;
    views.show({ match, fighters: match.fighters, heads: [], glows: { add() {} }, time: match.tick, still });
    views.object.traverseVisible(mesh => { if (mesh.isMesh) colours.add(mesh.material.color.getHex()); });
  }
  views.dispose();
  return colours.size;
}

test('an armed trap flashes between two colours, but not when motion is reduced', () => {
  assert.deepStrictEqual([listTrapColours(false), listTrapColours(true)], [2, 1]);
});
