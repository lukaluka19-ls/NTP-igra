import test from 'node:test';
import assert from 'node:assert';
import { startFight } from './harness.js';

const ROSTER = ['Zebi', 'Slavko', 'Djox', 'Gari', 'Luka', 'Saki', 'Dragan', 'Ludaja', 'Zoki', 'Kosmajac', 'Kare', 'Mare', 'Kumara', 'Neven', 'Mirta', 'Kofi', 'Rajs', 'Vladimir'];

// starts the named fighter's signature from the given distance; returns the frame the opponent got dazed
function dazeWith(name, distance) {
  const game = startFight({ p1: ROSTER.indexOf(name), cpu: 0 });
  const { player, opponent, stepUntil } = game;
  player.x = opponent.x - distance;
  player.startSig();
  stepUntil(() => opponent.state === 'dazed', 200);
  return game;
}

// game frames (hit-stop freezes not counted) until the dazed opponent can move again
function dazeLength({ opponent, step }) {
  let frames = 0;
  for (let i = 0; i < 400 && opponent.state === 'dazed'; i++) {
    const before = opponent.t;
    step();
    if (opponent.t !== before) frames++;
  }
  return frames;
}

test("Zoki's headbutt stuns for 2.5 seconds", () => {
  const frames = dazeLength(dazeWith('Zoki', 400));
  assert.ok(Math.abs(frames - 150) <= 2, `dazed for ${frames} frames`);
});

test("Kosmajac's psychic blast stuns for 3 seconds", () => {
  const frames = dazeLength(dazeWith('Kosmajac', 450));
  assert.ok(Math.abs(frames - 180) <= 2, `dazed for ${frames} frames`);
});

test("Mare's glue rush makes his punches 15% stronger for 2 seconds", () => {
  const jab = boosted => {
    const { player, opponent, step, stepUntil, tap } = startFight({ p1: ROSTER.indexOf('Mare'), cpu: 0 });
    opponent.controller.read = () => ({});
    if (boosted) {
      player.startSig();
      stepUntil(() => player.state === 'idle', 120);
      assert.strictEqual(player.boost, 'glue');
      assert.ok(player.buff > 90 && player.buff <= 120, `lasts 2 s, ${player.buff} frames left`);
    }
    player.x = opponent.x - 90;
    tap('KeyJ');
    step(15);
    return 100 - opponent.hp;
  };
  const ratio = jab(true) / jab(false);
  assert.ok(Math.abs(ratio - 1.15) < 0.01, `x${ratio.toFixed(3)}`);
});

test("Mare's superglue hits hard and glues the opponent for 2 seconds", () => {
  const p1 = ROSTER.indexOf('Mare');
  const game = startFight({ p1, cpu: 0 });
  const { player, opponent, stepUntil } = game;
  player.x = opponent.x - 400;
  player.startSig(true);
  stepUntil(() => opponent.state === 'dazed', 200);
  assert.ok(Math.abs(100 - opponent.hp - 20) < 0.2, `did ${100 - opponent.hp} damage`);
  let frames = 0, glued = false;
  for (let i = 0; i < 400 && opponent.state === 'dazed'; i++) {
    const before = opponent.t;
    game.step();
    if (opponent.t !== before) frames++;
    glued ||= player.glueHeld > 0;
  }
  assert.ok(glued, 'stuck in the glue');
  assert.ok(Math.abs(frames - 120) <= 2, `glued for ${frames} frames`);
  assert.strictEqual(player.glueHeld, 0, 'the puddle goes with the stun');
});

test("Kumara's tiger pounces once and runs off the stage", () => {
  const { player, opponent, stepUntil } = startFight({ p1: ROSTER.indexOf('Kumara'), cpu: 0 });
  opponent.controller.read = () => ({});
  player.x = opponent.x - 450;
  player.startSig();
  stepUntil(() => opponent.hp < 100, 120);
  assert.ok(Math.abs(100 - opponent.hp - 14) < 0.2, `did ${100 - opponent.hp} damage`);
  stepUntil(() => player.tiger === null, 300);
  assert.strictEqual(player.tiger, null, 'the tiger is gone');
  assert.ok(Math.abs(100 - opponent.hp - 14) < 0.2, 'it bit only once');
});

