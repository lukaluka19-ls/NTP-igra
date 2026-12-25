// An online match: the room connection, the lockstep, and the way from one screen to the next.

import { STEP } from '../../../shared/constants/screen.js';
import { clamp, pickRandom } from '../../../shared/utils/math.js';
import { SEL } from '../../state/selectionState.js';
import { changeScene } from '../../../shared/scenes/registry.js';
import { CHARS } from '../../../shared/state/roster.js';
import { showMenu, showInvite, showJoining, showNotice, hidePanel } from '../../entities/overlays/OnlinePanel.js';
import { sampleFrame } from '../controllers/sampleFrame.js';
import { createHumanController } from '../controllers/humanController.js';
import { createLockstep } from './lockstep.js';
import { pickArena, isArena } from '../../entities/stage/arenas/registry.js';
import { cleanOutfit } from '../../state/outfitState.js';

export const ROOM_NAME = /^[a-z0-9]{4,16}$/;
const ROOM_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const CHECK_EVERY = 60;                          // ticks between comparing the two games
const MIN_DELAY = 3, MAX_DELAY = 10, DEFAULT_DELAY = 5;

let socket = null, lockstep = null, joiningByCode = false, delay = DEFAULT_DELAY, digests = [new Map(), new Map()];

export const online = {
  active: false,
  seat: -1,
  picks: [null, null],                           // roster index per seat
  outfits: [null, null],                         // clothes per seat; drawing only
  arenas: [null, null],                          // the arena each seat asked for, null for any
  stalled: 0,                                    // steps spent waiting for the other player
  get tick() { return lockstep ? lockstep.tick : 0; },
  leave: () => quitOnline(),
};

const send = message => { if (socket?.readyState === 1) socket.send(JSON.stringify(message)); };

// ticks your own input waits, so that it can reach the other player in time
const delayFor = roundTrip => clamp(Math.ceil(roundTrip / 2 / STEP) + 2, MIN_DELAY, MAX_DELAY);

const isFighter = index => Number.isInteger(index) && Boolean(CHARS[index]?.enabled);
const isInput = ([tick, frame]) => Number.isInteger(tick) && typeof frame?.typed === 'string';

function newRoomName() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map(byte => ROOM_LETTERS[byte % ROOM_LETTERS.length]).join('');
}

export function hostRoom() {
  const name = newRoomName();
  joinRoom(name);
  showInvite({ name, url: `${location.protocol}//${location.host}${location.pathname}?room=${name}` });
}

// a party code is the room name; typed ones may come with capitals and spaces
export function joinParty(typed) {
  const name = typed.replace(/\s/g, '').toLowerCase();
  if (!ROOM_NAME.test(name)) { showMenu('That is not a party code.'); return; }
  joinRoom(name, { byCode: true });
}

export function joinRoom(name, { byCode = false } = {}) {
  leaveRoom();
  joiningByCode = byCode;
  showJoining();
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const connection = new WebSocket(`${scheme}://${location.host}/room/${name}`);
  const lost = () => { if (socket === connection) endMatch('The connection was lost.'); };
  connection.addEventListener('message', event => { if (socket === connection) receive(JSON.parse(event.data)); });
  connection.addEventListener('close', lost);
  connection.addEventListener('error', lost);
  socket = connection;
  Object.assign(online, { active: true, seat: -1, picks: [null, null], outfits: [null, null], arenas: [null, null], stalled: 0 });
  history.replaceState(null, '', '?room=' + name);
}

function leaveRoom() {
  const connection = socket;
  socket = lockstep = SEL.online = null;
  online.active = false;
  delay = DEFAULT_DELAY;
  if (!connection) return;
  connection.close();
  history.replaceState(null, '', location.pathname);
}

export function quitOnline() {
  if (!online.active) return;
  leaveRoom();
  hidePanel();
  changeScene('title');
}

function endMatch(reason) {
  if (!online.active) return;
  quitOnline();
  showNotice(reason);
}

