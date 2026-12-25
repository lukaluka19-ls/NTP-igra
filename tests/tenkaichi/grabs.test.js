import test from 'node:test';
import assert from 'node:assert';
import * as THREE from 'three';
import { DROP_AT as BENCH_DROP_AT, GRAB_AT, PRESSES } from '../../src/tenkaichi/abilities/bench.rules.js';
import { SETTLE_TICKS as LIFT_SETTLE_TICKS, HEAVE_AT } from '../../src/tenkaichi/abilities/lift.rules.js';
import { findLook } from '../../src/tenkaichi/abilities/looks.js';
import { MISSED_TICKS as LEVITATION_MISSED, RANGE, TAKE_AT } from '../../src/tenkaichi/abilities/levitation.rules.js';
import { DROP_AT as ROD_DOWN_AT, FLING_AT, RAISED } from '../../src/tenkaichi/abilities/skewer.rules.js';
import { OPEN_TICKS, STANCE_TICKS } from '../../src/tenkaichi/abilities/tackle.rules.js';
import { createCast } from '../../src/tenkaichi/sim/casting.js';
import { createCpu } from '../../src/tenkaichi/sim/cpu.js';
import { enter } from '../../src/tenkaichi/sim/fighter.js';
import { strike } from '../../src/tenkaichi/sim/hits.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES } from '../../src/tenkaichi/sim/moves.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { scatterRocks } from '../../src/tenkaichi/sim/rocks.js';
import {
  ABILITY_DAMAGE, ARENA_RADIUS, BODY_RADIUS, COMBO_DAMAGE, ENERGY_COSTS, MAX_ENERGY, MAX_HEALTH,
} from '../../src/tenkaichi/sim/tuning.js';
import { advanceFlight, createFlight } from '../../src/tenkaichi/scenes/flight.js';
import { createAbilityViews } from '../../src/tenkaichi/view/effects/abilityViews.js';
import { findCarry, pickCue } from '../../src/tenkaichi/view/fighter/clips.js';
import { listCopies } from '../drawnCopies.js';

const SECOND = 60;
const SLACK = 1e-9;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const SUPER = press({ super: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const DODGE = press({ x: 1, dash: true });
const FLEE = press({ z: -1, dash: true });

const GRABS = Object.freeze(['bench', 'skewer', 'levitation', 'tackle']);
// a distance between the two from which each of them takes hold of one who stands
const GAPS = Object.freeze({ bench: 1.5, skewer: 8, levitation: 10, tackle: 6 });
const BLOWS_OF = Object.freeze({ bench: 4, skewer: 4, levitation: 3, tackle: 5 });
const abilitiesOf = key => ({ signature: 'none', super: key });

// the two facing each other, `gap` metres apart along z, both full of energy
function duel(key, { gap = GAPS[key], height = 0, rocks = [], abilities = abilitiesOf(key) } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7, arena: { rocks }, abilities: [abilities, abilities] });
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  a.energy = b.energy = MAX_ENERGY;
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

// calls advance, which returns the events of a tick, until isDone
function repeat(isDone, advance, limit = 8 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...advance());
  }
  return events;
}

const until = (match, isDone, first, second) => repeat(isDone, () => tick(match, first, second));

const lost = fighter => MAX_HEALTH - fighter.health;
const isAtRest = ({ state }) => state === 'idle' || state === 'hover';
const count = (events, type) => events.filter(event => event.type === type).length;

// casts the super and plays it out; second: what the other one does meanwhile
function perform(match, second) {
  const [a] = match.fighters;
  const events = [...tick(match, SUPER, second)];
  events.push(...until(match, () => a.state !== 'super', IDLE_INPUT, second));
  return events;
}

// casts the super and waits until the other one is held
function takeHold(match) {
  tick(match, SUPER);
  until(match, () => match.fighters[1].state === 'held');
}

function land(match, move) {
  const [attacker, defender] = match.fighters;
  const blow = { damage: 2, stun: 20, push: 0, blockstun: 10, guardDamage: 5, isAbility: true, ...move };
  strike(match, { attacker, defender, move: blow, power: 0, source: attacker });
}

// ---------- what they share ----------

