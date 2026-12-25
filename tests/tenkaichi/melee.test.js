import test from 'node:test';
import assert from 'node:assert';
import { enter, startAttack } from '../../src/tenkaichi/sim/fighter.js';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, lengthOf } from '../../src/tenkaichi/sim/moves.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import {
  BODY_HEIGHT, BODY_RADIUS, DOWN_TICKS, FLY_SPEED, GET_UP_TICKS, MATCH_TICKS, MAX_GUARD, MAX_HEALTH, PERFECT_REPEAT,
  SMASH_CHARGE_TICKS, SMASH_HOLD_TICKS,
} from '../../src/tenkaichi/sim/tuning.js';

const SECOND = 60;
const MIN_GAP = 2 * BODY_RADIUS;
const SLACK = 0.001;
const TOUCH = 1.1;    // metres between the two, within reach of a jab
const COMBO_CEILING = 25;

const press = changes => ({ ...IDLE_INPUT, ...changes });
const PRESS = press({ melee: true, meleeHeld: true });
const HOLD = press({ meleeHeld: true });
const BLOCK = press({ block: true });
const TAP_BLOCK = press({ block: true, blockTap: true });
const CHASE = press({ dash: true, dashTap: true });

const startMatch = () => createMatch({ keys: ['djox', 'rajs'], seed: 7 });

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

function until(match, isDone, first, second, limit = 5 * SECOND) {
  const events = [];
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    events.push(...tick(match, first, second));
  }
  return events;
}

function turnTowards(fighter, other) {
  fighter.yaw = Math.atan2(other.pos.x - fighter.pos.x, other.pos.z - fighter.pos.z);
  fighter.heading = fighter.yaw;
}

// the two facing each other, the second one `gap` metres further along +z
function duel({ gap = TOUCH, height = 0 } = {}) {
  const match = startMatch();
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: height, z: 0 };
  b.pos = { x: 0, y: height, z: gap };
  return match;
}

const near = (value, wanted) => Math.abs(value - wanted) < 1e-9;
const measureDistance = (from, to) => Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);

function measureGap({ fighters: [a, b] }) {
  const rise = Math.max(0, Math.abs(b.pos.y - a.pos.y) - (BODY_HEIGHT - MIN_GAP));
  return Math.hypot(b.pos.x - a.pos.x, rise, b.pos.z - a.pos.z);
}

const listTypes = events => events.map(event => event.type);
const countType = (events, type) => listTypes(events).filter(found => found === type).length;

// presses melee for one tick and lets the blow run its course
function jab(match, second) {
  const events = [...tick(match, PRESS, second)];
  events.push(...hold(match, lengthOf(MOVES.jab), IDLE_INPUT, second));
  return events;
}

// a press at the start and one as soon as each next blow has begun
function playString(match, second) {
  const [a] = match.fighters;
  const events = [...tick(match, PRESS, second)];
  for (const name of ['jab', 'cross', 'hook']) {
    events.push(...until(match, () => a.attack?.name === name, IDLE_INPUT, second));
    events.push(...tick(match, PRESS, second));
  }
  events.push(...until(match, () => a.attack?.name === 'straight', IDLE_INPUT, second));
  events.push(...hold(match, lengthOf(MOVES.straight), IDLE_INPUT, second));
  return events;
}

// holds melee long enough to charge for `charge` ticks, and waits for the smash to land
function smash(match, charge = 1, second = IDLE_INPUT) {
  const [a] = match.fighters;
  tick(match, PRESS, second);
  until(match, () => a.state === 'smashCharge', HOLD, second);
  hold(match, charge - 1, HOLD, second);
  tick(match, IDLE_INPUT, second);
  return until(match, () => a.attack.hasHit, IDLE_INPUT, second);
}

// ---------- bodies and approach ----------

test('a fighter just above another is pushed clear of their body', () => {
  const match = duel({ gap: 0 });
  const [a] = match.fighters;
  a.pos.y = 1.2;
  tick(match);
  assert.ok(measureGap(match) >= MIN_GAP - SLACK, `gap ${measureGap(match)}`);
});

