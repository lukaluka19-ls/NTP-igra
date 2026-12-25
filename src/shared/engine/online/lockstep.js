// Keeps all copies of a game on the same tick. A tick runs only when the input of every player for it is
// here, and your own input takes effect `delay` ticks after you make it, which gives it time to reach the others.

const BATCH = 2;                 // ticks per message: fewer messages, at the cost of one tick of delay

// seats: of all who play, in the order `inputs` has them; seat: your own
// idle: what is asked for in the first ticks, before anything can have arrived
// merge(waiting, next): one input out of two that are to go out as one, so that no press is lost
export function createLockstep({ seats = [0, 1], seat, delay, send, idle, merge }) {
  const queues = new Map(seats.map(each => [each, new Map()]));
  const gone = new Set();        // seats that send no more
  for (let tick = 0; tick < delay; tick++) for (const queue of queues.values()) queue.set(tick, idle);
  let tick = 0, scheduled = delay, waiting = null, outbox = [], current = seats.map(() => idle);

  function flush() {
    if (!outbox.length) return;
    send(outbox);
    outbox = [];
  }

  function schedule(frame) {
    queues.get(seat).set(scheduled, frame);
    outbox.push([scheduled, frame]);
    scheduled++;
    if (outbox.length >= BATCH) flush();
  }

  const isMissing = each => !queues.get(each).has(tick) && !gone.has(each);

  return {
    get tick() { return tick; },
    frame: side => current[side],
    // of another seat: [[tick, input], ...]
    receive(frames, from = seats.find(each => each !== seat)) {
      if (from === seat || gone.has(from)) return;
      for (const [at, frame] of frames) if (at >= tick) queues.get(from)?.set(at, frame);
    },
    // what the seat has sent still counts; from the first tick it sent nothing for, its input is null
    drop(from) { if (queues.has(from) && from !== seat) gone.add(from); },
    // the seats the next tick waits for
    listMissing: () => seats.filter(isMissing),
    // local is what the player did since the last call; true when the game may run one step
    advance(local) {
      waiting = waiting ? merge(waiting, local) : local;
      if (scheduled === tick + delay) {
        schedule(waiting);
        waiting = null;
      }
      if (seats.some(isMissing)) {
        flush();                       // the others may be waiting for what is still in the outbox
        return false;
      }
      current = seats.map(each => queues.get(each).get(tick) ?? null);
      for (const queue of queues.values()) queue.delete(tick);
      tick++;
      return true;
    },
  };
}