for (const key of GRABS) {
  test(`${key} holds them, does 20 in all and throws them off`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    a.energy = ENERGY_COSTS.super;
    b.energy = 0;
    const states = new Set();
    tick(match, SUPER);
    const events = repeat(() => a.state !== 'super', () => {
      const happened = tick(match);
      states.add(b.state);
      return happened;
    });
    assert.ok(states.has('held') && states.has('launched'), [...states].join());
    assert.strictEqual(count(events, 'seized'), 1);
    assert.strictEqual(count(events, 'hit'), BLOWS_OF[key]);
    assert.ok(Math.abs(lost(b) - ABILITY_DAMAGE.super) < SLACK, `${lost(b)}`);
    assert.strictEqual(a.energy, 0);
    assert.ok(b.energy > 0);
    assert.strictEqual(a.ability, null);
  });

  test(`${key} lets go on a knockout`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    takeHold(match);
    b.health = 1;
    until(match, () => match.result !== null);
    assert.deepStrictEqual([match.result, b.state], [{ winner: 0, by: 'ko' }, 'ko']);
    hold(match, 5 * SECOND);
    assert.strictEqual(a.health, MAX_HEALTH);
  });

  test(`${key} lets go when time is up`, () => {
    const match = duel(key);
    const [, b] = match.fighters;
    takeHold(match);
    match.timeLeft = 1;
    tick(match);
    assert.ok(match.result !== null && b.state !== 'held', b.state);
    until(match, () => b.pos.y === 0);
  });

  test(`${key} lets go when its user is thrown`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    takeHold(match);
    strike(match, { attacker: b, defender: a, move: { damage: 1, push: 0, launch: 0.3, isAbility: true }, power: 0, source: b });
    assert.strictEqual(a.state, 'launched');
    tick(match);
    assert.notStrictEqual(b.state, 'held');
    until(match, () => isAtRest(a) && isAtRest(b));
  });

  test(`${key} keeps its hold through a pause and ends it as ever`, () => {
    const flight = createFlight(['djox', 'rajs'], () => 7, { abilities: [abilitiesOf(key), abilitiesOf(key)] });
    const { match } = flight;
    const [a, b] = match.fighters;
    match.arena.rocks = [];
    b.pos.z = a.pos.z + GAPS[key];
    a.energy = MAX_ENERGY;
    advanceFlight(flight, SUPER, IDLE_INPUT);
    const fly = () => {
      advanceFlight(flight, IDLE_INPUT, IDLE_INPUT);
      return [];
    };
    repeat(() => b.state === 'held', fly);
    const held = structuredClone(match);
    flight.paused = true;
    for (let i = 0; i < 10 * SECOND; i++) fly();
    assert.deepStrictEqual(match, held);
    flight.paused = false;
    for (let i = 0; i < 5 * SECOND; i++) fly();
    assert.ok(isAtRest(a) && isAtRest(b), `${a.state} ${b.state}`);
  });

  test(`${key} never takes them out of the arena`, () => {
    const match = duel(key);
    const [a, b] = match.fighters;
    a.pos.z = ARENA_RADIUS - GAPS[key];
    b.pos.z = ARENA_RADIUS;
    let farthest = 0;
    tick(match, SUPER);
    repeat(() => a.state !== 'super' && isAtRest(b), () => {
      tick(match);
      farthest = Math.max(farthest, Math.hypot(b.pos.x, b.pos.z));
      assert.ok(b.pos.y >= 0 && b.pos.y <= match.arena.ceiling);
      return [];
    });
    assert.ok(farthest <= ARENA_RADIUS + SLACK, `${farthest}`);
    assert.ok(lost(b) > 0);
  });

  test(`${key} takes nobody who is down, and no one who spins`, () => {
    const down = duel(key);
    enter(down.fighters[1], 'down');
    perform(down);
    assert.strictEqual(lost(down.fighters[1]), 0);

    const spinning = duel(key);
    const [, b] = spinning.fighters;
    enter(b, 'signature');
    b.ability = { key: 'barbell', slot: 'signature', spins: true, control: 0, rush: 0 };
    const cast = createCast(spinning, spinning.fighters[0], { key, slot: 'super' });
    enter(spinning.fighters[0], 'super');
    spinning.fighters[0].ability = { key, slot: 'super' };
    assert.strictEqual(cast.seize(), false);
    assert.strictEqual(b.state, 'signature');
  });
}

