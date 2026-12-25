import test from 'node:test';
import assert from 'node:assert';
import { createLockstep } from '../src/shared/engine/online/lockstep.js';

const DELAY = 4;
const nothing = () => ({ left: false, lp: false, typed: '' });

const IDLE = Object.freeze({ typed: '' });
const merge = (waiting, next) => ({ ...next, typed: waiting.typed + next.typed, lp: Boolean(waiting.lp || next.lp) });

// two peers joined by a line that delivers each message `lag` turns after it was sent
function connect(lag = 0) {
  let turn = 0;
  const line = [], sent = [];
  const peers = [0, 1].map(seat => createLockstep({
    seat, delay: DELAY, idle: IDLE, merge, send: frames => { sent.push({ seat, frames }); line.push({ to: 1 - seat, frames, at: turn + lag }); },
  }));
  const deliver = () => {
    while (line.length && line[0].at <= turn) {
      const { to, frames } = line.shift();
      peers[to].receive(JSON.parse(JSON.stringify(frames)));
    }
    turn++;
  };
  return { peers, deliver, sent };
}

const played = peer => [peer.frame(0), peer.frame(1)];

test('a peer that hears nothing runs only the delay and then waits', () => {
  const { peers: [alone] } = connect();
  let ran = 0;
  for (let i = 0; i < 20; i++) if (alone.advance(nothing())) ran++;
  assert.strictEqual(ran, DELAY);
});

test('both peers play the same inputs on the same tick over an uneven line', () => {
  const { peers, deliver } = connect(3);
  const history = [[], []];
  for (let i = 0; i < 200; i++) {
    peers.forEach((peer, seat) => {
      // seat 1 runs at half speed for a while, like a slow machine
      if (seat === 1 && i < 100 && i % 2) return;
      const typed = i % (seat + 7) === 0 ? 'abc'[seat] : '';
      if (peer.advance({ ...nothing(), left: i % 9 < 4, lp: i % (seat + 5) === 0, typed })) history[seat].push(played(peer));
    });
    deliver();
  }
  const shared = Math.min(history[0].length, history[1].length);
  assert.ok(shared > 100, `only ${shared} ticks ran`);
  assert.deepStrictEqual(history[0].slice(0, shared), history[1].slice(0, shared));
});

test('presses and letters made while waiting are played once the other peer catches up', () => {
  const { peers: [first, second], deliver } = connect();
  for (let i = 0; i < 10; i++) first.advance(nothing());          // now waiting
  first.advance({ ...nothing(), lp: true, typed: 'z' });
  first.advance({ ...nothing(), typed: 'e' });
  const mine = [];
  for (let i = 0; i < 40; i++) {
    second.advance(nothing());
    deliver();
    if (first.advance(nothing())) mine.push(first.frame(0));
    deliver();
  }
  assert.strictEqual(mine.filter(frame => frame.lp).length, 1);
  assert.strictEqual(mine.map(frame => frame.typed).join(''), 'ze');
});

test('inputs go out two ticks at a time, and at once when stuck', () => {
  const { peers: [first], sent } = connect();
  first.advance(nothing());
  assert.strictEqual(sent.length, 0);
  first.advance(nothing());
  assert.deepStrictEqual(sent.map(message => message.frames.length), [2]);
  for (let i = 0; i < 3; i++) first.advance(nothing());           // the last of these cannot run
  assert.strictEqual(sent.flatMap(message => message.frames).length, DELAY + 1);
});

// three peers on a server that relays in order; `hold` keeps what one has sent from arriving
function connectThree() {
  const peers = [0, 2, 5].map(seat => createLockstep({
    seats: [0, 2, 5], seat, delay: DELAY, idle: IDLE, merge,
    send: frames => peers.filter(peer => peer !== peers[[0, 2, 5].indexOf(seat)]).forEach(peer => peer.receive(frames, seat)),
  }));
  return peers;
}
const playedByAll = peer => [0, 1, 2].map(peer.frame);

test('three peers, whatever their seats, play the same inputs on the same tick', () => {
  const peers = connectThree();
  const history = [[], [], []];
  for (let i = 0; i < 60; i++) {
    peers.forEach((peer, k) => { if (peer.advance({ ...nothing(), typed: `${k}${i}` })) history[k].push(playedByAll(peer)); });
  }
  const shared = Math.min(...history.map(list => list.length));
  assert.ok(shared > 50, `only ${shared}`);
  history.forEach(list => assert.deepStrictEqual(list.slice(0, shared), history[0].slice(0, shared)));
});

test('one who drops out is played to the last input they sent, by everyone alike, and is null from then on', () => {
  const peers = connectThree();
  const [first, second, leaver] = peers;
  for (let i = 0; i < 20; i++) peers.forEach(peer => peer.advance(nothing()));
  leaver.advance({ ...nothing(), typed: 'bye' });
  leaver.advance(nothing());    // so that it goes out
  const before = first.tick;
  for (let i = 0; i < 20; i++) [first, second].forEach(peer => peer.advance(nothing()));
  assert.deepStrictEqual(first.listMissing(), [5]);
  // one hears of it later than the other
  first.drop(5);
  const history = [[], []];
  for (let i = 0; i < 40; i++) {
    if (i === 7) second.drop(5);
    [first, second].forEach((peer, k) => { if (peer.advance(nothing())) history[k].push([peer.tick, peer.frame(2)]); });
  }
  const shared = Math.min(...history.map(list => list.length));
  assert.ok(first.tick > before + 20 && shared > 20);
  assert.deepStrictEqual(history[0].slice(0, shared), history[1].slice(0, shared));
  assert.strictEqual(history[0].at(-1)[1], null);
});
