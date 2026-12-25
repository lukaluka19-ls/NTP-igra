// What the HUD works out from the fight before it draws it.

import * as THREE from 'three';
import { W, H } from '../../../shared/constants/screen.js';
import { findDazedLook, findLook } from '../../abilities/looks.js';
import { CLASH_TICKS, MAX_HEALTH, OVERTIME_HOLD_TICKS } from '../../sim/tuning.js';

const TICKS_PER_SECOND = 60;
export const HEALTH_SEGMENTS = 3;
const SEGMENT_HEALTH = MAX_HEALTH / HEALTH_SEGMENTS;
const COMBO_LINGER = 60;    // ticks a combo stays up after it is over, to be read
const SHOUT_LINGER = 90;    // and the call of a signature or super

// the share of each health segment that is left, the first to empty last
export const fillSegments = health => Array.from({ length: HEALTH_SEGMENTS },
  (_, i) => Math.min(1, Math.max(0, (health - i * SEGMENT_HEALTH) / SEGMENT_HEALTH)));

export function formatClock(ticks) {
  const seconds = Math.ceil(ticks / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const countDown = (words, ticks) => `${words} ${Math.ceil(ticks / TICKS_PER_SECOND)} s`;

// what is on a fighter for a while, in words with the seconds left: a flood they are in, a power-up and
// what hits have left, and the run up to overtime
export function listBadges(fighter) {
  const { boost, wading, burn, heavyHead, reversed, doom, stun, brimTicks } = fighter;
  const dazed = findDazedLook(fighter);
  return [
    brimTicks > 0 && countDown('Overtime in', OVERTIME_HOLD_TICKS - brimTicks),
    dazed && countDown(dazed.label, stun),
    wading && countDown(findLook(wading.key).wading[wading.pace < 1 ? 'slowed' : 'sped'], wading.left),
    boost && countDown(findLook(boost.key).label, boost.ticks),
    burn && countDown(findLook(burn.key).label, burn.left),
    heavyHead > 0 && countDown('Heavy head', heavyHead),
    reversed > 0 && countDown('Controls swapped', reversed),
    doom > 0 && `Win in ${Math.ceil(doom / TICKS_PER_SECOND)} s or die`,
  ].filter(Boolean);
}

const roundTenth = value => Math.round(value * 10) / 10;

// The sim forgets a combo as soon as the other one has control again. Here it stays a moment longer.
export function createComboBoard() {
  let sides = [];
  const note = ({ combo: { hits, damage } }, i, ticks) => {
    const last = sides[i] ?? { left: 0 };
    sides[i] = hits >= 2 ? { hits, damage: roundTenth(damage), left: COMBO_LINGER } : { ...last, left: last.left - ticks };
    return sides[i].left > 0 ? { hits: sides[i].hits, damage: sides[i].damage } : null;
  };

  // { hits, damage } to show for each fighter, or null; ticks: since the last call
  const show = (fighters, ticks) => fighters.map((fighter, i) => note(fighter, i, ticks));
  const clear = () => { sides = []; };
  return { show, clear };
}

// what a fighter calls out for the answers any of them has
const CALLS = Object.freeze({
  shoved: 'PERSONAL SPACE!', replied: 'REPLY ALL!', overtime: 'OVERTIME!', overdose: 'TOO MANY PILLS!',
  grabbed: 'THROW!', throwBroke: 'BREAK!', vanished: 'VANISH!',
});

// The call of each fighter's signature or super, for a moment from when it begins.
// calls: of each, { signature: { shout }, super: { shout } }
// findCheer(ability): the words a move calls out when it has come off, or undefined
export function createShoutBoard(findCheer = () => undefined) {
  let sides = [];
  const say = (fighter, text) => { sides[fighter] = { text, left: SHOUT_LINGER }; };
  const hear = ({ type, fighter, state, ability }, calls) => {
    if (CALLS[type]) say(fighter, CALLS[type]);
    if (type === 'cheer') {
      const words = findCheer(ability);
      if (words) say(fighter, words);
      return;
    }
    if (type !== 'began' || (state !== 'signature' && state !== 'super')) return;
    const { shout } = calls[fighter][state];
    say(fighter, state === 'super' ? `SUPER! ${shout}` : shout);
  };

  // the words to show for each fighter, or null; ticks: since the last call
  function show(cues, calls, ticks) {
    sides.filter(Boolean).forEach(side => { side.left -= ticks; });
    cues.forEach(cue => hear(cue, calls));
    return Array.from({ length: Math.max(sides.length, calls.length) }, (_, i) => (sides[i]?.left > 0 ? sides[i].text : null));
  }
  const clear = () => { sides = []; };
  return { show, clear };
}

const FLASH_TICKS = 18, FLASH_STRENGTH = 0.35;
const FLASH_GAP = 21;    // ticks from one flash to the next, so that no more than three begin in a second

// The flash over the whole screen as a power-up takes hold. findColour(ability): that of its look, if
// it has one. There is none for one who has asked for reduced motion.
export function createFlashBoard(findColour) {
  let colour = null, age = FLASH_GAP;

  // { colour, opacity } to draw, or null; ticks: since the last call; still: reduced motion is asked for
  function show(cues, ticks, still) {
    age += ticks;
    const asked = cues.filter(cue => cue.type === 'powerUp').map(cue => findColour(cue.ability)).find(Boolean);
    if (asked && age >= FLASH_GAP) {
      colour = asked;
      age = 0;
    }
    if (still || !colour || age >= FLASH_TICKS) return null;
    return { colour, opacity: FLASH_STRENGTH * (1 - age / FLASH_TICKS) };
  }
  const clear = () => {
    colour = null;
    age = FLASH_GAP;
  };
  return { show, clear };
}

const FULL_LEAN = 4;    // presses ahead at which the meter is all the way over
// narrow enough to leave room for a super's card on either side
const CLASH_WIDTH = 500, CLASH_HEIGHT = 136;
const CLASH_BOTTOM = H - 40;
// about the word REPLAY and the hint under it
export const REPLAY_MARK_BOX = Object.freeze({ left: W / 2 - 170, right: W / 2 + 170, top: H - 135, bottom: H - 28 });
const CLASH_TITLES = Object.freeze({ live: 'CLASH: press punch (J, click or X)', replay: 'CLASH' });

function boxClash(isReplay) {
  const bottom = isReplay ? REPLAY_MARK_BOX.top - 8 : CLASH_BOTTOM;
  return { left: (W - CLASH_WIDTH) / 2, right: (W + CLASH_WIDTH) / 2, top: bottom - CLASH_HEIGHT, bottom };
}

// What the meter of a clash shows, or null. lean: from -1, all the opponent's way, to 1, all the
// player's; left: the share of its time to go; leader: the index of who is ahead, or null; title and box:
// what it is headed with and where it stands. A replay asks for no press and has its own mark below.
// me: the index of the player's fighter; between: the indexes of the two in it, the player's side first; isOwn:
// whether the player is one of them, and has to press
export function readClash(clash, isReplay = false, me = 0, isMine = index => index === me) {
  if (!clash) return null;
  const between = isMine(clash.between[1]) ? [...clash.between].reverse() : clash.between;
  const [own, rival] = between.map(index => clash.presses[clash.between.indexOf(index)]);
  const isOwn = between[0] === me;
  const lean = Math.min(1, Math.max(-1, (own - rival) / FULL_LEAN));
  const left = 1 - clash.ticks / CLASH_TICKS;
  const leader = own === rival ? null : Number(rival > own);
  const title = isReplay || !isOwn ? CLASH_TITLES.replay : CLASH_TITLES.live;
  return { between, isOwn, presses: [own, rival], lean, left, leader, title, box: boxClash(isReplay) };
}

const CLASH_WORDS = Object.freeze({
  clash: ({ between }, names, isReplay, me) => {
    if (isReplay) return 'Clash!';
    return between.includes(me) ? 'Clash! Press punch again and again.' : `${between.map(i => names[i]).join(' and ')} clash.`;
  },
  clashWon: ({ fighter }, names, isReplay, me) => (fighter === me ? 'You win the clash.' : `${names[fighter]} wins the clash.`),
  clashTied: () => 'The clash is a tie.',
});

// what a screen reader is told of a cue of a clash, or null
export const describeClash = (cue, names, isReplay = false, me = 0) => CLASH_WORDS[cue.type]?.(cue, names, isReplay, me) ?? null;

const DUMMY_WORDS = Object.freeze({ stand: 'stands', block: 'blocks', attack: 'attacks', fight: 'fights back' });

// The training read-out, line by line: what the dummy does, the last combo on it and the most damage
// one has done. A combo stays here until the next one begins.
export function createTrainingBoard() {
  let last = { hits: 0, damage: 0 }, best = 0;

  function show(dummy, { combo, lastCombo }) {
    // one that began and ended within a tick is only to be had as the one before
    const latest = combo.hits > 0 ? combo : lastCombo;
    if (latest) last = { hits: latest.hits, damage: roundTenth(latest.damage) };
    best = Math.max(best, last.damage);
    return [
      `Dummy ${DUMMY_WORDS[dummy]} · P to change`,
      `Last combo: ${last.hits} ${last.hits === 1 ? 'hit' : 'hits'}, ${last.damage} damage`,
      `Best combo: ${best} damage`,
      'JJJK up · JKJK aside · KKKK down',
    ];
  }
  const clear = () => {
    last = { hits: 0, damage: 0 };
    best = 0;
  };
  return { show, clear };
}

const TRAINING_TOP = 80, TRAINING_PADDING = 4;
export const TRAINING_LINE_GAP = 23;

// where the lines of the training read-out stand, under its name
export function boxTrainingPanel(lineCount) {
  const height = lineCount * TRAINING_LINE_GAP + TRAINING_PADDING * 2;
  return { top: TRAINING_TOP, bottom: TRAINING_TOP + height, firstLine: TRAINING_TOP + TRAINING_PADDING, height };
}

// -1 for a speech bubble to the left of a head at x, 1 for one to the right: on their own side, unless it has only
// room on the other. reach: how far across it goes from the middle of the head
export function pickBubbleWay(x, side, reach) {
  const hasRoom = way => (way < 0 ? x : W - x) >= reach;
  const usual = side === 0 ? -1 : 1;
  return hasRoom(usual) || !hasRoom(-usual) ? usual : -usual;
}

const ANNOUNCE_Y = 224, ANNOUNCE_ROOM = 54;    // half the height of the line as it comes in, and a little air

// the middle of the announcer's line: lower when the training read-out reaches down to it
export const placeAnnouncement = lineCount => (lineCount === 0 ? ANNOUNCE_Y
  : Math.max(ANNOUNCE_Y, boxTrainingPanel(lineCount).bottom + ANNOUNCE_ROOM));

// how far along (x, y) from the middle of the picture the edge of the box is
function reachEdge(x, y, { left, right, top, bottom }, { width, height }) {
  const across = x > 0 ? (right - width / 2) / x : (left - width / 2) / x;
  const down = y > 0 ? (bottom - height / 2) / y : (top - height / 2) / y;
  return Math.min(x === 0 ? Infinity : across, y === 0 ? Infinity : down);
}

// Where to draw an arrow to a point the camera does not see: on the edge of `box`, pointing at it.
// null while the point is in the picture. screen: the size of the picture, y downwards.
export function locateArrow(point, camera, screen, box) {
  const seen = new THREE.Vector3().copy(point).applyMatrix4(camera.matrixWorldInverse);
  const isAhead = seen.z < -camera.near;
  const drawn = seen.clone().applyMatrix4(camera.projectionMatrix);
  if (isAhead && Math.abs(drawn.x) <= 1 && Math.abs(drawn.y) <= 1) return null;

  // behind the camera the projection turns round, so the way is read from where it stands
  const x = isAhead ? drawn.x * screen.width / 2 : seen.x;
  const y = isAhead ? -drawn.y * screen.height / 2 : -seen.y;
  const isDeadAstern = x === 0 && y === 0;
  const way = isDeadAstern ? { x: 0, y: 1 } : { x, y };
  const share = reachEdge(way.x, way.y, box, screen);
  return { x: screen.width / 2 + way.x * share, y: screen.height / 2 + way.y * share, angle: Math.atan2(way.y, way.x) };
}