test('one let go of inside a rock is put out of it, on the ground too', () => {
  const rock = { pos: { x: 4.5, y: 0, z: 4 }, radius: 3, health: 100 };
  const match = duel('levitation', { rocks: [rock] });
  const [a, b] = match.fighters;
  takeHold(match);
  const measureDepth = () => rock.radius + BODY_RADIUS - Math.hypot(b.pos.x - rock.pos.x,
    Math.max(0, b.pos.y + BODY_RADIUS - rock.pos.y), b.pos.z - rock.pos.z);
  until(match, () => measureDepth() > 1);
  enter(a, 'stunned');
  a.stun = 20;
  tick(match);
  assert.notStrictEqual(b.state, 'held');
  assert.ok(measureDepth() < 0.2, `${measureDepth()}`);
});

test('a psychic wave does not daze one who is held out of the hold', () => {
  const match = duel('levitation');
  const [, b] = match.fighters;
  takeHold(match);
  land(match, { daze: 180, dazeHits: 3 });
  assert.strictEqual(b.state, 'held');
});

// ---------- the bench press ----------

test('bench press cannot be blocked, and reaches only so far', () => {
  const guarded = duel('bench');
  perform(guarded, BLOCK);
  assert.strictEqual(lost(guarded.fighters[1]), ABILITY_DAMAGE.super);

  const far = duel('bench', { gap: 2.5 });
  const events = perform(far);
  assert.deepStrictEqual([count(events, 'seized'), lost(far.fighters[1])], [0, 0]);
});

test('bench press works in the air, but not on one who is flying off', () => {
  const air = duel('bench', { height: 20 });
  perform(air);
  assert.strictEqual(lost(air.fighters[1]), ABILITY_DAMAGE.super);

  const flying = duel('bench', { height: 20 });
  const [, b] = flying.fighters;
  tick(flying, SUPER);
  enter(b, 'tumble');
  hold(flying, GRAB_AT);
  assert.deepStrictEqual([b.state, lost(b)], ['tumble', 0]);
});

test('bench press presses them three times over its head, then drops them', () => {
  const match = duel('bench');
  const [a, b] = match.fighters;
  takeHold(match);
  const presses = repeat(() => a.stateTicks >= BENCH_DROP_AT - 1, () => {
    const happened = tick(match);
    assert.strictEqual(b.state, 'held');
    return happened;
  });
  assert.strictEqual(count(presses, 'pressed'), PRESSES);
  assert.ok(b.pos.y > 1, `${b.pos.y}`);
});

// ---------- the skewer ----------

test('the rod falls where they stood, a good half second later', () => {
  const match = duel('skewer');
  const [a, b] = match.fighters;
  tick(match, SUPER);
  hold(match, ROD_DOWN_AT - 1);
  assert.deepStrictEqual([b.state, lost(b), match.things.length], ['idle', 0, 1]);
  tick(match);
  assert.deepStrictEqual([b.state, a.stateTicks], ['held', ROD_DOWN_AT]);
  until(match, () => a.stateTicks === ROD_DOWN_AT + 10);
  assert.ok(Math.abs(b.pos.z - GAPS.skewer) < SLACK && Math.abs(b.pos.y - RAISED) < SLACK, `${b.pos.y} ${b.pos.z}`);
  assert.strictEqual(match.things.length, 0);
  until(match, () => a.stateTicks === FLING_AT);
  assert.strictEqual(b.state, 'launched');
});

test('one who has moved off the mark or flown up from it is not caught', () => {
  for (const input of [press({ x: 1 }), press({ y: 1 })]) {
    const match = duel('skewer');
    perform(match, input);
    assert.strictEqual(lost(match.fighters[1]), 0);
    assert.strictEqual(match.things.length, 0);
  }
});

test('the rod can be blocked, for a little, and a perfect block stuns its user', () => {
  const guarded = duel('skewer');
  const events = perform(guarded, BLOCK);
  const taken = lost(guarded.fighters[1]);
  assert.ok(taken > 0 && taken < ABILITY_DAMAGE.super / 2, `${taken}`);
  assert.strictEqual(count(events, 'seized'), 0);

  const parried = duel('skewer');
  const [a, b] = parried.fighters;
  tick(parried, SUPER, BLOCK);
  hold(parried, ROD_DOWN_AT - 3, IDLE_INPUT, BLOCK);
  tick(parried, IDLE_INPUT, TAP_BLOCK);
  hold(parried, 3, IDLE_INPUT, BLOCK);
  assert.deepStrictEqual([a.state, b.health], ['stunned', MAX_HEALTH]);
});

