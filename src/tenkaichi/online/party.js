// The party of an online 3D match: the room it meets in, who is in it, and the way from the party screen into a
// match and back. Whoever has been in the party longest is the host: they keep the lobby (lobby.js) and send it to
// everyone, and they start the match. When a host leaves, the next one carries on with the last lobby sent.

import { app } from '../../shared/state/appState.js';
import { CHARS, playable } from '../../shared/state/roster.js';
import { changeScene } from '../../shared/scenes/registry.js';
import { DEFAULT_DELAY, clampDelay, connectRoom, delayFor } from '../../shared/engine/online/connection.js';
import { createRoomName, describeInvite } from '../../shared/engine/online/roomCodes.js';
import { hidePanel, showJoining, showMenu, showNotice } from '../../shared/overlays/OnlinePanel.js';
import { pickArena } from '../view/arenas/arenaTable.js';
import { state3d } from '../state3d.js';
import {
  SIZES, canStart, changePlayer, createLobby, lineUp, listUnready, removePlayer, resize, seatPlayer, switchTeam,
} from './lobby.js';
import { createMatchLink } from './matchLink.js';

const SEED_LIMIT = 2 ** 31;
const PING_EVERY = 300;    // ticks on the party screen

let room = null, party = null;
let hear = () => {};       // the party screen's, called when anything it shows has changed

const isFighter = key => CHARS.some(character => character.key === key && character.enabled);
const findHost = () => party.seats[0];
const isHost = () => party.seat === findHost();
const say = message => room?.send({ ...message, seat: party.seat });

const pickOwnFighter = () => {
  const [last] = state3d.keys;
  return isFighter(last) ? last : CHARS.find(playable).key;
};

export const namePlayer = seat => `Player ${seat + 1}`;
export const nameSeats = seats => seats.map(namePlayer).join(' and ');

const createParty = (name, byCode) => ({
  name, byCode, seat: -1,
  seats: [],           // those here, whoever has been here longest first
  lobby: createLobby(state3d.arena), link: null, round: 0,
  mine: { fighter: pickOwnFighter(), isReady: false },
  trips: new Map(),    // milliseconds to each seat and back
  notice: '', ticks: 0,
});

function enter(name, byCode = false) {
  leaveParty();
  showJoining();
  party = createParty(name, byCode);
  room = connectRoom(name, { receive, lost: () => abandon('The connection was lost.') });
  history.replaceState(null, '', '?room=' + name);
}

export const hostParty = () => enter(createRoomName({ is3d: true }));
export const joinParty = (name, { byCode = false } = {}) => enter(name, byCode);

export function leaveParty() {
  if (!party) return;
  const connection = room;
  const isShown = app.scene === 'party3d' || state3d.online !== null;
  room = party = state3d.online = null;
  connection.close();
  history.replaceState(null, '', location.pathname);
  hidePanel();
  if (isShown) changeScene('title');
}

function abandon(reason) {
  if (!party) return;
  leaveParty();
  showNotice(reason);
}

// the host's: the lobby as it is from now on, for everyone
function publish(lobby) {
  party.lobby = lobby;
  say({ type: 'lobby', lobby });
  hear();
}

// everyone in the room has a place in the lobby, also one whose first word went to a host who has just left
const seatAll = lobby => party.seats.reduce((seated, seat) => seatPlayer(seated, { seat, fighter: CHARS.find(playable).key }), lobby);

function applyChange(lobby, seat, { fighter, isReady, isSwitching }) {
  const change = { ...(isFighter(fighter) && { fighter }), ...(typeof isReady === 'boolean' && { isReady }) };
  const changed = changePlayer(seatPlayer(lobby, { seat, fighter: CHARS.find(playable).key }), seat, change);
  return isSwitching ? switchTeam(changed, seat) : changed;
}

// what a player wants of the lobby: their fighter, being ready, or the other side
function ask(change) {
  if (isHost()) publish(applyChange(party.lobby, party.seat, change));
  else say({ type: 'ask', ...change });
}

export function chooseFighter(fighter) {
  party.mine.fighter = fighter;
  ask({ fighter });
}

export function setReady(isReady) {
  party.mine.isReady = isReady;
  ask({ isReady });
  hear();
}

export const changeSide = () => ask({ isSwitching: true });

export function chooseArena(arena) {
  if (isHost()) publish({ ...party.lobby, arena });
}

export function chooseSize(size) {
  if (isHost()) publish(resize(party.lobby, size));
}

// between two others an input takes at most half the way to each and back, taken together
function measureDelay() {
  const [longest = 0, next = 0] = [...party.trips].filter(([seat]) => party.seats.includes(seat))
    .map(([, trip]) => trip).sort((a, b) => b - a);
  return longest === 0 ? DEFAULT_DELAY : delayFor(longest + next);
}

function announceMatch(match) {
  const start = {
    type: 'start', round: party.round + 1, seed: Math.floor(Math.random() * SEED_LIMIT), delay: measureDelay(), ...match,
  };
  publish({ ...party.lobby, isPlaying: true });
  say(start);
  beginMatch(start);
}

export function startMatch() {
  const { lobby } = party;
  if (!isHost() || lobby.isPlaying || !canStart(lobby, party.seat)) return;
  const roster = CHARS.filter(playable).map(({ key }) => key);
  announceMatch({ size: lobby.size, arena: pickArena(lobby.arena), hasEntrance: true, ...lineUp(lobby, roster, Math.random) });
}