test('flying down from above comes to rest on the head, not inside the body', () => {
  const match = duel({ gap: 0 });
  const [a, b] = match.fighters;
  a.pos.y = 8;
  hold(match, 2 * SECOND, press({ y: -1 }));
  assert.ok(Math.abs(a.pos.y - BODY_HEIGHT) < SLACK, `height ${a.pos.y}`);
  assert.strictEqual(b.pos.y, 0);
});

const HEIGHTS = [['below', 0, 8], ['above', 8, 0]];
const APPROACHES = [['forward', press({ z: 1 })], ['a dash', press({ dash: true })]];

// the two 8 m apart in height, `across` metres apart on the ground
function stack(mine, theirs, across) {
  const match = duel({ gap: across });
  const [a, b] = match.fighters;
  a.pos.y = mine;
  b.pos.y = theirs;
  return match;
}

for (const [from, mine, theirs] of HEIGHTS) {
  for (const [how, input] of APPROACHES) {
    for (const across of [0, 6]) {
      test(`${how} from 8 m ${from}, ${across} m across, gets within reach and a jab lands`, () => {
        const match = stack(mine, theirs, across);
        const [a, b] = match.fighters;
        hold(match, 2 * SECOND, input);
        hold(match, SECOND);
        assert.ok(measureGap(match) - MIN_GAP <= MOVES.jab.reach, `gap ${measureGap(match)}`);
        assert.ok(Math.abs(a.pos.y - b.pos.y) < 0.8, `heights ${a.pos.y} and ${b.pos.y}`);
        assert.strictEqual(countType(jab(match), 'hit'), 1);
      });
    }
  }

  test(`a string started after closing in from 8 m ${from} lands all four blows`, () => {
    const match = stack(mine, theirs, 4);
    hold(match, 2 * SECOND, press({ z: 1 }));
    hold(match, SECOND);
    assert.strictEqual(countType(playString(match), 'hit'), 4);
  });

  test(`a chase from 8 m ${from} the flying body lands its blow`, () => {
    const match = duel({ height: 10 });
    const [a, b] = match.fighters;
    smash(match);
    a.pos = { x: b.pos.x, y: b.pos.y + mine - theirs, z: b.pos.z - 1 };
    turnTowards(a, b);
    const health = b.health;
    tick(match, CHASE);
    assert.strictEqual(a.state, 'chase');
    tick(match, PRESS);
    until(match, () => b.health < health);
    assert.strictEqual(health - b.health, MOVES.chaseHit.damage);
  });
}

// ---------- strings ----------

test('a jab lands when its startup is over and not before', () => {
  const match = duel();
  const [, b] = match.fighters;
  tick(match, PRESS);
  hold(match, MOVES.jab.startup - 1);
  assert.strictEqual(b.health, MAX_HEALTH);
  tick(match);
  assert.strictEqual(b.health, MAX_HEALTH - MOVES.jab.damage);
  assert.strictEqual(b.state, 'stunned');
});

test('a hit pushes the target away', () => {
  const match = duel();
  const [, b] = match.fighters;
  jab(match);
  assert.ok(b.pos.z > TOUCH + 0.15, `only at ${b.pos.z}`);
});

test('a follow-up pressed early waits for the blow before it to finish its active ticks', () => {
  const match = duel();
  const [a] = match.fighters;
  const { startup, active } = MOVES.jab;
  tick(match, PRESS);
  tick(match);
  tick(match, PRESS);
  until(match, () => a.attack.name === 'cross');
  assert.strictEqual(a.stateTicks, 0);
  assert.strictEqual(match.tick, startup + active + 1);
});

test('four punches end in one that knocks away, for less than 10 damage', () => {
  const match = duel();
  const [, b] = match.fighters;
  const events = playString(match);
  assert.strictEqual(countType(events, 'hit'), 4);
  assert.strictEqual(countType(events, 'launched'), 1);
  assert.ok(MAX_HEALTH - b.health < 10, `damage ${MAX_HEALTH - b.health}`);
  assert.strictEqual(b.isChaseable, false);
});

test('every blow of the string lands before the target gets control back', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, PRESS);
  until(match, () => b.state === 'stunned');
  for (const name of ['jab', 'cross', 'hook']) {
    tick(match, PRESS);
    until(match, () => {
      assert.ok(['stunned', 'launched'].includes(b.state), `the target was ${b.state} after the ${name}`);
      return b.state === 'launched' || (a.attack.name !== name && a.attack.hasHit);
    });
  }
  assert.strictEqual(a.combo.hits, 4);
});

