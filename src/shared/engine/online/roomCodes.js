// The code of a party is the name of its room, and says which game it plays: one of the 3D game starts with 3d.

export const ROOM_NAME = /^[a-z0-9]{4,16}$/;
const ROOM_LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 8;
const PREFIX_3D = '3d';

export const is3dRoom = name => name.startsWith(PREFIX_3D);

const drawLetters = count => [...crypto.getRandomValues(new Uint8Array(count))]
  .map(byte => ROOM_LETTERS[byte % ROOM_LETTERS.length]).join('');

export function createRoomName({ is3d = false } = {}) {
  const letters = drawLetters(CODE_LENGTH);
  if (is3d) return PREFIX_3D + letters;
  return is3dRoom(letters) ? createRoomName() : letters;
}

// typed codes may come with capitals and spaces; null for what cannot be one
export function readRoomName(typed) {
  const name = typed.replace(/\s/g, '').toLowerCase();
  return ROOM_NAME.test(name) ? name : null;
}

export const describeInvite = name => ({ name, url: `${location.protocol}//${location.host}${location.pathname}?room=${name}` });