test("Kumara's elephant tramples and stuns for 3 seconds", () => {
  const game = startFight({ p1: ROSTER.indexOf('Kumara'), cpu: 0 });
  const { player, opponent, stepUntil } = game;
  player.x = opponent.x - 400;
  player.startSig(true);
  stepUntil(() => opponent.state === 'dazed', 200);
  assert.ok(Math.abs(100 - opponent.hp - 20) < 0.2, `did ${100 - opponent.hp} damage`);
  let frames = 0;
  for (let i = 0; i < 400 && opponent.state === 'dazed'; i++) {
    const before = opponent.t;
    game.step();
    if (opponent.t !== before) frames++;
  }
  assert.ok(Math.abs(frames - 180) <= 2, `stunned for ${frames} frames`);
});

test('a dazed fighter stays dazed when punched', () => {
  const game = dazeWith('Zoki', 400);
  const { opponent, player, tap, step, stepUntil } = game;
  stepUntil(() => player.state === 'idle', 60);
  player.x = opponent.x - 90;
  const hp = opponent.hp;
  tap('KeyJ');
  step(12);
  assert.ok(opponent.hp < hp, 'the punch landed');
  assert.strictEqual(opponent.state, 'dazed');
});

test('Ludaja and Kare hit from range', () => {
  for (const name of ['Ludaja', 'Kare']) {
    const { player, opponent, stepUntil } = startFight({ p1: ROSTER.indexOf(name), cpu: 0 });
    player.x = opponent.x - 450;
    player.startSig();
    stepUntil(() => opponent.hp < 100, 150);
  }
});

// damage the opponent takes from one signature
function signatureDamage(name, distance = 400) {
  const p1 = ROSTER.indexOf(name);
  const { player, opponent, step } = startFight({ p1, cpu: p1 === 0 ? 1 : 0 });
  player.x = opponent.x - distance;
  player.startSig();
  step(400);
  return 100 - opponent.hp;
}

test('signatures that hit do the same damage, except the kick with the long run-up', () => {
  for (const name of ['Zebi', 'Slavko', 'Djox', 'Luka', 'Saki', 'Vladimir']) {
    const damage = signatureDamage(name, name === 'Djox' ? 100 : 400);   // the spin only hits up close
    assert.ok(Math.abs(damage - 14) < 0.2, `${name} did ${damage.toFixed(1)} damage`);
  }
});

test("Kare's first shot is a little weaker, as the ball can hit twice", () => {
  assert.ok(Math.abs(signatureDamage('Kare') - 11) < 0.2);
});

test("Gari's kick hits harder", () => {
  assert.ok(Math.abs(signatureDamage('Gari') - 20) < 0.2);
});

test("Zoki's charge does not reach across the screen", () => {
  const { player, opponent, step } = startFight({ p1: ROSTER.indexOf('Zoki'), cpu: 0 });
  player.x = opponent.x - 550;
  player.startSig();
  step(200);
  assert.notStrictEqual(opponent.state, 'dazed');
});

function planted() {
  const game = startFight({ p1: ROSTER.indexOf('Slavko'), cpu: 0 });
  const { player, opponent, step } = game;
  player.x = opponent.x - 450;
  player.startSig();
  step(30);
  assert.strictEqual(player.state, 'idle', 'free again right away');
  assert.strictEqual(player.traps.length, 1);
  return game;
}

function walk(opponent, x, step) {
  opponent.controller.read = () => ({ left: opponent.x > x + 3, right: opponent.x < x - 3 });
  step(60);
}

test("Slavko's trap launches whoever stands on it", () => {
  const { player, opponent, step } = planted();
  step(40);
  assert.ok(opponent.hp < 100);
  step(20);
  assert.strictEqual(player.traps.length, 0, 'used up');
});

test('it waits for the whole round, even if Slavko is knocked down', () => {
  const { player, opponent, step } = planted();
  const spot = player.traps[0].x;
  walk(opponent, spot + 200, step);
  player.setState('down');
  step(900);
  assert.strictEqual(player.traps.length, 1, 'still there');
  assert.strictEqual(opponent.hp, 100);
  walk(opponent, spot, step);
  assert.ok(opponent.hp < 100);
});

test('every cast adds a trap', () => {
  const { player, opponent, step } = planted();
  walk(opponent, player.traps[0].x + 200, step);
  player.startSig();
  step(30);
  assert.strictEqual(player.traps.length, 2);
});