test('a press that comes too late starts again at the jab, after the target has had control', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, PRESS);
  hold(match, MOVES.jab.startup + MOVES.jab.active + 8);
  tick(match, PRESS);
  until(match, () => a.attack === null);
  assert.ok(['idle', 'hover'].includes(a.state));
  tick(match, PRESS);
  assert.strictEqual(a.attack.name, 'jab');
  const seen = [];
  until(match, () => {
    seen.push(b.state);
    return a.attack.hasHit;
  });
  assert.ok(seen.includes('idle'), `the target was only ${seen}`);
});

test('each jab and each new stun counts as a new action', () => {
  const match = duel();
  const [a, b] = match.fighters;
  jab(match);
  const [first, stunned] = [a.action, b.action];
  tick(match, PRESS);
  assert.ok(a.action > first);
  until(match, () => a.attack.hasHit);
  assert.ok(b.action > stunned);
  assert.deepStrictEqual([a.attack.name, a.attack.tick], ['jab', MOVES.jab.startup]);
});

test('a blow out of reach whiffs without moving anyone', () => {
  const match = duel({ gap: MIN_GAP + MOVES.jab.lunge + 0.5 });
  const [a, b] = match.fighters;
  const events = jab(match);
  assert.deepStrictEqual(events, []);
  assert.deepStrictEqual([a.pos.z, b.health], [0, MAX_HEALTH]);
});

test('a blow in reach closes the last gap without pushing the target before it lands', () => {
  const match = duel({ gap: MIN_GAP + MOVES.jab.lunge - 0.1 });
  const [a, b] = match.fighters;
  const stood = { ...b.pos };
  tick(match, PRESS);
  until(match, () => a.attack.tick === MOVES.jab.startup - 1);
  assert.deepStrictEqual(b.pos, stood);
  assert.strictEqual(countType(tick(match), 'hit'), 1);
});

test('the lunge turns no faster than a fighter can, and hits nothing behind', () => {
  const match = duel();
  const [a] = match.fighters;
  a.yaw = a.heading = Math.PI;
  tick(match, PRESS);
  assert.ok(Math.PI - Math.abs(a.yaw) < 0.05);
  assert.strictEqual(countType(hold(match, lengthOf(MOVES.jab)), 'hit'), 0);
});

test('two blows on the same tick trade', () => {
  const match = duel();
  const [a, b] = match.fighters;
  const events = tick(match, PRESS, PRESS).concat(hold(match, MOVES.jab.startup));
  assert.strictEqual(countType(events, 'hit'), 2);
  assert.deepStrictEqual([a.health, b.health], [MAX_HEALTH - MOVES.jab.damage, MAX_HEALTH - MOVES.jab.damage]);
  assert.ok(a.vel.z < 0 && near(a.vel.z, -b.vel.z), `pushed at ${a.vel.z} and ${b.vel.z}`);
});

test('two launching blows on the same tick throw both alike', () => {
  const match = duel();
  const [a, b] = match.fighters;
  for (const fighter of match.fighters) {
    startAttack(fighter, 'attack', 'roundhouse');
    fighter.attack.tick = MOVES.roundhouse.startup - 1;
  }
  tick(match);
  assert.deepStrictEqual([a.state, b.state], ['launched', 'launched']);
  assert.ok(a.vel.z < 0 && near(a.vel.z, -b.vel.z), `thrown at ${a.vel.z} and ${b.vel.z}`);
  assert.ok(a.vel.y > 0 && near(a.vel.y, b.vel.y), `up at ${a.vel.y} and ${b.vel.y}`);
});

// ---------- smash and chase ----------

test('melee held on turns into a smash charge 10 ticks after the press', () => {
  const match = duel();
  const [a] = match.fighters;
  tick(match, PRESS);
  hold(match, SMASH_HOLD_TICKS - 1, HOLD);
  assert.strictEqual(a.state, 'attack');
  tick(match, HOLD);
  assert.strictEqual(a.state, 'smashCharge');
});