export function pickFighter(index, outfit, arena) {
  online.picks[online.seat] = index;
  online.outfits[online.seat] = outfit;
  online.arenas[online.seat] = arena;
  send({ type: 'pick', fighter: index, outfit, arena });
  startWhenBothPicked();
}

// one of the arenas the players asked for, or any when nobody minds
function drawArena() {
  const wanted = online.arenas.filter(isArena);
  return wanted.length ? pickRandom(wanted) : pickArena();
}

// seat 0 decides when the match starts, so both games start it the same way
function startWhenBothPicked() {
  if (online.seat !== 0 || !online.picks.every(isFighter)) return;
  const start = { type: 'start', picks: [...online.picks], outfits: [...online.outfits], delay, arena: drawArena() };
  send(start);
  beginMatch(start);
}

function beginMatch({ picks, outfits, delay: ticks, arena }) {
  if (!picks.every(isFighter) || !Number.isInteger(ticks)) return;
  lockstep = createLockstep({ seat: online.seat, delay: clamp(ticks, MIN_DELAY, MAX_DELAY), send: frames => send({ type: 'input', frames }) });
  digests = [new Map(), new Map()];
  const controllers = [0, 1].map(side => createHumanController(() => lockstep.frame(side), { isLocal: side === online.seat }));
  [SEL.p1, SEL.cpu] = picks;
  SEL.outfits = [0, 1].map(seat => cleanOutfit(outfits?.[seat]));
  SEL.online = { controllers, advance, check, leave: quitOnline, arena };
  changeScene('vs');
}

// true when both inputs for the next tick are here and the game may run it
function advance() {
  const ran = lockstep.advance(sampleFrame());
  online.stalled = ran ? 0 : online.stalled + 1;
  return ran;
}

function check(digest) {
  if (!lockstep || lockstep.tick % CHECK_EVERY !== 0) return;
  send({ type: 'check', tick: lockstep.tick, digest });
  compare(0, lockstep.tick, digest);
}

// side 0 is this game, side 1 the other one
function compare(side, tick, digest) {
  digests[side].set(tick, digest);
  const other = digests[1 - side];
  if (!other.has(tick)) return;
  const agree = other.get(tick) === digest;
  for (const seen of digests) seen.delete(tick);
  if (!agree) endMatch('The two games drifted apart, so the match was stopped.');
}

// the first seat of a typed code means nobody was waiting there
function takeSeat({ seat }) {
  if (joiningByCode && seat === 0) {
    quitOnline();
    showMenu('No party has that code. Check it and try again.');
    return;
  }
  online.seat = seat;
}

function meetOpponent() {
  online.picks = [null, null];
  online.outfits = [null, null];
  online.arenas = [null, null];
  if (online.seat === 0) send({ type: 'ping', sent: performance.now() });
  hidePanel();
  changeScene('select');
}

const RECEIVERS = {
  welcome: takeSeat,
  ready: meetOpponent,
  ping: ({ sent }) => send({ type: 'pong', sent }),
  pong: ({ sent }) => { delay = delayFor(performance.now() - sent); },
  pick: ({ fighter, outfit, arena }) => {
    if (!isFighter(fighter)) return;
    online.picks[1 - online.seat] = fighter;
    online.outfits[1 - online.seat] = cleanOutfit(outfit);
    online.arenas[1 - online.seat] = arena;
    startWhenBothPicked();
  },
  start: beginMatch,
  input: ({ frames }) => { if (lockstep && Array.isArray(frames)) lockstep.receive(frames.filter(isInput)); },
  check: ({ tick, digest }) => { if (lockstep) compare(1, tick, digest); },
  left: () => endMatch('Your opponent left.'),
  full: () => endMatch('That party already has two players.'),
};

function receive(message) {
  if (Object.hasOwn(RECEIVERS, message.type)) RECEIVERS[message.type](message);
}