// ---------- the levitation ----------

test('a dash does not escape the levitation, and a guard as the wind-up ends does', () => {
  const dashed = duel('levitation');
  perform(dashed, DODGE);
  assert.strictEqual(lost(dashed.fighters[1]), ABILITY_DAMAGE.super);

  const guarded = duel('levitation');
  const [, b] = guarded.fighters;
  tick(guarded, SUPER);
  hold(guarded, TAKE_AT - 10);
  const events = hold(guarded, 20, IDLE_INPUT, BLOCK);
  assert.ok(lost(b) > 0 && lost(b) < ABILITY_DAMAGE.super / 2, `${lost(b)}`);
  assert.strictEqual(count(events, 'seized'), 0);
});

test('levitation reaches 25 m, and stepping out of that dodges it', () => {
  const near = duel('levitation', { gap: RANGE + 0.5 });
  perform(near);
  assert.strictEqual(lost(near.fighters[1]), ABILITY_DAMAGE.super);

  const stepped = duel('levitation', { gap: RANGE - 3 });
  const [a, b] = stepped.fighters;
  const events = perform(stepped, FLEE);
  assert.deepStrictEqual([count(events, 'seized'), lost(b)], [0, 0]);
  assert.ok(b.pos.z - a.pos.z > RANGE);
  assert.strictEqual(stepped.tick, LEVITATION_MISSED + 1);
});

test('getting behind the caster does not escape the levitation', () => {
  const match = duel('levitation', { gap: 3 });
  const [, b] = match.fighters;
  tick(match, SUPER);
  hold(match, TAKE_AT - 2);
  b.pos.z = -3;
  hold(match, 2);
  assert.strictEqual(b.state, 'held');
});

test('levitation slams them to one side and then the other', () => {
  const match = duel('levitation');
  const [a, b] = match.fighters;
  takeHold(match);
  const sides = [];
  repeat(() => a.state !== 'super', () => {
    const happened = tick(match);
    if (happened.some(event => event.type === 'slammed')) sides.push(Math.sign(b.pos.x));
    return happened;
  });
  assert.deepStrictEqual(sides, [1, -1]);
});

// ---------- the tackle ----------

test('a guard stops the slide for a little, and leaves the tackler wide open', () => {
  const match = duel('tackle');
  const [a, b] = match.fighters;
  tick(match, SUPER, BLOCK);
  until(match, () => a.ability?.phase === 'open', IDLE_INPUT, BLOCK);
  assert.ok(lost(b) > 0 && lost(b) < 1, `${lost(b)}`);
  assert.notStrictEqual(b.state, 'held');
  assert.strictEqual(a.ability.braces, false);
  land({ ...match, fighters: [b, a] }, {});
  assert.strictEqual(a.state, 'stunned');
});

test('a dash out of its way escapes the slide, and the miss takes a while to get up from', () => {
  const match = duel('tackle', { gap: 10 });
  const [a, b] = match.fighters;
  tick(match, SUPER);
  until(match, () => a.ability.phase === 'run');
  until(match, () => a.ability.phase === 'open', IDLE_INPUT, DODGE);
  const opened = match.tick;
  until(match, () => a.state !== 'super');
  assert.strictEqual(match.tick - opened, OPEN_TICKS);
  assert.strictEqual(lost(b), 0);
  assert.ok(opened > STANCE_TICKS);
});

test('two who reach for each other with the same super on the same tick both come away empty', () => {
  for (const key of GRABS) {
    const match = duel(key);
    const [a, b] = match.fighters;
    const events = [...tick(match, SUPER, SUPER)];
    events.push(...until(match, () => a.state !== 'super' && b.state !== 'super'));
    assert.deepStrictEqual([count(events, 'seized'), lost(a) - lost(b)], [0, 0], key);
  }
});

// ---------- both at once ----------

