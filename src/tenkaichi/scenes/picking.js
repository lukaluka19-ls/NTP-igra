// The choosing on the 3D select screen, as plain data: your fighter first, then your teammates if there are
// any and then the opponents, all of whom may also be left to chance. It knows where the cursor stands in the grid, not how it looks.

export const COLUMNS = 7;              // of the grid, the same as on the 2D select screen
export const RANDOM = 'random';        // the last option, but not for yourself

const CURSOR_STEPS = Object.freeze({ left: -1, right: 1, up: -COLUMNS, down: COLUMNS });

// stays where it is rather than leave the grid
export function moveCursor(cursor, direction, count) {
  if (direction === 'home') return 0;
  if (direction === 'end') return count - 1;
  const target = cursor + CURSOR_STEPS[direction];
  return target >= 0 && target < count ? target : cursor;
}

// someone who can be played, and not one of those taken unless there is no one else
export function drawFighter(fighters, taken, random) {
  const playable = fighters.filter(fighter => fighter.isPlayable).map(fighter => fighter.key);
  const others = playable.filter(key => !taken.includes(key));
  const pool = others.length ? others : playable;
  return pool[Math.floor(random() * pool.length)];
}

// Random last, so that it draws nobody who is there by name
function fillRandom(asked, fighters, random) {
  const taken = asked.filter(key => key !== RANDOM);
  return asked.map(key => {
    if (key !== RANDOM) return key;
    const drawn = drawFighter(fighters, taken, random);
    taken.push(drawn);
    return drawn;
  });
}

const nameStep = (side, place) => (side === 1 ? 'opponent' : place === 0 ? 'player' : 'ally');

// one for each place there is: you, your teammates, then the opponents
const listSteps = size => [0, 1].flatMap(side =>
  Array.from({ length: size }, (_, place) => ({ step: nameStep(side, place), side, place })));

const splitSides = keys => [keys.slice(0, keys.length / 2), keys.slice(keys.length / 2)];

// fighters: [{ key, isPlayable }] in the order they are shown. previous: the last ones picked, your side and then the
// other, where the cursor starts; as many of them as there are places. random: a number from 0 up to 1, for the
// Random option.
export function createPicking(fighters, previous = [null, null], random = Math.random) {
  const options = [...fighters, { key: RANDOM, isPlayable: true }];
  const sides = splitSides(previous);    // what is picked, or was the last time, by side and place
  let steps = listSteps(previous.length / 2);
  let done = new Set();                  // the steps picked at in this stay, as `${side}${place}`
  let cursor = 0;

  const markOf = ({ side, place }) => `${side}${place}`;
  const isDone = step => done.has(markOf(step));
  const findStep = () => steps.find(step => !isDone(step));
  const readKey = ({ side, place }) => sides[side][place] ?? null;
  const isPlayerStep = () => findStep().step === 'player';
  const countOptions = () => (isPlayerStep() ? fighters.length : options.length);

  function placeCursor() {
    const index = fighters.findIndex(fighter => fighter.key === readKey(findStep()));
    cursor = index >= 0 ? index : isPlayerStep() ? 0 : fighters.length;    // on Random when there is no one from before
  }

  function move(direction) { cursor = moveCursor(cursor, direction, countOptions()); }
  function point(index) { cursor = index; }

  // outcome: refused, next (on to the next place) or fight, which comes with the keys of all
  function pick() {
    const { key, isPlayable } = options[cursor];
    if (!isPlayable) return { outcome: 'refused' };
    const step = findStep();
    sides[step.side][step.place] = key;
    done.add(markOf(step));
    if (!findStep()) return { outcome: 'fight', keys: fillRandom(steps.map(readKey), fighters, random) };
    placeCursor();
    return { outcome: 'next' };
  }

  // false when there is no step to go back to
  function back() {
    const at = steps.indexOf(findStep());
    if (at === 0) return false;
    done.delete(markOf(steps[at - 1]));
    placeCursor();
    return true;
  }

  // size: how many fight on a side. What has been picked stays; the first place still open is next
  function resize(size) {
    steps = listSteps(size);
    if (!findStep()) done.delete(markOf(steps.at(-1)));
    placeCursor();
  }

  // place, size: of the step; chosen: the key picked before at this step, if any; picked: of both sides, what has been
  // picked so far, as [{ side, place, step, key }]
  function read() {
    const { step, place, side } = findStep();
    const picked = steps.filter(isDone).map(each => ({ ...each, key: readKey(each) }));
    return { step, place, size: steps.length / 2, cursor, count: countOptions(), chosen: readKey({ side, place }), picked };
  }

  placeCursor();
  return { move, point, pick, back, resize, read };
}
