// An online 3D match without a page: its inputs on the wire, the party's rules, and copies of one match
// that run apart and must come out the same.
import test from 'node:test';
import assert from 'node:assert';
import { IDLE_INPUT } from '../../src/tenkaichi/sim/input.js';
import { takeFingerprint } from '../../src/tenkaichi/sim/fingerprint.js';
import { createRandom } from '../../src/tenkaichi/sim/random.js';
import { decodeInput, encodeInput, mergeFrames, readFrames } from '../../src/tenkaichi/online/wire.js';
import { createMatchLink } from '../../src/tenkaichi/online/matchLink.js';
import {
  beginPlaying, canStart, changePlayer, createLobby, isLobby, isPlaying, lineUp, listTeam, listUnready, removePlayer, resize, seatPlayer, switchTeam,
} from '../../src/tenkaichi/online/lobby.js';
import { createFlight, pilotFlight, watchEnding } from '../../src/tenkaichi/scenes/flight.js';

const press = fields => ({ ...IDLE_INPUT, ...fields });

test('an input survives the wire, its stick to a hundredth', () => {
  const input = press({ x: 0.123456, z: -1, y: 1, melee: true, meleeHeld: true, block: true, super: true });
  assert.deepStrictEqual(decodeInput(encodeInput(input)), { ...input, x: 0.12 });
  assert.deepStrictEqual(decodeInput(encodeInput(IDLE_INPUT)), IDLE_INPUT);
});

test('two inputs sent as one keep every press, and of what is held only the last', () => {
  const merged = decodeInput(mergeFrames(encodeInput(press({ x: 1, kick: true, block: true })), encodeInput(press({ melee: true }))));
  assert.deepStrictEqual(merged, press({ kick: true, melee: true }));
});

test('what is no input is not taken from another machine', () => {
  const good = [5, encodeInput(press({ x: 1 }))];
  assert.deepStrictEqual(readFrames([good, [6, [900, 0, 0, 0]], [7, null], 'x', [8, [0, 0, 0]], [1.5, good[1]]]), [good]);
  assert.deepStrictEqual(readFrames(null), []);
});

const fill = (...fighters) => fighters.reduce((lobby, fighter, seat) => seatPlayer(lobby, { seat, fighter }), createLobby());

test('the first two of a party are on different sides, and it starts once all but the host are ready', () => {
  assert.strictEqual(canStart(fill('djox'), 0), false);
  const lobby = fill('djox', 'rajs');
  assert.deepStrictEqual(lobby.players.map(({ team }) => team), [0, 1]);
  assert.deepStrictEqual(listUnready(lobby, 0), [1]);
  assert.strictEqual(canStart(lobby, 0), false);
  assert.strictEqual(canStart(changePlayer(lobby, 1, { isReady: true }), 0), true);
});

test('one who leaves makes room for whoever waits', () => {
  const lobby = removePlayer({ ...fill('djox', 'rajs'), size: 1 }, 0);
  assert.deepStrictEqual(lobby.players.map(({ seat, team }) => [seat, team]), [[1, 1]]);
  assert.deepStrictEqual(seatPlayer(lobby, { seat: 0, fighter: 'mare' }).players.map(({ team }) => team), [1, 0]);
});

test('changing sides with nobody to spare swaps the two', () => {
  assert.deepStrictEqual(switchTeam(fill('djox', 'rajs'), 0).players.map(({ team }) => team), [1, 0]);
});

test('the first side fights before the second, whatever the seats', () => {
  const lobby = switchTeam(fill('djox', 'rajs'), 0);
  assert.deepStrictEqual(lineUp(lobby, ['djox', 'rajs'], () => 0), { keys: ['rajs', 'djox'], drivers: [1, 0] });
});

test('the match grows with the party, two and then three a side', () => {
  const six = ['djox', 'rajs', 'mare', 'gari', 'kofi', 'neven'];
  const sizes = six.map((_, i) => fill(...six.slice(0, i + 1)).size);
  assert.deepStrictEqual(sizes, [1, 1, 2, 2, 3, 3]);
  const full = fill(...six);
  assert.deepStrictEqual([0, 1].map(team => listTeam(full, team).length), [3, 3]);
});

test('in a smaller match the last to come wait, and a larger one takes them in again', () => {
  const four = fill('djox', 'rajs', 'mare', 'gari');
  const small = resize(four, 1);
  assert.deepStrictEqual(small.players.map(({ team }) => team), [0, 1, null, null]);
  assert.ok(resize(small, 2).players.every(({ team }) => team !== null));
  assert.deepStrictEqual(listUnready(small, 0), [1], 'nobody waits for those who wait');
});