// the same fighters again, the computer for whoever has left
function repeatMatch({ start }) {
  const drivers = start.drivers.map(driver => (party.seats.includes(driver) ? driver : null));
  announceMatch({ size: start.size, arena: start.arena, hasEntrance: false, keys: start.keys, drivers });
}

const isStart = ({ round, seed, delay, size, keys, drivers }) => [round, seed, delay].every(Number.isInteger)
  && SIZES.includes(size) && Array.isArray(keys) && keys.length === size * 2 && keys.every(isFighter)
  && Array.isArray(drivers) && drivers.length === keys.length;

function beginMatch(start) {
  if (!isStart(start)) return;
  party.round = start.round;
  if (!start.drivers.includes(party.seat)) return;    // no place in this one: they wait on the party screen
  party.link = createMatchLink({ ...start, delay: clampDelay(start.delay) }, party.seat, {
    send: message => room?.send(message),
    drifted: () => goBack('The games drifted apart, so the match was stopped.'),
  });
  // someone may have left before they were told of the start
  start.drivers.filter(driver => driver !== null && !party.seats.includes(driver)).forEach(party.link.drop);
  party.notice = '';
  state3d.online = party.link;
  changeScene('fight3d');
}

// from the match to the party screen, for everyone: each of them comes to this by themselves
function goBack(notice = '') {
  if (!party) return;
  Object.assign(party, { link: null, notice });
  party.mine.isReady = false;
  state3d.online = null;
  if (isHost()) {
    const players = party.lobby.players.map(player => ({ ...player, isReady: false }));
    publish({ ...party.lobby, players, isPlaying: false });
  }
  if (app.scene === 'fight3d') changeScene('party3d');
  hear();
}

// asked for by one, for everyone
export function returnToParty() {
  say({ type: 'back', round: party.round });
  goBack();
}

function repeatOnceAllAsked() {
  const { link } = party;
  if (link && isHost() && link.listUndecided().length === 0) repeatMatch(link);
}

// who another match still waits for, in words
export function describeRematch() {
  const { link } = party;
  const others = link.listUndecided().filter(seat => seat !== party.seat);
  if (!link.hasAsked()) return others.length < link.listPresent().length - 1 ? 'Someone wants a rematch.' : '';
  return others.length ? `Waiting for ${nameSeats(others)} to want a rematch.` : 'Starting...';
}

export function askAgain() {
  party.link.askAgain();
  repeatOnceAllAsked();
}

const sendPing = () => say({ type: 'ping', sent: performance.now() });

function takeSeat({ seat, seats }) {
  if (party.byCode && seats.length === 1) {
    leaveParty();
    showMenu('No party has that code. Check it and try again.');
    return;
  }
  Object.assign(party, { seat, seats });
  if (isHost()) party.lobby = seatPlayer(party.lobby, { seat, fighter: party.mine.fighter });
  else ask({ fighter: party.mine.fighter });
  hidePanel();
  changeScene('party3d');
}

const endsDuel = link => link.start.size === 1 && link.listPresent().length < 2;

// a duel is over without the other one; a team plays on, with the computer for whoever left
function letGo({ seat }) {
  const { link } = party;
  party.seats = party.seats.filter(each => each !== seat);
  party.notice = `${namePlayer(seat)} left.`;
  const wasPlaying = Boolean(link?.drop(seat));
  if (isHost()) publish(seatAll(removePlayer(party.lobby, seat)));
  if (wasPlaying && endsDuel(link)) goBack(party.notice);
  else if (link) repeatOnceAllAsked();
  hear();
}

const RECEIVERS = {
  welcome: takeSeat,
  joined: ({ seat }) => {
    party.seats = [...party.seats, seat];
    party.notice = `${namePlayer(seat)} joined.`;
    hear();
  },
  left: letGo,
  full: () => abandon('That party is full.'),
  ask: ({ seat, ...change }) => {
    if (!isHost() || !party.seats.includes(seat)) return;
    publish(applyChange(party.lobby, seat, change));
    sendPing();
  },
  lobby: ({ lobby }) => {
    party.lobby = lobby;
    hear();
  },
  ping: ({ seat, sent }) => say({ type: 'pong', to: seat, sent }),
  pong: ({ seat, to, sent }) => { if (to === party.seat) party.trips.set(seat, performance.now() - sent); },
  start: beginMatch,
  back: ({ round }) => { if (party.link && round === party.round) goBack(); },
};

function receive(message) {
  if (!party) return;
  if (Object.hasOwn(RECEIVERS, message.type)) RECEIVERS[message.type](message);
  else party.link?.receive(message);
  if (message.type === 'again') repeatOnceAllAsked();
}

// a tick of the party screen, which keeps the times to the others fresh
export function tendParty() {
  if (isHost() && party.ticks++ % PING_EVERY === 0) sendPing();
}

// what the party screen shows
export function readParty() {
  const { name, seat, lobby, mine, notice } = party;
  return {
    ...describeInvite(name), seat, lobby, mine, notice, isHost: isHost(), hostSeat: findHost(),
    canStart: canStart(lobby, seat), unready: listUnready(lobby, findHost()),
  };
}

export function watchParty(listener) { hear = listener; }