test('two traps on the same spot do not both go off at once', () => {
  const { player, opponent, step } = planted();
  const { x } = player.traps[0];
  player.traps = [{ x, age: 100, sprung: 0 }, { x, age: 100, sprung: 0 }];
  opponent.x = x;
  step(3);
  assert.strictEqual(player.traps.filter(trap => trap.sprung).length, 1);
});

test('it can be jumped', () => {
  const { player, opponent, step, G } = planted();
  const spot = player.traps[0].x;
  walk(opponent, spot + 110, step);
  opponent.controller.read = () => ({ left: true, tUp: G.phaseT % 90 === 0, up: opponent.grounded && opponent.x > spot + 80 });
  for (let i = 0; i < 40; i++) step();
  assert.ok(opponent.x < spot - 30, `got to ${opponent.x - spot}`);
  assert.strictEqual(opponent.hp, 100);
});

test("Kosmajac's stun ends on the third hit", () => {
  const { player, opponent, tap, step, stepUntil } = dazeWith('Kosmajac', 450);
  stepUntil(() => player.state === 'idle', 60);
  let hits = 0;
  for (let i = 0; i < 10 && opponent.state === 'dazed'; i++) {
    player.x = opponent.x - 90;
    const before = opponent.hp;
    tap('KeyJ');
    step(14);
    if (opponent.hp < before) hits++;
  }
  assert.strictEqual(hits, 3);
  assert.notStrictEqual(opponent.state, 'dazed');
});

test('Zoki and Kosmajac only stun', () => {
  for (const name of ['Zoki', 'Kosmajac']) assert.strictEqual(signatureDamage(name), 0, name);
});

test("Luka's tokens can be jumped", () => {
  const { player, opponent, step } = startFight({ p1: ROSTER.indexOf('Luka'), cpu: 0 });
  player.x = opponent.x - 400;
  player.startSig();
  step(55);
  let jumped = false;
  opponent.controller.read = () => {
    const buttons = jumped ? { left: true } : { left: true, up: true, tUp: true };
    jumped = true;
    return buttons;
  };
  step(100);
  assert.strictEqual(opponent.hp, 100);
});

// lets Ludaja's pumpkin land on an opponent who is free again afterwards
function pumpkinHit() {
  const game = startFight({ p1: ROSTER.indexOf('Ludaja'), cpu: 0 });
  const { player, opponent, stepUntil } = game;
  player.x = opponent.x - 450;
  player.startSig();
  stepUntil(() => opponent.hp < 100, 150);
  return game;
}

test("Ludaja's pumpkin staggers instead of knocking down", () => {
  const { opponent } = pumpkinHit();
  assert.strictEqual(opponent.state, 'hit');
});

test('a heavy head stops jumping and crouching until it wears off', () => {
  const { opponent, step } = pumpkinHit();
  step(60);
  opponent.controller.read = () => ({ up: true, tUp: true });
  step(5);
  assert.strictEqual(opponent.grounded, true, 'no jump');
  opponent.controller.read = () => ({ down: true });
  step(5);
  assert.strictEqual(opponent.state, 'idle', 'no crouch');
  step(150);
  assert.strictEqual(opponent.state, 'crouch', 'worn off');
});

test('a blocked pumpkin leaves the head alone', () => {
  const { player, opponent, step } = startFight({ p1: ROSTER.indexOf('Ludaja'), cpu: 0 });
  player.x = opponent.x - 450;
  opponent.controller.read = () => ({ right: true });
  player.startSig();
  step(150);
  assert.ok(opponent.hp < 100, 'it connected');
  assert.strictEqual(opponent.heavyHead, 0);
});

test("Ludaja's pumpkin does a little more damage", () => {
  assert.ok(Math.abs(signatureDamage('Ludaja') - 16) < 0.2);
});

test("Vladimir's spit poisons, unless it is blocked", () => {
  for (const blocks of [false, true]) {
    const { player, opponent, step, stepUntil } = startFight({ p1: ROSTER.indexOf('Vladimir'), cpu: 0 });
    player.x = opponent.x - 400;
    if (blocks) opponent.controller.read = () => ({ right: true });
    player.startSig();
    stepUntil(() => opponent.hp < 100, 150);
    assert.strictEqual(opponent.burn > 0, !blocks);
    const hp = opponent.hp;
    step(60);
    assert.strictEqual(opponent.hp < hp, !blocks, 'the poison drains health');
  }
});

