// The room server. Two players meet at /room/<name> and it passes their messages across.
// It knows nothing about the game: both browsers run the whole fight themselves.

const ROOM_PATH = /^\/room\/([a-z0-9]{4,16})$/;
const MAX_MESSAGE = 4096;
const SEATS = [0, 1];
const OPEN = 1;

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

export class Room {
  constructor(state) {
    this.state = state;
  }

  others(socket) {
    return this.state.getWebSockets('player').filter(other => other !== socket && other.readyState === OPEN);
  }

  fetch() {
    const [client, socket] = Object.values(new WebSocketPair());
    const players = this.others(socket);
    const taken = players.map(player => player.deserializeAttachment().seat);
    const seat = SEATS.find(free => !taken.includes(free));
    if (seat === undefined) this.turnAway(socket);
    else this.seatPlayer(socket, seat, players);
    return new Response(null, { status: 101, webSocket: client });
  }

  turnAway(socket) {
    socket.accept();
    send(socket, { type: 'full' });
    socket.close(4000, 'room full');
  }

  seatPlayer(socket, seat, players) {
    this.state.acceptWebSocket(socket, ['player']);
    socket.serializeAttachment({ seat });
    send(socket, { type: 'welcome', seat });
    if (players.length) for (const player of [...players, socket]) send(player, { type: 'ready' });
  }

  webSocketMessage(socket, message) {
    if (message.length > MAX_MESSAGE) { socket.close(1009, 'message too large'); return; }
    for (const other of this.others(socket)) other.send(message);
  }

  webSocketClose(socket) {
    for (const other of this.others(socket)) send(other, { type: 'left' });
  }
}