test('a match is on for as long as one who plays in it is there', () => {
  const playing = beginPlaying(fill('djox', 'rajs', 'mare'), [0, null, 1, null]);
  assert.ok(isPlaying(playing));
  const oneLeft = seatPlayer(removePlayer(playing, 1), { seat: 1, fighter: 'gari' });
  assert.ok(isPlaying(oneLeft));
  assert.ok(!isPlaying(removePlayer(oneLeft, 0)), 'a newcomer in the seat of one who left does not play');
});

test('a lobby from another machine is taken only when it is one', () => {
  const isFighter = key => ['djox', 'rajs'].includes(key);
  const lobby = fill('djox', 'rajs');
  assert.ok(isLobby(lobby, isFighter));
  const broken = [undefined, null, {}, { ...lobby, size: 9 }, { ...lobby, players: null }, { ...lobby, players: [null] },
    { ...lobby, playing: 1 }, { ...lobby, arena: {} }, changePlayer(lobby, 0, { fighter: 'nobody' }), changePlayer(lobby, 0, { team: 7 })];
  broken.forEach((each, i) => assert.ok(!isLobby(each, isFighter), `${i}`));
});

test('friends may stand on one side, and the computer takes every place nobody plays', () => {
  const lobby = switchTeam(resize(fill('djox', 'rajs'), 3), 1);
  assert.deepStrictEqual(lobby.players.map(({ team }) => team), [0, 0]);
  const { keys, drivers } = lineUp(lobby, ['djox', 'rajs', 'mare', 'gari', 'kofi', 'neven'], () => 0);
  assert.deepStrictEqual(drivers, [0, 1, null, null, null, null]);
  assert.strictEqual(new Set(keys).size, 6);
});

const START = Object.freeze({ round: 1, seed: 77, size: 1, delay: 4, keys: ['djox', 'rajs'], drivers: [4, 2] });

// machines on a server that passes everything on in one order, each message `lag` turns late
function connect(start, seats, { lag = 3 } = {}) {
  const line = [], machines = [];
  let turn = 0;
  seats.forEach(seat => {
    const drifts = [];
    const link = createMatchLink(start, seat, {
      send: message => line.push({ from: seat, message: JSON.stringify(message), at: turn + lag }), drifted: () => drifts.push(turn),
    });
    const flight = createFlight(start.keys, () => start.seed, { link });
    machines.push({ seat, link, flight, drifts });
  });
  function pass({ from, message }) {
    const { type, ...rest } = JSON.parse(message);
    machines.filter(({ seat }) => seat !== from)
      .forEach(({ link }) => (type === 'left' ? link.drop(from) : link.receive({ type, ...rest })));
  }
  function deliver() {
    while (line.length && line[0].at <= turn) pass(line.shift());
    turn++;
  }
  // gone, which the server tells the others after all they have sent
  function leave(seat) {
    machines.splice(machines.findIndex(machine => machine.seat === seat), 1);
    line.push({ from: seat, message: JSON.stringify({ type: 'left' }), at: turn + lag });
  }
  return { machines, deliver, leave };
}

function createMasher(seed) {
  const random = createRandom(seed);
  let held = IDLE_INPUT;
  return () => {
    if (random() < 0.1) held = press({ x: Math.round(random() - 0.5), z: 1, dash: random() < 0.3, block: random() < 0.2 });
    return { ...held, melee: random() < 0.08, kick: random() < 0.05, nextTarget: random() < 0.01 };
  };
}

function play({ machines, deliver }, turns, isSlow = () => false) {
  const seen = machines.map(() => new Map());
  const mashers = machines.map(({ seat }) => createMasher(seat + 5));
  for (let turn = 0; turn < turns; turn++) {
    machines.forEach(({ flight }, i) => {
      if (isSlow(i, turn)) return;
      pilotFlight(flight, mashers[i], false);
      seen[i].set(flight.match.tick, takeFingerprint(flight.match));
    });
    deliver();
  }
  return seen;
}

test('two machines fight the same fight over an uneven line, each with a fighter of its own', () => {
  const party = connect(START, [2, 4]);
  assert.deepStrictEqual(party.machines.map(({ flight }) => flight.own), [1, 0]);
  const [first, second] = play(party, 1500, (i, turn) => i === 1 && turn < 300 && turn % 3 === 0);
  const shared = [...first.keys()].filter(tick => second.has(tick));
  assert.ok(shared.length > 1100, `only ${shared.length} ticks in common`);
  shared.forEach(tick => assert.strictEqual(first.get(tick), second.get(tick), `tick ${tick}`));
  const { fighters } = party.machines[0].flight.match;
  assert.ok(fighters.some(({ health }) => health < 150), 'somebody was hit');
  assert.deepStrictEqual(party.machines.flatMap(({ drifts }) => drifts), []);
});

