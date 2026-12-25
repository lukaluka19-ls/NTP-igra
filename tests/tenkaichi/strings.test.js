// The strings: up to four blows, punch or kick at each step, the last one by what the string was.

import test from 'node:test';
import assert from 'node:assert';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { createMatch, step } from '../../src/tenkaichi/sim/match.js';
import { MOVES, pickBlow } from '../../src/tenkaichi/sim/moves.js';
import { STATES } from '../../src/tenkaichi/sim/states.js';
import { COMBO_DAMAGE, FOLLOW_WINDOW, MAX_HEALTH } from '../../src/tenkaichi/sim/tuning.js';

const TOUCH = 1.1, HIGH = 12;
const press = changes => ({ ...IDLE_INPUT, ...changes });
const HOLD = press({ meleeHeld: true });
const CHASE = press({ dash: true, dashTap: true });
const BUTTONS = Object.freeze({ P: press({ melee: true, meleeHeld: true }), K: press({ kick: true }) });

const addStep = strings => strings.flatMap(string => [`${string}P`, `${string}K`]);
const STRINGS = addStep(addStep(addStep(addStep(['']))));

function duel({ gap = TOUCH, rise = 0, height = 0 } = {}) {
  const match = createMatch({ keys: ['djox', 'rajs'], seed: 7 });
  const [a, b] = match.fighters;
  b.pos = { x: 0, y: height, z: gap };
  a.pos = { x: 0, y: height + rise, z: 0 };
  return match;
}

function tick(match, first = IDLE_INPUT, second = IDLE_INPUT) {
  step(match, [first, second]);
  return match.events;
}

function until(match, isDone, first = IDLE_INPUT, limit = 300) {
  for (let i = 0; !isDone(); i++) {
    assert.ok(i < limit, `still waiting after ${limit} ticks`);
    tick(match, first);
  }
}

// presses each button of the string, the first tick it can be or the last, until the last blow has landed
function play(match, string, isLate = false) {
  const [a, b] = match.fighters;
  const seen = [];
  tick(match, BUTTONS[string[0]]);
  for (let i = 0; i < string.length; i++) {
    const { startup, active } = MOVES[a.attack.name];
    until(match, () => {
      if (a.combo.hits > 0) seen.push(b.state);
      return a.attack.hasHit;
    });
    assert.strictEqual(a.combo.hits, i + 1, `${string}, blow ${i + 1}`);
    if (i === string.length - 1) break;
    if (isLate) until(match, () => a.attack.tick >= startup + active + FOLLOW_WINDOW - 1);
    tick(match, BUTTONS[string[i + 1]]);
    until(match, () => a.attack.string.length === i + 2);
  }
  assert.ok(seen.every(state => !STATES[state].free), `${string}: free in between`);
}

test('the last blow of four is picked by the whole string, and there is no fifth', () => {
  const special = { PPPP: 'straight', PPPK: 'risingKick', PKPK: 'spinKick', KKKK: 'axeKick' };
  for (const string of STRINGS) {
    const other = string.endsWith('P') ? 'haymaker' : 'roundhouse';
    assert.strictEqual(pickBlow(string.slice(0, 3), string[3]), special[string] ?? other, string);
    assert.strictEqual(pickBlow(string, 'P'), null);
  }
});

const PLACES = { 'on the ground': {}, 'from above': { rise: 1.5, height: HIGH }, 'from below': { rise: -1.5, height: HIGH } };
for (const [where, place] of Object.entries(PLACES)) {
  test(`every string lands from first to last, pressed early or late, ${where}`, () => {
    for (const string of STRINGS) {
      for (const isLate of [false, true]) {
        const match = duel(place);
        play(match, string, isLate);
        const [a, b] = match.fighters;
        assert.strictEqual(b.state, 'launched', string);
        assert.ok(a.combo.damage <= COMBO_DAMAGE, `${string}: ${a.combo.damage}`);
      }
    }
  });
}

test('the rising kick sends them up to be chased, the spinning one aside and the axe kick into the ground', () => {
  const rising = duel();
  play(rising, 'PPPK');
  const up = rising.fighters[1];
  assert.ok(up.vel.y > 2 * Math.hypot(up.vel.x, up.vel.z) && up.isChaseable);

  const spinning = duel();
  play(spinning, 'PKPK');
  // at yaw 0 the attacker's left is towards positive x
  const aside = spinning.fighters[1].vel;
  assert.ok(aside.x > 2 * Math.abs(aside.z), JSON.stringify(aside));

  const falling = duel();
  play(falling, 'KKKK');
  let highest = 0;
  until(falling, () => {
    highest = Math.max(highest, falling.fighters[1].pos.y);
    return falling.fighters[1].state === 'down';
  });
  assert.ok(highest > 0.5 && highest < 3, `bounced to ${highest} m`);
});

test('after kicks, a punch held on is still a smash, and the longest route stays within the limit', () => {
  const match = duel({ height: HIGH });
  const [a, b] = match.fighters;
  play(match, 'KK');
  tick(match, BUTTONS.P);
  until(match, () => a.state === 'smashCharge', HOLD);
  assert.strictEqual(a.combo.hits, 3);
  tick(match);
  until(match, () => b.state === 'launched');
  for (let i = 0; i < 2; i++) {
    tick(match, CHASE);
    tick(match, BUTTONS.K);
    const { hits } = a.combo;
    until(match, () => a.combo.hits > hits);
    assert.strictEqual(a.attack.name, 'chaseHit');
  }
  assert.ok(MAX_HEALTH - b.health <= COMBO_DAMAGE, `${MAX_HEALTH - b.health}`);
});

test('a kick cuts charging short, as a punch does', () => {
  const match = duel({ gap: 8 });
  const [a] = match.fighters;
  for (let i = 0; i < 5; i++) tick(match, press({ charge: true }));
  assert.strictEqual(a.state, 'charge');
  tick(match, press({ charge: true, kick: true }));
  assert.strictEqual(a.attack?.name, 'lowKick');
});

test('a kick hurts more than a punch and reaches one a punch does not', () => {
  const outcomes = ['P', 'K'].map(button => {
    const match = duel({ gap: 3.2 });
    const [a, b] = match.fighters;
    tick(match, BUTTONS[button]);
    until(match, () => a.attack === null || a.attack.hasHit);
    return MAX_HEALTH - b.health;
  });
  assert.deepStrictEqual(outcomes, [0, 3]);
});