// whoever is fighter 0, the same two moves on the same ticks: the fighter doing `first` is at index `side`
function exchange(side, { first, second, gap = 1.5, ticks }) {
  const moves = [first, second];
  const seats = side === 0 ? moves : [...moves].reverse();
  const match = duel('bench', { gap, abilities: abilitiesOf('bench') });
  match.fighters.forEach((fighter, i) => { fighter.abilities = { ...seats[i].abilities }; });
  const events = [];
  for (let t = 0; t < ticks; t++) events.push(...tick(match, ...seats.map(move => move.inputAt(t))));
  return { match, events, first: match.fighters[side], second: match.fighters[1 - side] };
}

const doing = (abilities, at, input) => ({ abilities, inputAt: t => (t === at ? input : IDLE_INPUT) });
const casting = (key, at) => doing(abilitiesOf(key), at, SUPER);

// the tick on which the two bench presses first take hold, that of the cast being 0
const BENCH_TAKES_AT = GRAB_AT;
// and on which the rod comes down
const ROD_TAKES_AT = ROD_DOWN_AT;

for (const side of [0, 1]) {
  test(`two different grabs on one tick cancel each other (fighter ${side} benches)`, () => {
    const bench = casting('bench', ROD_TAKES_AT - BENCH_TAKES_AT);
    const { match, events } = exchange(side, { first: bench, second: casting('skewer', 0), ticks: ROD_TAKES_AT + 1 });
    assert.strictEqual(count(events, 'seized'), 0);
    assert.deepStrictEqual(match.fighters.map(lost), [0, 0]);
  });

  test(`a grab and a move's blow on one tick trade (fighter ${side} benches)`, () => {
    const signature = { signature: 'headbutt', super: null };
    const butting = doing(signature, 0, press({ signature: true }));
    const alone = duel('bench', { gap: 1.5, abilities: signature });
    tick(alone, press({ signature: true }));
    let buttsAt = 0;
    while (!alone.events.some(event => event.type === 'butted')) {
      tick(alone);
      buttsAt++;
    }
    const bench = casting('bench', buttsAt - BENCH_TAKES_AT);
    const { events, first } = exchange(side, { first: bench, second: butting, ticks: buttsAt + 1 });
    assert.deepStrictEqual([count(events, 'seized'), count(events, 'butted'), lost(first)], [1, 1, ABILITY_DAMAGE.signature]);
  });

  test(`a grab and a punch on one tick trade (fighter ${side} benches)`, () => {
    const jabbing = doing(abilitiesOf('bench'), BENCH_TAKES_AT - MOVES.jab.startup, press({ melee: true }));
    const { match, first, second } = exchange(side, { first: casting('bench', 0), second: jabbing, ticks: BENCH_TAKES_AT + 1 });
    assert.deepStrictEqual([second.state, lost(first)], ['held', MOVES.jab.damage]);
    hold(match, MOVES.jab.active);
    assert.strictEqual(lost(first), MOVES.jab.damage, 'one held does not go on punching');
  });
}

test('two lifts on one tick cancel once, and both are over soon after', () => {
  const match = duel('lift', { gap: 6 });
  const [a, b] = match.fighters;
  tick(match, SUPER, SUPER);
  let ticks = 0;
  for (; a.state === 'super' || b.state === 'super'; ticks++) tick(match);
  assert.ok(ticks <= HEAVE_AT + LIFT_SETTLE_TICKS, `${ticks}`);
  assert.deepStrictEqual(match.fighters.map(lost), [0, 0]);
});

// a guard let go of at any moment round the one the grab lands on
for (const key of ['skewer', 'levitation', 'tackle']) {
  for (const side of [0, 1]) {
    test(`a guard dropped as ${key} lands does not leave them stunned for good (fighter ${side} casts)`, () => {
      const stuck = [];
      for (let release = 1; release < 2 * SECOND; release++) {
        const match = duel(key);
        const victim = match.fighters[1 - side];
        const seats = inputs => (side === 0 ? inputs : [...inputs].reverse());
        for (let t = 0; t < 6 * SECOND; t++) {
          step(match, seats([t === 0 ? SUPER : IDLE_INPUT, t < release ? BLOCK : IDLE_INPUT]));
        }
        if (!isAtRest(victim)) stuck.push(`${release}: ${victim.state} ${victim.stun}`);
      }
      assert.deepStrictEqual(stuck, []);
    });
  }
}

