// The party before a match, as plain data: who is in it, on which side, with which fighter, and how the match is
// to be. The host keeps it and sends it to everyone else whole. Every function returns a new lobby.

export const SIZES = Object.freeze([1, 2, 3]);    // fighters on a side
const LARGEST = SIZES.at(-1);

// playing: the seats of those the match under way has, none while there is none
// players: [{ seat, fighter, team, isReady }] in the order they came; team is null for one there is no room for
export const createLobby = (arena = 'river') => ({ size: 1, arena, playing: [], players: [] });

export const isPlaying = ({ playing }) => playing.length > 0;

// drivers: who plays each fighter, null for the computer
export const beginPlaying = (lobby, drivers) => ({ ...lobby, playing: drivers.filter(driver => driver !== null) });

export const endPlaying = lobby =>
  ({ ...lobby, playing: [], players: lobby.players.map(player => ({ ...player, isReady: false })) });

const countTeam = (players, team) => players.filter(player => player.team === team).length;
const findPlayer = ({ players }, seat) => players.find(player => player.seat === seat);

// the emptier side with room on it, or null
function findRoom(players, size) {
  const counts = [0, 1].map(team => countTeam(players, team));
  const team = counts[1] < counts[0] ? 1 : 0;
  return counts[team] < size ? team : null;
}

// those there is no room for in a smaller match wait, the last to come first
function seatEveryone(players, size) {
  return players.reduce((seated, player) => {
    const hasRoom = player.team !== null && countTeam(seated, player.team) < size;
    return [...seated, { ...player, team: hasRoom ? player.team : findRoom(seated, size) }];
  }, []);
}

const fitSize = (count, size) => Math.max(size, SIZES.find(each => each * 2 >= count) ?? LARGEST);

export function resize(lobby, size) {
  if (!SIZES.includes(size)) return lobby;
  return { ...lobby, size, players: seatEveryone(lobby.players, size) };
}

// the match grows with the party
export function seatPlayer(lobby, { seat, fighter }) {
  if (findPlayer(lobby, seat)) return lobby;
  const players = [...lobby.players, { seat, fighter, team: null, isReady: false }];
  return resize({ ...lobby, players }, fitSize(players.length, lobby.size));
}

export function removePlayer(lobby, seat) {
  const playing = lobby.playing.filter(each => each !== seat);
  return { ...lobby, playing, players: seatEveryone(lobby.players.filter(player => player.seat !== seat), lobby.size) };
}

export function changePlayer(lobby, seat, change) {
  return { ...lobby, players: lobby.players.map(player => (player.seat === seat ? { ...player, ...change } : player)) };
}

// to the other side; where that is full, its last one comes over in exchange
export function switchTeam(lobby, seat) {
  const mover = findPlayer(lobby, seat);
  if (!mover || mover.team === null) return lobby;
  const other = 1 - mover.team;
  const rivals = lobby.players.filter(player => player.team === other);
  const swapped = rivals.length >= lobby.size ? rivals.at(-1) : null;
  const moved = changePlayer(lobby, seat, { team: other });
  return swapped ? changePlayer(moved, swapped.seat, { team: mover.team }) : moved;
}

export const listTeam = ({ players }, team) => players.filter(player => player.team === team);

// the seats a start still waits for; the host starts by saying so
export const listUnready = ({ players }, hostSeat) =>
  players.filter(({ team, isReady, seat }) => team !== null && !isReady && seat !== hostSeat).map(({ seat }) => seat);

export const canStart = (lobby, hostSeat) =>
  lobby.players.filter(({ team }) => team !== null).length > 1 && listUnready(lobby, hostSeat).length === 0;

const isObject = value => typeof value === 'object' && value !== null;

const isPlayer = (player, isFighter) => isObject(player) && Number.isInteger(player.seat) && isFighter(player.fighter)
  && [0, 1, null].includes(player.team) && typeof player.isReady === 'boolean';

// whether what another machine sent as the lobby is one
export const isLobby = (lobby, isFighter) => isObject(lobby) && SIZES.includes(lobby.size) && typeof lobby.arena === 'string'
  && Array.isArray(lobby.playing) && lobby.playing.every(Number.isInteger)
  && Array.isArray(lobby.players) && lobby.players.every(player => isPlayer(player, isFighter));

// someone for each place nobody plays, not one already in the match while there are others
function drawFighters(count, taken, roster, random) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    const fresh = roster.filter(key => !taken.includes(key) && !drawn.includes(key));
    const pool = fresh.length ? fresh : roster;
    drawn.push(pool[Math.floor(random() * pool.length)]);
  }
  return drawn;
}

// who fights and who drives each, all of the first side before the second.
// Returns { keys, drivers }: a driver is the seat that plays that fighter, or null for the computer
export function lineUp({ size, players }, roster, random) {
  const sides = [0, 1].map(team => players.filter(player => player.team === team));
  const empty = sides.reduce((sum, side) => sum + size - side.length, 0);
  const drawn = drawFighters(empty, players.map(({ fighter }) => fighter), roster, random);
  const fighters = sides.flatMap(side => [
    ...side.map(({ seat, fighter }) => ({ key: fighter, driver: seat })),
    ...Array.from({ length: size - side.length }, () => ({ key: drawn.shift(), driver: null })),
  ]);
  return { keys: fighters.map(({ key }) => key), drivers: fighters.map(({ driver }) => driver) };
}