test('melee let go sooner stays a jab', () => {
  const match = duel();
  const [a] = match.fighters;
  tick(match, PRESS);
  hold(match, SMASH_HOLD_TICKS - 2, HOLD);
  const events = hold(match, lengthOf(MOVES.jab));
  assert.deepStrictEqual([a.attack, countType(events, 'launched')], [null, 0]);
});

test('a smash held to full goes off by itself', () => {
  const match = duel();
  const [a] = match.fighters;
  tick(match, PRESS);
  hold(match, SMASH_HOLD_TICKS + SMASH_CHARGE_TICKS, HOLD);
  assert.deepStrictEqual([a.state, a.attack.name, a.attack.power], ['smash', 'smash', 1]);
});

test('a follow-up held on turns into a smash as well, still inside the string', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, PRESS);
  tick(match);
  tick(match, PRESS);
  until(match, () => a.state === 'smashCharge', HOLD);
  assert.strictEqual(b.state, 'stunned');
  tick(match);
  until(match, () => a.attack.hasHit);
  assert.strictEqual(a.combo.damage, MOVES.jab.damage + MOVES.cross.damage + MOVES.smash.damage);
});

for (const [where, height] of [['on the ground', 0], ['in the air', 15]]) {
  for (const [how, charge] of [['a quick', 1], ['a full', SMASH_CHARGE_TICKS]]) {
    test(`${how} smash ${where} carries 12 to 18 m, and the target recovers`, () => {
      const match = duel({ height });
      const [, b] = match.fighters;
      smash(match, charge);
      assert.strictEqual(b.state, 'launched');
      const from = { ...b.pos };
      const seen = new Set();
      until(match, () => {
        seen.add(b.state);
        return b.state === 'idle' || b.state === 'hover';
      });
      const carried = measureDistance(from, b.pos);
      assert.ok(carried >= 12 && carried <= 18, `carried ${carried} m`);
      const landed = height === 0 ? ['down', 'getUp'] : ['tumble'];
      assert.ok(landed.every(state => seen.has(state)), `went through ${[...seen]}`);
    });
  }
}

test('a knocked down fighter cannot be hit and gets up after a while', () => {
  const match = duel();
  const [a, b] = match.fighters;
  smash(match);
  until(match, () => b.state === 'down');
  a.pos = { x: b.pos.x, y: 0, z: b.pos.z - TOUCH };
  turnTowards(a, b);
  hold(match, 10);
  assert.strictEqual(countType(jab(match), 'hit'), 0);
  hold(match, DOWN_TICKS + GET_UP_TICKS);
  assert.strictEqual(b.state, 'idle');
});

test('a launched body stops at the wall and the ceiling', () => {
  const match = startMatch();
  const arena = { radius: 3, ceiling: 2 };
  Object.assign(match.arena, arena);
  const [a, b] = match.fighters;
  a.pos = { x: 0, y: 1, z: 0 };
  b.pos = { x: 0, y: 1.5, z: TOUCH };
  smash(match);
  until(match, () => {
    assert.ok(Math.hypot(b.pos.x, b.pos.z) <= arena.radius + 1e-9 && b.pos.y >= 0 && b.pos.y <= arena.ceiling);
    return b.state === 'idle' || b.state === 'hover';
  });
});

test('a launched body keeps its own course: no turning, no orbiting', () => {
  const match = duel({ height: 15 });
  const [, b] = match.fighters;
  smash(match);
  const yaw = b.yaw;
  hold(match, 20, press({ x: 1 }), press({ x: 1, z: 1, y: 1 }));
  assert.ok(Math.abs(b.pos.x) < SLACK, `drifted to x ${b.pos.x}`);
  assert.strictEqual(b.yaw, yaw);
});

test('only a chase reaches a body that was sent flying', () => {
  const match = duel({ height: 10 });
  const [a, b] = match.fighters;
  smash(match);
  until(match, () => a.state === 'hover');
  a.pos = { x: b.pos.x, y: b.pos.y, z: b.pos.z - TOUCH };
  assert.strictEqual(countType(jab(match), 'hit'), 0);
});

test('a dash that is only held does not chase', () => {
  const match = duel({ height: 10 });
  const [a] = match.fighters;
  smash(match);
  hold(match, 20, press({ dash: true }));
  assert.notStrictEqual(a.state, 'chase');
});