test('the levitation\'s ring closes in on them as the mind gathers', () => {
  const match = duel('levitation');
  const view = findLook('levitation').create({});
  const heads = [new THREE.Vector3(), new THREE.Vector3()];
  const measureRing = () => {
    view.show({ match, casters: [match.fighters[0]], heads, glows: { add() {} }, time: match.tick });
    return listCopies(view.object.children.find(mesh => mesh.visible))[0].scale.x;
  };
  tick(match, SUPER);
  const wide = measureRing();
  hold(match, TAKE_AT - 2);
  const tight = measureRing();
  assert.ok(wide > 2 && tight < 0.6, `${wide} then ${tight}`);
  view.dispose();
});

// ---------- combos ----------

test('a super after a signature\'s daze and a punch is trimmed to the combo limit', () => {
  const match = duel('bench');
  const [a, b] = match.fighters;
  land(match, { damage: ABILITY_DAMAGE.signature, daze: 180, dazeHits: 3 });
  land(match, { isAbility: false });
  assert.strictEqual(b.state, 'dazed');
  perform(match);
  assert.deepStrictEqual([a.combo.damage <= COMBO_DAMAGE, lost(b)], [true, COMBO_DAMAGE]);
});

test('what still drains counts towards the limit a super is trimmed to', () => {
  const match = duel('bench');
  const [, b] = match.fighters;
  land(match, { damage: 4, stun: 90, burn: { ticks: 120, damage: 6 } });
  perform(match);
  hold(match, 3 * SECOND);
  assert.ok(lost(b) <= COMBO_DAMAGE + SLACK && lost(b) > COMBO_DAMAGE - 1, `${lost(b)}`);
});

test('a burn is scaled to what the combo has room left for', () => {
  const match = duel('bench');
  const [, b] = match.fighters;
  land(match, { damage: 20, stun: 90 });
  land(match, { damage: 2, stun: 90, burn: { ticks: 60, damage: 8 } });
  hold(match, 2 * SECOND);
  assert.ok(Math.abs(lost(b) - COMBO_DAMAGE) < SLACK, `${lost(b)}`);
});

test('a burn that replaces a running one has its room as well', () => {
  const match = duel('bench');
  const [, b] = match.fighters;
  land(match, { damage: 15, stun: 90, burn: { ticks: 60, damage: 8 } });
  land(match, { damage: 1, stun: 90, burn: { ticks: 60, damage: 8 } });
  hold(match, 2 * SECOND);
  assert.ok(Math.abs(lost(b) - 24) < SLACK, `${lost(b)}`);
});

test('a super of its own, out of any combo, does its full 20 after one', () => {
  const match = duel('bench');
  const [, b] = match.fighters;
  land(match, { damage: ABILITY_DAMAGE.signature });
  until(match, () => b.state === 'idle');
  perform(match);
  assert.strictEqual(lost(b), ABILITY_DAMAGE.signature + ABILITY_DAMAGE.super);
});

// random presses of blows, signatures and supers with the energy for all of it, against one who now
// and then holds a guard up until it breaks. Returns the worst combo and how many had both moves in one
function findMixedCombos(abilities, seeds) {
  let worst = 0, mixed = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const random = createRandom(seed);
    const match = duel(abilities.super, { gap: 3, height: 20, abilities });
    const [a, b] = match.fighters;
    let isHeld = false, isGuarding = false, used = new Set();
    for (let i = 0; i < 8 * SECOND; i++) {
      const wasHeld = isHeld;
      if (random() < 0.15) isHeld = !isHeld;
      if (random() < 0.01) isGuarding = !isGuarding;
      a.energy = MAX_ENERGY;
      tick(match, press({
        z: 1, melee: isHeld && !wasHeld, meleeHeld: isHeld, dashTap: random() < 0.15,
        signature: random() < 0.04, super: random() < 0.08,
      }), isGuarding ? BLOCK : IDLE_INPUT);
      if (a.combo.hits === 0) used = new Set();
      else if (a.ability && match.events.some(event => event.type === 'hit') && !used.has(a.ability.slot)) {
        used.add(a.ability.slot);
        if (used.size === 2) mixed++;
      }
      worst = Math.max(worst, a.combo.damage);
      b.health = MAX_HEALTH;
    }
  }
  return { worst, mixed };
}