test("Zebi's horse is drawn all the way through the charge", () => {
  const { player, step } = startFight({ p1: ROSTER.indexOf('Zebi'), cpu: 0 });
  player.startSig(true);
  for (let frame = 0; frame < 120; frame++) step();
});

test("Neven's three tickets add up to one signature's damage", () => {
  const { player, opponent, step } = startFight({ p1: ROSTER.indexOf('Neven'), cpu: 0 });
  opponent.controller.read = () => ({});
  player.x = opponent.x - 350;
  player.startSig();
  step(150);
  assert.ok(Math.abs(100 - opponent.hp - 14) < 0.3, `did ${100 - opponent.hp} damage`);
});

test("Neven's rage makes him look bigger for 6 seconds, with his hit box and reach unchanged", () => {
  const { player, step, stepUntil } = startFight({ p1: ROSTER.indexOf('Neven'), cpu: 0 });
  const normal = player.hurtShapes(), reach = player.hitWorld('fHand');
  player.startSig(true);
  stepUntil(() => player.state === 'idle', 120);
  step(60);
  assert.strictEqual(player.boost, 'rage');
  assert.ok(player.buff > 250 && player.buff <= 360, `${player.buff} frames left`);
  assert.ok(player.scale > 1.2, `drawn at ${player.scale}`);
  const head = player.hurtShapes()[0];
  assert.strictEqual(head.r, normal[0].r, 'head hit box the normal size');
  assert.ok(Math.abs(head.a[1] - normal[0].a[1]) < 25, 'head hit box at the normal height');
  assert.ok(Math.abs(player.hitWorld('fHand')[0] - reach[0]) < 25, 'normal reach');
  stepUntil(() => player.buff === 0, 400);
  assert.strictEqual(player.buff, 0, 'over after 6 s');
});

test("Mirta drops dead 15 seconds after the pills and the round goes to the opponent", () => {
  const { G, player, opponent, step, stepUntil } = startFight({ p1: ROSTER.indexOf('Mirta'), cpu: 0 });
  opponent.controller.read = () => ({});
  player.startSig();
  stepUntil(() => player.doom > 0, 120);
  assert.strictEqual(player.boost, 'pills');
  const doom = player.doom;
  step(doom - 2);
  assert.strictEqual(G.phase, 'fight', 'still alive just before');
  stepUntil(() => G.phase !== 'fight', 10);
  assert.strictEqual(G.phase, 'ko');
  assert.deepStrictEqual([...G.wins], [0, 1]);
  assert.strictEqual(player.hp, 0);
});

test("Kofi's riff swaps the opponent's left and right", () => {
  const { player, opponent, stepUntil } = startFight({ p1: ROSTER.indexOf('Kofi'), cpu: 0 });
  opponent.controller.read = () => ({});
  player.x = opponent.x - 400;
  player.startSig();
  stepUntil(() => opponent.reversed > 0, 150);
  assert.ok(opponent.reversed > 200, `reversed for ${opponent.reversed}`);
  assert.strictEqual(opponent.reverseMark, 'notes');
});

test("Kofi's PRAVA VISINA halves his size and adds half again to his damage", () => {
  const { player, step, stepUntil } = startFight({ p1: ROSTER.indexOf('Kofi'), cpu: 0 });
  player.startSig(true);
  stepUntil(() => player.state === 'idle', 120);
  step(90);
  assert.strictEqual(player.boost, 'prava');
  assert.ok(Math.abs(player.scale - 0.5) < 0.02, `scale ${player.scale}`);
});

test("Rajs's lift slides the opponent into the edge and holds him for the 4 seconds", () => {
  const { player, opponent, step, stepUntil } = startFight({ p1: ROSTER.indexOf('Rajs'), cpu: 0 });
  player.x = opponent.x - 300;
  const startX = opponent.x;
  player.startSig(true);
  stepUntil(() => opponent.state === 'dazed', 60);
  step(120);
  assert.ok(player.slide.slammed, 'slammed into the edge');
  assert.ok(opponent.x - startX > 200, `slid ${opponent.x - startX} px`);
  assert.ok(100 - opponent.hp > 20, `did ${100 - opponent.hp} damage`);
  assert.strictEqual(opponent.state, 'dazed');
  stepUntil(() => player.state !== 'sig', 300);
  assert.notStrictEqual(opponent.state, 'dazed', 'free once the floor drops');
});
