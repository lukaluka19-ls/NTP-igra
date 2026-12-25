// The card that slides in as a super begins, and the moment the arena is dimmed for it. A card goes
// where it covers no fighter and no reading, and moves when one of them comes its way.

import { W, H } from '../../../shared/constants/screen.js';

export const CARD_WIDTH = 360, CARD_HEIGHT = 124;
const CARD_TICKS = 84, SLIDE_TICKS = 9;
const DIM = 0.55, DIM_IN = 6, DIM_HOLD = 30, DIM_OUT = 18;    // ticks

// top left corners below the plates, combos and calls, and above the notes in the corner
const slot = (x, y, from) => Object.freeze({ x, y, from });
const LEFT_SLOTS = [slot(24, 576, 'left'), slot(24, 446, 'left'), slot(24, 322, 'left')];
const RIGHT_X = W - 24 - CARD_WIDTH;
const RIGHT_SLOTS = [slot(RIGHT_X, 524, 'right'), slot(RIGHT_X, 420, 'right'), slot(RIGHT_X, 322, 'right')];
const MIDDLE_SLOT = slot((W - CARD_WIDTH) / 2, H - CARD_HEIGHT - 10, 'below');
// the caster's own side first
const SLOTS = [[...LEFT_SLOTS, MIDDLE_SLOT, ...RIGHT_SLOTS], [...RIGHT_SLOTS, MIDDLE_SLOT, ...LEFT_SLOTS]];

export const boxCard = ({ x, y }) => ({ left: x, top: y, right: x + CARD_WIDTH, bottom: y + CARD_HEIGHT });

export const isOverlapping = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const isFree = (spot, taken) => taken.every(box => !isOverlapping(boxCard(spot), box));

// how far off its place a card still is, sliding in from the nearest edge or out to it
function slideFrom({ x, y, from }, age) {
  const share = Math.min(1, age / SLIDE_TICKS, (CARD_TICKS - age) / SLIDE_TICKS);
  const left = (1 - share) ** 2;
  if (from === 'below') return { x, y: y + (H - y) * left };
  const out = from === 'left' ? -(x + CARD_WIDTH) : W - x;
  return { x: x + out * left, y };
}

const measureDim = age => DIM * Math.max(0, Math.min(1, age / DIM_IN, (DIM_HOLD + DIM_OUT - age) / DIM_OUT));

export function createCutInBoard() {
  let cards = [];    // one for each fighter, or none

  function start({ fighter }, calls) {
    cards[fighter] = { fighter, words: calls[fighter].super.shout, age: 0, shownFor: 0, spot: null };
  }

  // keeps its place while that is free, else takes another and slides in there anew
  // side: 0 for the player's, 1 for the opponents'
  function place(card, taken, ticks, side) {
    if (card.spot && isFree(card.spot, taken)) card.shownFor += ticks;
    else {
      card.spot = SLOTS[side].find(spot => isFree(spot, taken)) ?? null;
      card.shownFor = 0;
    }
    if (card.spot) taken.push(boxCard(card.spot));
  }

  function pass(cues, ticks, calls) {
    cards = Array.from(cards, card => (card && card.age + ticks < CARD_TICKS ? { ...card, age: card.age + ticks } : null));
    cues.filter(({ type, state }) => type === 'began' && state === 'super').forEach(cue => start(cue, calls));
  }

  // a card that has just taken a new place slides in, and one near its end slides out
  const pickSlideAge = ({ age, shownFor }) => (CARD_TICKS - age < SLIDE_TICKS ? age : Math.min(shownFor, SLIDE_TICKS));

  // { cards: [{ fighter, words, x, y }], dim } to draw; ticks: since the last call; calls: of each
  // fighter's moves; taken: the boxes to keep clear of; still: reduced motion is asked for, so nothing
  // slides and nothing dims; sides: which side of the screen each fighter's readings are on
  function show(cues, { ticks, calls, taken, still, sides = [0, 1] }) {
    pass(cues, ticks, calls);
    const running = cards.filter(Boolean);
    const filled = [...taken];
    running.forEach(card => place(card, filled, ticks, sides[card.fighter]));
    const shown = running.filter(card => card.spot).map(card => {
      const at = still ? card.spot : slideFrom(card.spot, pickSlideAge(card));
      return { fighter: card.fighter, words: card.words, x: at.x, y: at.y };
    });
    const dim = still ? 0 : Math.max(0, ...running.map(card => measureDim(card.age)));
    return { cards: shown, dim };
  }
  const clear = () => { cards = []; };
  return { show, clear };
}