test('no run of blows, signatures and supers makes a combo of more than 25', () => {
  let mixed = 0;
  for (const signature of ['headbutt', 'psychic', 'barbell']) {
    for (const full of GRABS) {
      const found = findMixedCombos({ signature, super: full }, 60);
      assert.ok(found.worst <= COMBO_DAMAGE + SLACK, `${signature} ${full} ${found.worst}`);
      mixed += found.mixed;
    }
  }
  assert.ok(mixed > 0, 'no combo ever had both');
});

// ---------- the computer ----------

function playComputers(seed, abilities) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed, arena: { rocks: scatterRocks(seed) }, abilities });
  const cpus = [createCpu(seed * 2), createCpu(seed * 2 + 1)];
  let taken = 0;
  for (let i = 0; !match.result; i++) {
    assert.ok(i < 400 * SECOND, 'the fight never ended');
    step(match, match.fighters.map((fighter, i) => {
      if (match.tick % (4 * SECOND) === 0) fighter.energy = MAX_ENERGY;
      return cpus[i](match, i);
    }));
    taken += count(match.events, 'seized');
  }
  return { match, taken };
}

test('the computer takes hold with each of them, and the same seeds give the same fight', () => {
  for (const key of GRABS) {
    const pair = [abilitiesOf(key), abilitiesOf(key)];
    let taken = 0;
    for (let seed = 1; seed <= 6; seed++) taken += playComputers(seed, pair).taken;
    assert.ok(taken > 0, `${key} never took hold`);
    assert.deepStrictEqual(playComputers(2, pair).match, playComputers(2, pair).match, key);
  }
});

// how often a computer is caught by the super, cast at it from this far off
function countCaught(key, gap) {
  let caught = 0, escaped = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const match = duel(key, { gap });
    const [a, b] = match.fighters;
    b.energy = 0;
    const cpu = createCpu(seed);
    let isTaken = false;
    step(match, [SUPER, cpu(match, 1)]);
    repeat(() => a.state !== 'super', () => {
      step(match, [IDLE_INPUT, cpu(match, 1)]);
      isTaken ||= b.state === 'held';
      return [];
    });
    if (isTaken) caught++;
    else escaped++;
  }
  return { caught, escaped };
}

test('the computer escapes the levitation and the slide some of the time, but not always', () => {
  for (const [key, gap] of [['levitation', 14], ['tackle', 9]]) {
    const { caught, escaped } = countCaught(key, gap);
    assert.ok(caught >= 15 && escaped >= 15, `${key} caught ${caught}, escaped ${escaped}`);
  }
});

test('the computer mostly gets off the mark before the rod is down', () => {
  const { escaped } = countCaught('skewer', 9);
  assert.ok(escaped >= 50, `escaped ${escaped}`);
});

// ---------- how it is drawn ----------

test('the one held is drawn tipped as the move has them, and nobody else is', () => {
  for (const key of GRABS) {
    const match = duel(key);
    const [a, b] = match.fighters;
    takeHold(match);
    hold(match, 3);
    assert.notStrictEqual(findCarry(b, a).pitch, 0, key);
    assert.deepStrictEqual(findCarry(a, b), { yaw: 0, pitch: 0 });
    assert.strictEqual(pickCue(b).clip, 'held');
    assert.ok(pickCue(a).clip, key);
  }
});

// the colours the mark is drawn in while the rod is still to fall
function listMarkColours(still) {
  const match = duel('skewer');
  const views = createAbilityViews(['skewer']);
  const colours = new Set();
  tick(match, SUPER);
  while (match.fighters[0].stateTicks < ROD_DOWN_AT - 10) {
    tick(match);
    views.show({ match, fighters: match.fighters, heads: [], glows: { add() {} }, time: match.tick, still });
    views.object.traverseVisible(mesh => { if (mesh.isMesh) colours.add(mesh.material.color.getHex()); });
  }
  views.dispose();
  return colours.size;
}

test('the mark under the rod changes colour, but not when motion is reduced', () => {
  assert.deepStrictEqual([listMarkColours(false), listMarkColours(true)], [2, 1]);
});
