// The way to a room on the server, which passes each message on to everyone else in it.

import { STEP } from '../../constants/screen.js';
import { clamp } from '../../utils/math.js';

const OPEN = 1;
const MIN_DELAY = 3, MAX_DELAY = 10;
export const DEFAULT_DELAY = 5;

export const clampDelay = ticks => clamp(ticks, MIN_DELAY, MAX_DELAY);

// ticks your own input waits, so that it can reach the other players in time
export const delayFor = roundTrip => clampDelay(Math.ceil(roundTrip / 2 / STEP) + 2);

// receive(message): for each that arrives; lost(): the connection is gone, though not by close()
export function connectRoom(name, { receive, lost }) {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${scheme}://${location.host}/room/${name}`);
  let isOpen = true;
  const fail = () => { if (isOpen) { isOpen = false; lost(); } };
  socket.addEventListener('message', event => { if (isOpen) receive(JSON.parse(event.data)); });
  socket.addEventListener('close', fail);
  socket.addEventListener('error', fail);
  // a browser leaving the page does not always say so to the server, and the others would wait
  const hangUp = () => socket.close();
  addEventListener('pagehide', hangUp);
  return {
    send(message) { if (isOpen && socket.readyState === OPEN) socket.send(JSON.stringify(message)); },
    close() {
      isOpen = false;
      removeEventListener('pagehide', hangUp);
      socket.close();
    },
  };
}
