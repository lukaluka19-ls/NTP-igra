// Keeps two games on the same tick. A tick runs only when both players' inputs for it are here, and
// your own input takes effect `delay` ticks after you make it, which gives it time to reach the other side.

const BATCH = 2;                 // ticks per message: fewer messages, at the cost of one tick of delay
const PRESSES = ['tLeft', 'tRight', 'tDown', 'tUp', 'lp', 'rp', 'keyLp', 'keyRp', 'heal', 'burst', 'rematch'];
const IDLE = Object.freeze({ typed: '' });

// keys held now, plus every press and letter since the last input that was sent
function merge(waiting, next) {
  if (!waiting) return next;
  const merged = { ...next, typed: waiting.typed + next.typed };
  for (const press of PRESSES) merged[press] = Boolean(waiting[press] || next[press]);
  return merged;
}

export function createLockstep({ seat, delay, send }) {
  const inputs = [new Map(), new Map()];
  for (let tick = 0; tick < delay; tick++) for (const queue of inputs) queue.set(tick, IDLE);
  let tick = 0, scheduled = delay, waiting = null, outbox = [], current = [IDLE, IDLE];

  function flush() {
    if (!outbox.length) return;
    send(outbox);
    outbox = [];
  }

  function schedule(frame) {
    inputs[seat].set(scheduled, frame);
    outbox.push([scheduled, frame]);
    scheduled++;
    if (outbox.length >= BATCH) flush();
  }

  return {
    get tick() { return tick; },
    frame: side => current[side],
    receive(frames) {
      for (const [at, frame] of frames) inputs[1 - seat].set(at, frame);
    },
    // local is what the player did since the last call; true when the game may run one step
    advance(local) {
      waiting = merge(waiting, local);
      if (scheduled === tick + delay) {
        schedule(waiting);
        waiting = null;
      }
      if (!inputs.every(queue => queue.has(tick))) {
        flush();                       // the other side may be waiting for what is still in the outbox
        return false;
      }
      current = inputs.map(queue => queue.get(tick));
      for (const queue of inputs) queue.delete(tick);
      tick++;
      return true;
    },
  };
}
