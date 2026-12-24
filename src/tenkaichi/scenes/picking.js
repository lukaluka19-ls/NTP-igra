// The choosing on the 3D select screen, as plain data: your fighter first, then the opponent, who
// may also be left to chance. It knows where the cursor stands in the grid, not how it looks.

export const COLUMNS = 7;              // of the grid, the same as on the 2D select screen
export const RANDOM = 'random';        // the last option of the opponent step

const CURSOR_STEPS = Object.freeze({ left: -1, right: 1, up: -COLUMNS, down: COLUMNS });

// stays where it is rather than leave the grid
export function moveCursor(cursor, direction, count) {
  if (direction === 'home') return 0;
  if (direction === 'end') return count - 1;
  const target = cursor + CURSOR_STEPS[direction];
  return target >= 0 && target < count ? target : cursor;
}

// someone who can be played, and not you unless there is no one else
export function drawOpponent(fighters, player, random) {
  const playable = fighters.filter(fighter => fighter.isPlayable).map(fighter => fighter.key);
  const others = playable.filter(key => key !== player);
  const pool = others.length ? others : playable;
  return pool[Math.floor(random() * pool.length)];
}

// fighters: [{ key, isPlayable }] in the order they are shown. previous: the last [player, opponent],
// where the cursor starts. random: a number from 0 up to 1, for the Random option.
export function createPicking(fighters, previous = [null, null], random = Math.random) {
  const options = [...fighters, { key: RANDOM, isPlayable: true }];
  const findIndex = (key, fallback) => {
    const index = fighters.findIndex(fighter => fighter.key === key);
    return index < 0 ? fallback : index;
  };
  let step = 'player';
  let [player, opponent] = previous;
  let cursor = findIndex(player, 0);

  const countOptions = () => (step === 'player' ? fighters.length : options.length);

  function move(direction) { cursor = moveCursor(cursor, direction, countOptions()); }
  function point(index) { cursor = index; }

  function pickPlayer(key) {
    player = key;
    step = 'opponent';
    cursor = findIndex(opponent, fighters.length);    // on Random when there is no one from before
    return { outcome: 'next' };
  }

  function pickOpponent(key) {
    opponent = key === RANDOM ? drawOpponent(fighters, player, random) : key;
    return { outcome: 'fight', keys: [player, opponent] };
  }

  // outcome: refused, next (on to the opponent) or fight, which comes with both keys
  function pick() {
    const { key, isPlayable } = options[cursor];
    if (!isPlayable) return { outcome: 'refused' };
    return step === 'player' ? pickPlayer(key) : pickOpponent(key);
  }

  // false when there is no step to go back to
  function back() {
    if (step === 'player') return false;
    step = 'player';
    cursor = findIndex(player, 0);
    return true;
  }

  // chosen: the key picked before at this step, if any
  const read = () => ({ step, cursor, count: countOptions(), player, chosen: step === 'player' ? player : opponent });

  return { move, point, pick, back, read };
}