// ticks both have seen, after checking that they saw the same on each
function compareSeen([first, ...others]) {
  return others.map(other => {
    const shared = [...first.keys()].filter(tick => other.has(tick));
    shared.forEach(tick => assert.strictEqual(first.get(tick), other.get(tick), `tick ${tick}`));
    return shared.length;
  });
}

test('four play three a side with two computers, and when one leaves the computer goes on for them alike everywhere', () => {
  const start = {
    round: 1, seed: 31, size: 3, delay: 4, keys: ['djox', 'gari', 'mare', 'rajs', 'kofi', 'neven'], drivers: [0, 3, null, 1, 5, null],
  };
  const party = connect(start, [0, 1, 3, 5]);
  assert.deepStrictEqual(party.machines.map(({ flight }) => flight.own), [0, 3, 1, 4]);
  const before = play(party, 500, (i, turn) => i === 2 && turn < 100 && turn % 2 === 0);
  assert.ok(compareSeen(before).every(ticks => ticks > 350));
  party.leave(3);
  const [{ flight }] = party.machines, action = flight.match.fighters[1].action;
  const after = play(party, 700);
  assert.ok(compareSeen(after).every(ticks => ticks > 500));
  assert.ok(flight.match.fighters[1].action > action + 5, 'their fighter goes on fighting');
  assert.deepStrictEqual(party.machines.flatMap(({ drifts }) => drifts), []);
});

test('copies that differ are found out on both machines', () => {
  const party = connect(START, [2, 4]);
  play(party, 100);
  party.machines[0].flight.match.fighters[0].health -= 1;
  play(party, 100);
  party.machines.forEach(({ drifts }) => assert.ok(drifts.length > 0));
});

test('an online match runs on under the pause dialog, with nothing asked for by whoever has it open', () => {
  const party = connect(START, [2, 4]);
  party.machines[0].flight.paused = true;
  play(party, 200);
  const { match } = party.machines[1].flight;
  assert.ok(match.tick > 150);
  assert.strictEqual(match.fighters[1].action, party.machines[0].flight.match.fighters[1].action);
  assert.strictEqual(party.machines[0].flight.match.fighters[1].pos.x, 0, 'has not moved aside');
});

test('a machine that waits says whom it waits for, and asks the server about them', () => {
  const sent = [];
  const link = createMatchLink(START, 4, { send: message => sent.push(message), drifted: () => {} });
  const wait = ticks => { for (let i = 0; i < ticks; i++) link.exchange(IDLE_INPUT); };
  wait(10);
  assert.deepStrictEqual(link.listLate(), []);
  wait(100);
  assert.deepStrictEqual(link.listLate(), [2]);
  assert.ok(!sent.some(({ type }) => type === 'silent'));
  wait(600);
  assert.deepStrictEqual(sent.find(({ type }) => type === 'silent'), { type: 'silent', seats: [2] });
});

test('a machine whose match cannot begin asks about whoever is still loading, and one that loads says so', () => {
  const sent = [];
  const link = createMatchLink(START, 4, { send: message => sent.push(message), drifted: () => {} });
  const wait = ticks => { for (let i = 0; i < ticks; i++) link.awaitLoads(); };
  wait(300);
  assert.deepStrictEqual([...new Set(sent.map(({ type }) => type))], ['loading']);
  link.sayLoaded();
  sent.length = 0;
  wait(700);
  assert.deepStrictEqual(sent[0], { type: 'silent', seats: [2] });
});

test('messages of another match, or of somebody who is not in this one, change nothing', () => {
  const link = createMatchLink(START, 4, { send: () => {}, drifted: () => assert.fail('compared') });
  link.receive({ type: 'loaded', round: 9, seat: 2 });
  link.receive({ type: 'loaded', round: 1, seat: 3 });
  assert.deepStrictEqual(link.listLoading(), [4, 2]);
  link.receive({ type: 'loaded', round: 1, seat: 2 });
  assert.deepStrictEqual(link.listLoading(), [4]);
});

test('once it is over a machine sees the end out by itself, and its replay ends the same', () => {
  const party = connect(START, [2, 4]);
  play(party, 60);
  party.machines.forEach(({ flight }) => { flight.match.timeLeft = 30; });
  play(party, 200);
  const [{ flight }] = party.machines;
  assert.ok(flight.match.result, 'time ran out');
  const { tick } = flight.match;
  // the other one is gone without a word
  for (let i = 0; i < 50; i++) pilotFlight(flight, () => IDLE_INPUT, false);
  assert.strictEqual(flight.match.tick, tick + 50);
  watchEnding(flight);
  assert.strictEqual(flight.replay.match.tick, Math.max(0, flight.tape.inputs.length - 180));
});