// chases the flying body and hits it
function chaseAndHit(match) {
  const [a, b] = match.fighters;
  tick(match, CHASE);
  assert.strictEqual(a.state, 'chase');
  tick(match, PRESS);
  const health = b.health;
  until(match, () => b.health < health);
}

test('there are at most two chases in a row, and more once the target has had control', () => {
  const match = duel({ height: 20 });
  const [a, b] = match.fighters;
  smash(match);
  chaseAndHit(match);
  chaseAndHit(match);
  tick(match, CHASE);
  assert.notStrictEqual(a.state, 'chase');
  until(match, () => b.state === 'hover');
  tick(match);
  assert.deepStrictEqual([a.chases, a.combo], [0, { hits: 0, damage: 0 }]);
});

test('the longest route, three punches into a smash and two chases, stays within 25 damage', () => {
  const match = duel({ height: 20 });
  const [a, b] = match.fighters;
  tick(match, PRESS);
  tick(match);
  tick(match, PRESS);
  until(match, () => a.attack.name === 'cross');
  tick(match, PRESS);
  until(match, () => a.state === 'smashCharge', HOLD);
  assert.strictEqual(a.combo.hits, 3);
  tick(match);
  until(match, () => b.state === 'launched');
  chaseAndHit(match);
  chaseAndHit(match);
  assert.strictEqual(a.combo.damage, MAX_HEALTH - b.health);
  assert.ok(a.combo.damage <= COMBO_CEILING, `combo of ${a.combo.damage}`);
});

test('no way of pressing the buttons gets more than 25 damage before the target has control', () => {
  let worst = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const random = createRandom(seed);
    const match = duel({ height: 20 });
    const [a, b] = match.fighters;
    let isHeld = false;
    for (let i = 0; i < 8 * SECOND; i++) {
      const wasHeld = isHeld;
      if (random() < 0.15) isHeld = !isHeld;
      tick(match, press({ z: 1, melee: isHeld && !wasHeld, meleeHeld: isHeld, dashTap: random() < 0.15, kick: random() < 0.1 }));
      worst = Math.max(worst, a.combo.damage);
      b.health = MAX_HEALTH;
    }
  }
  assert.ok(worst > MOVES.smash.damage && worst <= COMBO_CEILING, `worst combo ${worst}`);
});

// ---------- blocking ----------

test('a block from the front takes a small share of the damage and drains the guard', () => {
  const match = duel();
  const [, b] = match.fighters;
  hold(match, 2, IDLE_INPUT, BLOCK);
  const events = jab(match, BLOCK);
  assert.deepStrictEqual(listTypes(events), ['blocked']);
  assert.ok(MAX_HEALTH - b.health > 0 && MAX_HEALTH - b.health < MOVES.jab.damage / 2);
  assert.strictEqual(b.guard, MAX_GUARD - MOVES.jab.guardDamage);
});

test('a block does nothing against a blow from behind', () => {
  const match = duel();
  const [, b] = match.fighters;
  b.yaw = b.heading = 0;
  const events = tick(match, PRESS, BLOCK).concat(hold(match, MOVES.jab.startup, IDLE_INPUT, BLOCK));
  assert.deepStrictEqual(listTypes(events), ['hit']);
  assert.strictEqual(b.health, MAX_HEALTH - MOVES.jab.damage);
});

test('a smash drains half the guard, and it refills only once block is let go', () => {
  const match = duel();
  const [, b] = match.fighters;
  smash(match, 1, BLOCK);
  const drained = MAX_GUARD - MOVES.jab.guardDamage - MOVES.smash.guardDamage;
  assert.strictEqual(b.guard, drained);
  assert.ok(MOVES.smash.guardDamage === MAX_GUARD / 2);
  hold(match, 2 * SECOND, IDLE_INPUT, BLOCK);
  assert.strictEqual(b.guard, drained);
  hold(match, 4 * SECOND);
  assert.strictEqual(b.guard, MAX_GUARD);
});

