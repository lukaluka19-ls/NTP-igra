// The room server. The players of a match meet at /room/<name> and it passes their messages across.
// It knows nothing about the game: every browser runs the whole fight itself. It only marks each message with the
// seat it came from, so that nobody speaks for another. All it reads in a name is how
// many it is for: the parties of the 3D game, whose names start with 3d, may be of up to six.

const ROOM_PATH = /^\/room\/([a-z0-9]{4,16})$/;
const MAX_MESSAGE = 4096;
const PAIR = 2, PARTY = 6;
const OPEN = 1;
const SILENCE_MS = 10_000;    // one not heard from for this long is taken for gone, once somebody asks
const OWN_TYPES = ['welcome', 'joined', 'left', 'full', 'ready'];    // what only the server says

const countSeats = name => (name.startsWith('3d') ? PARTY : PAIR);

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const room = url.pathname.match(ROOM_PATH);
    const origin = request.headers.get('Origin');
    if (!room) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // another website must not be able to use a signed-in player's session
    if (origin && origin !== url.origin) return new Response('Wrong origin', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(room[1])).fetch(request);
  },
};

const send = (socket, message) => socket.send(JSON.stringify(message));
const seatOf = socket => socket.deserializeAttachment().seat;
const turnOf = socket => socket.deserializeAttachment().turn;    // rises with everyone who comes
const hasLeft = socket => socket.deserializeAttachment().hasLeft === true;

// what a page has sent, or null when it is no message
function readMessage(text) {
  try {
    const message = JSON.parse(text);
    return typeof message === 'object' && !Array.isArray(message) ? message : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export class Room {
  // env.SILENCE_MS: only the tests set it
  constructor(state, env) {
    this.state = state;
    this.silence = Number(env.SILENCE_MS ?? SILENCE_MS);
    this.heard = new Map();    // when each socket was last heard from; empty again after a sleep
  }

  others(socket) {
    return this.state.getWebSockets('player').filter(other => other !== socket && other.readyState === OPEN && !hasLeft(other));
  }

  fetch(request) {
    const [client, socket] = Object.values(new WebSocketPair());
    const size = countSeats(new URL(request.url).pathname.match(ROOM_PATH)[1]);
    const players = this.others(socket);
    const taken = players.map(seatOf);
    const seat = Array.from({ length: size }, (_, i) => i).find(free => !taken.includes(free));
    if (seat === undefined) this.turnAway(socket);
    else this.seatPlayer(socket, seat, { players, size });
    return new Response(null, { status: 101, webSocket: client });
  }

  turnAway(socket) {
    socket.accept();
    send(socket, { type: 'full' });
    socket.close(4000, 'room full');
  }

  seatPlayer(socket, seat, { players, size }) {
    const inOrder = [...players].sort((first, second) => turnOf(first) - turnOf(second));
    const turn = inOrder.length ? turnOf(inOrder.at(-1)) + 1 : 0;
    this.state.acceptWebSocket(socket, ['player']);
    socket.serializeAttachment({ seat, turn });
    // seats: whoever has been here longest first
    send(socket, { type: 'welcome', seat, seats: [...inOrder.map(seatOf), seat] });
    if (size > PAIR) for (const player of players) send(player, { type: 'joined', seat });
    else if (players.length) for (const player of [...players, socket]) send(player, { type: 'ready' });
  }

  webSocketMessage(socket, message) {
    if (hasLeft(socket)) return;
    if (message.length > MAX_MESSAGE) { socket.close(1009, 'message too large'); return; }
    this.heard.set(socket, Date.now());
    const said = readMessage(message);
    if (!said || OWN_TYPES.includes(said.type)) return;
    const { seat } = socket.deserializeAttachment();
    if (said.type === 'silent') this.dropSilent(socket, said.seats);
    else for (const other of this.others(socket)) send(other, { ...said, seat });
  }

  // asked for by one who waits for the players in these seats, or for whoever else there is
  dropSilent(socket, seats) {
    const now = Date.now();
    const isAwaited = other => !Array.isArray(seats) || seats.includes(seatOf(other));
    for (const other of this.others(socket).filter(isAwaited)) {
      if (!this.heard.has(other)) this.heard.set(other, now);
      if (now - this.heard.get(other) < this.silence) continue;
      this.leave(other);
      other.close(4001, 'not heard from');
    }
  }

  // told once, however the connection ends, and after everything the one who left has sent
  leave(socket) {
    if (hasLeft(socket)) return;
    const seat = seatOf(socket);
    socket.serializeAttachment({ ...socket.deserializeAttachment(), hasLeft: true });
    this.heard.delete(socket);
    for (const other of this.others(socket)) send(other, { type: 'left', seat });
  }

  webSocketClose(socket) { this.leave(socket); }

  // a page that is closed or reloaded may drop the connection without a word
  webSocketError(socket) { this.leave(socket); }
}
