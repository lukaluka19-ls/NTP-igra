import test from 'node:test';
import assert from 'node:assert';
import { createLockstep } from '../../src/classic/engine/online/lockstep.js';

const DELAY = 4;
const nothing = () => ({ left: false, lp: false, typed: '' });

// two peers joined by a line that delivers each message `lag` turns after it was sent
function connect(lag = 0) {
  let turn = 0;
  const line = [], sent = [];
  const peers = [0, 1].map(seat => createLockstep({
    seat, delay: DELAY, send: frames => { sent.push({ seat, frames }); line.push({ to: 1 - seat, frames, at: turn + lag }); },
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