test('an emptied guard breaks and leaves the fighter dazed until it wears off or they are hit', () => {
  const match = duel();
  const [a, b] = match.fighters;
  b.guard = MOVES.jab.guardDamage;
  hold(match, 2, IDLE_INPUT, BLOCK);
  const events = tick(match, PRESS, BLOCK).concat(hold(match, MOVES.jab.startup, IDLE_INPUT, BLOCK));
  assert.deepStrictEqual(listTypes(events), ['blocked', 'guardBroken']);
  assert.deepStrictEqual([b.state, b.guard], ['dazed', MAX_GUARD]);
  hold(match, 20, IDLE_INPUT, press({ z: 1, block: true }));
  assert.strictEqual(b.state, 'dazed');
  until(match, () => a.attack === null);
  tick(match, PRESS);
  until(match, () => a.attack.hasHit);
  assert.strictEqual(b.state, 'stunned');
});

// a jab, with the blocker's taps at the given ticks before the press (0 is with the press)
function jabIntoTaps(...before) {
  const match = duel();
  const events = [];
  for (let i = Math.max(...before); i > 0; i--) events.push(...tick(match, IDLE_INPUT, before.includes(i) ? TAP_BLOCK : IDLE_INPUT));
  events.push(...tick(match, PRESS, before.includes(0) ? TAP_BLOCK : IDLE_INPUT));
  events.push(...hold(match, MOVES.jab.startup, IDLE_INPUT, BLOCK));
  return { match, types: listTypes(events) };
}

test('a tap just before the blow is a perfect block: no damage and the attacker is stunned', () => {
  const { match, types } = jabIntoTaps(0);
  const [a, b] = match.fighters;
  assert.deepStrictEqual(types, ['perfect']);
  assert.deepStrictEqual([b.health, b.guard, a.state, a.attack], [MAX_HEALTH, MAX_GUARD, 'stunned', null]);
  until(match, () => a.state === 'idle', IDLE_INPUT, IDLE_INPUT, SECOND);
});

test('a tap too early is an ordinary block', () => {
  assert.deepStrictEqual(jabIntoTaps(10).types, ['blocked']);
});

test('taps within 24 ticks of each other give no perfect block, and later ones do again', () => {
  assert.deepStrictEqual(jabIntoTaps(PERFECT_REPEAT - 1, 0).types, ['blocked']);
  assert.deepStrictEqual(jabIntoTaps(PERFECT_REPEAT, 0).types, ['perfect']);
});

test('chip damage never takes the last point of health', () => {
  const match = duel();
  const [, b] = match.fighters;
  b.health = 1.1;
  hold(match, 2, IDLE_INPUT, BLOCK);
  jab(match, BLOCK);
  assert.deepStrictEqual([b.health, match.result], [1, null]);
});

// ---------- states and movement ----------

test('a stunned fighter cannot steer, and a charging one only slowly', () => {
  const match = duel();
  const [a, b] = match.fighters;
  tick(match, PRESS);
  until(match, () => b.state === 'stunned');
  hold(match, 12, IDLE_INPUT, press({ x: 1 }));
  assert.ok(Math.abs(b.pos.x) < SLACK, `moved to ${b.pos.x}`);

  until(match, () => a.attack === null);
  tick(match, PRESS);
  until(match, () => a.state === 'smashCharge', HOLD);
  hold(match, 20, press({ z: -1, dash: true, meleeHeld: true }));
  const speed = Math.hypot(a.vel.x, a.vel.z);
  assert.ok(speed > 0 && speed < FLY_SPEED / 2, `speed ${speed}`);
});

test('stun left over from before a launch does not hold a later block', () => {
  const match = duel();
  const [a, b] = match.fighters;
  enter(b, 'dazed');
  b.stun = 10 * SECOND;    // far more than the flight takes, so that some is left over
  startAttack(a, 'smash', 'smash');    // no jab first, whose stun would take its place
  until(match, () => b.state === 'launched');
  until(match, () => b.state === 'idle' || b.state === 'hover');
  tick(match, IDLE_INPUT, BLOCK);
  assert.strictEqual(b.state, 'block');
  tick(match);
  assert.notStrictEqual(b.state, 'block');
});

// ---------- the end of a match ----------

