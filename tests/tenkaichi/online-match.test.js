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
  canStart, changePlayer, createLobby, lineUp, listUnready, removePlayer, seatPlayer, switchTeam,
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
  function deliver() {
    while (line.length && line[0].at <= turn) {
      const { from, message } = line.shift();
      machines.filter(({ seat }) => seat !== from).forEach(({ link }) => link.receive(JSON.parse(message)));
    }
    turn++;
  }
  return { machines, deliver };
}

function createMasher(seed) {
  const random = createRandom(seed);
  let held = IDLE_INPUT;
  return () => {
    if (random() < 0.1) held = press({ x: Math.round(random() - 0.5), z: 1, dash: random() < 0.3, block: random() < 0.2 });
    return { ...held, melee: random() < 0.08, kick: random() < 0.05 };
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
  assert.ok(sent.some(({ type }) => type === 'silent'));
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
