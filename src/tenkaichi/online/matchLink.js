// What ties a 3D match on this machine to the same match on the others: everyone's inputs, tick by tick, and
// the comparing of the copies. The room and the lobby are party.js.

import { createLockstep } from '../../shared/engine/online/lockstep.js';
import { takeFingerprint } from '../sim/fingerprint.js';
import { IDLE_FRAME, decodeInput, encodeInput, mergeFrames, readFrames } from './wire.js';

const CHECK_EVERY = 60;                   // ticks between comparing the copies
const ASK_AFTER = 600, ASK_EVERY = 60;    // steps spent waiting before the server is asked about whoever is missing
const LOADING_EVERY = 120;                // ticks between saying that you are still loading
const TELL_AFTER = 30;                    // and before the player is told

// start: { round, drivers, delay, ... } as the host sent it to everyone; seat: your own
// send(message): to everyone else; drifted(): two copies differ
export function createMatchLink(start, seat, { send, drifted }) {
  const { round, drivers, delay } = start;
  const seats = drivers.filter(driver => driver !== null);
  const loaded = new Set(), digests = new Map(), wantAgain = new Set(), gone = new Set();
  const say = message => send({ ...message, round, seat });
  const lockstep = createLockstep({
    seats, seat, delay, idle: IDLE_FRAME, merge: mergeFrames, send: frames => say({ type: 'input', frames }),
  });
  let stalled = 0, awaited = 0;

  const listPresent = () => seats.filter(each => !gone.has(each));
  const listLoading = () => listPresent().filter(each => !loaded.has(each));
  const frameOf = driver => (driver === null ? null : lockstep.frame(seats.indexOf(driver)));

  // seats: whom the match waits for; the server drops those of them it has not heard from either
  function askAbout(seats, waited) {
    if (waited >= ASK_AFTER && waited % ASK_EVERY === 0) send({ type: 'silent', seats });
  }

  // on every tick while somebody is still loading, unless your own loading has failed: then you go quiet
  function awaitLoads() {
    if (!loaded.has(seat) && awaited % LOADING_EVERY === 0) say({ type: 'loading' });
    awaited++;
    askAbout(listLoading().filter(each => each !== seat), awaited);
  }

  // the inputs of every fighter for the next tick, null for one the computer drives, or null while someone's
  // has not arrived
  function exchange(input) {
    if (!lockstep.advance(encodeInput(input))) {
      stalled++;
      askAbout(lockstep.listMissing(), stalled);
      return null;
    }
    stalled = 0;
    return drivers.map(driver => {
      const frame = frameOf(driver);
      return frame && decodeInput(frame);
    });
  }

  function compare(tick, digest) {
    const known = digests.get(tick);
    if (known === undefined) digests.set(tick, digest);
    else if (known !== digest) drifted();
  }

  // after every step of the match
  function check(match) {
    if (match.tick % CHECK_EVERY !== 0) return;
    const digest = takeFingerprint(match);
    say({ type: 'check', tick: match.tick, digest });
    compare(match.tick, digest);
  }

  const RECEIVERS = {
    loaded: from => { loaded.add(from); },
    input: (from, { frames }) => lockstep.receive(readFrames(frames), from),
    check: (from, { tick, digest }) => compare(tick, digest),
    again: from => { wantAgain.add(from); },
  };

  // of another match, or from one who only looks on, it is not for this one
  function receive(message) {
    if (message.round !== round || !seats.includes(message.seat) || message.seat === seat) return;
    if (Object.hasOwn(RECEIVERS, message.type)) RECEIVERS[message.type](message.seat, message);
  }

  function sayLoaded() {
    if (loaded.has(seat)) return;
    loaded.add(seat);
    say({ type: 'loaded' });
  }

  function askAgain() {
    if (wantAgain.has(seat)) return;
    wantAgain.add(seat);
    say({ type: 'again' });
  }

  function drop(from) {
    if (!seats.includes(from)) return false;
    gone.add(from);
    lockstep.drop(from);
    return true;
  }

  return {
    start, own: drivers.indexOf(seat), exchange, check, receive, awaitLoads, sayLoaded, askAgain, drop,
    hasAsked: () => wantAgain.has(seat),
    listPresent, listLoading,
    // the seats that have not asked for another match
    listUndecided: () => listPresent().filter(each => !wantAgain.has(each)),
    // the seats the match has been waiting for long enough to say so
    listLate: () => (stalled > TELL_AFTER ? lockstep.listMissing() : []),
  };
}