test('the last blow launches, the loser stays down and nothing else changes', () => {
  const match = duel({ height: 6 });
  const [a, b] = match.fighters;
  b.health = 1;
  const events = jab(match);
  assert.deepStrictEqual(listTypes(events).slice(0, 2), ['hit', 'ko']);
  assert.deepStrictEqual(match.result, { winner: 0, by: 'ko' });
  assert.strictEqual(b.state, 'ko');
  assert.ok(b.pos.z > TOUCH + 0.5, `loser at z ${b.pos.z}`);
  const winner = structuredClone(a), timeLeft = match.timeLeft;
  hold(match, 10 * SECOND, press({ z: 1, y: 1, melee: true }), press({ z: 1, y: 1, melee: true }));
  assert.deepStrictEqual([a, match.timeLeft, match.events], [winner, timeLeft, []]);
  assert.deepStrictEqual([b.state, b.pos.y], ['ko', 0]);
  const rest = structuredClone(match.fighters);
  hold(match, SECOND);
  assert.deepStrictEqual(match.fighters, rest);
});

test('when both fall on the same tick it is a draw', () => {
  const match = duel();
  for (const fighter of match.fighters) fighter.health = 1;
  tick(match, PRESS, PRESS);
  hold(match, MOVES.jab.startup);
  assert.deepStrictEqual(match.result, { winner: null, by: 'ko' });
});

test('a match lasts 180 seconds, and then more health wins', () => {
  assert.strictEqual(MATCH_TICKS, 180 * SECOND);
  for (const [health, winner] of [[[150, 150], null], [[150, 90], 0], [[20, 90], 1]]) {
    const match = startMatch();
    match.fighters.forEach((fighter, i) => { fighter.health = health[i]; });
    hold(match, MATCH_TICKS - 1);
    assert.strictEqual(match.result, null);
    tick(match);
    assert.deepStrictEqual(match.result, { winner, by: 'time' });
  }
});

test('a body still flying when time runs out falls and lies there', () => {
  const match = duel({ height: 10 });
  const [, b] = match.fighters;
  smash(match);
  match.timeLeft = 1;
  tick(match);
  assert.strictEqual(match.result.winner, 0);
  hold(match, 10 * SECOND);
  assert.deepStrictEqual([b.state, b.pos.y, b.vel], ['down', 0, { x: 0, y: 0, z: 0 }]);
});

test('events last one tick and say who they happened to, and where', () => {
  const match = duel();
  tick(match, PRESS);
  const events = hold(match, MOVES.jab.startup);
  assert.deepStrictEqual(events, [{ type: 'hit', fighter: 1, pos: { x: 0, y: BODY_HEIGHT / 2, z: TOUCH }, isCounter: false }]);
  assert.deepStrictEqual(tick(match), []);
});

// ---------- determinism ----------

function pickInput(random) {
  const axis = () => Math.floor(random() * 3) - 1;
  const chance = share => random() < share;
  return press({
    x: axis(), z: chance(0.7) ? 1 : axis(), y: chance(0.7) ? 0 : axis(), dash: chance(0.3), dashTap: chance(0.2),
    melee: chance(0.3), meleeHeld: chance(0.5), block: chance(0.15), blockTap: chance(0.1),
  });
}

function playAtRandom(seed, check = () => {}) {
  const random = createRandom(seed);
  const match = startMatch();
  let inputs;
  for (let i = 0; i < 120 * SECOND; i++) {
    if (i % 8 === 0) inputs = [pickInput(random), pickInput(random)];
    step(match, inputs);
    check(match);
  }
  return match;
}

test('the same seed and inputs give an identical fight, and bodies stay apart and inside', () => {
  const seen = new Set();
  const first = playAtRandom(5, match => {
    match.events.forEach(event => seen.add(event.type));
    assert.ok(measureGap(match) >= MIN_GAP - 0.01, `overlap on tick ${match.tick}: ${measureGap(match)}`);
    for (const { pos, health } of match.fighters) {
      assert.ok([pos.x, pos.y, pos.z].every(Number.isFinite) && health >= 0);
      assert.ok(Math.hypot(pos.x, pos.z) <= match.arena.radius + 1e-9 && pos.y >= 0 && pos.y <= match.arena.ceiling);
    }
  });
  assert.deepStrictEqual(playAtRandom(5), first);
  assert.ok(['hit', 'blocked', 'launched'].every(type => seen.has(type)), `only saw ${[...seen]}`);
});
